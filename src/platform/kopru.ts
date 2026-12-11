/**
 * The page's only door to the computer: the Tauri shell's commands (`src-tauri/src/lib.rs`).
 * In a plain browser (`pnpm dev` without Tauri) the same calls fall back to localStorage and
 * no-ops, so the interface can be developed and looked at without Rust.
 */

import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";

export const TAURI = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

const TARAYICI_ANAHTARI = "rvlx-vade-veri";

export type BaslatmaModu = "normal" | "kontrol";

export async function baslatmaModu(): Promise<BaslatmaModu> {
  if (!TAURI) return new URLSearchParams(location.search).has("kontrol") ? "kontrol" : "normal";
  return invoke<BaslatmaModu>("baslatma_modu");
}

/** The saved data as text, or null on the first run. */
export async function veriOkuHam(): Promise<string | null> {
  if (!TAURI) {
    try {
      return localStorage.getItem(TARAYICI_ANAHTARI);
    } catch {
      return null;
    }
  }
  return invoke<string | null>("veri_oku");
}

/** Saves the data (atomically on disk; one backup per day is kept by the shell). */
export async function veriYazHam(icerik: string, gun: string): Promise<void> {
  if (!TAURI) {
    try {
      localStorage.setItem(TARAYICI_ANAHTARI, icerik);
    } catch {
      /* private window: data lives only in memory */
    }
    return;
  }
  await invoke("veri_yaz", { icerik, gun });
}

/** Writes an export into the user's Downloads folder and shows it; returns the full path. */
export async function disariKaydet(dosyaAdi: string, icerik: string, tur: string): Promise<string> {
  if (!TAURI) {
    let parca: BlobPart = icerik;
    if (icerik.startsWith("base64:")) {
      const ham = atob(icerik.slice(7));
      const bayt = new Uint8Array(ham.length);
      for (let i = 0; i < ham.length; i += 1) bayt[i] = ham.charCodeAt(i);
      parca = bayt;
    }
    const blob = new Blob([parca], { type: tur });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = dosyaAdi;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    return dosyaAdi;
  }
  return invoke<string>("disari_kaydet", { dosyaAdi, icerik });
}

export async function yedekKlasorunuAc(): Promise<void> {
  if (TAURI) await invoke("yedek_klasorunu_ac");
}

export async function baglantiAc(url: string): Promise<void> {
  if (!TAURI) {
    window.open(url, "_blank", "noopener");
    return;
  }
  await invoke("baglanti_ac", { url });
}

export type OtomatikBaslatma = "acik" | "kapali" | "gelistirme";

/** Whether the app checks payments at Windows sign-in ("gelistirme": a dev build never registers). */
export async function otomatikBaslatmaDurumu(): Promise<OtomatikBaslatma> {
  if (!TAURI) return "gelistirme";
  return invoke<OtomatikBaslatma>("otomatik_baslatma_durumu");
}

export async function otomatikBaslatmaAyarla(acik: boolean): Promise<OtomatikBaslatma> {
  if (!TAURI) return "gelistirme";
  return invoke<OtomatikBaslatma>("otomatik_baslatma_ayarla", { acik });
}

export interface TelegramDurum {
  bagli: boolean;
  kullanici: string | null;
}

export type TelegramBagla = "bagli" | "sohbet_yok" | "jeton" | "baglanti";

export async function telegramDurum(): Promise<TelegramDurum> {
  if (!TAURI) return { bagli: false, kullanici: null };
  return invoke<TelegramDurum>("telegram_durum");
}

export async function telegramBagla(jeton: string): Promise<{ durum: TelegramBagla; kullanici: string | null }> {
  if (!TAURI) return { durum: "baglanti", kullanici: null };
  return invoke("telegram_bagla", { jeton });
}

export async function telegramKopar(): Promise<void> {
  if (TAURI) await invoke("telegram_kopar");
}

export type TelegramGonder = "ok" | "yok" | "engel" | "sohbet" | "baglanti";

export async function telegramGonder(metin: string): Promise<TelegramGonder> {
  if (!TAURI) return "yok";
  return invoke<TelegramGonder>("telegram_gonder", { metin });
}

export async function bildirimGoster(baslik: string, metin: string): Promise<boolean> {
  if (!TAURI) {
    console.info(`[bildirim] ${baslik}: ${metin}`);
    return false;
  }
  return invoke<boolean>("bildirim_goster", { baslik, metin });
}

/** The tray menu's labels (the page's language; `docs/ui-standard.md` §4). */
export interface TepsiEtiketleri {
  ac: string;
  hesap: string;
  denetle: string;
  cik: string;
}

/** Background mode: a tray icon, and closing the window only hides it. */
export async function arkaPlanAyarla(acik: boolean, etiketler: TepsiEtiketleri): Promise<void> {
  if (TAURI) await invoke("arka_plan_ayarla", { acik, ...etiketler });
}

/** What the tray menu asked for after it showed the window. */
export type TepsiIstegi = "hesap" | "denetle";

export async function tepsiDinle(geri: (istek: TepsiIstegi) => void): Promise<() => void> {
  if (!TAURI) return () => undefined;
  return listen<string>("vade://tepsi", (o) => {
    if (o.payload === "hesap" || o.payload === "denetle") geri(o.payload);
  });
}

