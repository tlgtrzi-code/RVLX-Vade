/**
 * The app's state: the data, today's date, the translator and short messages (toasts).
 * Every change goes through `degistir`; it is saved to disk shortly after (debounced).
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { aktifProfiliSenkronla } from "../cekirdek/islemler";
import { veriYaz } from "../cekirdek/sema";
import { bugun as bugunuOku, type Gun } from "../cekirdek/tarih";
import type { Veri } from "../cekirdek/tipler";
import { ceviriOlustur, type Ceviri } from "../dil";
import { veriYazHam } from "../platform/kopru";

export interface Bildirim {
  id: number;
  mesaj: string;
  tur: "bilgi" | "hata";
  geriAl?: () => void;
}

interface DepoDegeri {
  veri: Veri;
  degistir: (f: (v: Veri) => Veri) => void;
  /** Applies a change and offers "Geri al" in a toast. */
  degistirGeriAlinir: (f: (v: Veri) => Veri, mesaj: string) => void;
  /** Saves now (the sign-in check waits for it before it exits). */
  hemenKaydet: (v?: Veri) => Promise<void>;
  bugun: Gun;
  t: Ceviri;
  bildirimler: Bildirim[];
  bildir: (mesaj: string, tur?: Bildirim["tur"], geriAl?: () => void) => void;
  bildirimKapat: (id: number) => void;
}

const DepoBaglami = createContext<DepoDegeri | null>(null);

export function useDepo(): DepoDegeri {
  const d = useContext(DepoBaglami);
  if (!d) throw new Error("useDepo must be used inside <DepoSaglayici>");
  return d;
}

const KAYIT_GECIKMESI_MS = 400;

export function DepoSaglayici({ baslangic, yazmaKilitli, children }: { baslangic: Veri; yazmaKilitli: boolean; children: ReactNode }) {
  const [veri, setVeri] = useState(baslangic);
  const [bugun, setBugun] = useState(() => bugunuOku());
  const [bildirimler, setBildirimler] = useState<Bildirim[]>([]);
  const t = useMemo(() => ceviriOlustur(veri.ayarlar.dil), [veri.ayarlar.dil]);
  const sonYazilan = useRef(baslangic);
  // After a failed read the damaged file is not overwritten until the user changes something.
  const kilit = useRef(yazmaKilitli);
  const zamanlayici = useRef<number | undefined>(undefined);
  const sayac = useRef(0);

  const bildir = useCallback((mesaj: string, tur: Bildirim["tur"] = "bilgi", geriAl?: () => void) => {
    sayac.current += 1;
    const id = sayac.current;
    setBildirimler((b) => [...b.slice(-3), { id, mesaj, tur, geriAl }]);
    window.setTimeout(() => setBildirimler((b) => b.filter((x) => x.id !== id)), geriAl ? 8000 : 5000);
  }, []);

  const bildirimKapat = useCallback((id: number) => setBildirimler((b) => b.filter((x) => x.id !== id)), []);

  const yaz = useCallback(
    async (v: Veri) => {
      if (kilit.current) return;
      try {
        await veriYazHam(veriYaz(v), bugunuOku());
        sonYazilan.current = v;
      } catch (e) {
        bildir(t("hata.kayit", { mesaj: String(e) }), "hata");
      }
    },
    [bildir, t],
  );

  const degistir = useCallback((f: (v: Veri) => Veri) => {
    kilit.current = false;
    setVeri((v) => aktifProfiliSenkronla(f(v)));
  }, []);

  const degistirGeriAlinir = useCallback(
    (f: (v: Veri) => Veri, mesaj: string) => {
      let onceki: Veri | undefined;
      kilit.current = false;
      setVeri((v) => {
        onceki = v;
        return aktifProfiliSenkronla(f(v));
      });
      bildir(mesaj, "bilgi", () => {
        if (onceki) setVeri(onceki);
      });
    },
    [bildir],
  );

  const hemenKaydet = useCallback(
    async (v?: Veri) => {
      window.clearTimeout(zamanlayici.current);
      await yaz(v ?? veri);
    },
    [veri, yaz],
  );

  useEffect(() => {
    if (veri === sonYazilan.current) return;
    window.clearTimeout(zamanlayici.current);
    zamanlayici.current = window.setTimeout(() => void yaz(veri), KAYIT_GECIKMESI_MS);
    return () => window.clearTimeout(zamanlayici.current);
  }, [veri, yaz]);

  // Today changes at midnight while the app stays open.
  useEffect(() => {
    const id = window.setInterval(() => {
      const simdi = bugunuOku();
      setBugun((b) => (b === simdi ? b : simdi));
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  // Theme: "sistem" follows Windows; the others pin it.
  useEffect(() => {
    const kok = document.documentElement;
    if (veri.ayarlar.tema === "sistem") kok.removeAttribute("data-theme");
    else kok.setAttribute("data-theme", veri.ayarlar.tema === "koyu" ? "dark" : "light");
    kok.lang = veri.ayarlar.dil;
  }, [veri.ayarlar.tema, veri.ayarlar.dil]);

  const deger = useMemo<DepoDegeri>(
    () => ({ veri, degistir, degistirGeriAlinir, hemenKaydet, bugun, t, bildirimler, bildir, bildirimKapat }),
    [veri, degistir, degistirGeriAlinir, hemenKaydet, bugun, t, bildirimler, bildir, bildirimKapat],
  );
  return <DepoBaglami.Provider value={deger}>{children}</DepoBaglami.Provider>;
}
