/** Settings: account, language and theme, currency rates, reminders, data and backups, about. */

import { CalendarPlus, Download, FileSpreadsheet, FolderOpen, Globe, History, LogOut, RefreshCw, Sparkles, Trash2, Upload, UserRound } from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { ornekVeriEkle, ornekVeriTemizle } from "../cekirdek/ornekVeri";
import { veriOku, veriYaz, VeriHatasi } from "../cekirdek/sema";
import { PARA_BIRIMLERI, type Ayarlar as AyarTipi, type Dil, type ParaBirimi, type Tema, type Veri } from "../cekirdek/tipler";
import { ARVELX_SITE, HESAP_ADRESLERI } from "../arvelx";
import { gecmisCsv, gecmisXlsx, odemelerCsv, odemelerXlsx, takvimIcs } from "../arayuz/disaAktarim";
import { Anahtar, OnayKutusu, Segment } from "../arayuz/ortak";
import { AyarlarProfilBolumu } from "../arayuz/ProfilSecici";
import { bildirimGoster, telegramGonder } from "../platform/kopru";
import { tutarOku } from "../pencereler/KayitFormu";
import { TelegramAyari } from "./TelegramAyari";
import { tarihBicimle } from "../dil";
import { useDepo } from "../durum/Depo";
import { useHesap } from "../durum/hesap";
import { guncelKurlar } from "../platform/kur";
import {
  baglantiAc,
  disariKaydet,
  otomatikBaslatmaAyarla,
  otomatikBaslatmaDurumu,
  yedekKlasorunuAc,
  type OtomatikBaslatma,
} from "../platform/kopru";

type Soru = { tur: "sil" } | { tur: "ornekYukle" } | { tur: "ornekTemizle" } | { tur: "cikis" } | { tur: "yukle"; veri: Veri; atlanan: number };

function KurGirdisi({ birim }: { birim: "USD" | "EUR" }) {
  const { veri, degistir, bugun, t } = useDepo();
  const kayitli = veri.ayarlar.kurlar[birim];
  const [metin, setMetin] = useState(kayitli ? String(kayitli).replace(".", veri.ayarlar.dil === "tr" ? "," : ".") : "");
  const kaydet = () => {
    const sayi = tutarOku(metin);
    const yeni = Number.isFinite(sayi) && sayi > 0 ? sayi : null;
    if (yeni === kayitli) return;
    degistir((v) => ({ ...v, ayarlar: { ...v.ayarlar, kurlar: { ...v.ayarlar.kurlar, [birim]: yeni }, kurTarihi: bugun } }));
  };
  return (
    <div className="ayar-satir">
      <div className="yazi">
        <strong>{t("ayar.kur", { birim })}</strong>
      </div>
      <input
        className="girdi sayi kontrol"
        inputMode="decimal"
        value={metin}
        placeholder="0,00"
        onChange={(e) => setMetin(e.target.value)}
        onBlur={kaydet}
        onKeyDown={(e) => e.key === "Enter" && kaydet()}
        aria-label={t("ayar.kur", { birim })}
      />
    </div>
  );
}

