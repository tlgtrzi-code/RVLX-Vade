/**
 * The payment engine: which payments fall on which days, and what state each one is in.
 *
 * A "dönem" is one due payment of a record. It is identified by the record and its original
 * due day (`vade`); an answer (`Hareket`) for that pair says whether it was paid, postponed to
 * another day or skipped. A due day before today with no answer is `gecikti` — the app asks
 * the user about it the next time it opens.
 */

import {
  ayEkle,
  aydaGun,
  enBuyuk,
  enKucuk,
  gunEkle,
  gunFarki,
  parcala,
  type Gun,
} from "./tarih";
import type { AyAraligi, Hareket, Kayit, ParaBirimi, Veri, YilAraligi } from "./tipler";

export type DonemDurumu = "odendi" | "yok" | "bekliyor" | "ertelendi" | "gecikti";

export interface Donem {
  kayit: Kayit;
  /** Original due day (the key of its answer). */
  vade: Gun;
  /** The day it is due now: the postponed day, or `vade`. */
  tarih: Gun;
  durum: DonemDurumu;
  hareket?: Hareket;
  tutar: number;
  paraBirimi: ParaBirimi;
}

export type HareketIndeksi = Map<string, Hareket>;

export function hareketAnahtari(kayitId: string, vade: Gun): string {
  return `${kayitId}|${vade}`;
}

export function hareketIndeksi(hareketler: readonly Hareket[]): HareketIndeksi {
  const indeks: HareketIndeksi = new Map();
  for (const h of hareketler) indeks.set(hareketAnahtari(h.kayitId, h.vade), h);
  return indeks;
}

/** The first and last day a record can have a payment, or null when it never has one. */
function gecerlilik(kayit: Kayit): { ilk: Gun; son?: Gun } {
  return { ilk: kayit.baslangic, son: kayit.bitis };
}

/** Years between payments of a yearly record. Anything other than 2 or 3 is every year. */
export function yilAraligi(kayit: Kayit): YilAraligi {
  return kayit.periyot === "yillik" && (kayit.yilAraligi === 2 || kayit.yilAraligi === 3) ? kayit.yilAraligi : 1;
}

/** Months between payments of a monthly record. Anything outside 2–6 is every month. */
export function ayAraligi(kayit: Kayit): AyAraligi {
  const n = kayit.ayAraligi;
  return kayit.periyot === "aylik" && (n === 2 || n === 3 || n === 4 || n === 5 || n === 6) ? n : 1;
}

/** The first year `>= yil` that lands on the cycle starting at `capa`. */
function cevrimYili(yil: number, capa: number, adim: number): number {
  const fark = ((yil - capa) % adim + adim) % adim;
  return fark === 0 ? yil : yil + (adim - fark);
}

/**
 * Nominal due days of a record inside [bas, son], limited to the record's own start and end.
 * Postponements are not applied here.
 */
export function vadeler(kayit: Kayit, bas: Gun, son: Gun): Gun[] {
  const g = gecerlilik(kayit);
  const alt = enBuyuk(bas, g.ilk);
  const ust = g.son ? enKucuk(son, g.son) : son;
  if (alt > ust) return [];
  const sonuc: Gun[] = [];
  switch (kayit.periyot) {
    case "aylik": {
      const gun = kayit.gun ?? 1;
      const adim = ayAraligi(kayit);
      const a = parcala(alt);
      const u = parcala(ust);
      if (adim === 1) {
        let yil = a.yil;
        let ay = a.ay;
        while (yil < u.yil || (yil === u.yil && ay <= u.ay)) {
          const vade = aydaGun(yil, ay, gun);
          if (vade >= alt && vade <= ust) sonuc.push(vade);
          ay += 1;
          if (ay > 12) {
            ay = 1;
            yil += 1;
          }
        }
        break;
      }
      const capa = parcala(kayit.ilkOdeme ?? kayit.baslangic);
      const capaIdx = capa.yil * 12 + (capa.ay - 1);
      const altIdx = a.yil * 12 + (a.ay - 1);
      const ustIdx = u.yil * 12 + (u.ay - 1);
      const fark = ((altIdx - capaIdx) % adim + adim) % adim;
      for (let idx = fark === 0 ? altIdx : altIdx + (adim - fark); idx <= ustIdx; idx += adim) {
        const vade = aydaGun(Math.floor(idx / 12), (idx % 12) + 1, gun);
        if (vade >= alt && vade <= ust) sonuc.push(vade);
      }
      break;
    }
    case "yillik": {
      const ay = kayit.ay ?? 1;
      const gun = kayit.gun ?? 1;
      const adim = yilAraligi(kayit);
      const basYil = parcala(alt).yil;
      // Every year ignores the anchor. A longer cycle counts from the first payment, or from
      // the tracking start when an older file has no anchor.
      const capa = adim === 1 ? basYil : parcala(kayit.ilkOdeme ?? kayit.baslangic).yil;
      for (let yil = cevrimYili(basYil, capa, adim); yil <= parcala(ust).yil; yil += adim) {
        const vade = aydaGun(yil, ay, gun);
        if (vade >= alt && vade <= ust) sonuc.push(vade);
      }
      break;
    }
    case "tek":
    case "deneme": {
      if (kayit.tarih && kayit.tarih >= alt && kayit.tarih <= ust) sonuc.push(kayit.tarih);
      break;
    }
  }
  return sonuc;
}

