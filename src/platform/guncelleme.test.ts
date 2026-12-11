import { describe, expect, it } from "vitest";
import { notSatirlari, surumOku, zorunluMu } from "./guncelleme";
import { kurlariOku } from "./kur";

const ON = "https://github.com/tlgtrzi-code/RVLX-Vade/releases/download/rvlx-vade-v1.2.0/";

function surum(govde: string, ek: object = {}) {
  return {
    tag_name: "rvlx-vade-v1.2.0",
    html_url: "https://github.com/tlgtrzi-code/RVLX-Vade/releases/tag/rvlx-vade-v1.2.0",
    body: govde,
    assets: [
      { name: "RVLX-Vade-Setup-1.2.0.exe", browser_download_url: `${ON}RVLX-Vade-Setup-1.2.0.exe` },
      { name: "SHA256SUMS.txt", browser_download_url: `${ON}SHA256SUMS.txt` },
    ],
    ...ek,
  };
}

describe("update check", () => {
  it("reads the installer and checksum of a newer release", () => {
    const s = surumOku(surum("Yenilikler"), "1.1.0")!;
    expect(s.surum).toBe("1.2.0");
    expect(s.zorunlu).toBe(false);
    expect(s.kurulum).toBe(`${ON}RVLX-Vade-Setup-1.2.0.exe`);
    expect(s.ozetler).toBe(`${ON}SHA256SUMS.txt`);
    expect(surumOku(surum(""), "1.2.0")).toBeNull();
  });

  it("refuses assets outside the release repository", () => {
    const s = surumOku(surum("", { assets: [{ name: "RVLX-Vade-Setup-1.2.0.exe", browser_download_url: "https://evil.example/x.exe" }] }), "1.0.0")!;
    expect(s.kurulum).toBeNull();
  });

  it("forces with 'Zorunlu güncelleme: evet' or a minimum version above the current one", () => {
    expect(zorunluMu("**Zorunlu güncelleme: evet**", "1.1.0")).toBe(true);
    expect(zorunluMu("Zorunlu guncelleme: Evet", "1.1.0")).toBe(true);
    expect(zorunluMu("Zorunlu güncelleme: hayır", "1.1.0")).toBe(false);
    expect(zorunluMu("En düşük sürüm: 1.1.5", "1.1.0")).toBe(true);
    expect(zorunluMu("En düşük sürüm: v1.1.5", "1.1.5")).toBe(false);
    expect(zorunluMu("En dusuk surum: 1.1.5", "1.2.0")).toBe(false);
  });
});

describe("release notes on the forced-update card", () => {
  const NOTLAR = [
    "## 🎉 RVLX Vade 1.2.0",
    "",
    "Zorunlu güncelleme: evet",
    "",
    "### ✨ Bu sürümde gelenler (1.2.0)",
    "",
    "- 📱 **Telegram bildirimi (isteğe bağlı):** Ayarlar › Hatırlatmalar'da kendi botunuzu bağlayın.",
    "- 🔔 **Deneme bildirimi:** hemen bir bildirim gösterir.",
    "- Küçük hata düzeltmeleri, [ayrıntılar](https://github.com/x) burada",
    "- **Zorunlu güncelleme: evet**",
    "- 🌐 **Dil seçimi:** Türkçe ve English.",
    "- 🧩 **RVLX Studio:** ürünler arasında.",
    "",
    "### 📜 Önceki sürümlerde gelenler",
    "",
    "- 📅 **2 ve 3 yıllık ödemeler (1.0.3):** eski madde",
  ].join("\r\n");

  it("takes the first bullet titles of this release, never the folded ones", () => {
    expect(notSatirlari(NOTLAR)).toEqual([
      "Telegram bildirimi (isteğe bağlı)",
      "Deneme bildirimi",
      "Küçük hata düzeltmeleri, ayrıntılar burada",
      "Dil seçimi",
    ]);
    expect(notSatirlari(NOTLAR, 10)).not.toContain("2 ve 3 yıllık ödemeler (1.0.3)");
    expect(notSatirlari("Yalnızca düz metin, madde yok.")).toEqual([]);
  });

  it("cuts a long line", () => {
    const [satir] = notSatirlari(`- ${"a".repeat(200)}`);
    expect(satir!.length).toBe(90);
    expect(satir!.endsWith("…")).toBe(true);
  });

  it("comes with the release that is read", () => {
    expect(surumOku(surum("- **Yeni:** bir şey"), "1.1.0")!.notlar).toEqual(["Yeni"]);
  });
});

describe("exchange rates", () => {
  it("turns TRY-based rates into lira per unit", () => {
    expect(kurlariOku({ rates: { TRY: 1, USD: 0.025, EUR: 0.02 } })).toEqual({ USD: 40, EUR: 50 });
    expect(() => kurlariOku({ rates: { USD: 0 } })).toThrow();
    expect(() => kurlariOku(null)).toThrow();
  });
});
