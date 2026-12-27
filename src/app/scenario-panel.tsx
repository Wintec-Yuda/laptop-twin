"use client";

import { hoursUntilEmpty, scenarioCurrent, usualScenario, type Scenario } from "@/modules/model/scenario";
import type { UsageLevels } from "@/modules/model/usage-levels";
import { duration } from "./format";

type ScenarioPanelProps = {
  chargeMah: number;
  usage: UsageLevels | null;
  /** Null berarti belum digeser, jadi mengikuti kebiasaan yang tercatat. */
  chosen: Scenario | null;
  onChange: (scenario: Scenario | null) => void;
};

export function ScenarioPanel({ chargeMah, usage, chosen, onChange }: ScenarioPanelProps) {
  if (!usage) {
    return (
      <section>
        <h2 className="text-lg font-medium">Bagaimana kalau</h2>
        <p className="mt-2 text-sm text-soft">
          Butuh catatan saat laptop menganggur dan saat dipakai, masing-masing beberapa menit tanpa charger.
        </p>
      </section>
    );
  }

  const usual = usualScenario(usage);
  const scenario = chosen ?? usual;
  const usualHours = hoursUntilEmpty(chargeMah, usage, usual);

  return (
    <section>
      <h2 className="text-lg font-medium">Bagaimana kalau</h2>
      <div className="mt-4 space-y-5">
        <Slider
          label="Dipakai setiap jam"
          value={scenario.activeMinutes}
          shown={`${scenario.activeMinutes} menit`}
          min={0}
          max={60}
          step={1}
          onChange={(activeMinutes) => onChange({ ...scenario, activeMinutes })}
        />
        <Slider
          label="Beban saat dipakai"
          value={scenario.load}
          shown={`${scenario.load.toLocaleString("id-ID")} kali`}
          min={0.5}
          max={4}
          step={0.5}
          onChange={(load) => onChange({ ...scenario, load })}
        />
      </div>
      <p className="mt-5 text-2xl font-semibold" aria-live="polite">
        {duration(hoursUntilEmpty(chargeMah, usage, scenario))}
      </p>
      <p className="mt-1 text-sm text-soft">
        {chosen
          ? `sampai habis, rata-rata ${Math.round(scenarioCurrent(usage, scenario))} mA. Biasanya ${duration(usualHours)}.`
          : `sampai habis dengan kebiasaan yang tercatat, rata-rata ${Math.round(scenarioCurrent(usage, scenario))} mA.`}
      </p>
      {chosen && (
        <button type="button" className="mt-3 text-sm underline underline-offset-4" onClick={() => onChange(null)}>
          Kembalikan
        </button>
      )}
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
        <span className="text-soft">{label}</span>
        <span className="font-medium tabular-nums">{shown}</span>
      </span>
      <input
        type="range"
        className="mt-2 w-full accent-recorded"
        aria-valuetext={shown}
        onChange={(event) => onChange(Number(event.target.value))}
        {...input}
      />
    </label>
  );
}
