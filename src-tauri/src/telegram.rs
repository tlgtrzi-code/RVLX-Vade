//! The user's own Telegram bot. Optional: nothing is stored or sent until they paste a bot
//! token from BotFather and message that bot themselves. The token and chat id stay in
//! `telegram.bin`, DPAPI-protected, and never enter `veri.json`, a backup or a log line.

use std::fs;

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use tauri::AppHandle;

use crate::ag::{json_al, json_gonder, Cevap};
use crate::hesap::dpapi;

const DOSYA: &str = "telegram.bin";
const GECICI: &str = "telegram.bin.yeni";
const EK: &[u8] = b"RVLX Vade telegram";
const API: &str = "https://api.telegram.org";

#[derive(Serialize, Deserialize)]
struct Saklanan {
    jeton: String,
    sohbet: i64,
    kullanici: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Durum {
    pub bagli: bool,
    pub kullanici: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BaglaSonuc {
    /// `bagli`, `sohbet_yok`, `jeton` or `baglanti`.
    pub durum: String,
    pub kullanici: Option<String>,
}

pub fn durum(app: &AppHandle) -> Durum {
    match oku(app) {
        Some(s) => Durum { bagli: true, kullanici: Some(s.kullanici) },
        None => Durum { bagli: false, kullanici: None },
    }
}

/// Checks the token, reads the latest private chat that messaged the bot, saves it and
/// sends one test line. The token is not part of any error text.
pub fn bagla(app: &AppHandle, jeton: &str) -> BaglaSonuc {
    let Some(jeton) = jeton_temiz(jeton) else {
        return BaglaSonuc { durum: "jeton".into(), kullanici: None };
    };
    let Some(kullanici) = bot_adi(&jeton) else {
        return BaglaSonuc { durum: "baglanti".into(), kullanici: None };
    };
    let Some(kullanici) = kullanici else {
        return BaglaSonuc { durum: "jeton".into(), kullanici: None };
    };
    let Some(sohbet) = son_ozel_sohbet(&jeton) else {
        return BaglaSonuc { durum: "baglanti".into(), kullanici: Some(kullanici) };
    };
    let Some(sohbet) = sohbet else {
        return BaglaSonuc { durum: "sohbet_yok".into(), kullanici: Some(kullanici.clone()) };
    };
    let kayit = Saklanan { jeton, sohbet, kullanici: kullanici.clone() };
    if yaz(app, &kayit).is_err() {
        return BaglaSonuc { durum: "baglanti".into(), kullanici: Some(kullanici) };
    }
    BaglaSonuc { durum: "bagli".into(), kullanici: Some(kullanici) }
}

pub fn kopar(app: &AppHandle) {
    if let Ok(yol) = crate::depo::veri_klasoru(app).map(|k| k.join(DOSYA)) {
        let _ = fs::remove_file(yol);
    }
}

/// Sends today's reminder. `ok` on success; `yok` when nothing is set up; `engel` when the
/// person blocked the bot; `sohbet` when that chat cannot be written; `baglanti` when
/// Telegram did not answer.
pub fn gonder(app: &AppHandle, metin: &str) -> String {
    let Some(s) = oku(app) else { return "yok".into() };
    let metin = metin_kirp(metin);
    if metin.is_empty() {
        return "yok".into();
    }
    yolla(&s.jeton, s.sohbet, &metin).into()
}

fn jeton_temiz(ham: &str) -> Option<String> {
    let j = ham.trim();
    let (sayi, gizli) = j.split_once(':')?;
    if (8..=12).contains(&sayi.len())
        && sayi.bytes().all(|b| b.is_ascii_digit())
        && (30..=64).contains(&gizli.len())
        && gizli.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'_' || b == b'-')
    {
        Some(j.to_string())
    } else {
        None
    }
}

fn bot_adi(jeton: &str) -> Option<Option<String>> {
    let cevap = json_al(&api(jeton, "getMe"));
    let Cevap::Tamam(200, govde) = cevap else { return None };
    if govde.get("ok") != Some(&Value::Bool(true)) {
        return Some(None);
    }
    let ad = govde.pointer("/result/username").and_then(Value::as_str)?;
    if (4..=32).contains(&ad.len()) && ad.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'_') {
        Some(Some(ad.to_string()))
    } else {
        Some(None)
    }
}

/// `None` means Telegram could not be reached. `Some(None)` means the bot has no private chat yet.
fn son_ozel_sohbet(jeton: &str) -> Option<Option<i64>> {
    let cevap = json_al(&api(jeton, "getUpdates"));
    let Cevap::Tamam(200, govde) = cevap else { return None };
    if govde.get("ok") != Some(&Value::Bool(true)) {
        return Some(None);
    }
    Some(ozel_sohbet_sec(&govde))
}

