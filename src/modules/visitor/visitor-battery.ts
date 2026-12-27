/** Yang diberikan browser tentang baterai pengunjung. Arus, watt, dan kapasitas tidak ada. */
export type VisitorReading = {
  at: number;
  percent: number;
  /** true kalau charger terpasang, juga saat baterainya sudah penuh. */
  pluggedIn: boolean;
  /** Perkiraan sisa waktu dari sistem laptopnya. Null kalau tidak diberi. */
  systemHoursLeft: number | null;
};

export type VisitorLog = {
  startedAt: number;
  latest: VisitorReading;
  /** Saat persennya baru saja turun. */
  drops: { at: number; percent: number }[];
};

export type VisitorForecast = {
  nextPercent: number;
  hoursLeft: number;
  /** Dari sistem laptopnya, atau dari penurunan yang diamati sendiri. */
  source: "system" | "observed";
};

/** Halaman mencatat tiap menit. Lebih lama dari ini berarti laptopnya sempat tidur. */
const GAP_MS = 180_000;
export const DROPS_NEEDED = 2;
const HOUR_MS = 3_600_000;

/** Menambah satu pembacaan. Pengamatan diulang dari awal kalau charger berubah atau laptopnya sempat tidur. */
export function observe(log: VisitorLog | null, reading: VisitorReading): VisitorLog {
  const interrupted =
    !log ||
    reading.pluggedIn !== log.latest.pluggedIn ||
    reading.at - log.latest.at > GAP_MS ||
    (!reading.pluggedIn && reading.percent > log.latest.percent);
  if (interrupted) return { startedAt: reading.at, latest: reading, drops: [] };

  const dropped = !reading.pluggedIn && reading.percent < log.latest.percent;
  return {
    ...log,
    latest: reading,
    drops: dropped ? [...log.drops, { at: reading.at, percent: reading.percent }] : log.drops,
  };
}

/** Isi satu jam lagi. Null kalau sedang dicas atau belum ada dasar untuk menebak. */
export function forecast({ latest, drops }: VisitorLog): VisitorForecast | null {
  if (latest.pluggedIn) return null;

  const perHour = drops.length >= DROPS_NEEDED ? percentPerHour(drops, latest.at) : null;
  if (perHour !== null) {
    return {
      nextPercent: Math.max(latest.percent - perHour, 0),
      hoursLeft: latest.percent / perHour,
      source: "observed",
    };
  }
  if (latest.systemHoursLeft === null) return null;
  return {
    nextPercent: Math.max(latest.percent * (1 - 1 / latest.systemHoursLeft), 0),
    hoursLeft: latest.systemHoursLeft,
    source: "system",
  };
}

/**
 * Persennya cuma berubah per 1, dan saat mulai diamati tidak diketahui sudah sejauh mana menuju turun berikutnya.
 * Jadi yang dihitung hanya jarak dari satu penurunan ke penurunan lain.
 */
function percentPerHour(drops: VisitorLog["drops"], now: number): number | null {
  const first = drops[0];
  const last = drops.at(-1)!;
  if (last.at <= first.at) return null;
  const spent = first.percent - last.percent;
  // Kalau sudah lama tidak turun lagi, pemakaiannya pasti lebih pelan dari hitungan pertama.
  return Math.min(spent / (last.at - first.at), (spent + 1) / (now - first.at)) * HOUR_MS;
}
