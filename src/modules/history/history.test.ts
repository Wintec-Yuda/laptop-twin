import { describe, expect, it } from "vitest";
import type { BatteryReading } from "../battery/parse-battery";
import { findGaps } from "./find-gaps";
import { openHistory } from "./history";

const reading: BatteryReading = {
  measuredAt: new Date("2026-12-28T04:35:56+07:00"),
  chargeMah: 3131,
  fullMah: 3504,
  designMah: 4382,
  shownPercent: 94,
  currentMa: 1308,
  voltageMv: 12744,
  pluggedIn: true,
  charging: true,
  cycleCount: 357,
};

describe("openHistory", () => {
  it("mengembalikan persis apa yang disimpan", () => {
    const history = openHistory(":memory:");
    history.save(reading, 1);
    expect(history.since(new Date(0))).toEqual([{ ...reading, runId: 1 }]);
  });

  it("tidak menyimpan pengukuran yang sama dua kali", () => {
    const history = openHistory(":memory:");
    expect(history.save(reading, 1)).toBe(true);
    expect(history.save(reading, 1)).toBe(false);
    expect(history.since(new Date(0))).toHaveLength(1);
  });
});

describe("findGaps", () => {
  const at = (time: string, runId = 1) => ({ measuredAt: new Date(`2026-12-28T${time}+07:00`), runId });

  it("menganggap catatan tiap menit sebagai normal", () => {
    expect(findGaps([at("04:00:00"), at("04:01:00"), at("04:02:01")])).toEqual([]);
  });

  it("mengenali laptop tidur: pencatatnya sama sebelum dan sesudah", () => {
    const [before, after] = [at("04:16:31"), at("04:32:04")];
    expect(findGaps([before, after])).toEqual([
      { from: before.measuredAt, to: after.measuredAt, reason: "asleep" },
    ]);
  });

  it("mengenali pencatat yang mati: sesudahnya pencatat baru", () => {
    expect(findGaps([at("04:00:00", 1), at("05:00:00", 2)])[0].reason).toBe("recorder-off");
  });
});
