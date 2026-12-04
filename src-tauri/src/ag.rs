//! HTTPS for the shell: the ARVELX account (License Manager identity) and release downloads.
//! The page itself only talks to api.github.com (release list) and the exchange-rate API.

use std::sync::{Arc, OnceLock};
use std::time::Duration;

/// One agent for the whole app (keeps connections; Windows' own TLS through native-tls).
pub fn ajan() -> &'static ureq::Agent {
    static AJAN: OnceLock<ureq::Agent> = OnceLock::new();
    AJAN.get_or_init(|| {
        let mut kurucu = ureq::AgentBuilder::new()
            .timeout_connect(Duration::from_secs(10))
            .timeout_read(Duration::from_secs(30))
            .timeout_write(Duration::from_secs(30))
            .user_agent(concat!("RVLX-Vade/", env!("CARGO_PKG_VERSION")));
        if let Ok(tls) = native_tls::TlsConnector::new() {
            kurucu = kurucu.tls_connector(Arc::new(tls));
        }
        kurucu.build()
    })
}

/// The answer of a JSON POST: status and body (an error status is an answer, not a failure).
pub enum Cevap {
    Tamam(u16, serde_json::Value),
    /// No answer at all: offline, DNS, TLS or a timeout.
    Ulasilamadi,
}

pub fn json_al(adres: &str) -> Cevap {
    let yanit = match ajan().get(adres).timeout(Duration::from_secs(20)).call() {
        Ok(y) => y,
        Err(ureq::Error::Status(_, y)) => y,
        Err(ureq::Error::Transport(_)) => return Cevap::Ulasilamadi,
    };
    let durum = yanit.status();
    let govde = yanit.into_json::<serde_json::Value>().unwrap_or(serde_json::Value::Null);
    Cevap::Tamam(durum, govde)
}

pub fn json_gonder(adres: &str, govde: &serde_json::Value) -> Cevap {
    let istek = ajan()
        .post(adres)
        .set("Accept", "application/json")
        .timeout(Duration::from_secs(20));
    let yanit = match istek.send_json(govde) {
        Ok(y) => y,
        Err(ureq::Error::Status(_, y)) => y,
        Err(ureq::Error::Transport(_)) => return Cevap::Ulasilamadi,
    };
    let durum = yanit.status();
    let govde = yanit.into_json::<serde_json::Value>().unwrap_or(serde_json::Value::Null);
    Cevap::Tamam(durum, govde)
}
