import { describe, expect, it } from "vitest";
import type { HistoryRow } from "../history/history";
import { buildLiveSnapshot } from "./live-snapshot";

const row = (time: string, chargeMah: number): HistoryRow => ({
  measuredAt: new Date(`2026-12-28T${time}+07:00`),
  runId: 1,
  chargeMah,
  fullMah: 3500,
  designMah: 4382,
  shownPercent: 95,
  currentMa: -300,
  voltageMv: 12400,
  pluggedIn: false,
  charging: false,
  cycleCount: 357,
});
const at = (time: string) => new Date(`2026-12-28T${time}+07:00`);

describe("buildLiveSnapshot", () => {
  it("menaruh yang terbaru di depan dan menghitung persen mentah", () => {
    const { readings, stale } = buildLiveSnapshot([row("04:00:00", 3500), row("04:01:00", 1750)], at("04:01:30"));
    expect(readings.map((reading) => reading.rawPercent)).toEqual([50, 100]);
    expect(stale).toBe(false);
  });

  it("menandai angka yang sudah basi", () => {
    expect(buildLiveSnapshot([row("04:00:00", 3500)], at("04:10:00")).stale).toBe(true);
    expect(buildLiveSnapshot([], at("04:10:00"))).toEqual({
      readings: [],
      stale: true,
      predictions: [],
      scoreBoard: { moments: 0, scores: [] },
      chart: { recorded: [], forecasts: [] },
      usage: null,
    });
  });

  it("tidak menebak dari angka yang basi", () => {
    const rows = ["04:00:00", "04:01:00", "04:02:00", "04:03:00"].map((time) => row(time, 3000));
    expect(buildLiveSnapshot(rows, at("04:03:10")).predictions).toHaveLength(2);
    expect(buildLiveSnapshot(rows, at("04:30:00")).predictions).toEqual([]);
  });

  it("menaruh jeda di catatan sesudahnya, juga saat catatan sebelumnya tidak ikut tampil", () => {
    const { readings } = buildLiveSnapshot([row("04:00:00", 3500), row("04:20:00", 3490)], at("04:20:10"), 1);
    expect(readings).toHaveLength(1);
    expect(readings[0].gapBefore).toEqual({ minutes: 20, reason: "asleep" });
  });
});
