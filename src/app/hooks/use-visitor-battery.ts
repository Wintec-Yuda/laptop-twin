import { useEffect, useState } from "react";
import { observe, type VisitorLog } from "@/modules/visitor/visitor-battery";

const READ_EVERY_MS = 60_000;

/** Belum ada di daftar tipe TypeScript, karena hanya Chrome dan sejenisnya yang punya. */
type BatteryManager = EventTarget & { level: number; charging: boolean; dischargingTime: number };
type WithBattery = Navigator & { getBattery?: () => Promise<BatteryManager> };

export type Visitor = { state: "off" | "reading" | "unsupported" } | { state: "ready"; log: VisitorLog };

/** Baterai laptop yang sedang membuka halaman ini. Hanya dibaca di browser, tidak dikirim ke mana pun. */
export function useVisitorBattery(on: boolean): Visitor {
  const [visitor, setVisitor] = useState<Visitor>({ state: "reading" });

  useEffect(() => {
    if (!on) return;
    let active = true;
    let stop = () => {};

    async function start() {
      const battery = await (navigator as WithBattery).getBattery?.().catch(() => undefined);
      if (!active) return;
      if (!battery) {
        setVisitor({ state: "unsupported" });
        return;
      }

      const read = () => {
        const reading = {
          at: Date.now(),
          percent: Math.round(battery.level * 100),
          pluggedIn: battery.charging,
          systemHoursLeft: battery.dischargingTime > 0 && Number.isFinite(battery.dischargingTime) ? battery.dischargingTime / 3600 : null,
        };
        setVisitor((before) => ({ state: "ready", log: observe(before.state === "ready" ? before.log : null, reading) }));
      };
      const changes = ["levelchange", "chargingchange", "dischargingtimechange"];
      read();
      const timer = setInterval(read, READ_EVERY_MS);
      changes.forEach((change) => battery.addEventListener(change, read));
      stop = () => {
        clearInterval(timer);
        changes.forEach((change) => battery.removeEventListener(change, read));
      };
    }

    start();
    return () => {
      active = false;
      stop();
      setVisitor({ state: "reading" });
    };
  }, [on]);

  return on ? visitor : { state: "off" };
}
