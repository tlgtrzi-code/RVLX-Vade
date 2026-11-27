/**
 * Updates: the optional update window (sidebar button) and the required-update screen, which
 * replaces the whole app until the user updates (`platform/guncelleme.ts` decides which).
 * "Şimdi güncelle" downloads the installer in the shell, checks it against the release's
 * SHA256SUMS.txt, starts it and quits; without an installer asset the release page opens.
 */

import { ArrowDownCircle, ExternalLink } from "lucide-react";
import { useEffect, useState } from "react";
import { Modal } from "../arayuz/ortak";
import { useDepo } from "../durum/Depo";
import { baglantiAc, guncellemeyiKur, indirmeyiDinle } from "../platform/kopru";
import type { YeniSurum } from "../platform/guncelleme";

type Asama = { tur: "bos" } | { tur: "iniyor"; yuzde: number | null } | { tur: "kuruluyor" } | { tur: "hata"; mesaj: string };

function useKurulum(surum: YeniSurum) {
  const [asama, setAsama] = useState<Asama>({ tur: "bos" });

  useEffect(() => {
    let birak: (() => void) | undefined;
    void indirmeyiDinle((inen, toplam) => {
      setAsama((a) => (a.tur === "iniyor" ? { tur: "iniyor", yuzde: toplam > 0 ? Math.min(100, Math.round((inen / toplam) * 100)) : null } : a));
    }).then((f) => (birak = f));
    return () => birak?.();
  }, []);

  async function baslat() {
    if (!surum.kurulum || !surum.ozetler) {
      await baglantiAc(surum.adres);
      return;
    }
    setAsama({ tur: "iniyor", yuzde: null });
    try {
      await guncellemeyiKur(surum.kurulum, surum.ozetler);
      setAsama({ tur: "kuruluyor" });
    } catch (e) {
      setAsama({ tur: "hata", mesaj: String(e) });
    }
  }

  return { asama, baslat, mesgul: asama.tur === "iniyor" || asama.tur === "kuruluyor" };
}

function Durum({ asama }: { asama: Asama }) {
  const { t } = useDepo();
  if (asama.tur === "iniyor") {
    return (
      <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 6 }} aria-live="polite">
        <div className="indirme-cubugu" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={asama.yuzde ?? undefined}>
          <div style={{ width: `${asama.yuzde ?? 8}%` }} />
        </div>
        <span className="soluk" style={{ fontSize: 12.5 }}>
          {asama.yuzde === null ? t("guncelleme.hazirlaniyor") : t("guncelleme.indiriliyor", { yuzde: asama.yuzde })}
        </span>
      </div>
    );
  }
  if (asama.tur === "kuruluyor") return <p aria-live="polite">{t("guncelleme.kuruluyor")}</p>;
  if (asama.tur === "hata") {
    return (
      <div className="hata-kutu" role="alert" style={{ padding: "10px 12px", borderRadius: 10, color: "var(--kritik-metin)", background: "rgb(220 60 61 / 10%)" }}>
        {t("guncelleme.hata", { mesaj: asama.mesaj })}
      </div>
    );
  }
  return null;
}

export function GuncellemePenceresi({ surum, kapat }: { surum: YeniSurum; kapat: () => void }) {
  const { t } = useDepo();
  const { asama, baslat, mesgul } = useKurulum(surum);
  return (
    <Modal
      baslik={t("guncelleme.baslik", { surum: surum.surum })}
      kapat={() => !mesgul && kapat()}
      altKisim={
        <div className="sag">
          <button className="dugme" onClick={() => void baglantiAc(surum.adres)}>
            <ExternalLink />
            {t("guncelleme.sayfa")}
          </button>
          <button className="dugme" onClick={kapat} disabled={mesgul}>
            {t("guncelleme.sonra")}
          </button>
          <button className="dugme birincil" onClick={() => void baslat()} disabled={mesgul} data-ilk-odak>
            <ArrowDownCircle />
            {t("guncelleme.simdi")}
          </button>
        </div>
      }
    >
      <p style={{ margin: "0 0 12px" }}>{t("guncelleme.metin")}</p>
      <Durum asama={asama} />
    </Modal>
  );
}

export function ZorunluGuncelleme({ surum }: { surum: YeniSurum }) {
  const { t } = useDepo();
  const { asama, baslat, mesgul } = useKurulum(surum);
  return (
    <div className="tam-ekran">
      <div className="zorunlu-kutu" role="alertdialog" aria-modal="true" aria-labelledby="zorunlu-baslik">
        <img src="/logo.png" alt="" />
        <h1 id="zorunlu-baslik" style={{ fontSize: 22 }}>
          {t("guncelleme.zorunluBaslik")}
        </h1>
        <p>{t("guncelleme.zorunluMetin", { surum: surum.surum })}</p>
        <Durum asama={asama} />
        <button className="dugme birincil" onClick={() => void baslat()} disabled={mesgul} autoFocus>
          <ArrowDownCircle />
          {t("guncelleme.simdi")}
        </button>
        <button className="dugme" onClick={() => void baglantiAc(surum.adres)}>
          <ExternalLink />
          {t("guncelleme.sayfa")}
        </button>
        <span className="soluk" style={{ fontSize: 12 }}>
          {t("ayar.surum", { surum: __SURUM__ })} → {surum.surum}
        </span>
      </div>
    </div>
  );
}
