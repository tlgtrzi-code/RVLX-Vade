/**
 * Updates: the optional update window (sidebar button) and the required-update card, which
 * covers the whole app until the user updates (`platform/guncelleme.ts` decides which).
 * "Şimdi güncelle" / "Kur ve yeniden başlat" downloads the installer in the shell, checks it
 * against the release's SHA256SUMS.txt, starts it and quits; without an installer asset the
 * release page opens. The required one is the family card (`docs/ui-standard.md` §2) and always
 * offers "Takıldı mı? Siteden indir", so a stalled download never leaves the user stuck.
 */

import { ArrowDownCircle, ExternalLink } from "lucide-react";
import { useEffect, useState } from "react";
import { URUN_SAYFASI } from "../arvelx";
import { AilePerdesi, DisBaglanti } from "../arayuz/AileKarti";
import { Modal } from "../arayuz/ortak";
import { useDepo } from "../durum/Depo";
import { baglantiAc, guncellemeyiKur, indirmeyiDinle } from "../platform/kopru";
import type { YeniSurum } from "../platform/guncelleme";

type Asama =
  | { tur: "bos" }
  | { tur: "iniyor"; inen: number; toplam: number }
  | { tur: "kuruluyor" }
  | { tur: "hata"; mesaj: string };

/** Percent of the download, or null while the size is not known yet. */
function yuzdesi(a: Extract<Asama, { tur: "iniyor" }>): number | null {
  return a.toplam > 0 ? Math.min(100, Math.round((a.inen / a.toplam) * 100)) : null;
}

/** Bytes → "38" (MB, whole numbers; one decimal below 10 MB). */
export function mbBicimle(bayt: number): string {
  const mb = bayt / (1024 * 1024);
  return mb < 10 ? mb.toFixed(1) : String(Math.round(mb));
}

function useKurulum(surum: YeniSurum) {
  const [asama, setAsama] = useState<Asama>({ tur: "bos" });

  useEffect(() => {
    let birak: (() => void) | undefined;
    void indirmeyiDinle((inen, toplam) => {
      setAsama((a) => (a.tur === "iniyor" ? { tur: "iniyor", inen, toplam } : a));
    }).then((f) => (birak = f));
    return () => birak?.();
  }, []);

  async function baslat() {
    if (!surum.kurulum || !surum.ozetler) {
      await baglantiAc(surum.adres);
      return;
    }
    setAsama({ tur: "iniyor", inen: 0, toplam: 0 });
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
    const yuzde = yuzdesi(asama);
    return (
      <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 6 }} aria-live="polite">
        <div className="indirme-cubugu" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={yuzde ?? undefined}>
          <div style={{ width: `${yuzde ?? 8}%` }} />
        </div>
        <span className="soluk" style={{ fontSize: 12.5 }}>
          {yuzde === null ? t("guncelleme.hazirlaniyor") : t("guncelleme.indiriliyor", { yuzde })}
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

/** The forced-update family card: installed → new version, notes, progress, button, fallback link. */
export function ZorunluGuncelleme({ surum }: { surum: YeniSurum }) {
  const { t } = useDepo();
  const { asama, baslat, mesgul } = useKurulum(surum);
  const yuzde = asama.tur === "iniyor" ? yuzdesi(asama) : asama.tur === "kuruluyor" ? 100 : null;
  return (
    <AilePerdesi tur="guncelleme" etiket="zorunlu-baslik" rol="alertdialog">
      <div className="aile-marka">
        <img src="/logo.png" alt="RVLX Vade" width={64} height={64} className="aile-urun-ikon" />
        <div className="aile-surum-etiket" style={{ marginTop: 8 }}>
          {t("zorunlu.yuklu")}
        </div>
        <div className="aile-surum eski">{__SURUM__}</div>
        <div className="aile-surum-etiket" style={{ marginTop: 6 }}>
          {t("zorunlu.yeni")}
        </div>
        <div className="aile-surum yeni">{surum.surum}</div>
        <div className="aile-rozet uyari">{t("zorunlu.rozet")}</div>
      </div>
      <div className="aile-govde aile-guncelleme-govde">
        <h2 id="zorunlu-baslik">{t("guncelleme.zorunluBaslik")}</h2>
        <p className="aile-metin">{t("zorunlu.metin")}</p>
        {surum.notlar.length > 0 && (
          <div className="aile-notlar">
            <div className="aile-notlar-baslik">{t("zorunlu.yenilikler")}</div>
            <ul>
              {surum.notlar.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          </div>
        )}
        {asama.tur === "hata" && (
          <div className="aile-hata" role="alert">
            {t("guncelleme.hata", { mesaj: asama.mesaj })}
          </div>
        )}
        <div className="aile-ilerleme" aria-live="polite">
          {(asama.tur === "iniyor" || asama.tur === "kuruluyor") && (
            <>
              <div className="aile-cubuk" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={yuzde ?? undefined}>
                <div style={{ width: `${yuzde ?? 6}%` }} />
              </div>
              <div className="aile-ilerleme-yazi">
                <span>{asama.tur === "kuruluyor" ? t("guncelleme.kuruluyor") : t("zorunlu.iniyor")}</span>
                {asama.tur === "iniyor" && asama.toplam > 0 && (
                  <span className="aile-mono">{t("zorunlu.mb", { inen: mbBicimle(asama.inen), toplam: mbBicimle(asama.toplam) })}</span>
                )}
              </div>
            </>
          )}
        </div>
        <button type="button" className="aile-dugme birincil" onClick={() => void baslat()} disabled={mesgul} data-ilk-odak>
          {t("zorunlu.kur")}
        </button>
        <DisBaglanti url={URUN_SAYFASI} className="aile-baglanti ortali">
          {t("zorunlu.takildi")}
        </DisBaglanti>
      </div>
    </AilePerdesi>
  );
}
