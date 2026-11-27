//! In-app update: downloads the installer of the newest release from the public release
//! repository, checks it against that release's `SHA256SUMS.txt`, starts it and quits.
//! Only addresses under the repository's own release downloads are accepted.

use std::fs;
use std::io::{Read, Write};
use std::path::PathBuf;
use std::time::Duration;

use serde::Serialize;
use sha2::{Digest, Sha256};
use tauri::{AppHandle, Emitter};

use crate::ag::ajan;

const ON_EK: &str = "https://github.com/tlgtrzi-code/RVLX-Vade/releases/download/";
const ILERLEME_OLAYI: &str = "vade://indirme";
/// Far above the real installer (a few MB); stops a runaway download.
const EN_BUYUK: u64 = 300 * 1024 * 1024;

#[derive(Serialize, Clone)]
struct Ilerleme {
    inen: u64,
    toplam: u64,
}

/// "…/download/rvlx-vade-v1.2.0/RVLX-Vade-Setup-1.2.0.exe" → the file name, when the address
/// is one of ours and names an installer.
pub fn kurulum_adi(adres: &str) -> Option<&str> {
    let kalan = adres.strip_prefix(ON_EK)?;
    let (etiket, ad) = kalan.split_once('/')?;
    let gecerli_etiket = etiket.starts_with("rvlx-vade-v") || etiket.starts_with('v');
    let surum = ad.strip_prefix("RVLX-Vade-Setup-")?.strip_suffix(".exe")?;
    let surum_gecerli = surum.split('.').count() == 3 && surum.split('.').all(|p| !p.is_empty() && p.chars().all(|c| c.is_ascii_digit()));
    (gecerli_etiket && surum_gecerli && !etiket.contains(['/', '\\', '?', '#'])).then_some(ad)
}

fn ozetler_adresi_gecerli(adres: &str) -> bool {
    adres
        .strip_prefix(ON_EK)
        .and_then(|k| k.split_once('/'))
        .is_some_and(|(etiket, ad)| ad == "SHA256SUMS.txt" && !etiket.is_empty() && !etiket.contains(['\\', '?', '#']))
}

/// The hash `SHA256SUMS.txt` gives for `ad` ("<hex>  <name>" or "<hex> *<name>").
pub fn ozet_bul(ozetler: &str, ad: &str) -> Option<String> {
    ozetler.lines().find_map(|satir| {
        let mut parca = satir.split_whitespace();
        let ozet = parca.next()?;
        let dosya = parca.next()?.trim_start_matches('*');
        (dosya == ad && ozet.len() == 64 && ozet.chars().all(|c| c.is_ascii_hexdigit())).then(|| ozet.to_ascii_lowercase())
    })
}

fn indir_metin(adres: &str) -> Result<String, String> {
    let yanit = ajan().get(adres).timeout(Duration::from_secs(30)).call().map_err(|_| "İndirilemedi.".to_string())?;
    let mut metin = String::new();
    yanit.into_reader().take(64 * 1024).read_to_string(&mut metin).map_err(|_| "İndirilemedi.".to_string())?;
    Ok(metin)
}

fn indir_dosya(app: &AppHandle, adres: &str, hedef: &PathBuf) -> Result<String, String> {
    let yanit = ajan().get(adres).call().map_err(|_| "İndirilemedi.".to_string())?;
    let toplam = yanit.header("Content-Length").and_then(|u| u.parse::<u64>().ok()).unwrap_or(0);
    if toplam > EN_BUYUK {
        return Err("Dosya beklenenden büyük.".into());
    }
    let mut okuyucu = yanit.into_reader().take(EN_BUYUK + 1);
    let mut dosya = fs::File::create(hedef).map_err(|e| e.to_string())?;
    let mut ozet = Sha256::new();
    let mut tampon = vec![0u8; 64 * 1024];
    let mut inen: u64 = 0;
    let mut son_bildirim: u64 = 0;
    loop {
        let n = okuyucu.read(&mut tampon).map_err(|_| "İndirme yarıda kaldı.".to_string())?;
        if n == 0 {
            break;
        }
        inen += n as u64;
        if inen > EN_BUYUK {
            return Err("Dosya beklenenden büyük.".into());
        }
        ozet.update(&tampon[..n]);
        dosya.write_all(&tampon[..n]).map_err(|e| e.to_string())?;
        if inen - son_bildirim >= 256 * 1024 {
            son_bildirim = inen;
            let _ = app.emit(ILERLEME_OLAYI, Ilerleme { inen, toplam });
        }
    }
    dosya.sync_all().map_err(|e| e.to_string())?;
    let _ = app.emit(ILERLEME_OLAYI, Ilerleme { inen, toplam: toplam.max(inen) });
    Ok(ozet.finalize().iter().map(|b| format!("{b:02x}")).collect())
}

