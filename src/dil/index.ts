import { parcala, type Gun } from "../cekirdek/tarih";
import type { Dil } from "../cekirdek/tipler";
import { en } from "./en";
import { tr, type MetinAnahtari } from "./tr";

export type { MetinAnahtari };

export type Ceviri = (anahtar: MetinAnahtari, degerler?: Record<string, string | number>) => string;

export function ceviriOlustur(dil: Dil): Ceviri {
  const sozluk: Record<MetinAnahtari, string> = dil === "en" ? en : tr;
  return (anahtar, degerler) => {
    const metin = sozluk[anahtar] ?? tr[anahtar] ?? anahtar;
    if (!degerler) return metin;
    return metin.replace(/\{(\w+)\}/g, (_, ad: string) => (ad in degerler ? String(degerler[ad]) : `{${ad}}`));
  };
}

function yerel(dil: Dil): string {
  return dil === "en" ? "en-GB" : "tr-TR";
}

/** A calendar day as text; built from parts so no time zone can move it. */
export function tarihBicimle(g: Gun, dil: Dil, bicim: "uzun" | "kisa" | "gunAy" | "ayYil" | "ayKisa" = "kisa"): string {
  const { yil, ay, gun } = parcala(g);
  const d = new Date(Date.UTC(yil, ay - 1, gun, 12));
  const secenek: Intl.DateTimeFormatOptions =
    bicim === "uzun"
      ? { day: "numeric", month: "long", year: "numeric", weekday: "long" }
      : bicim === "gunAy"
        ? { day: "numeric", month: "long" }
        : bicim === "ayYil"
          ? { month: "long", year: "numeric" }
          : bicim === "ayKisa"
            ? { month: "short" }
            : { day: "2-digit", month: "2-digit", year: "numeric" };
  return new Intl.DateTimeFormat(yerel(dil), { ...secenek, timeZone: "UTC" }).format(d);
}

export function sureBicimle(sure: { ay: number; gun: number }, t: Ceviri): string {
  if (sure.ay > 0 && sure.gun > 0) return t("sure.ayGun", { ay: sure.ay, gun: sure.gun });
  if (sure.ay > 0) return t("sure.ay", { ay: sure.ay });
  return t("sure.gun", { gun: sure.gun });
}
