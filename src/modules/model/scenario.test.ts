import { describe, expect, it } from "vitest";
import type { HistoryRow } from "../history/history";
import { hoursUntilEmpty, scenarioCurrent } from "./scenario";
import { measureUsageLevels } from "./usage-levels";

const levels = { idleMa: 30, activeMa: 220, activeShare: 0.4 };

const rowsWith = (currents: number[]): HistoryRow[] =>
  currents.map((currentMa, i) => ({
    measuredAt: new Date(1_798_400_000_000 + i * 60_000),
    runId: 1,
    chargeMah: 3000,
    fullMah: 3500,
    designMah: 4382,
    shownPercent: 90,
    currentMa,
    voltageMv: 12400,
    pluggedIn: false,
    charging: false,
    cycleCount: 357,
  }));

describe("scenarioCurrent", () => {
  it("mencampur waktu aktif dan menganggur", () => {
    expect(scenarioCurrent(levels, { activeMinutes: 0, load: 1 })).toBe(30);
    expect(scenarioCurrent(levels, { activeMinutes: 60, load: 1 })).toBe(220);
    expect(scenarioCurrent(levels, { activeMinutes: 30, load: 1 })).toBe(125);
  });

  it("beban hanya berlaku saat aktif", () => {
    expect(scenarioCurrent(levels, { activeMinutes: 0, load: 3 })).toBe(30);
    expect(scenarioCurrent(levels, { activeMinutes: 60, load: 2 })).toBe(440);
  });
});

describe("hoursUntilEmpty", () => {
  it("membagi isi dengan arusnya", () => {
    expect(hoursUntilEmpty(2200, levels, { activeMinutes: 60, load: 1 })).toBe(10);
    expect(hoursUntilEmpty(2200, levels, { activeMinutes: 60, load: 2 })).toBe(5);
  });
});

describe("measureUsageLevels", () => {
  it("menemukan kedua keadaan dan tidak tergeser satu lonjakan", () => {
    // Catatan pertama selalu dilewati.
    const rows = rowsWith([-30, -30, -28, -32, -30, -30, -220, -210, -230, -220, -900]);
    expect(measureUsageLevels(rows)).toEqual({ idleMa: 30, activeMa: 220, activeShare: 0.5 });
  });

  it("tidak mengarang kalau salah satu keadaan belum terlihat", () => {
    expect(measureUsageLevels(rowsWith(Array(20).fill(-30)))).toBeNull();
  });
});
