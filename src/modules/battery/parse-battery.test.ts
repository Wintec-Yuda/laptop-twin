import { describe, expect, it } from "vitest";
import { parseBattery } from "./parse-battery";

// Potongan data asli dari MacBook Air M1, 27 Desember 2026.
const onBattery = `+-o AppleSmartBattery  <class AppleSmartBattery>
    {
      "ExternalConnected" = No
      "Voltage" = 12388
      "UpdateTime" = 1798383136
      "CycleCount" = 357
      "ChargerData" = {"NotChargingReason"=128,"IsCharging"=0}
      "BatteryData" = {"CurrentCapacity"=95,"AppleRawMaxCapacity"=3494,"AppleRawCurrentCapacity"=3151,"DesignCapacity"=4382}
      "CurrentCapacity" = 95
      "Amperage" = 18446744073709551400
      "IsCharging" = No
    }`;

describe("parseBattery", () => {
  it("mengambil semua angka yang dibutuhkan", () => {
    expect(parseBattery(onBattery)).toEqual({
      measuredAt: new Date("2026-12-27T14:52:16Z"),
      chargeMah: 3151,
      fullMah: 3494,
      designMah: 4382,
      shownPercent: 95,
      currentMa: -216,
      voltageMv: 12388,
      pluggedIn: false,
      charging: false,
      cycleCount: 357,
    });
  });

  it("membaca arus plus saat mengisi", () => {
    // Arus asli saat charger terpasang, 28 Desember 2026.
    const text = onBattery
      .replace("18446744073709551400", "1308")
      .replace('"ExternalConnected" = No', '"ExternalConnected" = Yes')
      .replace('"IsCharging" = No', '"IsCharging" = Yes');

    expect(parseBattery(text)).toMatchObject({ currentMa: 1308, pluggedIn: true, charging: true });
  });

  it("menolak data yang tidak lengkap, bukan mengarang nol", () => {
    expect(() => parseBattery(onBattery.replace('"Voltage" = 12388', ""))).toThrow('"Voltage"');
    expect(() => parseBattery(onBattery.replace('"DesignCapacity"=4382', ""))).toThrow('"DesignCapacity"');
  });
});
