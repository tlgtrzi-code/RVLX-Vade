import { describe, expect, it } from "vitest";
import { donemler, donemTutari, donguIlerlemesi, kampanyaSonVadesi, kayitAktif, kayitDurumu, onayBekleyenler, vadeler } from "./donemler";
import { cevapSil, cevapYaz, denemeSonucu, kayitSil, kayitSonlandir } from "./islemler";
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

describe("vadeler", () => {
  it("monthly on the 31st falls on each month's last day", () => {
    const k = kayit({ id: "a", periyot: "aylik", gun: 31 });
    expect(vadeler(k, "2027-01-01", "2027-04-30")).toEqual(["2027-01-31", "2027-02-28", "2027-03-31", "2027-04-30"]);
    expect(vadeler(k, "2028-02-01", "2028-02-29")).toEqual(["2028-02-29"]);
  });

  it("yearly on 29 February uses 28 February in other years", () => {
    const k = kayit({ id: "a", periyot: "yillik", ay: 2, gun: 29 });
    expect(vadeler(k, "2026-01-01", "2029-12-31")).toEqual(["2026-02-28", "2027-02-28", "2028-02-29", "2029-02-28"]);
  });

  it("a 6-month payment on 20 Oct 2026 is next due on 20 Apr 2027", () => {
    const k = kayit({
      id: "alti",
      periyot: "aylik",
      gun: 20,
      ayAraligi: 6,
      ilkOdeme: "2026-10-20",
      baslangic: "2026-10-20",
    });
    expect(vadeler(k, "2026-10-01", "2027-10-31")).toEqual(["2026-10-20", "2027-04-20", "2027-10-20"]);
    expect(kayitDurumu(k, veri(k), "2026-12-01").sonraki?.tarih).toBe("2027-04-20");
  });

  it("a 2-year payment on 20 Oct 2026 is next due on 20 Oct 2028", () => {
    const k = kayit({
      id: "cf",
      periyot: "yillik",
      ay: 10,
      gun: 20,
      yilAraligi: 2,
      ilkOdeme: "2026-10-20",
      baslangic: "2026-10-20",
      tutar: 10.46,
      paraBirimi: "USD",
    });
    expect(vadeler(k, "2026-01-01", "2031-12-31")).toEqual(["2026-10-20", "2028-10-20", "2030-10-20"]);
    expect(vadeler(k, "2027-01-01", "2029-12-31")).toEqual(["2028-10-20"]);
    expect(kayitDurumu(k, veri(k), "2026-12-01").sonraki?.tarih).toBe("2028-10-20");
  });

  it("a 3-year payment on 20 Oct 2026 is next due on 20 Oct 2029", () => {
    const k = kayit({
      id: "cf",
      periyot: "yillik",
      ay: 10,
      gun: 20,
      yilAraligi: 3,
      ilkOdeme: "2026-10-20",
      baslangic: "2026-10-20",
    });
    expect(vadeler(k, "2026-12-01", "2032-12-31")).toEqual(["2029-10-20", "2032-10-20"]);
    expect(kayitDurumu(k, veri(k), "2026-12-01").sonraki?.tarih).toBe("2029-10-20");
  });

  it("respects the record's start and cancellation", () => {
    const k = kayit({ id: "a", periyot: "aylik", gun: 10, baslangic: "2026-03-11", bitis: "2026-06-10" });
    expect(vadeler(k, "2026-01-01", "2026-12-31")).toEqual(["2026-04-10", "2026-05-10", "2026-06-10"]);
  });

  it("one-off and trial have a single day", () => {
    const tek = kayit({ id: "a", periyot: "tek", tarih: "2027-03-20" });
    expect(vadeler(tek, "2027-01-01", "2027-12-31")).toEqual(["2027-03-20"]);
    expect(vadeler(tek, "2027-04-01", "2027-12-31")).toEqual([]);
  });
});

