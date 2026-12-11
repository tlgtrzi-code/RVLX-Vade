/** The account avatar: the bundled picture for the stored number, else the initials. */

import { useState } from "react";
import type { Hesap } from "../platform/kopru";
import { avatarAdresi, basHarfler } from "./avatarBilgisi";

export function Avatar({ hesap, boyut, className }: { hesap: Pick<Hesap, "avatar" | "adSoyad" | "eposta">; boyut: number; className?: string }) {
  const adres = avatarAdresi(hesap.avatar);
  // A picture that fails to load (should not happen: it ships with the app) falls back too.
  const [bozuk, setBozuk] = useState<string | null>(null);
  const sinif = `aile-avatar${className ? ` ${className}` : ""}`;
  if (adres && bozuk !== adres) {
    return (
      <img
        className={sinif}
        src={adres}
        alt=""
        width={boyut}
        height={boyut}
        style={{ width: boyut, height: boyut }}
        draggable={false}
        onError={() => setBozuk(adres)}
        data-avatar="resim"
      />
    );
  }
  return (
    <span className={`${sinif} bas-harf`} style={{ width: boyut, height: boyut, fontSize: Math.round(boyut * 0.4) }} aria-hidden data-avatar="harf">
      {basHarfler(hesap.adSoyad, hesap.eposta)}
    </span>
  );
}