/** The nominal due day before `vade` (start of the current cycle), for the countdown bar. */
export function oncekiVade(kayit: Kayit, vade: Gun): Gun {
  // The very first payment: its cycle starts when the record was added.
  if (kayit.ilkOdeme && vade <= kayit.ilkOdeme) return enKucuk(kayit.olusturma, vade);
  switch (kayit.periyot) {
    case "aylik": {
      const { yil, ay } = parcala(ayEkle(vade, -ayAraligi(kayit)));
      return aydaGun(yil, ay, kayit.gun ?? 1);
    }
    case "yillik": {
      const { yil } = parcala(vade);
      return aydaGun(yil - yilAraligi(kayit), kayit.ay ?? 1, kayit.gun ?? 1);
    }
    default:
      return enKucuk(kayit.olusturma, vade);
  }
}

/** Upper bound for an introductory price, whatever the input says. */
const KAMPANYA_EN_COK = 120;

/**
 * The last due day that still has the introductory price, or null when the record has none.
 * Counted on the plain schedule from `kampanya.ilk` (tracking start and end do not matter).
 */
export function kampanyaSonVadesi(kayit: Kayit): Gun | null {
  const k = kayit.kampanya;
  if (!k || (kayit.periyot !== "aylik" && kayit.periyot !== "yillik") || k.adet < 1) return null;
  const adet = Math.min(Math.floor(k.adet), KAMPANYA_EN_COK);
  const adimAy = kayit.periyot === "aylik" ? ayAraligi(kayit) : 1;
  const adimYil = kayit.periyot === "yillik" ? yilAraligi(kayit) : 1;
  const ust = kayit.periyot === "aylik" ? ayEkle(k.ilk, (adet + 1) * adimAy) : ayEkle(k.ilk, (adet + 1) * 12 * adimYil);
  const liste = vadeler({ ...kayit, baslangic: k.ilk, bitis: undefined }, k.ilk, ust);
  return liste[adet - 1] ?? null;
}

/** The amount due on `vade`: the introductory price inside the campaign, else the record's. */
export function donemTutari(kayit: Kayit, vade: Gun): number {
  const k = kayit.kampanya;
  if (!k || vade < k.ilk) return kayit.tutar;
  const son = kampanyaSonVadesi(kayit);
  return son && vade <= son ? k.tutar : kayit.tutar;
}

export function donemOlustur(kayit: Kayit, vade: Gun, indeks: HareketIndeksi, bugun: Gun): Donem {
  const hareket = indeks.get(hareketAnahtari(kayit.id, vade));
  const planli = donemTutari(kayit, vade);
  const temel = { kayit, vade, hareket, tutar: planli, paraBirimi: kayit.paraBirimi };
  if (hareket?.durum === "odendi") {
    return {
      ...temel,
      tarih: vade,
      durum: "odendi",
      tutar: hareket.tutar ?? planli,
      paraBirimi: hareket.paraBirimi ?? kayit.paraBirimi,
    };
  }
  if (hareket?.durum === "yok") return { ...temel, tarih: vade, durum: "yok" };
  if (hareket?.durum === "ertelendi" && hareket.yeniTarih) {
    return { ...temel, tarih: hareket.yeniTarih, durum: hareket.yeniTarih < bugun ? "gecikti" : "ertelendi" };
  }
  return { ...temel, tarih: vade, durum: vade < bugun ? "gecikti" : "bekliyor" };
}

/**
 * Payments of one record whose current day (`tarih`) falls in [bas, son]. A payment postponed
 * into the range from an earlier due day is included; one postponed out of it is not.
 */
export function kayitDonemleri(
  kayit: Kayit,
  bas: Gun,
  son: Gun,
  indeks: HareketIndeksi,
  bugun: Gun,
  hareketler: readonly Hareket[],
): Donem[] {
  const gorulen = new Set<Gun>();
  const sonuc: Donem[] = [];
  const ekle = (vade: Gun) => {
    if (gorulen.has(vade)) return;
    gorulen.add(vade);
    const donem = donemOlustur(kayit, vade, indeks, bugun);
    if (donem.tarih >= bas && donem.tarih <= son) sonuc.push(donem);
  };
  for (const vade of vadeler(kayit, bas, son)) ekle(vade);
  for (const h of hareketler) {
    if (h.kayitId === kayit.id && h.durum === "ertelendi" && h.vade < bas) ekle(h.vade);
  }
  return sonuc;
}

