/** Optional Telegram reminders through a bot the user creates themselves. */

import { useEffect, useState } from "react";
import { TAURI, baglantiAc, telegramBagla, telegramDurum, telegramGonder, telegramKopar, type TelegramDurum, type TelegramGonder } from "../platform/kopru";
import type { Ceviri } from "../dil";
import { useDepo } from "../durum/Depo";

const BOTFATHER = "https://t.me/BotFather";

function gonderSonucu(kod: TelegramGonder, t: Ceviri): [string, "bilgi" | "hata"] {
  if (kod === "ok") return [t("ayar.telegramDenendi"), "bilgi"];
  if (kod === "engel") return [t("ayar.telegramHata.engel"), "hata"];
  if (kod === "sohbet") return [t("ayar.telegramHata.sohbet"), "hata"];
  return [t("ayar.telegramHata.baglanti"), "hata"];
}

export function TelegramAyari() {
  const { t, bildir } = useDepo();
  const [durum, setDurum] = useState<TelegramDurum>({ bagli: false, kullanici: null });
  const [jeton, setJeton] = useState("");
  const [mesgul, setMesgul] = useState(false);

  useEffect(() => {
    void telegramDurum().then(setDurum);
  }, []);

  async function bagla() {
    setMesgul(true);
    try {
      const sonuc = await telegramBagla(jeton);
      if (sonuc.durum === "bagli") {
        setJeton("");
        setDurum({ bagli: true, kullanici: sonuc.kullanici });
        bildir(...gonderSonucu(await telegramGonder(t("ayar.telegramDeneme")), t));
        return;
      }
      if (sonuc.durum === "sohbet_yok" && sonuc.kullanici) {
        await baglantiAc(`https://t.me/${sonuc.kullanici}`);
      }
      const hata =
        sonuc.durum === "jeton"
          ? t("ayar.telegramHata.jeton")
          : sonuc.durum === "sohbet_yok"
            ? t("ayar.telegramHata.sohbet_yok")
            : t("ayar.telegramHata.baglanti");
      bildir(hata, "hata");
    } finally {
      setMesgul(false);
    }
  }

  async function dene() {
    setMesgul(true);
    try {
      bildir(...gonderSonucu(await telegramGonder(t("ayar.telegramDeneme")), t));
    } finally {
      setMesgul(false);
    }
  }

  async function kopar() {
    await telegramKopar();
    setDurum({ bagli: false, kullanici: null });
    setJeton("");
  }

  return (
    <div className="ayar-satir" style={{ alignItems: "flex-start" }}>
      <div className="yazi">
        <strong>{t("ayar.telegram")}</strong>
        <span>{t("ayar.telegramAlt")}</span>
        {TAURI && !durum.bagli && (
          <>
            <span>{t("ayar.telegramAdim1")}</span>
            <span>{t("ayar.telegramAdim2")}</span>
          </>
        )}
        {!TAURI && <span>{t("ayar.telegramKuruluDegil")}</span>}
      </div>
      {durum.bagli ? (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
          <span className="rozet iyi">{t("ayar.telegramBagli", { ad: durum.kullanici ?? "" })}</span>
          <button className="dugme" type="button" disabled={mesgul} onClick={() => void dene()}>
            {t("ayar.telegramDene")}
          </button>
          <button className="dugme" type="button" onClick={() => void kopar()}>
            {t("ayar.telegramKaldir")}
          </button>
        </div>
      ) : (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
          <button className="dugme" type="button" onClick={() => void baglantiAc(BOTFATHER)}>
            {t("ayar.telegramBot")}
          </button>
          <input
            className="girdi"
            type="password"
            autoComplete="off"
            spellCheck={false}
            value={jeton}
            placeholder={t("ayar.telegramJeton")}
            aria-label={t("ayar.telegramJeton")}
            disabled={!TAURI || mesgul}
            onChange={(e) => setJeton(e.target.value)}
          />
          <button className="dugme birincil" type="button" disabled={!TAURI || mesgul || !jeton.trim()} onClick={() => void bagla()}>
            {t("ayar.telegramBagla")}
          </button>
        </div>
      )}
    </div>
  );
}