describe("Ödendi mi? (onayBekleyenler)", () => {
  it("asks about the 15th and the 17th when opened on the 20th", () => {
    const v = veri(
      kayit({ id: "fatura", periyot: "aylik", gun: 15, baslangic: "2026-11-01" }),
      kayit({ id: "kart", periyot: "aylik", gun: 17, baslangic: "2026-11-01" }),
      kayit({ id: "kira", periyot: "aylik", gun: 25, baslangic: "2026-11-01" }),
    );
    const sorulan = onayBekleyenler(v, "2026-11-20");
    expect(sorulan.map((d) => [d.kayit.id, d.vade])).toEqual([
      ["fatura", "2026-11-15"],
      ["kart", "2026-11-17"],
    ]);
  });

  it("does not ask about today's payment or days before the record was added", () => {
    const v = veri(kayit({ id: "a", periyot: "aylik", gun: 20, baslangic: "2026-11-18" }));
    expect(onayBekleyenler(v, "2026-11-20")).toEqual([]);
    const eski = veri(kayit({ id: "b", periyot: "aylik", gun: 5, baslangic: "2026-11-10" }));
    expect(onayBekleyenler(eski, "2026-11-20")).toEqual([]);
  });

  it("asks once per missed month after a long absence", () => {
    const v = veri(kayit({ id: "a", periyot: "aylik", gun: 15, baslangic: "2026-08-01" }));
    expect(onayBekleyenler(v, "2026-11-20").map((d) => d.vade)).toEqual([
      "2026-08-15",
      "2026-09-15",
      "2026-10-15",
      "2026-11-15",
    ]);
  });

  it("paid and skipped answers end the question", () => {
    let v = veri(kayit({ id: "a", periyot: "aylik", gun: 15, baslangic: "2026-10-01" }));
    v = cevapYaz(v, "a", "2026-10-15", { durum: "odendi" });
    v = cevapYaz(v, "a", "2026-11-15", { durum: "yok" });
    expect(onayBekleyenler(v, "2026-11-20")).toEqual([]);
  });

  it("a postponed payment comes back when its new day has passed", () => {
    let v = veri(kayit({ id: "a", periyot: "aylik", gun: 15, baslangic: "2026-11-01" }));
    v = cevapYaz(v, "a", "2026-11-15", { durum: "ertelendi", yeniTarih: "2026-11-23" });
    expect(onayBekleyenler(v, "2026-11-20")).toEqual([]);
    const yaklasan = donemler(v, "2026-11-20", "2026-11-30", "2026-11-20");
    expect(yaklasan.map((d) => [d.vade, d.tarih, d.durum])).toEqual([["2026-11-15", "2026-11-23", "ertelendi"]]);
    const sonra = onayBekleyenler(v, "2026-11-24");
    expect(sonra.map((d) => [d.vade, d.tarih])).toEqual([["2026-11-15", "2026-11-23"]]);
  });

  it("undoing an answer makes the payment overdue again", () => {
    let v = veri(kayit({ id: "a", periyot: "aylik", gun: 15, baslangic: "2026-11-01" }));
    v = cevapYaz(v, "a", "2026-11-15", { durum: "odendi" });
    v = cevapSil(v, "a", "2026-11-15");
    expect(onayBekleyenler(v, "2026-11-20")).toHaveLength(1);
  });
});