fn ozel_sohbet_sec(govde: &Value) -> Option<i64> {
    let dizi = govde.get("result")?.as_array()?;
    let mut secilen: Option<(i64, i64)> = None;
    for g in dizi {
        let Some(id) = g.get("update_id").and_then(Value::as_i64) else { continue };
        let Some(sohbet) = g.pointer("/message/chat").or_else(|| g.pointer("/edited_message/chat")) else { continue };
        if sohbet.get("type").and_then(Value::as_str) != Some("private") {
            continue;
        }
        let Some(sohbet_id) = sohbet.get("id").and_then(Value::as_i64) else { continue };
        if secilen.map(|(eski, _)| id >= eski).unwrap_or(true) {
            secilen = Some((id, sohbet_id));
        }
    }
    secilen.map(|(_, sohbet)| sohbet)
}

fn yolla(jeton: &str, sohbet: i64, metin: &str) -> &'static str {
    let Cevap::Tamam(_, govde) = json_gonder(
        &api(jeton, "sendMessage"),
        &json!({ "chat_id": sohbet, "text": metin }),
    ) else {
        return "baglanti";
    };
    if govde.get("ok") == Some(&Value::Bool(true)) {
        return "ok";
    }
    let aciklama = govde.get("description").and_then(Value::as_str).unwrap_or("").to_ascii_lowercase();
    if aciklama.contains("blocked") {
        "engel"
    } else if aciklama.contains("chat not found") || aciklama.contains("initiate conversation") {
        "sohbet"
    } else {
        "baglanti"
    }
}

fn api(jeton: &str, yol: &str) -> String {
    format!("{API}/bot{jeton}/{yol}")
}

fn metin_kirp(metin: &str) -> String {
    let temiz: String = metin.chars().filter(|c| *c == '\n' || !c.is_control()).take(1000).collect();
    temiz.trim().to_string()
}

fn oku(app: &AppHandle) -> Option<Saklanan> {
    let sifreli = fs::read(crate::depo::veri_klasoru(app).ok()?.join(DOSYA)).ok()?;
    let acik = dpapi::coz_ek(&sifreli, EK)?;
    let s: Saklanan = serde_json::from_slice(&acik).ok()?;
    jeton_temiz(&s.jeton)?;
    Some(s)
}

fn yaz(app: &AppHandle, s: &Saklanan) -> Result<(), String> {
    let klasor = crate::depo::veri_klasoru(app)?;
    fs::create_dir_all(&klasor).map_err(|e| e.to_string())?;
    let acik = serde_json::to_vec(s).map_err(|e| e.to_string())?;
    let sifreli = dpapi::sifrele_ek(&acik, EK).ok_or("Kayıt korunamadı.")?;
    let gecici = klasor.join(GECICI);
    fs::write(&gecici, sifreli).map_err(|e| e.to_string())?;
    fs::rename(gecici, klasor.join(DOSYA)).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::{jeton_temiz, metin_kirp, ozel_sohbet_sec};
    use serde_json::json;

    #[test]
    fn accepts_only_a_bot_token_shape() {
        let iyi = format!("123456789:{}", "A".repeat(35));
        assert_eq!(jeton_temiz(&format!("  {iyi}  ")).as_deref(), Some(iyi.as_str()));
        assert!(jeton_temiz("123:short").is_none());
        assert!(jeton_temiz("not a token").is_none());
        assert!(jeton_temiz(&format!("123456789:{}", "A".repeat(35).replace('A', " "))).is_none());
    }

    #[test]
    fn picks_the_latest_private_chat() {
        let govde = json!({
            "ok": true,
            "result": [
                { "update_id": 1, "message": { "chat": { "id": 10, "type": "private" } } },
                { "update_id": 3, "message": { "chat": { "id": -100, "type": "group" } } },
                { "update_id": 2, "message": { "chat": { "id": 20, "type": "private" } } }
            ]
        });
        assert_eq!(ozel_sohbet_sec(&govde), Some(20));
    }

    #[test]
    fn drops_control_characters_and_stops_at_one_thousand() {
        let uzun = format!("a\u{0007}b{}", "c".repeat(2000));
        let kirpik = metin_kirp(&uzun);
        assert!(kirpik.starts_with("ab"));
        assert_eq!(kirpik.chars().count(), 1000);
        assert!(!kirpik.contains('\u{0007}'));
    }
}
