/** Builds export files (.xlsx, .csv, .ics) in the interface language. */

import {
  csvOlustur,
  icsOlustur,
  xlsxOlustur,
  type XlsxBirlestirme,
  type XlsxHucre,
  type XlsxSayfa,
  type XlsxStil,
} from "../cekirdek/disaAktar";
import { hareketIndeksi, kayitDurumu } from "../cekirdek/donemler";
import { ayOzeti, nakitAkisi, sonrakiAyOzeti, taahhutUyariSayisi, yillikProjeksiyon } from "../cekirdek/ozet";
import { cevir, paraBicimle } from "../cekirdek/para";
import { taahhutDurumu } from "../cekirdek/taahhut";
import type { Gun } from "../cekirdek/tarih";
import type { Veri } from "../cekirdek/tipler";
import { sureBicimle, tarihBicimle, type Ceviri } from "../dil";
import { ayBasligi, donemEtiketi, tekrarMetni, type Ton } from "./gorunum";

function sayiMetni(n: number, dil: Veri["ayarlar"]["dil"]): string {
  const yuvarlanmis = Math.round(n * 100) / 100;
  return dil === "tr" ? String(yuvarlanmis).replace(".", ",") : String(yuvarlanmis);
}

function tonStili(ton: Ton): XlsxStil {
  if (ton === "iyi") return "durumIyi";
  if (ton === "kritik") return "durumKritik";
  if (ton === "dikkat" || ton === "uyari") return "durumUyari";
  return "durumNotr";
}

function birlestirSatir(uzunluk: number, metin: string, stil: XlsxStil): XlsxHucre[] {
  return Array.from({ length: uzunluk }, (_, i) => ({
    deger: i === 0 ? metin : "",
    stil,
  }));
}

