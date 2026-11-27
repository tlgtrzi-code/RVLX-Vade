/**
 * Premium detail modals ("ön sayfa") for:
 * 1. A specific month's payments (opened from any bar in the 12-month payment flow chart,
 *    the "Bu ay" card, or the "Sonraki ay" card).
 * 2. The 12-month total projection (by month and by subscription record).
 * 3. Contracts ending soon, all active contracts, and upcoming trial/yearly endings.
 */

import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CalendarRange,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileClock,
  Layers,
  Sparkles,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { useMemo, useState } from "react";
import { hareketIndeksi, kayitDurumu } from "../cekirdek/donemler";
import { cevapYaz } from "../cekirdek/islemler";
import { ayOzetiAnahtarla, nakitAkisi, yillikKayitOzeti, type Tutar } from "../cekirdek/ozet";
import { cevir, paraBicimle } from "../cekirdek/para";
import { taahhutDurumu } from "../cekirdek/taahhut";
import { ayAnahtari, ayEkle, gunFarki, parcala, type Gun } from "../cekirdek/tarih";
import type { Kayit, Taahhut } from "../cekirdek/tipler";
import { ayBasligi, donemEtiketi, kalanEtiketi, kategoriRengi, periyotKisa, tutarMetni } from "../arayuz/gorunum";
import { Avatar, Cubuk, Modal, Rozet, Segment } from "../arayuz/ortak";
import { sureBicimle, tarihBicimle } from "../dil";
import { useDepo } from "../durum/Depo";

function KurUyarisiSatir({ tutar }: { tutar: Tutar }) {
  const { t } = useDepo();
  if (tutar.eksikKur.length === 0) return null;
  return (
    <div className="onizleme-kur-uyari">
      <AlertTriangle size={14} />
      <span>{t("kpi.kurEksik", { birimler: tutar.eksikKur.join(", ") })}</span>
    </div>
  );
}

