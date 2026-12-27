import type { HistoryRow } from "../history/history.ts";
import { settledOnBattery } from "./predict-charge.ts";

/** Batas menganggur dan aktif. Di catatan 28 Desember hampir tidak ada arus di antara 60 dan 130 mA. */
const ACTIVE_FROM_MA = 100;
const FEWEST_READINGS = 5;

export type UsageLevels = {
  /** Arus khas saat menganggur dan saat aktif, dalam mA dan selalu plus. */
  idleMa: number;
  activeMa: number;
  /** Bagian waktu yang aktif, 0 sampai 1. */
  activeShare: number;
};

/** Mengukur dua keadaan laptop dari catatan. Null kalau salah satunya belum cukup terlihat. */
export function measureUsageLevels(rows: HistoryRow[]): UsageLevels | null {
  const currents = settledOnBattery(rows).map((row) => Math.max(0, -row.currentMa));
  const idle = currents.filter((ma) => ma < ACTIVE_FROM_MA);
  const active = currents.filter((ma) => ma >= ACTIVE_FROM_MA);
  if (idle.length < FEWEST_READINGS || active.length < FEWEST_READINGS) return null;

  return { idleMa: median(idle), activeMa: median(active), activeShare: active.length / currents.length };
}

/** Nilai tengah, supaya satu lonjakan tidak menggeser hasilnya. */
function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}
