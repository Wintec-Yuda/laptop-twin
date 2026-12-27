import type { UsageLevels } from "./usage-levels.ts";

export type Scenario = {
  /** Berapa menit laptop aktif di setiap jam, 0 sampai 60. */
  activeMinutes: number;
  /** Beban saat aktif dibanding biasanya. 2 berarti dua kali lebih boros. */
  load: number;
};

/** Arus rata-rata dari campuran waktu aktif dan menganggur, dalam mA. */
export function scenarioCurrent(levels: UsageLevels, { activeMinutes, load }: Scenario): number {
  const active = activeMinutes / 60;
  return active * levels.activeMa * load + (1 - active) * levels.idleMa;
}

/** Berapa jam sampai kosong kalau skenario itu berlangsung terus. */
export function hoursUntilEmpty(chargeMah: number, levels: UsageLevels, scenario: Scenario): number {
  return chargeMah / scenarioCurrent(levels, scenario);
}
