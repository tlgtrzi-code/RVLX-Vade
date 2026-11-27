/**
 * Sample records for a first look, dated around today. Their ids start with `ornek-`, so
 * "Örnek verileri temizle" removes exactly them and nothing the user added.
 */

import { vadeler } from "./donemler";
import { ayEkle, gunEkle, parcala, type Gun } from "./tarih";
import type { Hareket, Kayit, Veri } from "./tipler";

export const ORNEK_ON_EK = "ornek-";

export function ornekMi(kayitId: string): boolean {
  return kayitId.startsWith(ORNEK_ON_EK);
}

export function ornekKayitlar(bugun: Gun, dil: "tr" | "en"): { kayitlar: Kayit[]; hareketler: Hareket[] } {
  const en = dil === "en";
  const dortAyOnce = ayEkle(bugun, -4);
  const gun = (tarih: Gun) => parcala(tarih).gun;
  const ay = (tarih: Gun) => parcala(tarih).ay;
  const kasko = ayEkle(bugun, 2);
  const alanAdi = gunEkle(ayEkle(bugun, 5), 3);
  const dun2 = gunEkle(bugun, -2);
  const temel = (id: string, ad: string, renk: string): Pick<Kayit, "id" | "ad" | "renk" | "olusturma"> => ({
    id: ORNEK_ON_EK + id,
    ad,
    renk,
    olusturma: dortAyOnce,
  });
  const kayitlar: Kayit[] = [
    { ...temel("kira", en ? "Rent" : "Kira", "#8a6bd6"), periyot: "aylik", gun: 5, tutar: 18500, paraBirimi: "TRY", kategori: "ev", baslangic: dortAyOnce, odemeYontemi: en ? "Bank transfer" : "Havale / EFT" },
    {
      ...temel("internet", "Superonline Fiber", "#d6a52b"),
      periyot: "aylik",
      gun: 12,
      tutar: 549.9,
      paraBirimi: "TRY",
      kategori: "iletisim",
      baslangic: dortAyOnce,
      otomatikTalimat: true,
      odemeYontemi: en ? "Credit card •••• 4210" : "Kredi kartı •••• 4210",
      aboneNo: "8801234567",
      taahhut: { baslangic: ayEkle(bugun, -20), bitis: ayEkle(bugun, 4) },
      not: en ? "Ask for the renewal offer before the contract ends." : "Taahhüt bitmeden yenileme teklifini sor.",
    },
    { ...temel("netflix", "Netflix", "#d23f3f"), periyot: "aylik", gun: 18, tutar: 229.99, paraBirimi: "TRY", kategori: "eglence", baslangic: dortAyOnce, otomatikTalimat: true },
    {
      ...temel("spor", en ? "Gym membership" : "Spor salonu", "#e0486f"),
      periyot: "aylik",
      gun: 3,
      tutar: 1450,
      paraBirimi: "TRY",
      kategori: "saglik",
      baslangic: ayEkle(bugun, -2),
      // Introductory price: the first 3 payments 950, then 1450.
      kampanya: { tutar: 950, ilk: ayEkle(bugun, -1), adet: 3 },
    },
    { ...temel("spotify", "Spotify", "#2fa35a"), periyot: "aylik", gun: 27, tutar: 99.99, paraBirimi: "TRY", kategori: "eglence", baslangic: dortAyOnce, otomatikTalimat: true },
    { ...temel("chatgpt", "ChatGPT Plus", "#2f9a80"), periyot: "aylik", gun: 9, tutar: 20, paraBirimi: "USD", kategori: "yazilim", baslangic: dortAyOnce, otomatikTalimat: true },
    {
      ...temel("elektrik", en ? "Electricity" : "Elektrik", "#d6b23b"),
      periyot: "aylik",
      gun: gun(dun2),
      tutar: 1240,
      paraBirimi: "TRY",
      kategori: "ev",
      baslangic: dun2,
      aboneNo: "4000123456",
    },
    {
      ...temel("kasko", en ? "Car insurance" : "Kasko", "#3b6bd6"),
      periyot: "yillik",
      ay: ay(kasko),
      gun: gun(kasko),
      tutar: 24750,
      paraBirimi: "TRY",
      kategori: "sigorta",
      baslangic: dortAyOnce,
      not: en ? "Compare offers two weeks before." : "İki hafta önceden teklif karşılaştır.",
    },
    { ...temel("domain", en ? "Domain name" : "Alan adı", "#5a6bd6"), periyot: "yillik", ay: ay(alanAdi), gun: gun(alanAdi), tutar: 14.99, paraBirimi: "USD", kategori: "yazilim", baslangic: dortAyOnce },
    {
      ...temel("adobe", "Adobe Creative Cloud", "#d23f3f"),
      periyot: "deneme",
      tarih: gunEkle(bugun, 5),
      denemeSonrasi: "aylik",
      tutar: 1029,
      paraBirimi: "TRY",
      kategori: "yazilim",
      baslangic: gunEkle(bugun, -2),
      not: en ? "Cancel before the trial ends if not needed." : "Gerekmezse deneme bitmeden iptal et.",
    },
    { ...temel("muayene", en ? "Vehicle inspection" : "Araç muayenesi", "#7a8a9a"), periyot: "tek", tarih: gunEkle(bugun, 45), tutar: 2950, paraBirimi: "TRY", kategori: "diger", baslangic: dortAyOnce },
  ];
  // History: every sample payment before today was paid, except the electricity bill, which
  // is left unanswered so the "Ödendi mi?" question can be seen.
  const hareketler: Hareket[] = [];
  const dun = gunEkle(bugun, -1);
  for (const k of kayitlar) {
    if (k.id === ORNEK_ON_EK + "elektrik") continue;
    for (const vade of vadeler(k, k.baslangic, dun)) {
      hareketler.push({ kayitId: k.id, vade, durum: "odendi", odemeTarihi: vade, zaman: `${vade}T09:00:00.000Z` });
    }
  }
  return { kayitlar, hareketler };
}

export function ornekVeriEkle(veri: Veri, bugun: Gun): Veri {
  const temiz = ornekVeriTemizle(veri);
  const { kayitlar, hareketler } = ornekKayitlar(bugun, veri.ayarlar.dil);
  return {
    ...temiz,
    kayitlar: [...temiz.kayitlar, ...kayitlar],
    hareketler: [...temiz.hareketler, ...hareketler],
    meta: { ...temiz.meta, ornekVeri: true },
  };
}

export function ornekVeriTemizle(veri: Veri): Veri {
  return {
    ...veri,
    kayitlar: veri.kayitlar.filter((k) => !ornekMi(k.id)),
    hareketler: veri.hareketler.filter((h) => !ornekMi(h.kayitId)),
    meta: { ...veri.meta, ornekVeri: false },
  };
}
