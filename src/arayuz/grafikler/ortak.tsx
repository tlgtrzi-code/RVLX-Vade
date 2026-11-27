/** Chart plumbing: container width, the hover balloon, and "nice" axis steps. */

import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";

export function useGenislik<T extends HTMLElement>(): [RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [genislik, setGenislik] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const gozcu = new ResizeObserver((girdiler) => {
      const g = girdiler[0]?.contentRect.width ?? 0;
      setGenislik(Math.floor(g));
    });
    gozcu.observe(el);
    return () => gozcu.disconnect();
  }, []);
  return [ref, genislik];
}

export interface BalonDurumu {
  x: number;
  y: number;
  icerik: ReactNode;
}

export function Balon({ durum }: { durum: BalonDurumu | null }) {
  if (!durum) return null;
  const sol = Math.min(durum.x + 14, window.innerWidth - 230);
  const ust = Math.max(8, durum.y - 12);
  return (
    <div className="ipucu-balon" style={{ left: sol, top: ust }} role="tooltip">
      {durum.icerik}
    </div>
  );
}

/** An axis maximum and step that read well: 1, 2, 2.5 or 5 × 10ⁿ. */
export function guzelOlcek(enBuyuk: number, adim = 4): { ust: number; aralik: number } {
  if (enBuyuk <= 0) return { ust: 1, aralik: 0.25 };
  const ham = enBuyuk / adim;
  const us = 10 ** Math.floor(Math.log10(ham));
  const kat = [1, 2, 2.5, 5, 10].find((k) => k * us >= ham) ?? 10;
  const aralik = kat * us;
  return { ust: aralik * Math.ceil(enBuyuk / aralik), aralik };
}
