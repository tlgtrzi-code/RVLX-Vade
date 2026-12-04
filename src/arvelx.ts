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

/** Public release repository (installers only); also used by the update check. */
export const SURUM_DEPOSU = "tlgtrzi-code/RVLX-Vade";

export const SOSYAL: { ad: string; url: string; ikon: "instagram" | "x" | "youtube" | "tiktok" | "facebook" }[] = [
  { ad: "Instagram", url: "https://www.instagram.com/arvelxai/", ikon: "instagram" },
  { ad: "X", url: "https://x.com/Arvelxai", ikon: "x" },
  { ad: "YouTube", url: "https://www.youtube.com/@Arvelx-RVLX", ikon: "youtube" },
  { ad: "TikTok", url: "https://www.tiktok.com/@arvelxai", ikon: "tiktok" },
  { ad: "Facebook", url: "https://www.facebook.com/Arvelx/", ikon: "facebook" },
];

export const URUNLER: { ad: string; aciklama: MetinAnahtari; url: string; platform: string }[] = [
  { ad: "RVLX Kasa", aciklama: "arvelx.kasa", url: `${ARVELX_SITE}/urunler/rvlx-kasa`, platform: "Windows" },
  { ad: "RVLX Charts", aciklama: "arvelx.charts", url: `${ARVELX_SITE}/urunler/rvlx-charts`, platform: "Windows" },
  { ad: "RVLX AI", aciklama: "arvelx.ai", url: `${ARVELX_SITE}/urunler/rvlx-ai`, platform: "Windows" },
  { ad: "RVLX Media", aciklama: "arvelx.media", url: `${ARVELX_SITE}/urunler/rvlx-media`, platform: "Android" },
  { ad: "RVLX Media Desktop", aciklama: "arvelx.mediaDesktop", url: `${ARVELX_SITE}/urunler/RVLX-Media-Desktop`, platform: "Windows" },
  { ad: "RVLX Studio", aciklama: "arvelx.studio", url: `${ARVELX_SITE}/urunler/rvlx-studio`, platform: "Windows" },
];
