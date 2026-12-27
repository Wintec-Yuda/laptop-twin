export function percent(value: number): string {
  return `${value.toFixed(1).replace(".", ",")}%`;
}

/** Seperti di menu bar, tanpa koma. */
export function wholePercent(value: number): string {
  return `${Math.round(value)}%`;
}

export function hourMinute(at: number): string {
  return new Date(at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
}

export function number(value: number): string {
  return value.toLocaleString("id-ID");
}

/** Daya dalam watt, dari arus (mA) dan tegangan (mV). */
export function watts(currentMa: number, voltageMv: number): string {
  return `${((Math.abs(currentMa) * voltageMv) / 1_000_000).toFixed(1).replace(".", ",")} W`;
}

/** Makin jauh tebakannya makin kasar pembulatannya, supaya tidak terlihat lebih pasti dari sebenarnya. */
export function duration(hours: number): string {
  if (hours >= 10) return `${Math.round(hours)} jam`;
  const minutes = Math.round((hours * 60) / 10) * 10;
  if (minutes < 60) return `${minutes} menit`;
  const rest = minutes % 60;
  return `${Math.floor(minutes / 60)} jam${rest ? ` ${rest} menit` : ""}`;
}
