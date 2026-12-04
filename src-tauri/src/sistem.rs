//! Windows integration: opening links and folders, notifications, and the sign-in check
//! (one value under HKCU\...\Run, written only when the user turns the setting on).

use tauri::AppHandle;
use tauri_plugin_notification::NotificationExt;

/// Hosts the app may open in the browser: the ARVELX site, its release page and social accounts.
const IZINLI_ALANLAR: &[&str] = &[
    "arvelx.com",
    "www.arvelx.com",
    "github.com",
    "www.instagram.com",
    "instagram.com",
    "x.com",
    "www.youtube.com",
    "youtube.com",
    "www.tiktok.com",
    "tiktok.com",
    "www.facebook.com",
    "facebook.com",
    "t.me",
];

pub fn izinli_adres(url: &str) -> bool {
    let Some(kalan) = url.strip_prefix("https://") else { return false };
    let alan = kalan.split(['/', '?', '#']).next().unwrap_or("");
    // No credentials, ports or odd characters in the host part.
    !alan.contains(['@', ':', '\\']) && IZINLI_ALANLAR.contains(&alan.to_ascii_lowercase().as_str())
}

pub fn baglanti_ac(url: &str) -> Result<(), String> {
    if !izinli_adres(url) {
        return Err("Bu adres açılamaz.".into());
    }
    kabuk::ac(url)
}

pub fn klasor_ac(yol: &std::path::Path) -> Result<(), String> {
    kabuk::ac(&yol.display().to_string())
}

/// Starts a program we downloaded and verified ourselves (the update installer).
pub fn calistir(yol: &std::path::Path) -> Result<(), String> {
    kabuk::ac(&yol.display().to_string())
}

/// Shows the file selected in Explorer (after an export).
pub fn dosyayi_goster(yol: &std::path::Path) {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        let _ = std::process::Command::new("explorer.exe")
            .raw_arg(format!("/select,\"{}\"", yol.display()))
            .spawn();
    }
    #[cfg(not(windows))]
    let _ = yol;
}

/// Paints the native title bar in the app's own top colour (Windows 11), with dark or light
/// glyphs. Windows 10 only takes the dark/light mode; older builds ignore unknown attributes.
pub fn baslik_cubugu_boya(hwnd: isize, kirmizi: u8, yesil: u8, mavi: u8, koyu: bool) {
    #[cfg(windows)]
    dwm::boya(hwnd, kirmizi, yesil, mavi, koyu);
    #[cfg(not(windows))]
    let _ = (hwnd, kirmizi, yesil, mavi, koyu);
}

#[cfg(windows)]
mod dwm {
    use std::ffi::c_void;

    const DWMWA_USE_IMMERSIVE_DARK_MODE: u32 = 20;
    const DWMWA_BORDER_COLOR: u32 = 34;
    const DWMWA_CAPTION_COLOR: u32 = 35;
    const DWMWA_TEXT_COLOR: u32 = 36;

    #[link(name = "dwmapi")]
    extern "system" {
        fn DwmSetWindowAttribute(hwnd: isize, attribute: u32, value: *const c_void, size: u32) -> i32;
    }

    fn ayarla(hwnd: isize, nitelik: u32, deger: u32) {
        // SAFETY: a live window handle and a 4-byte value, as the attribute expects.
        unsafe {
            DwmSetWindowAttribute(hwnd, nitelik, &deger as *const u32 as *const c_void, 4);
        }
    }

    pub fn boya(hwnd: isize, kirmizi: u8, yesil: u8, mavi: u8, koyu: bool) {
        let renk = |r: u8, g: u8, b: u8| u32::from(r) | (u32::from(g) << 8) | (u32::from(b) << 16);
        ayarla(hwnd, DWMWA_USE_IMMERSIVE_DARK_MODE, u32::from(koyu));
        ayarla(hwnd, DWMWA_CAPTION_COLOR, renk(kirmizi, yesil, mavi));
        ayarla(hwnd, DWMWA_BORDER_COLOR, renk(kirmizi, yesil, mavi));
        let yazi = if koyu { renk(0xF2, 0xF4, 0xF7) } else { renk(0x14, 0x17, 0x1C) };
        ayarla(hwnd, DWMWA_TEXT_COLOR, yazi);
    }
}

/// Longest title and text Windows shows without cutting; longer ones are cut on a character.
const BASLIK_KARAKTER: usize = 64;
const METIN_KARAKTER: usize = 200;

