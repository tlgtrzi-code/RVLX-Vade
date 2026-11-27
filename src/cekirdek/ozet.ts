/** Totals for the overview cards and the charts, in the user's main currency. */

import { donemler, donemTutari, hareketIndeksi, kayitAktif, kayitDurumu, type Donem } from "./donemler";
import { cevir, Toplam } from "./para";
import { bitisiYaklasanTaahhutler } from "./taahhut";
import { ayAnahtari, ayEkle, ayinIlkGunu, ayinSonGunu, gunEkle, type Gun } from "./tarih";
import type { Kategori, Kayit, ParaBirimi, Veri } from "./tipler";

export interface Tutar {
  deger: number;
  /** Currencies left out of `deger` because their rate is missing. */
  eksikKur: ParaBirimi[];
}

function tutarOf(t: Toplam): Tutar {
  return { deger: t.deger, eksikKur: [...t.eksikKur] };
}

function toplamla(veri: Veri, liste: readonly Donem[]): Tutar {
  const t = new Toplam(veri.ayarlar.anaPara, veri.ayarlar.kurlar);
  for (const d of liste) t.ekle(d.tutar, d.paraBirimi);
  return tutarOf(t);
}

export interface AyOzeti {
  toplam: Tutar;
  odenen: Tutar;
  kalan: Tutar;
  adet: number;
  odenenAdet: number;
}

/** This month's payments (skipped ones left out), paid vs. still to pay. */
export function ayOzeti(veri: Veri, bugun: Gun): AyOzeti {
  const liste = donemler(veri, ayinIlkGunu(bugun), ayinSonGunu(bugun), bugun).filter((d) => d.durum !== "yok");
  const odenen = liste.filter((d) => d.durum === "odendi");
  const kalan = liste.filter((d) => d.durum !== "odendi");
  return {
    toplam: toplamla(veri, liste),
    odenen: toplamla(veri, odenen),
    kalan: toplamla(veri, kalan),
    adet: liste.length,
    odenenAdet: odenen.length,
  };
}

/** Next calendar month's payments (paid and still to pay) and its "YYYY-MM" key. */
export function sonrakiAyOzeti(veri: Veri, bugun: Gun): AyOzeti & { ay: string } {
  const bas = ayinIlkGunu(ayEkle(ayinIlkGunu(bugun), 1));
  const ozet = ayOzetiAnahtarla(veri, ayAnahtari(bas), bugun);
  return { ...ozet.ozet, ay: ayAnahtari(bas) };
}

export interface AyDetayi {
  ay: string;
  ozet: AyOzeti;
  donemler: Donem[];
  kategoriler: { kategori: Kategori; tutar: number; oran: number }[];
}

/** Full detail for any "YYYY-MM" month: summary totals, due items, and category shares. */
export function ayOzetiAnahtarla(veri: Veri, ay: string, bugun: Gun): AyDetayi {
  const bas = `${ay}-01` as Gun;
  const son = ayinSonGunu(bas);
  const liste = donemler(veri, bas, son, bugun).filter((d) => d.durum !== "yok");
  const odenen = liste.filter((d) => d.durum === "odendi");
  const kalan = liste.filter((d) => d.durum !== "odendi");
  const toplam = toplamla(veri, liste);
  const katMap = new Map<Kategori, number>();
  for (const d of liste) {
    const karsilik = cevir(d.tutar, d.paraBirimi, veri.ayarlar.anaPara, veri.ayarlar.kurlar);
    if (karsilik !== null && karsilik > 0) {
      katMap.set(d.kayit.kategori, (katMap.get(d.kayit.kategori) ?? 0) + karsilik);
    }
  }
  const katToplam = [...katMap.values()].reduce((a, b) => a + b, 0);
  const kategoriler = [...katMap.entries()]
    .map(([kategori, tutar]) => ({ kategori, tutar, oran: katToplam > 0 ? tutar / katToplam : 0 }))
    .sort((a, b) => b.tutar - a.tutar);

  return {
    ay,
    ozet: {
      toplam,
      odenen: toplamla(veri, odenen),
      kalan: toplamla(veri, kalan),
      adet: liste.length,
      odenenAdet: odenen.length,
    },
    donemler: liste,
    kategoriler,
  };
}

export interface YillikKayitKalemi {
  kayit: Kayit;
  adet: number;
  toplam: number;
  oran: number;
  eksikKur: boolean;
}

/** 12-month projection broken down by record (ranked highest to lowest in main currency). */
export function yillikKayitOzeti(veri: Veri, bugun: Gun): {
  toplam: Tutar;
  odenen: Tutar;
  kalan: Tutar;
  toplamAdet: number;
  kayitlar: YillikKayitKalemi[];
} {
  const son = gunEkle(ayEkle(bugun, 12), -1);
  const liste = donemler(veri, bugun, son, bugun).filter((d) => d.durum !== "yok");
  const odenen = liste.filter((d) => d.durum === "odendi");
  const kalan = liste.filter((d) => d.durum !== "odendi");
  const toplam = toplamla(veri, liste);
  const kovalar = new Map<string, { kayit: Kayit; adet: number; toplam: number; eksikKur: boolean }>();
  for (const d of liste) {
    let kova = kovalar.get(d.kayit.id);
    if (!kova) {
      kova = { kayit: d.kayit, adet: 0, toplam: 0, eksikKur: false };
      kovalar.set(d.kayit.id, kova);
    }
    kova.adet += 1;
    const c = cevir(d.tutar, d.paraBirimi, veri.ayarlar.anaPara, veri.ayarlar.kurlar);
    if (c === null) kova.eksikKur = true;
    else kova.toplam += c;
  }
  const kayitlar = [...kovalar.values()]
    .map((k) => ({
      ...k,
      oran: toplam.deger > 0 ? k.toplam / toplam.deger : 0,
    }))
    .sort((a, b) => b.toplam - a.toplam || b.adet - a.adet);

  return {
    toplam,
    odenen: toplamla(veri, odenen),
    kalan: toplamla(veri, kalan),
    toplamAdet: liste.length,
    kayitlar,
  };
}

