/** Month calendar: each day shows the payments due on it; picking a day lists them below. */

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";
import { donemler, type Donem } from "../cekirdek/donemler";
import { Toplam, paraBicimle } from "../cekirdek/para";
import { ayEkle, ayinIlkGunu, ayinSonGunu, gunEkle, haftaGunu, parcala, type Gun } from "../cekirdek/tarih";
import { donemEtiketi, tutarMetni } from "../arayuz/gorunum";
import { Avatar, Rozet } from "../arayuz/ortak";
import { tarihBicimle } from "../dil";
import { useDepo } from "../durum/Depo";

const GORUNEN_OLAY = 3;

export function Takvim({ kayitAc }: { kayitAc: (id: string) => void }) {
  const { veri, bugun, t } = useDepo();
  const dil = veri.ayarlar.dil;
  const [ay, setAy] = useState<Gun>(() => ayinIlkGunu(bugun));
  const [secili, setSecili] = useState<Gun>(bugun);

  const { gunler, gruplar, toplam } = useMemo(() => {
    const ilk = gunEkle(ay, -haftaGunu(ay));
    const sonGun = ayinSonGunu(ay);
    const son = gunEkle(sonGun, 6 - haftaGunu(sonGun));
    const gunler: Gun[] = [];
    for (let g = ilk; g <= son; g = gunEkle(g, 1)) gunler.push(g);
    const gruplar = new Map<Gun, Donem[]>();
    const tutar = new Toplam(veri.ayarlar.anaPara, veri.ayarlar.kurlar);
    for (const d of donemler(veri, ilk, son, bugun)) {
      if (d.durum === "yok") continue;
      gruplar.set(d.tarih, [...(gruplar.get(d.tarih) ?? []), d]);
      if (d.tarih >= ay && d.tarih <= sonGun) tutar.ekle(d.tutar, d.paraBirimi);
    }
    return { gunler, gruplar, toplam: tutar };
  }, [veri, ay, bugun]);

  const gunAdlari = t("takvim.gunler").split(",");
  const seciliOlaylar = gruplar.get(secili) ?? [];
  const ayNo = parcala(ay).ay;

  return (
    <>
      <div className="panel" style={{ padding: 18, display: "flex", flexDirection: "column", gap: 14 }}>
        <div className="takvim-ust">
          <button className="dugme ikon" onClick={() => setAy((a) => ayEkle(a, -1))} aria-label="‹">
            <ChevronLeft />
          </button>
          <h2>{tarihBicimle(ay, dil, "ayYil")}</h2>
          <button className="dugme ikon" onClick={() => setAy((a) => ayEkle(a, 1))} aria-label="›">
            <ChevronRight />
          </button>
          <button
            className="dugme"
            onClick={() => {
              setAy(ayinIlkGunu(bugun));
              setSecili(bugun);
            }}
          >
            {t("takvim.bugun")}
          </button>
          <div className="sag">
            <div className="cok-soluk" style={{ fontSize: 12.5 }}>{t("takvim.ayToplam")}</div>
            <strong className="sayi" style={{ fontSize: 18 }}>{paraBicimle(toplam.deger, veri.ayarlar.anaPara, dil)}</strong>
            {toplam.eksikKur.size > 0 && (
              <div style={{ fontSize: 12, color: "var(--uyari-metin)" }}>{t("kpi.kurEksik", { birimler: [...toplam.eksikKur].join(", ") })}</div>
            )}
          </div>
        </div>
        <div className="takvim" role="grid">
          {gunAdlari.map((g) => (
            <div key={g} className="gun-adi" role="columnheader">
              {g}
            </div>
          ))}
          {gunler.map((g) => {
            const olaylar = gruplar.get(g) ?? [];
            const sinif = ["hucre", parcala(g).ay !== ayNo && "disarida", g === bugun && "bugun", g === secili && "secili"].filter(Boolean).join(" ");
            return (
              <button key={g} className={sinif} onClick={() => setSecili(g)} role="gridcell" aria-label={`${tarihBicimle(g, dil, "uzun")}: ${olaylar.length}`}>
                <span className="gun-no">{parcala(g).gun}</span>
                {olaylar.slice(0, GORUNEN_OLAY).map((d) => (
                  <span key={`${d.kayit.id}|${d.vade}`} className={`olay ${d.durum === "odendi" ? "odendi" : d.durum === "gecikti" ? "gecikti" : ""}`}>
                    <i style={{ background: d.kayit.renk }} />
                    <span>{d.kayit.ad}</span>
                  </span>
                ))}
                {olaylar.length > GORUNEN_OLAY && <span className="fazla">+{olaylar.length - GORUNEN_OLAY}</span>}
              </button>
            );
          })}
        </div>
      </div>

      <section className="panel">
        <div className="panel-ust">
          <h2>{tarihBicimle(secili, dil, "uzun")}</h2>
        </div>
        <div className="panel-govde">
          {seciliOlaylar.length === 0 ? (
            <div className="bos-durum">{t("takvim.bos")}</div>
          ) : (
            <div className="liste">
              {seciliOlaylar.map((d) => {
                const e = donemEtiketi(d, bugun, t, dil);
                return (
                  <div key={`${d.kayit.id}|${d.vade}`} className="liste-oge" onClick={() => kayitAc(d.kayit.id)} role="button" tabIndex={0} onKeyDown={(ev) => ev.key === "Enter" && kayitAc(d.kayit.id)}>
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
    </>
  );
}
