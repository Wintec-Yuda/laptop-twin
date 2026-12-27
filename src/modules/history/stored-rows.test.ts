import { expect, it } from "vitest";
import type { HistoryRow } from "./history.ts";
import { packRow, unpackRow } from "./stored-rows.ts";

it("kembali utuh sesudah dikemas dan dibuka lagi", () => {
  const row: HistoryRow = {
    measuredAt: new Date("2026-12-28T04:46:16+07:00"),
    runId: 2,
    chargeMah: 3312,
    fullMah: 3502,
    designMah: 4382,
    shownPercent: 95,
    currentMa: -219,
    voltageMv: 12400,
    pluggedIn: false,
    charging: false,
    cycleCount: 357,
  };
  expect(unpackRow(JSON.parse(JSON.stringify(packRow(row))))).toEqual(row);
  expect(unpackRow(packRow({ ...row, pluggedIn: true, charging: true }))).toMatchObject({ pluggedIn: true, charging: true });
});
