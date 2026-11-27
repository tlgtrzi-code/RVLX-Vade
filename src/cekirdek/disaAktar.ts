/**
 * CSV, native styled Excel (.xlsx, Office Open XML), and iCalendar (.ics) exports.
 * Labels come from the caller, so both Turkish and English work without network or external libraries.
 */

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

/* ------------------------------------------------------------------ Styled .xlsx (OOXML) */

export type XlsxStil =
  | "baslik"
  | "altBaslik"
  | "kpiEtiket"
  | "kpiDeger"
  | "kpiPara"
  | "tabloBaslik"
  | "tabloBaslikOrta"
  | "tabloBaslikSag"
  | "veri"
  | "veriKalin"
  | "veriOrta"
  | "veriSag"
  | "veriPara"
  | "veriTamSayi"
  | "zebra"
  | "zebraKalin"
  | "zebraOrta"
  | "zebraSag"
  | "zebraPara"
  | "zebraTamSayi"
  | "durumIyi"
  | "durumUyari"
  | "durumKritik"
  | "durumNotr"
  | "toplamEtiket"
  | "toplamPara"
  | "toplamSayi";

const STIL_INDEKSI: Record<XlsxStil, number> = {
  veri: 1,
  veriKalin: 2,
  veriOrta: 3,
  veriSag: 4,
  veriPara: 5,
  veriTamSayi: 6,
  zebra: 7,
  zebraKalin: 8,
  zebraOrta: 9,
  zebraSag: 10,
  zebraPara: 11,
  zebraTamSayi: 12,
  baslik: 13,
  altBaslik: 14,
  kpiEtiket: 15,
  kpiDeger: 16,
  kpiPara: 17,
  tabloBaslik: 18,
  tabloBaslikOrta: 19,
  tabloBaslikSag: 20,
  durumIyi: 21,
  durumUyari: 22,
  durumKritik: 23,
  durumNotr: 24,
  toplamEtiket: 25,
  toplamPara: 26,
  toplamSayi: 27,
};

export interface XlsxHucre {
  deger: string | number | null | undefined;
  stil?: XlsxStil;
}

export interface XlsxSatir {
  yukseklik?: number;
  hucreler: (XlsxHucre | string | number | null | undefined)[];
}

export interface XlsxBirlestirme {
  basSatir: number; // 1-based
  basSutun: number; // 1-based
  bitSatir: number; // 1-based
  bitSutun: number; // 1-based
}

export interface XlsxSayfa {
  ad: string;
  sutunlar: number[]; // widths in Excel character units
  satirlar: XlsxSatir[];
  birlestirmeler?: XlsxBirlestirme[];
}