function odemelerSayfasiOlustur(veri: Veri, bugun: Gun, t: Ceviri): XlsxSayfa {
  const dil = veri.ayarlar.dil;
  const birim = veri.ayarlar.anaPara;
  const indeks = hareketIndeksi(veri.hareketler);
  const ay = ayOzeti(veri, bugun);
  const sonraki = sonrakiAyOzeti(veri, bugun);
  const yil = yillikProjeksiyon(veri, bugun);
  const taahhutSayi = taahhutUyariSayisi(veri, bugun, 60);

  const sutunlar = [6, 26, 20, 15, 22, 16, 17, 15, 11, 17, 16, 16, 20, 20, 14, 16, 28];
  const sutunSayisi = sutunlar.length;

  const kpiEtiketSatiri: (XlsxHucre | null)[] = Array.from({ length: sutunSayisi }, () => null);
  const kpiDegerSatiri: (XlsxHucre | null)[] = Array.from({ length: sutunSayisi }, () => null);

  const kpiKutu = (bas: number, bit: number, etiket: string, deger: number, paraMi: boolean) => {
    for (let c = bas; c <= bit; c += 1) {
      kpiEtiketSatiri[c] = { deger: c === bas ? etiket.toLocaleUpperCase(dil === "tr" ? "tr" : "en") : "", stil: "kpiEtiket" };
      kpiDegerSatiri[c] = { deger: c === bas ? deger : "", stil: paraMi ? "kpiPara" : "kpiDeger" };
    }
  };
  kpiKutu(1, 2, t("kpi.buAy"), Math.round(ay.toplam.deger * 100) / 100, true);
  kpiKutu(4, 5, t("kpi.sonrakiAy"), Math.round(sonraki.toplam.deger * 100) / 100, true);
  kpiKutu(7, 8, t("kpi.yillik"), Math.round(yil.deger * 100) / 100, true);
  kpiKutu(10, 11, t("kpi.taahhut"), taahhutSayi, false);

  const tabloBasliklari: XlsxHucre[] = [
    { deger: t("xlsx.siraNo"), stil: "tabloBaslikOrta" },
    { deger: t("liste.sutun.ad"), stil: "tabloBaslik" },
    { deger: t("liste.sutun.kategori"), stil: "tabloBaslik" },
    { deger: t("liste.sutun.periyot"), stil: "tabloBaslikOrta" },
    { deger: t("form.periyot"), stil: "tabloBaslik" },
    { deger: t("liste.sutun.sonraki"), stil: "tabloBaslikOrta" },
    { deger: t("liste.sutun.durum"), stil: "tabloBaslikOrta" },
    { deger: t("liste.sutun.tutar"), stil: "tabloBaslikSag" },
    { deger: t("csv.paraBirimi"), stil: "tabloBaslikOrta" },
    { deger: `${t("liste.sutun.anaPara")} (${birim})`, stil: "tabloBaslikSag" },
    { deger: t("form.taahhutBas"), stil: "tabloBaslikOrta" },
    { deger: t("form.taahhutBitis"), stil: "tabloBaslikOrta" },
    { deger: t("xlsx.kalanTaahhut"), stil: "tabloBaslikOrta" },
    { deger: t("csv.odemeYontemi"), stil: "tabloBaslik" },
    { deger: t("csv.otomatik"), stil: "tabloBaslikOrta" },
    { deger: t("csv.aboneNo"), stil: "tabloBaslikOrta" },
    { deger: t("csv.not"), stil: "tabloBaslik" },
  ];

  let toplamAnaPara = 0;
  const veriSatirlari = veri.kayitlar.map((k, idx) => {
    const zebra = idx % 2 === 1;
    const d = kayitDurumu(k, veri, bugun, indeks);
    const siradakiDonem = d.gecikenler[0] ?? d.sonraki;
    const etiket = siradakiDonem ? donemEtiketi(siradakiDonem, bugun, t, dil) : null;
    const tutar = siradakiDonem && k.periyot !== "deneme" ? siradakiDonem.tutar : k.tutar;
    const karsilik = cevir(tutar, k.paraBirimi, birim, veri.ayarlar.kurlar);
    if (karsilik !== null && !d.bitti) toplamAnaPara += karsilik;

    const td = k.taahhut ? taahhutDurumu(k.taahhut, bugun) : null;
    const kalanTaahhutMetni = td ? (td.bitti ? t("kart.taahhutBitti") : sureBicimle(td.kalan, t)) : "—";

    const sMetin: XlsxStil = zebra ? "zebra" : "veri";
    const sKalin: XlsxStil = zebra ? "zebraKalin" : "veriKalin";
    const sOrta: XlsxStil = zebra ? "zebraOrta" : "veriOrta";
    const sPara: XlsxStil = zebra ? "zebraPara" : "veriPara";
    const sNo: XlsxStil = zebra ? "zebraTamSayi" : "veriTamSayi";

    return {
      yukseklik: 23,
      hucreler: [
        { deger: idx + 1, stil: sNo },
        { deger: k.ad, stil: sKalin },
        { deger: t(`kategori.${k.kategori}`), stil: sMetin },
        { deger: t(`periyot.${k.periyot}`), stil: sOrta },
        { deger: tekrarMetni(k, t, dil), stil: sMetin },
        { deger: siradakiDonem ? tarihBicimle(siradakiDonem.tarih, dil) : "—", stil: sOrta },
        { deger: etiket ? etiket.metin : t("durum.bitti"), stil: etiket ? tonStili(etiket.ton) : "durumNotr" },
        { deger: Math.round(tutar * 100) / 100, stil: sPara },
        { deger: k.paraBirimi, stil: sOrta },
        { deger: karsilik !== null ? Math.round(karsilik * 100) / 100 : "—", stil: karsilik !== null ? sPara : sOrta },
        { deger: k.taahhut ? tarihBicimle(k.taahhut.baslangic, dil) : "—", stil: sOrta },
        { deger: k.taahhut ? tarihBicimle(k.taahhut.bitis, dil) : "—", stil: sOrta },
        { deger: kalanTaahhutMetni, stil: sOrta },
        { deger: k.odemeYontemi || "—", stil: sMetin },
        { deger: k.otomatikTalimat ? t("csv.evet") : t("xlsx.hayir"), stil: sOrta },
        { deger: k.aboneNo || "—", stil: sOrta },
        { deger: k.not || "", stil: sMetin },
      ] as XlsxHucre[],
    };
  });

  const toplamSatiri: XlsxHucre[] = Array.from({ length: sutunSayisi }, (_, i) => {
    if (i === 1) return { deger: t("xlsx.toplamSatiri"), stil: "toplamEtiket" };
    if (i === 3) return { deger: t("xlsx.aktifKayit", { n: veri.kayitlar.length }), stil: "toplamEtiket" };
    if (i === 8) return { deger: birim, stil: "toplamSayi" };
    if (i === 9) return { deger: Math.round(toplamAnaPara * 100) / 100, stil: "toplamPara" };
    return { deger: "", stil: "toplamEtiket" };
  });

  const birlestirmeler: XlsxBirlestirme[] = [
    { basSatir: 1, basSutun: 1, bitSatir: 1, bitSutun: sutunSayisi },
    { basSatir: 2, basSutun: 1, bitSatir: 2, bitSutun: sutunSayisi },
    { basSatir: 4, basSutun: 2, bitSatir: 4, bitSutun: 3 },
    { basSatir: 5, basSutun: 2, bitSatir: 5, bitSutun: 3 },
    { basSatir: 4, basSutun: 5, bitSatir: 4, bitSutun: 6 },
    { basSatir: 5, basSutun: 5, bitSatir: 5, bitSutun: 6 },
    { basSatir: 4, basSutun: 8, bitSatir: 4, bitSutun: 9 },
    { basSatir: 5, basSutun: 8, bitSatir: 5, bitSutun: 9 },
    { basSatir: 4, basSutun: 11, bitSatir: 4, bitSutun: 12 },
    { basSatir: 5, basSutun: 11, bitSatir: 5, bitSutun: 12 },
  ];

  return {
    ad: t("xlsx.sayfaOdemeler"),
    sutunlar,
    birlestirmeler,
    satirlar: [
      { yukseklik: 34, hucreler: birlestirSatir(sutunSayisi, `  ${t("xlsx.raporBaslik")}`, "baslik") },
      {
        yukseklik: 22,
        hucreler: birlestirSatir(
          sutunSayisi,
          `  ${t("xlsx.raporAlt", { tarih: tarihBicimle(bugun, dil), birim, adet: veri.kayitlar.length })}`,
          "altBaslik",
        ),
      },
      { yukseklik: 10, hucreler: [] },
      { yukseklik: 19, hucreler: kpiEtiketSatiri },
      { yukseklik: 27, hucreler: kpiDegerSatiri },
      { yukseklik: 12, hucreler: [] },
      { yukseklik: 28, hucreler: tabloBasliklari },
      ...veriSatirlari,
      { yukseklik: 26, hucreler: toplamSatiri },
    ],
  };
}

