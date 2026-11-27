import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { veriOku } from "./cekirdek/sema";
import { bosVeri, type Veri } from "./cekirdek/tipler";
import { HataSiniri } from "./arayuz/HataSiniri";
import { DepoSaglayici } from "./durum/Depo";
import { baslatmaModu, hesapDurumu, veriOkuHam, type Hesap } from "./platform/kopru";
import { Uygulama } from "./Uygulama";
import "./stil/uygulama.css";

async function baslat() {
  const kok = createRoot(document.getElementById("kok")!);
  const mod = await baslatmaModu().catch(() => "normal" as const);
  const hesap: Hesap | null = await hesapDurumu().catch(() => null);
  let veri: Veri = bosVeri();
  let okumaHatasi: string | undefined;
  try {
    const ham = await veriOkuHam();
    if (ham) veri = veriOku(JSON.parse(ham)).veri;
  } catch (e) {
    // Keep the damaged file: nothing is written until the user changes something, and the
    // shell keeps a daily backup next to it.
    okumaHatasi = e instanceof Error ? e.message : String(e);
  }
  kok.render(
    <StrictMode>
      <HataSiniri>
        <DepoSaglayici baslangic={veri} yazmaKilitli={Boolean(okumaHatasi)}>
          <Uygulama baslangicModu={mod} baslangicHesap={hesap} okumaHatasi={okumaHatasi} />
        </DepoSaglayici>
      </HataSiniri>
    </StrictMode>,
  );
}

void baslat();
