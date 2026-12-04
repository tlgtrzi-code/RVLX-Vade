/** Shared wording and colour decisions for payments, so every screen says the same thing. */

import { ayAraligi, yilAraligi, type Donem } from "../cekirdek/donemler";
import { paraBicimle } from "../cekirdek/para";
import { gunFarki, parcala, type Gun } from "../cekirdek/tarih";
import type { Kategori, Kayit, ParaBirimi, Veri } from "../cekirdek/tipler";
import { tarihBicimle, type Ceviri } from "../dil";

/** Status tones map to the reserved status palette; each is always shown with an icon and text. */
export type Ton = "kritik" | "uyari" | "dikkat" | "iyi" | "notr";

/** Days left at which a payment turns amber / red. */
export const UYARI_GUN = 7;
export const KRITIK_GUN = 3;

export function donemEtiketi(d: Donem, bugun: Gun, t: Ceviri, dil: Veri["ayarlar"]["dil"]): { metin: string; ton: Ton } {
  if (d.durum === "odendi") return { metin: t("durum.odendi"), ton: "iyi" };
  if (d.durum === "yok") return { metin: t("durum.yok"), ton: "notr" };
  if (d.durum === "gecikti") return { metin: t("durum.gecikti"), ton: "kritik" };
  const kalan = gunFarki(bugun, d.tarih);
  if (d.durum === "ertelendi") return { metin: t("durum.ertelendi", { tarih: tarihBicimle(d.tarih, dil, "gunAy") }), ton: kalan <= KRITIK_GUN ? "dikkat" : "notr" };
  return kalanEtiketi(kalan, t);
}

export function kalanEtiketi(kalan: number, t: Ceviri): { metin: string; ton: Ton } {
  if (kalan < 0) return { metin: t("durum.gecikti"), ton: "kritik" };
  if (kalan === 0) return { metin: t("durum.bugun"), ton: "kritik" };
  if (kalan === 1) return { metin: t("durum.yarin"), ton: "dikkat" };
  if (kalan <= KRITIK_GUN) return { metin: t("durum.kalan", { n: kalan }), ton: "dikkat" };
  if (kalan <= UYARI_GUN) return { metin: t("durum.kalan", { n: kalan }), ton: "uyari" };
  return { metin: t("durum.kalan", { n: kalan }), ton: "notr" };
}

export function tutarMetni(tutar: number, birim: ParaBirimi, dil: Veri["ayarlar"]["dil"]): string {
  return paraBicimle(tutar, birim, dil);
}

/** "Her ayın 15. günü", "Her yıl 14 Kasım", or the date for one-offs and trials. */
export function tekrarMetni(k: Kayit, t: Ceviri, dil: Veri["ayarlar"]["dil"]): string {
  switch (k.periyot) {
    case "aylik": {
      const n = ayAraligi(k);
      const gun = k.gun ?? 1;
      if (n === 1) return gun >= 31 ? t("kart.herAySon") : t("kart.herAy", { gun });
      return gun >= 31 ? t("kart.herAySonCok", { n }) : t("kart.herAyCok", { n, gun });
    }
    case "yillik": {
      const tarih = tarihBicimle(`2024-${String(k.ay ?? 1).padStart(2, "0")}-${String(k.gun ?? 1).padStart(2, "0")}`, dil, "gunAy");
      const aralik = yilAraligi(k);
      if (aralik === 2) return t("kart.herIkiYil", { tarih });
      if (aralik === 3) return t("kart.herUcYil", { tarih });
      return t("kart.herYil", { tarih });
    }
    default:
      return k.tarih ? tarihBicimle(k.tarih, dil, "uzun") : "";
  }
}

export function periyotKisa(k: Kayit, t: Ceviri): string {
  if (k.periyot === "aylik") {
    const n = ayAraligi(k);
    return n === 1 ? t("periyot.aylikKisa") : t("periyot.ayKisa", { n });
  }
  if (k.periyot === "yillik") {
    const aralik = yilAraligi(k);
    if (aralik === 2) return t("periyot.ikiYilKisa");
    if (aralik === 3) return t("periyot.ucYilKisa");
    return t("periyot.yillikKisa");
  }
  return "";
}

/** "Yıllık", "2 yıllık" or "3 yıllık" — the period name shown next to a record. */
export function periyotMetni(k: Kayit, t: Ceviri): string {
  if (k.periyot === "aylik") {
    const n = ayAraligi(k);
    if (n > 1) return t("periyot.aylikCok", { n });
  }
  if (k.periyot === "yillik") {
    const aralik = yilAraligi(k);
    if (aralik === 2) return t("periyot.ikiYillik");
    if (aralik === 3) return t("periyot.ucYillik");
  }
  return t(`periyot.${k.periyot}`);
}

/**
 * Category colours: the eight validated categorical slots in a fixed order, one per category,
 * so a category keeps its colour on every chart. "Diğer" is the neutral grey ("Other").
 */
export const KATEGORI_SIRASI: readonly Kategori[] = [
  "yazilim",
  "eglence",
  "iletisim",
  "ev",
  "saglik",
  "finans",
  "egitim",
  "sigorta",
  "diger",
];

export function kategoriRengi(k: Kategori): string {
  const i = KATEGORI_SIRASI.indexOf(k);
  return k === "diger" || i < 0 ? "var(--seri-diger)" : `var(--seri-${i + 1})`;
}

/** Initial for the avatar. */
export function basHarf(ad: string): string {
  const harf = ad.trim().charAt(0);
  return harf ? harf.toLocaleUpperCase("tr") : "?";
}

/** Month-and-year heading of a "YYYY-MM" key. */
export function ayBasligi(ay: string, dil: Veri["ayarlar"]["dil"], kisa = false): string {
  const { yil, ay: a } = parcala(`${ay}-01`);
  return tarihBicimle(`${yil}-${String(a).padStart(2, "0")}-01`, dil, kisa ? "ayKisa" : "ayYil");
}
