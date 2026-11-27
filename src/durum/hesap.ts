/** The signed-in ARVELX account, for the screens that show it (Settings). */

import { createContext, useContext } from "react";
import type { Hesap } from "../platform/kopru";

export interface HesapBaglami {
  hesap: Hesap | null;
  cikisYap: () => Promise<void>;
}

export const HesapBaglam = createContext<HesapBaglami>({ hesap: null, cikisYap: async () => undefined });

export function useHesap(): HesapBaglami {
  return useContext(HesapBaglam);
}
