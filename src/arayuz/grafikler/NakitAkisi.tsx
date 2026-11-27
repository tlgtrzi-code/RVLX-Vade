/**
 * 12-month payment flow: one stacked column per month (paid / still to pay). The current month
 * carries a softly pulsing band and a "Bu ay" marker; where the year changes a dashed line
 * and the new year's number split the axis, and every month label shows its year on a
 * second line at the first column and at each January.
 */

import { useState } from "react";
import type { AyCubugu } from "../../cekirdek/ozet";
import { kisaParaBicimle, paraBicimle } from "../../cekirdek/para";
import { ayAnahtari } from "../../cekirdek/tarih";
import { useDepo } from "../../durum/Depo";
import { ayBasligi } from "../gorunum";
import { Balon, guzelOlcek, useGenislik, type BalonDurumu } from "./ortak";

const RENK_ODENEN = "var(--seri-3)";
const RENK_ODENECEK = "var(--seri-1)";

export function NakitAkisi({ aylar, yukseklik = 240, tablo = false }: { aylar: AyCubugu[]; yukseklik?: number; tablo?: boolean }) {
  const { veri, bugun, t } = useDepo();
  const dil = veri.ayarlar.dil;
  const birim = veri.ayarlar.anaPara;
  const [ref, genislik] = useGenislik<HTMLDivElement>();
  const [balon, setBalon] = useState<BalonDurumu | null>(null);
  const [vurgu, setVurgu] = useState<string | null>(null);
  const buAy = ayAnahtari(bugun);

  if (tablo) {
    return (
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
              <tr key={a.ay} style={{ cursor: "default" }}>
                <td style={{ textTransform: "capitalize" }}>{ayBasligi(a.ay, dil)}</td>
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
    );
  }

  const solBosluk = 58;
  const altBosluk = 40;
  const ustBosluk = 26;
  const cizimY = yukseklik - altBosluk - ustBosluk;
  const enBuyuk = Math.max(0, ...aylar.map((a) => a.toplam));
  const { ust, aralik } = guzelOlcek(enBuyuk);
  const sutun = genislik > 0 ? (genislik - solBosluk) / aylar.length : 0;
  const cubukGenislik = Math.max(8, Math.min(40, sutun * 0.56));
  const y = (d: number) => ustBosluk + cizimY - (d / ust) * cizimY;
  const enYuksekAy = aylar.reduce<AyCubugu | null>((m, a) => (!m || a.toplam > m.toplam ? a : m), null);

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
      </div>
      {genislik > 0 && (
        <svg className="grafik" width={genislik} height={yukseklik} role="img" aria-label={t("grafik.akis")} onMouseLeave={() => (setBalon(null), setVurgu(null))}>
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
            return (
              <g key={a.ay} opacity={vurgu && !aktif ? 0.55 : 1}>
                {a.ay === buAy && (
                  <>
                    <rect className="bu-ay-bant" x={solBosluk + sutun * i + 2} y={ustBosluk - 14} width={Math.max(0, sutun - 4)} height={cizimY + 14 + altBosluk - 4} rx={8} />
                    <circle className="bu-ay-halka" cx={orta} cy={ustBosluk - 6} r={4} />
                    <circle className="bu-ay-nokta" cx={orta} cy={ustBosluk - 6} r={3} />
                  </>
                )}
                {i > 0 && a.ay.endsWith("-01") && (
                  <>
                    <line className="yil-ayrac" x1={solBosluk + sutun * i} x2={solBosluk + sutun * i} y1={ustBosluk - 18} y2={yukseklik - 4} />
                    <text className="yil-rozet" x={solBosluk + sutun * i + 5} y={ustBosluk - 10}>
                      {a.ay.slice(0, 4)}
                    </text>
                  </>
                )}
                {hOdenen > 0 && <rect x={x} y={y(a.odenen)} width={cubukGenislik} height={hOdenen} rx={Math.min(4, hOdenen / 2)} fill={RENK_ODENEN} />}
                {hOdenecek > 0 && (
                  <rect x={x} y={y(a.toplam)} width={cubukGenislik} height={Math.max(0, hOdenecek - bosluk)} rx={Math.min(4, hOdenecek / 2)} fill={RENK_ODENECEK} />
                )}
                {enYuksekAy?.ay === a.ay && a.toplam > 0 && (
                  <text className="deger-etiket" x={orta} y={y(a.toplam) - 6} textAnchor="middle">
                    {kisaParaBicimle(a.toplam, birim, dil)}
                  </text>
                )}
                <text x={orta} y={yukseklik - 22} textAnchor="middle" className={a.ay === buAy ? "bu-ay-etiket" : undefined}>
                  {ayBasligi(a.ay, dil, true)}
                </text>
                {((i > 0 && a.ay.endsWith("-01")) || a.ay === buAy) && (
                  <text x={orta} y={yukseklik - 7} textAnchor="middle" className={a.ay === buAy ? "bu-ay-etiket" : "yil-etiket"}>
                    {a.ay === buAy ? t("grafik.buAy") : a.ay.slice(0, 4)}
                  </text>
                )}
                <rect
                  x={solBosluk + sutun * i}
                  y={ustBosluk}
                  width={sutun}
                  height={cizimY}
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
    </div>
  );
}
