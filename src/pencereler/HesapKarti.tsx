/**
 * The account card (`docs/ui-standard.md` §3): opened from the avatar in the top bar (or the
 * tray's "Hesap"). Left: avatar, name, e-mail, `Ücretsiz` (RVLX Vade has no licence), Hesabım,
 * Çıkış yap. Right: the other ARVELX apps, the social accounts, Bağış yap, close. It adds to
 * the sidebar's ARVELX card and donation link; it does not replace them.
 */

import { X } from "lucide-react";
import { BAGIS_ADRESI, HESAP_ADRESLERI, URUNLER } from "../arvelx";
import { AilePerdesi, AileSosyal, DisBaglanti } from "../arayuz/AileKarti";
import { Avatar } from "../arayuz/Avatar";
import { gorunenAd } from "../arayuz/avatarBilgisi";
import { useDepo } from "../durum/Depo";
import type { Hesap } from "../platform/kopru";

export function HesapKarti({ hesap, kapat, cikisYap }: { hesap: Hesap; kapat: () => void; cikisYap: () => Promise<void> }) {
  const { t } = useDepo();
  return (
    <AilePerdesi tur="hesap" etiket="hesap-karti-ad" kapat={kapat}>
      <div className="aile-marka aile-hesap-sol">
        <Avatar hesap={hesap} boyut={76} className="halkali buyuk" />
        <div id="hesap-karti-ad" className="aile-hesap-ad">
          {gorunenAd(hesap)}
        </div>
        {hesap.eposta && <div className="aile-hesap-eposta">{hesap.eposta}</div>}
        <div className="aile-durum-kutu">
          <span className="aile-durum iyi">● {t("hesapKarti.ucretsiz")}</span>
        </div>
        <DisBaglanti url={HESAP_ADRESLERI.panel} className="aile-dugme ikincil kucuk tam">
          {t("hesapKarti.hesabim")}
        </DisBaglanti>
        <button
          type="button"
          className="aile-dugme ikincil kucuk tam tehlike"
          style={{ marginTop: "auto" }}
          onClick={() => {
            kapat();
            void cikisYap();
          }}
        >
          {t("hesapKarti.cikis")}
        </button>
      </div>
      <div className="aile-govde aile-hesap-sag">
        <div className="aile-bolum-ust">
          <div className="aile-bolum-baslik">{t("hesapKarti.uygulamalar")}</div>
          <button type="button" className="aile-kapat" onClick={kapat} aria-label={t("eylem.kapat")} data-kapat>
            <X size={14} aria-hidden />
          </button>
        </div>
        <div className="aile-urunler">
          {URUNLER.map((u) => (
            <DisBaglanti key={u.ad} url={u.url} className="aile-urun" title={u.ad}>
              <img src={u.ikon} alt="" width={36} height={36} />
              {u.kisaAd}
            </DisBaglanti>
          ))}
        </div>
        <div className="aile-bolum-baslik" style={{ marginTop: 4 }}>
          {t("hesapKarti.takip")}
        </div>
        <AileSosyal />
        <DisBaglanti url={BAGIS_ADRESI} className="aile-dugme cerceve">
          {t("hesapKarti.bagis")}
        </DisBaglanti>
      </div>
    </AilePerdesi>
  );
}
