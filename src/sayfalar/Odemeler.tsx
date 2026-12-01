/** All payments as cards or a sortable table, with search and filters. */

import { Archive, ArrowDown, ArrowUp, FileSpreadsheet, LayoutGrid, Plus, Rows3, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { hareketIndeksi, kayitAktif, kayitDurumu, type KayitDurumu } from "../cekirdek/donemler";
import { cevir } from "../cekirdek/para";
import { sadelestir } from "../cekirdek/sablonlar";
import { gunFarki } from "../cekirdek/tarih";
import { KATEGORILER, type Kategori, type Kayit, type Periyot } from "../cekirdek/tipler";
import { odemelerXlsx } from "../arayuz/disaAktarim";
import { donemEtiketi, periyotMetni, tutarMetni } from "../arayuz/gorunum";
import { OdemeKarti } from "../arayuz/OdemeKarti";
import { Avatar, Rozet, Segment } from "../arayuz/ortak";
import { tarihBicimle } from "../dil";
import { useDepo } from "../durum/Depo";
import { disariKaydet } from "../platform/kopru";

type Siralama = "tarih" | "tutar" | "ad";
type Gorunum = "kart" | "tablo";

interface Satir {
  kayit: Kayit;
  durum: KayitDurumu;
  /** The next payment's amount in the record's currency (introductory price while it lasts). */
  tutar: number;
  /** In the main currency; null without a rate. */
  karsilik: number | null;
  siradaki: string;
}

export function Odemeler({ kayitAc, yeniAc, onayAc }: { kayitAc: (id: string) => void; yeniAc: () => void; onayAc: () => void }) {
  const { veri, bugun, t, bildir } = useDepo();
  const dil = veri.ayarlar.dil;
  const [arama, setArama] = useState("");
  const [periyot, setPeriyot] = useState<Periyot | "tumu">("tumu");
  const [kategori, setKategori] = useState<Kategori | "tumu">("tumu");
  const [siralama, setSiralama] = useState<Siralama>("tarih");
  const [artan, setArtan] = useState(true);
  const [gorunum, setGorunum] = useState<Gorunum>(() => {
    try {
      return (localStorage.getItem("rvlx-vade-gorunum") as Gorunum) === "tablo" ? "tablo" : "kart";
    } catch {
      return "kart";
    }
  });
  const [arsiv, setArsiv] = useState(false);

  const gorunumSec = (g: Gorunum) => {
    setGorunum(g);
    try {
      localStorage.setItem("rvlx-vade-gorunum", g);
    } catch {
      /* not remembered in a private window */
    }
  };

  const satirlar = useMemo<Satir[]>(() => {
    const indeks = hareketIndeksi(veri.hareketler);
    const s = sadelestir(arama);
    const liste = veri.kayitlar
      .filter((k) => kayitAktif(k, veri, bugun, indeks) !== arsiv)
      .filter((k) => periyot === "tumu" || k.periyot === periyot)
      .filter((k) => kategori === "tumu" || k.kategori === kategori)
      .filter((k) => !s || sadelestir(`${k.ad} ${k.not ?? ""} ${k.odemeYontemi ?? ""} ${k.aboneNo ?? ""}`).includes(s))
      .map((kayit) => {
        const durum = kayitDurumu(kayit, veri, bugun, indeks);
        // The next payment's amount (an introductory price while it lasts).
        const tutar = durum.sonraki && kayit.periyot !== "deneme" ? durum.sonraki.tutar : kayit.tutar;
        return {
          kayit,
          durum,
          tutar,
          karsilik: cevir(tutar, kayit.paraBirimi, veri.ayarlar.anaPara, veri.ayarlar.kurlar),
          siradaki: durum.gecikenler[0]?.tarih ?? durum.sonraki?.tarih ?? "9999-12-31",
        };
      });
    const yon = artan ? 1 : -1;
    liste.sort((a, b) => {
      if (siralama === "ad") return yon * a.kayit.ad.localeCompare(b.kayit.ad, "tr");
      if (siralama === "tutar") return yon * ((a.karsilik ?? 0) - (b.karsilik ?? 0));
      return yon * (a.siradaki < b.siradaki ? -1 : a.siradaki > b.siradaki ? 1 : 0);
    });
    return liste;
  }, [veri, bugun, arama, periyot, kategori, siralama, artan, arsiv]);

  const basliktanSirala = (s: Siralama) => {
    if (siralama === s) setArtan((a) => !a);
    else {
      setSiralama(s);
      setArtan(s !== "tutar");
    }
  };
  const Ok = ({ s }: { s: Siralama }) => (siralama === s ? artan ? <ArrowUp /> : <ArrowDown /> : null);

  return (
    <>
      <div className="arac-cubugu">
        <div className="arama">
          <Search />
          <input className="girdi" value={arama} placeholder={t("liste.ara")} onChange={(e) => setArama(e.target.value)} aria-label={t("liste.ara")} />
        </div>
        <Segment
          etiket={t("form.periyot")}
          deger={periyot}
          degisti={setPeriyot}
          secenekler={[
            { deger: "tumu", ad: t("liste.tumu") },
            { deger: "aylik", ad: t("periyot.aylik") },
            { deger: "yillik", ad: t("periyot.yillik") },
            { deger: "tek", ad: t("periyot.tek") },
            { deger: "deneme", ad: t("periyot.deneme") },
          ]}
        />
        <select className="girdi" style={{ width: 200 }} value={kategori} onChange={(e) => setKategori(e.target.value as Kategori | "tumu")} aria-label={t("form.kategori")}>
          <option value="tumu">{t("liste.tumKategoriler")}</option>
          {KATEGORILER.map((k) => (
            <option key={k} value={k}>
              {t(`kategori.${k}`)}
            </option>
          ))}
        </select>
        <select className="girdi" style={{ width: 170 }} value={siralama} onChange={(e) => setSiralama(e.target.value as Siralama)} aria-label={t("liste.siralama")}>
          <option value="tarih">{t("liste.sirala.tarih")}</option>
          <option value="tutar">{t("liste.sirala.tutar")}</option>
          <option value="ad">{t("liste.sirala.ad")}</option>
        </select>
        <div style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
          <button
            className="dugme"
            onClick={() =>
              void disariKaydet(
                `${t("csv.dosya")}-${bugun}.xlsx`,
                odemelerXlsx(veri, bugun, t),
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
              )
                .then((yol) => bildir(t("ayar.kaydedildi", { yol })))
                .catch((e) => bildir(String(e), "hata"))
            }
          >
            <FileSpreadsheet />
            {t("xlsx.indir")}
          </button>
          <button className={`dugme${arsiv ? " secili" : ""}`} aria-pressed={arsiv} onClick={() => setArsiv((a) => !a)}>
            <Archive />
            {t("liste.arsiv")}
          </button>
          <Segment
            etiket={t("liste.kart")}
            deger={gorunum}
            degisti={gorunumSec}
            secenekler={[
              { deger: "kart", ad: t("liste.kart"), ikon: <LayoutGrid /> },
              { deger: "tablo", ad: t("liste.tablo"), ikon: <Rows3 /> },
            ]}
          />
        </div>
      </div>

      {satirlar.length === 0 ? (
        <div className="panel bos-buyuk">
          <p>{t("liste.bos")}</p>
          {!arsiv && (
            <button className="dugme birincil" onClick={yeniAc}>
              <Plus />
              {t("eylem.yeni")}
            </button>
          )}
        </div>
      ) : gorunum === "kart" ? (
        <div className="kart-izgara">
          {satirlar.map((s) => (
            <OdemeKarti key={s.kayit.id} kayit={s.kayit} durum={s.durum} ac={() => kayitAc(s.kayit.id)} onayAc={onayAc} />
          ))}
        </div>
      ) : (
        <div className="panel tablo-kap">
          <table className="tablo">
            <thead>
              <tr>
                <th>
                  <button onClick={() => basliktanSirala("ad")}>
                    {t("liste.sutun.ad")} <Ok s="ad" />
                  </button>
                </th>
                <th>{t("liste.sutun.kategori")}</th>
                <th>{t("liste.sutun.periyot")}</th>
                <th>
                  <button onClick={() => basliktanSirala("tarih")}>
                    {t("liste.sutun.sonraki")} <Ok s="tarih" />
                  </button>
                </th>
                <th>{t("liste.sutun.durum")}</th>
                <th className="sag">
                  <button onClick={() => basliktanSirala("tutar")}>
                    {t("liste.sutun.tutar")} <Ok s="tutar" />
                  </button>
                </th>
                <th className="sag">{t("liste.sutun.anaPara")}</th>
                <th>{t("liste.sutun.taahhut")}</th>
              </tr>
            </thead>
            <tbody>
              {satirlar.map(({ kayit, durum, tutar, karsilik }) => {
                const d = durum.gecikenler[0] ?? durum.sonraki;
                const e = d ? donemEtiketi(d, bugun, t, dil) : null;
                return (
                  <tr key={kayit.id} onClick={() => kayitAc(kayit.id)}>
                    <td>
                      <span className="ad-hucre">
                        <Avatar ad={kayit.ad} renk={kayit.renk} kucuk />
                        {kayit.ad}
                      </span>
                    </td>
                    <td className="soluk">{t(`kategori.${kayit.kategori}`)}</td>
                    <td className="soluk">{periyotMetni(kayit, t)}</td>
                    <td className="sayi">{d ? tarihBicimle(d.tarih, dil) : "—"}</td>
                    <td>{e ? <Rozet ton={e.ton}>{e.metin}</Rozet> : <Rozet ton="notr">{t("durum.bitti")}</Rozet>}</td>
                    <td className="sag sayi">{tutarMetni(tutar, kayit.paraBirimi, dil)}</td>
                    <td className="sag sayi soluk">{karsilik === null ? "—" : tutarMetni(karsilik, veri.ayarlar.anaPara, dil)}</td>
                    <td className="sayi soluk">
                      {kayit.taahhut ? `${tarihBicimle(kayit.taahhut.bitis, dil)} (${Math.max(0, gunFarki(bugun, kayit.taahhut.bitis))})` : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
