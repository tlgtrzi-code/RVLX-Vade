/**
 * The app shell: sidebar, page, windows (dialogs), and the start-up behaviour.
 *
 * Start modes (decided by the Tauri shell from the command line):
 * - "normal": the user opened the app. Past payments without an answer are asked about.
 * - "kontrol": started hidden at Windows sign-in. Shows today's reminder as a Windows
 *   notification (at most once a day), then exits — or stays in the tray when background
 *   mode is on. If the user opens the app meanwhile, the window simply appears.
 *
 * Gates on the window (normal mode only): a required update covers everything; without a
 * saved ARVELX session the sign-in card comes first (no licence — every account is free). Both
 * are ARVELX family cards over the dimmed, inert app (`docs/ui-standard.md`); the avatar in the
 * top bar opens the account card.
 */

import { Plus } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { onayBekleyenler } from "./cekirdek/donemler";
import { bildirimGerekli } from "./cekirdek/hatirlatma";
import type { Gun } from "./cekirdek/tarih";
import type { Kayit } from "./cekirdek/tipler";
import { bildirimMetni } from "./arayuz/bildirimMetni";
import { Kenar, type Sayfa } from "./arayuz/Kenar";
import { Avatar } from "./arayuz/Avatar";
import { Bildirimler } from "./arayuz/ortak";
import { useDepo } from "./durum/Depo";
import { HesapBaglam } from "./durum/hesap";
import { Giris } from "./pencereler/Giris";
import { GuncellemePenceresi, ZorunluGuncelleme } from "./pencereler/Guncelleme";
import { HesapKarti } from "./pencereler/HesapKarti";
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
  otomatikBaslatmaAyarla,
  pencereyiGoster,
  tepsiDinle,
  uygulamadanCik,
  type BaslatmaModu,
  type Hesap,
  type HesapHatasi,
  type TepsiEtiketleri,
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
  const [hesapAcik, setHesapAcik] = useState(false);
  const hesapRef = useRef(hesap);
  hesapRef.current = hesap;
  const veriRef = useRef(veri);
  veriRef.current = veri;
  const modRef = useRef(mod);
  modRef.current = mod;

  const bekleyen = useMemo(() => onayBekleyenler(veri, bugun).length, [veri, bugun]);
  const tepsiEtiketleri: TepsiEtiketleri = useMemo(
    () => ({ ac: t("tepsi.ac"), hesap: t("tepsi.hesap"), denetle: t("tepsi.denetle"), cik: t("tepsi.cik") }),
    [t],
  );

  // Close record-specific dialogs when switching to another profile.
  useEffect(() => {
    setDetayId(null);
    setForm(null);
    setOnayAcik(false);
  }, [veri.aktifProfilId]);

  /** Today's Telegram message while Telegram could not be reached; each background check retries it. */
  const telegramBekleyen = useRef<{ gun: Gun; metin: string } | null>(null);

  /** Shows today's reminder once and records it; returns when it is saved. */
  async function hatirlat(): Promise<void> {
    const bekleyen = telegramBekleyen.current;
    if (bekleyen?.gun === bugun) {
      if ((await telegramGonder(bekleyen.metin)) !== "baglanti") telegramBekleyen.current = null;
    } else {
      telegramBekleyen.current = null;
    }
    const v = veriRef.current;
    const h = bildirimGerekli(v, bugun);
    if (!h) return;
    const { baslik, metin } = bildirimMetni(h, t);
    const mesaj = `${baslik}\n${metin}`;
    const [, telegram] = await Promise.all([bildirimGoster(baslik, metin), telegramGonder(mesaj)]);
    telegramBekleyen.current = telegram === "baglanti" ? { gun: bugun, metin: mesaj } : null;
    const sonra = { ...v, meta: { ...v.meta, sonBildirimGunu: bugun } };
    degistir(() => sonra);
    await hemenKaydet(sonra);
  }

  /** The latest `hatirlat`: the background timer outlives renders and must see today's date. */
  const hatirlatRef = useRef(hatirlat);
  hatirlatRef.current = hatirlat;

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
          await arkaPlanAyarla(true, tepsiEtiketleri);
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
    void arkaPlanAyarla(veri.ayarlar.arkaPlan, tepsiEtiketleri).catch(() => undefined);
    if (!veri.ayarlar.arkaPlan) return;
    const id = window.setInterval(() => void hatirlatRef.current(), ARKA_PLAN_KONTROL_MS);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mod, veri.ayarlar.arkaPlan, tepsiEtiketleri]);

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
  // Only once the window is in use: the hidden sign-in check may quit at any moment, and a
  // refresh cut off after the License Manager rotated the token would leave the replaced token
  // on disk — presenting it again ends the session.
  const yenilendi = useRef(false);
  useEffect(() => {
    if (mod !== "normal" || yenilendi.current || !baslangicHesap) return;
    yenilendi.current = true;
    void hesapYenile()
      .then((h) => {
        if (!h) setGirisHatasi("OTURUM_BITTI");
        setHesap(h);
      })
      .catch((e) => {
        setGirisHatasi(hesapHatasi(e));
        setHesap(null);
      });
    // Once per start, when the window is first in use.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mod]);

  /** "Denetle" in the sidebar and "Güncellemeleri denetle" in the tray: look for a release now. */
  async function simdiDenetle(): Promise<void> {
    const s = await surumSorgula(__SURUM__);
    if (s.durum === "yeni") {
      setYeniSurum(s.surum);
      if (veriRef.current.ayarlar.guncellemeDenetle || s.surum.zorunlu) setGuncellemeAcik(true);
    } else bildir(s.durum === "guncel" ? t("surum.guncelBildirim") : t("surum.hata"), s.durum === "hata" ? "hata" : undefined);
  }
  const denetleRef = useRef(simdiDenetle);
  denetleRef.current = simdiDenetle;

  // The tray menu's "Hesap" and "Güncellemeleri denetle" (the shell already showed the window).
  useEffect(() => {
    let birak: (() => void) | undefined;
    void tepsiDinle((istek) => {
      // The account card has nobody to show while signed out (the sign-in card is up then).
      if (istek === "hesap") setHesapAcik(hesapRef.current !== null);
      else void denetleRef.current();
    }).then((f) => (birak = f));
    return () => birak?.();
  }, []);

  // The session ended behind an open account card: it goes, and must not come back by itself
  // after the next sign-in.
  useEffect(() => {
    if (!hesap) setHesapAcik(false);
  }, [hesap]);

  const girdi = useCallback((h: Hesap) => {
    setGirisHatasi(null);
    setHesap(h);
  }, []);
  const cikisYap = useCallback(async () => {
    await hesapCikis();
    setHesapAcik(false);
    setGirisHatasi(null);
    setHesap(null);
  }, []);
  const hesapDegeri = useMemo(() => ({ hesap, cikisYap }), [hesap, cikisYap]);

  // A family card over the dimmed app: the required update first, then the sign-in.
  const kapi =
    mod === "normal" && yeniSurum?.zorunlu ? (
      <ZorunluGuncelleme surum={yeniSurum} />
    ) : mod === "normal" && !hesap ? (
      <Giris girdi={girdi} ilkHata={girisHatasi} />
    ) : null;

  const kayitAc = (id: string) => setDetayId(id);
  const yeniAc = () => setForm({});
  const onayAc = () => setOnayAcik(true);

  return (
    <HesapBaglam.Provider value={hesapDegeri}>
    <div className="uygulama" inert={kapi ? true : undefined}>
      <Kenar
        sayfa={sayfa}
        sec={setSayfa}
        bekleyen={bekleyen}
        urunlerAc={() => setUrunlerAcik(true)}
        yeniSurum={yeniSurum && veri.ayarlar.guncellemeDenetle ? yeniSurum.surum : null}
        guncelle={() => setGuncellemeAcik(true)}
        denetle={simdiDenetle}
      />
      <main className="ana">
        <header className="ust-bar">
          <h1>{t(`menu.${sayfa}`)}</h1>
          <div className="sag">
            <button className="dugme birincil" onClick={yeniAc}>
              <Plus />
              {t("eylem.yeni")}
            </button>
            {hesap && (
              <button type="button" className="ust-avatar" onClick={() => setHesapAcik(true)} aria-label={t("hesapKarti.ac")} title={t("hesapKarti.ac")}>
                <Avatar hesap={hesap} boyut={32} className="halkali" />
              </button>
            )}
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
    </div>
      {kapi ?? (
        <>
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
          {hesapAcik && hesap && <HesapKarti hesap={hesap} kapat={() => setHesapAcik(false)} cikisYap={cikisYap} />}
        </>
      )}
      <Bildirimler />
    </HesapBaglam.Provider>
  );
}