function xmlKacis(metin: string): string {
  return metin
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function sutunAdi(birTabanli: number): string {
  let n = birTabanli;
  let ad = "";
  while (n > 0) {
    const kalan = (n - 1) % 26;
    ad = String.fromCharCode(65 + kalan) + ad;
    n = Math.floor((n - 1) / 26);
  }
  return ad;
}

function hucreAdi(satir: number, sutun: number): string {
  return `${sutunAdi(sutun)}${satir}`;
}

function temizSayfaAdi(ad: string, sira: number): string {
  const t = ad.replace(/[:\\/?*[\]]/g, " ").trim().slice(0, 31);
  return t || `Sayfa ${sira}`;
}

function stylesXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="2">
    <numFmt numFmtId="164" formatCode="#,##0.00"/>
    <numFmt numFmtId="165" formatCode="#,##0"/>
  </numFmts>
  <fonts count="12">
    <font><sz val="10"/><color rgb="FF14171C"/><name val="Segoe UI"/></font>
    <font><b/><sz val="15"/><color rgb="FFFFFFFF"/><name val="Segoe UI"/></font>
    <font><sz val="10"/><color rgb="FFD9F3F1"/><name val="Segoe UI"/></font>
    <font><b/><sz val="10.5"/><color rgb="FFFFFFFF"/><name val="Segoe UI"/></font>
    <font><b/><sz val="10"/><color rgb="FF14171C"/><name val="Segoe UI"/></font>
    <font><sz val="9.5"/><color rgb="FF556070"/><name val="Segoe UI"/></font>
    <font><b/><sz val="9.5"/><color rgb="FF0B7A1E"/><name val="Segoe UI"/></font>
    <font><b/><sz val="9.5"/><color rgb="FF8A5A00"/><name val="Segoe UI"/></font>
    <font><b/><sz val="9.5"/><color rgb="FFB42324"/><name val="Segoe UI"/></font>
    <font><b/><sz val="9"/><color rgb="FF1B6F6A"/><name val="Segoe UI"/></font>
    <font><b/><sz val="13.5"/><color rgb="FF0F2928"/><name val="Segoe UI"/></font>
    <font><b/><sz val="10.5"/><color rgb="FF0D2827"/><name val="Segoe UI"/></font>
  </fonts>
  <fills count="12">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF145955"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1D7570"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF183138"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF4F8F9"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFFFFFF"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFE6F4F3"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFE6F7E9"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFEF5E1"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFDE8E8"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFD6F0ED"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="5">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFD8E1E6"/></left>
      <right style="thin"><color rgb="FFD8E1E6"/></right>
      <top style="thin"><color rgb="FFD8E1E6"/></top>
      <bottom style="thin"><color rgb="FFD8E1E6"/></bottom>
      <diagonal/>
    </border>
    <border>
      <left style="thin"><color rgb="FF274750"/></left>
      <right style="thin"><color rgb="FF274750"/></right>
      <top style="thin"><color rgb="FF183138"/></top>
      <bottom style="medium"><color rgb="FF22857F"/></bottom>
      <diagonal/>
    </border>
    <border>
      <left style="thin"><color rgb="FF99CFCB"/></left>
      <right style="thin"><color rgb="FF99CFCB"/></right>
      <top style="thin"><color rgb="FF99CFCB"/></top>
      <bottom style="thin"><color rgb="FF99CFCB"/></bottom>
      <diagonal/>
    </border>
    <border>
      <left style="thin"><color rgb="FF88C5C0"/></left>
      <right style="thin"><color rgb="FF88C5C0"/></right>
      <top style="medium"><color rgb="FF22857F"/></top>
      <bottom style="double"><color rgb="FF145955"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="28">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="0" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="left"/></xf>
    <xf numFmtId="0" fontId="4" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="left"/></xf>
    <xf numFmtId="0" fontId="0" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="right"/></xf>
    <xf numFmtId="164" fontId="4" fillId="6" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="right"/></xf>
    <xf numFmtId="165" fontId="0" fillId="6" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="left"/></xf>
    <xf numFmtId="0" fontId="4" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="left"/></xf>
    <xf numFmtId="0" fontId="0" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="right"/></xf>
    <xf numFmtId="164" fontId="4" fillId="5" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="right"/></xf>
    <xf numFmtId="165" fontId="0" fillId="5" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="center"/></xf>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" horizontal="left"/></xf>
    <xf numFmtId="0" fontId="2" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" horizontal="left"/></xf>
    <xf numFmtId="0" fontId="9" fillId="7" borderId="3" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="center"/></xf>
    <xf numFmtId="165" fontId="10" fillId="7" borderId="3" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="center"/></xf>
    <xf numFmtId="164" fontId="10" fillId="7" borderId="3" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="center"/></xf>
    <xf numFmtId="0" fontId="3" fillId="4" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="left"/></xf>
    <xf numFmtId="0" fontId="3" fillId="4" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="center"/></xf>
    <xf numFmtId="0" fontId="3" fillId="4" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="right"/></xf>
    <xf numFmtId="0" fontId="6" fillId="8" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="center"/></xf>
    <xf numFmtId="0" fontId="7" fillId="9" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="center"/></xf>
    <xf numFmtId="0" fontId="8" fillId="10" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="center"/></xf>
    <xf numFmtId="0" fontId="5" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="center"/></xf>
    <xf numFmtId="0" fontId="11" fillId="11" borderId="4" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="left"/></xf>
    <xf numFmtId="164" fontId="11" fillId="11" borderId="4" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="right"/></xf>
    <xf numFmtId="165" fontId="11" fillId="11" borderId="4" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="center"/></xf>
  </cellXfs>
  <cellStyles count="1">
    <cellStyle name="Normal" xfId="0" builtinId="0"/>
  </cellStyles>
</styleSheet>`;
}

function sayfaXml(sayfa: XlsxSayfa): string {
  const cols = sayfa.sutunlar
    .map((gen, i) => `<col min="${i + 1}" max="${i + 1}" width="${gen}" customWidth="1"/>`)
    .join("");

  const satirlarXml = sayfa.satirlar
    .map((satir, rIdx) => {
      const rNo = rIdx + 1;
      const yuk = satir.yukseklik ? ` ht="${satir.yukseklik}" customHeight="1"` : "";
      const hucrelerXml = satir.hucreler
        .map((ham, cIdx) => {
          if (ham === null || ham === undefined) return "";
          const h: XlsxHucre =
            typeof ham === "object" && "deger" in ham ? ham : { deger: ham };
          const ref = hucreAdi(rNo, cIdx + 1);
          const stilAttr = h.stil ? ` s="${STIL_INDEKSI[h.stil]}"` : "";
          if (h.deger === null || h.deger === undefined || h.deger === "") {
            return h.stil ? `<c r="${ref}"${stilAttr}/>` : "";
          }
          if (typeof h.deger === "number" && Number.isFinite(h.deger)) {
            return `<c r="${ref}"${stilAttr}><v>${h.deger}</v></c>`;
          }
          const metin = xmlKacis(String(h.deger));
          return `<c r="${ref}"${stilAttr} t="inlineStr"><is><t xml:space="preserve">${metin}</t></is></c>`;
        })
        .join("");
      return `<row r="${rNo}"${yuk}>${hucrelerXml}</row>`;
    })
    .join("");

  const birlestirmeXml =
    sayfa.birlestirmeler && sayfa.birlestirmeler.length > 0
      ? `<mergeCells count="${sayfa.birlestirmeler.length}">${sayfa.birlestirmeler
          .map(
            (b) =>
              `<mergeCell ref="${hucreAdi(b.basSatir, b.basSutun)}:${hucreAdi(b.bitSatir, b.bitSutun)}"/>`,
          )
          .join("")}</mergeCells>`
      : "";

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetViews><sheetView workbookViewId="0" showGridLines="1"/></sheetViews>
  <sheetFormatPr defaultRowHeight="21"/>
  <cols>${cols}</cols>
  <sheetData>${satirlarXml}</sheetData>
  ${birlestirmeXml}
</worksheet>`;
}

