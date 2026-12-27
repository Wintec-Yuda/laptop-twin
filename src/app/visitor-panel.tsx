import { DROPS_NEEDED, type VisitorForecast, type VisitorLog } from "@/modules/visitor/visitor-battery";
import { duration } from "./format";

/** Dari mana tebakannya, dan apa yang tidak bisa diketahui dari browser. */
export function VisitorPanel({ log, forecast }: { log: VisitorLog; forecast: VisitorForecast | null }) {
  return (
    <section>
      <h2 className="text-lg font-medium">Dari laptopmu</h2>
      <p className="mt-3 text-sm" aria-live="polite">
        {explain(log, forecast)}
      </p>
      <p className="mt-3 text-sm text-soft">
        Browser hanya membuka persen dan status charger. Watt, kapasitas, dan siklusnya tidak tersedia, jadi aliran
        kuningnya cuma menunjukkan arah.
      </p>
      <p className="mt-3 text-sm text-soft">Angkanya dibaca di browser ini saja, tidak dikirim ke mana pun.</p>
    </section>
  );
}

function explain({ startedAt, latest, drops }: VisitorLog, forecast: VisitorForecast | null): string {
  if (latest.pluggedIn) {
    return latest.percent === 100
      ? "Baterainya penuh. Cabut charger untuk mulai menebak. Komputer tanpa baterai juga dilaporkan 100% oleh browser."
      : "Charger terpasang, jadi belum ada pemakaian baterai untuk ditebak. Cabut untuk mulai.";
  }
  const progress = `Sudah turun ${Math.min(drops.length, DROPS_NEEDED)} dari ${DROPS_NEEDED} kali yang dibutuhkan`;
  if (forecast?.source === "observed") {
    return `Ditebak dari penurunan baterainya selama ${duration((latest.at - startedAt) / 3_600_000)} halaman ini terbuka.`;
  }
  if (forecast) return `Sementara memakai perkiraan dari sistem laptopmu. ${progress} untuk menghitung sendiri.`;
  return `${progress} untuk menebak. Biarkan halaman ini terbuka, biasanya 10 sampai 20 menit.`;
}
