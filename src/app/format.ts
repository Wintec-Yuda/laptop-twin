export function percent(value: number): string {
  return `${value.toFixed(1).replace(".", ",")}%`;
}

export function hourMinute(at: number): string {
  return new Date(at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
}
