/** The account avatar: the stored number picks a bundled picture, else the initials show. */

import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Avatar } from "./Avatar";
import { AVATAR_SAYISI, avatarAdresi, basHarfler, gorunenAd } from "./avatarBilgisi";

afterEach(cleanup);

describe("avatar number", () => {
  it("maps 1–20 to the bundled pictures", () => {
    expect(avatarAdresi(1)).toBe("/avatarlar/avatar-01.svg");
    expect(avatarAdresi(7)).toBe("/avatarlar/avatar-07.svg");
    expect(avatarAdresi(AVATAR_SAYISI)).toBe("/avatarlar/avatar-20.svg");
  });

  it("has no picture for a missing or unknown number (old session, newer LM)", () => {
    for (const no of [null, undefined, 0, 21, -3, 2.5, Number.NaN]) expect(avatarAdresi(no)).toBeNull();
  });
});

describe("initials", () => {
  it("takes the first and last word of the name, in Turkish upper case", () => {
    expect(basHarfler("Ayşe Nur Yılmaz", null)).toBe("AY");
    expect(basHarfler("ismail", "x@y.z")).toBe("İ");
    expect(basHarfler("  çağrı   öztürk ", null)).toBe("ÇÖ");
  });

  it("falls back to the address, then to a question mark", () => {
    expect(basHarfler(null, "ilker@example.com")).toBe("İ");
    expect(basHarfler("   ", "  ")).toBe("?");
    expect(basHarfler(undefined, undefined)).toBe("?");
  });

  it("shows the account's name, else the address's local part", () => {
    expect(gorunenAd({ adSoyad: " Ayşe Yılmaz ", eposta: "a@b.c" })).toBe("Ayşe Yılmaz");
    expect(gorunenAd({ adSoyad: null, eposta: "ornek@arvelx.com" })).toBe("ornek");
    expect(gorunenAd({ adSoyad: null, eposta: null })).toBe("ARVELX");
  });
});

describe("<Avatar>", () => {
  it("shows the stored number's picture", () => {
    const { container } = render(<Avatar hesap={{ avatar: 7, adSoyad: "Ayşe Yılmaz", eposta: null }} boyut={32} />);
    const img = container.querySelector("img");
    expect(img?.getAttribute("src")).toBe("/avatarlar/avatar-07.svg");
    expect(container.textContent).toBe("");
  });

  it("shows the initials on an accent circle without a number", () => {
    const { container } = render(<Avatar hesap={{ avatar: null, adSoyad: "Ayşe Yılmaz", eposta: null }} boyut={32} />);
    expect(container.querySelector("img")).toBeNull();
    const harf = container.querySelector("[data-avatar='harf']");
    expect(harf?.textContent).toBe("AY");
    expect(harf?.classList.contains("bas-harf")).toBe(true);
  });

  it("falls back to the initials when the picture cannot be loaded", () => {
    const { container } = render(<Avatar hesap={{ avatar: 4, adSoyad: null, eposta: "deniz@example.com" }} boyut={32} />);
    fireEvent.error(container.querySelector("img")!);
    expect(container.querySelector("img")).toBeNull();
    expect(container.textContent).toBe("D");
  });
});
