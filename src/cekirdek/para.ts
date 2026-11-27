/** Currency conversion with the user's own rates (no exchange-rate service is called). */

import type { Ayarlar, ParaBirimi } from "./tipler";

type Kurlar = Ayarlar["kurlar"];

/** 1 unit of `birim` in Turkish lira, or null when that rate was not entered. */
function tlKarsiligi(birim: ParaBirimi, kurlar: Kurlar): number | null {
  if (birim === "TRY") return 1;
  const kur = kurlar[birim];
  return kur && kur > 0 ? kur : null;
}

/** `tutar` in `kaynak` expressed in `hedef`; null when a needed rate is missing. */
export function cevir(tutar: number, kaynak: ParaBirimi, hedef: ParaBirimi, kurlar: Kurlar): number | null {
  if (kaynak === hedef) return tutar;
  const k = tlKarsiligi(kaynak, kurlar);
  const h = tlKarsiligi(hedef, kurlar);
  if (k === null || h === null) return null;
  return (tutar * k) / h;
}

/** A running total in the main currency that remembers which currencies had no rate. */
export class Toplam {
  deger = 0;
  readonly eksikKur = new Set<ParaBirimi>();

  constructor(
    private readonly hedef: ParaBirimi,
    private readonly kurlar: Kurlar,
  ) {}

  ekle(tutar: number, birim: ParaBirimi): void {
    const c = cevir(tutar, birim, this.hedef, this.kurlar);
    if (c === null) this.eksikKur.add(birim);
    else this.deger += c;
  }
}

export function paraBicimle(tutar: number, birim: ParaBirimi, dil: "tr" | "en", kesirli = true): string {
  return new Intl.NumberFormat(dil === "tr" ? "tr-TR" : "en-US", {
    style: "currency",
    currency: birim,
    minimumFractionDigits: kesirli ? 2 : 0,
    maximumFractionDigits: kesirli ? 2 : 0,
  }).format(tutar);
}

/** Short form for chart axes: ₺1,2 B / $3.4K. */
export function kisaParaBicimle(tutar: number, birim: ParaBirimi, dil: "tr" | "en"): string {
  return new Intl.NumberFormat(dil === "tr" ? "tr-TR" : "en-US", {
    style: "currency",
    currency: birim,
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(tutar);
}
