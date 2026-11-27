import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { bildirimMetni } from "../arayuz/bildirimMetni";
import { bugun as bugunuOku, gunEkle, parcala } from "../cekirdek/tarih";
import { bosVeri, type Kayit, type Veri } from "../cekirdek/tipler";
import { ceviriOlustur } from "../dil";
import { DepoSaglayici, useDepo } from "../durum/Depo";
import { dahaYeni } from "../platform/guncelleme";
import { KayitFormu, tutarOku } from "./KayitFormu";
import { OnayPenceresi } from "./OnayPenceresi";

afterEach(cleanup);

function kayit(id: string, gunOnce: number, ek: Partial<Kayit> = {}): Kayit {
  const bugun = bugunuOku();
  const vade = gunEkle(bugun, -gunOnce);
  return {
    id,
    ad: id,
    renk: "#45b3af",
    periyot: "tek",
    tarih: vade,
    tutar: 100,
    paraBirimi: "TRY",
    kategori: "diger",
    baslangic: gunEkle(bugun, -30),
    olusturma: gunEkle(bugun, -30),
    ...ek,
  };
}

function Sonda() {
  const { veri } = useDepo();
  return (
    <output data-testid="hareketler">
      {veri.hareketler
        .map((h) => `${h.kayitId}:${h.durum}`)
        .sort()
        .join(",")}
    </output>
  );
}

function kur(veri: Veri, kapandi: () => void = () => undefined) {
  return render(
    <DepoSaglayici baslangic={veri} yazmaKilitli={false}>
      <OnayPenceresi kapat={kapandi} />
      <Sonda />
    </DepoSaglayici>,
  );
}

describe("OnayPenceresi", () => {
  it("records paid and skipped answers and closes when nothing is left", () => {
    let kapandi = false;
    const veri: Veri = { ...bosVeri(), kayitlar: [kayit("fatura", 5), kayit("kart", 3)], meta: { ilkKurulumBitti: true, ornekVeri: false } };
    kur(veri, () => (kapandi = true));
    expect(screen.getByText("fatura")).toBeTruthy();
    expect(screen.getByText("kart")).toBeTruthy();
    const kaydet = screen.getByRole("button", { name: "Kaydet (0)" }) as HTMLButtonElement;
    expect(kaydet.disabled).toBe(true);

    const odendiler = screen.getAllByRole("button", { name: "Ödendi" });
    fireEvent.click(odendiler[0]!);
    const yoklar = screen.getAllByRole("button", { name: "Bu dönem yok" });
    fireEvent.click(yoklar[1]!);
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Kaydet (2)" }));
    });
    expect(screen.getByTestId("hareketler").textContent).toBe("fatura:odendi,kart:yok");
    expect(kapandi).toBe(true);
  });

  it("preselects auto-pay and postpones with a quick choice", () => {
    const veri: Veri = {
      ...bosVeri(),
      kayitlar: [kayit("otomatik", 2, { otomatikTalimat: true }), kayit("kira", 1)],
      meta: { ilkKurulumBitti: true, ornekVeri: false },
    };
    kur(veri);
    expect(screen.getByRole("button", { name: "Kaydet (1)" })).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Ertelendi" })[1]!);
    fireEvent.click(screen.getByRole("button", { name: "+7 gün" }));
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Kaydet (2)" }));
    });
    expect(screen.getByTestId("hareketler").textContent).toBe("kira:ertelendi,otomatik:odendi");
  });
});

describe("KayitFormu", () => {
  it("does not crash while a contract date is being typed (input is empty mid-edit)", () => {
    render(
      <DepoSaglayici baslangic={bosVeri()} yazmaKilitli={false}>
        <KayitFormu kapat={() => undefined} />
      </DepoSaglayici>,
    );
    fireEvent.click(screen.getByRole("button", { name: /Ayrıntılı bilgi ve taahhüt/ }));
    fireEvent.click(screen.getByLabelText(/Taahhütlü abonelik/));
    const bas = document.getElementById("f-tbas") as HTMLInputElement;
    const bit = document.getElementById("f-tbit") as HTMLInputElement;
    fireEvent.change(bas, { target: { value: "" } });
    expect(bit.value).toBe("");
    fireEvent.change(bas, { target: { value: "2026-01-31" } });
    expect(bit.value).toBe("2027-01-31");
    fireEvent.click(screen.getByRole("button", { name: "6 ay" }));
    expect(bit.value).toBe("2026-07-31");
  });
});

describe("yardımcılar", () => {
  it("reads Turkish and English amounts", () => {
    expect(tutarOku("1.234,56")).toBe(1234.56);
    expect(tutarOku("649,90")).toBe(649.9);
    expect(tutarOku("1234.5")).toBe(1234.5);
    expect(tutarOku("₺ 99")).toBe(99);
    expect(tutarOku("abc")).toBeNaN();
    expect(tutarOku("")).toBeNaN();
  });

  it("compares release tags", () => {
    expect(dahaYeni("rvlx-vade-v1.0.1", "1.0.0")).toBe(true);
    expect(dahaYeni("v1.1.0", "1.0.9")).toBe(true);
    expect(dahaYeni("rvlx-vade-v1.0.0", "1.0.0")).toBe(false);
    expect(dahaYeni("v0.9.9", "1.0.0")).toBe(false);
    expect(dahaYeni("latest", "1.0.0")).toBe(false);
  });

  it("writes one short notification", () => {
    const t = ceviriOlustur("tr");
    const m = bildirimMetni(
      {
        yaklasan: [
          { ad: "Netflix", kalanGun: 0, tutar: 1, paraBirimi: "TRY" },
          { ad: "Kira", kalanGun: 1, tutar: 1, paraBirimi: "TRY" },
          { ad: "Kasko", kalanGun: 3, tutar: 1, paraBirimi: "TRY" },
        ],
        onayBekleyen: 2,
        taahhut: [{ ad: "Fiber", kalanGun: 7 }],
      },
      t,
    );
    expect(m.baslik).toBe("RVLX Vade · 3 ödeme yaklaşıyor");
    expect(m.metin.split("\n")).toEqual(["Netflix bugün", "Kira yarın", "Kasko 3 gün sonra", "+2"]);
  });

  it("keeps the English dictionary complete", () => {
    const en = ceviriOlustur("en");
    expect(en("onay.baslik")).toBe("Were these paid?");
    expect(parcala("2026-11-26").gun).toBe(26);
  });
});