function nakitAkisiSayfasiOlustur(veri: Veri, bugun: Gun, t: Ceviri): XlsxSayfa {
  const dil = veri.ayarlar.dil;
  const birim = veri.ayarlar.anaPara;
  const akis = nakitAkisi(veri, bugun, 12);
  const sutunlar = [24, 16, 20, 20, 22, 12];
  const sutunSayisi = sutunlar.length;

  let topAdet = 0;
  let topOdenen = 0;
  let topKalan = 0;
  let topTumu = 0;

  const satirlar = akis.aylar.map((a, idx) => {
    const zebra = idx % 2 === 1;
    const kalan = Math.max(0, a.toplam - a.odenen);
    topAdet += a.adet;
    topOdenen += a.odenen;
    topKalan += kalan;
    topTumu += a.toplam;

    const sKalin: XlsxStil = zebra ? "zebraKalin" : "veriKalin";
    const sOrta: XlsxStil = zebra ? "zebraOrta" : "veriOrta";
    const sPara: XlsxStil = zebra ? "zebraPara" : "veriPara";
    const sSayi: XlsxStil = zebra ? "zebraTamSayi" : "veriTamSayi";

    return {
      yukseklik: 23,
      hucreler: [
        { deger: ayBasligi(a.ay, dil), stil: sKalin },
        { deger: a.adet, stil: sSayi },
        { deger: Math.round(a.odenen * 100) / 100, stil: sPara },
        { deger: Math.round(kalan * 100) / 100, stil: sPara },
        { deger: Math.round(a.toplam * 100) / 100, stil: sPara },
        { deger: birim, stil: sOrta },
      ] as XlsxHucre[],
    };
  });

  return {
    ad: t("xlsx.sayfaAkis"),
    sutunlar,
    birlestirmeler: [
      { basSatir: 1, basSutun: 1, bitSatir: 1, bitSutun: sutunSayisi },
      { basSatir: 2, basSutun: 1, bitSatir: 2, bitSutun: sutunSayisi },
    ],
    satirlar: [
      { yukseklik: 34, hucreler: birlestirSatir(sutunSayisi, `  ${t("grafik.akis").toLocaleUpperCase(dil === "tr" ? "tr" : "en")}`, "baslik") },
      {
        yukseklik: 22,
        hucreler: birlestirSatir(
          sutunSayisi,
          `  ${t("xlsx.raporAlt", { tarih: tarihBicimle(bugun, dil), birim, adet: akis.aylar.length })}`,
          "altBaslik",
        ),
      },
      { yukseklik: 10, hucreler: [] },
      {
        yukseklik: 28,
        hucreler: [
          { deger: t("grafik.ay"), stil: "tabloBaslik" },
          { deger: t("xlsx.odemeAdedi"), stil: "tabloBaslikOrta" },
          { deger: t("grafik.odenen"), stil: "tabloBaslikSag" },
          { deger: t("grafik.odenecek"), stil: "tabloBaslikSag" },
          { deger: t("grafik.toplam"), stil: "tabloBaslikSag" },
          { deger: t("csv.paraBirimi"), stil: "tabloBaslikOrta" },
        ],
      },
      ...satirlar,
      {
        yukseklik: 26,
        hucreler: [
          { deger: t("xlsx.toplamSatiri"), stil: "toplamEtiket" },
          { deger: topAdet, stil: "toplamSayi" },
          { deger: Math.round(topOdenen * 100) / 100, stil: "toplamPara" },
          { deger: Math.round(topKalan * 100) / 100, stil: "toplamPara" },
          { deger: Math.round(topTumu * 100) / 100, stil: "toplamPara" },
          { deger: birim, stil: "toplamSayi" },
        ],
      },
    ],
  };
}

