/**
 * Premium 12-month Contract & Payment Timeline ("Taahhüt ve ödeme çizelgesi"):
 * - Filterable by All / With Contract / Yearly & Trial
 * - Rich left record cards with avatar, price/period, and remaining contract badge
 * - Alternating month columns with year markers and a "Bugün" pill header
 * - Gradient contract duration bands with diamond end-markers and inline end-date badges
 * - Haloed next-payment nodes, paid ring indicators, and rich hover tooltips
 */

import { useMemo, useState, type MouseEvent } from "react";
import { donemler, hareketIndeksi, kayitAktif, kayitDurumu, type Donem } from "../../cekirdek/donemler";
import { paraBicimle } from "../../cekirdek/para";
import { taahhutDurumu, type TaahhutDurumu } from "../../cekirdek/taahhut";
import { ayEkle, ayinIlkGunu, gunEkle, gunFarki, type Gun } from "../../cekirdek/tarih";
import type { Kayit } from "../../cekirdek/tipler";
import { sureBicimle, tarihBicimle } from "../../dil";
import { useDepo } from "../../durum/Depo";
import { ayBasligi, basHarf, donemEtiketi, periyotKisa, periyotMetni, tutarMetni } from "../gorunum";
import { Segment } from "../ortak";
import { Balon, useGenislik, type BalonDurumu } from "./ortak";

const SATIR = 54;
const ETIKET_GENISLIK = 236;
const UST = 44;

type Filtre = "tumu" | "taahhut" | "yillik";

interface CizelgeSatiri {
  kayit: Kayit;
  sonrakiTarih: Gun;
  sonrakiVade?: Gun;
  noktalar: Donem[];
  taahhutDurum: TaahhutDurumu | null;
}

