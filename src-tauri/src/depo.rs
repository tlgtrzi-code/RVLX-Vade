//! The data file and its backups, and exports into the user's Downloads folder.
//!
//! `%APPDATA%\com.rvlx.vade\veri.json` holds everything. Each write goes to a temporary file
//! first and is then renamed over the old one, so a crash or power cut never leaves half a
//! file. Before the first write of a day the previous file is copied to `yedekler\`
//! (`veri-YYYY-MM-DD.json`); the newest 14 copies are kept.

use std::fs;
use std::io::{ErrorKind, Write};
use std::path::{Path, PathBuf};

use tauri::{AppHandle, Manager};

const VERI: &str = "veri.json";
const GECICI: &str = "veri.json.yeni";
pub const YEDEK_KLASORU: &str = "yedekler";
const YEDEK_SAYISI: usize = 14;
/// Far above any real use (thousands of records are a few hundred KB).
const EN_BUYUK_BOYUT: usize = 20 * 1024 * 1024;

pub fn veri_klasoru(app: &AppHandle) -> Result<PathBuf, String> {
    app.path().app_data_dir().map_err(|e| format!("Veri klasörü bulunamadı: {e}"))
}

pub fn oku(app: &AppHandle) -> Result<Option<String>, String> {
    let yol = veri_klasoru(app)?.join(VERI);
    match fs::read_to_string(&yol) {
        Ok(metin) => Ok(Some(metin)),
        Err(e) if e.kind() == ErrorKind::NotFound => Ok(None),
        Err(e) => Err(format!("{}: {e}", yol.display())),
    }
}

pub fn yaz(app: &AppHandle, icerik: &str, gun: &str) -> Result<(), String> {
    if !gecerli_gun(gun) {
        return Err("Geçersiz tarih.".into());
    }
    if icerik.len() > EN_BUYUK_BOYUT {
        return Err("Veri çok büyük.".into());
    }
    let klasor = veri_klasoru(app)?;
    fs::create_dir_all(&klasor).map_err(|e| e.to_string())?;
    let yol = klasor.join(VERI);
    if yol.exists() {
        gunluk_yedek(&klasor, &yol, gun);
    }
    let gecici = klasor.join(GECICI);
    {
        let mut dosya = fs::File::create(&gecici).map_err(|e| e.to_string())?;
        dosya.write_all(icerik.as_bytes()).map_err(|e| e.to_string())?;
        dosya.sync_all().map_err(|e| e.to_string())?;
    }
    // On Windows `rename` replaces the target in one step (MoveFileEx, REPLACE_EXISTING).
    fs::rename(&gecici, &yol).map_err(|e| e.to_string())
}

/// Copies the current file aside before the day's first write. A failed backup never blocks saving.
fn gunluk_yedek(klasor: &Path, yol: &Path, gun: &str) {
    let yedekler = klasor.join(YEDEK_KLASORU);
    if fs::create_dir_all(&yedekler).is_err() {
        return;
    }
    let yedek = yedekler.join(format!("veri-{gun}.json"));
    if yedek.exists() {
        return;
    }
    if fs::copy(yol, &yedek).is_ok() {
        budama(&yedekler);
    }
}

fn budama(yedekler: &Path) {
    let Ok(girdiler) = fs::read_dir(yedekler) else { return };
    let mut adlar: Vec<String> = girdiler
        .filter_map(|g| g.ok())
        .filter_map(|g| g.file_name().into_string().ok())
        .filter(|ad| ad.starts_with("veri-") && ad.ends_with(".json"))
        .collect();
    // "veri-YYYY-MM-DD.json" sorts by date.
    adlar.sort();
    let fazla = adlar.len().saturating_sub(YEDEK_SAYISI);
    for ad in adlar.iter().take(fazla) {
        let _ = fs::remove_file(yedekler.join(ad));
    }
}

pub fn gecerli_gun(gun: &str) -> bool {
    let b = gun.as_bytes();
    b.len() == 10
        && b.iter().enumerate().all(|(i, c)| if i == 4 || i == 7 { *c == b'-' } else { c.is_ascii_digit() })
}

