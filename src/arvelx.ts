/**
 * ARVELX links and the product showcase — the one place to edit them. The same social
 * accounts are listed on arvelx.com (`src/config/brand.ts`) and in the other products.
 * Product texts follow the arvelx.com catalogue: no profit promises, keep the risk note.
 */

import type { MetinAnahtari } from "./dil";

export const ARVELX_SITE = "https://arvelx.com";

/** Account pages on the website (sign-up is free; RVLX Vade needs no licence). */
export const HESAP_ADRESLERI = {
  kayit: "https://www.arvelx.com/kayit",
  sifre: "https://www.arvelx.com/sifre-sifirla",
  panel: "https://www.arvelx.com/panel",
} as const;

export const BAGIS_ADRESI = "https://www.arvelx.com/bagis";

/** The website's product list ("Diğer uygulamalar" on the family screens). */
export const URUNLER_ADRESI = "https://www.arvelx.com/urunler";

/** RVLX Vade's own page: the forced-update screen's "Takıldı mı? Siteden indir". */
export const URUN_SAYFASI = "https://www.arvelx.com/urunler/rvlx-vade";

/** Public repository (source under LICENSE/NOTICE + the one release); also used by the update check. */
export const SURUM_DEPOSU = "tlgtrzi-code/RVLX-Vade";

export const SOSYAL: { ad: string; url: string; ikon: "instagram" | "x" | "youtube" | "tiktok" | "facebook" }[] = [
  { ad: "Instagram", url: "https://www.instagram.com/arvelxai/", ikon: "instagram" },
  { ad: "X", url: "https://x.com/Arvelxai", ikon: "x" },
  { ad: "YouTube", url: "https://www.youtube.com/@Arvelx-RVLX", ikon: "youtube" },
  { ad: "TikTok", url: "https://www.tiktok.com/@arvelxai", ikon: "tiktok" },
  { ad: "Facebook", url: "https://www.facebook.com/Arvelx/", ikon: "facebook" },
];

/**
 * The other ARVELX products. `kisaAd` is the label in the account card's grid; `ikon` is a
 * 96 px copy of the product's logo (`../rvlx_logo/`) in `public/urunler/`.
 */
export const URUNLER: { ad: string; kisaAd: string; ikon: string; aciklama: MetinAnahtari; url: string; platform: string }[] = [
  { ad: "RVLX Kasa", kisaAd: "Kasa", ikon: "/urunler/rvlx-kasa.png", aciklama: "arvelx.kasa", url: `${ARVELX_SITE}/urunler/rvlx-kasa`, platform: "Windows" },
  { ad: "RVLX Charts", kisaAd: "Charts", ikon: "/urunler/rvlx-charts.png", aciklama: "arvelx.charts", url: `${ARVELX_SITE}/urunler/rvlx-charts`, platform: "Windows" },
  { ad: "RVLX AI", kisaAd: "AI", ikon: "/urunler/rvlx-ai.png", aciklama: "arvelx.ai", url: `${ARVELX_SITE}/urunler/rvlx-ai`, platform: "Windows" },
  { ad: "RVLX Media", kisaAd: "Media", ikon: "/urunler/rvlx-media.png", aciklama: "arvelx.media", url: `${ARVELX_SITE}/urunler/rvlx-media`, platform: "Android" },
  {
    ad: "RVLX Media Desktop",
    kisaAd: "Media Desktop",
    ikon: "/urunler/rvlx-media-desktop.png",
    aciklama: "arvelx.mediaDesktop",
    url: `${ARVELX_SITE}/urunler/RVLX-Media-Desktop`,
    platform: "Windows",
  },
  { ad: "RVLX Studio", kisaAd: "Studio", ikon: "/urunler/rvlx-studio.png", aciklama: "arvelx.studio", url: `${ARVELX_SITE}/urunler/rvlx-studio`, platform: "Windows" },
  { ad: "RVLX Panel", kisaAd: "Panel", ikon: "/urunler/rvlx-panel.png", aciklama: "arvelx.panel", url: `${ARVELX_SITE}/urunler/rvlx-panel`, platform: "Windows" },
];
