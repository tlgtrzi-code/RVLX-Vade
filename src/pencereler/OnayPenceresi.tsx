/**
 * "Bu ödemeler yapıldı mı?" — every payment whose day passed without an answer. Opens by
 * itself when the app starts and something is waiting; each row is answered Ödendi /
 * Ertelendi / Bu dönem yok (a trial: Ücretli devam etti / İptal ettim).
 */

import { CalendarClock, CheckCircle2, MinusCircle, XCircle } from "lucide-react";
import { useMemo, useState } from "react";
import { hareketAnahtari, onayBekleyenler, type Donem } from "../cekirdek/donemler";
import { cevapYaz, denemeSonucu, ertelemeSecenekleri } from "../cekirdek/islemler";
import { gecerliGun, gunFarki, type Gun } from "../cekirdek/tarih";
import type { Veri } from "../cekirdek/tipler";
import { tutarMetni } from "../arayuz/gorunum";
import { Avatar, Modal, Rozet } from "../arayuz/ortak";
import { tarihBicimle } from "../dil";
import { useDepo } from "../durum/Depo";
import { tutarOku } from "./KayitFormu";

type Secim = "odendi" | "ertelendi" | "yok";

interface Cevap {
  secim: Secim | null;
  odemeTarihi: Gun;
  tutar: string;
  yeniTarih: Gun;
}

function varsayilan(d: Donem, bugun: Gun, dil: Veri["ayarlar"]["dil"]): Cevap {
  return {
    // Auto-pay: almost surely paid, so it comes preselected and only needs a confirmation.
    secim: d.kayit.otomatikTalimat && d.kayit.periyot !== "deneme" ? "odendi" : null,
    odemeTarihi: d.tarih,
    tutar: String(d.tutar).replace(".", dil === "tr" ? "," : "."),
    yeniTarih: ertelemeSecenekleri(bugun)[1]!.tarih,
  };
}

