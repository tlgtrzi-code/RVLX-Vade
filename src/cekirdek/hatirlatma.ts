/**
 * What a reminder (Windows notification) says on a given day. The app shows at most one per
 * day (`meta.sonBildirimGunu`), whether it runs in the background or only at Windows sign-in.
 */

import { onayBekleyenler } from "./donemler";
import { yaklasanlar } from "./ozet";
import { gunFarki, type Gun } from "./tarih";
import type { ParaBirimi, Veri } from "./tipler";

export interface HatirlatmaSatiri {
  ad: string;
  kalanGun: number;
  tutar: number;
  paraBirimi: ParaBirimi;
}

export interface Hatirlatma {
  yaklasan: HatirlatmaSatiri[];
  onayBekleyen: number;
  taahhut: { ad: string; kalanGun: number }[];
}

/** Days before a commitment's end on which it is mentioned. */
const TAAHHUT_HATIRLATMA_GUNLERI = new Set([30, 14, 7, 3, 1, 0]);

export function hatirlatmaIcerigi(veri: Veri, bugun: Gun): Hatirlatma | null {
  const gun = Math.max(0, Math.min(30, veri.ayarlar.hatirlatmaGunu));
  const yaklasan = yaklasanlar(veri, bugun, gun).map((d) => ({
    ad: d.kayit.ad,
    kalanGun: gunFarki(bugun, d.tarih),
    tutar: d.tutar,
    paraBirimi: d.paraBirimi,
  }));
  const onayBekleyen = onayBekleyenler(veri, bugun).length;
  const taahhut: Hatirlatma["taahhut"] = [];
  for (const k of veri.kayitlar) {
    if (!k.taahhut || (k.bitis && k.bitis < bugun) || k.taahhut.baslangic > bugun) continue;
    const kalanGun = gunFarki(bugun, k.taahhut.bitis);
    if (TAAHHUT_HATIRLATMA_GUNLERI.has(kalanGun)) taahhut.push({ ad: k.ad, kalanGun });
  }
  if (yaklasan.length === 0 && onayBekleyen === 0 && taahhut.length === 0) return null;
  return { yaklasan, onayBekleyen, taahhut };
}

/** Today's reminder, or null when it was already shown today or there is nothing to say. */
export function bildirimGerekli(veri: Veri, bugun: Gun): Hatirlatma | null {
  if (veri.meta.sonBildirimGunu === bugun) return null;
  return hatirlatmaIcerigi(veri, bugun);
}
