"use client";

import dynamic from "next/dynamic";
import { Fragment, memo, useEffect, useMemo, useState } from "react";
import type { HistoryRow } from "@/modules/history/history";
import { evaluate, momentAt, recentReadings, type Evaluation, type LiveReading } from "@/modules/live/live-snapshot";
import type { Scenario } from "@/modules/model/scenario";
import { forecast as forecastVisitor } from "@/modules/visitor/visitor-battery";
import { ForecastChart } from "./forecast-chart";
import { clock, current, day, duration, hourMinute, number, percent, watts } from "./format";
import { useWidth } from "./hooks/use-element";
import { useHistory, type LoadedHistory } from "./hooks/use-history";
import { setMotion, useMotion } from "./hooks/use-motion";
import { useVisitorBattery } from "./hooks/use-visitor-battery";
import { HowItWorks } from "./how-it-works";
import { laptopStateOf, outlookOf, statusOf, visitorStateOf } from "./laptop-state";
import { DEMO } from "./mode";
import { ScenarioPanel } from "./scenario-panel";
import type { Part } from "./scene/camera-rig";
import { Scores } from "./scores";
import { Timeline } from "./timeline";
import { VisitorPanel } from "./visitor-panel";

// Three.js cukup besar dan hanya bisa jalan di browser, jadi dimuat terpisah sesudah angkanya tampil.
const LaptopScene = dynamic(() => import("./scene/laptop-scene"), { ssr: false });

const REPOSITORY = "https://github.com/Wintec-Yuda/laptop-twin";
/** Seluruh catatan diputar dalam waktu segini, berapa pun panjangnya. */
const REPLAY_MS = 45_000;
const STEP_MS = 100;
/** Lebar panel kiri dan kanan di layar lebar, dalam piksel. Sama dengan di globals.css. */
const PANELS = 2 * 19 * 16;
const WIDE = 1280;

export function Twin() {
  const { history, failed } = useHistory();
  const animate = useMotion();

  return (
    <main data-motion={animate ? "on" : "off"}>
      {history && history.rows.length > 0 ? (
        <Loaded history={history} failed={failed} animate={animate} />
      ) : (
        <div className="grid min-h-svh place-content-center px-6 text-center">
          <h1 className="text-3xl font-semibold tracking-tight">Laptop Twin</h1>
          <p className="mt-3 max-w-md text-soft">
            {failed
              ? "Data tidak bisa diambil. Halaman ini akan mencoba lagi sendiri."
              : history
                ? "Belum ada catatan dalam 24 jam terakhir. Jalankan npm run record."
                : "Membaca catatan…"}
          </p>
        </div>
      )}
    </main>
  );
}