export function Cizelge({ kayitAc }: { kayitAc?: (id: string) => void }) {
  const { veri, bugun, t } = useDepo();
  const dil = veri.ayarlar.dil;
  const [ref, genislik] = useGenislik<HTMLDivElement>();
  const [balon, setBalon] = useState<BalonDurumu | null>(null);
  const [vurguId, setVurguId] = useState<string | null>(null);
  const [filtre, setFiltre] = useState<Filtre>("tumu");
  const son = gunEkle(ayEkle(bugun, 12), -1);

  const tumSatirlar = useMemo<CizelgeSatiri[]>(() => {
    const indeks = hareketIndeksi(veri.hareketler);
    const tumu = donemler(veri, bugun, son, bugun).filter((d) => d.durum !== "yok");
    return veri.kayitlar
      .filter((k) => kayitAktif(k, veri, bugun, indeks))
      .map((kayit) => {
        const durum = kayitDurumu(kayit, veri, bugun, indeks);
        const taahhutDurum =
          kayit.taahhut && kayit.taahhut.bitis >= bugun ? taahhutDurumu(kayit.taahhut, bugun) : null;
        return {
          kayit,
          sonrakiTarih: durum.sonraki?.tarih ?? ("9999-12-31" as Gun),
          sonrakiVade: durum.sonraki?.vade,
          noktalar: tumu.filter((d) => d.kayit.id === kayit.id),
          taahhutDurum,
        };
      })
      .sort((a, b) =>
        a.sonrakiTarih < b.sonrakiTarih
          ? -1
          : a.sonrakiTarih > b.sonrakiTarih
            ? 1
            : a.kayit.ad.localeCompare(b.kayit.ad, "tr"),
      );
  }, [veri, bugun, son]);

  const taahhutSayisi = useMemo(() => tumSatirlar.filter((s) => s.taahhutDurum !== null).length, [tumSatirlar]);
  const yillikSayisi = useMemo(
    () => tumSatirlar.filter((s) => s.kayit.periyot === "yillik" || s.kayit.periyot === "deneme" || s.kayit.periyot === "tek").length,
    [tumSatirlar],
  );

  const satirlar = useMemo(() => {
    if (filtre === "taahhut") return tumSatirlar.filter((s) => s.taahhutDurum !== null);
    if (filtre === "yillik")
      return tumSatirlar.filter(
        (s) => s.kayit.periyot === "yillik" || s.kayit.periyot === "deneme" || s.kayit.periyot === "tek",
      );
    return tumSatirlar;
  }, [tumSatirlar, filtre]);

  if (tumSatirlar.length === 0) return <div className="bos-durum">{t("grafik.bos")}</div>;

  const cizimGenislik = Math.max(0, genislik - ETIKET_GENISLIK - 14);
  const toplamGun = Math.max(1, gunFarki(bugun, son));
  const x = (g: Gun) =>
    ETIKET_GENISLIK + (Math.min(toplamGun, Math.max(0, gunFarki(bugun, g))) / toplamGun) * cizimGenislik;
  const yukseklik = UST + satirlar.length * SATIR + 12;

  const ayBollari = Array.from({ length: 13 }, (_, i) => ayinIlkGunu(ayEkle(bugun, i))).filter(
    (g) => g > bugun && g <= son,
  );
  const sutunSinirlari: Gun[] = [bugun, ...ayBollari, son];

  const noktaBalonu = (e: MouseEvent, d: Donem, siradakiMi: boolean) => {
    const et = donemEtiketi(d, bugun, t, dil);
    setBalon({
      x: e.clientX,
      y: e.clientY,
      icerik: (
        <>
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
            <i style={{ width: 9, height: 9, borderRadius: "50%", background: d.kayit.renk }} />
            <strong style={{ margin: 0 }}>{d.kayit.ad}</strong>
          </div>
          <div className="satir">
            <span>{t(`kategori.${d.kayit.kategori}`)}</span>
            <span>{siradakiMi ? t("cizelge.siradakiOdeme") : periyotMetni(d.kayit, t)}</span>
          </div>
          <div className="satir">
            <span>{tarihBicimle(d.tarih, dil, "uzun")}</span>
          </div>
          <div className="satir" style={{ marginTop: 4 }}>
            <span>{et.metin}</span>
            <strong className="sayi">{paraBicimle(d.tutar, d.paraBirimi, dil)}</strong>
          </div>
        </>
      ),
    });
  };

  const bitisBalonu = (e: MouseEvent, k: Kayit, metin: string, g: Gun, td?: TaahhutDurumu | null) =>
    setBalon({
      x: e.clientX,
      y: e.clientY,
      icerik: (
        <>
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
            <i style={{ width: 9, height: 9, borderRadius: "50%", background: k.renk }} />
            <strong style={{ margin: 0 }}>{k.ad}</strong>
          </div>
          <div className="satir">
            <span>{metin}</span>
            <strong className="sayi">{tarihBicimle(g, dil)}</strong>
          </div>
          {td && k.taahhut && (
            <>
              <div className="satir">
                <span>{t("form.taahhutBas")}</span>
                <span className="sayi">{tarihBicimle(k.taahhut.baslangic, dil)}</span>
              </div>
              <div className="satir" style={{ marginTop: 3 }}>
                <span>%{Math.round(td.oran * 100)}</span>
                <strong>{sureBicimle(td.kalan, t)}</strong>
              </div>
            </>
          )}
        </>
      ),
    });

  return (
    <div ref={ref} className="cizelge-kapsayici" style={{ position: "relative" }}>
      <div className="cizelge-ust">
        <Segment<Filtre>
          etiket={t("grafik.cizelge")}
          deger={filtre}
          degisti={setFiltre}
          secenekler={[
            { deger: "tumu", ad: t("cizelge.filtreTumu", { n: tumSatirlar.length }) },
            { deger: "taahhut", ad: t("cizelge.filtreTaahhut", { n: taahhutSayisi }) },
            { deger: "yillik", ad: t("cizelge.filtreYillik", { n: yillikSayisi }) },
          ]}
        />
        <div className="cizelge-lejant">
          <span>
            <i className="nokta-siradaki" />
            {t("cizelge.siradakiOdeme")}
          </span>
          <span>
            <i className="nokta-planli" />
            {t("cizelge.planlanan")}
          </span>
          <span>
            <i className="nokta-odenen" />
            {t("grafik.odenen")}
          </span>
          <span>
            <i className="bant-taahhut" />
            {t("cizelge.taahhutBandi")}
          </span>
          <span>
            <i className="isaret-bitis" />
            {t("cizelge.bitisIsareti")}
          </span>
        </div>
      </div>

      {satirlar.length === 0 ? (
        <div className="bos-durum">{t("liste.bos")}</div>
      ) : (
        genislik > 0 && (
          <svg
            className="grafik cizelge-svg"
            width={genislik}
            height={yukseklik}
            role="img"
            aria-label={t("grafik.cizelge")}
            onMouseLeave={() => {
              setBalon(null);
              setVurguId(null);
            }}
          >
            <defs>
              <linearGradient id="cizelge-taahhut-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="var(--seri-7)" stopOpacity="0.34" />
                <stop offset="100%" stopColor="var(--vurgu)" stopOpacity="0.46" />
              </linearGradient>
              <linearGradient id="cizelge-uyari-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="var(--uyari)" stopOpacity="0.28" />
                <stop offset="100%" stopColor="var(--dikkat)" stopOpacity="0.48" />
              </linearGradient>
            </defs>

            {/* Top header bar background */}
            <rect
              x={0}
              y={0}
              width={genislik}
              height={UST - 8}
              rx={9}
              fill="var(--yuzey-2)"
            />

            {/* Alternating vertical month columns and month labels */}
            {sutunSinirlari.slice(0, -1).map((basGun, idx) => {
              const bitGun = sutunSinirlari[idx + 1]!;
              const x1 = x(basGun);
              const x2 = x(bitGun);
              const sutunGen = Math.max(0, x2 - x1);
              const yeniYil = idx > 0 && basGun.slice(5, 7) === "01";
              return (
                <g key={basGun}>
                  {idx % 2 === 1 && (
                    <rect
                      x={x1}
                      y={UST - 4}
                      width={sutunGen}
                      height={yukseklik - UST}
                      fill="var(--yuzey-2)"
                      opacity={0.35}
                    />
                  )}
                  {idx > 0 && (
                    <line
                      className={yeniYil ? "yil-ayrac" : "izgara"}
                      x1={x1}
                      x2={x1}
                      y1={6}
                      y2={yukseklik - 4}
                    />
                  )}
                  {sutunGen >= 28 && (
                    <text
                      x={x1 + 7}
                      y={22}
                      style={{
                        fill: yeniYil ? "var(--vurgu)" : "var(--metin-2)",
                        fontWeight: yeniYil || idx === 0 ? 700 : 600,
                        fontSize: 11,
                      }}
                    >
                      {ayBasligi(basGun.slice(0, 7), dil, true)}
                      {yeniYil ? ` '${basGun.slice(2, 4)}` : ""}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Today marker pill & vertical accent line */}
            <rect
              x={ETIKET_GENISLIK - 52}
              y={8}
              width={48}
              height={20}
              rx={6}
              fill="var(--vurgu-zayif)"
            />
            <text
              x={ETIKET_GENISLIK - 28}
              y={22}
              textAnchor="middle"
              style={{ fill: "var(--vurgu)", fontWeight: 700, fontSize: 11 }}
            >
              {t("takvim.bugun")}
            </text>
            <line
              className="bugun-cizgi"
              x1={ETIKET_GENISLIK}
              x2={ETIKET_GENISLIK}
              y1={6}
              y2={yukseklik - 4}
            />

            {/* Rows */}
            {satirlar.map(({ kayit, noktalar, sonrakiVade, taahhutDurum }, i) => {
              const orta = UST + i * SATIR + SATIR / 2;
              const taahhut = kayit.taahhut && kayit.taahhut.bitis >= bugun ? kayit.taahhut : null;
              const denemeSonu =
                kayit.periyot === "deneme" && kayit.tarih && kayit.tarih <= son ? kayit.tarih : null;
              const aktif = vurguId === kayit.id;
              const yakindaBitiyor = taahhutDurum && taahhutDurum.kalanGun <= 45;

              const ilkNokta = noktalar[0];
              const sonNokta = noktalar[noktalar.length - 1];

              return (
                <g
                  key={kayit.id}
                  onMouseEnter={() => setVurguId(kayit.id)}
                  style={{ cursor: kayitAc ? "pointer" : "default" }}
                >
                  {/* Row background card */}
                  <rect
                    x={2}
                    y={orta - SATIR / 2 + 2}
                    width={genislik - 4}
                    height={SATIR - 4}
                    rx={10}
                    fill={aktif ? "var(--yuzey-2)" : i % 2 === 1 ? "var(--yuzey-2)" : "transparent"}
                    opacity={aktif ? 0.95 : 0.35}
                    stroke={aktif ? "var(--cizgi-guclu)" : "transparent"}
                    strokeWidth={1}
                    onClick={() => kayitAc?.(kayit.id)}
                  />

                  {/* Left column rich label card */}
                  <foreignObject x={6} y={orta - 22} width={ETIKET_GENISLIK - 16} height={44}>
                    <button
                      type="button"
                      className="cizelge-etiket-kart"
                      onClick={() => kayitAc?.(kayit.id)}
                    >
                      <span className="cizelge-avatar" style={{ background: kayit.renk }}>
                        {basHarf(kayit.ad)}
                      </span>
                      <span className="cizelge-etiket-metin">
                        <strong>{kayit.ad}</strong>
                        <small className="sayi">
                          {tutarMetni(kayit.tutar, kayit.paraBirimi, dil)}
                          {periyotKisa(kayit, t)}
                          {taahhutDurum && (
                            <span className={`cizelge-taahhut-cip${yakindaBitiyor ? " uyari" : ""}`}>
                              {sureBicimle(taahhutDurum.kalan, t)}
                            </span>
                          )}
                        </small>
                      </span>
                    </button>
                  </foreignObject>

                  {/* Subtle horizontal track guide line connecting payment dots */}
                  {ilkNokta && sonNokta && noktalar.length > 1 && (
                    <line
                      x1={ETIKET_GENISLIK}
                      x2={x(sonNokta.tarih)}
                      y1={orta}
                      y2={orta}
                      stroke={kayit.renk}
                      strokeWidth={1.5}
                      strokeDasharray="2 4"
                      opacity={aktif ? 0.45 : 0.22}
                    />
                  )}

                  {/* Contract duration band + diamond end flag */}
                  {taahhut && (
                    <g
                      onClick={() => kayitAc?.(kayit.id)}
                      onMouseMove={(e) =>
                        bitisBalonu(e, kayit, t("genel.taahhutBitis"), taahhut.bitis, taahhutDurum)
                      }
                    >
                      {(() => {
                        const basX = x(taahhut.baslangic > bugun ? taahhut.baslangic : bugun);
                        const bitX = x(taahhut.bitis);
                        const gen = Math.max(6, bitX - basX);
                        const renk = yakindaBitiyor ? "var(--dikkat)" : "var(--seri-7)";
                        return (
                          <>
                            <rect
                              x={basX}
                              y={orta - 9}
                              width={gen}
                              height={18}
                              rx={9}
                              fill={yakindaBitiyor ? "url(#cizelge-uyari-grad)" : "url(#cizelge-taahhut-grad)"}
                              stroke={renk}
                              strokeOpacity={0.55}
                              strokeWidth={1}
                            />
                            {taahhut.bitis <= son && (
                              <>
                                <line
                                  x1={bitX}
                                  x2={bitX}
                                  y1={orta - 15}
                                  y2={orta + 15}
                                  stroke={renk}
                                  strokeWidth={2.5}
                                  strokeLinecap="round"
                                />
                                <polygon
                                  points={`${bitX},${orta - 19} ${bitX + 5},${orta - 14} ${bitX},${orta - 9} ${bitX - 5},${orta - 14}`}
                                  fill={renk}
                                />
                                {bitX + 56 < genislik && (
                                  <text
                                    x={bitX + 7}
                                    y={orta - 10}
                                    style={{
                                      fill: yakindaBitiyor ? "var(--dikkat-metin)" : "var(--metin-2)",
                                      fontSize: 10,
                                      fontWeight: 700,
                                    }}
                                  >
                                    {tarihBicimle(taahhut.bitis, dil, "gunAy")}
                                  </text>
                                )}
                              </>
                            )}
                          </>
                        );
                      })()}
                    </g>
                  )}

                  {/* Free trial end marker */}
                  {denemeSonu && (
                    <g
                      onClick={() => kayitAc?.(kayit.id)}
                      onMouseMove={(e) => bitisBalonu(e, kayit, t("genel.denemeBitis"), denemeSonu)}
                    >
                      {(() => {
                        const bitX = x(denemeSonu);
                        return (
                          <>
                            <line
                              x1={bitX}
                              x2={bitX}
                              y1={orta - 15}
                              y2={orta + 15}
                              stroke="var(--dikkat)"
                              strokeWidth={2.5}
                              strokeLinecap="round"
                            />
                            <polygon
                              points={`${bitX},${orta - 19} ${bitX + 5},${orta - 14} ${bitX},${orta - 9} ${bitX - 5},${orta - 14}`}
                              fill="var(--dikkat)"
                            />
                          </>
                        );
                      })()}
                    </g>
                  )}

                  {/* Payment due nodes */}
                  {noktalar.map((d) => {
                    const odendi = d.durum === "odendi";
                    const siradakiMi = !odendi && sonrakiVade === d.vade;
                    const cx = x(d.tarih);
                    return (
                      <g
                        key={d.vade}
                        onClick={() => kayitAc?.(kayit.id)}
                        onMouseMove={(e) => noktaBalonu(e, d, siradakiMi)}
                      >
                        {siradakiMi && (
                          <circle
                            cx={cx}
                            cy={orta}
                            r={aktif ? 11 : 9.5}
                            fill={kayit.renk}
                            opacity={0.24}
                          />
                        )}
                        <circle
                          cx={cx}
                          cy={orta}
                          r={siradakiMi ? 6.2 : odendi ? 5.5 : 5}
                          fill={odendi ? "var(--yuzey)" : kayit.renk}
                          stroke={odendi ? "var(--iyi)" : "var(--yuzey)"}
                          strokeWidth={2.2}
                        />
                        {odendi && (
                          <circle
                            cx={cx}
                            cy={orta}
                            r={2.2}
                            fill="var(--iyi)"
                          />
                        )}
                      </g>
                    );
                  })}
                </g>
              );
            })}
          </svg>
        )
      )}
      <Balon durum={balon} />
    </div>
  );
}
