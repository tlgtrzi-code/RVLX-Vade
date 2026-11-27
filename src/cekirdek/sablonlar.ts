/**
 * Ready-made names for the quick-add list. Names only — no third-party logos or marks are
 * shipped; the avatar is the first letter on the colour below.
 */

import type { Kategori, Periyot } from "./tipler";

export interface Sablon {
  tr: string;
  en?: string;
  kategori: Kategori;
  periyot: Periyot;
  renk: string;
  /** ARVELX's own products are listed first and marked in the picker. */
  arvelx?: boolean;
}

export const SABLONLAR: readonly Sablon[] = [
  { tr: "RVLX Kasa", kategori: "yazilim", periyot: "yillik", renk: "#45b3af", arvelx: true },
  { tr: "RVLX Charts", kategori: "yazilim", periyot: "aylik", renk: "#45b3af", arvelx: true },
  { tr: "RVLX AI", kategori: "yazilim", periyot: "aylik", renk: "#45b3af", arvelx: true },
  { tr: "RVLX Media", kategori: "yazilim", periyot: "yillik", renk: "#45b3af", arvelx: true },
  { tr: "RVLX Media Desktop", kategori: "yazilim", periyot: "yillik", renk: "#45b3af", arvelx: true },

  { tr: "Netflix", kategori: "eglence", periyot: "aylik", renk: "#d23f3f" },
  { tr: "Spotify", kategori: "eglence", periyot: "aylik", renk: "#2fa35a" },
  { tr: "YouTube Premium", kategori: "eglence", periyot: "aylik", renk: "#d23f3f" },
  { tr: "Disney+", kategori: "eglence", periyot: "aylik", renk: "#3b5bd6" },
  { tr: "Amazon Prime", kategori: "eglence", periyot: "aylik", renk: "#2b8fd6" },
  { tr: "HBO Max", kategori: "eglence", periyot: "aylik", renk: "#6a4bd6" },
  { tr: "Apple Music", kategori: "eglence", periyot: "aylik", renk: "#e0486f" },
  { tr: "Exxen", kategori: "eglence", periyot: "aylik", renk: "#e0a030" },
  { tr: "TOD", kategori: "eglence", periyot: "aylik", renk: "#7a3bd6" },
  { tr: "Gain", kategori: "eglence", periyot: "aylik", renk: "#d6b23b" },
  { tr: "Xbox Game Pass", kategori: "eglence", periyot: "aylik", renk: "#2fa35a" },
  { tr: "PlayStation Plus", kategori: "eglence", periyot: "yillik", renk: "#3b5bd6" },

  { tr: "iCloud+", kategori: "yazilim", periyot: "aylik", renk: "#2b8fd6" },
  { tr: "Google One", kategori: "yazilim", periyot: "aylik", renk: "#3b82d6" },
  { tr: "Microsoft 365", kategori: "yazilim", periyot: "yillik", renk: "#d6603b" },
  { tr: "Adobe Creative Cloud", kategori: "yazilim", periyot: "aylik", renk: "#d23f3f" },
  { tr: "ChatGPT Plus", kategori: "yazilim", periyot: "aylik", renk: "#2f9a80" },
  { tr: "Claude Pro", kategori: "yazilim", periyot: "aylik", renk: "#c9784a" },
  { tr: "Alan adı (domain)", en: "Domain name", kategori: "yazilim", periyot: "yillik", renk: "#5a6bd6" },
  { tr: "Hosting", kategori: "yazilim", periyot: "yillik", renk: "#5a8bd6" },

  { tr: "Türk Telekom", kategori: "iletisim", periyot: "aylik", renk: "#2b6fd6" },
  { tr: "Turkcell", kategori: "iletisim", periyot: "aylik", renk: "#d6a52b" },
  { tr: "Vodafone", kategori: "iletisim", periyot: "aylik", renk: "#d23f3f" },
  { tr: "Superonline", kategori: "iletisim", periyot: "aylik", renk: "#d6a52b" },
  { tr: "TürkNet", kategori: "iletisim", periyot: "aylik", renk: "#2f9ad6" },
  { tr: "Kablonet", kategori: "iletisim", periyot: "aylik", renk: "#2b6fd6" },
  { tr: "Mobil hat", en: "Mobile line", kategori: "iletisim", periyot: "aylik", renk: "#3b9ad6" },

  { tr: "Kira", en: "Rent", kategori: "ev", periyot: "aylik", renk: "#8a6bd6" },
  { tr: "Aidat", en: "Building fee", kategori: "ev", periyot: "aylik", renk: "#7a8a9a" },
  { tr: "Elektrik", en: "Electricity", kategori: "ev", periyot: "aylik", renk: "#d6b23b" },
  { tr: "Su", en: "Water", kategori: "ev", periyot: "aylik", renk: "#2f9ad6" },
  { tr: "Doğalgaz", en: "Natural gas", kategori: "ev", periyot: "aylik", renk: "#d6803b" },

  { tr: "Kredi kartı", en: "Credit card", kategori: "finans", periyot: "aylik", renk: "#4a5a7a" },
  { tr: "Kredi taksiti", en: "Loan instalment", kategori: "finans", periyot: "aylik", renk: "#5a4a7a" },
  { tr: "Bireysel emeklilik", en: "Private pension", kategori: "finans", periyot: "aylik", renk: "#3b8a6b" },

  { tr: "Kasko", en: "Car insurance (comprehensive)", kategori: "sigorta", periyot: "yillik", renk: "#3b6bd6" },
  { tr: "Trafik sigortası", en: "Car insurance (liability)", kategori: "sigorta", periyot: "yillik", renk: "#3b8ad6" },
  { tr: "DASK", en: "Earthquake insurance", kategori: "sigorta", periyot: "yillik", renk: "#8a5a3b" },
  { tr: "Konut sigortası", en: "Home insurance", kategori: "sigorta", periyot: "yillik", renk: "#6b8a3b" },
  { tr: "Sağlık sigortası", en: "Health insurance", kategori: "saglik", periyot: "aylik", renk: "#2fa37a" },
  { tr: "MTV", en: "Vehicle tax", kategori: "sigorta", periyot: "yillik", renk: "#7a7a7a" },
  { tr: "Emlak vergisi", en: "Property tax", kategori: "sigorta", periyot: "yillik", renk: "#8a7a5a" },

  { tr: "Spor salonu", en: "Gym", kategori: "saglik", periyot: "aylik", renk: "#d6603b" },
  { tr: "Okul / kurs", en: "School / course", kategori: "egitim", periyot: "aylik", renk: "#5a8a3b" },
];

export function sablonAdi(s: Sablon, dil: "tr" | "en"): string {
  return dil === "en" && s.en ? s.en : s.tr;
}

/** Templates whose name contains the query (Turkish-aware, accent-insensitive). */
export function sablonAra(sorgu: string, dil: "tr" | "en"): Sablon[] {
  const s = sadelestir(sorgu);
  if (!s) return [...SABLONLAR];
  return SABLONLAR.filter((x) => sadelestir(sablonAdi(x, dil)).includes(s) || sadelestir(x.tr).includes(s));
}

export function sadelestir(t: string): string {
  return t
    .toLocaleLowerCase("tr")
    .replace(/ı/g, "i")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim();
}
