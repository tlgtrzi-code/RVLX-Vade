/**
 * Reading data from disk or from a backup file. Anything the app did not write itself is
 * checked field by field: a damaged entry is dropped (and counted), never trusted.
 */

import { gecerliGun } from "./tarih";
import { aktifProfiliSenkronla } from "./islemler";
import {
  KATEGORILER,
  PARA_BIRIMLERI,
  SEMA_SURUMU,
  VARSAYILAN_AYARLAR,
  VARSAYILAN_PROFIL_ADI,
  VARSAYILAN_PROFIL_ID,
  bosVeri,
  type Ayarlar,
  type Hareket,
  type Kayit,
  type Meta,
  type ParaBirimi,
  type Profil,
  type Veri,
} from "./tipler";

export class VeriHatasi extends Error {}

/** The marker in a backup file, so a random JSON file is not taken for one. */
export const YEDEK_ISARETI = "rvlx-vade";

type Nesne = Record<string, unknown>;

function nesne(d: unknown): d is Nesne {
  return typeof d === "object" && d !== null && !Array.isArray(d);
}

function metin(d: unknown, enCok = 200): string | undefined {
  if (typeof d !== "string") return undefined;
  const t = d.trim();
  return t ? t.slice(0, enCok) : undefined;
}

function sayi(d: unknown): number | undefined {
  return typeof d === "number" && Number.isFinite(d) ? d : undefined;
}

function tamSayi(d: unknown, alt: number, ust: number): number | undefined {
  const s = sayi(d);
  return s !== undefined && Number.isInteger(s) && s >= alt && s <= ust ? s : undefined;
}

function paraBirimi(d: unknown): ParaBirimi | undefined {
  return PARA_BIRIMLERI.includes(d as ParaBirimi) ? (d as ParaBirimi) : undefined;
}

const RENK = /^#[0-9a-fA-F]{6}$/;

function kayitOku(d: unknown): Kayit | null {
  if (!nesne(d)) return null;
  const id = metin(d.id, 80);
  const ad = metin(d.ad, 80);
  const tutar = sayi(d.tutar);
  const pb = paraBirimi(d.paraBirimi);
  const periyot = d.periyot;
  const baslangic = d.baslangic;
  const olusturma = gecerliGun(d.olusturma) ? d.olusturma : baslangic;
  if (!id || !ad || tutar === undefined || tutar < 0 || !pb || !gecerliGun(baslangic) || !gecerliGun(olusturma)) return null;
  const kayit: Kayit = {
    id,
    ad,
    renk: typeof d.renk === "string" && RENK.test(d.renk) ? d.renk : "#45b3af",
    periyot: "aylik",
    tutar,
    paraBirimi: pb,
    kategori: KATEGORILER.includes(d.kategori as never) ? (d.kategori as Kayit["kategori"]) : "diger",
    baslangic,
    olusturma,
  };
  if (periyot === "aylik") {
    const gun = tamSayi(d.gun, 1, 31);
    if (gun === undefined) return null;
    kayit.gun = gun;
    if (gecerliGun(d.ilkOdeme)) kayit.ilkOdeme = d.ilkOdeme;
    const ayAraligi = tamSayi(d.ayAraligi, 2, 6);
    if (ayAraligi === 2 || ayAraligi === 3 || ayAraligi === 4 || ayAraligi === 5 || ayAraligi === 6) kayit.ayAraligi = ayAraligi;
  } else if (periyot === "yillik") {
    const gun = tamSayi(d.gun, 1, 31);
    const ay = tamSayi(d.ay, 1, 12);
    if (gun === undefined || ay === undefined) return null;
    kayit.periyot = "yillik";
    kayit.gun = gun;
    kayit.ay = ay;
    if (d.yilAraligi === 2 || d.yilAraligi === 3) kayit.yilAraligi = d.yilAraligi;
    if (gecerliGun(d.ilkOdeme)) kayit.ilkOdeme = d.ilkOdeme;
  } else if (periyot === "tek" || periyot === "deneme") {
    if (!gecerliGun(d.tarih)) return null;
    kayit.periyot = periyot;
    kayit.tarih = d.tarih;
    if (periyot === "deneme") kayit.denemeSonrasi = d.denemeSonrasi === "yillik" ? "yillik" : "aylik";
  } else {
    return null;
  }
  if (gecerliGun(d.bitis)) kayit.bitis = d.bitis;
  if (nesne(d.taahhut) && gecerliGun(d.taahhut.baslangic) && gecerliGun(d.taahhut.bitis) && d.taahhut.bitis > d.taahhut.baslangic) {
    kayit.taahhut = { baslangic: d.taahhut.baslangic, bitis: d.taahhut.bitis };
  }
  if (nesne(d.kampanya) && (kayit.periyot === "aylik" || kayit.periyot === "yillik")) {
    const kTutar = sayi(d.kampanya.tutar);
    const adet = tamSayi(d.kampanya.adet, 1, 120);
    if (kTutar !== undefined && kTutar >= 0 && adet !== undefined && gecerliGun(d.kampanya.ilk)) {
      kayit.kampanya = { tutar: kTutar, ilk: d.kampanya.ilk, adet };
    }
  }
  const odemeYontemi = metin(d.odemeYontemi, 120);
  if (odemeYontemi) kayit.odemeYontemi = odemeYontemi;
  if (d.otomatikTalimat === true) kayit.otomatikTalimat = true;
  const aboneNo = metin(d.aboneNo, 120);
  if (aboneNo) kayit.aboneNo = aboneNo;
  const not = metin(d.not, 2000);
  if (not) kayit.not = not;
  return kayit;
}

