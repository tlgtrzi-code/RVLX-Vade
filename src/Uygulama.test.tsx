/**
 * The shell page's start-up and background behaviour with the Tauri bridge mocked: the daily
 * reminder in tray mode, the Telegram retry, when the ARVELX session is refreshed, and the
 * ARVELX family screens (avatar, account card, sign-in card over the dimmed app, tray menu).
 */

import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bosVeri, type Kayit, type Meta, type Veri } from "./cekirdek/tipler";
import { DepoSaglayici } from "./durum/Depo";
import type { BaslatmaModu, Hesap } from "./platform/kopru";
import { Uygulama } from "./Uygulama";

const kopru = vi.hoisted(() => ({
  hesapYenile: vi.fn(),
  bildirimGoster: vi.fn(),
  telegramGonder: vi.fn(),
  uygulamadanCik: vi.fn(),
  hesapCikis: vi.fn(),
  goster: undefined as (() => void) | undefined,
  tepsi: undefined as ((istek: "hesap" | "denetle") => void) | undefined,
}));

vi.mock("./platform/kopru", async (asil) => ({
  ...(await asil<typeof import("./platform/kopru")>()),
  hesapYenile: kopru.hesapYenile,
  bildirimGoster: kopru.bildirimGoster,
  telegramGonder: kopru.telegramGonder,
  uygulamadanCik: kopru.uygulamadanCik,
  hesapCikis: kopru.hesapCikis,
  arkaPlanAyarla: async () => undefined,
  tepsiDinle: async (geri: (istek: "hesap" | "denetle") => void) => {
    kopru.tepsi = geri;
    return () => undefined;
  },
  veriYazHam: async () => undefined,
  gosterilinceDinle: async (geri: () => void) => {
    kopru.goster = geri;
    return () => undefined;
  },
}));

// No network: the release check finds nothing new.
vi.mock("./platform/guncelleme", async (asil) => ({
  ...(await asil<typeof import("./platform/guncelleme")>()),
  yeniSurumDenetle: async () => null,
  surumSorgula: async () => ({ durum: "guncel" as const }),
}));

const HESAP: Hesap = { uid: "u1", eposta: "ornek@example.com", adSoyad: null, avatar: null };

/** One unanswered payment from last week, so every day has something to remind about. */
function veri(meta: Partial<Meta> = {}): Veri {
  const v = bosVeri();
  const kayit: Kayit = {
    id: "k1",
    ad: "Elektrik",
    renk: "#45b3af",
    periyot: "tek",
    tarih: "2026-12-01",
    tutar: 100,
    paraBirimi: "TRY",
    kategori: "diger",
    baslangic: "2026-11-01",
    olusturma: "2026-11-01",
  };
  return { ...v, kayitlar: [kayit], meta: { ...v.meta, ilkKurulumBitti: true, ...meta } };
}

/** Lets pending promises and zero-delay timers finish. */
async function sakin() {
  for (let i = 0; i < 10; i += 1) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
  }
}

async function baslat(mod: BaslatmaModu, v: Veri, hesap: Hesap | null = HESAP) {
  render(
    <DepoSaglayici baslangic={v} yazmaKilitli={false}>
      <Uygulama baslangicModu={mod} baslangicHesap={hesap} />
    </DepoSaglayici>,
  );
  await sakin();
}

/** Lets time pass in one-minute steps, so the app's own timers (the day changes on one) all run. */
async function bekle(ms: number) {
  for (let kalan = ms; kalan > 0; kalan -= 60_000) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(Math.min(60_000, kalan));
    });
  }
  await sakin();
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 8, 9, 0, 0));
  kopru.hesapYenile.mockReset().mockResolvedValue(HESAP);
  kopru.bildirimGoster.mockReset().mockResolvedValue(true);
  kopru.telegramGonder.mockReset().mockResolvedValue("ok");
  kopru.uygulamadanCik.mockReset().mockResolvedValue(undefined);
  kopru.hesapCikis.mockReset().mockResolvedValue(undefined);
  kopru.goster = undefined;
  kopru.tepsi = undefined;
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("background (tray) mode", () => {
  it("reminds again on the next day while the app keeps running", async () => {
    await baslat("kontrol", veri({ sonBildirimGunu: "2026-12-08" }));
    expect(kopru.bildirimGoster).not.toHaveBeenCalled();

    // The PC slept overnight; the tray app wakes up on the next day.
    vi.setSystemTime(new Date(2026, 11, 9, 9, 0, 0));
    await bekle(30 * 60_000);
    expect(kopru.bildirimGoster).toHaveBeenCalledTimes(1);
    expect(kopru.uygulamadanCik).not.toHaveBeenCalled();
  });

  it("sends the Telegram reminder again when Telegram could not be reached", async () => {
    kopru.telegramGonder.mockResolvedValueOnce("baglanti");
    await baslat("kontrol", veri());
    expect(kopru.bildirimGoster).toHaveBeenCalledTimes(1);
    expect(kopru.telegramGonder).toHaveBeenCalledTimes(1);

    await bekle(30 * 60_000);
    expect(kopru.telegramGonder).toHaveBeenCalledTimes(2);
    expect(kopru.telegramGonder.mock.calls[1]).toEqual(kopru.telegramGonder.mock.calls[0]);
    // The Windows notification is not repeated.
    expect(kopru.bildirimGoster).toHaveBeenCalledTimes(1);

    await bekle(30 * 60_000);
    expect(kopru.telegramGonder).toHaveBeenCalledTimes(2);
  });
});

