/** The Windows notification text for a day's reminder (one notification, a few lines). */

import type { Hatirlatma } from "../cekirdek/hatirlatma";
import type { Ceviri } from "../dil";

const EN_COK_SATIR = 4;

export function bildirimMetni(h: Hatirlatma, t: Ceviri): { baslik: string; metin: string } {
  const satirlar: string[] = [];
  for (const s of h.yaklasan) {
    if (s.kalanGun === 0) satirlar.push(t("bildirim.satirBugun", { ad: s.ad }));
    else if (s.kalanGun === 1) satirlar.push(t("bildirim.satirYarin", { ad: s.ad }));
    else satirlar.push(t("bildirim.satirGun", { ad: s.ad, n: s.kalanGun }));
  }
  if (h.onayBekleyen > 0) satirlar.push(t("bildirim.geciken", { n: h.onayBekleyen }));
  for (const s of h.taahhut) {
    satirlar.push(s.kalanGun === 0 ? t("bildirim.taahhutBugun", { ad: s.ad }) : t("bildirim.taahhut", { ad: s.ad, n: s.kalanGun }));
  }
  const fazla = satirlar.length - EN_COK_SATIR;
  const gosterilen = fazla > 0 ? [...satirlar.slice(0, EN_COK_SATIR - 1), `+${fazla + 1}`] : satirlar;
  const baslik =
    h.yaklasan.length > 0
      ? t("bildirim.baslikYaklasan", { n: h.yaklasan.length })
      : h.onayBekleyen > 0
        ? t("bildirim.baslikGeciken", { n: h.onayBekleyen })
        : t("bildirim.baslikTaahhut");
  return { baslik: `RVLX Vade · ${baslik}`, metin: gosterilen.join("\n") };
}