/// A Windows notification under the app's name (the installer's Start menu shortcut carries
/// the identifier `com.rvlx.vade`; a development run borrows PowerShell's).
pub fn bildirim(app: &AppHandle, baslik: &str, metin: &str) -> bool {
    let baslik = kirp(baslik.trim(), BASLIK_KARAKTER);
    if baslik.is_empty() {
        return false;
    }
    app.notification()
        .builder()
        .title(baslik)
        .body(kirp(metin.trim(), METIN_KARAKTER))
        .show()
        .is_ok()
}

fn kirp(metin: &str, en_cok: usize) -> String {
    if metin.chars().count() <= en_cok {
        return metin.to_string();
    }
    let mut kesik: String = metin.chars().take(en_cok - 1).collect();
    kesik.push('…');
    kesik
}

/// The sign-in check's state: "acik", "kapali", or "gelistirme" (a debug build never registers
/// itself — its exe needs the Vite dev server and would hang hidden at every sign-in).
pub fn otomatik_baslatma_durumu() -> &'static str {
    if cfg!(debug_assertions) {
        return "gelistirme";
    }
    match (kayit_defteri::oku(), baslatma_komutu()) {
        (Some(deger), Some(komut)) if deger.eq_ignore_ascii_case(&komut) => "acik",
        _ => "kapali",
    }
}

pub fn otomatik_baslatma_ayarla(acik: bool) -> Result<&'static str, String> {
    if cfg!(debug_assertions) {
        return Ok("gelistirme");
    }
    if acik {
        let komut = baslatma_komutu().ok_or("Uygulamanın yolu bulunamadı.")?;
        // Written again when the app was reinstalled somewhere else.
        if kayit_defteri::oku().as_deref() != Some(komut.as_str()) {
            kayit_defteri::yaz(&komut)?;
        }
        Ok("acik")
    } else {
        kayit_defteri::sil()?;
        Ok("kapali")
    }
}

fn baslatma_komutu() -> Option<String> {
    std::env::current_exe().ok().map(|yol| format!("\"{}\" {}", yol.display(), crate::KONTROL_ARGUMANI))
}

#[cfg(windows)]
mod kayit_defteri {
    use std::ffi::c_void;
    use std::iter::once;

    type Hkey = isize;
    // (HKEY)(ULONG_PTR)(LONG)0x80000001, sign-extended on 64-bit.
    const HKEY_CURRENT_USER: Hkey = 0x8000_0001_u32 as i32 as isize;
    const REG_SZ: u32 = 1;
    const RRF_RT_REG_SZ: u32 = 0x0000_0002;
    const ERROR_SUCCESS: i32 = 0;
    const ERROR_FILE_NOT_FOUND: i32 = 2;
    const ANAHTAR: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
    const DEGER_ADI: &str = "RVLX Vade";

    #[link(name = "advapi32")]
    extern "system" {
        fn RegSetKeyValueW(hkey: Hkey, sub_key: *const u16, value_name: *const u16, kind: u32, data: *const c_void, size: u32) -> i32;
        fn RegDeleteKeyValueW(hkey: Hkey, sub_key: *const u16, value_name: *const u16) -> i32;
        fn RegGetValueW(
            hkey: Hkey,
            sub_key: *const u16,
            value: *const u16,
            flags: u32,
            kind: *mut u32,
            data: *mut c_void,
            size: *mut u32,
        ) -> i32;
    }

    fn genis(metin: &str) -> Vec<u16> {
        metin.encode_utf16().chain(once(0)).collect()
    }

    pub fn oku() -> Option<String> {
        let anahtar = genis(ANAHTAR);
        let ad = genis(DEGER_ADI);
        let mut boyut: u32 = 0;
        // SAFETY: null-terminated UTF-16 strings that outlive the call; a null buffer asks for the size.
        let sonuc = unsafe {
            RegGetValueW(HKEY_CURRENT_USER, anahtar.as_ptr(), ad.as_ptr(), RRF_RT_REG_SZ, std::ptr::null_mut(), std::ptr::null_mut(), &mut boyut)
        };
        if sonuc != ERROR_SUCCESS || boyut == 0 {
            return None;
        }
        let mut tampon = vec![0u16; (boyut as usize).div_ceil(2) + 1];
        let mut boyut = (tampon.len() * 2) as u32;
        // SAFETY: the buffer holds `boyut` bytes and lives across the call.
        let sonuc = unsafe {
            RegGetValueW(
                HKEY_CURRENT_USER,
                anahtar.as_ptr(),
                ad.as_ptr(),
                RRF_RT_REG_SZ,
                std::ptr::null_mut(),
                tampon.as_mut_ptr() as *mut c_void,
                &mut boyut,
            )
        };
        if sonuc != ERROR_SUCCESS {
            return None;
        }
        let uzunluk = tampon.iter().position(|&c| c == 0).unwrap_or(tampon.len());
        Some(String::from_utf16_lossy(&tampon[..uzunluk]))
    }

