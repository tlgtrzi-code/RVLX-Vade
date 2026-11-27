/** Contract (taahhüt) progress: how much of a commitment has passed and how long is left. */

import { ayEkle, ayVeGun, gunFarki, type Gun } from "./tarih";
import type { Kayit, Taahhut, Veri } from "./tipler";

/** Days before the end when a commitment is shown as "bitiyor". */
export const TAAHHUT_UYARI_GUN = 30;

export interface TaahhutDurumu {
  oran: number;
  toplamGun: number;
  gecenGun: number;
  kalanGun: number;
  kalan: { ay: number; gun: number };
  basladi: boolean;
  bitti: boolean;
  bitiyor: boolean;
}

export function taahhutBitisi(baslangic: Gun, ay: number): Gun {
  return ayEkle(baslangic, ay);
}

export function taahhutDurumu(t: Taahhut, bugun: Gun): TaahhutDurumu {
  const toplamGun = Math.max(1, gunFarki(t.baslangic, t.bitis));
  const gecenGun = Math.min(toplamGun, Math.max(0, gunFarki(t.baslangic, bugun)));
  const kalanGun = Math.max(0, gunFarki(bugun, t.bitis));
  const bitti = bugun >= t.bitis;
  return {
    oran: gecenGun / toplamGun,
    toplamGun,
    gecenGun,
    kalanGun,
    kalan: ayVeGun(bugun < t.baslangic ? t.baslangic : bugun, t.bitis),
    basladi: bugun >= t.baslangic,
    bitti,
    bitiyor: !bitti && kalanGun <= TAAHHUT_UYARI_GUN,
  };
}

/** Records whose commitment ends within `gun` days (ended ones excluded), soonest first. */
export function bitisiYaklasanTaahhutler(veri: Veri, bugun: Gun, gun: number): { kayit: Kayit; durum: TaahhutDurumu }[] {
  return veri.kayitlar
    .filter((k): k is Kayit & { taahhut: Taahhut } => Boolean(k.taahhut) && (!k.bitis || k.bitis >= bugun))
    .map((kayit) => ({ kayit, durum: taahhutDurumu(kayit.taahhut, bugun) }))
    .filter(({ durum }) => !durum.bitti && durum.kalanGun <= gun)
    .sort((a, b) => a.durum.kalanGun - b.durum.kalanGun);
}
