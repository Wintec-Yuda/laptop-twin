import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { parseBattery, type BatteryReading } from "./parse-battery.ts";

const run = promisify(execFile);

/** Bertanya ke macOS sekali. ioreg hanya membaca, tidak mengubah apa pun. */
export async function readBattery(): Promise<BatteryReading> {
  const { stdout } = await run("/usr/sbin/ioreg", ["-r", "-d1", "-n", "AppleSmartBattery"], { timeout: 5000 });
  return parseBattery(stdout);
}
