/**
 * Sign-in with an ARVELX account (no licence: every account uses RVLX Vade free and without
 * limits). Shown at start when this PC has no saved session, as the family sign-in card over
 * the dimmed app (`docs/ui-standard.md` §1). Email + password, or
 * "Web sitesi ile giriş" for accounts opened with Google / Facebook (device code, approved on
 * arvelx.com). Sign-up and password reset happen on the website.
 */

import { Globe } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { HESAP_ADRESLERI } from "../arvelx";
import { AileMarka, AilePerdesi, DisBaglanti } from "../arayuz/AileKarti";
import { useDepo } from "../durum/Depo";
import {
  hesapGiris,
  hesapHatasi,
  hesapWebBaslat,
  hesapWebBekle,
  hesapWebIptal,
  type Hesap,
  type HesapHatasi,
  type WebIstegi,
} from "../platform/kopru";

export function Giris({ girdi, ilkHata }: { girdi: (h: Hesap) => void; ilkHata?: HesapHatasi | null }) {
  const { t } = useDepo();
  const [eposta, setEposta] = useState("");
  const [sifre, setSifre] = useState("");
  const [bekliyor, setBekliyor] = useState(false);
  const [hata, setHata] = useState<HesapHatasi | null>(ilkHata ?? null);
  const [web, setWeb] = useState<WebIstegi | null>(null);
  const sayac = useRef<number | null>(null);

  // Poll while the website sign-in waits for approval.
  useEffect(() => {
    if (!web) return;
    const bitis = Date.now() + web.sureSaniye * 1000;
    let iptal = false;
    const sor = async () => {
      if (iptal) return;
      if (Date.now() > bitis) {
        setWeb(null);
        setHata("KOD_GECERSIZ");
        return;
      }
      try {
        const h = await hesapWebBekle();
        if (iptal) return;
        if (h) {
          girdi(h);
          return;
        }
      } catch (e) {
        if (iptal) return;
        setWeb(null);
        setHata(hesapHatasi(e));
        return;
      }
      sayac.current = window.setTimeout(() => void sor(), web.aralikSaniye * 1000);
    };
    sayac.current = window.setTimeout(() => void sor(), web.aralikSaniye * 1000);
    return () => {
      iptal = true;
      if (sayac.current) window.clearTimeout(sayac.current);
    };
  }, [web, girdi]);

  async function gonder(e: FormEvent) {
    e.preventDefault();
    if (bekliyor) return;
    setBekliyor(true);
    setHata(null);
    try {
      girdi(await hesapGiris(eposta.trim(), sifre));
    } catch (err) {
      setHata(hesapHatasi(err));
      setSifre("");
    } finally {
      setBekliyor(false);
    }
  }

  async function webBaslat() {
    setHata(null);
    setBekliyor(true);
    try {
      setWeb(await hesapWebBaslat());
    } catch (err) {
      setHata(hesapHatasi(err));
    } finally {
      setBekliyor(false);
    }
  }

  function webIptal() {
    void hesapWebIptal();
    setWeb(null);
  }

  return (
    <AilePerdesi tur="giris" etiket="giris-baslik">
      <AileMarka />
      {web ? (
        <div className="aile-govde aile-form">
          <div>
            <h2 id="giris-baslik">{t("giris.webBaslik")}</h2>
            <p className="aile-alt-satir">{t("giris.webMetin")}</p>
          </div>
          <div className="web-kod" aria-live="polite">
            {web.kullaniciKodu}
          </div>
          <p className="aile-alt-satir" style={{ textAlign: "center" }}>
            {t("giris.webBekleniyor")}
          </p>
          <button type="button" className="aile-dugme ikincil" onClick={() => void webBaslat()} disabled={bekliyor}>
            <Globe aria-hidden />
            {t("giris.webTekrar")}
          </button>
          <button type="button" className="aile-dugme ikincil" onClick={webIptal}>
            {t("eylem.vazgec")}
          </button>
        </div>
      ) : (
        <form className="aile-govde aile-form" onSubmit={(e) => void gonder(e)}>
          <div>
            <h2 id="giris-baslik">{t("giris.kartBaslik")}</h2>
            <p className="aile-alt-satir">{t("giris.kartAlt")}</p>
          </div>
          {hata && (
            <div className="aile-hata" role="alert">
              {t(`hesapHata.${hata}`)}
            </div>
          )}
          <label className="aile-alan">
            {t("giris.eposta")}
            <input
              id="g-eposta"
              type="email"
              autoComplete="username"
              value={eposta}
              onChange={(e) => setEposta(e.target.value)}
              maxLength={320}
              required
              data-ilk-odak
              autoFocus
            />
          </label>
          <label className="aile-alan">
            {t("giris.sifre")}
            <input
              id="g-sifre"
              type="password"
              autoComplete="current-password"
              value={sifre}
              onChange={(e) => setSifre(e.target.value)}
              maxLength={128}
              required
            />
          </label>
          <button className="aile-dugme birincil" type="submit" disabled={bekliyor || !eposta.trim() || !sifre}>
            {bekliyor ? t("giris.giriliyor") : t("giris.giris")}
          </button>
          <div className="aile-iki-baglanti">
            <DisBaglanti url={HESAP_ADRESLERI.kayit}>{t("giris.hesapOlustur")}</DisBaglanti>
            <DisBaglanti url={HESAP_ADRESLERI.sifre}>{t("giris.sifreUnuttum")}</DisBaglanti>
          </div>
          {/* Accounts opened with Google / Facebook have no password: device sign-in on arvelx.com. */}
          <div className="aile-ayrac">{t("giris.veya")}</div>
          <button className="aile-dugme ikincil" type="button" onClick={() => void webBaslat()} disabled={bekliyor} aria-describedby="g-web-alt">
            <Globe aria-hidden />
            {t("giris.web")}
          </button>
          <span id="g-web-alt" className="aile-alt-satir" style={{ textAlign: "center", marginTop: -6 }}>
            {t("giris.webAlt")}
          </span>
        </form>
      )}
    </AilePerdesi>
  );
}
