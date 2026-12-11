/** The forced-update family card: versions, notes, progress in MB and the fallback link. */

import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bosVeri } from "../cekirdek/tipler";
import { DepoSaglayici } from "../durum/Depo";
import type { YeniSurum } from "../platform/guncelleme";
import { mbBicimle, ZorunluGuncelleme } from "./Guncelleme";

const kopru = vi.hoisted(() => ({
  guncellemeyiKur: vi.fn(),
  baglantiAc: vi.fn(),
  indirme: undefined as ((inen: number, toplam: number) => void) | undefined,
}));

vi.mock("../platform/kopru", async (asil) => ({
  ...(await asil<typeof import("../platform/kopru")>()),
  guncellemeyiKur: kopru.guncellemeyiKur,
  baglantiAc: kopru.baglantiAc,
  indirmeyiDinle: async (geri: (inen: number, toplam: number) => void) => {
    kopru.indirme = geri;
    return () => undefined;
  },
}));

const SURUM: YeniSurum = {
  surum: "1.2.0",
  adres: "https://github.com/tlgtrzi-code/RVLX-Vade/releases/tag/rvlx-vade-v1.2.0",
  kurulum: "https://github.com/tlgtrzi-code/RVLX-Vade/releases/download/rvlx-vade-v1.2.0/RVLX-Vade-Setup-1.2.0.exe",
  ozetler: "https://github.com/tlgtrzi-code/RVLX-Vade/releases/download/rvlx-vade-v1.2.0/SHA256SUMS.txt",
  zorunlu: true,
  notlar: ["Telegram bildirimi", "Dil seçimi"],
};

function goster() {
  return render(
    <DepoSaglayici baslangic={bosVeri()} yazmaKilitli={false}>
      <ZorunluGuncelleme surum={SURUM} />
    </DepoSaglayici>,
  );
}

function dugme(metin: string): HTMLButtonElement {
  return [...document.querySelectorAll("button")].find((b) => b.textContent === metin)!;
}

beforeEach(() => {
  kopru.guncellemeyiKur.mockReset().mockReturnValue(new Promise(() => undefined)); // a download that never ends
  kopru.baglantiAc.mockReset().mockResolvedValue(undefined);
  kopru.indirme = undefined;
});

afterEach(cleanup);

describe("forced-update card", () => {
  it("shows installed → new version and the release's first lines", () => {
    const { container } = goster();
    expect(container.querySelector("h2")?.textContent).toBe("Güncelleme gerekli");
    expect(container.querySelector(".aile-surum.eski")?.textContent).toBe(__SURUM__);
    expect(container.querySelector(".aile-surum.yeni")?.textContent).toBe("1.2.0");
    expect([...container.querySelectorAll(".aile-notlar li")].map((l) => l.textContent)).toEqual(["Telegram bildirimi", "Dil seçimi"]);
    expect(container.textContent).toContain("Bu sürüm artık desteklenmiyor. Yeni sürümü kur; verilerin olduğu gibi kalır.");
  });

  it("keeps the fallback link usable while a download is stuck", async () => {
    goster();
    await act(async () => {
      fireEvent.click(dugme("Kur ve yeniden başlat"));
    });
    expect(kopru.guncellemeyiKur).toHaveBeenCalledWith(SURUM.kurulum, SURUM.ozetler);
    expect(dugme("Kur ve yeniden başlat").disabled).toBe(true);

    await act(async () => {
      kopru.indirme?.(38 * 1024 * 1024, 61 * 1024 * 1024);
    });
    expect(document.querySelector(".aile-ilerleme-yazi")?.textContent).toContain("38 / 61 MB");

    const yedek = dugme("Takıldı mı? Siteden indir");
    expect(yedek.disabled).toBe(false);
    fireEvent.click(yedek);
    expect(kopru.baglantiAc).toHaveBeenCalledWith("https://www.arvelx.com/urunler/rvlx-vade");
  });

  it("formats sizes in MB", () => {
    expect(mbBicimle(61 * 1024 * 1024)).toBe("61");
    expect(mbBicimle(2.5 * 1024 * 1024)).toBe("2.5");
  });
});
