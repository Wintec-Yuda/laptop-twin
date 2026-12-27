import type { Moment } from "@/modules/live/live-snapshot";
import { toShownPercent } from "@/modules/live/shown-percent";
import { chargeAfter } from "@/modules/model/predict-charge";
import { hoursUntilEmpty, scenarioCurrent, type Scenario } from "@/modules/model/scenario";
import type { UsageLevels } from "@/modules/model/usage-levels";
import type { VisitorForecast, VisitorReading } from "@/modules/visitor/visitor-battery";
import { duration, number, watts } from "./format";
import type { LaptopState } from "./scene/laptop-scene";

/** Arus di atas ini berarti laptop sedang aktif. Sama dengan batas di model. */
const ACTIVE_FROM_MA = 100;

export type Outlook = {
  /** Plus berarti mengisi, minus berarti dipakai. Dari catatan, atau dari skenario yang sedang dicoba. */
  currentMa: number;
  nextPercent: number | null;
  hoursLeft: number | null;
};

/** Ke mana arahnya dari saat ini, menurut model atau menurut skenario kalau ada yang dicoba. */
export function outlookOf({ reading, stale, predictions }: Moment, usage: UsageLevels | null, scenario: Scenario | null): Outlook {
  if (scenario && usage && !stale) {
    const currentMa = -scenarioCurrent(usage, scenario);
    const next = chargeAfter(reading.chargeMah, reading.fullMah, currentMa, 60);
    return {
      currentMa,
      nextPercent: toShownPercent((next / reading.fullMah) * 100, reading),
      hoursLeft: hoursUntilEmpty(reading.chargeMah, usage, scenario),
    };
  }

  const prediction = predictions[0];
  return {
    // Angka basi tidak boleh terlihat bergerak seolah sedang terjadi.
    currentMa: stale ? 0 : reading.currentMa,
    nextPercent: prediction ? toShownPercent(prediction.rawPercent, reading) : null,
    hoursLeft: prediction && prediction.averageMa < 0 ? reading.chargeMah / -prediction.averageMa : null,
  };
}

/** Menerjemahkan keadaan menjadi yang digambar di laptop 3D. */
export function laptopStateOf({ reading, stale }: Moment, outlook: Outlook, scenario: Scenario | null): LaptopState {
  const { currentMa, nextPercent, hoursLeft } = outlook;
  const pluggedIn = !scenario && reading.pluggedIn;
  return {
    chargePercent: reading.shownPercent,
    nextPercent,
    currentMa,
    pluggedIn,
    screenOn: !stale && (scenario ? scenario.activeMinutes > 0 : pluggedIn || Math.abs(currentMa) >= ACTIVE_FROM_MA),
    status: scenario ? "Mencoba skenario" : statusOf(reading.pluggedIn, reading.charging),
    readingKey: reading.measuredAt,
    flowLabel: currentMa === 0 ? null : `${currentMa > 0 ? "Masuk" : "Keluar"} ${watts(currentMa, reading.voltageMv)}`,
    batteryLabel: hoursLeft === null ? `Isi ${number(reading.chargeMah)} mAh` : `Tahan sekitar ${duration(hoursLeft)}`,
  };
}

/** Besarnya tidak diketahui dari browser. Angka ini hanya membuat alirannya terlihat dan searah. */
const VISITOR_FLOW_MA = 250;

/** Keadaan laptop pengunjung. Yang tidak diberi browser tidak diisi angka. */
export function visitorStateOf({ at, percent, pluggedIn }: VisitorReading, forecast: VisitorForecast | null): LaptopState {
  const full = pluggedIn && percent === 100;
  return {
    chargePercent: percent,
    nextPercent: forecast?.nextPercent ?? null,
    currentMa: full ? 0 : pluggedIn ? VISITOR_FLOW_MA : -VISITOR_FLOW_MA,
    pluggedIn,
    screenOn: true,
    status: statusOf(pluggedIn, false),
    readingKey: String(at),
    flowLabel: full ? null : pluggedIn ? "Dari charger" : "Dari baterai",
    batteryLabel: forecast ? `Tahan sekitar ${duration(forecast.hoursLeft)}` : `Isi ${percent}%`,
  };
}

export function statusOf(pluggedIn: boolean, charging: boolean): string {
  if (charging) return "Sedang mengisi";
  if (pluggedIn) return "Charger terpasang";
  return "Memakai baterai";
}
