//! RVLX Vade's desktop shell: the window, the data file, Windows integration and the tray.
//! All payment logic lives in the page (`src/cekirdek`); this side only stores, shows and opens.
//!
//! Start modes: a normal start shows the window. `--kontrol` (the Windows sign-in entry the
//! user can turn on) starts with the window hidden: the page shows today's reminder as a
//! notification and exits, or stays in the tray when background mode is on.

mod ag;
mod depo;
mod guncelle;
mod hesap;
mod sistem;
mod telegram;

use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;

use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, State, WindowEvent};

pub(crate) const KONTROL_ARGUMANI: &str = "--kontrol";
const TEPSI: &str = "vade";
const GOSTER_OLAYI: &str = "vade://goster";
/// The tray menu's "Hesap" / "Güncellemeleri denetle", sent to the page after the window is shown.
const TEPSI_OLAYI: &str = "vade://tepsi";
/// A hidden sign-in check that is still running after this long exits by itself (a page that
/// failed to load must not leave a process behind).
const KONTROL_SURESI: Duration = Duration::from_secs(90);

struct BaslatmaModu(&'static str);

/// Background mode: closing the window only hides it.
struct ArkaPlan(AtomicBool);

/// Set when the window was shown; a normal start shows it after the page painted the title bar.
struct Gosterildi(AtomicBool);

/// A normal start shows the window by itself after this long if the page never asked (it
/// asks as soon as the title bar has the theme colour, so the window never flashes white).
const GOSTERME_SURESI: Duration = Duration::from_secs(4);

/// Set once the app must stay running (window shown or tray on): the sign-in check's timer then does nothing.
struct Kalici(AtomicBool);

#[tauri::command]
fn baslatma_modu(mod_: State<'_, BaslatmaModu>) -> String {
    mod_.0.to_string()
}

#[tauri::command(async)]
fn veri_oku(app: AppHandle) -> Result<Option<String>, String> {
    depo::oku(&app)
}

#[tauri::command(async)]
fn veri_yaz(app: AppHandle, icerik: String, gun: String) -> Result<(), String> {
    depo::yaz(&app, &icerik, &gun)
}

#[tauri::command(async)]
fn disari_kaydet(app: AppHandle, dosya_adi: String, icerik: String) -> Result<String, String> {
    let yol = depo::disari_kaydet(&app, &dosya_adi, &icerik)?;
    sistem::dosyayi_goster(&yol);
    Ok(yol.display().to_string())
}

#[tauri::command]
fn yedek_klasorunu_ac(app: AppHandle) -> Result<(), String> {
    let klasor = depo::veri_klasoru(&app)?.join(depo::YEDEK_KLASORU);
    std::fs::create_dir_all(&klasor).map_err(|e| e.to_string())?;
    sistem::klasor_ac(&klasor)
}

#[tauri::command]
fn baglanti_ac(url: String) -> Result<(), String> {
    sistem::baglanti_ac(&url)
}

#[tauri::command]
fn otomatik_baslatma_durumu() -> String {
    sistem::otomatik_baslatma_durumu().to_string()
}

#[tauri::command]
fn otomatik_baslatma_ayarla(acik: bool) -> Result<String, String> {
    sistem::otomatik_baslatma_ayarla(acik).map(str::to_string)
}

#[tauri::command]
fn bildirim_goster(app: AppHandle, baslik: String, metin: String) -> bool {
    sistem::bildirim(&app, &baslik, &metin)
}

#[tauri::command]
fn telegram_durum(app: AppHandle) -> telegram::Durum {
    telegram::durum(&app)
}

#[tauri::command]
fn telegram_bagla(app: AppHandle, jeton: String) -> telegram::BaglaSonuc {
    telegram::bagla(&app, &jeton)
}

#[tauri::command]
fn telegram_kopar(app: AppHandle) {
    telegram::kopar(&app);
}

#[tauri::command]
fn telegram_gonder(app: AppHandle, metin: String) -> String {
    telegram::gonder(&app, &metin)
}

/// The tray menu's labels, in the page's language.
struct TepsiEtiketleri<'a> {
    ac: &'a str,
    hesap: &'a str,
    denetle: &'a str,
    cik: &'a str,
}

