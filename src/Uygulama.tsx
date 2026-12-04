/**
 * The app shell: sidebar, page, windows (dialogs), and the start-up behaviour.
 *
 * Start modes (decided by the Tauri shell from the command line):
 * - "normal": the user opened the app. Past payments without an answer are asked about.
 * - "kontrol": started hidden at Windows sign-in. Shows today's reminder as a Windows
 *   notification (at most once a day), then exits — or stays in the tray when background
 *   mode is on. If the user opens the app meanwhile, the window simply appears.
 *
 * Gates on the window (normal mode only): a required update replaces everything; without a
 * saved ARVELX session the sign-in screen comes first (no licence — every account is free).
 */

import { Plus } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { onayBekleyenler } from "./cekirdek/donemler";
import { bildirimGerekli } from "./cekirdek/hatirlatma";
import type { Kayit } from "./cekirdek/tipler";
import { bildirimMetni } from "./arayuz/bildirimMetni";
import { Kenar, type Sayfa } from "./arayuz/Kenar";
import { Bildirimler } from "./arayuz/ortak";
import { useDepo } from "./durum/Depo";
import { HesapBaglam } from "./durum/hesap";
import { Giris } from "./pencereler/Giris";
import { GuncellemePenceresi, ZorunluGuncelleme } from "./pencereler/Guncelleme";
import { KayitDetay } from "./pencereler/KayitDetay";
import { KayitFormu } from "./pencereler/KayitFormu";
import { OnayPenceresi } from "./pencereler/OnayPenceresi";
import { ArvelxUrunleri, IlkKurulum } from "./pencereler/Tanitim";
import {
  arkaPlanAyarla,
  baslikCubugu,
  bildirimGoster,
  telegramGonder,
  gosterilinceDinle,
  hesapCikis,
  hesapHatasi,
  hesapYenile,
  pencereKipi,
  otomatikBaslatmaAyarla,
  pencereyiGoster,
  uygulamadanCik,
  type BaslatmaModu,
  type Hesap,
  type HesapHatasi,
} from "./platform/kopru";
import { surumSorgula, yeniSurumDenetle, type YeniSurum } from "./platform/guncelleme";
import { Ayarlar } from "./sayfalar/Ayarlar";
import { GenelBakis } from "./sayfalar/GenelBakis";
import { Grafikler } from "./sayfalar/Grafikler";
import { Odemeler } from "./sayfalar/Odemeler";
import { Takvim } from "./sayfalar/Takvim";

/** The top bar's colour (`--yuzey`) in each theme, for the Windows title bar. */
const UST_RENK = { koyu: [0x12, 0x15, 0x19], acik: [0xff, 0xff, 0xff] } as const;

/** How often the reminder is re-checked while the app runs in the background. */
const ARKA_PLAN_KONTROL_MS = 30 * 60_000;

/** How often a running app looks for a new release (also at every start). */
const GUNCELLEME_KONTROL_MS = 6 * 60 * 60_000;

type Form = { mevcut?: Kayit } | null;

