import type { Gun } from "./tarih";

/** How often a payment comes back. */
export type Periyot = "aylik" | "yillik" | "tek" | "deneme";

/** Years between two payments of a yearly record. Missing means every year. */
export type YilAraligi = 1 | 2 | 3;

/** Months between payments of a monthly record. Missing means every month. */
export type AyAraligi = 1 | 2 | 3 | 4 | 5 | 6;

export const PARA_BIRIMLERI = ["TRY", "USD", "EUR"] as const;
export type ParaBirimi = (typeof PARA_BIRIMLERI)[number];

export const KATEGORILER = [
  "eglence",
  "iletisim",
  "ev",
  "yazilim",
  "finans",
  "sigorta",
  "egitim",
  "saglik",
  "diger",
] as const;
export type Kategori = (typeof KATEGORILER)[number];

export interface Taahhut {
  baslangic: Gun;
  bitis: Gun;
}

/**
 * An introductory price: the first `adet` payments from `ilk` (a due day) cost `tutar`;
 * the ones after cost the record's own `tutar`. Monthly and yearly records only.
 * Example: "ilk 3 ay 175 TL, sonra 850 TL".
 */
export interface Kampanya {
  tutar: number;
  ilk: Gun;
  adet: number;
}

/**
 * One subscription, bill or one-off payment.
 *
 * - `aylik`: due every `ayAraligi` months (1–6; missing means 1) on `gun` (1–31; a shorter
 *   month uses its last day), with no end date. `ilkOdeme` is the first payment day the user
 *   entered; a 2–6 month record counts its cycle from that day.
 * - `yillik`: due every `yilAraligi` years (1, 2 or 3; missing means 1) on `ay`/`gun`
 *   (29 Feb → 28 Feb in other years). A 2- or 3-year record stores `ilkOdeme` as the
 *   cycle anchor: a payment on 2026-10-20 is next due on 2028-10-20 or 2029-10-20.
 * - `tek`: due once on `tarih`.
 * - `deneme`: a free trial that ends on `tarih`; afterwards it becomes `denemeSonrasi`.
 */
export interface Kayit {
  id: string;
  ad: string;
  renk: string;
  periyot: Periyot;
  gun?: number;
  ay?: number;
  /**
   * Years between yearly payments. Only 2 and 3 are stored; 1 is the default and is omitted.
   * Meaningful with `ilkOdeme`, which anchors which years are on the cycle.
   */
  yilAraligi?: 2 | 3;
  /** Months between payments. Only 2–6 are stored; 1 is the default and is omitted. */
  ayAraligi?: 2 | 3 | 4 | 5 | 6;
  /**
   * Monthly: the first payment day as entered; the countdown to it starts from the day the
   * record was added. Yearly, 2 or 3 years: the payment date the cycle is counted from.
   */
  ilkOdeme?: Gun;
  tarih?: Gun;
  denemeSonrasi?: "aylik" | "yillik";
  tutar: number;
  paraBirimi: ParaBirimi;
  kategori: Kategori;
  /** Payments due before this day are not asked about (the day the record was added, by default). */
  baslangic: Gun;
  /** Set when the subscription was cancelled: nothing is due after this day. */
  bitis?: Gun;
  taahhut?: Taahhut;
  kampanya?: Kampanya;
  odemeYontemi?: string;
  otomatikTalimat?: boolean;
  aboneNo?: string;
  not?: string;
  olusturma: Gun;
}

/** The answer for one due payment, keyed by the record and its original due day. */
export type HareketDurumu = "odendi" | "ertelendi" | "yok";

export interface Hareket {
  kayitId: string;
  /** The original due day: it identifies the payment even after it was postponed. */
  vade: Gun;
  durum: HareketDurumu;
  /** `odendi`: the day it was paid and the amount actually paid. */
  odemeTarihi?: Gun;
  tutar?: number;
  paraBirimi?: ParaBirimi;
  /** `ertelendi`: the new day it is due. */
  yeniTarih?: Gun;
  zaman: string;
}

export type Tema = "sistem" | "koyu" | "acik";
export type Dil = "tr" | "en";

export interface Ayarlar {
  dil: Dil;
  tema: Tema;
  anaPara: ParaBirimi;
  /** 1 unit of the currency in Turkish lira; `null` until the user enters it. */
  kurlar: { USD: number | null; EUR: number | null };
  kurTarihi?: Gun;
  /** Reminders start this many days before the due day (0 = only on the day). */
  hatirlatmaGunu: number;
  acilistaKontrol: boolean;
  arkaPlan: boolean;
  guncellemeDenetle: boolean;
  tanitimKapali: boolean;
}

export interface Meta {
  ilkKurulumBitti: boolean;
  ornekVeri: boolean;
  sonBildirimGunu?: Gun;
  sonGuncellemeKontrolu?: Gun;
}

export const SEMA_SURUMU = 1;

export const VARSAYILAN_PROFIL_ID = "varsayilan";
export const VARSAYILAN_PROFIL_ADI = "arvelx";

export interface Profil {
  id: string;
  ad: string;
  kayitlar: Kayit[];
  hareketler: Hareket[];
  ornekVeri?: boolean;
}

export interface Veri {
  surum: typeof SEMA_SURUMU;
  kayitlar: Kayit[];
  hareketler: Hareket[];
  ayarlar: Ayarlar;
  meta: Meta;
  profiller: Profil[];
  aktifProfilId: string;
}

export const VARSAYILAN_AYARLAR: Ayarlar = {
  dil: "tr",
  tema: "sistem",
  anaPara: "TRY",
  kurlar: { USD: null, EUR: null },
  hatirlatmaGunu: 3,
  acilistaKontrol: true,
  // On by default (owner, 2026-11-26): closing the window keeps the reminders running.
  arkaPlan: true,
  guncellemeDenetle: true,
  tanitimKapali: false,
};

export function bosVeri(): Veri {
  return {
    surum: SEMA_SURUMU,
    kayitlar: [],
    hareketler: [],
    ayarlar: { ...VARSAYILAN_AYARLAR, kurlar: { ...VARSAYILAN_AYARLAR.kurlar } },
    meta: { ilkKurulumBitti: false, ornekVeri: false },
    profiller: [
      {
        id: VARSAYILAN_PROFIL_ID,
        ad: VARSAYILAN_PROFIL_ADI,
        kayitlar: [],
        hareketler: [],
        ornekVeri: false,
      },
    ],
    aktifProfilId: VARSAYILAN_PROFIL_ID,
  };
}
