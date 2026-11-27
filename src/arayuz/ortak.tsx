/** Small building blocks used on every screen. */

import { AlertTriangle, CheckCircle2, Clock, MinusCircle, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useDepo } from "../durum/Depo";
import type { Ton } from "./gorunum";
import { basHarf } from "./gorunum";

export function Modal({
  baslik,
  alt,
  kapat,
  children,
  altKisim,
  genis,
}: {
  baslik: ReactNode;
  alt?: ReactNode;
  kapat: () => void;
  children: ReactNode;
  altKisim?: ReactNode;
  genis?: boolean;
}) {
  const { t } = useDepo();
  const kutu = useRef<HTMLDivElement>(null);
  const baslikId = useId();
  useEffect(() => {
    const onceki = document.activeElement as HTMLElement | null;
    const ilk = kutu.current?.querySelector<HTMLElement>("[data-ilk-odak], input, select, textarea, button:not(.kapat)");
    ilk?.focus();
    const tus = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        kapat();
      }
    };
    window.addEventListener("keydown", tus);
    return () => {
      window.removeEventListener("keydown", tus);
      onceki?.focus?.();
    };
    // Only on open: focusing again on every render would steal the caret.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="perde" onMouseDown={(e) => e.target === e.currentTarget && kapat()}>
      <div className={`modal${genis ? " genis" : ""}`} role="dialog" aria-modal="true" aria-labelledby={baslikId} ref={kutu}>
        <div className="modal-ust">
          <div>
            <h2 id={baslikId}>{baslik}</h2>
            {alt && <p>{alt}</p>}
          </div>
          <button className="dugme hayalet ikon kapat" onClick={kapat} aria-label={t("eylem.kapat")}>
            <X />
          </button>
        </div>
        <div className="modal-govde">{children}</div>
        {altKisim && <div className="modal-alt">{altKisim}</div>}
      </div>
    </div>
  );
}

/** An in-app yes/no question (browser `confirm()` would freeze the window). */
/**
 * A yes/no question. A dangerous one starts with the focus on "Vazgeç" (Enter never confirms
 * it by accident) and, with `yazilacak`, opens only after that word is typed.
 */
export function OnayKutusu({
  mesaj,
  evet,
  tehlikeli,
  yazilacak,
  children,
  sonuc,
}: {
  mesaj: string;
  evet: string;
  tehlikeli?: boolean;
  yazilacak?: string;
  children?: ReactNode;
  sonuc: (evet: boolean) => void;
}) {
  const { t } = useDepo();
  const [yazilan, setYazilan] = useState("");
  const kilitli = !!yazilacak && yazilan.trim().toLocaleUpperCase("tr") !== yazilacak.toLocaleUpperCase("tr");
  return (
    <Modal
      baslik={evet}
      kapat={() => sonuc(false)}
      altKisim={
        <div className="sag">
          <button className="dugme" onClick={() => sonuc(false)} data-ilk-odak={tehlikeli && !yazilacak ? true : undefined}>
            {t("eylem.vazgec")}
          </button>
          <button
            className={`dugme ${tehlikeli ? "tehlike" : "birincil"}`}
            onClick={() => !kilitli && sonuc(true)}
            disabled={kilitli}
            data-ilk-odak={tehlikeli ? undefined : true}
          >
            {evet}
          </button>
        </div>
      }
    >
      <p style={{ margin: 0 }}>{mesaj}</p>
      {children}
      {yazilacak && (
        <label className="alan" style={{ marginTop: 12 }}>
          <span className="etiket">{t("onayKutusu.yaz", { kelime: yazilacak })}</span>
          <input
            className="girdi"
            value={yazilan}
            onChange={(e) => setYazilan(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !kilitli && sonuc(true)}
            autoComplete="off"
            spellCheck={false}
            data-ilk-odak
          />
        </label>
      )}
    </Modal>
  );
}

const TON_IKONU: Record<Ton, ReactNode> = {
  kritik: <AlertTriangle aria-hidden />,
  dikkat: <Clock aria-hidden />,
  uyari: <Clock aria-hidden />,
  iyi: <CheckCircle2 aria-hidden />,
  notr: <Clock aria-hidden />,
};

export function Rozet({ ton, children, nabiz, ikon }: { ton: Ton | "vurgu"; children: ReactNode; nabiz?: boolean; ikon?: ReactNode }) {
  return (
    <span className={`rozet ${ton}${nabiz ? " nabiz" : ""}`}>
      {ikon ?? (ton === "vurgu" ? null : TON_IKONU[ton])}
      {children}
    </span>
  );
}

export function YokIkonu() {
  return <MinusCircle aria-hidden />;
}

export function Avatar({ ad, renk, kucuk }: { ad: string; renk: string; kucuk?: boolean }) {
  return (
    <span className={`avatar${kucuk ? " kucuk" : ""}`} style={{ background: renk }} aria-hidden>
      {basHarf(ad)}
    </span>
  );
}

export function Cubuk({ oran, ton, ince, etiket }: { oran: number; ton?: string; ince?: boolean; etiket: string }) {
  const yuzde = Math.round(Math.min(1, Math.max(0, oran)) * 100);
  return (
    <div
      className={`cubuk${ince ? " ince" : ""}${ton ? ` ${ton}` : ""}`}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={yuzde}
      aria-label={etiket}
    >
      <span style={{ width: `${yuzde}%` }} />
    </div>
  );
}

export function Anahtar({
  secili,
  degisti,
  baslik,
  aciklama,
  devreDisi,
}: {
  secili: boolean;
  degisti: (v: boolean) => void;
  baslik: ReactNode;
  aciklama?: ReactNode;
  devreDisi?: boolean;
}) {
  return (
    <label className="anahtar" style={devreDisi ? { opacity: 0.55, cursor: "default" } : undefined}>
      <input type="checkbox" checked={secili} disabled={devreDisi} onChange={(e) => degisti(e.target.checked)} />
      <span className="yuva" aria-hidden />
      <span className="yazi">
        <strong>{baslik}</strong>
        {aciklama && <span>{aciklama}</span>}
      </span>
    </label>
  );
}

export function Segment<T extends string>({
  secenekler,
  deger,
  degisti,
  etiket,
}: {
  secenekler: { deger: T; ad: ReactNode; ikon?: ReactNode }[];
  deger: T;
  degisti: (d: T) => void;
  etiket: string;
}) {
  return (
    <div className="segment" role="group" aria-label={etiket}>
      {secenekler.map((s) => (
        <button key={s.deger} type="button" aria-pressed={s.deger === deger} onClick={() => degisti(s.deger)}>
          {s.ikon}
          {s.ad}
        </button>
      ))}
    </div>
  );
}

export function Bildirimler() {
  const { bildirimler, bildirimKapat, t } = useDepo();
  return (
    <div className="bildirimler" role="status" aria-live="polite">
      {bildirimler.map((b) => (
        <div key={b.id} className={`bildirim${b.tur === "hata" ? " hata" : ""}`}>
          <span>{b.mesaj}</span>
          {b.geriAl && (
            <button
              onClick={() => {
                b.geriAl?.();
                bildirimKapat(b.id);
              }}
            >
              {t("eylem.geriAl")}
            </button>
          )}
          <button onClick={() => bildirimKapat(b.id)} aria-label={t("eylem.kapat")}>
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
