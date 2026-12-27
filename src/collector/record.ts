// Pencatat. Jalan terus sampai dihentikan dengan Ctrl+C: npm run record
import { resolve } from "node:path";
import { readBattery } from "../modules/battery/read-battery.ts";
import { openHistory } from "../modules/history/history.ts";
import { claimOnlyOne } from "./only-one.ts";

// Angkanya berubah tiap 60 detik. Bertanya tiap 30 detik memastikan tidak ada yang terlewat,
// dan pengukuran yang sama ditolak sendiri oleh database.
const ASK_EVERY_MS = 30_000;

// Dua pencatat akan mencampur nomornya, lalu laptop tidur bisa salah dikira pencatat mati.
if (!(await claimOnlyOne(3910))) {
  console.log("Pencatat lain sudah jalan, jadi yang ini tidak dinyalakan.");
  process.exit(0);
}

const history = openHistory(resolve(import.meta.dirname, "../../data/history.db"));
let runId = Date.now();

async function recordOnce() {
  try {
    const reading = await readBattery();
    if (!history.save(reading, runId)) return;
    const time = reading.measuredAt.toLocaleTimeString("id-ID");
    console.log(`${time}  ${reading.chargeMah} mAh  ${reading.currentMa} mA`);
  } catch (error) {
    // Nomor baru, supaya jeda karena gagal membaca tidak dikira laptop tidur.
    runId = Date.now();
    console.error("Gagal mencatat:", error instanceof Error ? error.message : error);
  }
}

function stop() {
  clearInterval(timer);
  history.close();
  process.exit(0);
}

console.log("Mencatat baterai. Hentikan dengan Ctrl+C.");
const timer = setInterval(recordOnce, ASK_EVERY_MS);
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
await recordOnce();
