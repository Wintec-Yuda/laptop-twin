import type { HistoryRow } from "./history.ts";

/** Satu catatan sebagai deretan angka, supaya kecil saat dikirim ke halaman atau disimpan sebagai rekaman. */
export type StoredRow = [
  measuredAt: number,
  runId: number,
  chargeMah: number,
  fullMah: number,
  designMah: number,
  shownPercent: number,
  currentMa: number,
  voltageMv: number,
  pluggedIn: number,
  charging: number,
  cycleCount: number,
];

export function packRow(row: HistoryRow): StoredRow {
  return [
    Math.floor(row.measuredAt.getTime() / 1000),
    row.runId,
    row.chargeMah,
    row.fullMah,
    row.designMah,
    row.shownPercent,
    row.currentMa,
    row.voltageMv,
    Number(row.pluggedIn),
    Number(row.charging),
    row.cycleCount,
  ];
}

export function unpackRow(stored: number[]): HistoryRow {
  const [at, runId, chargeMah, fullMah, designMah, shownPercent, currentMa, voltageMv, pluggedIn, charging, cycleCount] = stored;
  return {
    measuredAt: new Date(at * 1000),
    runId,
    chargeMah,
    fullMah,
    designMah,
    shownPercent,
    currentMa,
    voltageMv,
    pluggedIn: pluggedIn === 1,
    charging: charging === 1,
    cycleCount,
  };
}
