import { isGap } from "../history/find-gaps.ts";
import type { HistoryRow } from "../history/history.ts";
import { predictCharge } from "../model/predict-charge.ts";
import { chargeLater } from "../model/score-models.ts";

const SHOWN_MINUTES = 120;
const AHEAD_MINUTES = 60;
/** Satu garis tebakan tiap 15 menit. Kalau tiap menit, grafiknya jadi benang kusut. */
const EVERY_MS = 15 * 60_000;

export type Forecast = {
  windowMinutes: number;
  /** Waktu dalam milidetik, isi dalam persen mentah. */
  from: number;
  fromPercent: number;
  to: number;
  toPercent: number;
  /** Yang benar-benar terjadi. Null kalau belum sampai, atau terpotong tidur atau charger. */
  actualPercent: number | null;
};

export type ForecastChart = {
  /** Garis yang tercatat, dipotong di setiap jeda supaya tidak menyambung waktu yang tidak ada datanya. */
  recorded: { at: number; percent: number }[][];
  forecasts: Forecast[];
};

/** Menyiapkan data grafik dua jam terakhir. Tiap tebakan hanya memakai catatan sampai saat ia dibuat. */
export function buildForecastChart(rows: HistoryRow[], now: Date, windows: number[]): ForecastChart {
  const shownFrom = now.getTime() - SHOWN_MINUTES * 60_000;
  const recorded: ForecastChart["recorded"] = [];
  const forecasts: Forecast[] = [];
  let lastSlot = -1;

  rows.forEach((row, i) => {
    const at = row.measuredAt.getTime();
    if (at < shownFrom) return;

    const percent = (row.chargeMah / row.fullMah) * 100;
    if (recorded.length === 0 || isGap(rows[i - 1], row)) recorded.push([]);
    recorded.at(-1)!.push({ at, percent });

    const slot = Math.floor(at / EVERY_MS);
    const isLatest = i === rows.length - 1;
    if (slot === lastSlot && !isLatest) return;

    const known = rows.slice(0, i + 1);
    const made = windows.flatMap((minutes) => {
      const prediction = predictCharge(known, minutes, AHEAD_MINUTES);
      if (!prediction) return [];
      const actual = chargeLater(rows, i, AHEAD_MINUTES);
      return {
        windowMinutes: minutes,
        from: at,
        fromPercent: percent,
        to: prediction.at.getTime(),
        toPercent: (prediction.chargeMah / row.fullMah) * 100,
        actualPercent: actual === null ? null : (actual / row.fullMah) * 100,
      };
    });
    if (made.length > 0) lastSlot = slot;
    forecasts.push(...made);
  });

  return { recorded, forecasts };
}
