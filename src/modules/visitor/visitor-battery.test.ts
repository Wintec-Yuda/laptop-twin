import { describe, expect, it } from "vitest";
import { forecast, observe, type VisitorLog, type VisitorReading } from "./visitor-battery.ts";

const MINUTE = 60_000;

/** Satu pembacaan tiap menit, dimulai dari menit ke-0. */
function watch(percents: number[], extra: Partial<VisitorReading> = {}): VisitorLog {
  return percents.reduce<VisitorLog | null>(
    (log, percent, i) => observe(log, { at: i * MINUTE, percent, pluggedIn: false, systemHoursLeft: null, ...extra }),
    null,
  )!;
}

function next(log: VisitorLog, minutesLater: number, change: Partial<VisitorReading>): VisitorLog {
  return observe(log, { ...log.latest, at: log.latest.at + minutesLater * MINUTE, ...change });
}

describe("tebakan baterai pengunjung", () => {
  it("belum menebak sebelum persennya turun dua kali", () => {
    expect(forecast(watch([80, 80, 80, 79, 79]))).toBeNull();
  });

  it("menghitung dari jarak antar penurunan, bukan dari saat mulai diamati", () => {
    // Turun di menit 1, 7, dan 13: 1 persen tiap 6 menit.
    const log = watch([80, ...Array(6).fill(79), ...Array(6).fill(78), 77]);
    expect(forecast(log)).toEqual({ nextPercent: 67, hoursLeft: 7.7, source: "observed" });
  });

  it("melambat kalau sudah lama tidak turun lagi", () => {
    const log = watch([80, 79, 78, ...Array(19).fill(78)]);
    // 2 persen paling banyak dalam 20 menit sejak penurunan pertama.
    expect(forecast(log)?.nextPercent).toBeCloseTo(78 - 6);
  });

  it("memakai perkiraan sistem selama pengamatannya belum cukup", () => {
    expect(forecast(watch([80, 80], { systemHoursLeft: 8 }))).toEqual({ nextPercent: 70, hoursLeft: 8, source: "system" });
    expect(forecast(watch([20], { systemHoursLeft: 0.5 }))?.nextPercent).toBe(0);
  });

  it("tidak menebak saat charger terpasang", () => {
    expect(forecast(watch([80, 80], { pluggedIn: true, systemHoursLeft: 8 }))).toBeNull();
  });

  it("mengulang pengamatan kalau charger berubah, laptop tidur, atau isinya naik", () => {
    const log = watch([80, 79, 78]);
    expect(log.drops).toHaveLength(2);
    expect(next(log, 1, { pluggedIn: true }).drops).toEqual([]);
    expect(next(log, 30, { percent: 70 }).drops).toEqual([]);
    expect(next(log, 1, { percent: 79 }).drops).toEqual([]);
    expect(next(log, 1, { percent: 77 }).drops).toHaveLength(3);
  });
});