#[tauri::command]
#[allow(clippy::too_many_arguments)]
fn arka_plan_ayarla(
    app: AppHandle,
    arka_plan: State<'_, ArkaPlan>,
    kalici: State<'_, Kalici>,
    acik: bool,
    ac: String,
    hesap: String,
    denetle: String,
    cik: String,
) -> Result<(), String> {
    arka_plan.0.store(acik, Ordering::SeqCst);
    if acik {
        kalici.0.store(true, Ordering::SeqCst);
        let etiketler = TepsiEtiketleri { ac: &ac, hesap: &hesap, denetle: &denetle, cik: &cik };
        tepsi_kur(&app, &etiketler).map_err(|e| e.to_string())
    } else {
        let _ = app.remove_tray_by_id(TEPSI);
        Ok(())
    }
}

#[tauri::command]
fn baslik_cubugu(pencere: tauri::WebviewWindow, kirmizi: u8, yesil: u8, mavi: u8, koyu: bool) -> Result<(), String> {
    #[cfg(windows)]
    {
        let hwnd = pencere.hwnd().map_err(|e| e.to_string())?;
        sistem::baslik_cubugu_boya(hwnd.0 as isize, kirmizi, yesil, mavi, koyu);
    }
    #[cfg(not(windows))]
    let _ = (pencere, kirmizi, yesil, mavi, koyu);
    Ok(())
}

#[tauri::command]
fn hesap_durumu(app: AppHandle) -> Option<hesap::Hesap> {
    hesap::durum(&app)
}

#[tauri::command(async)]
fn hesap_giris(app: AppHandle, eposta: String, sifre: String) -> Result<hesap::Hesap, String> {
    hesap::giris(&app, &eposta, &sifre)
}

#[tauri::command(async)]
fn hesap_yenile(app: AppHandle) -> Result<Option<hesap::Hesap>, String> {
    hesap::yenile(&app)
}

#[tauri::command(async)]
fn hesap_cikis(app: AppHandle) {
    hesap::cikis(&app);
}

#[tauri::command(async)]
fn hesap_web_baslat(app: AppHandle) -> Result<hesap::WebIstegi, String> {
    hesap::web_baslat(&app)
}

#[tauri::command(async)]
fn hesap_web_bekle(app: AppHandle) -> Result<Option<hesap::Hesap>, String> {
    hesap::web_bekle(&app)
}

#[tauri::command]
fn hesap_web_iptal(app: AppHandle) {
    hesap::web_iptal(&app);
}

#[tauri::command(async)]
fn guncellemeyi_kur(app: AppHandle, kurulum: String, ozetler: String) -> Result<(), String> {
    guncelle::kur(&app, &kurulum, &ozetler)
}

#[tauri::command]
fn pencereyi_goster(app: AppHandle) {
    one_getir(&app);
}

#[tauri::command]
fn cik(app: AppHandle) {
    app.exit(0);
}

/// Shows the window, marks the app as staying, and tells the page.
fn one_getir(app: &AppHandle) {
    if let Some(kalici) = app.try_state::<Kalici>() {
        kalici.0.store(true, Ordering::SeqCst);
    }
    if let Some(gosterildi) = app.try_state::<Gosterildi>() {
        gosterildi.0.store(true, Ordering::SeqCst);
    }
    if let Some(pencere) = app.get_webview_window("main") {
        let _ = pencere.unminimize();
        let _ = pencere.show();
        let _ = pencere.set_focus();
    }
}

fn goster_ve_bildir(app: &AppHandle) {
    one_getir(app);
    let _ = app.emit(GOSTER_OLAYI, ());
}

/// The tray menu header: product name and version (`docs/ui-standard.md` §4).
fn tepsi_basligi(surum: &str) -> String {
    format!("RVLX Vade {surum}")
}

/// `docs/ui-standard.md` §4: header, open, account, check for updates, separator, quit.
fn tepsi_menusu(app: &AppHandle, e: &TepsiEtiketleri) -> tauri::Result<Menu<tauri::Wry>> {
    let baslik = MenuItem::with_id(app, "baslik", tepsi_basligi(&app.package_info().version.to_string()), false, None::<&str>)?;
    let ac = MenuItem::with_id(app, "ac", e.ac, true, None::<&str>)?;
    let hesap = MenuItem::with_id(app, "hesap", e.hesap, true, None::<&str>)?;
    let denetle = MenuItem::with_id(app, "denetle", e.denetle, true, None::<&str>)?;
    let ayrac = PredefinedMenuItem::separator(app)?;
    let cik = MenuItem::with_id(app, "cik", e.cik, true, None::<&str>)?;
    Menu::with_items(app, &[&baslik, &ac, &hesap, &denetle, &ayrac, &cik])
}

