export type Gap = {
  from: Date;
  to: Date;
  /** asleep: pencatatnya masih sama, hanya ikut tertidur. recorder-off: pencatatnya mati atau gagal membaca. */
  reason: "asleep" | "recorder-off";
};

/** Angka baterai berubah tiap 60 detik. Lewat dari ini berarti paling sedikit satu catatan tidak ada. */
const LONGEST_NORMAL_MS = 150_000;

/** Mencari waktu yang tidak punya catatan. Urutannya harus dari yang terlama. */
export function findGaps(rows: { measuredAt: Date; runId: number }[]): Gap[] {
  const gaps: Gap[] = [];

  for (let i = 1; i < rows.length; i++) {
    const before = rows[i - 1];
    const after = rows[i];
    if (after.measuredAt.getTime() - before.measuredAt.getTime() <= LONGEST_NORMAL_MS) continue;

    gaps.push({
      from: before.measuredAt,
      to: after.measuredAt,
      reason: before.runId === after.runId ? "asleep" : "recorder-off",
    });
  }

  return gaps;
}