function gecmisSayfasiOlustur(veri: Veri, bugun: Gun, t: Ceviri): XlsxSayfa {
  const dil = veri.ayarlar.dil;
  const birim = veri.ayarlar.anaPara;
  const adlar = new Map(veri.kayitlar.map((k) => [k.id, k]));
  const sirali = [...veri.hareketler].sort((a, b) => (a.vade < b.vade ? 1 : -1));
  const sutunlar = [6, 26, 20, 16, 17, 16, 16, 12, 18];
  const sutunSayisi = sutunlar.length;

  let toplamOdenen = 0;
  const veriSatirlari = sirali.map((h, idx) => {
    const zebra = idx % 2 === 1;
    const k = adlar.get(h.kayitId);
    const durumMetni =
      h.durum === "odendi" ? t("durum.odendi") : h.durum === "ertelendi" ? t("onay.ertelendi") : t("durum.yok");
    const durumStil: XlsxStil =
      h.durum === "odendi" ? "durumIyi" : h.durum === "ertelendi" ? "durumUyari" : "durumNotr";
    const tutar = h.durum === "odendi" ? (h.tutar ?? k?.tutar ?? 0) : null;
    const pb = h.paraBirimi ?? k?.paraBirimi ?? birim;
    const karsilik = tutar !== null ? cevir(tutar, pb, birim, veri.ayarlar.kurlar) : null;
    if (karsilik !== null) toplamOdenen += karsilik;

    const sMetin: XlsxStil = zebra ? "zebra" : "veri";
    const sKalin: XlsxStil = zebra ? "zebraKalin" : "veriKalin";
    const sOrta: XlsxStil = zebra ? "zebraOrta" : "veriOrta";
    const sPara: XlsxStil = zebra ? "zebraPara" : "veriPara";
    const sNo: XlsxStil = zebra ? "zebraTamSayi" : "veriTamSayi";

    return {
      yukseklik: 23,
      hucreler: [
        { deger: idx + 1, stil: sNo },
        { deger: k?.ad ?? "—", stil: sKalin },
        { deger: k ? t(`kategori.${k.kategori}`) : "—", stil: sMetin },
        { deger: tarihBicimle(h.vade, dil), stil: sOrta },
        { deger: durumMetni, stil: durumStil },
        {
          deger: h.odemeTarihi
            ? tarihBicimle(h.odemeTarihi, dil)
            : h.yeniTarih
              ? tarihBicimle(h.yeniTarih, dil)
              : "—",
          stil: sOrta,
        },
        { deger: tutar !== null ? Math.round(tutar * 100) / 100 : "—", stil: tutar !== null ? sPara : sOrta },
        { deger: h.durum === "odendi" ? pb : "—", stil: sOrta },
        {
          deger: karsilik !== null ? Math.round(karsilik * 100) / 100 : "—",
          stil: karsilik !== null ? sPara : sOrta,
        },
      ] as XlsxHucre[],
    };
  });

  return {
    ad: t("xlsx.sayfaGecmis"),
    sutunlar,
    birlestirmeler: [
      { basSatir: 1, basSutun: 1, bitSatir: 1, bitSutun: sutunSayisi },
      { basSatir: 2, basSutun: 1, bitSatir: 2, bitSutun: sutunSayisi },
    ],
    satirlar: [
      { yukseklik: 34, hucreler: birlestirSatir(sutunSayisi, `  ${t("xlsx.gecmisBaslik")}`, "baslik") },
      {
        yukseklik: 22,
        hucreler: birlestirSatir(
          sutunSayisi,
          `  ${t("xlsx.raporAlt", { tarih: tarihBicimle(bugun, dil), birim, adet: sirali.length })}`,
          "altBaslik",
        ),
      },
      { yukseklik: 10, hucreler: [] },
      {
        yukseklik: 28,
        hucreler: [
          { deger: t("xlsx.siraNo"), stil: "tabloBaslikOrta" },
          { deger: t("liste.sutun.ad"), stil: "tabloBaslik" },
          { deger: t("liste.sutun.kategori"), stil: "tabloBaslik" },
          { deger: t("csv.vade"), stil: "tabloBaslikOrta" },
          { deger: t("csv.durum"), stil: "tabloBaslikOrta" },
          { deger: t("csv.odemeTarihi"), stil: "tabloBaslikOrta" },
          { deger: t("liste.sutun.tutar"), stil: "tabloBaslikSag" },
          { deger: t("csv.paraBirimi"), stil: "tabloBaslikOrta" },
          { deger: `${t("liste.sutun.anaPara")} (${birim})`, stil: "tabloBaslikSag" },
        ],
      },
      ...veriSatirlari,
      {
        yukseklik: 26,
        hucreler: [
          { deger: "", stil: "toplamEtiket" },
          { deger: t("xlsx.toplamSatiri"), stil: "toplamEtiket" },
          { deger: "", stil: "toplamEtiket" },
          { deger: "", stil: "toplamEtiket" },
          { deger: t("grafik.adet", { n: sirali.length }), stil: "toplamSayi" },
          { deger: "", stil: "toplamEtiket" },
          { deger: "", stil: "toplamEtiket" },
          { deger: birim, stil: "toplamSayi" },
          { deger: Math.round(toplamOdenen * 100) / 100, stil: "toplamPara" },
        ],
      },
    ],
  };
}

