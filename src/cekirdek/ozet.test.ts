import { describe, expect, it } from "vitest";
import { csvOlustur, icsOlustur, xlsxOlustur } from "./disaAktar";
import { bildirimGerekli, hatirlatmaIcerigi } from "./hatirlatma";
import { aktifProfil, cevapYaz, kayitEkle, profilAdlandir, profilEkle, profilSec, profilSil } from "./islemler";
import { ornekVeriEkle, ornekVeriTemizle } from "./ornekVeri";
import { ayOzeti, ayOzetiAnahtarla, kategoriDagilimi, nakitAkisi, sonrakiAyOzeti, yaklasanOzeti, yillikKayitOzeti, yillikProjeksiyon } from "./ozet";
import { cevir } from "./para";
import { veriOku, veriYaz, VeriHatasi } from "./sema";
import { taahhutBitisi, taahhutDurumu } from "./taahhut";
import { bosVeri, type Kayit, type Veri } from "./tipler";

function kayit(ek: Partial<Kayit> & Pick<Kayit, "id" | "periyot">): Kayit {
  return {
    ad: ek.id,
    renk: "#45b3af",
    tutar: 100,
    paraBirimi: "TRY",
    kategori: "diger",
    baslangic: "2026-01-01",
    olusturma: "2026-01-01",
    ...ek,
  };
}

function veri(...kayitlar: Kayit[]): Veri {
  return { ...bosVeri(), kayitlar };
}

describe("para", () => {
  const kurlar = { USD: 40, EUR: 50 };
  it("converts through lira", () => {
    expect(cevir(10, "USD", "TRY", kurlar)).toBe(400);
    expect(cevir(400, "TRY", "USD", kurlar)).toBe(10);
    expect(cevir(10, "EUR", "USD", kurlar)).toBe(12.5);
  });
  it("returns null when a rate is missing", () => {
    expect(cevir(10, "USD", "TRY", { USD: null, EUR: 50 })).toBeNull();
    expect(cevir(10, "TRY", "TRY", { USD: null, EUR: null })).toBe(10);
  });
});

describe("taahhüt", () => {
  it("computes progress, remaining time and the warning window", () => {
    const t = { baslangic: "2026-01-01", bitis: taahhutBitisi("2026-01-01", 12) };
    expect(t.bitis).toBe("2027-01-01");
    const d = taahhutDurumu(t, "2026-12-15");
    expect(d.kalanGun).toBe(17);
    expect(d.bitiyor).toBe(true);
    expect(d.bitti).toBe(false);
    expect(d.oran).toBeCloseTo(348 / 365, 5);
    expect(taahhutDurumu(t, "2027-01-02").bitti).toBe(true);
    expect(taahhutDurumu(t, "2026-06-01").bitiyor).toBe(false);
  });
});