function Loaded({ history: { rows, readAt }, failed, animate }: { history: LoadedHistory; failed: boolean; animate: boolean }) {
  const start = rows[0].measuredAt.getTime();
  const end = rows.at(-1)!.measuredAt.getTime();
  // Null berarti saat terbaru: sekarang di versi live, akhir rekaman di versi demo.
  const [playhead, setPlayhead] = useState<number | null>(() => (DEMO && animate ? start : null));
  const [playing, setPlaying] = useState(DEMO && animate);
  const [scenario, setScenario] = useState<Scenario | null>(null);
  const [part, setPart] = useState<Part | null>(null);
  const [opened, setOpened] = useState(false);
  const [frame, width] = useWidth();

  const [asked, setAsked] = useState(false);
  const visitor = useVisitorBattery(asked);
  const mine = visitor.state === "ready" ? visitor.log : null;
  const mineForecast = mine && forecastVisitor(mine);

  const running = playing && playhead !== null && !mine;
  useEffect(() => {
    if (!running) return;
    const step = ((end - start) / REPLAY_MS) * STEP_MS;
    const timer = setInterval(() => {
      setPlayhead((at) => (at === null || at + step >= end ? null : at + step));
    }, STEP_MS);
    return () => clearInterval(timer);
  }, [running, start, end]);

  const at = playhead ?? readAt;
  const moment = useMemo(() => momentAt(rows, new Date(at)) ?? momentAt(rows, rows[0].measuredAt)!, [rows, at]);
  const evaluation = useMemo(() => evaluate(rows, rows.at(-1)!.measuredAt), [rows]);
  const { reading, stale } = moment;
  const outlook = outlookOf(moment, evaluation.usage, scenario);
  const { nextPercent, hoursLeft } = mine ? (mineForecast ?? { nextPercent: null, hoursLeft: null }) : outlook;

  function choose(next: Part | null, open: boolean) {
    setPart(next);
    setOpened(open);
  }

  return (
    <>
      <div ref={frame} className="stage">
        <header className="z-10 flex flex-wrap items-center gap-x-6 gap-y-2 px-5 pt-5 sm:px-8 [grid-area:head]">
          <h1 className="text-xl font-semibold tracking-tight">Laptop Twin</h1>
          <p className="text-sm text-soft">
            {mine
              ? "Langsung dari laptopmu"
              : DEMO
                ? `Rekaman MacBook Air asli, ${day(start)}`
                : playhead === null
                  ? "Langsung dari laptop ini"
                  : "Memutar ulang"}
          </p>
          <div className="ml-auto flex flex-wrap items-center justify-end gap-x-3 gap-y-2 text-sm">
            {DEMO && (
              <button type="button" className="button" onClick={() => setAsked(!asked)}>
                {asked ? "Kembali ke rekaman" : "Pakai laptopku"}
              </button>
            )}
            <button type="button" className="button" aria-pressed={animate} onClick={() => setMotion(!animate)}>
              Animasi {animate ? "nyala" : "mati"}
            </button>
            {DEMO && (
              <a href={REPOSITORY} className="underline underline-offset-4">
                Kode
              </a>
            )}
          </div>
        </header>

        <section aria-label="Keadaan baterai" className="z-10 px-5 pt-8 sm:px-8 xl:pointer-events-none [grid-area:readout]">
          {(stale || failed) && !DEMO && (
            <p role="status" className="mb-5 rounded-md border border-amber-500/60 bg-background px-3 py-2 text-sm">
              {failed
                ? "Data terbaru tidak bisa diambil."
                : `Tidak ada catatan sejak ${clock(reading.measuredAt)}. Ini bukan keadaan sekarang.`}
            </p>
          )}
          {visitor.state === "unsupported" && (
            <p role="status" className="mb-5 max-w-md rounded-md border border-line bg-panel px-3 py-2 text-sm">
              Browser ini tidak membuka data baterai. Coba Chrome atau Edge di laptop atau Android. Yang tampil tetap rekaman.
            </p>
          )}
          <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6 xl:block">
            <div>
              <p className="text-7xl font-semibold tracking-tighter tabular-nums xl:text-8xl">
                {mine ? mine.latest.percent : reading.shownPercent}%
              </p>
              <p className="mt-2 text-soft">
                {mine ? statusOf(mine.latest.pluggedIn, false) : statusOf(reading.pluggedIn, reading.charging)}
                {DEMO && !mine && `, rekaman pukul ${hourMinute(at)}`}
              </p>
            </div>
            <dl className="grid grid-cols-2 gap-x-8 gap-y-4 sm:grid-cols-4 xl:mt-10 xl:grid-cols-1 xl:gap-y-5">
              {!mine && (
                <Fact label={outlook.currentMa > 0 ? "Daya masuk" : "Daya keluar"} value={watts(outlook.currentMa, reading.voltageMv)} />
              )}
              <Fact label="Satu jam lagi" value={nextPercent === null ? "Belum ada" : `${Math.round(nextPercent)}%`} />
              <Fact label="Tahan sekitar" value={hoursLeft === null ? "Belum ada" : duration(hoursLeft)} />
              {!mine && <Fact label="Hitungan mentah" value={percent(reading.rawPercent)} />}
            </dl>
          </div>
        </section>

        <div className="stage-laptop">
          <LaptopScene
            state={mine ? visitorStateOf(mine.latest, mineForecast) : laptopStateOf(moment, outlook, scenario)}
            part={part}
            opened={opened}
            covered={width >= WIDE ? PANELS : 0}
            animate={animate}
            onPick={(next) => choose(next === part ? null : next, opened)}
          />
        </div>

        <div className="z-10 px-5 sm:px-8 [grid-area:parts]">
          <div className="flex flex-wrap justify-center gap-2">
            <PartButton active={!part && !opened} onClick={() => choose(null, false)}>
              Utuh
            </PartButton>
            <PartButton active={!part && opened} onClick={() => choose(null, true)}>
              Bongkar
            </PartButton>
            {(Object.keys(PARTS) as Part[]).map((key) => (
              <PartButton key={key} active={part === key} onClick={() => choose(key, opened)}>
                {PARTS[key].name}
              </PartButton>
            ))}
          </div>
          <p className="mx-auto mt-3 min-h-10 max-w-lg text-center text-sm text-soft" aria-live="polite">
            {part ? (mine ? PARTS[part].visitor : PARTS[part].explain(reading)) : "Seret untuk memutar, atau klik satu bagian untuk mendekat."}
          </p>
        </div>

        <div className="z-10 px-5 pt-8 pb-10 sm:px-8 xl:pb-0 [grid-area:side]">
          {mine ? (
            <VisitorPanel log={mine} forecast={mineForecast} />
          ) : (
            <ScenarioPanel chargeMah={reading.chargeMah} usage={evaluation.usage} chosen={scenario} onChange={setScenario} />
          )}
        </div>

        {!mine && (
          <div className="z-10 [grid-area:time]">
            <Timeline
              rows={rows}
              start={start}
              end={Math.max(end, playhead === null ? readAt : end)}
              at={at}
              playing={running}
              atEnd={playhead === null}
              onSeek={(next) => {
                setPlaying(false);
                setPlayhead(next >= end ? null : next);
              }}
              onToggle={() => {
                if (playhead === null) setPlayhead(start);
                setPlaying(!running);
              }}
              onNow={DEMO || playhead === null ? null : () => setPlayhead(null)}
            />
          </div>
        )}
      </div>

      {mine && (
        <p className="px-5 pt-16 text-center text-sm text-soft sm:px-8">Grafik dan nilai di bawah ini dari rekaman MacBook Air, bukan dari laptopmu.</p>
      )}
      <Details rows={rows} evaluation={evaluation} />
    </>
  );
}