/** Standard CRC-32 for the ZIP archive headers. */
const CRC_TABLO = (() => {
  const tablo = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    tablo[i] = c >>> 0;
  }
  return tablo;
})();

function crc32(veri: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < veri.length; i += 1) {
    c = CRC_TABLO[(c ^ veri[i]!) & 0xff]! ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function zipPaketi(dosyalar: { ad: string; icerik: string }[]): Uint8Array {
  const kodlayici = new TextEncoder();
  const girdiler = dosyalar.map((d) => {
    const adBayt = kodlayici.encode(d.ad);
    const veriBayt = kodlayici.encode(d.icerik);
    return { adBayt, veriBayt, crc: crc32(veriBayt), ofset: 0 };
  });

  let yerelBoyut = 0;
  let merkezBoyut = 0;
  for (const g of girdiler) {
    g.ofset = yerelBoyut;
    yerelBoyut += 30 + g.adBayt.length + g.veriBayt.length;
    merkezBoyut += 46 + g.adBayt.length;
  }

  const toplam = yerelBoyut + merkezBoyut + 22;
  const cikti = new Uint8Array(toplam);
  const gorunum = new DataView(cikti.buffer);
  let p = 0;

  for (const g of girdiler) {
    gorunum.setUint32(p, 0x04034b50, true); // Local file header signature
    gorunum.setUint16(p + 4, 20, true); // Version needed (2.0)
    gorunum.setUint16(p + 6, 0x0800, true); // UTF-8 flag
    gorunum.setUint16(p + 8, 0, true); // Compression method: 0 (STORE)
    gorunum.setUint16(p + 10, 0, true); // Time
    gorunum.setUint16(p + 12, 0x577b, true); // Date
    gorunum.setUint32(p + 14, g.crc, true);
    gorunum.setUint32(p + 18, g.veriBayt.length, true);
    gorunum.setUint32(p + 22, g.veriBayt.length, true);
    gorunum.setUint16(p + 26, g.adBayt.length, true);
    gorunum.setUint16(p + 28, 0, true);
    p += 30;
    cikti.set(g.adBayt, p);
    p += g.adBayt.length;
    cikti.set(g.veriBayt, p);
    p += g.veriBayt.length;
  }

  const merkezBaslangic = p;
  for (const g of girdiler) {
    gorunum.setUint32(p, 0x02014b50, true); // Central directory signature
    gorunum.setUint16(p + 4, 20, true);
    gorunum.setUint16(p + 6, 20, true);
    gorunum.setUint16(p + 8, 0x0800, true);
    gorunum.setUint16(p + 10, 0, true);
    gorunum.setUint16(p + 12, 0, true);
    gorunum.setUint16(p + 14, 0x577b, true);
    gorunum.setUint32(p + 16, g.crc, true);
    gorunum.setUint32(p + 20, g.veriBayt.length, true);
    gorunum.setUint32(p + 24, g.veriBayt.length, true);
    gorunum.setUint16(p + 28, g.adBayt.length, true);
    gorunum.setUint16(p + 30, 0, true);
    gorunum.setUint16(p + 32, 0, true);
    gorunum.setUint16(p + 34, 0, true);
    gorunum.setUint16(p + 36, 0, true);
    gorunum.setUint32(p + 38, 0, true);
    gorunum.setUint32(p + 42, g.ofset, true);
    p += 46;
    cikti.set(g.adBayt, p);
    p += g.adBayt.length;
  }

  gorunum.setUint32(p, 0x06054b50, true); // End of central directory
  gorunum.setUint16(p + 4, 0, true);
  gorunum.setUint16(p + 6, 0, true);
  gorunum.setUint16(p + 8, girdiler.length, true);
  gorunum.setUint16(p + 10, girdiler.length, true);
  gorunum.setUint32(p + 12, merkezBoyut, true);
  gorunum.setUint32(p + 16, merkezBaslangic, true);
  gorunum.setUint16(p + 20, 0, true);

  return cikti;
}

const B64_ALFABE = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function taban64Kodla(baytlar: Uint8Array): string {
  let sonuc = "";
  const uz = baytlar.length;
  for (let i = 0; i < uz; i += 3) {
    const b0 = baytlar[i]!;
    const b1 = i + 1 < uz ? baytlar[i + 1]! : 0;
    const b2 = i + 2 < uz ? baytlar[i + 2]! : 0;
    const uclu = (b0 << 16) | (b1 << 8) | b2;
    sonuc += B64_ALFABE[(uclu >> 18) & 63];
    sonuc += B64_ALFABE[(uclu >> 12) & 63];
    sonuc += i + 1 < uz ? B64_ALFABE[(uclu >> 6) & 63] : "=";
    sonuc += i + 2 < uz ? B64_ALFABE[uclu & 63] : "=";
  }
  return sonuc;
}

/** Builds a native multi-sheet .xlsx workbook and returns it with a "base64:" prefix for `disariKaydet`. */
export function xlsxOlustur(sayfalar: readonly XlsxSayfa[]): string {
  const liste = sayfalar.length > 0 ? sayfalar : [{ ad: "Sayfa 1", sutunlar: [20], satirlar: [] }];

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  ${liste
    .map(
      (_, i) =>
        `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
    )
    .join("\n  ")}
</Types>`;

  const kokRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    ${liste
      .map(
        (s, i) =>
          `<sheet name="${xmlKacis(temizSayfaAdi(s.ad, i + 1))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`,
      )
      .join("\n    ")}
  </sheets>
</workbook>`;

  const workbookRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${liste
    .map(
      (_, i) =>
        `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`,
    )
    .join("\n  ")}
  <Relationship Id="rId${liste.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const dosyalar: { ad: string; icerik: string }[] = [
    { ad: "[Content_Types].xml", icerik: contentTypes },
    { ad: "_rels/.rels", icerik: kokRels },
    { ad: "xl/workbook.xml", icerik: workbookXml },
    { ad: "xl/_rels/workbook.xml.rels", icerik: workbookRels },
    { ad: "xl/styles.xml", icerik: stylesXml() },
    ...liste.map((s, i) => ({ ad: `xl/worksheets/sheet${i + 1}.xml`, icerik: sayfaXml(s) })),
  ];

  return `base64:${taban64Kodla(zipPaketi(dosyalar))}`;
}

/* ------------------------------------------------------------------ iCalendar (.ics) */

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
