import { describe, expect, it } from "vitest";
import type { HistoryRow } from "../history/history";
import { chargeAfter, predictCharge } from "./predict-charge";

const row = (time: string, chargeMah: number, currentMa: number, pluggedIn = false): HistoryRow => ({
  measuredAt: new Date(`2026-12-28T${time}+07:00`),
  runId: 1,
  chargeMah,
  fullMah: 3500,
  designMah: 4382,
  shownPercent: 95,
  currentMa,
  voltageMv: 12400,
  pluggedIn,
  charging: pluggedIn,
  cycleCount: 357,
});

describe("chargeAfter", () => {
  it("cocok dengan yang tercatat 28 Desember: 1.308 mA selama semenit menambah 22 mAh", () => {
    expect(chargeAfter(3131, 3504, 1308, 1)).toBeCloseTo(3153, 0);
  });

  it("berhenti di kosong dan di penuh", () => {
    expect(chargeAfter(100, 3500, -300, 60)).toBe(0);
    expect(chargeAfter(3400, 3500, 1000, 60)).toBe(3500);
  });
});

describe("predictCharge", () => {
  it("merata-rata arus lalu menghitung satu jam ke depan", () => {
    const rows = [
      row("05:00:00", 3000, -100),
      row("05:01:00", 2998, -200),
      row("05:02:00", 2994, -300),
      row("05:03:00", 2988, -400),
    ];
    // Catatan pertama tidak dipakai: belum tahu apa yang terjadi sebelumnya.
    expect(predictCharge(rows, 5)).toEqual({
      windowMinutes: 5,
      readingsUsed: 3,
      averageMa: -300,
      chargeMah: 2688,
      at: new Date("2026-12-28T06:03:00+07:00"),
    });
  });

  it("melewati angka peralihan saat charger dicabut", () => {
    const rows = [
      row("04:44:54", 3294, 870, true),
      row("04:46:16", 3312, 609),
      row("04:47:16", 3313, -225),
      row("04:48:16", 3298, -228),
      row("04:49:16", 3294, -231),
    ];
    expect(predictCharge(rows, 60)?.averageMa).toBe(-228);
  });

  it("melewati arus 0 mA saat baru bangun", () => {
    const rows = [
      row("04:14:00", 3130, -500),
      row("04:15:00", 3122, -500),
      row("04:16:00", 3116, -500),
      row("04:32:04", 3116, 0),
      row("04:33:04", 3107, -500),
    ];
    expect(predictCharge(rows, 60)).toMatchObject({ averageMa: -500, readingsUsed: 3 });
  });

  it("hanya melihat catatan di dalam lebar waktunya", () => {
    const rows = Array.from({ length: 20 }, (_, i) =>
      row(`05:${String(i).padStart(2, "0")}:00`, 3000 - i, i < 15 ? -100 : -600),
    );
    expect(predictCharge(rows, 5)?.averageMa).toBe(-600);
    expect(predictCharge(rows, 60)!.averageMa).toBeGreaterThan(-600);
  });

  it("tidak menebak tanpa dasar: sedang dicas, atau catatannya kurang", () => {
    expect(predictCharge([], 5)).toBeNull();
    expect(predictCharge([row("05:00:00", 3000, 900, true)], 5)).toBeNull();
    expect(predictCharge([row("05:00:00", 3000, -200), row("05:01:00", 2997, -200)], 5)).toBeNull();
  });
});