describe("özet", () => {
  const bugun = "2026-11-20";
  const v = (() => {
    let x = veri(
      kayit({ id: "kira", periyot: "aylik", gun: 5, tutar: 1000, baslangic: "2026-11-01", kategori: "ev" }),
      kayit({ id: "net", periyot: "aylik", gun: 25, tutar: 200, baslangic: "2026-11-01", kategori: "iletisim" }),
      kayit({ id: "ai", periyot: "aylik", gun: 22, tutar: 20, paraBirimi: "USD", baslangic: "2026-11-01", kategori: "yazilim" }),
      kayit({ id: "sigorta", periyot: "yillik", ay: 3, gun: 1, tutar: 1200, baslangic: "2026-11-01", kategori: "sigorta" }),
      kayit({ id: "tek", periyot: "tek", tarih: "2026-12-10", tutar: 500, baslangic: "2026-11-01" }),
    );
    x = cevapYaz(x, "kira", "2026-11-05", { durum: "odendi" });
    return x;
  })();

  it("splits this month into paid and remaining, and flags a missing rate", () => {
    const o = ayOzeti(v, bugun);
    expect(o.adet).toBe(3);
    expect(o.odenen.deger).toBe(1000);
    expect(o.kalan.deger).toBe(200);
    expect(o.kalan.eksikKur).toEqual(["USD"]);
    const kurlu = { ...v, ayarlar: { ...v.ayarlar, kurlar: { USD: 40, EUR: null } } };
    expect(ayOzeti(kurlu, bugun).toplam.deger).toBe(2000);
  });

  it("counts payments due in the next 7 days and computes next month summary", () => {
    const y = yaklasanOzeti(v, bugun, 7);
    expect(y.adet).toBe(2); // 22nd (USD) and 25th
    const sa = sonrakiAyOzeti(v, bugun);
    expect(sa.ay).toBe("2026-12");
    expect(sa.adet).toBe(4); // kira (1000) + net (200) + ai (USD) + tek (500)
    expect(sa.toplam.deger).toBe(1700);
    const aralikDetay = ayOzetiAnahtarla(v, "2026-12", bugun);
    expect(aralikDetay.donemler).toHaveLength(4);
    expect(aralikDetay.kategoriler[0]?.kategori).toBe("ev");
  });

  it("breaks down 12-month projection by record", () => {
    const kurlu = { ...v, ayarlar: { ...v.ayarlar, kurlar: { USD: 40, EUR: null } } };
    const yk = yillikKayitOzeti(kurlu, bugun);
    expect(yk.toplam.deger).toBe(yillikProjeksiyon(kurlu, bugun).deger);
    expect(yk.kayitlar[0]?.kayit.id).toBe("kira");
    expect(yk.kayitlar[0]?.toplam).toBe(12_000);
  });

  it("projects twelve months of payments", () => {
    const kurlu = { ...v, ayarlar: { ...v.ayarlar, kurlar: { USD: 40, EUR: null } } };
    // From today to a year minus a day: 12 × net, 12 × ai (800 TL each), the yearly insurance,
    // the one-off, and 12 rents (Dec 5 … Nov 5; this month's was before today).
    expect(yillikProjeksiyon(kurlu, bugun).deger).toBe(12 * 200 + 12 * 800 + 1200 + 500 + 12 * 1000);
  });

  it("builds the 12-month cash flow from the current month", () => {
    const { aylar } = nakitAkisi(v, bugun);
    expect(aylar).toHaveLength(12);
    expect(aylar[0]!.ay).toBe("2026-11");
    expect(aylar[0]!.odenen).toBe(1000);
    expect(aylar[1]!.toplam).toBe(1000 + 200 + 500);
    expect(aylar[4]!.toplam).toBe(1000 + 200 + 1200); // March: yearly insurance
  });

  it("spreads yearly costs over months in the category chart", () => {
    const { dilimler } = kategoriDagilimi(v, bugun);
    expect(dilimler.find((d) => d.kategori === "sigorta")?.tutar).toBe(100);
    expect(dilimler.find((d) => d.kategori === "ev")?.tutar).toBe(1000);
    expect(dilimler.find((d) => d.kategori === "diger")).toBeUndefined(); // one-off left out
  });
});

describe("hatırlatma", () => {
  it("mentions payments within the reminder window and overdue ones, once a day", () => {
    let v = veri(
      kayit({ id: "a", periyot: "aylik", gun: 22, baslangic: "2026-11-01" }),
      kayit({ id: "b", periyot: "aylik", gun: 28, baslangic: "2026-11-01" }),
      kayit({ id: "c", periyot: "aylik", gun: 18, baslangic: "2026-11-01" }),
    );
    const h = hatirlatmaIcerigi(v, "2026-11-20");
    expect(h?.yaklasan.map((s) => [s.ad, s.kalanGun])).toEqual([["a", 2]]);
    expect(h?.onayBekleyen).toBe(1);
    v = { ...v, meta: { ...v.meta, sonBildirimGunu: "2026-11-20" } };
    expect(bildirimGerekli(v, "2026-11-20")).toBeNull();
    expect(bildirimGerekli(v, "2026-11-21")).not.toBeNull();
  });

  it("mentions a commitment 30 days before it ends", () => {
    const v = veri(kayit({ id: "a", periyot: "aylik", gun: 1, baslangic: "2026-12-01", taahhut: { baslangic: "2025-12-20", bitis: "2026-12-20" } }));
    expect(hatirlatmaIcerigi(v, "2026-11-20")?.taahhut).toEqual([{ ad: "a", kalanGun: 30 }]);
    expect(hatirlatmaIcerigi(v, "2026-11-21")).toBeNull();
  });
});

