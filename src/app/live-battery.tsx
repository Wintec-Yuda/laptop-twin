"use client";

import { Fragment, useEffect, useState } from "react";
import type { LivePrediction, LiveReading, LiveSnapshot } from "@/modules/live/live-snapshot";

// Catatan baru datang tiap 60 detik, jadi bertanya tiap 10 detik sudah terasa langsung.
const ASK_EVERY_MS = 10_000;

export function LiveBattery() {
  const [snapshot, setSnapshot] = useState<LiveSnapshot | null>(null);
  const [failed, setFailed] = useState(false);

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

  return (
    <>
      {snapshot.stale && (
        <Notice>
          Tidak ada catatan baru sejak {clock(latest.measuredAt)}. Angka di bawah bukan keadaan sekarang.
          Pastikan <code className="font-mono">npm run record</code> masih jalan.
        </Notice>
      )}

      <section aria-label="Keadaan baterai" className={snapshot.stale ? "opacity-50" : undefined}>
        <p className="mt-10 text-6xl font-semibold tracking-tight tabular-nums">
          {percent(latest.rawPercent)}
        </p>
        <p className="mt-2 opacity-70">
          {describe(latest)} Menu bar menampilkan {latest.shownPercent}%.
        </p>
        <dl className="mt-8 grid grid-cols-3 gap-4 border-y border-current/15 py-4">
          <Fact label="Isi" value={`${number(latest.chargeMah)} mAh`} />
          <Fact label="Arus" value={current(latest.currentMa)} />
          <Fact label="Diukur" value={clock(latest.measuredAt)} />
        </dl>
      </section>

      {!snapshot.stale && <Predictions predictions={snapshot.predictions} pluggedIn={latest.pluggedIn} />}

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

function Predictions({ predictions, pluggedIn }: { predictions: LivePrediction[]; pluggedIn: boolean }) {
  return (
    <section>
      <h2 className="mt-12 font-medium">Tebakan satu jam lagi</h2>
      {predictions.length === 0 ? (
        <p className="mt-3 text-sm opacity-70">
          {pluggedIn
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
                <p className="text-2xl font-semibold">{percent(prediction.rawPercent)}</p>
                <p className="mt-1 text-sm opacity-70">pukul {clock(prediction.at)}</p>
              </div>
            </li>
          ))}
        </ul>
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

function percent(value: number): string {
  return `${value.toFixed(1).replace(".", ",")}%`;
}

function number(value: number): string {
  return value.toLocaleString("id-ID");
}

function clock(iso: string): string {
  return new Date(iso).toLocaleTimeString("id-ID");
}