/** Paints the Windows title bar in the app's top-bar colour (Windows 11; dark or light glyphs). */
export async function baslikCubugu(renk: [number, number, number], koyu: boolean): Promise<void> {
  if (TAURI) await invoke("baslik_cubugu", { kirmizi: renk[0], yesil: renk[1], mavi: renk[2], koyu });
}

export async function pencereyiGoster(): Promise<void> {
  if (TAURI) await invoke("pencereyi_goster");
}

export async function uygulamadanCik(): Promise<void> {
  if (TAURI) await invoke("cik");
}

/* ----------------------------------------------------------------------------- account */

export interface Hesap {
  uid: string;
  eposta: string | null;
  adSoyad: string | null;
  avatar: number | null;
}

/** Fixed error codes from `src-tauri/src/hesap.rs`. */
export type HesapHatasi =
  | "GIRIS_BASARISIZ"
  | "HESAP_DEVRE_DISI"
  | "HIZ_SINIRI_ASILDI"
  | "BAGLANTI"
  | "OTURUM_BITTI"
  | "CIHAZ_REDDEDILDI"
  | "KOD_GECERSIZ"
  | "WEB_GIRIS_KAPALI"
  | "BEKLENMEDIK";

const HESAP_KODLARI: readonly HesapHatasi[] = [
  "GIRIS_BASARISIZ",
  "HESAP_DEVRE_DISI",
  "HIZ_SINIRI_ASILDI",
  "BAGLANTI",
  "OTURUM_BITTI",
  "CIHAZ_REDDEDILDI",
  "KOD_GECERSIZ",
  "WEB_GIRIS_KAPALI",
];

export function hesapHatasi(e: unknown): HesapHatasi {
  return HESAP_KODLARI.includes(e as HesapHatasi) ? (e as HesapHatasi) : "BEKLENMEDIK";
}

const TARAYICI_HESAP = "rvlx-vade-hesap";

/** The browser preview (`pnpm dev`) signs in with any address so the screens can be looked at. */
function tarayiciHesap(): Hesap | null {
  try {
    const h = localStorage.getItem(TARAYICI_HESAP);
    return h ? (JSON.parse(h) as Hesap) : null;
  } catch {
    return null;
  }
}

function tarayiciHesapYaz(h: Hesap | null) {
  try {
    if (h) localStorage.setItem(TARAYICI_HESAP, JSON.stringify(h));
    else localStorage.removeItem(TARAYICI_HESAP);
  } catch {
    /* ignore */
  }
}

export async function hesapDurumu(): Promise<Hesap | null> {
  if (!TAURI) return tarayiciHesap();
  return invoke<Hesap | null>("hesap_durumu");
}

export async function hesapGiris(eposta: string, sifre: string): Promise<Hesap> {
  if (!TAURI) {
    if (!eposta.includes("@") || sifre.length < 8) throw "GIRIS_BASARISIZ";
    const h: Hesap = { uid: "onizleme", eposta, adSoyad: null, avatar: 7 };
    tarayiciHesapYaz(h);
    return h;
  }
  return invoke<Hesap>("hesap_giris", { eposta, sifre });
}

/** Keeps the session alive; null = signed out (session ended elsewhere). */
export async function hesapYenile(): Promise<Hesap | null> {
  if (!TAURI) return tarayiciHesap();
  return invoke<Hesap | null>("hesap_yenile");
}

export async function hesapCikis(): Promise<void> {
  if (!TAURI) {
    tarayiciHesapYaz(null);
    return;
  }
  await invoke("hesap_cikis");
}

export interface WebIstegi {
  kullaniciKodu: string;
  aralikSaniye: number;
  sureSaniye: number;
}

export async function hesapWebBaslat(): Promise<WebIstegi> {
  if (!TAURI) throw "BAGLANTI";
  return invoke<WebIstegi>("hesap_web_baslat");
}

export async function hesapWebBekle(): Promise<Hesap | null> {
  if (!TAURI) return null;
  return invoke<Hesap | null>("hesap_web_bekle");
}

export async function hesapWebIptal(): Promise<void> {
  if (TAURI) await invoke("hesap_web_iptal");
}

/* ------------------------------------------------------------------------------ update */

/** Downloads, verifies and starts the installer; the app quits on success. */
export async function guncellemeyiKur(kurulum: string, ozetler: string): Promise<void> {
  if (!TAURI) {
    window.open(kurulum, "_blank", "noopener");
    return;
  }
  await invoke("guncellemeyi_kur", { kurulum, ozetler });
}

export async function indirmeyiDinle(geri: (inen: number, toplam: number) => void): Promise<() => void> {
  if (!TAURI) return () => undefined;
  return listen<{ inen: number; toplam: number }>("vade://indirme", (o) => geri(o.payload.inen, o.payload.toplam));
}

/** Called when the user opens the app while it runs hidden (sign-in check or tray). */
export async function gosterilinceDinle(geri: () => void): Promise<() => void> {
  if (!TAURI) return () => undefined;
  return listen("vade://goster", () => geri());
}