describe("dışa aktarma", () => {
  it("writes Excel-friendly CSV and valid styled .xlsx ZIP archives", () => {
    const csv = csvOlustur(["Ad", "Not"], [["Kira", 'iki "tırnak"; noktalı'], ["Su", undefined]]);
    expect(csv.startsWith("﻿")).toBe(true);
    expect(csv).toContain('Kira;"iki ""tırnak""; noktalı"\r\n');
    expect(csv).toContain("Su;\r\n");

    const xlsx = xlsxOlustur([
      {
        ad: "Ödemeler",
        sutunlar: [20, 15],
        satirlar: [
          { yukseklik: 28, hucreler: [{ deger: "Ad", stil: "tabloBaslik" }, { deger: "Tutar", stil: "tabloBaslikSag" }] },
          { yukseklik: 22, hucreler: [{ deger: "Kira", stil: "veriKalin" }, { deger: 1500, stil: "veriPara" }] },
        ],
      },
    ]);
    expect(xlsx.startsWith("base64:UEsDB")).toBe(true); // PK\x03\x04 ZIP magic header in base64
    const ham = Buffer.from(xlsx.slice(7), "base64").toString("utf8");
    expect(ham).toContain("xl/workbook.xml");
    expect(ham).toContain("xl/styles.xml");
    expect(ham).toContain("xl/worksheets/sheet1.xml");
    expect(ham).toContain("<v>1500</v>");
  });

  it("writes an iCalendar file with all-day events and alarms", () => {
    const v = veri(
      kayit({ id: "a", ad: "Kira, ev", periyot: "aylik", gun: 25, baslangic: "2026-11-01" }),
      kayit({ id: "b", periyot: "aylik", gun: 5, baslangic: "2026-11-01", taahhut: { baslangic: "2026-01-01", bitis: "2027-01-01" } }),
    );
    const ics = icsOlustur(v, "2026-11-20", {
      takvimAdi: "RVLX Vade",
      odemeBasligi: (ad, tutar) => `${ad} – ${tutar}`,
      taahhutBasligi: (ad) => `${ad}: taahhüt bitiyor`,
      tutarBicimle: (t) => `${t} TL`,
    }, new Date("2026-11-20T10:00:00Z"));
    expect(ics).toContain("BEGIN:VCALENDAR\r\n");
    expect(ics).toContain("DTSTART;VALUE=DATE:20261125");
    expect(ics).toContain("SUMMARY:Kira\\, ev – 100 TL");
    expect(ics).toContain("TRIGGER:-P2DT15H");
    expect(ics).toContain("UID:b-taahhut-2027-01-01@vade.rvlx");
    // 12 of a (Nov 25 … Oct 25), 12 of b (Dec 5 … Nov 5) and the commitment end
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(12 + 12 + 1);
    for (const satir of ics.split("\r\n")) expect(new TextEncoder().encode(satir).length).toBeLessThanOrEqual(75);
  });
});

describe("yedek okuma", () => {
  it("round-trips its own data", () => {
    let v = veri(kayit({ id: "a", periyot: "aylik", gun: 5, taahhut: { baslangic: "2026-01-01", bitis: "2027-01-01" }, not: "not" }));
    v = cevapYaz(v, "a", "2026-02-05", { durum: "odendi", tutar: 90 });
    v = cevapYaz(v, "a", "2026-03-05", { durum: "ertelendi", yeniTarih: "2026-03-09" });
    const okunan = veriOku(JSON.parse(veriYaz(v)));
    expect(okunan.atlanan).toBe(0);
    expect(okunan.veri.kayitlar).toEqual(v.kayitlar);
    expect(okunan.veri.hareketler).toEqual(v.hareketler);
  });

  it("drops damaged entries and rejects foreign files", () => {
    const okunan = veriOku({
      kayitlar: [
        { id: "a", ad: "A", periyot: "aylik", gun: 40, tutar: 1, paraBirimi: "TRY", baslangic: "2026-01-01" },
        { id: "b", ad: "B", periyot: "tek", tarih: "2026-05-01", tutar: 1, paraBirimi: "TRY", baslangic: "2026-01-01" },
        { id: "c", ad: "C", periyot: "aylik", gun: 3, tutar: 1, paraBirimi: "GBP", baslangic: "2026-01-01" },
      ],
      hareketler: [{ kayitId: "zzz", vade: "2026-01-01", durum: "odendi" }],
    });
    expect(okunan.veri.kayitlar.map((k) => k.id)).toEqual(["b"]);
    expect(okunan.atlanan).toBe(3);
    expect(() => veriOku({ foo: 1 })).toThrow(VeriHatasi);
    expect(() => veriOku({ surum: 99, kayitlar: [] })).toThrow(VeriHatasi);
  });

  it("keeps a 2-year cycle and drops an interval other than 2 or 3", () => {
    const okunan = veriOku({
      kayitlar: [
        {
          id: "a",
          ad: "Alan adı",
          periyot: "yillik",
          ay: 10,
          gun: 20,
          yilAraligi: 2,
          ilkOdeme: "2026-10-20",
          tutar: 10.46,
          paraBirimi: "USD",
          baslangic: "2026-10-20",
        },
        { id: "b", ad: "Eski", periyot: "yillik", ay: 3, gun: 1, yilAraligi: 4, tutar: 1, paraBirimi: "TRY", baslangic: "2026-01-01" },
      ],
      hareketler: [],
    });
    expect(okunan.atlanan).toBe(0);
    expect(okunan.veri.kayitlar[0]).toMatchObject({ yilAraligi: 2, ilkOdeme: "2026-10-20" });
    expect(okunan.veri.kayitlar[1]?.yilAraligi).toBeUndefined();
    const aylik = veriOku({
      kayitlar: [
        { id: "a", ad: "Altı ay", periyot: "aylik", gun: 20, ayAraligi: 6, ilkOdeme: "2026-10-20", tutar: 10, paraBirimi: "TRY", baslangic: "2026-10-20" },
        { id: "b", ad: "Bozuk", periyot: "aylik", gun: 5, ayAraligi: 7, tutar: 1, paraBirimi: "TRY", baslangic: "2026-01-01" },
      ],
      hareketler: [],
    });
    expect(aylik.veri.kayitlar[0]).toMatchObject({ ayAraligi: 6, ilkOdeme: "2026-10-20" });
    expect(aylik.veri.kayitlar[1]?.ayAraligi).toBeUndefined();
    const geri = veriOku(JSON.parse(veriYaz(okunan.veri))).veri;
    expect(geri.kayitlar[0]).toMatchObject({ yilAraligi: 2, ilkOdeme: "2026-10-20" });
  });
});

