/**
 * Changes to the data. Every function returns a new `Veri`; nothing is mutated, so the
 * interface can keep the previous value for "Geri al".
 */

import { gunEkle, parcala, type Gun } from "./tarih";
import { hareketAnahtari } from "./donemler";
import {
  VARSAYILAN_PROFIL_ADI,
  VARSAYILAN_PROFIL_ID,
  type Hareket,
  type HareketDurumu,
  type Kayit,
  type ParaBirimi,
  type Profil,
  type Veri,
} from "./tipler";

export function yeniId(): string {
  const rastgele = globalThis.crypto?.randomUUID?.();
  if (rastgele) return rastgele;
  return `k${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

export function kayitEkle(veri: Veri, kayit: Kayit): Veri {
  return { ...veri, kayitlar: [...veri.kayitlar, kayit] };
}

export function kayitGuncelle(veri: Veri, kayit: Kayit): Veri {
  return { ...veri, kayitlar: veri.kayitlar.map((k) => (k.id === kayit.id ? kayit : k)) };
}

/** Deletes a record and its payment history. */
export function kayitSil(veri: Veri, kayitId: string): Veri {
  return {
    ...veri,
    kayitlar: veri.kayitlar.filter((k) => k.id !== kayitId),
    hareketler: veri.hareketler.filter((h) => h.kayitId !== kayitId),
  };
}

/** Cancels a subscription from a day on: nothing is due after `son`, history is kept. */
export function kayitSonlandir(veri: Veri, kayitId: string, son: Gun): Veri {
  return {
    ...veri,
    kayitlar: veri.kayitlar.map((k) => (k.id === kayitId ? { ...k, bitis: son } : k)),
  };
}

/** Brings a cancelled record back. */
export function kayitYenidenBaslat(veri: Veri, kayitId: string): Veri {
  return {
    ...veri,
    kayitlar: veri.kayitlar.map((k) => {
      if (k.id !== kayitId) return k;
      const { bitis: _bitis, ...kalan } = k;
      return kalan;
    }),
  };
}

export interface CevapGirdisi {
  durum: HareketDurumu;
  odemeTarihi?: Gun;
  tutar?: number;
  paraBirimi?: ParaBirimi;
  yeniTarih?: Gun;
}

/** Writes (or replaces) the answer for one payment. */
export function cevapYaz(veri: Veri, kayitId: string, vade: Gun, girdi: CevapGirdisi, zaman = new Date().toISOString()): Veri {
  const hareket: Hareket = { kayitId, vade, durum: girdi.durum, zaman };
  if (girdi.durum === "odendi") {
    hareket.odemeTarihi = girdi.odemeTarihi ?? vade;
    if (girdi.tutar !== undefined) hareket.tutar = girdi.tutar;
    if (girdi.paraBirimi !== undefined) hareket.paraBirimi = girdi.paraBirimi;
  }
  if (girdi.durum === "ertelendi") {
    if (!girdi.yeniTarih) throw new Error("Ertelenen ödeme için yeni tarih gerekir.");
    hareket.yeniTarih = girdi.yeniTarih;
  }
  const anahtar = hareketAnahtari(kayitId, vade);
  const digerleri = veri.hareketler.filter((h) => hareketAnahtari(h.kayitId, h.vade) !== anahtar);
  return { ...veri, hareketler: [...digerleri, hareket] };
}

/** Removes the answer for one payment ("Geri al"): it is due (or overdue) again. */
export function cevapSil(veri: Veri, kayitId: string, vade: Gun): Veri {
  const anahtar = hareketAnahtari(kayitId, vade);
  return { ...veri, hareketler: veri.hareketler.filter((h) => hareketAnahtari(h.kayitId, h.vade) !== anahtar) };
}

/**
 * The end of a free trial.
 * - `devam`: it turned into a paid subscription. The record becomes monthly/yearly on the
 *   trial's last day, and that first charge is recorded as paid.
 * - otherwise: the trial was cancelled; nothing more is due.
 */
export function denemeSonucu(
  veri: Veri,
  kayitId: string,
  devam: boolean,
  odeme?: { tutar?: number; odemeTarihi?: Gun },
): Veri {
  const kayit = veri.kayitlar.find((k) => k.id === kayitId);
  if (!kayit || kayit.periyot !== "deneme" || !kayit.tarih) return veri;
  const son = kayit.tarih;
  if (!devam) {
    const sonra = cevapYaz(veri, kayitId, son, { durum: "yok" });
    return kayitSonlandir(sonra, kayitId, son);
  }
  const { ay, gun } = parcala(son);
  const sonraki = kayit.denemeSonrasi ?? "aylik";
  const yeni: Kayit = { ...kayit, periyot: sonraki, gun, baslangic: son };
  if (sonraki === "yillik") yeni.ay = ay;
  else delete yeni.ay;
  delete yeni.tarih;
  delete yeni.denemeSonrasi;
  const sonra = kayitGuncelle(veri, yeni);
  return cevapYaz(sonra, kayitId, son, {
    durum: "odendi",
    odemeTarihi: odeme?.odemeTarihi ?? son,
    tutar: odeme?.tutar,
  });
}

/** Quick choices for "Ertele". */
export function ertelemeSecenekleri(bugun: Gun): { gun: number; tarih: Gun }[] {
  return [1, 3, 7, 14].map((gun) => ({ gun, tarih: gunEkle(bugun, gun) }));
}

/* ----------------------------------------------------------------------------- Profiles */

/**
 * Syncs top-level `kayitlar`, `hareketler` and `meta.ornekVeri` into the active profile inside
 * `veri.profiller`. Guarantees at least one profile ("arvelx" by default) always exists.
 */
export function aktifProfiliSenkronla(veri: Veri): Veri {
  const mevcutListe = Array.isArray(veri.profiller) && veri.profiller.length > 0
    ? veri.profiller
    : [
        {
          id: VARSAYILAN_PROFIL_ID,
          ad: VARSAYILAN_PROFIL_ADI,
          kayitlar: veri.kayitlar,
          hareketler: veri.hareketler,
          ornekVeri: veri.meta.ornekVeri,
        },
      ];
  const aktifId = mevcutListe.some((p) => p.id === veri.aktifProfilId)
    ? veri.aktifProfilId
    : mevcutListe[0]!.id;

  const profiller = mevcutListe.map((p) =>
    p.id === aktifId
      ? {
          ...p,
          ad: p.ad.trim() || VARSAYILAN_PROFIL_ADI,
          kayitlar: veri.kayitlar,
          hareketler: veri.hareketler,
          ornekVeri: veri.meta.ornekVeri,
        }
      : p,
  );
  return { ...veri, profiller, aktifProfilId: aktifId };
}

export function aktifProfil(veri: Veri): Profil {
  const senkron = aktifProfiliSenkronla(veri);
  return senkron.profiller.find((p) => p.id === senkron.aktifProfilId) ?? senkron.profiller[0]!;
}

/** Switches to another profile and loads its own isolated records and payment history. */
export function profilSec(veri: Veri, profilId: string): Veri {
  const senkron = aktifProfiliSenkronla(veri);
  const hedef = senkron.profiller.find((p) => p.id === profilId);
  if (!hedef || hedef.id === senkron.aktifProfilId) return senkron;
  return {
    ...senkron,
    aktifProfilId: hedef.id,
    kayitlar: hedef.kayitlar,
    hareketler: hedef.hareketler,
    meta: {
      ...senkron.meta,
      ilkKurulumBitti: true,
      ornekVeri: Boolean(hedef.ornekVeri),
    },
  };
}

/** Creates a new empty profile with the given name and switches to it immediately. */
export function profilEkle(veri: Veri, ad: string): Veri {
  const temizAd = ad.trim().slice(0, 60);
  if (!temizAd) return veri;
  const senkron = aktifProfiliSenkronla(veri);
  const yeni: Profil = {
    id: `p_${yeniId()}`,
    ad: temizAd,
    kayitlar: [],
    hareketler: [],
    ornekVeri: false,
  };
  return {
    ...senkron,
    profiller: [...senkron.profiller, yeni],
    aktifProfilId: yeni.id,
    kayitlar: [],
    hareketler: [],
    meta: {
      ...senkron.meta,
      ilkKurulumBitti: true,
      ornekVeri: false,
    },
  };
}

/** Renames an existing profile (e.g. changing the default "arvelx" name). */
export function profilAdlandir(veri: Veri, profilId: string, yeniAd: string): Veri {
  const temizAd = yeniAd.trim().slice(0, 60);
  if (!temizAd) return veri;
  const senkron = aktifProfiliSenkronla(veri);
  return {
    ...senkron,
    profiller: senkron.profiller.map((p) => (p.id === profilId ? { ...p, ad: temizAd } : p)),
  };
}

/** Deletes a profile (when there are at least 2 profiles) and switches to the first remaining one. */
export function profilSil(veri: Veri, profilId: string): Veri {
  const senkron = aktifProfiliSenkronla(veri);
  if (senkron.profiller.length <= 1) return senkron;
  const kalanlar = senkron.profiller.filter((p) => p.id !== profilId);
  if (kalanlar.length === 0) return senkron;
  const yeniAktif =
    senkron.aktifProfilId === profilId
      ? kalanlar[0]!
      : (kalanlar.find((p) => p.id === senkron.aktifProfilId) ?? kalanlar[0]!);
  return {
    ...senkron,
    profiller: kalanlar,
    aktifProfilId: yeniAktif.id,
    kayitlar: yeniAktif.kayitlar,
    hareketler: yeniAktif.hareketler,
    meta: {
      ...senkron.meta,
      ornekVeri: Boolean(yeniAktif.ornekVeri),
    },
  };
}