function hareketOku(d: unknown, kayitIdleri: Set<string>): Hareket | null {
  if (!nesne(d)) return null;
  const kayitId = metin(d.kayitId, 80);
  if (!kayitId || !kayitIdleri.has(kayitId) || !gecerliGun(d.vade)) return null;
  const zaman = metin(d.zaman, 40) ?? new Date(0).toISOString();
  if (d.durum === "odendi") {
    const h: Hareket = { kayitId, vade: d.vade, durum: "odendi", zaman };
    if (gecerliGun(d.odemeTarihi)) h.odemeTarihi = d.odemeTarihi;
    const tutar = sayi(d.tutar);
    if (tutar !== undefined && tutar >= 0) h.tutar = tutar;
    const pb = paraBirimi(d.paraBirimi);
    if (pb) h.paraBirimi = pb;
    return h;
  }
  if (d.durum === "ertelendi" && gecerliGun(d.yeniTarih)) {
    return { kayitId, vade: d.vade, durum: "ertelendi", yeniTarih: d.yeniTarih, zaman };
  }
  if (d.durum === "yok") return { kayitId, vade: d.vade, durum: "yok", zaman };
  return null;
}

function ayarlarOku(d: unknown): Ayarlar {
  const a: Ayarlar = { ...VARSAYILAN_AYARLAR, kurlar: { ...VARSAYILAN_AYARLAR.kurlar } };
  if (!nesne(d)) return a;
  if (d.dil === "tr" || d.dil === "en") a.dil = d.dil;
  if (d.tema === "sistem" || d.tema === "koyu" || d.tema === "acik") a.tema = d.tema;
  a.anaPara = paraBirimi(d.anaPara) ?? a.anaPara;
  if (nesne(d.kurlar)) {
    for (const b of ["USD", "EUR"] as const) {
      const k = sayi(d.kurlar[b]);
      a.kurlar[b] = k !== undefined && k > 0 ? k : null;
    }
  }
  if (gecerliGun(d.kurTarihi)) a.kurTarihi = d.kurTarihi;
  a.hatirlatmaGunu = tamSayi(d.hatirlatmaGunu, 0, 30) ?? a.hatirlatmaGunu;
  if (typeof d.acilistaKontrol === "boolean") a.acilistaKontrol = d.acilistaKontrol;
  if (typeof d.arkaPlan === "boolean") a.arkaPlan = d.arkaPlan;
  if (typeof d.guncellemeDenetle === "boolean") a.guncellemeDenetle = d.guncellemeDenetle;
  if (typeof d.tanitimKapali === "boolean") a.tanitimKapali = d.tanitimKapali;
  return a;
}

function metaOku(d: unknown): Meta {
  const m: Meta = { ilkKurulumBitti: false, ornekVeri: false };
  if (!nesne(d)) return m;
  m.ilkKurulumBitti = d.ilkKurulumBitti === true;
  m.ornekVeri = d.ornekVeri === true;
  if (gecerliGun(d.sonBildirimGunu)) m.sonBildirimGunu = d.sonBildirimGunu;
  if (gecerliGun(d.sonGuncellemeKontrolu)) m.sonGuncellemeKontrolu = d.sonGuncellemeKontrolu;
  return m;
}

