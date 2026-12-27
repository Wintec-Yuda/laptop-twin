"use client";

import dynamic from "next/dynamic";
import { Fragment, useEffect, useState } from "react";
import type { LivePrediction, LiveReading, LiveSnapshot } from "@/modules/live/live-snapshot";
import { toShownPercent } from "@/modules/live/shown-percent";
import { chargeAfter } from "@/modules/model/predict-charge";
import { hoursUntilEmpty, scenarioCurrent, type Scenario } from "@/modules/model/scenario";
import type { ScoreBoard } from "@/modules/model/score-models";
import { ForecastChart } from "./forecast-chart";
import { duration, number, percent, watts, wholePercent } from "./format";
import type { LaptopLabels, LaptopState } from "./laptop-scene";
import { ScenarioPanel } from "./scenario-panel";

// Three.js cukup besar dan hanya bisa jalan di browser, jadi dimuat terpisah sesudah angkanya tampil.
const LaptopScene = dynamic(() => import("./laptop-scene"), {
  ssr: false,
  loading: () => <div className="mt-6 h-72 sm:h-96" />,
});

/** Arus di atas ini berarti laptop sedang aktif. Sama dengan batas di model. */
const ACTIVE_FROM_MA = 100;

// Catatan baru datang tiap 60 detik, jadi bertanya tiap 10 detik sudah terasa langsung.
const ASK_EVERY_MS = 10_000;

export function LiveBattery() {
  const [snapshot, setSnapshot] = useState<LiveSnapshot | null>(null);
  const [failed, setFailed] = useState(false);
  const [scenario, setScenario] = useState<Scenario | null>(null);

  useEffect(() => {
    let active = true;

    async function ask() {
      // Tab yang tidak dilihat tidak perlu bertanya.
      if (document.hidden) return;
      try {
        const response = await fetch("/api/live");
        if (!response.ok) throw new Error(`Status ${response.status}`);
        const next: LiveSnapshot = await response.json();
        if (!active) return;
        setSnapshot(next);
        setFailed(false);
      } catch {
        if (active) setFailed(true);
      }
    }

    ask();
    const timer = setInterval(ask, ASK_EVERY_MS);
    document.addEventListener("visibilitychange", ask);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", ask);
    };
  }, []);

  if (failed) return <Notice>Data tidak bisa diambil. Halaman ini akan mencoba lagi sendiri.</Notice>;
  if (!snapshot) return <p className="mt-10 opacity-70">Membaca catatan…</p>;

  const latest = snapshot.readings[0];
  if (!latest) {
    return (
      <Notice>
        Belum ada catatan dalam 24 jam terakhir. Jalankan <code className="font-mono">npm run record</code>.
      </Notice>
    );
  }

  const laptop = laptopState(latest, snapshot, scenario);

  return (
    <>
      <LaptopScene state={laptop} />
      <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm opacity-70">
        <li>
          <Dot color="#338ced" /> Isi sekarang
        </li>
        {laptop.nextPercent !== null && (
          <li>
            <Dot color="#e76624" /> Satu jam lagi{scenario && " menurut skenario"}
          </li>
        )}
        <li>
          <Dot color="#ffd166" /> Aliran listrik
        </li>
      </ul>

      {snapshot.stale && (
        <Notice>
          Tidak ada catatan baru sejak {clock(latest.measuredAt)}. Angka di bawah bukan keadaan sekarang.
          Pastikan <code className="font-mono">npm run record</code> masih jalan.
        </Notice>
      )}

      <section aria-label="Keadaan baterai" className={snapshot.stale ? "opacity-50" : undefined}>
        <p className="mt-10 text-6xl font-semibold tracking-tight tabular-nums">
          {latest.shownPercent}%
        </p>
        <p className="mt-2 opacity-70">
          {describe(latest)} Sama dengan menu bar. Hitungan mentahnya {percent(latest.rawPercent)}.
        </p>
        <dl className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 border-y border-current/15 py-4">
          <Fact label="Isi" value={`${number(latest.chargeMah)} mAh`} />
          <Fact label="Arus" value={current(latest.currentMa)} />
          <Fact label="Daya" value={watts(latest.currentMa, latest.voltageMv)} />
          <Fact label="Kapasitas dibanding baru" value={percent(latest.healthPercent)} />
          <Fact label="Siklus" value={number(latest.cycleCount)} />
          <Fact label="Diukur" value={clock(latest.measuredAt)} />
        </dl>
      </section>

      {!snapshot.stale && <Predictions predictions={snapshot.predictions} latest={latest} />}

      {!snapshot.stale && (
        <ScenarioPanel chargeMah={latest.chargeMah} usage={snapshot.usage} chosen={scenario} onChange={setScenario} />
      )}

      <ForecastChart chart={snapshot.chart} />
      <p className="mt-3 text-sm opacity-70">
        Grafik dan nilai di bawah memakai hitungan mentah, jadi angkanya sedikit lebih rendah dari menu bar.
      </p>
      <Scores board={snapshot.scoreBoard} />

      <h2 className="mt-12 font-medium">Catatan terakhir</h2>
      <table className="mt-3 w-full text-sm tabular-nums">
        <thead className="text-left opacity-70">
          <tr>
            <th className="py-2 font-normal">Jam</th>
            <th className="py-2 text-right font-normal">Isi</th>
            <th className="py-2 text-right font-normal">Arus</th>
          </tr>
        </thead>
        <tbody>
          {snapshot.readings.map((reading) => (
            <Fragment key={reading.measuredAt}>
              <tr className="border-t border-current/15">
                <td className="py-2">{clock(reading.measuredAt)}</td>
                <td className="py-2 text-right">{number(reading.chargeMah)} mAh</td>
                <td className="py-2 text-right">{current(reading.currentMa)}</td>
              </tr>
              {reading.gapBefore && (
                <tr className="border-t border-dashed border-current/30">
                  <td colSpan={3} className="py-2 opacity-70">
                    Jeda {reading.gapBefore.minutes} menit,{" "}
                    {reading.gapBefore.reason === "asleep" ? "laptop tidur" : "pencatat mati"}
                  </td>
                </tr>
              )}
            </Fragment>
          ))}
        </tbody>
      </table>
    </>
  );
}

