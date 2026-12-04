//! ARVELX account sign-in (License Manager identity, `docs/contracts.md` §10) — **no licence**:
//! every signed-in account uses RVLX Vade free and without limits. The app signs in as the
//! `istemci` `rvlx-vade`.
//!
//! Only the refresh token and the account's public fields are kept, DPAPI-protected (current
//! Windows user) in `%APPDATA%\com.rvlx.vade\hesap.bin`. Access tokens are never stored or used:
//! nothing in the app calls an account API beyond keeping the session alive.
//!
//! Errors reach the page as fixed codes: `GIRIS_BASARISIZ`, `HESAP_DEVRE_DISI`,
//! `HIZ_SINIRI_ASILDI`, `BAGLANTI` (no answer), `OTURUM_BITTI`, `CIHAZ_REDDEDILDI`,
//! `KOD_GECERSIZ`, `WEB_GIRIS_KAPALI` (LM does not accept the device sign-in yet), `BEKLENMEDIK`.

use std::fs;
use std::path::PathBuf;
use std::sync::Mutex;

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use tauri::{AppHandle, Manager};

use crate::ag::{json_gonder, Cevap};

const LM: &str = "https://lm.arvelx.com";
const ISTEMCI: &str = "rvlx-vade";
const DOSYA: &str = "hesap.bin";
const GECICI: &str = "hesap.bin.yeni";

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Hesap {
    pub uid: String,
    pub eposta: Option<String>,
    pub ad_soyad: Option<String>,
    pub avatar: Option<u8>,
}

#[derive(Serialize, Deserialize)]
struct Saklanan {
    hesap: Hesap,
    yenileme: String,
}

/// The device code of a running "Web sitesi ile giriş"; kept here, never given to the page.
#[derive(Default)]
pub struct WebGiris(pub Mutex<Option<String>>);

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WebIstegi {
    pub kullanici_kodu: String,
    pub aralik_saniye: u64,
    pub sure_saniye: u64,
}

fn dosya(app: &AppHandle) -> Result<PathBuf, String> {
    crate::depo::veri_klasoru(app).map(|k| k.join(DOSYA))
}

fn oku(app: &AppHandle) -> Option<Saklanan> {
    let sifreli = fs::read(dosya(app).ok()?).ok()?;
    let acik = dpapi::coz(&sifreli)?;
    serde_json::from_slice(&acik).ok()
}

fn yaz(app: &AppHandle, s: &Saklanan) -> Result<(), String> {
    let klasor = crate::depo::veri_klasoru(app)?;
    fs::create_dir_all(&klasor).map_err(|e| e.to_string())?;
    let acik = serde_json::to_vec(s).map_err(|e| e.to_string())?;
    let sifreli = dpapi::sifrele(&acik).ok_or("Oturum korunamadı.")?;
    let gecici = klasor.join(GECICI);
    fs::write(&gecici, sifreli).map_err(|e| e.to_string())?;
    fs::rename(&gecici, klasor.join(DOSYA)).map_err(|e| e.to_string())
}

fn sil(app: &AppHandle) {
    if let Ok(yol) = dosya(app) {
        let _ = fs::remove_file(yol);
    }
}

fn metin(v: &Value, anahtar: &str) -> Option<String> {
    v.get(anahtar).and_then(Value::as_str).map(str::trim).filter(|s| !s.is_empty()).map(str::to_string)
}

/// A session answer → the account and its refresh token.
fn oturum(v: &Value) -> Option<Saklanan> {
    let uid = metin(v, "uid")?;
    let yenileme = metin(v, "yenilemeJetonu")?;
    metin(v, "erisimJetonu")?;
    let avatar = v.get("avatar").and_then(Value::as_u64).filter(|a| (1..=20).contains(a)).map(|a| a as u8);
    Some(Saklanan { hesap: Hesap { uid, eposta: metin(v, "eposta"), ad_soyad: metin(v, "adSoyad"), avatar }, yenileme })
}

