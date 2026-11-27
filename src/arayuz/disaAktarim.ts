/** Builds export files in the interface language. */

import { csvOlustur, icsOlustur } from "../cekirdek/disaAktar";
import { hareketIndeksi, kayitDurumu } from "../cekirdek/donemler";
import { paraBicimle } from "../cekirdek/para";
import type { Gun } from "../cekirdek/tarih";
import type { Veri } from "../cekirdek/tipler";
import type { Ceviri } from "../dil";
import { tekrarMetni } from "./gorunum";

function sayiMetni(n: number, dil: Veri["ayarlar"]["dil"]): string {
  return dil === "tr" ? String(n).replace(".", ",") : String(n);
}

export function odemelerCsv(veri: Veri, bugun: Gun, t: Ceviri): string {
  const dil = veri.ayarlar.dil;
  const indeks = hareketIndeksi(veri.hareketler);
  const satirlar = veri.kayitlar.map((k) => {
    const d = kayitDurumu(k, veri, bugun, indeks);
    return [
      k.ad,
      t(`kategori.${k.kategori}`),
      t(`periyot.${k.periyot}`),
      tekrarMetni(k, t, dil),
      d.gecikenler[0]?.tarih ?? d.sonraki?.tarih ?? "",
      sayiMetni(k.tutar, dil),
      k.paraBirimi,
      k.taahhut?.baslangic ?? "",
      k.taahhut?.bitis ?? "",
      k.odemeYontemi ?? "",
      k.otomatikTalimat ? t("csv.evet") : "",
      k.aboneNo ?? "",
      k.not ?? "",
    ];
  });
  return csvOlustur(
    [
      t("liste.sutun.ad"),
      t("liste.sutun.kategori"),
      t("liste.sutun.periyot"),
      t("form.periyot"),
      t("liste.sutun.sonraki"),
      t("liste.sutun.tutar"),
      t("csv.paraBirimi"),
      t("form.taahhutBas"),
      t("form.taahhutBitis"),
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
