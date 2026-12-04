/**
 * Add / edit a payment. The quick part (name, type, day, amount) is all that is required;
 * "Ayrıntılı bilgi ve taahhüt" opens the optional fields (progressive disclosure).
 */

import { ChevronDown, Sparkles } from "lucide-react";
import { useMemo, useState, type FormEvent, type KeyboardEvent } from "react";
import { ayAraligi, sonrakiAcikVade, vadeler, yilAraligi } from "../cekirdek/donemler";
import { kayitEkle, kayitGuncelle, yeniId } from "../cekirdek/islemler";
import { sablonAdi, sablonAra, type Sablon } from "../cekirdek/sablonlar";
import { taahhutBitisi } from "../cekirdek/taahhut";
import { ayEkle, aydaGun, gecerliGun, parcala, type Gun } from "../cekirdek/tarih";
import { KATEGORILER, PARA_BIRIMLERI, type Kategori, type Kayit, type ParaBirimi, type Periyot } from "../cekirdek/tipler";
import { Anahtar, Avatar, Modal } from "../arayuz/ortak";
import { tarihBicimle } from "../dil";
import { useDepo } from "../durum/Depo";

const RENKLER = ["#45b3af", "#257de0", "#6a4ce2", "#d23f3f", "#f47230", "#d6a52b", "#2fa35a", "#e0486f", "#5a6bd6", "#7a8a9a"];
const TAAHHUT_SURELERI = [6, 12, 24, 36];
const KAMPANYA_ADETLERI = Array.from({ length: 24 }, (_, i) => i + 1);

/** "1.234,56" (Turkish) or "1234.56" → 1234.56; NaN when it is not a number. */
export function tutarOku(metin: string): number {
  const t = metin.replace(/\s|₺|\$|€/g, "");
  if (!t) return Number.NaN;
  const normal = t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t;
  return /^\d+(\.\d+)?$/.test(normal) ? Number(normal) : Number.NaN;
}

function sonrakiYillik(bugun: Gun, ay: number, gun: number): Gun {
  const { yil } = parcala(bugun);
  const buYil = aydaGun(yil, ay, gun);
  return buYil >= bugun ? buYil : aydaGun(yil + 1, ay, gun);
}

/** The date shown in the form: the cycle anchor when we have one, otherwise the next yearly day. */
function yillikFormTarihi(k: Kayit, bugun: Gun): Gun {
  if (k.ilkOdeme) return k.ilkOdeme;
  const ay = k.ay ?? 1;
  const gun = k.gun ?? 1;
  const b = parcala(k.baslangic);
  if (b.ay === ay && b.gun === gun) return k.baslangic;
  return sonrakiYillik(bugun, ay, gun);
}