/// An error answer → one of the fixed codes.
fn hata_kodu(durum: u16, v: &Value) -> String {
    if durum == 429 {
        return "HIZ_SINIRI_ASILDI".into();
    }
    if durum >= 500 {
        return "BAGLANTI".into();
    }
    match v.get("hata").and_then(Value::as_str) {
        Some(k @ ("GIRIS_BASARISIZ" | "HESAP_DEVRE_DISI" | "HIZ_SINIRI_ASILDI" | "CIHAZ_REDDEDILDI" | "KOD_GECERSIZ" | "GECERSIZ_ISTEK")) => k.into(),
        _ => "BEKLENMEDIK".into(),
    }
}

fn kimlik(yol: &str, govde: Value) -> Result<Value, String> {
    match json_gonder(&format!("{LM}{yol}"), &govde) {
        Cevap::Ulasilamadi => Err("BAGLANTI".into()),
        Cevap::Tamam(d, v) if (200..300).contains(&d) => Ok(v),
        Cevap::Tamam(d, v) => Err(hata_kodu(d, &v)),
    }
}

/// The saved account, without going online.
pub fn durum(app: &AppHandle) -> Option<Hesap> {
    oku(app).map(|s| s.hesap)
}

pub fn giris(app: &AppHandle, eposta: &str, sifre: &str) -> Result<Hesap, String> {
    let eposta = eposta.trim();
    if eposta.is_empty() || sifre.is_empty() || eposta.len() > 320 || sifre.len() > 128 {
        return Err("GIRIS_BASARISIZ".into());
    }
    let v = kimlik("/v1/kimlik/giris", json!({ "eposta": eposta, "sifre": sifre, "istemci": ISTEMCI }))?;
    let s = oturum(&v).ok_or("BEKLENMEDIK")?;
    yaz(app, &s)?;
    Ok(s.hesap)
}

/// Keeps the session alive (the refresh token rotates; LM ends it after 90 idle days) and
/// notices a session that was ended or an account that was disabled.
/// `Ok(None)`: signed out for good. No answer or "try later": the saved account stays.
pub fn yenile(app: &AppHandle) -> Result<Option<Hesap>, String> {
    let Some(s) = oku(app) else { return Ok(None) };
    match kimlik("/v1/kimlik/yenile", json!({ "yenilemeJetonu": s.yenileme })) {
        Ok(v) => match oturum(&v) {
            Some(yeni) => {
                yaz(app, &yeni)?;
                Ok(Some(yeni.hesap))
            }
            None => Ok(Some(s.hesap)),
        },
        Err(k) if k == "BAGLANTI" || k == "HIZ_SINIRI_ASILDI" => Ok(Some(s.hesap)),
        Err(k) if k == "HESAP_DEVRE_DISI" => {
            sil(app);
            Err(k)
        }
        Err(_) => {
            sil(app);
            Err("OTURUM_BITTI".into())
        }
    }
}

pub fn cikis(app: &AppHandle) {
    if let Some(s) = oku(app) {
        let _ = kimlik("/v1/kimlik/cikis", json!({ "yenilemeJetonu": s.yenileme }));
    }
    sil(app);
}

/// "Web sitesi ile giriş" (RFC 8628): opens arvelx.com, where a signed-in visitor approves.
pub fn web_baslat(app: &AppHandle) -> Result<WebIstegi, String> {
    // A License Manager that does not know `rvlx-vade` yet answers GECERSIZ_ISTEK.
    let v = kimlik("/v1/kimlik/cihaz-baslat", json!({ "istemci": ISTEMCI })).map_err(|k| if k == "GECERSIZ_ISTEK" { "WEB_GIRIS_KAPALI".to_string() } else { k })?;
    let cihaz = metin(&v, "cihazKodu").ok_or("BEKLENMEDIK")?;
    let kullanici = metin(&v, "kullaniciKodu").ok_or("BEKLENMEDIK")?;
    let adres = metin(&v, "dogrulamaAdresi").ok_or("BEKLENMEDIK")?;
    let aralik = v.get("aralikSaniye").and_then(Value::as_u64).unwrap_or(3).clamp(2, 30);
    let sure = v.get("sureSaniye").and_then(Value::as_u64).unwrap_or(600).clamp(60, 1800);
    *app.state::<WebGiris>().0.lock().map_err(|_| "BEKLENMEDIK")? = Some(cihaz);
    crate::sistem::baglanti_ac(&adres).map_err(|_| "BEKLENMEDIK".to_string())?;
    Ok(WebIstegi { kullanici_kodu: kullanici, aralik_saniye: aralik, sure_saniye: sure })
}