/** 1. Premium modal for a single month's payments ("YYYY-MM"). */
export function AyDetayModali({
  ay,
  kapat,
  aySec,
  kayitAc,
}: {
  ay: string;
  kapat: () => void;
  aySec?: (yeniAy: string) => void;
  kayitAc?: (id: string) => void;
}) {
  const { veri, degistirGeriAlinir, bugun, t } = useDepo();
  const dil = veri.ayarlar.dil;
  const birim = veri.ayarlar.anaPara;
  const para = (n: number) => paraBicimle(n, birim, dil, n < 10_000);

  const buAy = ayAnahtari(bugun);
  const sonrakiAy = ayAnahtari(ayEkle(`${buAy}-01` as Gun, 1));
  const detay = useMemo(() => ayOzetiAnahtarla(veri, ay, bugun), [veri, ay, bugun]);
  const { ozet, donemler: liste, kategoriler } = detay;
  const odenenOran = ozet.toplam.deger > 0 ? ozet.odenen.deger / ozet.toplam.deger : ozet.adet > 0 ? ozet.odenenAdet / ozet.adet : 0;
  const kalanAdet = Math.max(0, ozet.adet - ozet.odenenAdet);

  const ayDegistir = (fark: number) => {
    if (!aySec) return;
    aySec(ayAnahtari(ayEkle(`${ay}-01` as Gun, fark)));
  };

  return (
    <Modal
      genis
      kapat={kapat}
      baslik={
        <div className="onizleme-baslik-satir">
          <span className="onizleme-ikon-kutu">
            <Wallet />
          </span>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <span style={{ textTransform: "capitalize" }}>{ayBasligi(ay, dil)}</span>
              {ay === buAy && <Rozet ton="vurgu">{t("grafik.buAy")}</Rozet>}
              {ay === sonrakiAy && <Rozet ton="iyi">{t("kpi.sonrakiAy")}</Rozet>}
              <Rozet ton="notr">{t("grafik.adet", { n: ozet.adet })}</Rozet>
            </div>
            <p className="onizleme-alt-metin">{t("onizleme.ayAlt")}</p>
          </div>
          {aySec && (
            <div className="onizleme-ay-gezinme">
              <button
                type="button"
                className="dugme kucuk ikon"
                onClick={() => ayDegistir(-1)}
                title={t("onizleme.oncekiAy")}
                aria-label={t("onizleme.oncekiAy")}
              >
                <ChevronLeft />
              </button>
              <button
                type="button"
                className="dugme kucuk ikon"
                onClick={() => ayDegistir(1)}
                title={t("onizleme.sonrakiAy")}
                aria-label={t("onizleme.sonrakiAy")}
              >
                <ChevronRight />
              </button>
            </div>
          )}
        </div>
      }
      altKisim={
        <div className="sag">
          <button className="dugme birincil" onClick={kapat}>
            {t("eylem.kapat")}
          </button>
        </div>
      }
    >
      <div className="onizleme-hero-3">
        <div className="onizleme-metrik vurgu">
          <span className="ust-etiket">
            <Wallet size={14} />
            {t("onizleme.aylikToplam")}
          </span>
          <strong className="deger sayi">{para(ozet.toplam.deger)}</strong>
          <span className="alt-etiket">{t("grafik.adet", { n: ozet.adet })}</span>
        </div>

        <div className="onizleme-metrik iyi">
          <span className="ust-etiket">
            <CheckCircle2 size={14} />
            {t("onizleme.odenenTutar")}
          </span>
          <strong className="deger sayi">{para(ozet.odenen.deger)}</strong>
          <span className="alt-etiket">{t("onizleme.tamamlanan", { odenen: ozet.odenenAdet, toplam: ozet.adet })}</span>
          <div className="onizleme-mini-cubuk">
            <span style={{ width: `${Math.round(odenenOran * 100)}%` }} />
          </div>
        </div>

        <div className="onizleme-metrik bekliyor">
          <span className="ust-etiket">
            <CalendarClock size={14} />
            {t("onizleme.kalanTutar")}
          </span>
          <strong className="deger sayi">{para(ozet.kalan.deger)}</strong>
          <span className="alt-etiket">{t("onizleme.kalanAdet", { n: kalanAdet })}</span>
        </div>
      </div>

      <KurUyarisiSatir tutar={ozet.toplam} />

      {kategoriler.length > 0 && (
        <section className="onizleme-bolum">
          <div className="onizleme-bolum-baslik">
            <h3>{t("onizleme.kategoriDagilimi")}</h3>
          </div>
          <div className="onizleme-kat-cubuk" aria-hidden>
            {kategoriler.map((k) => (
              <span
                key={k.kategori}
                style={{
                  width: `${Math.max(3, k.oran * 100)}%`,
                  background: kategoriRengi(k.kategori),
                }}
                title={`${t(`kategori.${k.kategori}`)}: ${para(k.tutar)}`}
              />
            ))}
          </div>
          <div className="onizleme-kat-cip-liste">
            {kategoriler.map((k) => (
              <span key={k.kategori} className="onizleme-kat-cip">
                <i style={{ background: kategoriRengi(k.kategori) }} />
                <span>{t(`kategori.${k.kategori}`)}</span>
                <strong className="sayi">{para(k.tutar)}</strong>
                <small className="sayi">%{Math.round(k.oran * 100)}</small>
              </span>
            ))}
          </div>
        </section>
      )}

      <section className="onizleme-bolum">
        <div className="onizleme-bolum-baslik">
          <h3>{t("onizleme.odemelerListesi")}</h3>
          <span className="soluk sayi">{t("grafik.adet", { n: liste.length })}</span>
        </div>

        {liste.length === 0 ? (
          <div className="bos-durum">{t("onizleme.bosAy")}</div>
        ) : (
          <div className="onizleme-odeme-listesi">
            {liste.map((d) => {
              const e = donemEtiketi(d, bugun, t, dil);
              const p = parcala(d.tarih);
              const karsilik = d.paraBirimi !== birim ? cevir(d.tutar, d.paraBirimi, birim, veri.ayarlar.kurlar) : null;
              return (
                <div
                  key={`${d.kayit.id}|${d.vade}`}
                  className={`onizleme-odeme-satir${d.durum === "odendi" ? " odendi" : ""}`}
                  onClick={() => {
                    if (kayitAc) {
                      kapat();
                      kayitAc(d.kayit.id);
                    }
                  }}
                  role={kayitAc ? "button" : undefined}
                  tabIndex={kayitAc ? 0 : undefined}
                  onKeyDown={(ev) => {
                    if (ev.key === "Enter" && kayitAc) {
                      kapat();
                      kayitAc(d.kayit.id);
                    }
                  }}
                >
                  <div className="tarih-kutu">
                    <strong>{p.gun}</strong>
                    <span>{tarihBicimle(d.tarih, dil, "ayKisa")}</span>
                  </div>
                  <Avatar ad={d.kayit.ad} renk={d.kayit.renk} />
                  <div className="orta">
                    <div className="bas-satir">
                      <strong>{d.kayit.ad}</strong>
                      <span className="periyot-etiket">{t(`periyot.${d.kayit.periyot}`)}</span>
                    </div>
                    <div className="alt-satir">
                      <span>{t(`kategori.${d.kayit.kategori}`)}</span>
                      {d.kayit.odemeYontemi && <span>· {d.kayit.odemeYontemi}</span>}
                    </div>
                  </div>
                  <Rozet ton={e.ton}>{e.metin}</Rozet>
                  <div className="tutar-kutu">
                    <strong className="sayi">{tutarMetni(d.tutar, d.paraBirimi, dil)}</strong>
                    {karsilik !== null && <span className="karsilik sayi">≈ {para(karsilik)}</span>}
                  </div>
                  {d.durum !== "odendi" && d.kayit.periyot !== "deneme" && (
                    <button
                      type="button"
                      className="dugme kucuk ikon"
                      title={t("onizleme.hemenOdendi")}
                      aria-label={`${d.kayit.ad} · ${t("onizleme.hemenOdendi")}`}
                      onClick={(ev) => {
                        ev.stopPropagation();
                        degistirGeriAlinir(
                          (v) =>
                            cevapYaz(v, d.kayit.id, d.vade, {
                              durum: "odendi",
                              odemeTarihi: bugun,
                              tutar: d.tutar,
                              paraBirimi: d.paraBirimi,
                            }),
                          `${d.kayit.ad} · ${t("durum.odendi")}`,
                        );
                      }}
                    >
                      <CheckCircle2 />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </Modal>
  );
}

/** 2. Premium modal for the "12 aylık toplam" KPI card. */
export function YillikDetayModali({
  kapat,
  ayAc,
  kayitAc,
}: {
  kapat: () => void;
  ayAc: (ay: string) => void;
  kayitAc: (id: string) => void;
}) {
  const { veri, bugun, t } = useDepo();
  const dil = veri.ayarlar.dil;
  const birim = veri.ayarlar.anaPara;
  const para = (n: number) => paraBicimle(n, birim, dil, n < 10_000);
  const [gorunum, setGorunum] = useState<"aylar" | "kayitlar">("aylar");
  const buAy = ayAnahtari(bugun);

  const akis = useMemo(() => nakitAkisi(veri, bugun, 12), [veri, bugun]);
  const yillik = useMemo(() => yillikKayitOzeti(veri, bugun), [veri, bugun]);
  const enYuksekAy = useMemo(
    () => akis.aylar.reduce((m, a) => (!m || a.toplam > m.toplam ? a : m), akis.aylar[0] ?? null),
    [akis.aylar],
  );
  const enBuyukAyTutar = Math.max(1, enYuksekAy?.toplam ?? 1);

  return (
    <Modal
      genis
      kapat={kapat}
      baslik={
        <div className="onizleme-baslik-satir">
          <span className="onizleme-ikon-kutu">
            <CalendarRange />
          </span>
          <div>
            <span>{t("onizleme.yillikBaslik")}</span>
            <p className="onizleme-alt-metin">{t("onizleme.yillikAlt")}</p>
          </div>
        </div>
      }
      altKisim={
        <div className="sag">
          <button className="dugme birincil" onClick={kapat}>
            {t("eylem.kapat")}
          </button>
        </div>
      }
    >
      <div className="onizleme-hero-4">
        <div className="onizleme-metrik vurgu">
          <span className="ust-etiket">
            <CalendarRange size={14} />
            {t("kpi.yillik")}
          </span>
          <strong className="deger sayi">{para(yillik.toplam.deger)}</strong>
          <span className="alt-etiket">
            {t("kpi.buAyAlt", { odenen: para(yillik.odenen.deger), kalan: para(yillik.kalan.deger) })}
          </span>
        </div>

        <div className="onizleme-metrik">
          <span className="ust-etiket">
            <TrendingUp size={14} />
            {t("grafik.aylikOrtalama")}
          </span>
          <strong className="deger sayi">{para(yillik.toplam.deger / 12)}</strong>
          <span className="alt-etiket">{t("kpi.yillikAlt")}</span>
        </div>

        <div className="onizleme-metrik">
          <span className="ust-etiket">
            <Sparkles size={14} />
            {t("onizleme.enYogunAy")}
          </span>
          <strong className="deger sayi">{enYuksekAy ? para(enYuksekAy.toplam) : para(0)}</strong>
          <span className="alt-etiket" style={{ textTransform: "capitalize" }}>
            {enYuksekAy ? ayBasligi(enYuksekAy.ay, dil) : "—"}
          </span>
        </div>

        <div className="onizleme-metrik">
          <span className="ust-etiket">
            <Layers size={14} />
            {t("onizleme.toplamIslem")}
          </span>
          <strong className="deger sayi">{yillik.toplamAdet}</strong>
          <span className="alt-etiket">{t("grafik.adet", { n: yillik.kayitlar.length })}</span>
        </div>
      </div>

      <KurUyarisiSatir tutar={yillik.toplam} />

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <Segment
          etiket={t("onizleme.yillikBaslik")}
          deger={gorunum}
          degisti={setGorunum}
          secenekler={[
            { deger: "aylar", ad: t("onizleme.aylaraGore") },
            { deger: "kayitlar", ad: t("onizleme.kayitlaraGore") },
          ]}
        />
      </div>

      {gorunum === "aylar" ? (
        <div className="onizleme-ay-listesi">
          {akis.aylar.map((a) => {
            const kalan = Math.max(0, a.toplam - a.odenen);
            const oran = a.toplam / enBuyukAyTutar;
            return (
              <div
                key={a.ay}
                className={`onizleme-ay-satir${a.ay === buAy ? " aktif-ay" : ""}`}
                onClick={() => {
                  kapat();
                  ayAc(a.ay);
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(ev) => {
                  if (ev.key === "Enter") {
                    kapat();
                    ayAc(a.ay);
                  }
                }}
              >
                <div className="sol">
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <strong style={{ textTransform: "capitalize" }}>{ayBasligi(a.ay, dil)}</strong>
                    {a.ay === buAy && <Rozet ton="vurgu">{t("grafik.buAy")}</Rozet>}
                    <span className="soluk" style={{ fontSize: 12 }}>
                      {t("grafik.adet", { n: a.adet })}
                    </span>
                  </div>
                  <div className="onizleme-ay-cubuk">
                    {a.odenen > 0 && (
                      <span
                        className="odenen"
                        style={{ width: `${Math.max(2, (a.odenen / enBuyukAyTutar) * 100)}%` }}
                      />
                    )}
                    {kalan > 0 && (
                      <span
                        className="odenecek"
                        style={{ width: `${Math.max(2, (kalan / enBuyukAyTutar) * 100)}%` }}
                      />
                    )}
                    {a.toplam === 0 && <span style={{ width: `${oran * 100}%` }} />}
                  </div>
                </div>
                <div className="sag-tutar">
                  <strong className="sayi">{para(a.toplam)}</strong>
                  <span className="soluk sayi" style={{ fontSize: 11.5 }}>
                    {a.odenen > 0
                      ? t("kpi.buAyAlt", { odenen: para(a.odenen), kalan: para(kalan) })
                      : `${t("grafik.odenecek")}: ${para(kalan)}`}
                  </span>
                </div>
                <ArrowRight size={15} className="soluk" />
              </div>
            );
          })}
        </div>
      ) : (
        <div className="onizleme-odeme-listesi">
          {yillik.kayitlar.map((item) => (
            <div
              key={item.kayit.id}
              className="onizleme-odeme-satir"
              onClick={() => {
                kapat();
                kayitAc(item.kayit.id);
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(ev) => {
                if (ev.key === "Enter") {
                  kapat();
                  kayitAc(item.kayit.id);
                }
              }}
            >
              <Avatar ad={item.kayit.ad} renk={item.kayit.renk} />
              <div className="orta">
                <div className="bas-satir">
                  <strong>{item.kayit.ad}</strong>
                  <span className="periyot-etiket">{t(`periyot.${item.kayit.periyot}`)}</span>
                  <span className="soluk" style={{ fontSize: 12 }}>
                    · {t("grafik.adet", { n: item.adet })}
                  </span>
                </div>
                <div style={{ marginTop: 6 }}>
                  <Cubuk oran={item.oran} ince etiket={item.kayit.ad} />
                </div>
              </div>
              <div className="tutar-kutu">
                <strong className="sayi">{para(item.toplam)}</strong>
                <span className="karsilik sayi">
                  {t("onizleme.yillikPay", { yuzde: Math.round(item.oran * 100) })}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}

/** 3. Premium modal for the "Taahhüdü bitecek" KPI card. */
export function TaahhutDetayModali({
  kapat,
  kayitAc,
}: {
  kapat: () => void;
  kayitAc: (id: string) => void;
}) {
  const { veri, bugun, t } = useDepo();
  const dil = veri.ayarlar.dil;

  const veriler = useMemo(() => {
    const indeks = hareketIndeksi(veri.hareketler);
    const aktifTaahhutler = veri.kayitlar
      .filter((k): k is Kayit & { taahhut: Taahhut } => Boolean(k.taahhut) && (!k.bitis || k.bitis >= bugun))
      .map((kayit) => ({ kayit, durum: taahhutDurumu(kayit.taahhut, bugun) }))
      .filter(({ durum }) => !durum.bitti)
      .sort((a, b) => a.durum.kalanGun - b.durum.kalanGun);

    const kritik = aktifTaahhutler.filter((x) => x.durum.kalanGun <= 60);
    const diger = aktifTaahhutler.filter((x) => x.durum.kalanGun > 60);

    const digerBitisler: { kayit: Kayit; tur: "deneme" | "yillik"; tarih: Gun; kalanGun: number }[] = [];
    for (const k of veri.kayitlar) {
      if (k.bitis && k.bitis < bugun) continue;
      if (k.periyot === "deneme" && k.tarih && k.tarih >= bugun) {
        digerBitisler.push({ kayit: k, tur: "deneme", tarih: k.tarih, kalanGun: gunFarki(bugun, k.tarih) });
      } else if (k.periyot === "yillik") {
        const sonraki = kayitDurumu(k, veri, bugun, indeks).sonraki;
        if (sonraki && gunFarki(bugun, sonraki.tarih) <= 60) {
          digerBitisler.push({ kayit: k, tur: "yillik", tarih: sonraki.tarih, kalanGun: gunFarki(bugun, sonraki.tarih) });
        }
      }
    }
    digerBitisler.sort((a, b) => a.kalanGun - b.kalanGun);

    return { aktifTaahhutler, kritik, diger, digerBitisler };
  }, [veri, bugun]);

  const taahhutKarti = ({ kayit, durum }: { kayit: Kayit & { taahhut: Taahhut }; durum: ReturnType<typeof taahhutDurumu> }) => {
    const e = kalanEtiketi(durum.kalanGun, t);
    const yuzde = Math.round(durum.oran * 100);
    return (
      <div
        key={kayit.id}
        className="onizleme-taahhut-kart"
        onClick={() => {
          kapat();
          kayitAc(kayit.id);
        }}
        role="button"
        tabIndex={0}
        onKeyDown={(ev) => {
          if (ev.key === "Enter") {
            kapat();
            kayitAc(kayit.id);
          }
        }}
      >
        <div className="ust">
          <Avatar ad={kayit.ad} renk={kayit.renk} />
          <div className="orta">
            <strong>{kayit.ad}</strong>
            <span>
              {t(`kategori.${kayit.kategori}`)} · {tutarMetni(kayit.tutar, kayit.paraBirimi, dil)}
              {periyotKisa(kayit, t)}
            </span>
          </div>
          <Rozet ton={durum.kalanGun <= 30 ? e.ton : durum.kalanGun <= 60 ? "uyari" : "notr"}>
            {sureBicimle(durum.kalan, t)}
          </Rozet>
        </div>
        <div className="taahhut-ilerleme-kutu">
          <div className="satir">
            <span>
              {t("onizleme.sozlesmeAraligi", {
                baslangic: tarihBicimle(kayit.taahhut.baslangic, dil),
                bitis: tarihBicimle(kayit.taahhut.bitis, dil),
              })}
            </span>
            <strong className="sayi">%{yuzde}</strong>
          </div>
          <Cubuk
            oran={durum.oran}
            ton={durum.kalanGun <= 30 ? "dikkat" : durum.kalanGun <= 60 ? "uyari" : "taahhut"}
            etiket={t("kart.taahhut")}
          />
        </div>
      </div>
    );
  };

  return (
    <Modal
      genis
      kapat={kapat}
      baslik={
        <div className="onizleme-baslik-satir">
          <span className="onizleme-ikon-kutu">
            <FileClock />
          </span>
          <div>
            <span>{t("onizleme.taahhutBaslik")}</span>
            <p className="onizleme-alt-metin">{t("onizleme.taahhutAlt")}</p>
          </div>
        </div>
      }
      altKisim={
        <div className="sag">
          <button className="dugme birincil" onClick={kapat}>
            {t("eylem.kapat")}
          </button>
        </div>
      }
    >
      <div className="onizleme-hero-3">
        <div className={`onizleme-metrik ${veriler.kritik.length > 0 ? "uyari" : "vurgu"}`}>
          <span className="ust-etiket">
            <FileClock size={14} />
            {t("onizleme.yakindaBiten")}
          </span>
          <strong className="deger sayi">{veriler.kritik.length}</strong>
          <span className="alt-etiket">{t("kpi.taahhutAlt")}</span>
        </div>

        <div className="onizleme-metrik">
          <span className="ust-etiket">
            <Layers size={14} />
            {t("onizleme.aktifTaahhut")}
          </span>
          <strong className="deger sayi">{veriler.aktifTaahhutler.length}</strong>
          <span className="alt-etiket">{t("kart.taahhut")}</span>
        </div>

        <div className="onizleme-metrik">
          <span className="ust-etiket">
            <CalendarClock size={14} />
            {t("onizleme.denemeVeYillik")}
          </span>
          <strong className="deger sayi">{veriler.digerBitisler.length}</strong>
          <span className="alt-etiket">{t("kpi.taahhutAlt")}</span>
        </div>
      </div>

      {veriler.aktifTaahhutler.length === 0 && veriler.digerBitisler.length === 0 ? (
        <div className="bos-durum">{t("onizleme.taahhutBos")}</div>
      ) : (
        <>
          {veriler.kritik.length > 0 && (
            <section className="onizleme-bolum">
              <div className="onizleme-bolum-baslik">
                <h3>{t("onizleme.kritikTaahhutler")}</h3>
                <Rozet ton="uyari">{veriler.kritik.length}</Rozet>
              </div>
              <div className="onizleme-taahhut-liste">{veriler.kritik.map(taahhutKarti)}</div>
            </section>
          )}

          {veriler.diger.length > 0 && (
            <section className="onizleme-bolum">
              <div className="onizleme-bolum-baslik">
                <h3>{t("onizleme.digerTaahhutler")}</h3>
                <span className="soluk sayi">{veriler.diger.length}</span>
              </div>
              <div className="onizleme-taahhut-liste">{veriler.diger.map(taahhutKarti)}</div>
            </section>
          )}

          {veriler.digerBitisler.length > 0 && (
            <section className="onizleme-bolum">
              <div className="onizleme-bolum-baslik">
                <h3>{t("onizleme.yaklasanBitisler")}</h3>
                <span className="soluk sayi">{veriler.digerBitisler.length}</span>
              </div>
              <div className="onizleme-odeme-listesi">
                {veriler.digerBitisler.map((b) => {
                  const e = kalanEtiketi(b.kalanGun, t);
                  const baslik = b.tur === "deneme" ? t("genel.denemeBitis") : t("genel.yenilemeYillik");
                  return (
                    <div
                      key={`${b.kayit.id}-${b.tur}`}
                      className="onizleme-odeme-satir"
                      onClick={() => {
                        kapat();
                        kayitAc(b.kayit.id);
                      }}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(ev) => {
                        if (ev.key === "Enter") {
                          kapat();
                          kayitAc(b.kayit.id);
                        }
                      }}
                    >
                      <Avatar ad={b.kayit.ad} renk={b.kayit.renk} />
                      <div className="orta">
                        <div className="bas-satir">
                          <strong>{b.kayit.ad}</strong>
                          <span className="periyot-etiket">{baslik}</span>
                        </div>
                        <div className="alt-satir">
                          <span>{tarihBicimle(b.tarih, dil, "uzun")}</span>
                        </div>
                      </div>
                      <Rozet ton={e.ton}>{e.metin}</Rozet>
                      <div className="tutar-kutu">
                        <strong className="sayi">{tutarMetni(b.kayit.tutar, b.kayit.paraBirimi, dil)}</strong>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </>
      )}
    </Modal>
  );
}
