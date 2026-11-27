/** Charts: 12-month flow, monthly spending by category, and the contracts timeline. */

import { AlertTriangle, BarChart3, Table2 } from "lucide-react";
import { useMemo, useState } from "react";
import { kategoriDagilimi, nakitAkisi } from "../cekirdek/ozet";
import { Cizelge } from "../arayuz/grafikler/Cizelge";
import { KategoriHalkasi } from "../arayuz/grafikler/KategoriHalkasi";
import { NakitAkisi } from "../arayuz/grafikler/NakitAkisi";
import { useDepo } from "../durum/Depo";

function KurNotu({ eksik }: { eksik: string[] }) {
  const { t } = useDepo();
  if (eksik.length === 0) return null;
  return (
    <p style={{ display: "flex", gap: 6, alignItems: "center", color: "var(--uyari-metin)", margin: "8px 0 0", fontSize: 12.5 }}>
      <AlertTriangle size={14} />
      {t("kpi.kurEksik", { birimler: eksik.join(", ") })}
    </p>
  );
}

export function Grafikler({ kayitAc }: { kayitAc: (id: string) => void }) {
  const { veri, bugun, t } = useDepo();
  const [akisTablo, setAkisTablo] = useState(false);
  const akis = useMemo(() => nakitAkisi(veri, bugun), [veri, bugun]);
  const dagilim = useMemo(() => kategoriDagilimi(veri, bugun), [veri, bugun]);

  return (
    <>
      <section className="panel">
        <div className="panel-ust">
          <div>
            <h2>{t("grafik.akis")}</h2>
            <p>{t("grafik.akisAlt")}</p>
          </div>
          <div className="sag">
            <button className="dugme kucuk" onClick={() => setAkisTablo((x) => !x)}>
              {akisTablo ? <BarChart3 /> : <Table2 />}
              {akisTablo ? t("grafik.grafikGoster") : t("grafik.tabloGoster")}
            </button>
          </div>
        </div>
        <div className="panel-govde">
          <NakitAkisi aylar={akis.aylar} tablo={akisTablo} yukseklik={280} kayitAc={kayitAc} />
          <KurNotu eksik={akis.eksikKur} />
        </div>
      </section>

      <section className="panel">
          <div className="panel-ust">
            <div>
              <h2>{t("grafik.kategori")}</h2>
              <p>{t("grafik.kategoriAlt")}</p>
            </div>
          </div>
          <div className="panel-govde">
            <KategoriHalkasi dilimler={dagilim.dilimler} />
            <KurNotu eksik={dagilim.eksikKur} />
          </div>
      </section>
      <section className="panel">
          <div className="panel-ust">
            <div>
              <h2>{t("grafik.cizelge")}</h2>
              <p>{t("grafik.cizelgeAlt")}</p>
            </div>
          </div>
          <div className="panel-govde">
            <Cizelge kayitAc={kayitAc} />
          </div>
      </section>
    </>
  );
}
