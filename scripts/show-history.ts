// Melihat catatan 24 jam terakhir: npm run history
import { resolve } from "node:path";
import { findGaps } from "../src/modules/history/find-gaps.ts";
import { openHistory } from "../src/modules/history/history.ts";

const history = openHistory(resolve(import.meta.dirname, "../data/history.db"));
const rows = history.since(new Date(Date.now() - 24 * 60 * 60 * 1000));
const time = (date: Date) => date.toLocaleTimeString("id-ID");

console.log(`${rows.length} catatan dalam 24 jam. Yang terbaru:`);
for (const row of rows.slice(-10)) {
  console.log(`  ${time(row.measuredAt)}  ${row.chargeMah} mAh  ${row.currentMa} mA`);
}

const gaps = findGaps(rows);
console.log(gaps.length ? `\n${gaps.length} jeda:` : "\nTidak ada jeda.");
for (const gap of gaps) {
  const minutes = Math.round((gap.to.getTime() - gap.from.getTime()) / 60_000);
  const reason = gap.reason === "asleep" ? "laptop tidur" : "pencatat mati";
  console.log(`  ${time(gap.from)} sampai ${time(gap.to)} (${minutes} menit), ${reason}`);
}
history.close();