export function KayitFormu({ mevcut, kapat, kaydedildi }: { mevcut?: Kayit; kapat: () => void; kaydedildi?: (k: Kayit) => void }) {
  const { veri, degistir, bugun, t, bildir } = useDepo();
  const dil = veri.ayarlar.dil;
  const [ad, setAd] = useState(mevcut?.ad ?? "");
  const [renk, setRenk] = useState(mevcut?.renk ?? RENKLER[0]!);
  const [periyot, setPeriyot] = useState<Periyot>(mevcut?.periyot ?? "aylik");
  const [yillikTarih, setYillikTarih] = useState<Gun>(
    mevcut?.periyot === "yillik" ? yillikFormTarihi(mevcut, bugun) : bugun,
  );
  const [aralik, setAralik] = useState<1 | 2 | 3>(mevcut ? yilAraligi(mevcut) : 1);
  const [ayAralik, setAyAralik] = useState<1 | 2 | 3 | 4 | 5 | 6>(mevcut ? ayAraligi(mevcut) : 1);
  const [tarih, setTarih] = useState<Gun>(mevcut?.tarih ?? bugun);
  // Monthly: a date, not a day number; the day of the month comes from it.
  const [aylikTarih, setAylikTarih] = useState<Gun>(() => {
    if (mevcut?.ilkOdeme) return mevcut.ilkOdeme;
    if (mevcut?.periyot === "aylik") {
      const gecici = { ...mevcut, baslangic: bugun, bitis: undefined };
      return vadeler(gecici, bugun, ayEkle(bugun, 2))[0] ?? bugun;
    }
    return bugun;
  });
  const [denemeSonrasi, setDenemeSonrasi] = useState<"aylik" | "yillik">(mevcut?.denemeSonrasi ?? "aylik");
  const [tutar, setTutar] = useState(mevcut ? String(mevcut.tutar).replace(".", dil === "tr" ? "," : ".") : "");
  const [paraBirimi, setParaBirimi] = useState<ParaBirimi>(mevcut?.paraBirimi ?? veri.ayarlar.anaPara);
  const [kategori, setKategori] = useState<Kategori>(mevcut?.kategori ?? "diger");
  const [taahhutVar, setTaahhutVar] = useState(Boolean(mevcut?.taahhut));
  const [taahhutBas, setTaahhutBas] = useState<Gun>(mevcut?.taahhut?.baslangic ?? bugun);
  const [taahhutAy, setTaahhutAy] = useState<number>(() => {
    if (!mevcut?.taahhut) return 12;
    const ay = TAAHHUT_SURELERI.find((a) => taahhutBitisi(mevcut.taahhut!.baslangic, a) === mevcut.taahhut!.bitis);
    return ay ?? 0;
  });
  const [taahhutOzelBitis, setTaahhutOzelBitis] = useState<Gun>(mevcut?.taahhut?.bitis ?? taahhutBitisi(bugun, 12));
  const [odemeYontemi, setOdemeYontemi] = useState(mevcut?.odemeYontemi ?? "");
  const [otomatik, setOtomatik] = useState(mevcut?.otomatikTalimat ?? false);
  const [aboneNo, setAboneNo] = useState(mevcut?.aboneNo ?? "");
  const [not, setNot] = useState(mevcut?.not ?? "");
  const [baslangic, setBaslangic] = useState<Gun>(mevcut?.baslangic ?? bugun);
  const [kampanyaVar, setKampanyaVar] = useState(Boolean(mevcut?.kampanya));
  const [kampanyaTutar, setKampanyaTutar] = useState(mevcut?.kampanya ? String(mevcut.kampanya.tutar).replace(".", dil === "tr" ? "," : ".") : "");
  const [kampanyaAdet, setKampanyaAdet] = useState(mevcut?.kampanya?.adet ?? 3);
  const [kampanyaIlk, setKampanyaIlk] = useState<Gun>(mevcut?.kampanya?.ilk ?? bugun);
  const [detayAcik, setDetayAcik] = useState(
    Boolean(
      mevcut &&
        (mevcut.taahhut ||
          mevcut.kampanya ||
          mevcut.odemeYontemi ||
          mevcut.aboneNo ||
          mevcut.not ||
          mevcut.otomatikTalimat ||
          mevcut.kategori !== "diger" ||
          (mevcut.ayAraligi !== undefined && mevcut.ayAraligi > 1) ||
          (mevcut.yilAraligi !== undefined && mevcut.yilAraligi > 1)),
    ),
  );
  const [oneriAcik, setOneriAcik] = useState(false);
  const [oneriIndeks, setOneriIndeks] = useState(0);
  const [denendi, setDenendi] = useState(false);

  const oneriler = useMemo(() => sablonAra(ad, dil).slice(0, 8), [ad, dil]);
  const tutarSayi = tutarOku(tutar);
  // While a date is being typed the input is "" (or a year like 0002): never compute with it.
  const taahhutBitis = taahhutAy === 0 ? taahhutOzelBitis : gecerliGun(taahhutBas) ? taahhutBitisi(taahhutBas, taahhutAy) : "";

  const kampanyaOlabilir = periyot === "aylik" || periyot === "yillik";
  const siradakiYillik = useMemo(() => {
    if (periyot !== "yillik" || !gecerliGun(yillikTarih)) return undefined;
    const p = parcala(yillikTarih);
    const gecici: Kayit = {
      id: "",
      ad: "",
      renk: "",
      periyot: "yillik",
      ay: p.ay,
      gun: p.gun,
      tutar: 0,
      paraBirimi,
      kategori,
      baslangic: yillikTarih,
      olusturma: yillikTarih,
    };
    if (aralik > 1) {
      gecici.yilAraligi = aralik === 3 ? 3 : 2;
      gecici.ilkOdeme = yillikTarih;
    }
    return sonrakiAcikVade(gecici, bugun);
  }, [periyot, yillikTarih, aralik, bugun, paraBirimi, kategori]);
  const siradakiAylik = useMemo(() => {
    if (periyot !== "aylik" || !gecerliGun(aylikTarih)) return undefined;
    const gecici: Kayit = {
      id: "",
      ad: "",
      renk: "",
      periyot: "aylik",
      gun: parcala(aylikTarih).gun,
      tutar: 0,
      paraBirimi,
      kategori,
      baslangic: aylikTarih,
      olusturma: aylikTarih,
      ilkOdeme: aylikTarih,
    };
    if (ayAralik !== 1) gecici.ayAraligi = ayAralik;
    return sonrakiAcikVade(gecici, bugun);
  }, [periyot, aylikTarih, ayAralik, bugun, paraBirimi, kategori]);
  const kampanyaSayi = tutarOku(kampanyaTutar);

  /** The first due day from today for the schedule being typed: where a new campaign starts. */
  function sonrakiVade(): Gun {
    if (periyot === "yillik") return siradakiYillik ?? bugun;
    if (periyot === "aylik") return siradakiAylik ?? bugun;
    return bugun;
  }

  const hatalar = {
    ad: ad.trim() ? undefined : t("form.hataAd"),
    tutar: Number.isFinite(tutarSayi) && tutarSayi >= 0 ? undefined : t("form.hataTutar"),
    tarih:
      (periyot === "yillik" && !gecerliGun(yillikTarih)) ||
      (periyot === "aylik" && !gecerliGun(aylikTarih)) || ((periyot === "tek" || periyot === "deneme") && !gecerliGun(tarih)) || !gecerliGun(baslangic)
        ? t("form.hataTarih")
        : undefined,
    taahhut: taahhutVar && (!gecerliGun(taahhutBas) || !gecerliGun(taahhutBitis) || taahhutBitis <= taahhutBas) ? t("form.hataTaahhut") : undefined,
    kampanya:
      kampanyaOlabilir && kampanyaVar && (!Number.isFinite(kampanyaSayi) || kampanyaSayi < 0 || !gecerliGun(kampanyaIlk)) ? t("form.hataKampanya") : undefined,
  };
  const gecerli = !hatalar.ad && !hatalar.tutar && !hatalar.tarih && !hatalar.taahhut && !hatalar.kampanya;

  function sablonSec(s: Sablon) {
    setAd(sablonAdi(s, dil));
    setKategori(s.kategori);
    setPeriyot(s.periyot);
    setRenk(s.renk);
    setOneriAcik(false);
  }

  function oneriTus(e: KeyboardEvent<HTMLInputElement>) {
    if (!oneriAcik || oneriler.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOneriIndeks((i) => (i + 1) % oneriler.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setOneriIndeks((i) => (i - 1 + oneriler.length) % oneriler.length);
    } else if (e.key === "Enter") {
      const s = oneriler[oneriIndeks];
      if (s) {
        e.preventDefault();
        sablonSec(s);
      }
    } else if (e.key === "Escape") {
      e.stopPropagation();
      setOneriAcik(false);
    }
  }

  function kaydet(e?: FormEvent) {
    e?.preventDefault();
    setDenendi(true);
    if (!gecerli) {
      if (hatalar.taahhut || hatalar.kampanya) setDetayAcik(true);
      return;
    }
    const kayit: Kayit = {
      id: mevcut?.id ?? yeniId(),
      ad: ad.trim(),
      renk,
      periyot,
      tutar: Math.round(tutarSayi * 100) / 100,
      paraBirimi,
      kategori,
      baslangic,
      olusturma: mevcut?.olusturma ?? bugun,
    };
    if (mevcut?.bitis) kayit.bitis = mevcut.bitis;
    if (periyot === "aylik") {
      kayit.gun = parcala(aylikTarih).gun;
      kayit.ilkOdeme = aylikTarih;
      if (ayAralik !== 1) kayit.ayAraligi = ayAralik;
      // A first payment later than the tracking start: nothing is due before it.
      if (aylikTarih > kayit.baslangic) kayit.baslangic = aylikTarih;
    }
    if (periyot === "yillik") {
      const p = parcala(yillikTarih);
      kayit.ay = p.ay;
      kayit.gun = p.gun;
      if (aralik > 1) {
        kayit.yilAraligi = aralik === 3 ? 3 : 2;
        kayit.ilkOdeme = yillikTarih;
      }
      // A first yearly payment set before the tracking start would never be asked about.
      if (yillikTarih < kayit.baslangic) kayit.baslangic = yillikTarih;
    }
    if (periyot === "tek" || periyot === "deneme") {
      kayit.tarih = tarih;
      if (tarih < kayit.baslangic) kayit.baslangic = tarih;
    }
    if (periyot === "deneme") kayit.denemeSonrasi = denemeSonrasi;
    if (taahhutVar) kayit.taahhut = { baslangic: taahhutBas, bitis: taahhutBitis };
    if (kampanyaOlabilir && kampanyaVar) kayit.kampanya = { tutar: Math.round(kampanyaSayi * 100) / 100, ilk: kampanyaIlk, adet: kampanyaAdet };
    if (odemeYontemi.trim()) kayit.odemeYontemi = odemeYontemi.trim();
    if (otomatik) kayit.otomatikTalimat = true;
    if (aboneNo.trim()) kayit.aboneNo = aboneNo.trim();
    if (not.trim()) kayit.not = not.trim();
    degistir((v) => (mevcut ? kayitGuncelle(v, kayit) : kayitEkle(v, kayit)));
    bildir(`${kayit.ad} · ${t("eylem.kaydet")} ✓`);
    kaydedildi?.(kayit);
    kapat();
  }

  const goster = (h?: string) => (denendi ? h : undefined);

  return (
    <Modal
      baslik={mevcut ? t("form.duzenleBaslik") : t("form.yeniBaslik")}
      kapat={kapat}
      altKisim={
        <div className="sag">
          <button className="dugme" type="button" onClick={kapat}>
            {t("eylem.vazgec")}
          </button>
          <button className="dugme birincil" type="button" onClick={() => kaydet()}>
            {t("eylem.kaydet")}
          </button>
        </div>
      }
    >
      <form onSubmit={kaydet} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div className="alan">
          <label htmlFor="f-ad">{t("form.ad")}</label>
          <div className="oneri-kutusu">
            <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
              <Avatar ad={ad || "?"} renk={renk} />
              <input
                id="f-ad"
                className="girdi"
                value={ad}
                placeholder={t("form.adIpucu")}
                autoComplete="off"
                aria-invalid={Boolean(goster(hatalar.ad))}
                aria-autocomplete="list"
                aria-expanded={oneriAcik}
                onChange={(e) => {
                  setAd(e.target.value);
                  setOneriAcik(true);
                  setOneriIndeks(0);
                }}
                onFocus={() => setOneriAcik(true)}
                onBlur={() => window.setTimeout(() => setOneriAcik(false), 150)}
                onKeyDown={oneriTus}
                maxLength={80}
                data-ilk-odak
              />
            </div>
            {oneriAcik && oneriler.length > 0 && (
              <div className="oneriler" role="listbox" aria-label={t("form.sablonlar")}>
                {oneriler.map((s, i) => (
                  <button
                    key={s.tr}
                    type="button"
                    role="option"
                    aria-selected={i === oneriIndeks}
                    data-aktif={i === oneriIndeks}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => sablonSec(s)}
                  >
                    <Avatar ad={s.tr} renk={s.renk} kucuk />
                    <span>{sablonAdi(s, dil)}</span>
                    {s.arvelx && <span className="rozet vurgu">{t("form.arvelxUrunu")}</span>}
                    <span className="kategori">{t(`kategori.${s.kategori}`)}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          {goster(hatalar.ad) && <span className="hata">{hatalar.ad}</span>}
        </div>

        <div className="alan">
          <span className="etiket">{t("form.periyot")}</span>
          <div className="cip-satir" role="group" aria-label={t("form.periyot")}>
            {(["aylik", "yillik", "tek", "deneme"] as const).map((p) => (
              <button key={p} type="button" className="cip" aria-pressed={periyot === p} onClick={() => setPeriyot(p)}>
                {t(`periyot.${p}`)}
              </button>
            ))}
          </div>
        </div>

        <div className="alan-satir">
          {periyot === "aylik" && (
            <div className="alan">
              <label htmlFor="f-ilk">{t("form.ilkOdeme")}</label>
              <input id="f-ilk" type="date" className="girdi" value={aylikTarih} onChange={(e) => setAylikTarih(e.target.value)} />
              {siradakiAylik && (
                <span className="ipucu">
                  {ayAralik === 1
                    ? t("form.aylikIpucu", { tarih: tarihBicimle(siradakiAylik, dil) })
                    : t("form.aylikIpucuCok", { n: ayAralik, tarih: tarihBicimle(siradakiAylik, dil) })}
                </span>
              )}
            </div>
          )}
          {periyot === "yillik" && (
            <div className="alan">
              <label htmlFor="f-yillik">{t("form.yillikTarih")}</label>
              <input id="f-yillik" type="date" className="girdi" value={yillikTarih} onChange={(e) => setYillikTarih(e.target.value)} />
              {siradakiYillik && (
                <span className="ipucu">
                  {aralik === 1
                    ? t("form.yillikIpucu", { tarih: tarihBicimle(siradakiYillik, dil) })
                    : t("form.yillikIpucuCok", { n: aralik, tarih: tarihBicimle(siradakiYillik, dil) })}
                </span>
              )}
            </div>
          )}
          {(periyot === "tek" || periyot === "deneme") && (
            <div className="alan">
              <label htmlFor="f-tarih">{periyot === "tek" ? t("form.tekTarih") : t("form.denemeTarih")}</label>
              <input id="f-tarih" type="date" className="girdi" value={tarih} onChange={(e) => setTarih(e.target.value)} />
            </div>
          )}
          <div className="alan">
            <label htmlFor="f-tutar">{periyot === "deneme" ? t("form.denemeTutar") : t("form.tutar")}</label>
            <div className="tutar-girdi">
              <input
                id="f-tutar"
                className="girdi sayi"
                inputMode="decimal"
                value={tutar}
                placeholder="0,00"
                aria-invalid={Boolean(goster(hatalar.tutar))}
                onChange={(e) => setTutar(e.target.value)}
              />
              <select className="girdi" value={paraBirimi} onChange={(e) => setParaBirimi(e.target.value as ParaBirimi)} aria-label={t("csv.paraBirimi")}>
                {PARA_BIRIMLERI.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
            {goster(hatalar.tutar) && <span className="hata">{hatalar.tutar}</span>}
          </div>
        </div>
        {goster(hatalar.tarih) && <span className="hata" style={{ color: "var(--kritik-metin)", fontSize: 12 }}>{hatalar.tarih}</span>}

        {periyot === "deneme" && (
          <div className="alan">
            <span className="etiket">{t("form.denemeSonrasi")}</span>
            <div className="cip-satir">
              {(["aylik", "yillik"] as const).map((p) => (
                <button key={p} type="button" className="cip" aria-pressed={denemeSonrasi === p} onClick={() => setDenemeSonrasi(p)}>
                  {t(`periyot.${p}`)}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="acilir" data-acik={detayAcik}>
          <button type="button" onClick={() => setDetayAcik((a) => !a)} aria-expanded={detayAcik}>
            <Sparkles size={16} style={{ color: "var(--vurgu)", marginLeft: 0, transform: "none" }} />
            {t("form.detay")} <span className="alt">· {t("form.detayAlt")}</span>
            <ChevronDown />
          </button>
          {detayAcik && (
            <div className="govde">
              {(periyot === "aylik" || periyot === "yillik") && (
                <div className="alan">
                  <span className="etiket" id="f-aralik-etiket">
                    {periyot === "aylik" ? t("form.ayAraligi") : t("form.yilAraligi")}
                  </span>
                  <div className="cip-satir" role="group" aria-labelledby="f-aralik-etiket">
                    {periyot === "aylik"
                      ? ([1, 2, 3, 4, 5, 6] as const).map((n) => (
                          <button key={n} type="button" className="cip" aria-pressed={ayAralik === n} onClick={() => setAyAralik(n)}>
                            {n === 1 ? t("form.herAy") : t("form.aydaBir", { n })}
                          </button>
                        ))
                      : ([1, 2, 3] as const).map((n) => (
                          <button key={n} type="button" className="cip" aria-pressed={aralik === n} onClick={() => setAralik(n)}>
                            {t(n === 1 ? "form.birYil" : n === 2 ? "form.ikiYil" : "form.ucYil")}
                          </button>
                        ))}
                  </div>
                </div>
              )}
              <div className="alan-satir">
                <div className="alan">
                  <label htmlFor="f-kategori">{t("form.kategori")}</label>
                  <select id="f-kategori" className="girdi" value={kategori} onChange={(e) => setKategori(e.target.value as Kategori)}>
                    {KATEGORILER.map((k) => (
                      <option key={k} value={k}>
                        {t(`kategori.${k}`)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="alan">
                  <span className="etiket">{t("form.renk")}</span>
                  <div className="renkler" role="group" aria-label={t("form.renk")}>
                    {RENKLER.map((r) => (
                      <button key={r} type="button" style={{ background: r }} aria-pressed={renk === r} aria-label={r} onClick={() => setRenk(r)} />
                    ))}
                  </div>
                </div>
              </div>

              <Anahtar secili={taahhutVar} degisti={setTaahhutVar} baslik={t("form.taahhutVar")} />
              {taahhutVar && (
                <div className="alan-satir">
                  <div className="alan">
                    <label htmlFor="f-tbas">{t("form.taahhutBas")}</label>
                    <input id="f-tbas" type="date" className="girdi" value={taahhutBas} onChange={(e) => setTaahhutBas(e.target.value)} />
                  </div>
                  <div className="alan">
                    <span className="etiket">{t("form.taahhutSure")}</span>
                    <div className="cip-satir">
                      {TAAHHUT_SURELERI.map((a) => (
                        <button key={a} type="button" className="cip" aria-pressed={taahhutAy === a} onClick={() => setTaahhutAy(a)}>
                          {t("form.ay", { n: a })}
                        </button>
                      ))}
                      <button type="button" className="cip" aria-pressed={taahhutAy === 0} onClick={() => setTaahhutAy(0)}>
                        {t("form.taahhutOzel")}
                      </button>
                    </div>
                  </div>
                  <div className="alan">
                    <label htmlFor="f-tbit">{t("form.taahhutBitis")}</label>
                    <input
                      id="f-tbit"
                      type="date"
                      className="girdi"
                      value={taahhutBitis}
                      disabled={taahhutAy !== 0}
                      aria-invalid={Boolean(goster(hatalar.taahhut))}
                      onChange={(e) => setTaahhutOzelBitis(e.target.value)}
                    />
                    {goster(hatalar.taahhut) && <span className="hata">{hatalar.taahhut}</span>}
                  </div>
                </div>
              )}

              {kampanyaOlabilir && (
                <>
                  <Anahtar
                    secili={kampanyaVar}
                    degisti={(acik) => {
                      setKampanyaVar(acik);
                      if (acik && !mevcut?.kampanya) setKampanyaIlk(sonrakiVade());
                    }}
                    baslik={t("form.kampanyaVar")}
                    aciklama={t("form.kampanyaAlt")}
                  />
                  {kampanyaVar && (
                    <div className="alan-satir uclu">
                      <div className="alan">
                        <label htmlFor="f-ktutar">{t("form.kampanyaTutar")}</label>
                        <input
                          id="f-ktutar"
                          className="girdi sayi"
                          inputMode="decimal"
                          value={kampanyaTutar}
                          placeholder="0,00"
                          aria-invalid={Boolean(goster(hatalar.kampanya))}
                          onChange={(e) => setKampanyaTutar(e.target.value)}
                        />
                      </div>
                      <div className="alan">
                        <label htmlFor="f-kadet">{t("form.kampanyaAdet")}</label>
                        <select id="f-kadet" className="girdi" value={kampanyaAdet} onChange={(e) => setKampanyaAdet(Number(e.target.value))}>
                          {KAMPANYA_ADETLERI.map((n) => (
                            <option key={n} value={n}>
                              {periyot === "aylik" && ayAralik === 1 ? t("form.ay", { n }) : periyot === "yillik" && aralik === 1 ? t("form.yil", { n }) : t("form.odemeAdet", { n })}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="alan">
                        <label htmlFor="f-kilk">{t("form.kampanyaIlk")}</label>
                        <input id="f-kilk" type="date" className="girdi" value={kampanyaIlk} onChange={(e) => setKampanyaIlk(e.target.value)} />
                      </div>
                      {goster(hatalar.kampanya) ? (
                        <span className="hata">{hatalar.kampanya}</span>
                      ) : (
                        Number.isFinite(kampanyaSayi) &&
                        Number.isFinite(tutarSayi) && (
                          <span className="ipucu" style={{ gridColumn: "1 / -1" }}>
                            {t("form.kampanyaOzet", {
                              adet:
                                periyot === "aylik" && ayAralik === 1
                                  ? t("form.ay", { n: kampanyaAdet })
                                  : periyot === "yillik" && aralik === 1
                                    ? t("form.yil", { n: kampanyaAdet })
                                    : t("form.odemeAdet", { n: kampanyaAdet }),
                              kampanya: `${kampanyaTutar} ${paraBirimi}`,
                              tutar: `${tutar} ${paraBirimi}`,
                            })}
                          </span>
                        )
                      )}
                    </div>
                  )}
                </>
              )}

              <div className="alan-satir">
                <div className="alan">
                  <label htmlFor="f-yontem">{t("form.odemeYontemi")}</label>
                  <input id="f-yontem" className="girdi" value={odemeYontemi} placeholder={t("form.odemeYontemiIpucu")} maxLength={120} onChange={(e) => setOdemeYontemi(e.target.value)} />
                </div>
                <div className="alan">
                  <label htmlFor="f-abone">{t("form.aboneNo")}</label>
                  <input id="f-abone" className="girdi" value={aboneNo} maxLength={120} onChange={(e) => setAboneNo(e.target.value)} />
                </div>
              </div>
              <Anahtar secili={otomatik} degisti={setOtomatik} baslik={t("form.otomatik")} aciklama={t("form.otomatikAlt")} />
              <div className="alan">
                <label htmlFor="f-not">{t("form.not")}</label>
                <textarea id="f-not" className="girdi" value={not} maxLength={2000} onChange={(e) => setNot(e.target.value)} />
              </div>
              <div className="alan" style={{ maxWidth: 260 }}>
                <label htmlFor="f-baslangic">{t("form.baslangic")}</label>
                <input id="f-baslangic" type="date" className="girdi" value={baslangic} onChange={(e) => setBaslangic(e.target.value)} />
                <span className="ipucu">{t("form.baslangicAlt")}</span>
              </div>
            </div>
          )}
        </div>
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}