/// Downloads, verifies and starts the installer, then quits so it can replace the app.
pub fn kur(app: &AppHandle, kurulum: &str, ozetler: &str) -> Result<(), String> {
    let ad = kurulum_adi(kurulum).ok_or("Bu adres kabul edilmiyor.")?.to_string();
    if !ozetler_adresi_gecerli(ozetler) {
        return Err("Bu adres kabul edilmiyor.".into());
    }
    let beklenen = ozet_bul(&indir_metin(ozetler)?, &ad).ok_or("Sürümün doğrulama bilgisi bulunamadı.")?;
    let klasor = std::env::temp_dir().join("rvlx-vade-guncelleme");
    let _ = fs::remove_dir_all(&klasor);
    fs::create_dir_all(&klasor).map_err(|e| e.to_string())?;
    let hedef = klasor.join(&ad);
    let gelen = indir_dosya(app, kurulum, &hedef)?;
    if gelen != beklenen {
        let _ = fs::remove_file(&hedef);
        return Err("İndirilen dosya doğrulanamadı; güncelleme kurulmadı.".into());
    }
    crate::sistem::calistir(&hedef)?;
    let tutamac = app.clone();
    std::thread::spawn(move || {
        // Give the installer a moment to start before the app lets go of its files.
        std::thread::sleep(Duration::from_millis(800));
        tutamac.exit(0);
    });
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::{kurulum_adi, ozet_bul, ozetler_adresi_gecerli};

    #[test]
    fn accepts_only_our_installer_addresses() {
        let iyi = "https://github.com/tlgtrzi-code/RVLX-Vade/releases/download/rvlx-vade-v1.2.0/RVLX-Vade-Setup-1.2.0.exe";
        assert_eq!(kurulum_adi(iyi), Some("RVLX-Vade-Setup-1.2.0.exe"));
        assert_eq!(kurulum_adi("https://github.com/baska/RVLX-Vade/releases/download/v1.2.0/RVLX-Vade-Setup-1.2.0.exe"), None);
        assert_eq!(kurulum_adi("https://github.com/tlgtrzi-code/RVLX-Vade/releases/download/rvlx-vade-v1.2.0/kotu.exe"), None);
        assert_eq!(kurulum_adi("https://github.com/tlgtrzi-code/RVLX-Vade/releases/download/rvlx-vade-v1.2.0/RVLX-Vade-Setup-1.2.0.exe.bat"), None);
        assert!(ozetler_adresi_gecerli("https://github.com/tlgtrzi-code/RVLX-Vade/releases/download/rvlx-vade-v1.2.0/SHA256SUMS.txt"));
        assert!(!ozetler_adresi_gecerli("https://example.com/SHA256SUMS.txt"));
    }

    #[test]
    fn finds_the_hash_of_one_file() {
        let h = "a".repeat(64);
        let metin = format!("{}  RVLX-Vade-Setup-1.1.0.exe\n{h} *RVLX-Vade-Setup-1.2.0.exe\n", "b".repeat(64));
        assert_eq!(ozet_bul(&metin, "RVLX-Vade-Setup-1.2.0.exe"), Some(h));
        assert_eq!(ozet_bul(&metin, "yok.exe"), None);
    }
}
