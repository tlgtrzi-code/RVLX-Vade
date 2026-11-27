import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { bosVeri } from "../cekirdek/tipler";
import { DepoSaglayici } from "../durum/Depo";
import { OnayKutusu } from "./ortak";

afterEach(cleanup);

function kur(sonuc: (evet: boolean) => void, yazilacak?: string) {
  render(
    <DepoSaglayici baslangic={bosVeri()} yazmaKilitli={false}>
      <OnayKutusu mesaj="Her şey silinecek." evet="Tüm verileri sil" tehlikeli yazilacak={yazilacak} sonuc={sonuc} />
    </DepoSaglayici>,
  );
}

describe("OnayKutusu", () => {
  it("a dangerous question starts on Vazgeç, so Enter never confirms it", () => {
    let cevap: boolean | null = null;
    kur((e) => (cevap = e));
    expect(document.activeElement?.textContent).toBe("Vazgeç");
    fireEvent.click(document.activeElement!);
    expect(cevap).toBe(false);
  });

  it("opens only after the word is typed", () => {
    let cevap: boolean | null = null;
    kur((e) => (cevap = e), "SİL");
    const dugme = screen.getByRole("button", { name: "Tüm verileri sil" }) as HTMLButtonElement;
    expect(dugme.disabled).toBe(true);
    const kutu = screen.getByRole("textbox");
    fireEvent.change(kutu, { target: { value: "sil" } });
    fireEvent.keyDown(kutu, { key: "Enter" });
    // "sil" in Turkish upper case is "SİL".
    expect(cevap).toBe(true);
  });

  it("a wrong word keeps it locked", () => {
    let cevap: boolean | null = null;
    kur((e) => (cevap = e), "SİL");
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "SIL" } });
    const dugme = screen.getByRole("button", { name: "Tüm verileri sil" }) as HTMLButtonElement;
    expect(dugme.disabled).toBe(true);
    fireEvent.click(dugme);
    expect(cevap).toBe(null);
  });
});