describe("kayitDurumu", () => {
  it("next payment skips a month paid early", () => {
    let v = veri(kayit({ id: "a", periyot: "aylik", gun: 28, baslangic: "2026-11-01" }));
    expect(kayitDurumu(v.kayitlar[0]!, v, "2026-11-20").sonraki?.tarih).toBe("2026-11-28");
    v = cevapYaz(v, "a", "2026-11-28", { durum: "odendi", odemeTarihi: "2026-11-20", tutar: 120 });
    const d = kayitDurumu(v.kayitlar[0]!, v, "2026-11-20");
    expect(d.sonraki?.tarih).toBe("2026-12-28");
    expect(d.sonOdenen?.tutar).toBe(120);
  });

  it("a paid one-off payment is settled and leaves the active list", () => {
    let v = veri(kayit({ id: "a", periyot: "tek", tarih: "2026-12-10" }));
    expect(kayitAktif(v.kayitlar[0]!, v, "2026-11-20")).toBe(true);
    v = cevapYaz(v, "a", "2026-12-10", { durum: "odendi" });
    expect(kayitAktif(v.kayitlar[0]!, v, "2026-11-20")).toBe(false);
  });

  it("a cancelled subscription stays active only while it has unanswered payments", () => {
    let v = veri(kayit({ id: "a", periyot: "aylik", gun: 5, baslangic: "2026-10-01" }));
    v = kayitSonlandir(v, "a", "2026-11-10");
    expect(kayitAktif(v.kayitlar[0]!, v, "2026-11-20")).toBe(true); // Oct 5 and Nov 5 unanswered
    v = cevapYaz(v, "a", "2026-10-05", { durum: "odendi" });
    v = cevapYaz(v, "a", "2026-11-05", { durum: "odendi" });
    expect(kayitAktif(v.kayitlar[0]!, v, "2026-11-20")).toBe(false);
  });

  it("deleting a record removes its history", () => {
    let v = veri(kayit({ id: "a", periyot: "aylik", gun: 5 }));
    v = cevapYaz(v, "a", "2026-02-05", { durum: "odendi" });
    v = kayitSil(v, "a");
    expect(v.kayitlar).toEqual([]);
    expect(v.hareketler).toEqual([]);
  });
});

describe("deneme süresi", () => {
  const deneme = () =>
    veri(kayit({ id: "d", periyot: "deneme", tarih: "2026-11-30", denemeSonrasi: "aylik", tutar: 300, baslangic: "2026-11-01" }));

  it("continuing turns it into a monthly subscription whose first charge is paid", () => {
    const v = denemeSonucu(deneme(), "d", true);
    const k = v.kayitlar[0]!;
    expect(k.periyot).toBe("aylik");
    expect(k.gun).toBe(30);
    expect(k.tarih).toBeUndefined();
    const durum = kayitDurumu(k, v, "2026-12-01");
    expect(durum.sonOdenen?.vade).toBe("2026-11-30");
    expect(durum.sonraki?.tarih).toBe("2026-12-30");
    expect(onayBekleyenler(v, "2026-12-01")).toEqual([]);
  });

  it("continuing as yearly keeps the month", () => {
    const v0 = deneme();
    v0.kayitlar[0]!.denemeSonrasi = "yillik";
    const v = denemeSonucu(v0, "d", true);
    expect(kayitDurumu(v.kayitlar[0]!, v, "2026-12-01").sonraki?.tarih).toBe("2027-11-30");
  });

  it("cancelling ends it", () => {
    const v = denemeSonucu(deneme(), "d", false);
    expect(kayitAktif(v.kayitlar[0]!, v, "2026-12-01")).toBe(false);
    expect(onayBekleyenler(v, "2026-12-01")).toEqual([]);
  });
});

describe("donguIlerlemesi", () => {
  it("measures the monthly cycle", () => {
    const v = veri(kayit({ id: "a", periyot: "aylik", gun: 30, baslangic: "2026-11-01" }));
    const d = kayitDurumu(v.kayitlar[0]!, v, "2026-11-20").sonraki!;
    const ilerleme = donguIlerlemesi(d, "2026-11-20");
    expect(ilerleme.kalanGun).toBe(10);
    // cycle 30 Oct → 30 Nov is 31 days, 21 have passed
    expect(ilerleme.oran).toBeCloseTo(21 / 31, 5);
  });
});