/** Menerjemahkan catatan, atau skenario yang sedang dicoba, jadi keadaan laptop 3D. */
function laptopState(latest: LiveReading, snapshot: LiveSnapshot, scenario: Scenario | null): LaptopState {
  if (scenario && snapshot.usage && !snapshot.stale) {
    const currentMa = -scenarioCurrent(snapshot.usage, scenario);
    return {
      chargePercent: latest.shownPercent,
      nextPercent: toShownPercent(
        (chargeAfter(latest.chargeMah, latest.fullMah, currentMa, 60) / latest.fullMah) * 100,
        latest,
      ),
      currentMa,
      pluggedIn: false,
      screenOn: scenario.activeMinutes > 0,
      labels: labelsFor(latest, currentMa, hoursUntilEmpty(latest.chargeMah, snapshot.usage, scenario)),
    };
  }

  const prediction = snapshot.predictions[0];
  const hoursLeft = prediction && prediction.averageMa < 0 ? latest.chargeMah / -prediction.averageMa : null;

  return {
    chargePercent: latest.shownPercent,
    nextPercent: prediction ? toShownPercent(prediction.rawPercent, latest) : null,
    // Angka basi tidak boleh terlihat bergerak seolah sedang terjadi.
    currentMa: snapshot.stale ? 0 : latest.currentMa,
    pluggedIn: latest.pluggedIn,
    screenOn: !snapshot.stale && (latest.pluggedIn || Math.abs(latest.currentMa) >= ACTIVE_FROM_MA),
    labels: labelsFor(latest, snapshot.stale ? 0 : latest.currentMa, hoursLeft),
  };
}

/** Yang biasanya ingin diketahui pemilik laptop, ditulis di bagian yang bersangkutan. */
function labelsFor(latest: LiveReading, currentMa: number, hoursLeft: number | null): LaptopLabels {
  return {
    flow:
      currentMa === 0
        ? null
        : {
            title: `${currentMa > 0 ? "Masuk" : "Keluar"} ${watts(currentMa, latest.voltageMv)}`,
            note: `${number(Math.round(Math.abs(currentMa)))} mA`,
          },
    battery: {
      title: hoursLeft === null ? `Isi ${number(latest.chargeMah)} mAh` : `Tahan ± ${duration(hoursLeft)}`,
      note: hoursLeft === null ? `dari ${number(latest.fullMah)} mAh` : `sisa ${number(latest.chargeMah)} mAh`,
    },
    health: { title: `Kapasitas ${Math.round(latest.healthPercent)}%`, note: `${number(latest.cycleCount)} siklus` },
  };
}

