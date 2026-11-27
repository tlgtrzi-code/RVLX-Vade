/** The welcome screen (first run) and the ARVELX products window. */

import { ExternalLink, Plus, Sparkles } from "lucide-react";
import { ARVELX_SITE, URUNLER } from "../arvelx";
import { ornekVeriEkle } from "../cekirdek/ornekVeri";
import type { Dil } from "../cekirdek/tipler";
import { Anahtar, Modal } from "../arayuz/ortak";
import { SosyalDugmeler } from "../arayuz/Sosyal";
import { useDepo } from "../durum/Depo";
import { baglantiAc } from "../platform/kopru";

export function IlkKurulum({ bitti }: { bitti: (yeniEkle: boolean) => void }) {
  const { veri, degistir, bugun, t } = useDepo();
  const tamamla = (ornek: boolean) => {
    degistir((v) => {
      const sonra = { ...v, meta: { ...v.meta, ilkKurulumBitti: true } };
      return ornek ? ornekVeriEkle(sonra, bugun) : sonra;
    });
    bitti(!ornek);
  };
  return (
    <div className="perde">
      <div className="modal" role="dialog" aria-modal="true" aria-label={t("kurulum.baslik")}>
        <div className="karsilama">
          <img src="/logo.png" alt="" />
          <h2>{t("kurulum.baslik")}</h2>
          <p>{t("kurulum.metin")}</p>
        </div>
        <div className="modal-govde">
          <div className="secenek-izgara">
            <button className="secenek" onClick={() => tamamla(true)}>
              <Sparkles />
              <strong>{t("kurulum.ornek")}</strong>
              <span>{t("kurulum.ornekAlt")}</span>
            </button>
            <button className="secenek" onClick={() => tamamla(false)} data-ilk-odak>
              <Plus />
              <strong>{t("kurulum.bos")}</strong>
              <span>{t("kurulum.bosAlt")}</span>
            </button>
          </div>
          <Anahtar
            secili={veri.ayarlar.acilistaKontrol}
            degisti={(acik) => degistir((v) => ({ ...v, ayarlar: { ...v.ayarlar, acilistaKontrol: acik } }))}
            baslik={t("ayar.acilistaKontrol")}
            aciklama={t("ayar.acilistaKontrolAlt")}
          />
          <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
            {(["tr", "en"] as Dil[]).map((d) => (
              <button
                key={d}
                className="cip"
                aria-pressed={veri.ayarlar.dil === d}
                onClick={() => degistir((v) => ({ ...v, ayarlar: { ...v.ayarlar, dil: d } }))}
              >
                {d === "tr" ? "Türkçe" : "English"}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function ArvelxUrunleri({ kapat }: { kapat: () => void }) {
  const { t } = useDepo();
  return (
    <Modal
      genis
      baslik={t("arvelx.urunler")}
      alt={t("arvelx.urunlerAlt")}
      kapat={kapat}
      altKisim={
        <>
          <SosyalDugmeler />
          <div className="sag">
            <button className="dugme birincil" onClick={() => void baglantiAc(ARVELX_SITE)}>
              <ExternalLink />
              {t("arvelx.site")}
            </button>
          </div>
        </>
      }
    >
      <div className="urun-izgara">
        {URUNLER.map((u) => (
          <div key={u.ad} className="urun-kart">
            <div className="bas">
              <img src="/arvelx-mark.png" alt="" width={28} height={28} />
              <div>
                <strong>{u.ad}</strong>
                <div className="cok-soluk" style={{ fontSize: 12 }}>
                  {u.platform}
                </div>
              </div>
            </div>
            <p>{t(u.aciklama)}</p>
            <button className="dugme kucuk" onClick={() => void baglantiAc(u.url)}>
              {t("arvelx.incele")}
              <ExternalLink />
            </button>
          </div>
        ))}
      </div>
    </Modal>
  );
}