/** Unpaid payments due from today to `gun` days ahead. */
export function yaklasanlar(veri: Veri, bugun: Gun, gun: number): Donem[] {
  return donemler(veri, bugun, gunEkle(bugun, gun), bugun).filter(
    (d) => d.durum === "bekliyor" || d.durum === "ertelendi",
  );
}

export function yaklasanOzeti(veri: Veri, bugun: Gun, gun: number): { adet: number; toplam: Tutar } {
  const liste = yaklasanlar(veri, bugun, gun);
  return { adet: liste.length, toplam: toplamla(veri, liste) };
}

/** Everything due in the next 12 months (today included), whether already paid or not. */
export function yillikProjeksiyon(veri: Veri, bugun: Gun): Tutar {
  const liste = donemler(veri, bugun, gunEkle(ayEkle(bugun, 12), -1), bugun).filter((d) => d.durum !== "yok");
  return toplamla(veri, liste);
}

export function taahhutUyariSayisi(veri: Veri, bugun: Gun, gun = 60): number {
  return bitisiYaklasanTaahhutler(veri, bugun, gun).length;
}

export interface AyCubugu {
  ay: string; // "YYYY-MM"
  toplam: number;
  odenen: number;
  adet: number;
}

/** 12 monthly totals starting with the current month, for the cash-flow chart. */
export function nakitAkisi(veri: Veri, bugun: Gun, aySayisi = 12): { aylar: AyCubugu[]; eksikKur: ParaBirimi[] } {
  const bas = ayinIlkGunu(bugun);
  const son = ayinSonGunu(ayEkle(bas, aySayisi - 1));
  const eksik = new Set<ParaBirimi>();
  const aylar = new Map<string, { toplam: Toplam; odenen: Toplam; adet: number }>();
  for (let i = 0; i < aySayisi; i += 1) {
    aylar.set(ayAnahtari(ayEkle(bas, i)), {
      toplam: new Toplam(veri.ayarlar.anaPara, veri.ayarlar.kurlar),
      odenen: new Toplam(veri.ayarlar.anaPara, veri.ayarlar.kurlar),
      adet: 0,
    });
  }
  for (const d of donemler(veri, bas, son, bugun)) {
    if (d.durum === "yok") continue;
    const kova = aylar.get(ayAnahtari(d.tarih));
    if (!kova) continue;
    kova.toplam.ekle(d.tutar, d.paraBirimi);
    if (d.durum === "odendi") kova.odenen.ekle(d.tutar, d.paraBirimi);
    kova.adet += 1;
  }
  const sonuc: AyCubugu[] = [];
  for (const [ay, kova] of aylar) {
    kova.toplam.eksikKur.forEach((b) => eksik.add(b));
    sonuc.push({ ay, toplam: kova.toplam.deger, odenen: kova.odenen.deger, adet: kova.adet });
  }
  return { aylar: sonuc, eksikKur: [...eksik] };
}

/**
 * Average monthly cost per category of the active recurring records: a monthly one counts
 * fully, a yearly one as 1/12. One-off payments and running trials are left out.
 */
export function kategoriDagilimi(veri: Veri, bugun: Gun): { dilimler: { kategori: Kategori; tutar: number }[]; eksikKur: ParaBirimi[] } {
  const indeks = hareketIndeksi(veri.hareketler);
  const kovalar = new Map<Kategori, Toplam>();
  const eksik = new Set<ParaBirimi>();
  for (const k of veri.kayitlar) {
    if (k.periyot !== "aylik" && k.periyot !== "yillik") continue;
    if (!kayitAktif(k, veri, bugun, indeks)) continue;
    let kova = kovalar.get(k.kategori);
    if (!kova) {
      kova = new Toplam(veri.ayarlar.anaPara, veri.ayarlar.kurlar);
      kovalar.set(k.kategori, kova);
    }
    // The price of the next payment (an introductory price while it lasts).
    const sonraki = kayitDurumu(k, veri, bugun, indeks).sonraki;
    const tutar = sonraki ? donemTutari(k, sonraki.vade) : k.tutar;
    kova.ekle(k.periyot === "aylik" ? tutar : tutar / 12, k.paraBirimi);
  }
  const dilimler = [...kovalar.entries()]
    .map(([kategori, t]) => {
      t.eksikKur.forEach((b) => eksik.add(b));
      return { kategori, tutar: t.deger };
    })
    .filter((d) => d.tutar > 0)
    .sort((a, b) => b.tutar - a.tutar);
  return { dilimler, eksikKur: [...eksik] };
}
