// Mencoba pembaca: npm run battery
import { readBattery } from "../src/modules/battery/read-battery.ts";

const battery = await readBattery();
const rawPercent = (battery.chargeMah / battery.fullMah) * 100;

console.log(`Diukur       ${battery.measuredAt.toLocaleTimeString("id-ID")}`);
console.log(`Isi          ${battery.chargeMah} dari ${battery.fullMah} mAh (${rawPercent.toFixed(1)}%)`);
console.log(`Yang tampil  ${battery.shownPercent}%`);
console.log(`Arus         ${battery.currentMa} mA`);
console.log(`Tegangan     ${battery.voltageMv} mV`);
console.log(`Charger      ${battery.pluggedIn ? "terpasang" : "tidak terpasang"}${battery.charging ? ", mengisi" : ""}`);
console.log(`Siklus       ${battery.cycleCount}`);
