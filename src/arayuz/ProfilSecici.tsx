/**
 * Multi-profile switcher and manager:
 * - `KenarProfilKutusu`: compact profile card in the left sidebar with instant switching,
 *   renaming (including changing the default "arvelx" name), and "+ Yeni profil ekle".
 * - `AyarlarProfilBolumu`: full profile management section on the Settings page.
 */

import { Check, ChevronDown, Pencil, Plus, Trash2, Users } from "lucide-react";
import { useState, type FormEvent } from "react";
import { aktifProfil, profilAdlandir, profilEkle, profilSec, profilSil } from "../cekirdek/islemler";
import type { Profil } from "../cekirdek/tipler";
import { useDepo } from "../durum/Depo";
import { basHarf } from "./gorunum";
import { Modal, OnayKutusu, Rozet } from "./ortak";

const PROFIL_RENKLERI = [
  "#22857f",
  "#338ced",
  "#8a6bd6",
  "#e76624",
  "#00a888",
  "#e24d8b",
  "#d28e05",
] as const;

export function profilRengi(id: string, sira = 0): string {
  let toplam = sira;
  for (let i = 0; i < id.length; i += 1) toplam += id.charCodeAt(i);
  return PROFIL_RENKLERI[toplam % PROFIL_RENKLERI.length]!;
}

function ProfilFormModali({
  mod,
  kapat,
  kaydet,
}: {
  mod: { tur: "yeni" } | { tur: "duzenle"; profil: Profil };
  kapat: () => void;
  kaydet: (ad: string) => void;
}) {
  const { t } = useDepo();
  const [ad, setAd] = useState(mod.tur === "duzenle" ? mod.profil.ad : "");
  const [hata, setHata] = useState(false);

  const gonder = (e: FormEvent) => {
    e.preventDefault();
    const temiz = ad.trim();
    if (!temiz) {
      setHata(true);
      return;
    }
    kaydet(temiz);
  };

  return (
    <Modal
      baslik={mod.tur === "yeni" ? t("profil.yeniBaslik") : t("profil.duzenleBaslik")}
      alt={t("profil.ayarAlt")}
      kapat={kapat}
      altKisim={
        <div className="sag">
          <button type="button" className="dugme" onClick={kapat}>
            {t("eylem.vazgec")}
          </button>
          <button type="submit" form="profil-form" className="dugme birincil">
            {t("eylem.kaydet")}
          </button>
        </div>
      }
    >
      <form id="profil-form" onSubmit={gonder} className="alan">
        <label htmlFor="profil-ad-girdi">{t("profil.ad")}</label>
        <input
          id="profil-ad-girdi"
          className="girdi"
          value={ad}
          maxLength={60}
          placeholder={t("profil.adIpucu")}
          aria-invalid={hata}
          onChange={(e) => {
            setAd(e.target.value);
            if (hata) setHata(false);
          }}
          data-ilk-odak
        />
        {hata && <span className="hata">{t("profil.hataAd")}</span>}
      </form>
    </Modal>
  );
}