/** Bagian di bawah panggung. Tidak ikut digambar ulang saat garis waktunya diputar. */
const Details = memo(function Details({ rows, evaluation }: { rows: HistoryRow[]; evaluation: Evaluation }) {
  return (
    <div className="mx-auto max-w-6xl space-y-28 px-5 py-24 sm:px-8">
      <section>
        <h2 className="text-3xl font-semibold tracking-tight">Tebakan melawan kenyataan</h2>
        <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <ForecastChart chart={evaluation.chart} />
          <Scores board={evaluation.scoreBoard} />
        </div>
      </section>
      <HowItWorks readings={rows.length} moments={evaluation.scoreBoard.moments} />
      {!DEMO && <RecentReadings readings={recentReadings(rows, 10)} />}
    </div>
  );
});

function RecentReadings({ readings }: { readings: LiveReading[] }) {
  return (
    <section>
      <h2 className="text-3xl font-semibold tracking-tight">Catatan terakhir</h2>
      <table className="mt-6 w-full max-w-2xl text-sm tabular-nums">
        <thead className="text-left text-soft">
          <tr>
            <th className="py-2 font-normal">Jam</th>
            <th className="py-2 text-right font-normal">Isi</th>
            <th className="py-2 text-right font-normal">Arus</th>
          </tr>
        </thead>
        <tbody>
          {readings.map((reading) => (
            <Fragment key={reading.measuredAt}>
              <tr className="border-t border-line">
                <td className="py-2">{clock(reading.measuredAt)}</td>
                <td className="py-2 text-right">{number(reading.chargeMah)} mAh</td>
                <td className="py-2 text-right">{current(reading.currentMa)}</td>
              </tr>
              {reading.gapBefore && (
                <tr className="border-t border-dashed border-line">
                  <td colSpan={3} className="py-2 text-soft">
                    Jeda {reading.gapBefore.minutes} menit, {reading.gapBefore.reason === "asleep" ? "laptop tidur" : "pencatat mati"}
                  </td>
                </tr>
              )}
            </Fragment>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/** `visitor` dipakai saat menampilkan laptop pengunjung, karena browser tidak membuka angka selengkap sensornya. */
const PARTS: Record<Part, { name: string; explain: (reading: LiveReading) => string; visitor: string }> = {
  battery: {
    name: "Baterai",
    explain: (reading) =>
      `Isinya ${number(reading.chargeMah)} dari ${number(reading.fullMah)} mAh. Setelah ${number(reading.cycleCount)} siklus, ` +
      `kapasitasnya tinggal ${Math.round(reading.healthPercent)}% dibanding saat baru.`,
    visitor: "Bagian biru adalah isinya, oranye yang diperkirakan terpakai satu jam lagi. Kapasitas dan siklusnya tidak tersedia di browser.",
  },
  board: {
    name: "Papan utama",
    explain: () =>
      "Cipnya makin terang saat daya yang keluar makin besar. Sensornya hanya memberi angka total, jadi kembaran ini tidak tahu aplikasi mana yang boros.",
    visitor: "Besar dayanya tidak tersedia di browser, jadi terang cipnya di sini tetap.",
  },
  screen: {
    name: "Layar",
    explain: () =>
      "Nyala atau redupnya disimpulkan dari arus: di atas 100 mA berarti laptop sedang dipakai. Sensor baterai tidak melihat layarnya langsung.",
    visitor: "Dianggap menyala, karena kamu sedang membuka halaman ini.",
  },
};

function PartButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" className="button" aria-pressed={active} onClick={onClick}>
      {children}
    </button>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-soft">{label}</dt>
      <dd className="mt-0.5 text-xl font-medium tabular-nums">{value}</dd>
    </div>
  );
}
