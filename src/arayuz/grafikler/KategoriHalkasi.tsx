/** Monthly spending by category: a donut with its legend (amount and share) beside it. */

import { useState } from "react";
import { paraBicimle } from "../../cekirdek/para";
import type { Kategori } from "../../cekirdek/tipler";
import { useDepo } from "../../durum/Depo";
import { kategoriRengi } from "../gorunum";

const R = 92;
const KALINLIK = 26;

function yay(baslangic: number, bitis: number, r: number): string {
  const x1 = Math.cos(baslangic) * r;
  const y1 = Math.sin(baslangic) * r;
  const x2 = Math.cos(bitis) * r;
  const y2 = Math.sin(bitis) * r;
  const buyuk = bitis - baslangic > Math.PI ? 1 : 0;
  return `M ${x1} ${y1} A ${r} ${r} 0 ${buyuk} 1 ${x2} ${y2}`;
}

export function KategoriHalkasi({ dilimler }: { dilimler: { kategori: Kategori; tutar: number }[] }) {
  const { veri, t } = useDepo();
  const dil = veri.ayarlar.dil;
  const birim = veri.ayarlar.anaPara;
  const [aktif, setAktif] = useState<Kategori | null>(null);
  const toplam = dilimler.reduce((s, d) => s + d.tutar, 0);
  if (toplam <= 0) return <div className="bos-durum">{t("grafik.bos")}</div>;

  // 2px surface gap between segments, measured on the ring's middle radius.
  const bosluk = dilimler.length > 1 ? 2 / R : 0;
  let aci = -Math.PI / 2;
  const yaylar = dilimler.map((d) => {
    const pay = (d.tutar / toplam) * Math.PI * 2;
    const bas = aci + bosluk / 2;
    const son = aci + pay - bosluk / 2;
    aci += pay;
    return { ...d, bas, son: Math.max(bas + 0.001, son) };
  });
  const gosterilen = aktif ? dilimler.find((d) => d.kategori === aktif) : null;

  return (
    <div className="halka-duzen">
      <svg viewBox="-110 -110 220 220" width={210} height={210} role="img" aria-label={t("grafik.kategori")}>
        {yaylar.length === 1 ? (
          <circle r={R} fill="none" stroke={kategoriRengi(yaylar[0]!.kategori)} strokeWidth={KALINLIK} />
        ) : (
          yaylar.map((y) => (
            <path
              key={y.kategori}
              d={yay(y.bas, y.son, R)}
              fill="none"
              stroke={kategoriRengi(y.kategori)}
              strokeWidth={aktif === y.kategori ? KALINLIK + 6 : KALINLIK}
              opacity={aktif && aktif !== y.kategori ? 0.45 : 1}
              onMouseEnter={() => setAktif(y.kategori)}
              onMouseLeave={() => setAktif(null)}
              style={{ transition: "stroke-width .15s, opacity .15s", cursor: "default" }}
            />
          ))
        )}
        <text textAnchor="middle" y={-6} style={{ fill: "var(--metin-3)", fontSize: 11 }}>
          {gosterilen ? t(`kategori.${gosterilen.kategori}`) : t("grafik.aylikOrtalama")}
        </text>
        <text textAnchor="middle" y={16} style={{ fill: "var(--metin)", fontSize: 17, fontWeight: 700 }} className="sayi">
          {paraBicimle(gosterilen ? gosterilen.tutar : toplam, birim, dil, false)}
        </text>
      </svg>
      <div className="halka-lejant">
        {dilimler.map((d) => (
          <div
            key={d.kategori}
            className={`satir${aktif === d.kategori ? " aktif" : ""}`}
            onMouseEnter={() => setAktif(d.kategori)}
            onMouseLeave={() => setAktif(null)}
          >
            <i style={{ background: kategoriRengi(d.kategori) }} />
            <span>{t(`kategori.${d.kategori}`)}</span>
            <span className="sayi">{paraBicimle(d.tutar, birim, dil)}</span>
            <span className="yuzde sayi">{dil === "tr" ? `%${Math.round((d.tutar / toplam) * 100)}` : `${Math.round((d.tutar / toplam) * 100)}%`}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
