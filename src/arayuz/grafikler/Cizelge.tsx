/**
 * Timeline of the next 12 months: one row per active payment. Dots are due days (filled =
 * still to pay, ring = paid), the band is the part of a contract still to run, and a tick
 * marks where a contract or a trial ends.
 */

import { useMemo, useState, type MouseEvent } from "react";
import { donemler, hareketIndeksi, kayitAktif, kayitDurumu, type Donem } from "../../cekirdek/donemler";
import { paraBicimle } from "../../cekirdek/para";
import { ayEkle, ayinIlkGunu, gunEkle, gunFarki, type Gun } from "../../cekirdek/tarih";
import type { Kayit } from "../../cekirdek/tipler";
import { tarihBicimle } from "../../dil";
import { useDepo } from "../../durum/Depo";
import { ayBasligi, donemEtiketi } from "../gorunum";
import { Balon, useGenislik, type BalonDurumu } from "./ortak";

const SATIR = 34;
const ETIKET_GENISLIK = 170;
const UST = 26;

export function Cizelge({ kayitAc }: { kayitAc?: (id: string) => void }) {
  const { veri, bugun, t } = useDepo();
  const dil = veri.ayarlar.dil;
  const [ref, genislik] = useGenislik<HTMLDivElement>();
  const [balon, setBalon] = useState<BalonDurumu | null>(null);
  const son = gunEkle(ayEkle(bugun, 12), -1);

  const satirlar = useMemo(() => {
    const indeks = hareketIndeksi(veri.hareketler);
    const tumu = donemler(veri, bugun, son, bugun);
    const kayitlar = veri.kayitlar
      .filter((k) => kayitAktif(k, veri, bugun, indeks))
      .map((k) => ({ kayit: k, sonraki: kayitDurumu(k, veri, bugun, indeks).sonraki?.tarih ?? "9999-12-31" }))
      .sort((a, b) => (a.sonraki < b.sonraki ? -1 : a.sonraki > b.sonraki ? 1 : a.kayit.ad.localeCompare(b.kayit.ad, "tr")));
    return kayitlar.map(({ kayit }) => ({ kayit, noktalar: tumu.filter((d) => d.kayit.id === kayit.id) }));
  }, [veri, bugun, son]);

  if (satirlar.length === 0) return <div className="bos-durum">{t("grafik.bos")}</div>;

  const cizimGenislik = Math.max(0, genislik - ETIKET_GENISLIK - 12);
  const toplamGun = gunFarki(bugun, son);
  const x = (g: Gun) => ETIKET_GENISLIK + (Math.min(toplamGun, Math.max(0, gunFarki(bugun, g))) / toplamGun) * cizimGenislik;
  const yukseklik = UST + satirlar.length * SATIR + 6;
  const aylar = Array.from({ length: 13 }, (_, i) => ayinIlkGunu(ayEkle(bugun, i))).filter((g) => g > bugun && g <= son);

  const noktaBalonu = (e: MouseEvent, d: Donem) =>
    setBalon({
      x: e.clientX,
      y: e.clientY,
      icerik: (
        <>
          <strong>{d.kayit.ad}</strong>
          <div className="satir">
            <span>{tarihBicimle(d.tarih, dil, "uzun")}</span>
          </div>
          <div className="satir">
            <span>{donemEtiketi(d, bugun, t, dil).metin}</span>
            <strong className="sayi">{paraBicimle(d.tutar, d.paraBirimi, dil)}</strong>
          </div>
        </>
      ),
    });

  const bitisBalonu = (e: MouseEvent, k: Kayit, metin: string, g: Gun) =>
    setBalon({
      x: e.clientX,
      y: e.clientY,
      icerik: (
        <>
          <strong>{k.ad}</strong>
          <div className="satir">
            <span>{metin}</span>
            <span>{tarihBicimle(g, dil)}</span>
          </div>
        </>
      ),
    });

  return (
    <div ref={ref} style={{ position: "relative" }}>
      {genislik > 0 && (
        <svg className="grafik" width={genislik} height={yukseklik} role="img" aria-label={t("grafik.cizelge")} onMouseLeave={() => setBalon(null)}>
          {aylar.map((g) => (
            <g key={g}>
              <line className="izgara" x1={x(g)} x2={x(g)} y1={UST - 6} y2={yukseklik} />
              <text x={x(g) + 4} y={UST - 10}>
                {ayBasligi(g.slice(0, 7), dil, true)}
              </text>
            </g>
          ))}
          <line className="bugun-cizgi" x1={ETIKET_GENISLIK} x2={ETIKET_GENISLIK} y1={UST - 6} y2={yukseklik} />
          <text x={ETIKET_GENISLIK - 4} y={UST - 10} textAnchor="end" style={{ fill: "var(--vurgu)", fontWeight: 700 }}>
            {t("takvim.bugun")}
          </text>
          {satirlar.map(({ kayit, noktalar }, i) => {
            const orta = UST + i * SATIR + SATIR / 2;
            const taahhut = kayit.taahhut && kayit.taahhut.bitis >= bugun ? kayit.taahhut : null;
            const denemeSonu = kayit.periyot === "deneme" && kayit.tarih && kayit.tarih <= son ? kayit.tarih : null;
            return (
              <g key={kayit.id}>
                {i % 2 === 1 && <rect x={0} y={orta - SATIR / 2} width={genislik} height={SATIR} fill="var(--yuzey-2)" opacity={0.5} />}
                <foreignObject x={0} y={orta - 12} width={ETIKET_GENISLIK - 10} height={24}>
                  <button
                    onClick={() => kayitAc?.(kayit.id)}
                    style={{
                      all: "unset",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      width: "100%",
                      fontSize: 12.5,
                      color: "var(--metin)",
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    <span style={{ width: 8, height: 8, borderRadius: 2, background: kayit.renk, flex: "none" }} />
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{kayit.ad}</span>
                  </button>
                </foreignObject>
                {taahhut && (
                  <>
                    <rect
                      x={x(taahhut.baslangic > bugun ? taahhut.baslangic : bugun)}
                      y={orta - 7}
                      width={Math.max(2, x(taahhut.bitis) - x(taahhut.baslangic > bugun ? taahhut.baslangic : bugun))}
                      height={14}
                      rx={4}
                      fill="var(--seri-7)"
                      opacity={0.22}
                    />
                    {taahhut.bitis <= son && (
                      <rect
                        x={x(taahhut.bitis) - 1.5}
                        y={orta - 11}
                        width={3}
                        height={22}
                        rx={1.5}
                        fill="var(--seri-7)"
                        onMouseMove={(e) => bitisBalonu(e, kayit, t("genel.taahhutBitis"), taahhut.bitis)}
                      />
                    )}
                  </>
                )}
                {denemeSonu && (
                  <rect
                    x={x(denemeSonu) - 1.5}
                    y={orta - 11}
                    width={3}
                    height={22}
                    rx={1.5}
                    fill="var(--dikkat)"
                    onMouseMove={(e) => bitisBalonu(e, kayit, t("genel.denemeBitis"), denemeSonu)}
                  />
                )}
                {noktalar.map((d) => {
                  const odendi = d.durum === "odendi";
                  return (
                    <circle
                      key={d.vade}
                      cx={x(d.tarih)}
                      cy={orta}
                      r={5}
                      fill={odendi ? "var(--yuzey)" : kayit.renk}
                      stroke={odendi ? kayit.renk : "var(--yuzey)"}
                      strokeWidth={2}
                      onMouseMove={(e) => noktaBalonu(e, d)}
                    />
                  );
                })}
              </g>
            );
          })}
        </svg>
      )}
      <Balon durum={balon} />
    </div>
  );
}
