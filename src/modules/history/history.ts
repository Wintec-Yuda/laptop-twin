import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { BatteryReading } from "../battery/parse-battery.ts";

/** Satu catatan. `runId` menandai pencatat mana yang menulisnya, dipakai untuk mengenali jeda. */
export type HistoryRow = BatteryReading & { runId: number };

export type History = ReturnType<typeof openHistory>;

/** Satu-satunya pintu ke SQLite. */
export function openHistory(path: string) {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);

  // WAL: website bisa membaca saat pencatat sedang menulis.
  // measured_at jadi kunci utama, jadi satu pengukuran tidak mungkin tersimpan dua kali.
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 2000;
    CREATE TABLE IF NOT EXISTS readings (
      measured_at   INTEGER PRIMARY KEY,
      run_id        INTEGER NOT NULL,
      charge_mah    INTEGER NOT NULL,
      full_mah      INTEGER NOT NULL,
      design_mah    INTEGER NOT NULL,
      shown_percent INTEGER NOT NULL,
      current_ma    INTEGER NOT NULL,
      voltage_mv    INTEGER NOT NULL,
      plugged_in    INTEGER NOT NULL,
      charging      INTEGER NOT NULL,
      cycle_count   INTEGER NOT NULL
    ) STRICT;
  `);

  const insert = db.prepare(`
    INSERT OR IGNORE INTO readings VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const selectSince = db.prepare("SELECT * FROM readings WHERE measured_at >= ? ORDER BY measured_at");

  return {
    /** Mengembalikan false kalau pengukuran itu sudah pernah disimpan. */
    save(reading: BatteryReading, runId: number): boolean {
      const result = insert.run(
        toSeconds(reading.measuredAt),
        runId,
        reading.chargeMah,
        reading.fullMah,
        reading.designMah,
        reading.shownPercent,
        reading.currentMa,
        reading.voltageMv,
        Number(reading.pluggedIn),
        Number(reading.charging),
        reading.cycleCount,
      );
      return result.changes === 1;
    },

    /** Dari yang terlama ke yang terbaru. */
    since(time: Date): HistoryRow[] {
      return selectSince.all(toSeconds(time)).map((row) => ({
        measuredAt: new Date(Number(row.measured_at) * 1000),
        runId: Number(row.run_id),
        chargeMah: Number(row.charge_mah),
        fullMah: Number(row.full_mah),
        designMah: Number(row.design_mah),
        shownPercent: Number(row.shown_percent),
        currentMa: Number(row.current_ma),
        voltageMv: Number(row.voltage_mv),
        pluggedIn: row.plugged_in === 1,
        charging: row.charging === 1,
        cycleCount: Number(row.cycle_count),
      }));
    },

    close: () => db.close(),
  };
}

function toSeconds(time: Date): number {
  return Math.floor(time.getTime() / 1000);
}