/** Compact profile switcher and manager inside the left sidebar (`Kenar.tsx`). */
export function KenarProfilKutusu() {
  const { veri, degistir, degistirGeriAlinir, t, bildir } = useDepo();
  const [acik, setAcik] = useState(false);
  const [modal, setModal] = useState<{ tur: "yeni" } | { tur: "duzenle"; profil: Profil } | null>(null);
  const [silinecek, setSilinecek] = useState<Profil | null>(null);

  const aktif = aktifProfil(veri);
  const profiller = veri.profiller.length > 0 ? veri.profiller : [aktif];
  const aktifSira = Math.max(0, profiller.findIndex((p) => p.id === aktif.id));

  const sec = (p: Profil) => {
    setAcik(false);
    if (p.id === aktif.id) return;
    degistir((v) => profilSec(v, p.id));
    bildir(t("profil.gecildi", { ad: p.ad }));
  };

  return (
    <div className="kenar-profil-kapsayici">
      <div className="kenar-profil-ust">
        <button
          type="button"
          className="kenar-profil-secici"
          aria-expanded={acik}
          onClick={() => setAcik((x) => !x)}
        >
          <span className="profil-avatar" style={{ background: profilRengi(aktif.id, aktifSira) }}>
            {basHarf(aktif.ad)}
          </span>
          <span className="orta">
            <strong>{aktif.ad}</strong>
            <small>{t("profil.kayitSayisi", { n: veri.kayitlar.length })}</small>
          </span>
          <ChevronDown className={`ok${acik ? " acik" : ""}`} />
        </button>
        <button
          type="button"
          className="kenar-profil-ikon"
          title={t("profil.duzenleBaslik")}
          aria-label={t("profil.duzenleBaslik")}
          onClick={() => setModal({ tur: "duzenle", profil: aktif })}
        >
          <Pencil size={13} />
        </button>
        <button
          type="button"
          className="kenar-profil-ikon vurgu"
          title={t("profil.yeni")}
          aria-label={t("profil.yeni")}
          onClick={() => setModal({ tur: "yeni" })}
        >
          <Plus size={15} />
        </button>
      </div>

      {acik && (
        <div className="kenar-profil-panel">
          <div className="kenar-profil-liste">
            {profiller.map((p, idx) => {
              const secili = p.id === aktif.id;
              const kayitAdet = secili ? veri.kayitlar.length : p.kayitlar.length;
              return (
                <div key={p.id} className={`kenar-profil-oge${secili ? " aktif" : ""}`}>
                  <button
                    type="button"
                    className="sec-dugme"
                    onClick={() => sec(p)}
                  >
                    <span className="profil-avatar kucuk" style={{ background: profilRengi(p.id, idx) }}>
                      {basHarf(p.ad)}
                    </span>
                    <span className="metin">
                      <strong>{p.ad}</strong>
                      <small>{t("profil.kayitSayisi", { n: kayitAdet })}</small>
                    </span>
                    {secili && <Check size={14} className="secili-ikon" />}
                  </button>
                  <button
                    type="button"
                    className="kucuk-aksiyon"
                    title={t("profil.duzenleBaslik")}
                    aria-label={`${p.ad} · ${t("profil.duzenleBaslik")}`}
                    onClick={() => setModal({ tur: "duzenle", profil: p })}
                  >
                    <Pencil size={12} />
                  </button>
                  {profiller.length > 1 && (
                    <button
                      type="button"
                      className="kucuk-aksiyon tehlike"
                      title={t("eylem.sil")}
                      aria-label={`${p.ad} · ${t("eylem.sil")}`}
                      onClick={() => setSilinecek(p)}
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          <button
            type="button"
            className="kenar-profil-ekle"
            onClick={() => {
              setAcik(false);
              setModal({ tur: "yeni" });
            }}
          >
            <Plus size={14} />
            {t("profil.yeni")}
          </button>
        </div>
      )}

      {modal && (
        <ProfilFormModali
          mod={modal}
          kapat={() => setModal(null)}
          kaydet={(yeniAd) => {
            const m = modal;
            setModal(null);
            setAcik(false);
            if (m.tur === "yeni") {
              degistir((v) => profilEkle(v, yeniAd));
              bildir(t("profil.eklendi", { ad: yeniAd }));
            } else {
              degistir((v) => profilAdlandir(v, m.profil.id, yeniAd));
              bildir(t("profil.adlandirildi", { ad: yeniAd }));
            }
          }}
        />
      )}

      {silinecek && (
        <OnayKutusu
          mesaj={t("profil.silOnay", {
            ad: silinecek.ad,
            n: silinecek.id === aktif.id ? veri.kayitlar.length : silinecek.kayitlar.length,
          })}
          evet={t("eylem.sil")}
          tehlikeli
          sonuc={(evet) => {
            const p = silinecek;
            setSilinecek(null);
            if (evet) {
              degistirGeriAlinir((v) => profilSil(v, p.id), t("profil.silindi", { ad: p.ad }));
            }
          }}
        />
      )}
    </div>
  );
}

/** Full profile management card for the Settings (`Ayarlar.tsx`) screen. */
export function AyarlarProfilBolumu() {
  const { veri, degistir, degistirGeriAlinir, t, bildir } = useDepo();
  const [modal, setModal] = useState<{ tur: "yeni" } | { tur: "duzenle"; profil: Profil } | null>(null);
  const [silinecek, setSilinecek] = useState<Profil | null>(null);

  const aktif = aktifProfil(veri);
  const profiller = veri.profiller.length > 0 ? veri.profiller : [aktif];

  return (
    <section className="panel ayar-bolum">
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
        <div>
          <h2 style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Users size={17} style={{ color: "var(--vurgu)" }} />
            {t("profil.baslik")}
          </h2>
          <p style={{ margin: "2px 0 0", color: "var(--metin-3)", fontSize: 12.5 }}>{t("profil.ayarAlt")}</p>
        </div>
        <button type="button" className="dugme birincil" onClick={() => setModal({ tur: "yeni" })}>
          <Plus />
          {t("profil.yeni")}
        </button>
      </div>

      <div className="ayar-profil-liste">
        {profiller.map((p, idx) => {
          const secili = p.id === aktif.id;
          const kayitAdet = secili ? veri.kayitlar.length : p.kayitlar.length;
          return (
            <div key={p.id} className={`ayar-profil-satir${secili ? " aktif" : ""}`}>
              <span className="profil-avatar" style={{ background: profilRengi(p.id, idx) }}>
                {basHarf(p.ad)}
              </span>
              <div className="orta">
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <strong>{p.ad}</strong>
                  {secili && <Rozet ton="vurgu">{t("profil.aktif")}</Rozet>}
                </div>
                <span className="soluk" style={{ fontSize: 12.5 }}>
                  {t("profil.kayitSayisi", { n: kayitAdet })}
                </span>
              </div>
              <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                {!secili && (
                  <button
                    type="button"
                    className="dugme kucuk"
                    onClick={() => {
                      degistir((v) => profilSec(v, p.id));
                      bildir(t("profil.gecildi", { ad: p.ad }));
                    }}
                  >
                    <Check />
                    {t("eylem.tamam")}
                  </button>
                )}
                <button
                  type="button"
                  className="dugme kucuk"
                  onClick={() => setModal({ tur: "duzenle", profil: p })}
                >
                  <Pencil />
                  {t("eylem.duzenle")}
                </button>
                {profiller.length > 1 && (
                  <button
                    type="button"
                    className="dugme kucuk tehlike"
                    onClick={() => setSilinecek(p)}
                  >
                    <Trash2 />
                    {t("eylem.sil")}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {modal && (
        <ProfilFormModali
          mod={modal}
          kapat={() => setModal(null)}
          kaydet={(yeniAd) => {
            const m = modal;
            setModal(null);
            if (m.tur === "yeni") {
              degistir((v) => profilEkle(v, yeniAd));
              bildir(t("profil.eklendi", { ad: yeniAd }));
            } else {
              degistir((v) => profilAdlandir(v, m.profil.id, yeniAd));
              bildir(t("profil.adlandirildi", { ad: yeniAd }));
            }
          }}
        />
      )}

      {silinecek && (
        <OnayKutusu
          mesaj={t("profil.silOnay", {
            ad: silinecek.ad,
            n: silinecek.id === aktif.id ? veri.kayitlar.length : silinecek.kayitlar.length,
          })}
          evet={t("eylem.sil")}
          tehlikeli
          sonuc={(evet) => {
            const p = silinecek;
            setSilinecek(null);
            if (evet) {
              degistirGeriAlinir((v) => profilSil(v, p.id), t("profil.silindi", { ad: p.ad }));
            }
          }}
        />
      )}
    </section>
  );
}
