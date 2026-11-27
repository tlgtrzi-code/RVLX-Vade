/**
 * Left sidebar: brand, navigation, the update button (or the version line), the ARVELX card
 * with social links (always shown — it has no close button) and the donation link.
 */

import { ArrowDownCircle, CalendarDays, CheckCircle2, Heart, LayoutDashboard, LineChart, ListChecks, RefreshCw, Settings, Sparkles } from "lucide-react";
import { useState, type ReactNode } from "react";
import { BAGIS_ADRESI } from "../arvelx";
import { useDepo } from "../durum/Depo";
import { baglantiAc } from "../platform/kopru";
import { KenarProfilKutusu } from "./ProfilSecici";
import { SosyalDugmeler } from "./Sosyal";

export type Sayfa = "genel" | "odemeler" | "takvim" | "grafikler" | "ayarlar";

const SAYFALAR: { id: Sayfa; ikon: ReactNode }[] = [
  { id: "genel", ikon: <LayoutDashboard size={18} /> },
  { id: "odemeler", ikon: <ListChecks size={18} /> },
  { id: "takvim", ikon: <CalendarDays size={18} /> },
  { id: "grafikler", ikon: <LineChart size={18} /> },
  { id: "ayarlar", ikon: <Settings size={18} /> },
];

export function Kenar({
  sayfa,
  sec,
  bekleyen,
  urunlerAc,
  yeniSurum,
  guncelle,
  denetle,
}: {
  sayfa: Sayfa;
  sec: (s: Sayfa) => void;
  bekleyen: number;
  urunlerAc: () => void;
  /** An optional update that is ready ("1.2.0"), or null. */
  yeniSurum: string | null;
  guncelle: () => void;
  /** Looks for a new release now (the button on the version line). */
  denetle: () => Promise<void>;
}) {
  const { t } = useDepo();
  const [denetleniyor, setDenetleniyor] = useState(false);

  async function simdiDenetle() {
    setDenetleniyor(true);
    try {
      await denetle();
    } finally {
      setDenetleniyor(false);
    }
  }

  return (
    <aside className="kenar">
      <div className="marka">
        <img className="marka-logo" src="/logo.png" alt="" />
        <div>
          <div className="marka-ad">RVLX Vade</div>
          <div className="marka-alt">{t("uygulama.slogan")}</div>
        </div>
      </div>
      <KenarProfilKutusu />
      <nav className="menu">
        {SAYFALAR.map((s) => (
          <button key={s.id} className="menu-oge" aria-current={sayfa === s.id ? "page" : undefined} onClick={() => sec(s.id)}>
            {s.ikon}
            {t(`menu.${s.id}`)}
            {s.id === "genel" && bekleyen > 0 && <span className="sayac" aria-label={t("genel.onayBanner", { n: bekleyen })}>{bekleyen}</span>}
          </button>
        ))}
      </nav>
      <div className="kenar-bosluk" />
      {yeniSurum ? (
        <button className="guncelle-dugme" onClick={guncelle}>
          <ArrowDownCircle />
          <span>
            <strong>{t("guncelleme.dugme")}</strong>
            <small>{t("guncelleme.dugmeAlt", { surum: yeniSurum })}</small>
          </span>
        </button>
      ) : (
        <div className="surum-satiri">
          <CheckCircle2 aria-hidden />
          <span>{t("surum.guncel", { surum: __SURUM__ })}</span>
          <button onClick={() => void simdiDenetle()} disabled={denetleniyor} title={t("surum.denetle")}>
            <RefreshCw className={denetleniyor ? "donuyor" : undefined} aria-hidden />
            {denetleniyor ? t("surum.denetleniyor") : t("surum.denetle")}
          </button>
        </div>
      )}
      <div className="arvelx-kart">
        <div className="ust">
          <img src="/arvelx-mark.png" alt="" />
          <span>ARVELX</span>
        </div>
        <span className="soluk">{t("arvelx.tanitim")}</span>
        <button className="dugme kucuk" onClick={urunlerAc}>
          <Sparkles />
          {t("arvelx.urunler")}
        </button>
        <SosyalDugmeler />
      </div>
      <div className="bagis">
        <span className="bagis-yazi">{t("arvelx.sevgiyle")}</span>
        <button className="bagis-dugme" onClick={() => void baglantiAc(BAGIS_ADRESI)}>
          <Heart aria-hidden />
          {t("arvelx.bagis")}
        </button>
      </div>
    </aside>
  );
}
