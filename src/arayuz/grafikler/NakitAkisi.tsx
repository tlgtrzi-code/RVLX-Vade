/**
 * 12-month payment flow: one stacked column per month (paid / still to pay).
 * Every column shows its total amount in TL above the bar, and clicking any column (or table row)
 * opens the premium monthly payments modal for that month.
 */

import { useState } from "react";
import type { AyCubugu } from "../../cekirdek/ozet";
import { kisaParaBicimle, paraBicimle } from "../../cekirdek/para";
import { ayAnahtari } from "../../cekirdek/tarih";
import type { ParaBirimi } from "../../cekirdek/tipler";
import { useDepo } from "../../durum/Depo";
import { AyDetayModali } from "../../pencereler/OnizlemeModali";
import { ayBasligi } from "../gorunum";
import { Balon, guzelOlcek, useGenislik, type BalonDurumu } from "./ortak";

const RENK_ODENEN = "var(--seri-3)";
const RENK_ODENECEK = "var(--seri-1)";

/** Formats the bar-top total price clearly in TL (or active main currency). */
function mumUstFiyati(tutar: number, birim: ParaBirimi, dil: "tr" | "en", dar: boolean): string {
  if (dar) return kisaParaBicimle(tutar, birim, dil);
  if (birim === "TRY" && dil === "tr") {
    return `${Math.round(tutar).toLocaleString("tr-TR")} TL`;
  }
  return paraBicimle(tutar, birim, dil, false);
}

