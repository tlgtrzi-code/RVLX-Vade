/**
 * The ARVELX account avatar (`docs/ui-standard.md` §3). The License Manager returns a number
 * 1–20 with every session answer; the shell stores it with the session (`hesap.bin`), so the
 * stored number is shown offline too. The 20 pictures ship in `public/avatarlar/` (copies of
 * `../rvlx_logo/avatarlar/svg/`); nothing is downloaded. No number, or one this build does not
 * know → the initials on an accent circle.
 */

import type { Hesap } from "../platform/kopru";

/** How many pictures this build ships; the numbering never changes, new ones are appended. */
export const AVATAR_SAYISI = 20;

/** The bundled picture for an avatar number, or null when there is none to show. */
export function avatarAdresi(no: number | null | undefined): string | null {
  if (typeof no !== "number" || !Number.isInteger(no) || no < 1 || no > AVATAR_SAYISI) return null;
  return `/avatarlar/avatar-${String(no).padStart(2, "0")}.svg`;
}

/**
 * Up to two initials: first and last word of the name, else the first letter of the address,
 * else "?". Turkish upper case (i → İ).
 */
export function basHarfler(adSoyad: string | null | undefined, eposta: string | null | undefined): string {
  const kelimeler = (adSoyad ?? "").trim().split(/\s+/).filter(Boolean);
  const harf = (k: string) => Array.from(k)[0] ?? "";
  let sonuc = "";
  if (kelimeler.length > 0) {
    sonuc = harf(kelimeler[0]!) + (kelimeler.length > 1 ? harf(kelimeler[kelimeler.length - 1]!) : "");
  } else {
    sonuc = harf((eposta ?? "").trim());
  }
  return sonuc ? sonuc.toLocaleUpperCase("tr-TR") : "?";
}

/** The name the account card shows: the account's name, else the address's local part. */
export function gorunenAd(hesap: Pick<Hesap, "adSoyad" | "eposta">): string {
  const ad = hesap.adSoyad?.trim();
  if (ad) return ad;
  const yerel = hesap.eposta?.split("@")[0]?.trim();
  return yerel || "ARVELX";
}
