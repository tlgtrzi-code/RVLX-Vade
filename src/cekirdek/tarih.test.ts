import { describe, expect, it } from "vitest";
import {
  ayEkle,
  ayVeGun,
  aydaGun,
  aydakiGunSayisi,
  bugun,
  gecerliGun,
  gunEkle,
  gunFarki,
  haftaGunu,
} from "./tarih";

describe("tarih", () => {
  it("knows month lengths and leap years", () => {
    expect(aydakiGunSayisi(2027, 2)).toBe(28);
    expect(aydakiGunSayisi(2028, 2)).toBe(29);
    expect(aydakiGunSayisi(2100, 2)).toBe(28);
    expect(aydakiGunSayisi(2000, 2)).toBe(29);
    expect(aydakiGunSayisi(2026, 4)).toBe(30);
    expect(aydakiGunSayisi(2026, 12)).toBe(31);
  });

  it("moves a day past the month's end to the last day", () => {
    expect(aydaGun(2027, 2, 31)).toBe("2027-02-28");
    expect(aydaGun(2028, 2, 30)).toBe("2028-02-29");
    expect(aydaGun(2026, 4, 31)).toBe("2026-04-30");
    expect(aydaGun(2026, 5, 31)).toBe("2026-05-31");
  });

  it("adds days across months and years", () => {
    expect(gunEkle("2026-12-31", 1)).toBe("2027-01-01");
    expect(gunEkle("2028-02-28", 1)).toBe("2028-02-29");
    expect(gunEkle("2026-03-01", -1)).toBe("2026-02-28");
    expect(gunFarki("2026-11-20", "2026-12-05")).toBe(15);
    expect(gunFarki("2026-12-05", "2026-11-20")).toBe(-15);
  });

  it("adds months keeping the day where possible", () => {
    expect(ayEkle("2026-01-31", 1)).toBe("2026-02-28");
    expect(ayEkle("2026-01-31", 2)).toBe("2026-03-31");
    expect(ayEkle("2026-11-15", 2)).toBe("2027-01-15");
    expect(ayEkle("2026-01-15", -1)).toBe("2025-12-15");
    expect(ayEkle("2028-02-29", 12)).toBe("2029-02-28");
  });

  it("reads today from the local calendar, not UTC", () => {
    // 00:30 local time on 1 Jan is still 31 Dec in UTC for a UTC+3 machine.
    expect(bugun(new Date(2027, 0, 1, 0, 30))).toBe("2027-01-01");
  });

  it("validates day strings", () => {
    expect(gecerliGun("2026-02-29")).toBe(false);
    expect(gecerliGun("2028-02-29")).toBe(true);
    expect(gecerliGun("2026-13-01")).toBe(false);
    expect(gecerliGun("26-01-01")).toBe(false);
    expect(gecerliGun(20260101)).toBe(false);
  });

  it("gives Monday-first weekdays", () => {
    expect(haftaGunu("2026-11-23")).toBe(0); // Monday
    expect(haftaGunu("2026-11-29")).toBe(6); // Sunday
  });

  it("splits a span into months and days", () => {
    expect(ayVeGun("2026-11-26", "2027-03-20")).toEqual({ ay: 3, gun: 22 });
    expect(ayVeGun("2026-11-26", "2026-11-26")).toEqual({ ay: 0, gun: 0 });
  });
});
