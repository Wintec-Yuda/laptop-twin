// Menyimpan potongan catatan untuk versi demo: npm run demo:record -- 2026-12-28T04:37 2026-12-28T06:16
// Hasilnya ikut ke repo dan dilihat umum, jadi pilih potongannya dengan sadar.
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { openHistory } from "../src/modules/history/history.ts";
import { packRow } from "../src/modules/history/stored-rows.ts";

const [from, to] = process.argv.slice(2).map((text) => new Date(text));
if (!from || !to || Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
  console.error("Tulis waktu mulai dan selesai, misalnya: 2026-12-28T04:37 2026-12-28T06:16");
  process.exit(1);
}

const history = openHistory(resolve(import.meta.dirname, "../data/history.db"));
const rows = history.since(from).filter((row) => row.measuredAt <= to);
history.close();

// Nomor pencatat aslinya tidak perlu diketahui umum. Yang dipakai cuma sama atau bedanya.
const runs = [...new Set(rows.map((row) => row.runId))];
const packed = rows.map((row) => packRow({ ...row, runId: runs.indexOf(row.runId) + 1 }));

const path = resolve(import.meta.dirname, "../src/demo/recording.json");
writeFileSync(path, `[\n${packed.map((row) => JSON.stringify(row)).join(",\n")}\n]\n`);
console.log(`${packed.length} catatan disimpan ke src/demo/recording.json`);