describe("kampanya (introductory price)", () => {
  it("the first N monthly payments cost the campaign amount, the rest the normal one", () => {
    const k = kayit({ id: "fiber", periyot: "aylik", gun: 15, tutar: 850, kampanya: { tutar: 175, ilk: "2026-01-15", adet: 3 } });
    expect(kampanyaSonVadesi(k)).toBe("2026-03-15");
    const tutarlar = donemler(veri(k), "2026-01-01", "2026-05-31", "2026-01-01").map((d) => [d.vade, d.tutar]);
    expect(tutarlar).toEqual([
      ["2026-01-15", 175],
      ["2026-02-15", 175],
      ["2026-03-15", 175],
      ["2026-04-15", 850],
      ["2026-05-15", 850],
    ]);
  });

  it("counts from the first campaign day even when it is not a due day, and before tracking started", () => {
    const k = kayit({ id: "a", periyot: "aylik", gun: 31, tutar: 100, baslangic: "2026-03-01", kampanya: { tutar: 10, ilk: "2026-01-20", adet: 2 } });
    // Due days from 20 Jan: 31 Jan, 28 Feb → campaign ends on 28 Feb (before tracking started).
    expect(kampanyaSonVadesi(k)).toBe("2026-02-28");
    expect(donemTutari(k, "2026-03-31")).toBe(100);
  });

  it("a 2-year introductory price covers payments, not calendar years", () => {
    const k = kayit({
      id: "a",
      periyot: "yillik",
      ay: 10,
      gun: 20,
      yilAraligi: 2,
      ilkOdeme: "2026-10-20",
      baslangic: "2026-10-20",
      tutar: 20,
      kampanya: { tutar: 10.46, ilk: "2026-10-20", adet: 1 },
    });
    expect(donemTutari(k, "2026-10-20")).toBe(10.46);
    expect(donemTutari(k, "2028-10-20")).toBe(20);
  });

  it("works yearly and is ignored for one-off payments", () => {
    const y = kayit({ id: "y", periyot: "yillik", ay: 6, gun: 1, tutar: 1200, kampanya: { tutar: 600, ilk: "2026-06-01", adet: 1 } });
    expect(donemTutari(y, "2026-06-01")).toBe(600);
    expect(donemTutari(y, "2027-06-01")).toBe(1200);
    const tek = kayit({ id: "t", periyot: "tek", tarih: "2026-02-01", tutar: 50, kampanya: { tutar: 1, ilk: "2026-01-01", adet: 5 } });
    expect(kampanyaSonVadesi(tek)).toBeNull();
    expect(donemTutari(tek, "2026-02-01")).toBe(50);
  });

  it("a paid answer keeps the amount actually paid", () => {
    const k = kayit({ id: "a", periyot: "aylik", gun: 5, tutar: 850, kampanya: { tutar: 175, ilk: "2026-01-05", adet: 3 } });
    const v = cevapYaz(veri(k), "a", "2026-01-05", { durum: "odendi", odemeTarihi: "2026-01-05", tutar: 180 });
    expect(donemler(v, "2026-01-01", "2026-01-31", "2026-02-01")[0]?.tutar).toBe(180);
    expect(kayitDurumu(k, v, "2026-03-20").sonraki?.tutar).toBe(850);
  });
});

describe("aylık ilk ödeme tarihi", () => {
  it("a future first payment: nothing before it, monthly with no end, countdown from the day it was added", () => {
    const k = kayit({ id: "vps", periyot: "aylik", gun: 10, ilkOdeme: "2026-12-10", baslangic: "2026-12-10", olusturma: "2026-11-27" });
    const gunler = donemler(veri(k), "2026-11-01", "2027-12-31", "2026-11-27").map((d) => d.vade);
    expect(gunler[0]).toBe("2026-12-10");
    expect(gunler).toHaveLength(13);
    const ilk = kayitDurumu(k, veri(k), "2026-11-27").sonraki!;
    // 27 Nov → 10 Dec: 13 days left of a 13-day cycle.
    expect(donguIlerlemesi(ilk, "2026-11-27")).toEqual({ oran: 0, kalanGun: 13 });
    const ikinci = kayitDurumu(k, veri(k), "2026-12-11").sonraki!;
    expect(ikinci.vade).toBe("2027-01-10");
    expect(donguIlerlemesi(ikinci, "2026-12-11").kalanGun).toBe(30);
  });
});