function sirala(a: Donem, b: Donem): number {
  if (a.tarih !== b.tarih) return a.tarih < b.tarih ? -1 : 1;
  return a.kayit.ad.localeCompare(b.kayit.ad, "tr");
}

/** Every payment of every record whose current day falls in [bas, son], by day. */
export function donemler(veri: Veri, bas: Gun, son: Gun, bugun: Gun): Donem[] {
  const indeks = hareketIndeksi(veri.hareketler);
  return veri.kayitlar
    .flatMap((k) => kayitDonemleri(k, bas, son, indeks, bugun, veri.hareketler))
    .sort(sirala);
}

/**
 * Payments whose day has passed with no answer: what the app asks "Ödendi mi?" about.
 * Only days from each record's `baslangic` count, so adding a record never asks about its past.
 */
export function onayBekleyenler(veri: Veri, bugun: Gun): Donem[] {
  const dun = gunEkle(bugun, -1);
  const indeks = hareketIndeksi(veri.hareketler);
  const sonuc: Donem[] = [];
  for (const kayit of veri.kayitlar) {
    if (kayit.baslangic > dun) continue;
    for (const d of kayitDonemleri(kayit, kayit.baslangic, dun, indeks, bugun, veri.hareketler)) {
      if (d.durum === "gecikti") sonuc.push(d);
    }
  }
  return sonuc.sort(sirala);
}

/**
 * How far ahead the next payment of a record is looked for.
 * A 3-year cycle is about 1 096 days, so the window stays past that.
 */
const ILERI_BAKIS_GUN = 1200;

/** The next nominal due day on or after `bugun`, inside the look-ahead used by the cards. */
export function sonrakiAcikVade(kayit: Kayit, bugun: Gun): Gun | undefined {
  return vadeler(kayit, bugun, gunEkle(bugun, ILERI_BAKIS_GUN))[0];
}

export interface KayitDurumu {
  /** Past payments without an answer. */
  gecikenler: Donem[];
  /** The next payment still to be made (today or later). */
  sonraki?: Donem;
  /** The latest paid one. */
  sonOdenen?: Donem;
  /** True when the record has ended (cancelled, or a one-off/trial that is settled). */
  bitti: boolean;
}

export function kayitDurumu(kayit: Kayit, veri: Veri, bugun: Gun, indeks = hareketIndeksi(veri.hareketler)): KayitDurumu {
  const ileri = kayitDonemleri(kayit, bugun, gunEkle(bugun, ILERI_BAKIS_GUN), indeks, bugun, veri.hareketler).sort(sirala);
  const sonraki = ileri.find((d) => d.durum === "bekliyor" || d.durum === "ertelendi");
  const gecmis = kayit.baslangic <= gunEkle(bugun, -1)
    ? kayitDonemleri(kayit, kayit.baslangic, gunEkle(bugun, -1), indeks, bugun, veri.hareketler)
    : [];
  const gecikenler = gecmis.filter((d) => d.durum === "gecikti").sort(sirala);
  const odenenler = [...gecmis, ...ileri].filter((d) => d.durum === "odendi").sort(sirala);
  const bitti = !sonraki && gecikenler.length === 0;
  return { gecikenler, sonraki, sonOdenen: odenenler[odenenler.length - 1], bitti };
}

/** A record is shown in the active list until it ends; cancelled and settled ones go to the archive. */
export function kayitAktif(kayit: Kayit, veri: Veri, bugun: Gun, indeks = hareketIndeksi(veri.hareketler)): boolean {
  if (kayit.bitis && kayit.bitis < bugun) {
    return kayitDurumu(kayit, veri, bugun, indeks).gecikenler.length > 0;
  }
  return !kayitDurumu(kayit, veri, bugun, indeks).bitti;
}

/** Countdown to a payment: how much of its cycle has passed and how many days are left. */
export function donguIlerlemesi(donem: Donem, bugun: Gun): { oran: number; kalanGun: number } {
  const kalanGun = gunFarki(bugun, donem.tarih);
  const onceki = oncekiVade(donem.kayit, donem.vade);
  const toplam = Math.max(1, gunFarki(onceki, donem.tarih));
  const gecen = gunFarki(onceki, bugun);
  return { oran: Math.min(1, Math.max(0, gecen / toplam)), kalanGun };
}