/// One poll: `Ok(None)` while the website has not decided yet.
pub fn web_bekle(app: &AppHandle) -> Result<Option<Hesap>, String> {
    let durum = app.state::<WebGiris>();
    let cihaz = durum.0.lock().map_err(|_| "BEKLENMEDIK")?.clone().ok_or("KOD_GECERSIZ")?;
    let sonuc = kimlik("/v1/kimlik/cihaz-jeton", json!({ "cihazKodu": cihaz }));
    match sonuc {
        Ok(v) if v.get("durum").and_then(Value::as_str) == Some("ONAYLANDI") => {
            *durum.0.lock().map_err(|_| "BEKLENMEDIK")? = None;
            let s = oturum(&v).ok_or("BEKLENMEDIK")?;
            yaz(app, &s)?;
            Ok(Some(s.hesap))
        }
        Ok(_) => Ok(None),
        Err(k) if k == "BAGLANTI" || k == "HIZ_SINIRI_ASILDI" => Ok(None),
        Err(k) => {
            *durum.0.lock().map_err(|_| "BEKLENMEDIK")? = None;
            Err(k)
        }
    }
}

pub fn web_iptal(app: &AppHandle) {
    if let Ok(mut c) = app.state::<WebGiris>().0.lock() {
        *c = None;
    }
}

/// DPAPI: the file opens only for the same Windows user on the same PC.
#[cfg(windows)]
pub(crate) mod dpapi {
    use std::ffi::c_void;

    #[repr(C)]
    struct Blob {
        boyut: u32,
        veri: *mut u8,
    }

    const CRYPTPROTECT_UI_FORBIDDEN: u32 = 0x1;

    #[link(name = "crypt32")]
    extern "system" {
        fn CryptProtectData(
            giris: *const Blob,
            aciklama: *const u16,
            ek: *const Blob,
            ayrilmis: *mut c_void,
            istem: *mut c_void,
            bayraklar: u32,
            cikis: *mut Blob,
        ) -> i32;
        fn CryptUnprotectData(
            giris: *const Blob,
            aciklama: *mut *mut u16,
            ek: *const Blob,
            ayrilmis: *mut c_void,
            istem: *mut c_void,
            bayraklar: u32,
            cikis: *mut Blob,
        ) -> i32;
    }

    #[link(name = "kernel32")]
    extern "system" {
        fn LocalFree(bellek: *mut c_void) -> *mut c_void;
    }

    fn calistir(veri: &[u8], ek_bayt: &[u8], koru: bool) -> Option<Vec<u8>> {
        let giris = Blob { boyut: veri.len() as u32, veri: veri.as_ptr() as *mut u8 };
        let ek = Blob { boyut: ek_bayt.len() as u32, veri: ek_bayt.as_ptr() as *mut u8 };
        let mut cikis = Blob { boyut: 0, veri: std::ptr::null_mut() };
        // SAFETY: the input blobs point at live slices for the call; the output buffer is
        // allocated by Windows and released with LocalFree after it is copied.
        unsafe {
            let tamam = if koru {
                CryptProtectData(&giris, std::ptr::null(), &ek, std::ptr::null_mut(), std::ptr::null_mut(), CRYPTPROTECT_UI_FORBIDDEN, &mut cikis)
            } else {
                CryptUnprotectData(&giris, std::ptr::null_mut(), &ek, std::ptr::null_mut(), std::ptr::null_mut(), CRYPTPROTECT_UI_FORBIDDEN, &mut cikis)
            };
            if tamam == 0 || cikis.veri.is_null() {
                return None;
            }
            let sonuc = std::slice::from_raw_parts(cikis.veri, cikis.boyut as usize).to_vec();
            LocalFree(cikis.veri as *mut c_void);
            Some(sonuc)
        }
    }