describe("ARVELX session", () => {
  it("is refreshed once at a normal start", async () => {
    await baslat("normal", veri());
    expect(kopru.hesapYenile).toHaveBeenCalledTimes(1);
  });

  it("is not refreshed by the hidden sign-in check, only once the window is opened", async () => {
    // The hidden check may quit at any moment; a refresh cut off after the License Manager
    // rotated the token would leave the replaced one on disk, and its reuse ends the session.
    await baslat("kontrol", veri({ sonBildirimGunu: "2026-12-08" }));
    expect(kopru.hesapYenile).not.toHaveBeenCalled();

    await act(async () => {
      kopru.goster?.();
    });
    await sakin();
    expect(kopru.hesapYenile).toHaveBeenCalledTimes(1);
  });
});

/** Nothing to ask about at start, so no other dialog opens over the app. */
function sakinVeri(): Veri {
  const v = bosVeri();
  return { ...v, meta: { ...v.meta, ilkKurulumBitti: true } };
}

const AYSE: Hesap = { uid: "u2", eposta: "ayse@example.com", adSoyad: "Ayşe Yılmaz", avatar: 7 };

function hesapDugmesi(): HTMLButtonElement {
  return document.querySelector<HTMLButtonElement>(".ust-bar button.ust-avatar")!;
}

function hesapKarti(): HTMLElement | null {
  return document.querySelector<HTMLElement>(".aile-hesap[role='dialog']");
}

describe("ARVELX family screens", () => {
  it("shows the stored avatar in the top bar; a click opens the account card", async () => {
    kopru.hesapYenile.mockResolvedValue(AYSE);
    await baslat("normal", sakinVeri(), AYSE);
    expect(hesapDugmesi().querySelector("img")?.getAttribute("src")).toBe("/avatarlar/avatar-07.svg");

    fireEvent.click(hesapDugmesi());
    const kart = hesapKarti()!;
    expect(kart).not.toBeNull();
    expect(kart.textContent).toContain("Ayşe Yılmaz");
    expect(kart.textContent).toContain("ayse@example.com");
    expect(kart.textContent).toContain("Ücretsiz");
    expect(kart.textContent).toContain("Hesabım");
    expect(kart.textContent).toContain("Çıkış yap");
    expect(kart.textContent).toContain("Bağış yap");
    // The other products only, each with its icon; five social accounts.
    const urunler = [...kart.querySelectorAll(".aile-urun")].map((u) => u.textContent);
    expect(urunler).toEqual(["Kasa", "Charts", "AI", "Media", "Media Desktop", "Studio", "Panel"]);
    expect(kart.querySelectorAll(".aile-urun img")).toHaveLength(7);
    expect(kart.querySelectorAll(".aile-sosyal-dugme")).toHaveLength(5);
    // The sidebar's own ARVELX card and donation link stay.
    expect(document.querySelector(".kenar .arvelx-kart")).not.toBeNull();
    expect(document.querySelector(".kenar .bagis-dugme")).not.toBeNull();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(hesapKarti()).toBeNull();
  });

  it("shows the initials when the session has no avatar number", async () => {
    await baslat("normal", sakinVeri());
    expect(hesapDugmesi().querySelector("img")).toBeNull();
    expect(hesapDugmesi().textContent).toBe("O");
  });

  it("signs out from the account card; the sign-in card then covers the inert app", async () => {
    await baslat("normal", sakinVeri());
    fireEvent.click(hesapDugmesi());
    const cikis = [...hesapKarti()!.querySelectorAll("button")].find((b) => b.textContent === "Çıkış yap")!;
    fireEvent.click(cikis);
    await sakin();
    expect(kopru.hesapCikis).toHaveBeenCalledTimes(1);
    const giris = document.querySelector(".aile-giris[role='dialog']")!;
    expect(giris).not.toBeNull();
    expect(giris.querySelector("h2")?.textContent).toBe("Giriş yap");
    expect(giris.textContent).toContain("ARVELX hesabınla giriş yap");
    expect(giris.textContent).toContain("Hesap oluştur");
    expect(giris.textContent).toContain("Şifremi unuttum");
    expect(giris.textContent).toContain("Diğer uygulamalar");
    expect(giris.textContent).toContain("ARVELX ailesinin bir parçası");
    // The app stays behind the card, dimmed and out of reach.
    expect(document.querySelector(".uygulama")?.hasAttribute("inert")).toBe(true);
    expect(hesapDugmesi()).toBeNull();
  });

  it("a tray 'Hesap' while signed out does not open the account card later, after the sign-in", async () => {
    await baslat("normal", sakinVeri(), null);
    expect(document.querySelector(".aile-giris[role='dialog']")).not.toBeNull();
    await act(async () => {
      kopru.tepsi?.("hesap");
    });
    expect(hesapKarti()).toBeNull();

    // Sign in with the browser preview's stand-in (any address, password of 8+ characters).
    fireEvent.change(document.querySelector<HTMLInputElement>("#g-eposta")!, { target: { value: "ornek@example.com" } });
    fireEvent.change(document.querySelector<HTMLInputElement>("#g-sifre")!, { target: { value: "dogru-sifre-1" } });
    await act(async () => {
      fireEvent.submit(document.querySelector("form")!);
    });
    await sakin();
    expect(document.querySelector(".aile-giris")).toBeNull();
    expect(hesapDugmesi()).not.toBeNull();
    expect(hesapKarti()).toBeNull();
  });

  it("opens the account card from the tray menu's Hesap", async () => {
    await baslat("normal", sakinVeri());
    expect(hesapKarti()).toBeNull();
    await act(async () => {
      kopru.tepsi?.("hesap");
    });
    expect(hesapKarti()).not.toBeNull();
  });
});