/** Multi-sheet styled .xlsx workbook: Payments & Contracts + 12-Month Flow + Payment History. */
export function odemelerXlsx(veri: Veri, bugun: Gun, t: Ceviri): string {
  return xlsxOlustur([
    odemelerSayfasiOlustur(veri, bugun, t),
    nakitAkisiSayfasiOlustur(veri, bugun, t),
    gecmisSayfasiOlustur(veri, bugun, t),
  ]);
}

/** Styled .xlsx workbook focused on Payment History. */
export function gecmisXlsx(veri: Veri, bugun: Gun, t: Ceviri): string {
  return xlsxOlustur([gecmisSayfasiOlustur(veri, bugun, t)]);
}

export function odemelerCsv(veri: Veri, bugun: Gun, t: Ceviri): string {
  const dil = veri.ayarlar.dil;
  const birim = veri.ayarlar.anaPara;
  const indeks = hareketIndeksi(veri.hareketler);
  const satirlar = veri.kayitlar.map((k, idx) => {
    const d = kayitDurumu(k, veri, bugun, indeks);
    const siradaki = d.gecikenler[0] ?? d.sonraki;
    const etiket = siradaki ? donemEtiketi(siradaki, bugun, t, dil).metin : t("durum.bitti");
    const tutar = siradaki && k.periyot !== "deneme" ? siradaki.tutar : k.tutar;
    const karsilik = cevir(tutar, k.paraBirimi, birim, veri.ayarlar.kurlar);
    const td = k.taahhut ? taahhutDurumu(k.taahhut, bugun) : null;
    return [
      idx + 1,
      k.ad,
      t(`kategori.${k.kategori}`),
      t(`periyot.${k.periyot}`),
      tekrarMetni(k, t, dil),
      siradaki ? tarihBicimle(siradaki.tarih, dil) : "",
      etiket,
      sayiMetni(tutar, dil),
      k.paraBirimi,
      karsilik !== null ? sayiMetni(karsilik, dil) : "",
      k.taahhut ? tarihBicimle(k.taahhut.baslangic, dil) : "",
      k.taahhut ? tarihBicimle(k.taahhut.bitis, dil) : "",
      td && !td.bitti ? sureBicimle(td.kalan, t) : "",
      k.odemeYontemi ?? "",
      k.otomatikTalimat ? t("csv.evet") : "",
      k.aboneNo ?? "",
      k.not ?? "",
    ];
  });
  return csvOlustur(
    [
      t("xlsx.siraNo"),
      t("liste.sutun.ad"),
      t("liste.sutun.kategori"),
      t("liste.sutun.periyot"),
      t("form.periyot"),
      t("liste.sutun.sonraki"),
      t("liste.sutun.durum"),
      t("liste.sutun.tutar"),
      t("csv.paraBirimi"),
      `${t("liste.sutun.anaPara")} (${birim})`,
      t("form.taahhutBas"),
      t("form.taahhutBitis"),
      t("xlsx.kalanTaahhut"),
      t("csv.odemeYontemi"),
      t("csv.otomatik"),
      t("csv.aboneNo"),
      t("csv.not"),
    ],
    satirlar,
  );
}