export function NakitAkisi({
  aylar,
  yukseklik = 240,
  tablo = false,
  kayitAc,
}: {
  aylar: AyCubugu[];
  yukseklik?: number;
  tablo?: boolean;
  kayitAc?: (id: string) => void;
}) {
  const { veri, bugun, t } = useDepo();
  const dil = veri.ayarlar.dil;
  const birim = veri.ayarlar.anaPara;
  const [ref, genislik] = useGenislik<HTMLDivElement>();
  const [balon, setBalon] = useState<BalonDurumu | null>(null);
  const [vurgu, setVurgu] = useState<string | null>(null);
  const [seciliAy, setSeciliAy] = useState<string | null>(null);
  const buAy = ayAnahtari(bugun);

  if (tablo) {
    return (
      <>
        <div className="tablo-kap">
          <table className="tablo">
            <thead>
              <tr>
                <th>{t("grafik.ay")}</th>
                <th className="sag">{t("grafik.odenen")}</th>
                <th className="sag">{t("grafik.odenecek")}</th>
                <th className="sag">{t("grafik.toplam")}</th>
              </tr>
            </thead>
            <tbody>
              {aylar.map((a) => (
                <tr
                  key={a.ay}
                  onClick={() => setSeciliAy(a.ay)}
                  title={t("kpi.detayAc")}
                >
                  <td style={{ textTransform: "capitalize", fontWeight: a.ay === buAy ? 700 : 500 }}>
                    {ayBasligi(a.ay, dil)}
                  </td>
                  <td className="sag sayi">{paraBicimle(a.odenen, birim, dil)}</td>
                  <td className="sag sayi">{paraBicimle(a.toplam - a.odenen, birim, dil)}</td>
                  <td className="sag sayi">
                    <strong>{paraBicimle(a.toplam, birim, dil)}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {seciliAy && (
          <AyDetayModali
            ay={seciliAy}
            kapat={() => setSeciliAy(null)}
            aySec={setSeciliAy}
            kayitAc={kayitAc}
          />
        )}
      </>
    );
  }

  const solBosluk = 58;
  const altBosluk = 42;
  const ustBosluk = 36;
  const cizimY = yukseklik - altBosluk - ustBosluk;
  const enBuyuk = Math.max(0, ...aylar.map((a) => a.toplam));
  const { ust, aralik } = guzelOlcek(enBuyuk);
  const sutun = genislik > 0 ? (genislik - solBosluk) / aylar.length : 0;
  const cubukGenislik = Math.max(10, Math.min(42, sutun * 0.56));
  const y = (d: number) => ustBosluk + cizimY - (d / ust) * cizimY;
  const darSutun = sutun > 0 && sutun < 54;

  return (
    <div ref={ref} style={{ position: "relative" }}>
      <div className="lejant" style={{ marginBottom: 8 }}>
        <span>
          <i style={{ background: RENK_ODENEN }} />
          {t("grafik.odenen")}
        </span>
        <span>
          <i style={{ background: RENK_ODENECEK }} />
          {t("grafik.odenecek")}
        </span>
        <span className="soluk" style={{ marginLeft: "auto", fontSize: 12 }}>
          {t("kpi.detayAc")}
        </span>
      </div>
      {genislik > 0 && (
        <svg
          className="grafik"
          width={genislik}
          height={yukseklik}
          role="img"
          aria-label={t("grafik.akis")}
          onMouseLeave={() => (setBalon(null), setVurgu(null))}
        >
          {Array.from({ length: Math.round(ust / aralik) + 1 }, (_, i) => i * aralik).map((d) => (
            <g key={d}>
              <line className={d === 0 ? "taban" : "izgara"} x1={solBosluk} x2={genislik} y1={y(d)} y2={y(d)} />
              <text x={solBosluk - 8} y={y(d) + 4} textAnchor="end">
                {kisaParaBicimle(d, birim, dil)}
              </text>
            </g>
          ))}
          {aylar[0] && (
            <text className="yil-etiket" x={solBosluk - 8} y={yukseklik - 22} textAnchor="end">
              {aylar[0].ay.slice(0, 4)}
            </text>
          )}
          {aylar.map((a, i) => {
            const orta = solBosluk + sutun * i + sutun / 2;
            const x = orta - cubukGenislik / 2;
            const odenecek = a.toplam - a.odenen;
            const hOdenen = (a.odenen / ust) * cizimY;
            const hOdenecek = (odenecek / ust) * cizimY;
            const bosluk = hOdenen > 0 && hOdenecek > 0 ? 2 : 0;
            const aktif = vurgu === a.ay;
            const fiyatMetni = mumUstFiyati(a.toplam, birim, dil, darSutun);
            const etiketY = Math.max(15, y(a.toplam) - 8);
            const etiketGen = Math.min(Math.max(40, sutun - 4), fiyatMetni.length * 6.1 + 10);

            return (
              <g
                key={a.ay}
                className="akis-mum-grup"
                opacity={vurgu && !aktif ? 0.65 : 1}
                style={{ cursor: "pointer" }}
                onClick={() => {
                  setBalon(null);
                  setSeciliAy(a.ay);
                }}
              >
                {a.ay === buAy && (
                  <rect
                    className="bu-ay-bant"
                    x={solBosluk + sutun * i + 2}
                    y={ustBosluk - 22}
                    width={Math.max(0, sutun - 4)}
                    height={cizimY + 22 + altBosluk - 4}
                    rx={8}
                  />
                )}
                { aktif && a.ay !== buAy && (
                  <rect
                    x={solBosluk + sutun * i + 2}
                    y={ustBosluk - 22}
                    width={Math.max(0, sutun - 4)}
                    height={cizimY + 22 + altBosluk - 4}
                    rx={8}
                    fill="var(--yuzey-2)"
                    opacity={0.75}
                  />
                )}
                {i > 0 && a.ay.endsWith("-01") && (
                  <>
                    <line
                      className="yil-ayrac"
                      x1={solBosluk + sutun * i}
                      x2={solBosluk + sutun * i}
                      y1={ustBosluk - 24}
                      y2={yukseklik - 4}
                    />
                    <text className="yil-rozet" x={solBosluk + sutun * i + 5} y={ustBosluk - 14}>
                      {a.ay.slice(0, 4)}
                    </text>
                  </>
                )}
                {hOdenen > 0 && (
                  <rect
                    x={x}
                    y={y(a.odenen)}
                    width={cubukGenislik}
                    height={hOdenen}
                    rx={Math.min(5, hOdenen / 2)}
                    fill={RENK_ODENEN}
                  />
                )}
                {hOdenecek > 0 && (
                  <rect
                    x={x}
                    y={y(a.toplam)}
                    width={cubukGenislik}
                    height={Math.max(0, hOdenecek - bosluk)}
                    rx={Math.min(5, hOdenecek / 2)}
                    fill={RENK_ODENECEK}
                  />
                )}
                {(aktif || a.ay === buAy) && (
                  <rect
                    x={orta - etiketGen / 2}
                    y={etiketY - 11}
                    width={etiketGen}
                    height={15}
                    rx={5}
                    fill={a.ay === buAy ? "var(--vurgu)" : "var(--metin)"}
                  />
                )}
                <text
                  className={`deger-etiket sayi${aktif || a.ay === buAy ? " secili" : ""}`}
                  x={orta}
                  y={etiketY}
                  textAnchor="middle"
                  style={{
                    fontSize: darSutun ? 9.5 : 10.5,
                    fontWeight: 700,
                    fill: aktif || a.ay === buAy ? "var(--bg)" : "var(--metin)",
                  }}
                >
                  {fiyatMetni}
                </text>
                <text
                  x={orta}
                  y={yukseklik - 22}
                  textAnchor="middle"
                  className={a.ay === buAy ? "bu-ay-etiket" : undefined}
                >
                  {ayBasligi(a.ay, dil, true)}
                </text>
                {((i > 0 && a.ay.endsWith("-01")) || a.ay === buAy) && (
                  <text
                    x={orta}
                    y={yukseklik - 7}
                    textAnchor="middle"
                    className={a.ay === buAy ? "bu-ay-etiket" : "yil-etiket"}
                  >
                    {a.ay === buAy ? t("grafik.buAy") : a.ay.slice(0, 4)}
                  </text>
                )}
                <rect
                  x={solBosluk + sutun * i}
                  y={0}
                  width={sutun}
                  height={yukseklik}
                  fill="transparent"
                  onMouseMove={(e) => {
                    setVurgu(a.ay);
                    setBalon({
                      x: e.clientX,
                      y: e.clientY,
                      icerik: (
                        <>
                          <strong style={{ textTransform: "capitalize" }}>{ayBasligi(a.ay, dil)}</strong>
                          <div className="satir">
                            <span>
                              <i style={{ background: RENK_ODENEN }} />
                              {t("grafik.odenen")}
                            </span>
                            <span className="sayi">{paraBicimle(a.odenen, birim, dil)}</span>
                          </div>
                          <div className="satir">
                            <span>
                              <i style={{ background: RENK_ODENECEK }} />
                              {t("grafik.odenecek")}
                            </span>
                            <span className="sayi">{paraBicimle(odenecek, birim, dil)}</span>
                          </div>
                          <div className="satir" style={{ marginTop: 4 }}>
                            <span>{t("grafik.adet", { n: a.adet })}</span>
                            <strong className="sayi">{paraBicimle(a.toplam, birim, dil)}</strong>
                          </div>
                        </>
                      ),
                    });
                  }}
                />
              </g>
            );
          })}
        </svg>
      )}
      <Balon durum={balon} />
      {seciliAy && (
        <AyDetayModali
          ay={seciliAy}
          kapat={() => setSeciliAy(null)}
          aySec={setSeciliAy}
          kayitAc={kayitAc}
        />
      )}
    </div>
  );
}