describe("örnek veri", () => {
  it("adds samples with history and removes only them", () => {
    let v = veri(kayit({ id: "benim", periyot: "aylik", gun: 3 }));
    v = ornekVeriEkle(v, "2026-11-20");
    expect(v.kayitlar.length).toBeGreaterThan(5);
    expect(v.meta.ornekVeri).toBe(true);
    v = ornekVeriTemizle(v);
    expect(v.kayitlar.map((k) => k.id)).toEqual(["benim"]);
    expect(v.hareketler.every((h) => h.kayitId === "benim")).toBe(true);
  });
});

describe("profiller", () => {
  it("defaults the initial profile name to arvelx, isolates each profile's data, and round-trips", () => {
    // Legacy data without `profiller` migrates into default "arvelx" profile
    const eskiOkunan = veriOku({
      kayitlar: [{ id: "k1", ad: "Kira", periyot: "aylik", gun: 5, tutar: 1000, paraBirimi: "TRY", baslangic: "2026-01-01" }],
      hareketler: [{ kayitId: "k1", vade: "2026-01-05", durum: "odendi" }],
    });
    let v = eskiOkunan.veri;
    expect(aktifProfil(v).ad).toBe("arvelx");
    expect(v.kayitlar.map((k) => k.id)).toEqual(["k1"]);
    const ilkId = v.aktifProfilId;

    // Rename "arvelx"
    v = profilAdlandir(v, ilkId, "Tolga Kişisel");
    expect(aktifProfil(v).ad).toBe("Tolga Kişisel");

    // Add a second profile: starts completely empty and does not mix with the first profile
    v = profilEkle(v, "Ofis");
    const ikinciId = v.aktifProfilId;
    expect(ikinciId).not.toBe(ilkId);
    expect(aktifProfil(v).ad).toBe("Ofis");
    expect(v.kayitlar).toHaveLength(0);
    expect(v.hareketler).toHaveLength(0);

    // Add a record in the second profile
    v = kayitEkle(v, kayit({ id: "ofis-net", ad: "Ofis Fiber", periyot: "aylik", gun: 12, tutar: 750 }));
    expect(v.kayitlar.map((k) => k.id)).toEqual(["ofis-net"]);

    // Switch back to the first profile: only k1 is present
    v = profilSec(v, ilkId);
    expect(v.kayitlar.map((k) => k.id)).toEqual(["k1"]);
    expect(v.hareketler).toHaveLength(1);

    // Round-trip through JSON backup
    const geri = veriOku(JSON.parse(veriYaz(v))).veri;
    expect(geri.profiller).toHaveLength(2);
    expect(geri.kayitlar.map((k) => k.id)).toEqual(["k1"]);

    // Switch to second profile after round-trip
    const ofisGeri = profilSec(geri, ikinciId);
    expect(ofisGeri.kayitlar.map((k) => k.id)).toEqual(["ofis-net"]);

    // Delete second profile
    const silinmis = profilSil(ofisGeri, ikinciId);
    expect(silinmis.profiller).toHaveLength(1);
    expect(silinmis.aktifProfilId).toBe(ilkId);
    expect(silinmis.kayitlar.map((k) => k.id)).toEqual(["k1"]);
  });
});
