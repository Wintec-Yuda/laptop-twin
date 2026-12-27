import { findGaps, type Gap } from "../history/find-gaps.ts";
import type { HistoryRow } from "../history/history.ts";
import { predictCharge } from "../model/predict-charge.ts";
import { scoreModels, type ScoreBoard } from "../model/score-models.ts";
import { measureUsageLevels, type UsageLevels } from "../model/usage-levels.ts";
import { buildForecastChart, type ForecastChart } from "./forecast-chart.ts";

/** Pencatat dianggap berhenti kalau catatan terakhir lebih tua dari ini. */
const STALE_AFTER_MS = 150_000;

export type LiveReading = {
  measuredAt: string;
  chargeMah: number;
  fullMah: number;
  /** Persen dari hitungan mentah, bukan yang tampil di menu bar. */
  rawPercent: number;
  shownPercent: number;
  currentMa: number;
  voltageMv: number;
  /** Kapasitas penuh sekarang dibanding saat baru, dalam persen. */
  healthPercent: number;
  cycleCount: number;
  pluggedIn: boolean;
  charging: boolean;
  /** Jeda tepat sebelum catatan ini, kalau ada. */
  gapBefore: { minutes: number; reason: Gap["reason"] } | null;
};

// Dua tebakan dengan anggapan berbeda, supaya nanti bisa dinilai mana yang lebih sering benar.
const WINDOWS_MINUTES = [5, 60];

export type LivePrediction = {
  windowMinutes: number;
  readingsUsed: number;
  averageMa: number;
  chargeMah: number;
  rawPercent: number;
  at: string;
};

/** Keadaan pada satu saat, dilihat hanya dari catatan sampai saat itu. */
export type Moment = {
  reading: LiveReading;
  /** true kalau tidak ada catatan baru, jadi angkanya bukan keadaan saat itu. */
  stale: boolean;
  /** Kosong kalau model tidak punya dasar untuk menebak. */
  predictions: LivePrediction[];
};

export type Evaluation = {
  /** Nilai setiap model terhadap yang benar-benar terjadi. */
  scoreBoard: ScoreBoard;
  chart: ForecastChart;
  /** Null kalau keadaan menganggur atau aktif belum cukup terlihat. */
  usage: UsageLevels | null;
};

/** Berapa catatan yang sudah ada pada saat itu. */
export function countUntil(rows: HistoryRow[], at: Date): number {
  const next = rows.findIndex((row) => row.measuredAt > at);
  return next === -1 ? rows.length : next;
}

/** Null kalau belum ada catatan. Jamnya diberi dari luar, jadi bisa dipakai untuk sekarang maupun memutar ulang. */
export function momentAt(rows: HistoryRow[], at: Date): Moment | null {
  const known = rows.slice(0, countUntil(rows, at));
  const latest = known.at(-1);
  if (!latest) return null;

  const stale = at.getTime() - latest.measuredAt.getTime() > STALE_AFTER_MS;
  return {
    reading: recentReadings(known, 1)[0],
    stale,
    predictions: stale ? [] : predictAll(known, latest.fullMah),
  };
}

/** Menilai seluruh catatan. Lebih berat dari momentAt, jadi cukup dihitung saat catatannya bertambah. */
export function evaluate(rows: HistoryRow[], now: Date): Evaluation {
  return {
    scoreBoard: scoreModels(rows),
    chart: buildForecastChart(rows, now, WINDOWS_MINUTES),
    usage: measureUsageLevels(rows),
  };
}

/** Catatan terbaru di urutan pertama. */
export function recentReadings(rows: HistoryRow[], limit: number): LiveReading[] {
  const gaps = new Map(findGaps(rows).map((gap) => [gap.to.getTime(), gap]));
  return rows
    .slice(-limit)
    .reverse()
    .map((row) => {
      const gap = gaps.get(row.measuredAt.getTime());
      return {
        measuredAt: row.measuredAt.toISOString(),
        chargeMah: row.chargeMah,
        fullMah: row.fullMah,
        rawPercent: (row.chargeMah / row.fullMah) * 100,
        shownPercent: row.shownPercent,
        currentMa: row.currentMa,
        voltageMv: row.voltageMv,
        healthPercent: (row.fullMah / row.designMah) * 100,
        cycleCount: row.cycleCount,
        pluggedIn: row.pluggedIn,
        charging: row.charging,
        gapBefore: gap
          ? { minutes: Math.round((gap.to.getTime() - gap.from.getTime()) / 60_000), reason: gap.reason }
          : null,
      };
    });
}

function predictAll(rows: HistoryRow[], fullMah: number): LivePrediction[] {
  return WINDOWS_MINUTES.map((minutes) => predictCharge(rows, minutes))
    .filter((prediction) => prediction !== null)
    .map((prediction) => ({
      ...prediction,
      rawPercent: (prediction.chargeMah / fullMah) * 100,
      at: prediction.at.toISOString(),
    }));
}
