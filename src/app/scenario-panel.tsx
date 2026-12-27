"use client";

import { useState } from "react";
import { hoursUntilEmpty, scenarioCurrent } from "@/modules/model/scenario";
import type { UsageLevels } from "@/modules/model/usage-levels";

export function ScenarioPanel({ chargeMah, usage }: { chargeMah: number; usage: UsageLevels | null }) {
  // Null berarti belum digeser, jadi mengikuti kebiasaan yang tercatat.
  const [chosenMinutes, setChosenMinutes] = useState<number | null>(null);
  const [load, setLoad] = useState(1);

  if (!usage) {
    return (
      <section>
        <h2 className="mt-12 font-medium">Bagaimana kalau</h2>
        <p className="mt-3 text-sm opacity-70">
          Butuh catatan saat laptop menganggur dan saat dipakai, masing-masing beberapa menit tanpa charger.
        </p>
      </section>
    );
  }

  const usual = { activeMinutes: Math.round(usage.activeShare * 60), load: 1 };
  const scenario = { activeMinutes: chosenMinutes ?? usual.activeMinutes, load };
  const changed = scenario.activeMinutes !== usual.activeMinutes || scenario.load !== usual.load;
  const hours = hoursUntilEmpty(chargeMah, usage, scenario);

  return (
    <section>
      <h2 className="mt-12 font-medium">Bagaimana kalau</h2>
      <p className="mt-1 text-sm opacity-70">
        Laptop ini memakai sekitar {Math.round(usage.idleMa)} mA saat menganggur dan {Math.round(usage.activeMa)} mA saat
        aktif.
      </p>

      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <Slider
          label="Aktif setiap jam"
          value={scenario.activeMinutes}
          shown={`${scenario.activeMinutes} menit`}
          min={0}
          max={60}
          step={1}
          onChange={setChosenMinutes}
        />
        <Slider
          label="Beban saat aktif"
          value={load}
          shown={`${load.toLocaleString("id-ID")} kali`}
          min={0.5}
          max={4}
          step={0.5}
          onChange={setLoad}
        />
      </div>

      <div className="mt-6 border-y border-current/15 py-4" aria-live="polite">
        <p className="text-2xl font-semibold">Tahan sekitar {duration(hours)}</p>
        <p className="mt-1 text-sm opacity-70">
          Rata-rata {Math.round(scenarioCurrent(usage, scenario))} mA.{" "}
          {changed
            ? `Dengan kebiasaan yang tercatat: ${duration(hoursUntilEmpty(chargeMah, usage, usual))}.`
            : "Ini kebiasaan yang tercatat dalam 24 jam terakhir."}
        </p>
      </div>
      <div className="mt-3 flex items-start justify-between gap-6 text-sm">
        <p className="opacity-70">
          Dihitung dari isi sekarang sampai 0%, dengan laptop tetap menyala. Kenyataannya laptop mati sedikit lebih awal.
        </p>
        {changed && (
          <button
            type="button"
            className="shrink-0 underline underline-offset-4"
            onClick={() => {
              setChosenMinutes(null);
              setLoad(1);
            }}
          >
            Kembalikan
          </button>
        )}
      </div>
    </section>
  );
}

type SliderProps = {
  label: string;
  value: number;
  shown: string;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
};

function Slider({ label, shown, onChange, ...input }: SliderProps) {
  return (
    <label className="block text-sm">
      <span className="flex justify-between">
        <span className="opacity-70">{label}</span>
        <span className="font-medium tabular-nums">{shown}</span>
      </span>
      <input
        type="range"
        className="mt-2 w-full accent-[#257de0]"
        aria-valuetext={shown}
        onChange={(event) => onChange(Number(event.target.value))}
        {...input}
      />
    </label>
  );
}

/** Makin jauh tebakannya makin kasar pembulatannya, supaya tidak terlihat lebih pasti dari sebenarnya. */
function duration(hours: number): string {
  if (hours >= 10) return `${Math.round(hours)} jam`;
  const minutes = Math.round((hours * 60) / 10) * 10;
  if (minutes < 60) return `${minutes} menit`;
  const rest = minutes % 60;
  return `${Math.floor(minutes / 60)} jam${rest ? ` ${rest} menit` : ""}`;
}
