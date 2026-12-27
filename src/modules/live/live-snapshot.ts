import { findGaps, type Gap } from "../history/find-gaps.ts";
import type { HistoryRow } from "../history/history.ts";

/** Pencatat dianggap berhenti kalau catatan terakhir lebih tua dari ini. */
const STALE_AFTER_MS = 150_000;

export type LiveReading = {
  measuredAt: string;
  chargeMah: number;
  /** Persen dari hitungan mentah, bukan yang tampil di menu bar. */
  rawPercent: number;
  shownPercent: number;
  currentMa: number;
  pluggedIn: boolean;
  charging: boolean;
  /** Jeda tepat sebelum catatan ini, kalau ada. */
  gapBefore: { minutes: number; reason: Gap["reason"] } | null;
};

export type LiveSnapshot = {
  /** Catatan terbaru di urutan pertama. */
  readings: LiveReading[];
  /** true kalau tidak ada catatan baru, jadi angkanya bukan keadaan sekarang. */
  stale: boolean;
};

/** Menyiapkan catatan untuk ditampilkan. Fungsi murni: jamnya diberi dari luar supaya bisa dites. */
export function buildLiveSnapshot(rows: HistoryRow[], now: Date, limit = 10): LiveSnapshot {
  const gaps = new Map(findGaps(rows).map((gap) => [gap.to.getTime(), gap]));
  const latest = rows.at(-1);

  return {
    stale: !latest || now.getTime() - latest.measuredAt.getTime() > STALE_AFTER_MS,
    readings: rows
      .slice(-limit)
      .reverse()
      .map((row) => {
        const gap = gaps.get(row.measuredAt.getTime());
        return {
          measuredAt: row.measuredAt.toISOString(),
          chargeMah: row.chargeMah,
          rawPercent: (row.chargeMah / row.fullMah) * 100,
          shownPercent: row.shownPercent,
          currentMa: row.currentMa,
          pluggedIn: row.pluggedIn,
          charging: row.charging,
          gapBefore: gap
            ? { minutes: Math.round((gap.to.getTime() - gap.from.getTime()) / 60_000), reason: gap.reason }
            : null,
        };
      }),
  };
}
