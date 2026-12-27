import { isGap } from "../history/find-gaps.ts";
import type { HistoryRow } from "../history/history.ts";
import { predictCharge } from "./predict-charge.ts";

/** Menerima catatan sampai satu saat, mengembalikan tebakan isi dalam mAh. Tidak pernah melihat masa depan. */
export type Model = {
  name: string;
  predict: (rows: HistoryRow[], aheadMinutes: number) => number | null;
};

export const MODELS: Model[] = [
  { name: "5 menit terakhir", predict: (rows, ahead) => predictCharge(rows, 5, ahead)?.chargeMah ?? null },
  { name: "60 menit terakhir", predict: (rows, ahead) => predictCharge(rows, 60, ahead)?.chargeMah ?? null },
  // Pembanding: menebak isinya tidak berubah. Model yang tidak mengalahkan ini tidak ada gunanya.
  { name: "Tidak berubah", predict: (rows) => rows.at(-1)?.chargeMah ?? null },
];

export type Score = {
  name: string;
  /** Rata-rata jarak dari kenyataan, dalam poin persen. */
  averageMiss: number;
  worstMiss: number;
  /** Plus: kenyataannya lebih rendah dari tebakan (terlalu optimis). Minus: terlalu pesimis. */
  bias: number;
};

export type ScoreBoard = {
  /** Berapa saat di masa lalu yang tebakannya bisa dinilai. */
  moments: number;
  scores: Score[];
};

/**
 * Memutar ulang setiap model dari setiap saat di masa lalu, lalu membandingkannya dengan yang terjadi.
 * Semua model dinilai pada saat yang sama persis, supaya adil.
 */
export function scoreModels(rows: HistoryRow[], models = MODELS, aheadMinutes = 60): ScoreBoard {
  const misses: number[][] = models.map(() => []);

  for (let i = 0; i < rows.length; i++) {
    const actual = chargeLater(rows, i, aheadMinutes);
    if (actual === null) continue;

    const known = rows.slice(0, i + 1);
    const guesses = models.map((model) => model.predict(known, aheadMinutes));
    if (guesses.some((guess) => guess === null)) continue;

    guesses.forEach((guess, m) => misses[m].push(((guess! - actual) / rows[i].fullMah) * 100));
  }

  const moments = misses[0]?.length ?? 0;
  if (moments === 0) return { moments, scores: [] };

  return {
    moments,
    scores: models.map((model, m) => ({
      name: model.name,
      averageMiss: average(misses[m].map(Math.abs)),
      worstMiss: Math.max(...misses[m].map(Math.abs)),
      bias: average(misses[m]),
    })),
  };
}

/**
 * Isi yang benar-benar tercatat setelah sekian menit. Null kalau di antaranya laptop tidur atau dicas,
 * karena tebakannya memang menganggap laptop terus dipakai dengan baterai.
 */
export function chargeLater(rows: HistoryRow[], start: number, minutes: number): number | null {
  const target = rows[start].measuredAt.getTime() + minutes * 60_000;
  if (rows[start].pluggedIn) return null;

  for (let i = start + 1; i < rows.length; i++) {
    if (rows[i].pluggedIn || isGap(rows[i - 1], rows[i])) return null;
    if (rows[i].measuredAt.getTime() >= target) return rows[i].chargeMah;
  }
  return null;
}

function average(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}
