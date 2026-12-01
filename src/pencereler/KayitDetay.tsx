/** One payment's details, its history (each answer can be undone) and its actions. */

import { CheckCircle2, Pencil, Play, Square, Trash2, Undo2 } from "lucide-react";
import { useMemo, useState } from "react";
import { hareketIndeksi, kayitDurumu, kampanyaSonVadesi } from "../cekirdek/donemler";
import { cevapSil, cevapYaz, kayitSil, kayitSonlandir, kayitYenidenBaslat } from "../cekirdek/islemler";
import { taahhutDurumu } from "../cekirdek/taahhut";
import { donemEtiketi, periyotMetni, tekrarMetni, tutarMetni } from "../arayuz/gorunum";
import { Avatar, Modal, OnayKutusu, Rozet, YokIkonu } from "../arayuz/ortak";
import { sureBicimle, tarihBicimle } from "../dil";
import { useDepo } from "../durum/Depo";

export function KayitDetay({ kayitId, kapat, duzenle, onayAc }: { kayitId: string; kapat: () => void; duzenle: () => void; onayAc: () => void }) {
  const { veri, degistir, degistirGeriAlinir, bugun, t } = useDepo();
  const dil = veri.ayarlar.dil;
  const [soru, setSoru] = useState<"sil" | "bitir" | null>(null);
  const kayit = veri.kayitlar.find((k) => k.id === kayitId);
  const indeks = useMemo(() => hareketIndeksi(veri.hareketler), [veri.hareketler]);
  const gecmis = useMemo(
    () => veri.hareketler.filter((h) => h.kayitId === kayitId).sort((a, b) => (a.vade < b.vade ? 1 : -1)),
    [veri.hareketler, kayitId],
  );
  if (!kayit) return null;
  const durum = kayitDurumu(kayit, veri, bugun, indeks);
  const sonraki = durum.sonraki;
  const taahhut = kayit.taahhut ? taahhutDurumu(kayit.taahhut, bugun) : null;
  const bitmis = Boolean(kayit.bitis && kayit.bitis < bugun);

  const satirlar: [string, string | undefined][] = [
    [t("form.periyot"), `${periyotMetni(kayit, t)} · ${tekrarMetni(kayit, t, dil)}`],
    [t("form.ilkOdeme"), kayit.ilkOdeme ? tarihBicimle(kayit.ilkOdeme, dil) : undefined],
    [t("form.tutar"), tutarMetni(kayit.tutar, kayit.paraBirimi, dil)],
    [
      t("form.kampanya"),
      kayit.kampanya && kampanyaSonVadesi(kayit)
        ? t("detay.kampanya", {
            adet: kayit.kampanya.adet,
            tutar: tutarMetni(kayit.kampanya.tutar, kayit.paraBirimi, dil),
            ilk: tarihBicimle(kayit.kampanya.ilk, dil),
            son: tarihBicimle(kampanyaSonVadesi(kayit)!, dil),
          })
        : undefined,
    ],
    [t("form.kategori"), t(`kategori.${kayit.kategori}`)],
    [t("form.odemeYontemi"), kayit.odemeYontemi],
    [t("form.otomatik"), kayit.otomatikTalimat ? t("csv.evet") : undefined],
    [t("form.aboneNo"), kayit.aboneNo],
    [
      t("kart.taahhut"),
      kayit.taahhut && taahhut
        ? `${tarihBicimle(kayit.taahhut.baslangic, dil)} → ${tarihBicimle(kayit.taahhut.bitis, dil)} · ${t("kart.taahhutMetin", {
            yuzde: Math.round(taahhut.oran * 100),
            kalan: sureBicimle(taahhut.kalan, t),
            tarih: tarihBicimle(kayit.taahhut.bitis, dil),
          })}`
        : undefined,
    ],
    [t("form.baslangic"), tarihBicimle(kayit.baslangic, dil)],
    [t("durum.bitti"), kayit.bitis ? tarihBicimle(kayit.bitis, dil) : undefined],
    [t("form.not"), kayit.not],
  ];

  return (
    <>
      <Modal
        genis
        baslik={
          <span style={{ display: "inline-flex", gap: 12, alignItems: "center" }}>
            <Avatar ad={kayit.ad} renk={kayit.renk} /> {kayit.ad}
          </span>
        }
        kapat={kapat}
        altKisim={
          <>
            <button className="dugme tehlike" onClick={() => setSoru("sil")}>
              <Trash2 />
              {t("eylem.sil")}
            </button>
            {kayit.bitis ? (
              <button className="dugme" onClick={() => degistir((v) => kayitYenidenBaslat(v, kayit.id))}>
                <Play />
                {t("detay.yenidenBaslat")}
              </button>
            ) : (
              kayit.periyot !== "tek" && (
                <button className="dugme" onClick={() => setSoru("bitir")}>
                  <Square />
                  {t("detay.iptal")}
                </button>
              )
            )}
            <div className="sag">
              <button className="dugme birincil" onClick={duzenle}>
                <Pencil />
                {t("eylem.duzenle")}
              </button>
            </div>
          </>
        }
      >
        {durum.gecikenler.length > 0 && (
          <div className="serit kritik">
            <div className="metin">
              <strong>{t("kart.gecikenVar", { n: durum.gecikenler.length })}</strong>
            </div>
            <button className="dugme kucuk" onClick={onayAc}>
              {t("genel.onayla")}
            </button>
          </div>
        )}
        {sonraki && !bitmis && (
          <div className="panel" style={{ padding: 14, display: "flex", alignItems: "center", gap: 12, boxShadow: "none" }}>
            <div style={{ flex: 1 }}>
              <div className="soluk" style={{ fontSize: 12.5 }}>{t("detay.sonraki")}</div>
              <strong>{tarihBicimle(sonraki.tarih, dil, "uzun")}</strong>
            </div>
            <Rozet ton={donemEtiketi(sonraki, bugun, t, dil).ton}>{donemEtiketi(sonraki, bugun, t, dil).metin}</Rozet>
            {kayit.periyot !== "deneme" && (
              <button
                className="dugme kucuk"
                onClick={() =>
                  degistirGeriAlinir(
                    (v) => cevapYaz(v, kayit.id, sonraki.vade, { durum: "odendi", odemeTarihi: bugun, tutar: sonraki.tutar, paraBirimi: sonraki.paraBirimi }),
                    `${kayit.ad} · ${t("durum.odendi")}`,
                  )
                }
              >
                <CheckCircle2 />
                {t("detay.odendiIsaretle")}
              </button>
            )}
          </div>
        )}

        <section>
          <h3 style={{ fontSize: 14, marginBottom: 10 }}>{t("detay.bilgiler")}</h3>
          <dl className="detay-bilgi">
            {satirlar
              .filter(([, d]) => d)
              .map(([e, d]) => (
                <div key={e} style={{ display: "contents" }}>
                  <dt>{e}</dt>
                  <dd>{d}</dd>
                </div>
              ))}
          </dl>
        </section>

        <section>
          <h3 style={{ fontSize: 14, marginBottom: 6 }}>{t("detay.gecmis")}</h3>
          {gecmis.length === 0 ? (
            <div className="bos-durum">{t("detay.gecmisBos")}</div>
          ) : (
            <div className="liste">
              {gecmis.map((h) => (
                <div key={h.vade} className="liste-oge" style={{ cursor: "default" }}>
                  <div className="orta">
                    <strong>{tarihBicimle(h.vade, dil, "uzun")}</strong>
                    <span>
                      {h.durum === "odendi" && h.odemeTarihi ? `${t("onay.odemeTarihi")}: ${tarihBicimle(h.odemeTarihi, dil)}` : null}
                      {h.durum === "ertelendi" && h.yeniTarih ? `${t("onay.yeniTarih")}: ${tarihBicimle(h.yeniTarih, dil)}` : null}
                    </span>
                  </div>
                  {h.durum === "odendi" && (
                    <span className="tutar sayi">{tutarMetni(h.tutar ?? kayit.tutar, h.paraBirimi ?? kayit.paraBirimi, dil)}</span>
                  )}
                  {h.durum === "odendi" && <Rozet ton="iyi">{t("durum.odendi")}</Rozet>}
                  {h.durum === "ertelendi" && <Rozet ton="uyari">{t("onay.ertelendi")}</Rozet>}
                  {h.durum === "yok" && (
                    <Rozet ton="notr" ikon={<YokIkonu />}>
                      {t("durum.yok")}
                    </Rozet>
                  )}
                  <button
                    className="dugme hayalet kucuk ikon"
                    title={t("eylem.geriAl")}
                    aria-label={`${t("eylem.geriAl")} · ${tarihBicimle(h.vade, dil)}`}
                    onClick={() => degistirGeriAlinir((v) => cevapSil(v, kayit.id, h.vade), `${kayit.ad} · ${t("eylem.geriAl")}`)}
                  >
                    <Undo2 />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </Modal>
      {soru === "sil" && (
        <OnayKutusu
          mesaj={t("detay.silOnay", { ad: kayit.ad })}
          evet={t("eylem.sil")}
          tehlikeli
          sonuc={(evet) => {
            setSoru(null);
            if (evet) {
              degistirGeriAlinir((v) => kayitSil(v, kayit.id), `${kayit.ad} · ${t("eylem.sil")}`);
              kapat();
            }
          }}
        />
      )}
      {soru === "bitir" && (
        <OnayKutusu
          mesaj={t("detay.iptalOnay", { ad: kayit.ad })}
          evet={t("detay.iptal")}
          sonuc={(evet) => {
            setSoru(null);
            if (evet) degistir((v) => kayitSonlandir(v, kayit.id, bugun));
          }}
        />
      )}
    </>
  );
}
