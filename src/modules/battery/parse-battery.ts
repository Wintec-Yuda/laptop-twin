/** Keadaan baterai pada satu waktu. Inilah "keadaan" yang ditiru si kembaran. */
export type BatteryReading = {
  /** Kapan macOS memperbarui angkanya, bukan kapan kita membacanya. */
  measuredAt: Date;
  chargeMah: number;
  fullMah: number;
  designMah: number;
  /** Persen yang tampil di menu bar. Hanya untuk ditampilkan, bukan untuk model. */
  shownPercent: number;
  /** Plus berarti mengisi, minus berarti dipakai. */
  currentMa: number;
  voltageMv: number;
  pluggedIn: boolean;
  charging: boolean;
  cycleCount: number;
};

/** Mengubah teks dari `ioreg` jadi data rapi. Tidak menyentuh laptop, jadi mudah dites. */
export function parseBattery(text: string): BatteryReading {
  // Isi baterai ada di dalam kelompok BatteryData, sisanya di baris masing-masing.
  const details = field(text, "BatteryData");

  return {
    measuredAt: new Date(Number(field(text, "UpdateTime")) * 1000),
    chargeMah: detail(details, "AppleRawCurrentCapacity"),
    fullMah: detail(details, "AppleRawMaxCapacity"),
    designMah: detail(details, "DesignCapacity"),
    shownPercent: Number(field(text, "CurrentCapacity")),
    currentMa: signed(field(text, "Amperage")),
    voltageMv: Number(field(text, "Voltage")),
    pluggedIn: field(text, "ExternalConnected") === "Yes",
    charging: field(text, "IsCharging") === "Yes",
    cycleCount: Number(field(text, "CycleCount")),
  };
}

/** Baris seperti:  "Voltage" = 12388 */
function field(text: string, name: string): string {
  const match = text.match(new RegExp(`^[\\s|]*"${name}" = (.+)$`, "m"));
  if (!match) throw new Error(`Data baterai tidak punya "${name}"`);
  return match[1].trim();
}

/** Isi kelompok seperti:  {"DesignCapacity"=4382,...} */
function detail(group: string, name: string): number {
  const match = group.match(new RegExp(`"${name}"=(\\d+)`));
  if (!match) throw new Error(`BatteryData tidak punya "${name}"`);
  return Number(match[1]);
}

/**
 * macOS menulis angka minus sebagai angka 64-bit tanpa tanda: -216 jadi 18446744073709551400.
 * Angka sebesar itu tidak muat di Number, jadi dibaca dengan BigInt dulu.
 */
function signed(value: string): number {
  return Number(BigInt.asIntN(64, BigInt(value)));
}
