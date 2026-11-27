/** Overview: what needs attention now, the next 30 days, what ends soon, and the year ahead. */

import {
  AlertTriangle,
  ArrowUpRight,
  CalendarClock,
  CalendarRange,
  FileClock,
  Info,
  Plus,
  Sparkles,
  Wallet,
} from "lucide-react";
import { useMemo, useState } from "react";
import { hareketIndeksi, kayitDurumu, onayBekleyenler } from "../cekirdek/donemler";
import { ornekVeriEkle, ornekVeriTemizle } from "../cekirdek/ornekVeri";
import {
  ayOzeti,
  nakitAkisi,
  sonrakiAyOzeti,
  taahhutUyariSayisi,
  yaklasanlar,
  yillikProjeksiyon,
  type Tutar,
} from "../cekirdek/ozet";
import { paraBicimle } from "../cekirdek/para";
import { bitisiYaklasanTaahhutler } from "../cekirdek/taahhut";
import { ayAnahtari, gunFarki, parcala, type Gun } from "../cekirdek/tarih";
import type { Kayit } from "../cekirdek/tipler";
import { NakitAkisi } from "../arayuz/grafikler/NakitAkisi";
import { ayBasligi, donemEtiketi, kalanEtiketi, tutarMetni } from "../arayuz/gorunum";
import { Avatar, Cubuk, Rozet } from "../arayuz/ortak";
import { sureBicimle, tarihBicimle } from "../dil";
import { useDepo } from "../durum/Depo";
import { AyDetayModali, TaahhutDetayModali, YillikDetayModali } from "../pencereler/OnizlemeModali";

function KurUyarisi({ tutar }: { tutar: Tutar }) {
  const { t } = useDepo();
  if (tutar.eksikKur.length === 0) return null;
  return (
    <span className="uyari-satir">
      <AlertTriangle />
      {t("kpi.kurEksik", { birimler: tutar.eksikKur.join(", ") })}
    </span>
  );
}

interface Bitis {
  kayit: Kayit;
  tur: "taahhut" | "deneme" | "yillik";
  tarih: Gun;
  kalanGun: number;
  oran?: number;
  metin?: string;
}

type AcikOnizleme = { tur: "ay"; ay: string } | { tur: "yillik" } | { tur: "taahhut" } | null;