export interface OkumaSonucu {
  veri: Veri;
  /** Entries dropped because they were damaged. */
  atlanan: number;
}

function listeOku(
  hamKayitlar: unknown[],
  hamHareketler: unknown[],
): { kayitlar: Kayit[]; hareketler: Hareket[]; atlanan: number } {
  let atlanan = 0;
  const kayitlar: Kayit[] = [];
  const idler = new Set<string>();
  for (const k of hamKayitlar) {
    const okunan = kayitOku(k);
    if (!okunan || idler.has(okunan.id)) {
      atlanan += 1;
      continue;
    }
    idler.add(okunan.id);
    kayitlar.push(okunan);
  }
  const hareketler: Hareket[] = [];
  const gorulen = new Set<string>();
  for (const h of hamHareketler) {
    const okunan = hareketOku(h, idler);
    const anahtar = okunan ? `${okunan.kayitId}|${okunan.vade}` : "";
    if (!okunan || gorulen.has(anahtar)) {
      atlanan += 1;
      continue;
    }
    gorulen.add(anahtar);
    hareketler.push(okunan);
  }
  return { kayitlar, hareketler, atlanan };
}

/** Turns stored or imported JSON into data. Throws `VeriHatasi` when it is not ours at all. */
export function veriOku(ham: unknown): OkumaSonucu {
  if (!nesne(ham) || !Array.isArray(ham.kayitlar)) throw new VeriHatasi("Bu dosya bir RVLX Vade yedeği değil.");
  const surum = sayi(ham.surum);
  if (surum !== undefined && surum > SEMA_SURUMU) {
    throw new VeriHatasi("Bu yedek daha yeni bir RVLX Vade sürümüyle alınmış. Önce uygulamayı güncelleyin.");
  }

  const ust = listeOku(ham.kayitlar, Array.isArray(ham.hareketler) ? ham.hareketler : []);
  let atlanan = ust.atlanan;
  const ayarlar = ayarlarOku(ham.ayarlar);
  const meta = metaOku(ham.meta);

  const profiller: Profil[] = [];
  const profilIdleri = new Set<string>();

  if (Array.isArray(ham.profiller)) {
    for (const p of ham.profiller) {
      if (!nesne(p)) continue;
      const id = metin(p.id, 80);
      if (!id || profilIdleri.has(id)) continue;
      const ad = metin(p.ad, 60) ?? (profiller.length === 0 ? VARSAYILAN_PROFIL_ADI : `Profil ${profiller.length + 1}`);
      const pKayitlar = Array.isArray(p.kayitlar) ? p.kayitlar : [];
      const pHareketler = Array.isArray(p.hareketler) ? p.hareketler : [];
      const okunan = listeOku(pKayitlar, pHareketler);
      atlanan += okunan.atlanan;
      profilIdleri.add(id);
      profiller.push({
        id,
        ad,
        kayitlar: okunan.kayitlar,
        hareketler: okunan.hareketler,
        ornekVeri: p.ornekVeri === true,
      });
    }
  }

  if (profiller.length === 0) {
    profiller.push({
      id: VARSAYILAN_PROFIL_ID,
      ad: VARSAYILAN_PROFIL_ADI,
      kayitlar: ust.kayitlar,
      hareketler: ust.hareketler,
      ornekVeri: meta.ornekVeri,
    });
  }

  const istenenAktif = metin(ham.aktifProfilId, 80);
  const aktif = profiller.find((p) => p.id === istenenAktif) ?? profiller[0]!;

  // If top-level `kayitlar` has data while a single un-synced default profile is empty, preserve top-level data.
  if (profiller.length === 1 && aktif.kayitlar.length === 0 && ust.kayitlar.length > 0) {
    aktif.kayitlar = ust.kayitlar;
    aktif.hareketler = ust.hareketler;
    aktif.ornekVeri = meta.ornekVeri;
  }

  return {
    veri: {
      ...bosVeri(),
      kayitlar: aktif.kayitlar,
      hareketler: aktif.hareketler,
      ayarlar,
      meta: { ...meta, ornekVeri: Boolean(aktif.ornekVeri) },
      profiller,
      aktifProfilId: aktif.id,
    },
    atlanan,
  };
}

/** The JSON written to disk and to backup files. */
export function veriYaz(veri: Veri): string {
  return JSON.stringify({ uygulama: YEDEK_ISARETI, ...aktifProfiliSenkronla(veri) }, null, 2);
}