export function Ayarlar() {
  const { veri, degistir, bugun, t, bildir } = useDepo();
  const a = veri.ayarlar;
  const dil = a.dil;
  const [otomatik, setOtomatik] = useState<OtomatikBaslatma | null>(null);
  const [soru, setSoru] = useState<Soru | null>(null);
  const [silYedek, setSilYedek] = useState(true);
  const [kurCekiliyor, setKurCekiliyor] = useState(false);
  const dosya = useRef<HTMLInputElement>(null);
  const { hesap, cikisYap } = useHesap();
  const { degistirGeriAlinir } = useDepo();

  useEffect(() => {
    void otomatikBaslatmaDurumu().then(setOtomatik);
  }, []);

  const ayarla = <K extends keyof AyarTipi>(anahtar: K, deger: AyarTipi[K]) =>
    degistir((v) => ({ ...v, ayarlar: { ...v.ayarlar, [anahtar]: deger } }));

  async function aktar(ad: string, icerik: string, tur: string) {
    try {
      const yol = await disariKaydet(ad, icerik, tur);
      bildir(t("ayar.kaydedildi", { yol }));
    } catch (e) {
      bildir(String(e), "hata");
    }
  }

  async function kurCek() {
    setKurCekiliyor(true);
    try {
      const k = await guncelKurlar();
      degistir((v) => ({ ...v, ayarlar: { ...v.ayarlar, kurlar: { USD: k.USD, EUR: k.EUR }, kurTarihi: bugun } }));
      const bicim = (n: number) => n.toLocaleString(dil === "tr" ? "tr-TR" : "en-US", { minimumFractionDigits: 2, maximumFractionDigits: 4 });
      bildir(t("ayar.kurCekildi", { usd: bicim(k.USD), eur: bicim(k.EUR) }));
    } catch {
      bildir(t("ayar.kurCekilemedi"), "hata");
    } finally {
      setKurCekiliyor(false);
    }
  }

  async function hepsiniSil() {
    if (silYedek) {
      try {
        await disariKaydet(`rvlx-vade-yedek-${bugun}.json`, veriYaz(veri), "application/json");
      } catch (e) {
        // No backup, no delete: the user asked for one.
        bildir(String(e), "hata");
        return;
      }
    }
    degistirGeriAlinir((v) => ({ ...v, kayitlar: [], hareketler: [], meta: { ...v.meta, ornekVeri: false } }), t("ayar.silindi"));
  }

  async function acilisKontroluDegisti(acik: boolean) {
    ayarla("acilistaKontrol", acik);
    try {
      setOtomatik(await otomatikBaslatmaAyarla(acik));
    } catch (e) {
      bildir(String(e), "hata");
    }
  }

  async function yedekSecildi(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    try {
      const sonuc = veriOku(JSON.parse(await f.text()));
      setSoru({ tur: "yukle", veri: sonuc.veri, atlanan: sonuc.atlanan });
    } catch (err) {
      const mesaj = err instanceof VeriHatasi ? err.message : String(err);
      bildir(t("hata.yedek", { mesaj }), "hata");
    }
  }

  const gun = bugun;
  return (
    <>
      {hesap && (
        <section className="panel ayar-bolum">
          <h2>{t("ayar.hesap")}</h2>
          <div style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap" }}>
            <span className="avatar" style={{ width: 44, height: 44, background: "var(--vurgu-zayif)", color: "var(--vurgu)", display: "grid", placeItems: "center", borderRadius: 12 }}>
              <UserRound />
            </span>
            <div style={{ minWidth: 0 }}>
              <strong>{hesap.adSoyad ?? hesap.eposta ?? "ARVELX"}</strong>
              {hesap.adSoyad && hesap.eposta && <div className="soluk">{hesap.eposta}</div>}
              <div className="cok-soluk" style={{ fontSize: 12.5 }}>
                {t("ayar.hesapAlt")}
              </div>
            </div>
            <div style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
              <button className="dugme" onClick={() => void baglantiAc(HESAP_ADRESLERI.panel)}>
                <Globe />
                {t("ayar.hesapYonet")}
              </button>
              <button className="dugme" onClick={() => setSoru({ tur: "cikis" })}>
                <LogOut />
                {t("ayar.cikis")}
              </button>
            </div>
          </div>
        </section>
      )}

      <AyarlarProfilBolumu />

      <section className="panel ayar-bolum">
        <h2>{t("ayar.genel")}</h2>
        <div className="ayar-satir">
          <div className="yazi">
            <strong>{t("ayar.dil")}</strong>
            <span>{t("ayar.dilAlt")}</span>
          </div>
          <div className="cip-satir" role="group" aria-label={t("ayar.dil")}>
            {(["tr", "en"] as Dil[]).map((d) => (
              <button key={d} type="button" className="cip" aria-pressed={a.dil === d} onClick={() => ayarla("dil", d)}>
                {d === "tr" ? "Türkçe" : "English"}
              </button>
            ))}
          </div>
        </div>
        <div className="ayar-satir">
          <div className="yazi">
            <strong>{t("ayar.tema")}</strong>
          </div>
          <Segment<Tema>
            etiket={t("ayar.tema")}
            deger={a.tema}
            degisti={(d) => ayarla("tema", d)}
            secenekler={[
              { deger: "sistem", ad: t("ayar.tema.sistem") },
              { deger: "koyu", ad: t("ayar.tema.koyu") },
              { deger: "acik", ad: t("ayar.tema.acik") },
            ]}
          />
        </div>
      </section>

      <section className="panel ayar-bolum">
        <h2>{t("ayar.para")}</h2>
        <p>{a.kurTarihi ? t("ayar.kurAlt", { tarih: tarihBicimle(a.kurTarihi, dil) }) : t("ayar.kurAltYok")}</p>
        <div className="ayar-satir">
          <div className="yazi">
            <strong>{t("ayar.anaPara")}</strong>
          </div>
          <select className="girdi kontrol" value={a.anaPara} onChange={(e) => ayarla("anaPara", e.target.value as ParaBirimi)} aria-label={t("ayar.anaPara")}>
            {PARA_BIRIMLERI.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>
        <KurGirdisi key={`USD-${a.kurlar.USD}`} birim="USD" />
        <KurGirdisi key={`EUR-${a.kurlar.EUR}`} birim="EUR" />
        <div className="ayar-satir">
          <div className="yazi">
            <span>{t("ayar.kurKaynak")}</span>
          </div>
          <button className="dugme" onClick={() => void kurCek()} disabled={kurCekiliyor}>
            <RefreshCw className={kurCekiliyor ? "donuyor" : undefined} />
            {kurCekiliyor ? t("ayar.kurCekiliyor") : t("ayar.kurCek")}
          </button>
        </div>
      </section>

      <section className="panel ayar-bolum">
        <h2>{t("ayar.hatirlatma")}</h2>
        <div className="ayar-satir">
          <div className="yazi">
            <strong>{t("ayar.hatirlatmaGunu")}</strong>
            <span>{t("ayar.hatirlatmaGunuAlt")}</span>
          </div>
          <select className="girdi kontrol" value={a.hatirlatmaGunu} onChange={(e) => ayarla("hatirlatmaGunu", Number(e.target.value))} aria-label={t("ayar.hatirlatmaGunu")}>
            {[0, 1, 2, 3, 5, 7, 10, 14].map((g) => (
              <option key={g} value={g}>
                {g === 0 ? t("durum.bugun") : t("sure.gun", { gun: g })}
              </option>
            ))}
          </select>
        </div>
        <TelegramAyari />
        <div className="ayar-satir" style={{ alignItems: "flex-start" }}>
          <div className="yazi">
            <strong>{t("ayar.deneme")}</strong>
            <span>{t("ayar.denemeAlt")}</span>
          </div>
          <button
            className="dugme birincil"
            type="button"
            onClick={() => {
              const baslik = t("ayar.denemeBaslik");
              const metin = t("ayar.denemeMetin");
              void (async () => {
                const [pencere, telegram] = await Promise.all([bildirimGoster(baslik, metin), telegramGonder(`${baslik}\n${metin}`)]);
                if (telegram === "engel") {
                  bildir(t("ayar.telegramHata.engel"), "hata");
                  return;
                }
                if (telegram === "sohbet") {
                  bildir(t("ayar.telegramHata.sohbet"), "hata");
                  return;
                }
                const telegramGitti = telegram === "ok";
                bildir(
                  pencere && telegramGitti
                    ? t("ayar.denemeIkisi")
                    : pencere
                      ? t("ayar.denemePencere")
                      : telegramGitti
                        ? t("ayar.denemeTelegram")
                        : t("ayar.denemeYok"),
                  pencere || telegramGitti ? "bilgi" : "hata",
                );
              })();
            }}
          >
            {t("ayar.deneme")}
          </button>
        </div>
        <Anahtar
          secili={a.acilistaKontrol}
          degisti={(v) => void acilisKontroluDegisti(v)}
          baslik={t("ayar.acilistaKontrol")}
          aciklama={otomatik === "gelistirme" ? `${t("ayar.acilistaKontrolAlt")} ${t("ayar.acilistaGelistirme")}` : t("ayar.acilistaKontrolAlt")}
        />
        <Anahtar secili={a.arkaPlan} degisti={(v) => ayarla("arkaPlan", v)} baslik={t("ayar.arkaPlan")} aciklama={t("ayar.arkaPlanAlt")} />
        <Anahtar secili={a.guncellemeDenetle} degisti={(v) => ayarla("guncellemeDenetle", v)} baslik={t("ayar.guncelleme")} aciklama={t("ayar.guncellemeAlt")} />
      </section>

      <section className="panel ayar-bolum">
        <h2>{t("ayar.veri")}</h2>
        <p>{t("ayar.veriAlt")}</p>
        <div className="dugme-izgara">
          <button className="dugme" onClick={() => void aktar(`rvlx-vade-yedek-${gun}.json`, veriYaz(veri), "application/json")}>
            <Download />
            {t("ayar.yedekAl")}
          </button>
          <button className="dugme" onClick={() => dosya.current?.click()}>
            <Upload />
            {t("ayar.yedekYukle")}
          </button>
          <input ref={dosya} type="file" accept=".json,application/json" hidden onChange={(e) => void yedekSecildi(e)} />
          <button className="dugme" onClick={() => void yedekKlasorunuAc()}>
            <FolderOpen />
            {t("ayar.yedekKlasoru")}
          </button>
        </div>
        <div className="dugme-izgara">
          <button
            className="dugme birincil"
            onClick={() =>
              void aktar(
                `${t("csv.dosya")}-${gun}.xlsx`,
                odemelerXlsx(veri, bugun, t),
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
              )
            }
          >
            <FileSpreadsheet />
            {t("xlsx.indir")}
          </button>
          <button
            className="dugme"
            onClick={() =>
              void aktar(
                `${t("csv.gecmisDosya")}-${gun}.xlsx`,
                gecmisXlsx(veri, bugun, t),
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
              )
            }
          >
            <History />
            {t("xlsx.gecmisIndir")}
          </button>
          <button className="dugme" onClick={() => void aktar(`${t("csv.dosya")}-${gun}.csv`, odemelerCsv(veri, bugun, t), "text/csv")}>
            <FileSpreadsheet />
            {t("ayar.csv")}
          </button>
          <button className="dugme" onClick={() => void aktar(`${t("csv.gecmisDosya")}-${gun}.csv`, gecmisCsv(veri, t), "text/csv")}>
            <History />
            {t("ayar.csvGecmis")}
          </button>
        </div>
        <div className="ayar-satir" style={{ alignItems: "flex-start" }}>
          <div className="yazi">
            <strong>{t("ayar.ics")}</strong>
            <span>{t("ayar.icsAlt")}</span>
          </div>
          <button className="dugme birincil" onClick={() => void aktar(`rvlx-vade-${gun}.ics`, takvimIcs(veri, bugun, t), "text/calendar")}>
            <CalendarPlus />
            .ics
          </button>
        </div>
        <div className="dugme-izgara">
          {veri.meta.ornekVeri ? (
            <button className="dugme" onClick={() => setSoru({ tur: "ornekTemizle" })}>
              <Sparkles />
              {t("ayar.ornekTemizle")}
            </button>
          ) : (
            <button className="dugme" onClick={() => setSoru({ tur: "ornekYukle" })}>
              <Sparkles />
              {t("ayar.ornekYukle")}
            </button>
          )}
          <button className="dugme tehlike" onClick={() => setSoru({ tur: "sil" })}>
            <Trash2 />
            {t("ayar.hepsiniSil")}
          </button>
        </div>
      </section>

      <section className="panel ayar-bolum">
        <h2>{t("ayar.hakkinda")}</h2>
        <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
          <img src="/logo.png" alt="" width={48} height={48} />
          <div>
            <strong>RVLX Vade</strong>
            <div className="soluk">{t("ayar.surum", { surum: __SURUM__ })}</div>
          </div>
          <button className="dugme" style={{ marginLeft: "auto" }} onClick={() => void baglantiAc(ARVELX_SITE)}>
            <Globe />
            {t("arvelx.site")}
          </button>
        </div>
        <p style={{ margin: 0, color: "var(--metin-2)" }}>{t("ayar.lisans")}</p>
        <p style={{ margin: 0, color: "var(--metin-2)" }}>{t("ayar.gizlilik")}</p>
        <p style={{ margin: 0, color: "var(--metin-3)", fontSize: 12.5 }}>© 2026 ARVELX</p>
      </section>

      {soru?.tur === "sil" && (
        <OnayKutusu
          mesaj={t("ayar.hepsiniSilOnay")}
          evet={t("ayar.hepsiniSil")}
          tehlikeli
          yazilacak={t("ayar.silKelime")}
          sonuc={(evet) => {
            setSoru(null);
            if (evet) void hepsiniSil();
          }}
        >
          <label style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 12, fontSize: 13 }}>
            <input type="checkbox" checked={silYedek} onChange={(e) => setSilYedek(e.target.checked)} />
            {t("ayar.silYedek")}
          </label>
        </OnayKutusu>
      )}
      {soru?.tur === "ornekYukle" && (
        <OnayKutusu
          mesaj={t("ayar.ornekYukleOnay")}
          evet={t("ayar.ornekYukle")}
          sonuc={(evet) => {
            setSoru(null);
            if (evet) degistir((v) => ornekVeriEkle(v, bugun));
          }}
        />
      )}
      {soru?.tur === "ornekTemizle" && (
        <OnayKutusu
          mesaj={t("ayar.ornekTemizleOnay")}
          evet={t("ayar.ornekTemizle")}
          tehlikeli
          sonuc={(evet) => {
            setSoru(null);
            if (evet) degistirGeriAlinir(ornekVeriTemizle, t("ayar.ornekTemizlendi"));
          }}
        />
      )}
      {soru?.tur === "cikis" && (
        <OnayKutusu
          mesaj={t("ayar.cikisOnay")}
          evet={t("ayar.cikis")}
          sonuc={(evet) => {
            setSoru(null);
            if (evet) void cikisYap();
          }}
        />
      )}
      {soru?.tur === "yukle" && (
        <OnayKutusu
          mesaj={t("ayar.yuklemeOnay", { n: soru.veri.kayitlar.length })}
          evet={t("ayar.yedekYukle")}
          sonuc={(evet) => {
            const s = soru;
            setSoru(null);
            if (!evet) return;
            // Machine-specific choices (sign-in check, background) stay as they are on this PC.
            degistir((v) => ({
              ...s.veri,
              ayarlar: { ...s.veri.ayarlar, acilistaKontrol: v.ayarlar.acilistaKontrol, arkaPlan: v.ayarlar.arkaPlan },
              meta: { ...s.veri.meta, ilkKurulumBitti: true },
            }));
            bildir(s.atlanan > 0 ? t("ayar.yuklendiAtlanan", { n: s.veri.kayitlar.length, atlanan: s.atlanan }) : t("ayar.yuklendi", { n: s.veri.kayitlar.length }));
          }}
        />
      )}
    </>
  );
}
