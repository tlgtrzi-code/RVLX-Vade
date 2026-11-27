/** A payment card: name and amount, the countdown to the next payment and, when there is one, the contract bar. */

import { BadgePercent, CheckCircle2, CreditCard, Repeat } from "lucide-react";
import type { MouseEvent } from "react";
import { donguIlerlemesi, kampanyaSonVadesi, type KayitDurumu } from "../cekirdek/donemler";
import { cevapYaz } from "../cekirdek/islemler";
import { cevir } from "../cekirdek/para";
import { taahhutDurumu } from "../cekirdek/taahhut";
import type { Kayit } from "../cekirdek/tipler";
import { sureBicimle, tarihBicimle } from "../dil";
import { useDepo } from "../durum/Depo";
import { donemEtiketi, periyotKisa, tekrarMetni, tutarMetni } from "./gorunum";
import { Avatar, Cubuk, Rozet } from "./ortak";

export function OdemeKarti({ kayit, durum, ac, onayAc }: { kayit: Kayit; durum: KayitDurumu; ac: () => void; onayAc: () => void }) {
  const { veri, bugun, t, degistirGeriAlinir } = useDepo();
  const dil = veri.ayarlar.dil;
  const sonraki = durum.sonraki;
  const etiket = sonraki ? donemEtiketi(sonraki, bugun, t, dil) : null;
  const ilerleme = sonraki ? donguIlerlemesi(sonraki, bugun) : null;
  const taahhut = kayit.taahhut ? taahhutDurumu(kayit.taahhut, bugun) : null;
  const anaPara = veri.ayarlar.anaPara;
  // The next payment's amount: an introductory price while it lasts, else the record's own.
  const tutar = sonraki && kayit.periyot !== "deneme" ? sonraki.tutar : kayit.tutar;
  const karsilik = kayit.paraBirimi !== anaPara ? cevir(tutar, kayit.paraBirimi, anaPara, veri.ayarlar.kurlar) : null;
  const kampanyaSon = kampanyaSonVadesi(kayit);
  const kampanyaSuruyor = kampanyaSon !== null && kampanyaSon >= bugun;
  const gecikti = durum.gecikenler.length > 0;

  function odendi(e: MouseEvent) {
    e.stopPropagation();
    if (gecikti) {
      onayAc();
      return;
    }
    if (!sonraki) return;
    degistirGeriAlinir(
      (v) => cevapYaz(v, kayit.id, sonraki.vade, { durum: "odendi", odemeTarihi: bugun, tutar: sonraki.tutar, paraBirimi: sonraki.paraBirimi }),
      `${kayit.ad} · ${t("durum.odendi")}`,
    );
  }

  return (
    <article
      className={`panel odeme-kart${gecikti ? " gecikti" : ""}`}
      onClick={ac}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), ac())}
      tabIndex={0}
      aria-label={kayit.ad}
    >
      <div className="kart-bas">
        <Avatar ad={kayit.ad} renk={kayit.renk} />
        <div style={{ minWidth: 0 }}>
          <div className="ad">{kayit.ad}</div>
          <div className="alt">
            {t(`kategori.${kayit.kategori}`)} · {tekrarMetni(kayit, t, dil)}
          </div>
        </div>
        <div className="tutar">
          <strong className="sayi">
            {tutarMetni(tutar, kayit.paraBirimi, dil)}
            <span style={{ fontWeight: 500 }}>{periyotKisa(kayit, t)}</span>
          </strong>
          {karsilik !== null && <span className="sayi">≈ {tutarMetni(karsilik, anaPara, dil)}</span>}
          {kayit.periyot === "deneme" && <span>{t(`periyot.deneme`)}</span>}
        </div>
      </div>

      {gecikti ? (
        <div className="kart-alt">
          <Rozet ton="kritik" nabiz>
            {t("kart.gecikenVar", { n: durum.gecikenler.length })}
          </Rozet>
        </div>
      ) : sonraki && ilerleme && etiket ? (
        <div className="ilerleme">
          <div className="ust">
            <span>
              {t("kart.odemeye")} · <strong>{tarihBicimle(sonraki.tarih, dil, "gunAy")}</strong>
            </span>
            <span>{etiket.metin}</span>
          </div>
          <Cubuk oran={ilerleme.oran} ton={etiket.ton === "notr" ? undefined : etiket.ton} etiket={t("kart.odemeye")} />
        </div>
      ) : (
        <div className="kart-alt">
          <Rozet ton={durum.sonOdenen ? "iyi" : "notr"}>{durum.sonOdenen ? t("durum.odendi") : t("kart.sonrakiYok")}</Rozet>
        </div>
      )}

      {taahhut && (
        <div className="ilerleme">
          <div className="ust">
            <span>
              {t("kart.taahhut")} ·{" "}
              {t("kart.taahhutMetin", {
                yuzde: Math.round(taahhut.oran * 100),
                kalan: sureBicimle(taahhut.kalan, t),
                tarih: tarihBicimle(kayit.taahhut!.bitis, dil),
              })}
            </span>
          </div>
          <Cubuk oran={taahhut.oran} ince ton="taahhut" etiket={t("kart.taahhut")} />
          {(taahhut.bitiyor || taahhut.bitti) && (
            <div>
              <Rozet ton={taahhut.bitti ? "notr" : "uyari"} nabiz={taahhut.bitiyor}>
                {taahhut.bitti ? t("kart.taahhutBitti") : t("kart.taahhutBitiyor")}
              </Rozet>
            </div>
          )}
        </div>
      )}

      <div className="kart-alt">
        <div className="etiket-satir">
          {kayit.otomatikTalimat && (
            <span style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
              <Repeat /> {t("kart.otomatik")}
            </span>
          )}
          {kayit.odemeYontemi && (
            <span style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
              <CreditCard /> {kayit.odemeYontemi}
            </span>
          )}
          {kampanyaSuruyor && kampanyaSon && (
            <span style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
              <BadgePercent />
              {t("kart.kampanya", { tarih: tarihBicimle(kampanyaSon, dil, "gunAy"), tutar: tutarMetni(kayit.tutar, kayit.paraBirimi, dil) })}
            </span>
          )}
          {kayit.periyot === "deneme" && (
            <span>
              {t("kart.denemeSonra", {
                tutar: tutarMetni(kayit.tutar, kayit.paraBirimi, dil),
                periyot: kayit.denemeSonrasi === "yillik" ? t("periyot.yillikKisa") : t("periyot.aylikKisa"),
              })}
            </span>
          )}
        </div>
        {(sonraki || gecikti) && kayit.periyot !== "deneme" && (
          <div className="sag">
            <button className="dugme kucuk" onClick={odendi}>
              <CheckCircle2 />
              {t("eylem.odendi")}
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