/// Shows the window, then asks the page to open the account card or look for a release.
fn tepsiden_iste(app: &AppHandle, istek: &str) {
    goster_ve_bildir(app);
    let _ = app.emit(TEPSI_OLAYI, istek);
}

fn tepsi_kur(app: &AppHandle, etiketler: &TepsiEtiketleri) -> tauri::Result<()> {
    let menu = tepsi_menusu(app, etiketler)?;
    if let Some(tepsi) = app.tray_by_id(TEPSI) {
        // Already there: only the labels may have changed (language).
        return tepsi.set_menu(Some(menu));
    }
    // Tray only: the product icon with a small ARVELX mark in the corner, so the ARVELX apps
    // can be told apart in the tray. The window and taskbar keep the plain icon.
    TrayIconBuilder::with_id(TEPSI)
        .icon(tauri::include_image!("icons/tepsi.png"))
        .tooltip("RVLX Vade")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, olay| match olay.id.as_ref() {
            "ac" => goster_ve_bildir(app),
            "hesap" => tepsiden_iste(app, "hesap"),
            "denetle" => tepsiden_iste(app, "denetle"),
            "cik" => app.exit(0),
            _ => {}
        })
        .on_tray_icon_event(|tepsi, olay| {
            if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = olay {
                goster_ve_bildir(tepsi.app_handle());
            }
        })
        .build(app)?;
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let kontrol = std::env::args().any(|a| a == KONTROL_ARGUMANI);
    tauri::Builder::default()
        // Registered first, as the plugin asks: a second launch exits here and the running
        // app comes to the front instead. A second sign-in check is simply dropped.
        .plugin(tauri_plugin_single_instance::init(|app, argumanlar, _klasor| {
            if argumanlar.iter().any(|a| a == KONTROL_ARGUMANI) {
                return;
            }
            goster_ve_bildir(app);
        }))
        .plugin(tauri_plugin_notification::init())
        .manage(BaslatmaModu(if kontrol { "kontrol" } else { "normal" }))
        .manage(ArkaPlan(AtomicBool::new(false)))
        .manage(Kalici(AtomicBool::new(!kontrol)))
        .manage(Gosterildi(AtomicBool::new(false)))
        .manage(hesap::WebGiris::default())
        .invoke_handler(tauri::generate_handler![
            hesap_durumu,
            hesap_giris,
            hesap_yenile,
            hesap_cikis,
            hesap_web_baslat,
            hesap_web_bekle,
            hesap_web_iptal,
            guncellemeyi_kur,
            baslatma_modu,
            veri_oku,
            veri_yaz,
            disari_kaydet,
            yedek_klasorunu_ac,
            baglanti_ac,
            otomatik_baslatma_durumu,
            otomatik_baslatma_ayarla,
            bildirim_goster,
            telegram_durum,
            telegram_bagla,
            telegram_kopar,
            telegram_gonder,
            arka_plan_ayarla,
            baslik_cubugu,
            pencereyi_goster,
            cik,
        ])
        .on_window_event(|pencere, olay| {
            if let WindowEvent::CloseRequested { api, .. } = olay {
                if pencere.state::<ArkaPlan>().0.load(Ordering::SeqCst) {
                    api.prevent_close();
                    let _ = pencere.hide();
                }
            }
        })
        .setup(move |app| {
            if kontrol {
                let tutamac = app.handle().clone();
                std::thread::spawn(move || {
                    std::thread::sleep(KONTROL_SURESI);
                    if !tutamac.state::<Kalici>().0.load(Ordering::SeqCst) {
                        tutamac.exit(0);
                    }
                });
            } else {
                let tutamac = app.handle().clone();
                std::thread::spawn(move || {
                    std::thread::sleep(GOSTERME_SURESI);
                    if !tutamac.state::<Gosterildi>().0.load(Ordering::SeqCst) {
                        one_getir(&tutamac);
                    }
                });
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("RVLX Vade başlatılamadı");
}

#[cfg(test)]
mod tests {
    #[test]
    fn tray_header_names_the_product_and_version() {
        assert_eq!(super::tepsi_basligi("1.0.6"), "RVLX Vade 1.0.6");
    }
}
