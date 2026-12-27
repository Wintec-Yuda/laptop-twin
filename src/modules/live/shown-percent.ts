/**
 * Mengubah persen mentah ke skala menu bar, supaya tebakan bisa dibandingkan dengan angka yang biasa dilihat.
 * Rumus macOS tidak diketahui, jadi dipakai perbandingan kedua angka saat ini. Hanya untuk ditampilkan.
 */
export function toShownPercent(rawPercent: number, now: { rawPercent: number; shownPercent: number }): number {
  if (now.rawPercent <= 0) return rawPercent;
  return Math.min(100, (rawPercent * now.shownPercent) / now.rawPercent);
}