    pub fn sifrele(veri: &[u8]) -> Option<Vec<u8>> {
        calistir(veri, b"RVLX Vade hesap", true)
    }

    pub fn coz(veri: &[u8]) -> Option<Vec<u8>> {
        calistir(veri, b"RVLX Vade hesap", false)
    }

    pub fn sifrele_ek(veri: &[u8], ek: &[u8]) -> Option<Vec<u8>> {
        calistir(veri, ek, true)
    }

    pub fn coz_ek(veri: &[u8], ek: &[u8]) -> Option<Vec<u8>> {
        calistir(veri, ek, false)
    }
}

#[cfg(not(windows))]
pub(crate) mod dpapi {
    pub fn sifrele(veri: &[u8]) -> Option<Vec<u8>> {
        Some(veri.to_vec())
    }
    pub fn coz(veri: &[u8]) -> Option<Vec<u8>> {
        Some(veri.to_vec())
    }
    pub fn sifrele_ek(veri: &[u8], _ek: &[u8]) -> Option<Vec<u8>> {
        Some(veri.to_vec())
    }
    pub fn coz_ek(veri: &[u8], _ek: &[u8]) -> Option<Vec<u8>> {
        Some(veri.to_vec())
    }
}

#[cfg(test)]
mod tests {
    use super::{dpapi, hata_kodu, oturum};
    use serde_json::json;

    #[test]
    fn reads_a_session_answer() {
        let s = oturum(&json!({
            "erisimJetonu": "a", "yenilemeJetonu": "sid.secret", "uid": "u1",
            "eposta": "x@y.z", "adSoyad": "  ", "avatar": 7
        }))
        .unwrap();
        assert_eq!(s.hesap.uid, "u1");
        assert_eq!(s.hesap.ad_soyad, None);
        assert_eq!(s.hesap.avatar, Some(7));
        assert!(oturum(&json!({ "uid": "u1", "yenilemeJetonu": "r" })).is_none());
    }

    #[test]
    fn maps_errors_to_fixed_codes() {
        assert_eq!(hata_kodu(401, &json!({ "hata": "GIRIS_BASARISIZ" })), "GIRIS_BASARISIZ");
        assert_eq!(hata_kodu(429, &json!({})), "HIZ_SINIRI_ASILDI");
        assert_eq!(hata_kodu(503, &json!({})), "BAGLANTI");
        assert_eq!(hata_kodu(401, &json!({ "hata": "<script>" })), "BEKLENMEDIK");
    }

    /// Goes online: `cargo test -- --ignored canli`. A made-up address must get the one
    /// "wrong address or password" answer, which proves TLS and the request shape.
    #[test]
    #[ignore]
    fn canli_lm_yanlis_giris() {
        let sonuc = super::kimlik(
            "/v1/kimlik/giris",
            json!({ "eposta": "yok@example.invalid", "sifre": "yanlis-sifre-123", "istemci": super::ISTEMCI }),
        );
        let kod = sonuc.err().unwrap_or_default();
        assert!(kod == "GIRIS_BASARISIZ" || kod == "HIZ_SINIRI_ASILDI", "{kod}");
    }

    #[test]
    fn dpapi_round_trip() {
        let sifreli = dpapi::sifrele(b"gizli").unwrap();
        assert_eq!(dpapi::coz(&sifreli).unwrap(), b"gizli");
    }
}
