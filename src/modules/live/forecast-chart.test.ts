import { describe, expect, it } from "vitest";
import type { HistoryRow } from "../history/history";
import { buildForecastChart } from "./forecast-chart";

const start = new Date("2026-12-28T05:00:00+07:00").getTime();
const minute = 60_000;

const row = (i: number, changes: Partial<HistoryRow> = {}): HistoryRow => ({
  measuredAt: new Date(start + i * minute),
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
  ...changes,
});
const steady = (count: number) => Array.from({ length: count }, (_, i) => row(i));

describe("buildForecastChart", () => {
  it("membuat satu tebakan tiap 15 menit, ditambah satu dari saat ini", () => {
    const { forecasts } = buildForecastChart(steady(71), new Date(start + 70 * minute), [5]);
    expect(forecasts.map((f) => (f.from - start) / minute)).toEqual([3, 15, 30, 45, 60, 70]);
  });

  it("mengisi kenyataan hanya kalau satu jamnya sudah lewat", () => {
    const { forecasts } = buildForecastChart(steady(71), new Date(start + 70 * minute), [5]);
    expect(forecasts[0].actualPercent).toBeCloseTo(forecasts[0].toPercent);
    expect(forecasts[1].actualPercent).toBeNull();
  });

  it("memotong garis di jeda", () => {
    const rows = [row(0), row(1), row(20), row(21)];
    const { recorded } = buildForecastChart(rows, new Date(start + 21 * minute), [5]);
    expect(recorded.map((segment) => segment.length)).toEqual([2, 2]);
  });

  it("hanya menampilkan dua jam terakhir", () => {
    const { recorded } = buildForecastChart(steady(200), new Date(start + 199 * minute), [5]);
    expect(recorded[0][0].at).toBe(start + 79 * minute);
  });
});
