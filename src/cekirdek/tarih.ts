/**
 * Date-only arithmetic on "YYYY-MM-DD" strings.
 *
 * Every date in RVLX Vade is a calendar day with no time and no time zone. Arithmetic goes
 * through a day number (days since 1970-01-01, computed with Date.UTC), so a UTC+3 machine
 * never shifts a payment by a day.
 */

export type Gun = string; // "YYYY-MM-DD"

const GUN_DESENI = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_GUN = 86_400_000;

export function gecerliGun(deger: unknown): deger is Gun {
  if (typeof deger !== "string") return false;
  const eslesme = GUN_DESENI.exec(deger);
  if (!eslesme) return false;
  const yil = Number(eslesme[1]);
  const ay = Number(eslesme[2]);
  const gun = Number(eslesme[3]);
  return yil >= 1900 && yil <= 2200 && ay >= 1 && ay <= 12 && gun >= 1 && gun <= aydakiGunSayisi(yil, ay);
}

export function parcala(tarih: Gun): { yil: number; ay: number; gun: number } {
  const eslesme = GUN_DESENI.exec(tarih);
  if (!eslesme) throw new Error(`Geçersiz tarih: ${tarih}`);
  return { yil: Number(eslesme[1]), ay: Number(eslesme[2]), gun: Number(eslesme[3]) };
}

export function olustur(yil: number, ay: number, gun: number): Gun {
  return `${String(yil).padStart(4, "0")}-${String(ay).padStart(2, "0")}-${String(gun).padStart(2, "0")}`;
}

export function artikYil(yil: number): boolean {
  return (yil % 4 === 0 && yil % 100 !== 0) || yil % 400 === 0;
}

/** Days in a month; `ay` is 1–12. */
export function aydakiGunSayisi(yil: number, ay: number): number {
  if (ay === 2) return artikYil(yil) ? 29 : 28;
  return [4, 6, 9, 11].includes(ay) ? 30 : 31;
}

/** The given day of a month, moved back to the month's last day when the month is shorter. */
export function aydaGun(yil: number, ay: number, gun: number): Gun {
  return olustur(yil, ay, Math.min(gun, aydakiGunSayisi(yil, ay)));
}

export function gunNo(tarih: Gun): number {
  const { yil, ay, gun } = parcala(tarih);
  return Math.round(Date.UTC(yil, ay - 1, gun) / MS_GUN);
}

export function gunNodan(no: number): Gun {
  const d = new Date(no * MS_GUN);
  return olustur(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

export function gunEkle(tarih: Gun, adet: number): Gun {
  return gunNodan(gunNo(tarih) + adet);
}

/** Calendar months later, keeping the day where the month allows (31 Jan + 1 → 28/29 Feb). */
export function ayEkle(tarih: Gun, adet: number): Gun {
  const { yil, ay, gun } = parcala(tarih);
  const toplam = yil * 12 + (ay - 1) + adet;
  const yeniYil = Math.floor(toplam / 12);
  const yeniAy = (toplam % 12) + 1;
  return aydaGun(yeniYil, yeniAy, gun);
}

/** Days from `bas` to `son` (negative when `son` is earlier). */
export function gunFarki(bas: Gun, son: Gun): number {
  return gunNo(son) - gunNo(bas);
}

/** Today on this computer's calendar (local time, not UTC). */
export function bugun(simdi: Date = new Date()): Gun {
  return olustur(simdi.getFullYear(), simdi.getMonth() + 1, simdi.getDate());
}

/** "YYYY-MM" of a day. */
export function ayAnahtari(tarih: Gun): string {
  return tarih.slice(0, 7);
}

export function ayinIlkGunu(tarih: Gun): Gun {
  const { yil, ay } = parcala(tarih);
  return olustur(yil, ay, 1);
}

export function ayinSonGunu(tarih: Gun): Gun {
  const { yil, ay } = parcala(tarih);
  return olustur(yil, ay, aydakiGunSayisi(yil, ay));
}

export function enKucuk(a: Gun, b: Gun): Gun {
  return a <= b ? a : b;
}

export function enBuyuk(a: Gun, b: Gun): Gun {
  return a >= b ? a : b;
}

/** Monday = 0 … Sunday = 6. */
export function haftaGunu(tarih: Gun): number {
  // 1970-01-01 was a Thursday (index 3 with Monday = 0).
  return (((gunNo(tarih) + 3) % 7) + 7) % 7;
}

/** Whole months and remaining days between two days, for "3 ay 24 gün" style text. */
export function ayVeGun(bas: Gun, son: Gun): { ay: number; gun: number } {
  if (son <= bas) return { ay: 0, gun: 0 };
  let ay = 0;
  while (ayEkle(bas, ay + 1) <= son) ay += 1;
  return { ay, gun: gunFarki(ayEkle(bas, ay), son) };
}
