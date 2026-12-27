import { describe, expect, it } from "vitest";
import type { HistoryRow } from "../history/history";
import { scoreModels, type Model } from "./score-models";

const start = new Date("2026-12-28T05:00:00+07:00").getTime();

/** Satu catatan tiap menit, isinya turun 5 mAh per menit (300 mA). */
const steady = (count: number): HistoryRow[] =>
  Array.from({ length: count }, (_, i) => ({
    measuredAt: new Date(start + i * 60_000),
    runId: 1,
    chargeMah: 3500 - i * 5,
    fullMah: 3500,
    designMah: 4382,
    shownPercent: 95,
    currentMa: -300,
    voltageMv: 12400,
    pluggedIn: false,
    charging: false,
    cycleCount: 357,
  }));

describe("scoreModels", () => {
  it("memberi nilai sempurna saat pemakaian tetap, dan menghukum tebakan tidak berubah", () => {
    const { moments, scores } = scoreModels(steady(70));
    // Butuh 3 catatan mantap sebelumnya dan 60 menit sesudahnya: saat ke-3 sampai ke-9.
    expect(moments).toBe(7);
    expect(scores[0].averageMiss).toBeCloseTo(0);
    expect(scores[2].averageMiss).toBeCloseTo((300 / 3500) * 100);
    expect(scores[2].bias).toBeGreaterThan(0);
  });

  it("tidak menilai kalau di tengahnya laptop tidur atau dicas", () => {
    const slept = steady(70).map((row, i) =>
      i < 40 ? row : { ...row, measuredAt: new Date(row.measuredAt.getTime() + 10 * 60_000) },
    );
    const charged = steady(70).map((row, i) => (i === 40 ? { ...row, pluggedIn: true } : row));
    expect(scoreModels(slept)).toEqual({ moments: 0, scores: [] });
    expect(scoreModels(charged)).toEqual({ moments: 0, scores: [] });
  });

  it("tidak pernah memberi model catatan dari masa depan", () => {
    const rows = steady(70);
    const seen: number[] = [];
    const spy: Model = {
      name: "pengintip",
      predict: (known) => {
        seen.push(known.length);
        return known.at(-1)!.chargeMah;
      },
    };
    scoreModels(rows, [spy]);
    expect(seen).toEqual(Array.from({ length: 10 }, (_, i) => i + 1));
  });

  it("belum menilai kalau catatannya kurang dari satu jam", () => {
    expect(scoreModels(steady(30)).moments).toBe(0);
  });
});