/// A safe file name for an export: letters, digits, `.`, `-`, `_`, and one of our extensions.
pub fn temiz_ad(ad: &str) -> Result<(String, String), String> {
    let (kok, uzanti) = ad.rsplit_once('.').ok_or("Geçersiz dosya adı.")?;
    if !matches!(uzanti, "json" | "csv" | "ics" | "xlsx") {
        return Err("Bu dosya türü kaydedilemez.".into());
    }
    let kok: String = kok
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() || c == '-' || c == '_' || c == '.' { c } else { '-' })
        .take(80)
        .collect();
    let kok = kok.trim_matches('.').to_string();
    if kok.is_empty() {
        return Err("Geçersiz dosya adı.".into());
    }
    Ok((kok, uzanti.to_string()))
}

fn base64_deger(b: u8) -> Option<u8> {
    match b {
        b'A'..=b'Z' => Some(b - b'A'),
        b'a'..=b'z' => Some(b - b'a' + 26),
        b'0'..=b'9' => Some(b - b'0' + 52),
        b'+' => Some(62),
        b'/' => Some(63),
        _ => None,
    }
}

fn base64_coz(metin: &str) -> Option<Vec<u8>> {
    let baytlar: Vec<u8> = metin.bytes().filter(|b| !b.is_ascii_whitespace()).collect();
    if baytlar.len() % 4 != 0 {
        return None;
    }
    let mut cikti = Vec::with_capacity((baytlar.len() / 4) * 3);
    for parca in baytlar.chunks_exact(4) {
        let a = base64_deger(parca[0])?;
        let b = base64_deger(parca[1])?;
        cikti.push((a << 2) | (b >> 4));
        if parca[2] != b'=' {
            let c = base64_deger(parca[2])?;
            cikti.push((b << 4) | (c >> 2));
            if parca[3] != b'=' {
                let d = base64_deger(parca[3])?;
                cikti.push((c << 6) | d);
            }
        }
    }
    Some(cikti)
}

/// Writes an export into Downloads (Documents if there is none) without overwriting, and returns its path.
pub fn disari_kaydet(app: &AppHandle, dosya_adi: &str, icerik: &str) -> Result<PathBuf, String> {
    if icerik.len() > EN_BUYUK_BOYUT {
        return Err("Dosya çok büyük.".into());
    }
    let (kok, uzanti) = temiz_ad(dosya_adi)?;
    let klasor = app
        .path()
        .download_dir()
        .or_else(|_| app.path().document_dir())
        .map_err(|e| format!("İndirilenler klasörü bulunamadı: {e}"))?;
    fs::create_dir_all(&klasor).map_err(|e| e.to_string())?;
    let mut yol = klasor.join(format!("{kok}.{uzanti}"));
    let mut sira = 2;
    while yol.exists() {
        yol = klasor.join(format!("{kok} ({sira}).{uzanti}"));
        sira += 1;
    }
    if let Some(b64) = icerik.strip_prefix("base64:") {
        let baytlar = base64_coz(b64).ok_or("Geçersiz dosya verisi.")?;
        fs::write(&yol, &baytlar).map_err(|e| e.to_string())?;
    } else {
        fs::write(&yol, icerik).map_err(|e| e.to_string())?;
    }
    Ok(yol)
}

#[cfg(test)]
mod tests {
    use super::{base64_coz, gecerli_gun, temiz_ad};

    #[test]
    fn accepts_only_day_strings() {
        assert!(gecerli_gun("2026-11-26"));
        assert!(!gecerli_gun("2026-11-2"));
        assert!(!gecerli_gun("../../x.json"));
        assert!(!gecerli_gun("2026/11/26"));
    }

    #[test]
    fn export_names_cannot_leave_the_folder() {
        assert_eq!(temiz_ad("rvlx-vade-2026-11-26.csv").unwrap(), ("rvlx-vade-2026-11-26".into(), "csv".into()));
        assert_eq!(temiz_ad("rvlx-vade-2026-11-26.xlsx").unwrap(), ("rvlx-vade-2026-11-26".into(), "xlsx".into()));
        assert_eq!(temiz_ad("..\\..\\evil.ics").unwrap().0, "-..-evil");
        assert!(temiz_ad("x.exe").is_err());
        assert!(temiz_ad("noext").is_err());
    }

    #[test]
    fn decodes_base64_payloads() {
        assert_eq!(base64_coz("UldMWCBWYWRl").unwrap(), b"RWLX Vade");
        assert_eq!(base64_coz("UEs=").unwrap(), b"PK");
    }
}
