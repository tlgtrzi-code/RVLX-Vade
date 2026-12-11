/**
 * The ARVELX family screens' shared parts (`docs/ui-standard.md`, design "B, centred window",
 * `docs/ui-standard-reference.html`): one floating card in the middle of the app window with
 * the app dimmed behind it, a brand column on the left and the task on the right. Used by the
 * sign-in, the forced update and the account card.
 */

import { useEffect, useRef, type ReactNode } from "react";
import { BAGIS_ADRESI, SOSYAL, URUNLER_ADRESI } from "../arvelx";
import { useDepo } from "../durum/Depo";
import { baglantiAc } from "../platform/kopru";

/** The dimmed layer over the app and the centred card. `kapat`: Escape and a click outside close it. */
export function AilePerdesi({
  tur,
  etiket,
  kapat,
  rol = "dialog",
  children,
}: {
  tur: "giris" | "guncelleme" | "hesap";
  /** The id of the card's heading. */
  etiket: string;
  kapat?: () => void;
  rol?: "dialog" | "alertdialog";
  children: ReactNode;
}) {
  const kart = useRef<HTMLDivElement>(null);
  const kapatRef = useRef(kapat);
  kapatRef.current = kapat;

  useEffect(() => {
    const onceki = document.activeElement as HTMLElement | null;
    // A marked field first (the e-mail), else the first control of the card.
    const ilk =
      kart.current?.querySelector<HTMLElement>("[data-ilk-odak]") ??
      kart.current?.querySelector<HTMLElement>("input, button:not([data-kapat]), a[href]");
    ilk?.focus();
    const tus = (e: KeyboardEvent) => {
      if (e.key === "Escape" && kapatRef.current) {
        e.stopPropagation();
        kapatRef.current();
      }
    };
    window.addEventListener("keydown", tus);
    return () => {
      window.removeEventListener("keydown", tus);
      onceki?.focus?.();
    };
  }, []);

  return (
    <div className="aile-perde" onMouseDown={(e) => kapat && e.target === e.currentTarget && kapat()}>
      <div ref={kart} className={`aile aile-kart aile-${tur}`} role={rol} aria-modal="true" aria-labelledby={etiket}>
        {children}
      </div>
    </div>
  );
}

/** A link-styled button that opens an address in the browser (the shell checks the host). */
export function DisBaglanti({ url, className, children, ...geri }: { url: string; className?: string; children: ReactNode; "aria-label"?: string; title?: string }) {
  return (
    <button type="button" className={className ?? "aile-baglanti"} onClick={() => void baglantiAc(url)} {...geri}>
      {children}
    </button>
  );
}

/** The small ARVELX mark with "ARVELX ailesi" at the foot of a brand column. */
export function AileAltBilgi() {
  const { t } = useDepo();
  return (
    <div className="aile-alt-bilgi">
      <img src="/arvelx-mark.png" alt="" width={14} height={14} />
      {t("aile.ailesi")}
    </div>
  );
}

/** The sign-in card's brand column: icon, name, one line, Diğer uygulamalar / Bağış yap, ARVELX mark. */
export function AileMarka() {
  const { t } = useDepo();
  return (
    <div className="aile-marka">
      <img src="/logo.png" alt="RVLX Vade" width={64} height={64} className="aile-urun-ikon" />
      <div className="aile-urun-ad">RVLX Vade</div>
      <div className="aile-urun-alt">{t("uygulama.slogan")}</div>
      <div className="aile-marka-baglantilar">
        <DisBaglanti url={URUNLER_ADRESI}>{t("aile.digerUygulamalar")}</DisBaglanti>
        <DisBaglanti url={BAGIS_ADRESI}>{t("aile.bagis")}</DisBaglanti>
      </div>
      <AileAltBilgi />
    </div>
  );
}

/** Outline social marks of the family screens (same drawings as the reference). */
const SOSYAL_IKONLAR: Record<(typeof SOSYAL)[number]["ikon"], ReactNode> = {
  instagram: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden focusable="false">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r=".8" fill="currentColor" />
    </svg>
  ),
  x: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden focusable="false">
      <path d="M4 4l16 16M20 4L4 20" />
    </svg>
  ),
  youtube: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden focusable="false">
      <rect x="2" y="5" width="20" height="14" rx="4" />
      <path d="M10 9l5 3-5 3z" fill="currentColor" />
    </svg>
  ),
  tiktok: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden focusable="false">
      <path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5M14 3c.6 2.6 2.6 4.4 5.5 4.6" />
    </svg>
  ),
  facebook: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden focusable="false">
      <path d="M14 21v-8h3l.5-3.5H14V7.8c0-1 .3-1.8 1.8-1.8h1.8V3h-2.6C12.4 3 10.5 4.6 10.5 7.4v2.1H7.5V13h3v8" />
    </svg>
  ),
};

export function AileSosyal() {
  return (
    <div className="aile-sosyal">
      {SOSYAL.map((s) => (
        <DisBaglanti key={s.ikon} url={s.url} className="aile-sosyal-dugme" aria-label={s.ad} title={`ARVELX · ${s.ad}`}>
          {SOSYAL_IKONLAR[s.ikon]}
        </DisBaglanti>
      ))}
    </div>
  );
}
