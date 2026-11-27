/**
 * Sign-in with an ARVELX account (no licence: every account uses RVLX Vade free and without
 * limits). Shown at start when this PC has no saved session. Email + password, or
 * "Web sitesi ile giriş" for accounts opened with Google / Facebook (device code, approved on
 * arvelx.com). Sign-up and password reset happen on the website.
 */

import { BellRing, CalendarCheck2, Globe, ListChecks, LogIn } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { HESAP_ADRESLERI } from "../arvelx";
import { useDepo } from "../durum/Depo";
import {
  baglantiAc,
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
    <div className="tam-ekran yalin">
      <div className="giris-kutu" role="dialog" aria-modal="true" aria-labelledby="giris-baslik">
        <div className="giris-tanitim">
          <img src="/logo.png" alt="" />
          <div>
            <h1>RVLX Vade</h1>
            <p className="soluk" style={{ margin: "4px 0 0" }}>
              {t("uygulama.slogan")}
            </p>
          </div>
          <ul>
            <li>
              <ListChecks />
              {t("giris.ozellik1")}
            </li>
            <li>
              <CalendarCheck2 />
              {t("giris.ozellik2")}
            </li>
            <li>
              <BellRing />
              {t("giris.ozellik3")}
            </li>
          </ul>
          <p className="soluk" style={{ margin: "auto 0 0", fontSize: 12.5 }}>
            {t("giris.alt")}
          </p>
        </div>

        {web ? (
          <div className="giris-form">
            <h2 id="giris-baslik">{t("giris.webBaslik")}</h2>
            <p>{t("giris.webMetin")}</p>
            <div className="web-kod" aria-live="polite">
              {web.kullaniciKodu}
            </div>
            <p style={{ textAlign: "center" }}>{t("giris.webBekleniyor")}</p>
            <button className="dugme" onClick={() => void webBaslat()} disabled={bekliyor}>
              <Globe />
              {t("giris.webTekrar")}
            </button>
            <button className="dugme" onClick={webIptal}>
              {t("eylem.vazgec")}
            </button>
          </div>
        ) : (
          <form className="giris-form" onSubmit={(e) => void gonder(e)}>
            <h2 id="giris-baslik">{t("giris.baslik")}</h2>
            {hata && (
              <div className="hata-kutu" role="alert">
                {t(`hesapHata.${hata}`)}
              </div>
            )}
            <div className="alan">
              <label htmlFor="g-eposta">{t("giris.eposta")}</label>
              <input
                id="g-eposta"
                className="girdi"
                type="email"
                autoComplete="username"
                value={eposta}
                onChange={(e) => setEposta(e.target.value)}
                maxLength={320}
                required
                data-ilk-odak
                autoFocus
              />
            </div>
            <div className="alan">
              <label htmlFor="g-sifre">{t("giris.sifre")}</label>
              <input
                id="g-sifre"
                className="girdi"
                type="password"
                autoComplete="current-password"
                value={sifre}
                onChange={(e) => setSifre(e.target.value)}
                maxLength={128}
                required
              />
            </div>
            <button className="dugme birincil" type="submit" disabled={bekliyor || !eposta.trim() || !sifre}>
              <LogIn />
              {bekliyor ? t("giris.giriliyor") : t("giris.giris")}
            </button>
            <div className="giris-ayrac">{t("giris.veya")}</div>
            <button className="dugme" type="button" onClick={() => void webBaslat()} disabled={bekliyor} title={t("giris.webAlt")}>
              <Globe />
              {t("giris.web")}
            </button>
            <span className="soluk" style={{ fontSize: 12, textAlign: "center", marginTop: -6 }}>
              {t("giris.webAlt")}
            </span>
            <div className="giris-alt">
              <span>
                {t("giris.kayit")}{" "}
                <button type="button" className="baglanti-dugme" onClick={() => void baglantiAc(HESAP_ADRESLERI.kayit)}>
                  {t("giris.kayitOl")}
                </button>
              </span>
              <button type="button" className="baglanti-dugme" onClick={() => void baglantiAc(HESAP_ADRESLERI.sifre)}>
                {t("giris.sifreUnuttum")}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
