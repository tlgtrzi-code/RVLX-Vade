/**
 * Update check: the latest release on the public repository (`SURUM_DEPOSU`). Nothing is sent
 * but the request itself; a failure is silent and never blocks the app (fail-open).
 *
 * The release text decides whether an update is forced (`docs/release.md`, RVLX Vade notes):
 * - `Zorunlu güncelleme: evet` — every older version must update.
 * - `En düşük sürüm: 1.2.0` — versions below 1.2.0 must update. The repository keeps only one
 *   release, so a later optional release carries this line forward instead of losing a forced
 *   update that older users have not installed yet.
 */

import { SURUM_DEPOSU } from "../arvelx";

export interface YeniSurum {
  surum: string;
  /** The release page. */
  adres: string;
  /** Installer and checksum file of the release (null when the release has none). */
  kurulum: string | null;
  ozetler: string | null;
  zorunlu: boolean;
  /** The first lines of the release's "what is new" list, for the forced-update card. */
  notlar: string[];
}

/** "rvlx-vade-v1.2.0" / "v1.2.0" / "1.2.0" → [1, 2, 0]; null when it is not a version. */
export function surumParcala(etiket: string): number[] | null {
  const m = /(\d+)\.(\d+)\.(\d+)\s*$/.exec(etiket.trim());
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

export function dahaYeni(aday: string, simdiki: string): boolean {
  const a = surumParcala(aday);
  const s = surumParcala(simdiki);
  if (!a || !s) return false;
  for (let i = 0; i < 3; i += 1) {
    if (a[i]! !== s[i]!) return a[i]! > s[i]!;
  }
  return false;
}

/** Whether the release text forces `simdiki` to update (see the file comment). */
export function zorunluMu(metin: string, simdiki: string): boolean {
  if (/zorunlu\s+g[üu]ncelleme\s*:\s*evet/i.test(metin)) return true;
  const m = /en\s+d[üu][şs][üu]k\s+s[üu]r[üu]m\s*:\s*v?(\d+\.\d+\.\d+)/i.exec(metin);
  return m ? dahaYeni(m[1]!, simdiki) : false;
}

/** How many "Yenilikler" lines the forced-update card shows. */
export const NOT_SATIRI = 4;

/**
 * The first bullet lines of a release text, as plain text: a bold lead ("**Telegram:** …")
 * gives its title, otherwise the line itself (links and emphasis removed, leading emoji
 * dropped, long lines cut). Stops at the folded "Önceki sürümlerde gelenler" section and skips
 * the forced-update marker lines.
 */
export function notSatirlari(metin: string, adet = NOT_SATIRI): string[] {
  const sonuc: string[] = [];
  for (const ham of metin.split(/\r?\n/)) {
    const satir = ham.trim();
    if (/^#+\s/.test(satir) && /önceki\s+sürümlerde/i.test(satir)) break;
    const madde = /^[-*•]\s+(.*)$/.exec(satir);
    if (!madde) continue;
    let yazi = madde[1]!;
    if (/zorunlu\s+g[üu]ncelleme\s*:|en\s+d[üu][şs][üu]k\s+s[üu]r[üu]m\s*:/i.test(yazi)) continue;
    const baslik = /^[^\p{L}\p{N}*]*\*\*(.+?)\*\*/u.exec(yazi);
    yazi = baslik ? baslik[1]!.replace(/[:：]\s*$/, "") : yazi;
    yazi = yazi
      .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/[*_`]+/g, "")
      .replace(/<[^>]*>/g, "")
      .replace(/^[^\p{L}\p{N}]+/u, "")
      .trim();
    if (!yazi) continue;
    sonuc.push(yazi.length > 90 ? `${yazi.slice(0, 89).trimEnd()}…` : yazi);
    if (sonuc.length >= adet) break;
  }
  return sonuc;
}

interface Varlik {
  name?: unknown;
  browser_download_url?: unknown;
}

const INDIRME_ON_EKI = `https://github.com/${SURUM_DEPOSU}/releases/download/`;

function varlikAdresi(varliklar: Varlik[], uygun: (ad: string) => boolean): string | null {
  const v = varliklar.find((x) => typeof x.name === "string" && uygun(x.name));
  const adres = v?.browser_download_url;
  return typeof adres === "string" && adres.startsWith(INDIRME_ON_EKI) ? adres : null;
}

/** Reads a GitHub "latest release" answer; null when it is not newer than `simdiki`. */
export function surumOku(veri: unknown, simdiki: string): YeniSurum | null {
  if (!veri || typeof veri !== "object") return null;
  const v = veri as { tag_name?: unknown; html_url?: unknown; body?: unknown; assets?: unknown };
  if (typeof v.tag_name !== "string" || !dahaYeni(v.tag_name, simdiki)) return null;
  const surum = surumParcala(v.tag_name)!.join(".");
  const varliklar = Array.isArray(v.assets) ? (v.assets as Varlik[]) : [];
  return {
    surum,
    adres:
      typeof v.html_url === "string" && v.html_url.startsWith("https://github.com/")
        ? v.html_url
        : `https://github.com/${SURUM_DEPOSU}/releases/latest`,
    kurulum: varlikAdresi(varliklar, (ad) => ad === `RVLX-Vade-Setup-${surum}.exe`),
    ozetler: varlikAdresi(varliklar, (ad) => ad === "SHA256SUMS.txt"),
    zorunlu: zorunluMu(typeof v.body === "string" ? v.body : "", simdiki),
    notlar: notSatirlari(typeof v.body === "string" ? v.body : ""),
  };
}

export type SurumSonucu = { durum: "yeni"; surum: YeniSurum } | { durum: "guncel" } | { durum: "hata" };

/** "guncel" also when the repository has no release yet (GitHub answers 404). */
export async function surumSorgula(simdiki: string): Promise<SurumSonucu> {
  try {
    const cevap = await fetch(`https://api.github.com/repos/${SURUM_DEPOSU}/releases/latest`, {
      headers: { Accept: "application/vnd.github+json" },
      signal: AbortSignal.timeout(8000),
    });
    if (cevap.status === 404) return { durum: "guncel" };
    if (!cevap.ok) return { durum: "hata" };
    const surum = surumOku(await cevap.json(), simdiki);
    return surum ? { durum: "yeni", surum } : { durum: "guncel" };
  } catch {
    return { durum: "hata" };
  }
}

export async function yeniSurumDenetle(simdiki: string): Promise<YeniSurum | null> {
  const s = await surumSorgula(simdiki);
  return s.durum === "yeni" ? s.surum : null;
}