export function gecmisCsv(veri: Veri, t: Ceviri): string {
  const dil = veri.ayarlar.dil;
  const adlar = new Map(veri.kayitlar.map((k) => [k.id, k]));
  const satirlar = [...veri.hareketler]
    .sort((a, b) => (a.vade < b.vade ? -1 : 1))
    .map((h) => {
      const k = adlar.get(h.kayitId);
      const durum = h.durum === "odendi" ? t("durum.odendi") : h.durum === "ertelendi" ? t("onay.ertelendi") : t("durum.yok");
      return [
        k?.ad ?? "",
        h.vade,
        durum,
        h.odemeTarihi ?? h.yeniTarih ?? "",
        h.durum === "odendi" ? sayiMetni(h.tutar ?? k?.tutar ?? 0, dil) : "",
        h.durum === "odendi" ? (h.paraBirimi ?? k?.paraBirimi ?? "") : "",
      ];
    });
  return csvOlustur(
    [t("liste.sutun.ad"), t("csv.vade"), t("csv.durum"), t("csv.odemeTarihi"), t("liste.sutun.tutar"), t("csv.paraBirimi")],
    satirlar,
  );
}

export function takvimIcs(veri: Veri, bugun: Gun, t: Ceviri): string {
  const dil = veri.ayarlar.dil;
  return icsOlustur(veri, bugun, {
    takvimAdi: t("ics.takvim"),
    odemeBasligi: (ad, tutar) => `${ad} · ${tutar}`,
    taahhutBasligi: (ad) => t("ics.taahhut", { ad }),
    tutarBicimle: (tutar, birim) => paraBicimle(tutar, birim, dil),
  });
}