export function OnayPenceresi({ kapat }: { kapat: () => void }) {
  const { veri, degistir, bugun, t, bildir } = useDepo();
  const dil = veri.ayarlar.dil;
  const bekleyenler = useMemo(() => onayBekleyenler(veri, bugun), [veri, bugun]);
  const [cevaplar, setCevaplar] = useState<Record<string, Cevap>>({});

  const cevapOf = (d: Donem): Cevap => cevaplar[hareketAnahtari(d.kayit.id, d.vade)] ?? varsayilan(d, bugun, dil);
  const guncelle = (d: Donem, degisim: Partial<Cevap>) =>
    setCevaplar((c) => ({ ...c, [hareketAnahtari(d.kayit.id, d.vade)]: { ...cevapOf(d), ...degisim } }));

  const hazir = bekleyenler.filter((d) => {
    const c = cevapOf(d);
    if (!c.secim) return false;
    if (c.secim === "ertelendi") return gecerliGun(c.yeniTarih) && c.yeniTarih >= bugun;
    if (c.secim === "odendi") {
      const tutar = tutarOku(c.tutar);
      return gecerliGun(c.odemeTarihi) && Number.isFinite(tutar) && tutar >= 0;
    }
    return true;
  });

  function hepsiOdendi() {
    const yeni = { ...cevaplar };
    for (const d of bekleyenler) yeni[hareketAnahtari(d.kayit.id, d.vade)] = { ...cevapOf(d), secim: "odendi" };
    setCevaplar(yeni);
  }

  function kaydet() {
    if (hazir.length === 0) return;
    const kalan = bekleyenler.length - hazir.length;
    degistir((v) => {
      let sonuc = v;
      for (const d of hazir) {
        const c = cevapOf(d);
        if (d.kayit.periyot === "deneme" && c.secim !== "ertelendi") {
          sonuc = denemeSonucu(sonuc, d.kayit.id, c.secim === "odendi", {
            tutar: c.secim === "odendi" ? tutarOku(c.tutar) : undefined,
            odemeTarihi: c.odemeTarihi,
          });
        } else if (c.secim === "odendi") {
          sonuc = cevapYaz(sonuc, d.kayit.id, d.vade, { durum: "odendi", odemeTarihi: c.odemeTarihi, tutar: tutarOku(c.tutar), paraBirimi: d.paraBirimi });
        } else if (c.secim === "ertelendi") {
          sonuc = cevapYaz(sonuc, d.kayit.id, d.vade, { durum: "ertelendi", yeniTarih: c.yeniTarih });
        } else {
          sonuc = cevapYaz(sonuc, d.kayit.id, d.vade, { durum: "yok" });
        }
      }
      return sonuc;
    });
    if (kalan === 0) {
      bildir(t("onay.bitti"));
      kapat();
    }
  }

  return (
    <Modal
      genis
      baslik={t("onay.baslik")}
      alt={t("onay.alt")}
      kapat={kapat}
      altKisim={
        <>
          <button className="dugme" onClick={hepsiOdendi}>
            <CheckCircle2 />
            {t("onay.hepsiOdendi")}
          </button>
          <div className="sag">
            <button className="dugme hayalet" onClick={kapat}>
              {t("eylem.sonra")}
            </button>
            <button className="dugme birincil" onClick={kaydet} disabled={hazir.length === 0}>
              {t("onay.kaydet", { n: hazir.length })}
            </button>
          </div>
        </>
      }
    >
      {bekleyenler.length === 0 && <div className="bos-durum">{t("onay.bitti")}</div>}
      {bekleyenler.map((d) => {
        const c = cevapOf(d);
        const deneme = d.kayit.periyot === "deneme";
        const once = gunFarki(d.tarih, bugun);
        return (
          <div className="onay-oge" key={hareketAnahtari(d.kayit.id, d.vade)} data-secim={c.secim ?? ""}>
            <div className="onay-bas">
              <Avatar ad={d.kayit.ad} renk={d.kayit.renk} />
              <div className="orta">
                <strong>{d.kayit.ad}</strong>
                <span>
                  {t("onay.vade", { tarih: tarihBicimle(d.tarih, dil, "uzun") })} · {t("durum.gunOnce", { n: once })}
                </span>
              </div>
              <strong className="sayi">{tutarMetni(d.tutar, d.paraBirimi, dil)}</strong>
              <Rozet ton="kritik">{t("durum.gecikti")}</Rozet>
            </div>
            <div className="secim-satir" role="group" aria-label={d.kayit.ad}>
              <button className="secim" data-tur="odendi" aria-pressed={c.secim === "odendi"} onClick={() => guncelle(d, { secim: "odendi" })}>
                <CheckCircle2 />
                {deneme ? t("onay.denemeDevam") : t("onay.odendi")}
              </button>
              <button className="secim" data-tur="ertelendi" aria-pressed={c.secim === "ertelendi"} onClick={() => guncelle(d, { secim: "ertelendi" })}>
                <CalendarClock />
                {t("onay.ertelendi")}
              </button>
              <button className="secim" data-tur="yok" aria-pressed={c.secim === "yok"} onClick={() => guncelle(d, { secim: "yok" })}>
                {deneme ? <XCircle /> : <MinusCircle />}
                {deneme ? t("onay.denemeIptal") : t("onay.yok")}
              </button>
            </div>
            {c.secim === "odendi" && (
              <div className="onay-detay">
                <div className="alan">
                  <label>{t("onay.odemeTarihi")}</label>
                  <input type="date" className="girdi" value={c.odemeTarihi} max={bugun} onChange={(e) => guncelle(d, { odemeTarihi: e.target.value })} />
                </div>
                <div className="alan">
                  <label>{t("onay.odenenTutar")} ({d.paraBirimi})</label>
                  <input className="girdi sayi" inputMode="decimal" value={c.tutar} onChange={(e) => guncelle(d, { tutar: e.target.value })} />
                </div>
              </div>
            )}
            {c.secim === "ertelendi" && (
              <div className="onay-detay">
                <div className="alan">
                  <label>{t("onay.yeniTarih")}</label>
                  <input type="date" className="girdi" value={c.yeniTarih} min={bugun} onChange={(e) => guncelle(d, { yeniTarih: e.target.value })} />
                </div>
                <div className="cip-satir" style={{ paddingBottom: 3 }}>
                  {ertelemeSecenekleri(bugun).map((s) => (
                    <button key={s.gun} type="button" className="cip" aria-pressed={c.yeniTarih === s.tarih} onClick={() => guncelle(d, { yeniTarih: s.tarih })}>
                      {t("onay.gunSonra", { n: s.gun })}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </Modal>
  );
}
