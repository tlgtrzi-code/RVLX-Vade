/** CSV (Excel) and iCalendar (.ics) exports. Labels come from the caller, so both languages work. */

import { donemler } from "./donemler";
import { ayEkle, gunEkle, type Gun } from "./tarih";
import type { Veri } from "./tipler";

/** Excel in Turkish locale expects ";" between fields and reads UTF-8 only with a BOM. */
export function csvOlustur(basliklar: readonly string[], satirlar: readonly (readonly (string | number | undefined)[])[]): string {
  const alan = (d: string | number | undefined): string => {
    const t = d === undefined ? "" : String(d);
    return /[";\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  const govde = [basliklar, ...satirlar].map((s) => s.map(alan).join(";")).join("\r\n");
  return `\uFEFF${govde}\r\n`;
}

/** iCalendar text escaping (RFC 5545 §3.3.11). */
function icsMetin(t: string): string {
  return t.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Lines longer than 75 octets are folded (RFC 5545 §3.1), on a character boundary. */
function katla(satir: string): string {
  const kodlayici = new TextEncoder();
  if (kodlayici.encode(satir).length <= 75) return satir;
  const parcalar: string[] = [];
  let simdiki = "";
  let uzunluk = 0;
  for (const harf of satir) {
    const boy = kodlayici.encode(harf).length;
    const sinir = parcalar.length === 0 ? 75 : 74; // continuation lines start with a space
    if (uzunluk + boy > sinir) {
      parcalar.push(simdiki);
      simdiki = "";
      uzunluk = 0;
    }
    simdiki += harf;
    uzunluk += boy;
  }
  parcalar.push(simdiki);
  return parcalar.join("\r\n ");
}

function icsGun(g: Gun): string {
  return g.replace(/-/g, "");
}

export interface IcsEtiketleri {
  takvimAdi: string;
  /** Event title for a payment: receives the record name and the formatted amount. */
  odemeBasligi: (ad: string, tutar: string) => string;
  taahhutBasligi: (ad: string) => string;
  tutarBicimle: (tutar: number, birim: Veri["kayitlar"][number]["paraBirimi"]) => string;
}

/**
 * Every unpaid payment of the next 12 months (and commitment ends) as all-day events with an
 * alarm `hatirlatmaGunu` days before and one on the morning of the day. UIDs are stable, so
 * importing a newer file updates the events instead of duplicating them (where the calendar
 * supports it).
 */
export function icsOlustur(veri: Veri, bugun: Gun, etiket: IcsEtiketleri, damga = new Date()): string {
  const zaman = damga.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const satirlar: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//ARVELX//RVLX Vade//TR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${icsMetin(etiket.takvimAdi)}`,
  ];
  const once = Math.max(0, veri.ayarlar.hatirlatmaGunu);
  const alarm = (aciklama: string): string[] => {
    const a = ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${icsMetin(aciklama)}`, "TRIGGER:PT9H", "END:VALARM"];
    if (once > 0) {
      // 09:00, `once` days before: the trigger counts back from midnight of the day.
      a.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${icsMetin(aciklama)}`, `TRIGGER:-P${once - 1}DT15H`, "END:VALARM");
    }
    return a;
  };
  const etkinlik = (uid: string, gun: Gun, baslik: string, aciklama?: string) => {
    satirlar.push(
      "BEGIN:VEVENT",
      `UID:${uid}@vade.rvlx`,
      `DTSTAMP:${zaman}`,
      `DTSTART;VALUE=DATE:${icsGun(gun)}`,
      `DTEND;VALUE=DATE:${icsGun(gunEkle(gun, 1))}`,
      `SUMMARY:${icsMetin(baslik)}`,
      "TRANSP:TRANSPARENT",
    );
    if (aciklama) satirlar.push(`DESCRIPTION:${icsMetin(aciklama)}`);
    satirlar.push(...alarm(baslik), "END:VEVENT");
  };
  const son = gunEkle(ayEkle(bugun, 12), -1);
  for (const d of donemler(veri, bugun, son, bugun)) {
    if (d.durum !== "bekliyor" && d.durum !== "ertelendi") continue;
    const tutar = etiket.tutarBicimle(d.tutar, d.paraBirimi);
    const aciklama = [d.kayit.odemeYontemi, d.kayit.aboneNo, d.kayit.not].filter(Boolean).join("\n");
    etkinlik(`${d.kayit.id}-${d.vade}`, d.tarih, etiket.odemeBasligi(d.kayit.ad, tutar), aciklama || undefined);
  }
  for (const k of veri.kayitlar) {
    if (!k.taahhut || k.taahhut.bitis < bugun || (k.bitis && k.bitis < bugun)) continue;
    etkinlik(`${k.id}-taahhut-${k.taahhut.bitis}`, k.taahhut.bitis, etiket.taahhutBasligi(k.ad));
  }
  satirlar.push("END:VCALENDAR");
  return satirlar.map(katla).join("\r\n") + "\r\n";
}
