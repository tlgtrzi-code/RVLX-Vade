/**
 * "Güncel kur çek": today's USD and EUR rates in Turkish lira, the same free source RVLX Kasa
 * uses (open.er-api.com, updated daily, no key; it allows browser requests). Nothing about
 * the user is sent — only the request itself.
 */

const ADRES = "https://open.er-api.com/v6/latest/TRY";

export interface Kurlar {
  USD: number;
  EUR: number;
}

/** 1 TRY = r units → 1 unit = 1/r TRY, rounded to 4 places. */
export function kurlariOku(veri: unknown): Kurlar {
  const oranlar = (veri as { rates?: Record<string, unknown> } | null)?.rates;
  const tl = (birim: "USD" | "EUR") => {
    const r = Number(oranlar?.[birim]);
    if (!Number.isFinite(r) || r <= 0) throw new Error(`no ${birim} rate`);
    return Math.round((1 / r) * 10_000) / 10_000;
  };
  return { USD: tl("USD"), EUR: tl("EUR") };
}

export async function guncelKurlar(): Promise<Kurlar> {
  const cevap = await fetch(ADRES, { signal: AbortSignal.timeout(10_000) });
  if (!cevap.ok) throw new Error(`HTTP ${cevap.status}`);
  return kurlariOku(await cevap.json());
}