    pub fn yaz(deger: &str) -> Result<(), String> {
        let anahtar = genis(ANAHTAR);
        let ad = genis(DEGER_ADI);
        let veri = genis(deger);
        // SAFETY: null-terminated UTF-16 strings; the size includes the terminating null.
        let sonuc = unsafe {
            RegSetKeyValueW(HKEY_CURRENT_USER, anahtar.as_ptr(), ad.as_ptr(), REG_SZ, veri.as_ptr() as *const c_void, (veri.len() * 2) as u32)
        };
        if sonuc == ERROR_SUCCESS {
            Ok(())
        } else {
            Err(format!("Windows başlangıç kaydı yazılamadı (hata {sonuc})."))
        }
    }

    pub fn sil() -> Result<(), String> {
        let anahtar = genis(ANAHTAR);
        let ad = genis(DEGER_ADI);
        // SAFETY: null-terminated UTF-16 strings that outlive the call.
        let sonuc = unsafe { RegDeleteKeyValueW(HKEY_CURRENT_USER, anahtar.as_ptr(), ad.as_ptr()) };
        if sonuc == ERROR_SUCCESS || sonuc == ERROR_FILE_NOT_FOUND {
            Ok(())
        } else {
            Err(format!("Windows başlangıç kaydı silinemedi (hata {sonuc})."))
        }
    }
}

#[cfg(not(windows))]
mod kayit_defteri {
    pub fn oku() -> Option<String> {
        None
    }
    pub fn yaz(_deger: &str) -> Result<(), String> {
        Err("Yalnızca Windows.".into())
    }
    pub fn sil() -> Result<(), String> {
        Ok(())
    }
}

#[cfg(windows)]
mod kabuk {
    use std::ffi::c_void;
    use std::iter::once;

    const ASFW_ANY: u32 = u32::MAX;
    const SW_SHOWNORMAL: i32 = 1;

    #[link(name = "user32")]
    extern "system" {
        fn AllowSetForegroundWindow(process_id: u32) -> i32;
    }

    #[link(name = "shell32")]
    extern "system" {
        fn ShellExecuteW(hwnd: isize, operation: *const u16, file: *const u16, parameters: *const u16, directory: *const u16, show: i32) -> *mut c_void;
    }

    fn genis(metin: &str) -> Vec<u16> {
        metin.encode_utf16().chain(once(0)).collect()
    }

    /// Opens a URL in the default browser (or a folder in Explorer), in front of the app.
    pub fn ac(hedef: &str) -> Result<(), String> {
        let islem = genis("open");
        let dosya = genis(hedef);
        // SAFETY: null-terminated UTF-16 strings that outlive the call; null optional arguments.
        let sonuc = unsafe {
            AllowSetForegroundWindow(ASFW_ANY);
            ShellExecuteW(0, islem.as_ptr(), dosya.as_ptr(), std::ptr::null(), std::ptr::null(), SW_SHOWNORMAL)
        };
        // ShellExecuteW returns a value greater than 32 on success.
        if sonuc as usize > 32 {
            Ok(())
        } else {
            Err("Açılamadı.".into())
        }
    }
}

#[cfg(not(windows))]
mod kabuk {
    pub fn ac(_hedef: &str) -> Result<(), String> {
        Err("Yalnızca Windows.".into())
    }
}

#[cfg(test)]
mod tests {
    use super::{izinli_adres, kirp};

    #[test]
    fn opens_only_known_https_hosts() {
        assert!(izinli_adres("https://arvelx.com/urunler/rvlx-kasa"));
        assert!(izinli_adres("https://github.com/tlgtrzi-code/RVLX-Vade/releases/latest"));
        assert!(izinli_adres("https://t.me/BotFather"));
        assert!(!izinli_adres("https://t.me.evil.example/BotFather"));
        assert!(!izinli_adres("http://arvelx.com"));
        assert!(!izinli_adres("https://arvelx.com.evil.example/"));
        assert!(!izinli_adres("https://user@arvelx.com/"));
        assert!(!izinli_adres("file:///C:/Windows"));
    }

    #[test]
    fn cuts_long_text_on_a_character_not_a_byte() {
        assert_eq!(kirp("kısa", 10), "kısa");
        let uzun = "ğ".repeat(30);
        let kesik = kirp(&uzun, 10);
        assert_eq!(kesik.chars().count(), 10);
        assert!(kesik.ends_with('…'));
    }
}