function Dot({ color }: { color: string }) {
  return <span aria-hidden="true" className="mr-1 inline-block size-2.5 rounded-full" style={{ background: color }} />;
}

function Predictions({ predictions, latest }: { predictions: LivePrediction[]; latest: LiveReading }) {
  return (
    <section>
      <h2 className="mt-12 font-medium">Tebakan satu jam lagi</h2>
      {predictions.length === 0 ? (
        <p className="mt-3 text-sm opacity-70">
          {latest.pluggedIn
            ? "Model baru bisa menebak saat baterai dipakai. Cabut charger untuk melihatnya."
            : "Butuh beberapa menit catatan lagi sebelum bisa menebak."}
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-current/15 border-y border-current/15">
          {predictions.map((prediction) => (
            <li key={prediction.windowMinutes} className="flex items-baseline justify-between gap-6 py-4">
              <div>
                <p>Kalau pemakaian seperti {prediction.windowMinutes} menit terakhir</p>
                <p className="mt-1 text-sm opacity-70">
                  Rata-rata {current(Math.round(prediction.averageMa))} dari {prediction.readingsUsed} catatan
                </p>
              </div>
              <div className="shrink-0 text-right tabular-nums">
                <p className="text-2xl font-semibold">{wholePercent(toShownPercent(prediction.rawPercent, latest))}</p>
                <p className="mt-1 text-sm opacity-70">pukul {clock(prediction.at)}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Scores({ board }: { board: ScoreBoard }) {
  return (
    <section>
      <h2 className="mt-12 font-medium">Seberapa meleset tebakannya</h2>
      {board.moments === 0 ? (
        <p className="mt-3 text-sm opacity-70">
          Belum bisa dinilai. Butuh sekitar satu jam lebih memakai baterai tanpa dicas dan tanpa tidur.
        </p>
      ) : (
        <>
          <p className="mt-3 text-sm opacity-70">
            Diputar ulang dari {number(board.moments)} saat dalam 24 jam terakhir. Angkanya dalam poin persen.
          </p>
          <table className="mt-3 w-full text-sm tabular-nums">
            <thead className="text-left opacity-70">
              <tr>
                <th className="py-2 font-normal">Model</th>
                <th className="py-2 text-right font-normal">Rata-rata</th>
                <th className="py-2 text-right font-normal">Terburuk</th>
                <th className="py-2 text-right font-normal">Condong</th>
              </tr>
            </thead>
            <tbody>
              {board.scores.map((score) => (
                <tr key={score.name} className="border-t border-current/15">
                  <td className="py-2">{score.name}</td>
                  <td className="py-2 text-right">{points(score.averageMiss)}</td>
                  <td className="py-2 text-right">{points(score.worstMiss)}</td>
                  <td className="py-2 text-right">{lean(score.bias)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm opacity-70">{label}</dt>
      <dd className="mt-1 font-medium tabular-nums">{value}</dd>
    </div>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <p role="status" className="mt-10 rounded-md border border-amber-500/60 px-4 py-3 text-sm">
      {children}
    </p>
  );
}

function describe(reading: LiveReading): string {
  if (reading.charging) return "Sedang mengisi.";
  if (reading.pluggedIn) return "Charger terpasang, tidak mengisi.";
  return "Memakai baterai.";
}

function current(ma: number): string {
  return `${ma > 0 ? "+" : ma < 0 ? "−" : ""}${number(Math.abs(ma))} mA`;
}

function points(value: number): string {
  return value.toFixed(1).replace(".", ",");
}

/** Selisih kecil dianggap seimbang, karena isi baterai sendiri cuma perkiraan. */
function lean(bias: number): string {
  if (Math.abs(bias) < 0.3) return "seimbang";
  return `${points(Math.abs(bias))} ${bias > 0 ? "terlalu optimis" : "terlalu pesimis"}`;
}

function clock(iso: string): string {
  return new Date(iso).toLocaleTimeString("id-ID");
}