export function GenelBakis({
  kayitAc,
  yeniAc,
  onayAc,
}: {
  kayitAc: (id: string) => void;
  yeniAc: () => void;
  onayAc: () => void;
}) {
  const { veri, degistir, degistirGeriAlinir, bugun, t } = useDepo();
  const dil = veri.ayarlar.dil;
  const birim = veri.ayarlar.anaPara;
  const para = (n: number) => paraBicimle(n, birim, dil, n < 10_000);
  const [onizleme, setOnizleme] = useState<AcikOnizleme>(null);

  const hesap = useMemo(() => {
    const indeks = hareketIndeksi(veri.hareketler);
    const bitisler: Bitis[] = [];
    for (const { kayit, durum } of bitisiYaklasanTaahhutler(veri, bugun, 120)) {
      bitisler.push({
        kayit,
        tur: "taahhut",
        tarih: kayit.taahhut!.bitis,
        kalanGun: durum.kalanGun,
        oran: durum.oran,
        metin: sureBicimle(durum.kalan, t),
      });
    }
    for (const k of veri.kayitlar) {
      if (k.bitis && k.bitis < bugun) continue;
      if (k.periyot === "deneme" && k.tarih && k.tarih >= bugun) {
        bitisler.push({ kayit: k, tur: "deneme", tarih: k.tarih, kalanGun: gunFarki(bugun, k.tarih) });
      }
      if (k.periyot === "yillik") {
        const sonraki = kayitDurumu(k, veri, bugun, indeks).sonraki;
        if (sonraki && gunFarki(bugun, sonraki.tarih) <= 60) {
          bitisler.push({ kayit: k, tur: "yillik", tarih: sonraki.tarih, kalanGun: gunFarki(bugun, sonraki.tarih) });
        }
      }
    }
    bitisler.sort((a, b) => a.kalanGun - b.kalanGun);
    return {
      bekleyen: onayBekleyenler(veri, bugun),
      ay: ayOzeti(veri, bugun),
      sonrakiAy: sonrakiAyOzeti(veri, bugun),
      yil: yillikProjeksiyon(veri, bugun),
      taahhut: taahhutUyariSayisi(veri, bugun, 60),
      siradaki: yaklasanlar(veri, bugun, 30),
      bitisler,
      akis: nakitAkisi(veri, bugun),
    };
  }, [veri, bugun, t]);

  if (veri.kayitlar.length === 0) {
    return (
      <div className="panel bos-buyuk">
        <CalendarClock className="buyuk" />
        <h2>{t("genel.bosBaslik")}</h2>
        <p>{t("genel.bosMetin")}</p>
        <div style={{ display: "flex", gap: 10, marginTop: 6 }}>
          <button className="dugme birincil" onClick={yeniAc}>
            <Plus />
            {t("eylem.yeni")}
          </button>
          <button className="dugme" onClick={() => degistir((v) => ornekVeriEkle(v, bugun))}>
            <Sparkles />
            {t("genel.bosOrnek")}
          </button>
        </div>
      </div>
    );
  }

  const { ay, sonrakiAy } = hesap;
  const buAyAnahtar = ayAnahtari(bugun);
  const odenenOran = ay.toplam.deger > 0 ? ay.odenen.deger / ay.toplam.deger : 0;

  return (
    <>
      {veri.meta.ornekVeri && (
        <div className="serit bilgi">
          <Info />
          <div className="metin">{t("genel.ornekBanner")}</div>
          <button className="dugme kucuk" onClick={() => degistirGeriAlinir(ornekVeriTemizle, t("ayar.ornekTemizlendi"))}>
            {t("genel.ornekTemizle")}
          </button>
        </div>
      )}

      {hesap.bekleyen.length > 0 && (
        <div className="serit kritik">
          <AlertTriangle />
          <div className="metin">
            <strong>{t("genel.onayBanner", { n: hesap.bekleyen.length })}</strong>
            <span className="soluk">{t("genel.onayBannerAlt")}</span>
          </div>
          <button className="dugme birincil" onClick={onayAc}>
            {t("genel.onayla")}
          </button>
        </div>
      )}

      <div className="kpi-satir">
        <div
          className="panel kpi tiklanir"
          role="button"
          tabIndex={0}
          onClick={() => setOnizleme({ tur: "ay", ay: buAyAnahtar })}
          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setOnizleme({ tur: "ay", ay: buAyAnahtar })}
        >
          <span className="etiket">
            <Wallet />
            {t("kpi.buAy")}
            <ArrowUpRight className="kpi-ok" />
          </span>
          <span className="deger sayi">{para(ay.toplam.deger)}</span>
          <span className="alt sayi">{t("kpi.buAyAlt", { odenen: para(ay.odenen.deger), kalan: para(ay.kalan.deger) })}</span>
          <div
            className="kpi-cubuk"
            role="progressbar"
            aria-valuenow={Math.round(odenenOran * 100)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={t("grafik.odenen")}
          >
            <span style={{ width: `${odenenOran * 100}%` }} />
          </div>
          <KurUyarisi tutar={ay.toplam} />
        </div>

        <div
          className="panel kpi tiklanir"
          role="button"
          tabIndex={0}
          onClick={() => setOnizleme({ tur: "ay", ay: sonrakiAy.ay })}
          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setOnizleme({ tur: "ay", ay: sonrakiAy.ay })}
        >
          <span className="etiket">
            <CalendarClock />
            {t("kpi.sonrakiAy")}
            <ArrowUpRight className="kpi-ok" />
          </span>
          <span className="deger sayi">{para(sonrakiAy.toplam.deger)}</span>
          <span className="alt" style={{ textTransform: "capitalize" }}>
            {t("kpi.sonrakiAyAlt", { ay: ayBasligi(sonrakiAy.ay, dil), n: sonrakiAy.adet })}
          </span>
          <KurUyarisi tutar={sonrakiAy.toplam} />
        </div>

        <div
          className="panel kpi tiklanir"
          role="button"
          tabIndex={0}
          onClick={() => setOnizleme({ tur: "yillik" })}
          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setOnizleme({ tur: "yillik" })}
        >
          <span className="etiket">
            <CalendarRange />
            {t("kpi.yillik")}
            <ArrowUpRight className="kpi-ok" />
          </span>
          <span className="deger sayi">{para(hesap.yil.deger)}</span>
          <span className="alt">{t("kpi.yillikAlt")}</span>
          <KurUyarisi tutar={hesap.yil} />
        </div>

        <div
          className="panel kpi tiklanir"
          role="button"
          tabIndex={0}
          onClick={() => setOnizleme({ tur: "taahhut" })}
          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setOnizleme({ tur: "taahhut" })}
        >
          <span className="etiket">
            <FileClock />
            {t("kpi.taahhut")}
            <ArrowUpRight className="kpi-ok" />
          </span>
          <span className="deger sayi">{hesap.taahhut}</span>
          <span className="alt">{t("kpi.taahhutAlt")}</span>
        </div>
      </div>

      <div className="izgara-3-2">
        <section className="panel">
          <div className="panel-ust">
            <div>
              <h2>{t("genel.siradaki")}</h2>
            </div>
          </div>
          <div className="panel-govde">
            {hesap.siradaki.length === 0 ? (
              <div className="bos-durum">{t("genel.siradakiBos")}</div>
            ) : (
              <div className="liste">
                {hesap.siradaki.slice(0, 12).map((d) => {
                  const e = donemEtiketi(d, bugun, t, dil);
                  const p = parcala(d.tarih);
                  return (
                    <div
                      key={`${d.kayit.id}|${d.vade}`}
                      className="liste-oge"
                      onClick={() => kayitAc(d.kayit.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(ev) => ev.key === "Enter" && kayitAc(d.kayit.id)}
                    >
                      <div className="tarih-kutu">
                        <strong>{p.gun}</strong>
                        <span>{tarihBicimle(d.tarih, dil, "ayKisa")}</span>
                      </div>
                      <Avatar ad={d.kayit.ad} renk={d.kayit.renk} kucuk />
                      <div className="orta">
                        <strong>{d.kayit.ad}</strong>
                        <span>{t(`kategori.${d.kayit.kategori}`)}</span>
                      </div>
                      <Rozet ton={e.ton}>{e.metin}</Rozet>
                      <span className="tutar sayi">{tutarMetni(d.tutar, d.paraBirimi, dil)}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        <section className="panel">
          <div className="panel-ust">
            <div>
              <h2>{t("genel.bitisler")}</h2>
              <p>{t("genel.bitislerAlt")}</p>
            </div>
          </div>
          <div className="panel-govde">
            {hesap.bitisler.length === 0 ? (
              <div className="bos-durum">{t("genel.bitislerBos")}</div>
            ) : (
              <div className="liste">
                {hesap.bitisler.slice(0, 8).map((b) => {
                  const e = kalanEtiketi(b.kalanGun, t);
                  const baslik =
                    b.tur === "taahhut"
                      ? t("genel.taahhutBitis")
                      : b.tur === "deneme"
                        ? t("genel.denemeBitis")
                        : t("genel.yenilemeYillik");
                  return (
                    <div
                      key={`${b.kayit.id}-${b.tur}`}
                      className="liste-oge"
                      onClick={() => kayitAc(b.kayit.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(ev) => ev.key === "Enter" && kayitAc(b.kayit.id)}
                    >
                      <Avatar ad={b.kayit.ad} renk={b.kayit.renk} kucuk />
                      <div className="orta">
                        <strong>{b.kayit.ad}</strong>
                        <span>
                          {baslik} · {tarihBicimle(b.tarih, dil)}
                          {b.metin ? ` · ${b.metin}` : ""}
                        </span>
                        {b.oran !== undefined && (
                          <div style={{ marginTop: 6 }}>
                            <Cubuk oran={b.oran} ince ton="taahhut" etiket={t("kart.taahhut")} />
                          </div>
                        )}
                      </div>
                      <Rozet ton={b.tur === "taahhut" && b.kalanGun > 30 ? "notr" : e.ton}>{e.metin}</Rozet>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>

      <section className="panel">
        <div className="panel-ust">
          <div>
            <h2>{t("genel.akis")}</h2>
            <p>{t("grafik.akisAlt")}</p>
          </div>
        </div>
        <div className="panel-govde">
          <NakitAkisi aylar={hesap.akis.aylar} yukseklik={235} kayitAc={kayitAc} />
        </div>
      </section>

      {onizleme?.tur === "ay" && (
        <AyDetayModali
          ay={onizleme.ay}
          kapat={() => setOnizleme(null)}
          aySec={(yeniAy) => setOnizleme({ tur: "ay", ay: yeniAy })}
          kayitAc={kayitAc}
        />
      )}
      {onizleme?.tur === "yillik" && (
        <YillikDetayModali
          kapat={() => setOnizleme(null)}
          ayAc={(secilenAy) => setOnizleme({ tur: "ay", ay: secilenAy })}
          kayitAc={kayitAc}
        />
      )}
      {onizleme?.tur === "taahhut" && (
        <TaahhutDetayModali
          kapat={() => setOnizleme(null)}
          kayitAc={kayitAc}
        />
      )}
    </>
  );
}
