import { describe, expect, it } from "vitest";
import type { HistoryRow } from "../history/history";
import { evaluate, momentAt, recentReadings } from "./live-snapshot";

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

describe("momentAt", () => {
  const rows = ["04:00:00", "04:01:00", "04:02:00", "04:03:00"].map((time, i) => row(time, 3500 - i * 10));

  it("menghitung persen mentah dari catatan terakhir", () => {
    const moment = momentAt([row("04:00:00", 3500), row("04:01:00", 1750)], at("04:01:30"));
    expect(moment?.reading.rawPercent).toBe(50);
    expect(moment?.stale).toBe(false);
  });

  it("tidak melihat catatan sesudah saat itu", () => {
    expect(momentAt(rows, at("04:01:30"))?.reading.chargeMah).toBe(3490);
    expect(momentAt(rows, at("04:01:30"))?.predictions).toEqual([]);
  });

  it("menandai angka yang basi dan tidak menebak darinya", () => {
    expect(momentAt(rows, at("04:03:10"))?.predictions).toHaveLength(2);
    expect(momentAt(rows, at("04:30:00"))).toMatchObject({ stale: true, predictions: [] });
  });

  it("kosong kalau belum ada catatan", () => {
    expect(momentAt(rows, at("03:00:00"))).toBeNull();
    expect(momentAt([], at("04:10:00"))).toBeNull();
  });
});

it("evaluate tetap jalan tanpa catatan", () => {
  expect(evaluate([], at("04:10:00"))).toEqual({
    scoreBoard: { moments: 0, scores: [] },
    chart: { recorded: [], forecasts: [] },
    usage: null,
  });
});

it("recentReadings menaruh jeda di catatan sesudahnya, juga saat catatan sebelumnya tidak ikut tampil", () => {
  const readings = recentReadings([row("04:00:00", 3500), row("04:20:00", 3490)], 1);
  expect(readings).toHaveLength(1);
  expect(readings[0].gapBefore).toEqual({ minutes: 20, reason: "asleep" });
});