export function Uygulama({
  baslangicModu,
  baslangicHesap,
  okumaHatasi,
}: {
  baslangicModu: BaslatmaModu;
  baslangicHesap: Hesap | null;
  okumaHatasi?: string;
}) {
  const { veri, degistir, hemenKaydet, bugun, t, bildir } = useDepo();
  const [mod, setMod] = useState(baslangicModu);
  const [sayfa, setSayfa] = useState<Sayfa>("genel");
  const [form, setForm] = useState<Form>(null);
  const [detayId, setDetayId] = useState<string | null>(null);
  const [onayAcik, setOnayAcik] = useState(false);
  const [urunlerAcik, setUrunlerAcik] = useState(false);
  const [yeniSurum, setYeniSurum] = useState<YeniSurum | null>(null);
  const [guncellemeAcik, setGuncellemeAcik] = useState(false);
  const [hesap, setHesap] = useState<Hesap | null>(baslangicHesap);
  const [girisHatasi, setGirisHatasi] = useState<HesapHatasi | null>(null);
  const veriRef = useRef(veri);
  veriRef.current = veri;
  const modRef = useRef(mod);
  modRef.current = mod;

  const bekleyen = useMemo(() => onayBekleyenler(veri, bugun).length, [veri, bugun]);

  // Close record-specific dialogs when switching to another profile.
  useEffect(() => {
    setDetayId(null);
    setForm(null);
    setOnayAcik(false);
  }, [veri.aktifProfilId]);

  /** Shows today's reminder once and records it; returns when it is saved. */
  async function hatirlat(): Promise<void> {
    const v = veriRef.current;
    const h = bildirimGerekli(v, bugun);
    if (!h) return;
    const { baslik, metin } = bildirimMetni(h, t);
    await Promise.all([bildirimGoster(baslik, metin), telegramGonder(`${baslik}\n${metin}`)]);
    const sonra = { ...v, meta: { ...v.meta, sonBildirimGunu: bugun } };
    degistir(() => sonra);
    await hemenKaydet(sonra);
  }

  // Start-up.
  useEffect(() => {
    if (okumaHatasi) bildir(t("hata.okuma", { mesaj: okumaHatasi }), "hata");
    if (baslangicModu === "kontrol") {
      void (async () => {
        if (!veriRef.current.ayarlar.acilistaKontrol && !veriRef.current.ayarlar.arkaPlan) {
          await uygulamadanCik();
          return;
        }
        await hatirlat();
        if (veriRef.current.ayarlar.arkaPlan) {
          await arkaPlanAyarla(true, { ac: t("tepsi.ac"), cik: t("tepsi.cik") });
        } else if (modRef.current === "kontrol") {
          await uygulamadanCik();
        }
      })();
    } else if (veriRef.current.meta.ilkKurulumBitti && onayBekleyenler(veriRef.current, bugun).length > 0) {
      setOnayAcik(true);
    }
    // Start-up only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The sign-in screen lives in a small fixed window; the app gets its full window back after.
  const girisKipi = mod === "normal" && !hesap && !yeniSurum?.zorunlu;
  const oncekiKip = useRef(false);
  useEffect(() => {
    if (girisKipi === oncekiKip.current) return;
    oncekiKip.current = girisKipi;
    void pencereKipi(girisKipi).catch(() => undefined);
  }, [girisKipi]);

  // Windows title bar in the theme's colour; the window is shown only after the first paint.
  const ilkBoyama = useRef(true);
  useEffect(() => {
    const sorgu = window.matchMedia("(prefers-color-scheme: dark)");
    const boya = () => {
      const koyu = veri.ayarlar.tema === "koyu" || (veri.ayarlar.tema === "sistem" && sorgu.matches);
      const renk = koyu ? UST_RENK.koyu : UST_RENK.acik;
      void baslikCubugu([renk[0], renk[1], renk[2]], koyu)
        .catch(() => undefined)
        .finally(() => {
          if (ilkBoyama.current && modRef.current === "normal") void pencereyiGoster();
          ilkBoyama.current = false;
        });
    };
    boya();
    sorgu.addEventListener("change", boya);
    return () => sorgu.removeEventListener("change", boya);
  }, [veri.ayarlar.tema]);

  // The user opened the app while it ran hidden.
  useEffect(() => {
    let birak: (() => void) | undefined;
    void gosterilinceDinle(() => {
      if (modRef.current === "kontrol") {
        setMod("normal");
        if (onayBekleyenler(veriRef.current, bugun).length > 0) setOnayAcik(true);
      }
      void pencereyiGoster();
    }).then((f) => (birak = f));
    return () => birak?.();
  }, [bugun]);

  // Keep Windows' sign-in entry in step with the setting (also repairs it after a reinstall).
  useEffect(() => {
    if (mod !== "normal" || !veri.meta.ilkKurulumBitti) return;
    void otomatikBaslatmaAyarla(veri.ayarlar.acilistaKontrol).catch(() => undefined);
  }, [mod, veri.meta.ilkKurulumBitti, veri.ayarlar.acilistaKontrol]);

  // Background (tray) mode and its periodic reminder.
  useEffect(() => {
    if (mod === "kontrol" && !veri.ayarlar.arkaPlan) return;
    void arkaPlanAyarla(veri.ayarlar.arkaPlan, { ac: t("tepsi.ac"), cik: t("tepsi.cik") }).catch(() => undefined);
    if (!veri.ayarlar.arkaPlan) return;
    const id = window.setInterval(() => void hatirlat(), ARKA_PLAN_KONTROL_MS);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mod, veri.ayarlar.arkaPlan, t]);

  // Update check: at every start the user sees and every few hours while running. Always on,
  // because a required update must be noticed; the setting only hides optional ones.
  useEffect(() => {
    if (mod !== "normal") return;
    const denetle = () => void yeniSurumDenetle(__SURUM__).then((s) => s && setYeniSurum(s));
    denetle();
    const id = window.setInterval(denetle, GUNCELLEME_KONTROL_MS);
    return () => window.clearInterval(id);
  }, [mod]);

  // Keep the ARVELX session alive and notice one that was ended elsewhere. Offline keeps it.
  useEffect(() => {
    if (!baslangicHesap) return;
    void hesapYenile()
      .then((h) => {
        if (!h) setGirisHatasi("OTURUM_BITTI");
        setHesap(h);
      })
      .catch((e) => {
        setGirisHatasi(hesapHatasi(e));
        setHesap(null);
      });
    // Once per start.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const girdi = useCallback((h: Hesap) => {
    setGirisHatasi(null);
    setHesap(h);
  }, []);
  const cikisYap = useCallback(async () => {
    await hesapCikis();
    setGirisHatasi(null);
    setHesap(null);
  }, []);
  const hesapDegeri = useMemo(() => ({ hesap, cikisYap }), [hesap, cikisYap]);

  if (mod === "normal" && yeniSurum?.zorunlu) {
    return <ZorunluGuncelleme surum={yeniSurum} />;
  }
  if (mod === "normal" && !hesap) {
    return (
      <>
        <Giris girdi={girdi} ilkHata={girisHatasi} />
        <Bildirimler />
      </>
    );
  }

  const kayitAc = (id: string) => setDetayId(id);
  const yeniAc = () => setForm({});
  const onayAc = () => setOnayAcik(true);

  return (
    <HesapBaglam.Provider value={hesapDegeri}>
    <div className="uygulama">
      <Kenar
        sayfa={sayfa}
        sec={setSayfa}
        bekleyen={bekleyen}
        urunlerAc={() => setUrunlerAcik(true)}
        yeniSurum={yeniSurum && veri.ayarlar.guncellemeDenetle ? yeniSurum.surum : null}
        guncelle={() => setGuncellemeAcik(true)}
        denetle={async () => {
          const s = await surumSorgula(__SURUM__);
          if (s.durum === "yeni") {
            setYeniSurum(s.surum);
            if (veri.ayarlar.guncellemeDenetle || s.surum.zorunlu) setGuncellemeAcik(true);
          } else bildir(s.durum === "guncel" ? t("surum.guncelBildirim") : t("surum.hata"), s.durum === "hata" ? "hata" : undefined);
        }}
      />
      <main className="ana">
        <header className="ust-bar">
          <h1>{t(`menu.${sayfa}`)}</h1>
          <div className="sag">
            <button className="dugme birincil" onClick={yeniAc}>
              <Plus />
              {t("eylem.yeni")}
            </button>
          </div>
        </header>
        <div className="icerik" key={sayfa}>
          <div className="icerik-dar">
            {sayfa === "genel" && <GenelBakis kayitAc={kayitAc} yeniAc={yeniAc} onayAc={onayAc} />}
            {sayfa === "odemeler" && <Odemeler kayitAc={kayitAc} yeniAc={yeniAc} onayAc={onayAc} />}
            {sayfa === "takvim" && <Takvim kayitAc={kayitAc} />}
            {sayfa === "grafikler" && <Grafikler kayitAc={kayitAc} />}
            {sayfa === "ayarlar" && <Ayarlar />}
          </div>
        </div>
      </main>

      {detayId && (
        <KayitDetay
          kayitId={detayId}
          kapat={() => setDetayId(null)}
          duzenle={() => {
            const k = veri.kayitlar.find((x) => x.id === detayId);
            setDetayId(null);
            if (k) setForm({ mevcut: k });
          }}
          onayAc={() => {
            setDetayId(null);
            setOnayAcik(true);
          }}
        />
      )}
      {form && <KayitFormu mevcut={form.mevcut} kapat={() => setForm(null)} />}
      {onayAcik && <OnayPenceresi kapat={() => setOnayAcik(false)} />}
      {urunlerAcik && <ArvelxUrunleri kapat={() => setUrunlerAcik(false)} />}
      {!veri.meta.ilkKurulumBitti && mod === "normal" && <IlkKurulum bitti={(yeniEkle) => yeniEkle && setForm({})} />}
      {guncellemeAcik && yeniSurum && <GuncellemePenceresi surum={yeniSurum} kapat={() => setGuncellemeAcik(false)} />}
      <Bildirimler />
    </div>
    </HesapBaglam.Provider>
  );
}
