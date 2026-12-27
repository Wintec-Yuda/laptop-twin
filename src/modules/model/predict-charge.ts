import { isGap } from "../history/find-gaps.ts";
import type { HistoryRow } from "../history/history.ts";

/** Rata-rata dari terlalu sedikit catatan gampang tertipu satu angka aneh. */
const FEWEST_READINGS = 3;

export type Prediction = {
  /** Lebar waktu yang dirata-rata untuk menebak arus. */
  windowMinutes: number;
  /** Berapa catatan yang benar-benar dipakai. */
  readingsUsed: number;
  averageMa: number;
  chargeMah: number;
  at: Date;
};

/** Rumus inti: isi berikutnya = isi sekarang + arus x waktu. Tidak bisa di bawah kosong atau di atas penuh. */
export function chargeAfter(chargeMah: number, fullMah: number, currentMa: number, minutes: number): number {
  const next = chargeMah + currentMa * (minutes / 60);
  return Math.min(Math.max(next, 0), fullMah);
}

/**
 * Menebak isi baterai dengan anggapan pemakaian berikutnya sama seperti rata-rata belakangan ini.
 * Mengembalikan null kalau tidak ada dasar untuk menebak. Hanya untuk saat memakai baterai.
 */
export function predictCharge(rows: HistoryRow[], windowMinutes: number, aheadMinutes = 60): Prediction | null {
  const now = rows.at(-1);
  if (!now || now.pluggedIn) return null;

  const windowStart = now.measuredAt.getTime() - windowMinutes * 60_000;
  const usable = settledOnBattery(rows).filter((row) => row.measuredAt.getTime() > windowStart);
  if (usable.length < FEWEST_READINGS) return null;

  const averageMa = usable.reduce((sum, row) => sum + row.currentMa, 0) / usable.length;
  return {
    windowMinutes,
    readingsUsed: usable.length,
    averageMa,
    chargeMah: chargeAfter(now.chargeMah, now.fullMah, averageMa, aheadMinutes),
    at: new Date(now.measuredAt.getTime() + aheadMinutes * 60_000),
  };
}

/**
 * Catatan pertama sesudah jeda atau sesudah charger berubah belum bisa dipercaya:
 * pernah tercatat 0 mA saat baru bangun, dan +609 mA saat charger sudah lepas.
 */
export function settledOnBattery(rows: HistoryRow[]): HistoryRow[] {
  return rows.filter((row, index) => {
    const before = rows[index - 1];
    return before && !before.pluggedIn && !row.pluggedIn && !isGap(before, row);
  });
}
