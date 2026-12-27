import { DEMO } from "./mode";

// Rekaman selalu memakai jam tempat laptopnya berada, di mana pun pengunjungnya.
const timeZone = DEMO ? "Asia/Jakarta" : undefined;

export function percent(value: number): string {
  return `${value.toFixed(1).replace(".", ",")}%`;
}

export function hourMinute(at: number): string {
  return new Date(at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone });
}

export function clock(at: number | string): string {
  return new Date(at).toLocaleTimeString("id-ID", { timeZone });
}

export function day(at: number): string {
  return new Date(at).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone });
}

export function number(value: number): string {
  return value.toLocaleString("id-ID");
}

export function points(value: number): string {
  return value.toFixed(1).replace(".", ",");
}

export function current(ma: number): string {
  return `${ma > 0 ? "+" : ma < 0 ? "−" : ""}${number(Math.abs(ma))} mA`;
}

/** Daya dalam watt, dari arus (mA) dan tegangan (mV). */
export function watts(currentMa: number, voltageMv: number): string {
  return `${((Math.abs(currentMa) * voltageMv) / 1_000_000).toFixed(1).replace(".", ",")} W`;
}

/** Makin jauh tebakannya makin kasar pembulatannya, supaya tidak terlihat lebih pasti dari sebenarnya. */
export function duration(hours: number): string {
  if (hours >= 48) return "lebih dari 2 hari";
  if (hours >= 10) return `${Math.round(hours)} jam`;
  const minutes = Math.round((hours * 60) / 10) * 10;
  if (minutes < 60) return `${minutes} menit`;
  const rest = minutes % 60;
  return `${Math.floor(minutes / 60)} jam${rest ? ` ${rest} menit` : ""}`;
}
