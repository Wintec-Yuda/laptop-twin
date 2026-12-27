"use client";

import { useEffect, useRef, useState } from "react";
import type { Forecast, ForecastChart as ChartData } from "@/modules/live/forecast-chart";
import { hourMinute, percent } from "./format";

const HEIGHT = 280;
const MARGIN = { top: 16, right: 52, bottom: 28, left: 44 };
const HALF_HOUR = 30 * 60_000;

export function ForecastChart({ chart }: { chart: ChartData }) {
  const windows = [...new Set(chart.forecasts.map((forecast) => forecast.windowMinutes))];
  const [chosen, setChosen] = useState(5);
  const [hovered, setHovered] = useState<number | null>(null);
  const [frame, width] = useWidth();

  const windowMinutes = windows.includes(chosen) ? chosen : windows[0];
  const forecasts = chart.forecasts.filter((forecast) => forecast.windowMinutes === windowMinutes);
  const points = chart.recorded.flat();
  if (points.length < 2) return null;

  const xStart = points[0].at;
  const xEnd = Math.max(points.at(-1)!.at, ...forecasts.map((forecast) => forecast.to));
  // Batas atas dan bawah memakai semua model, supaya skalanya tidak melompat saat model diganti.
  const values = [...points.map((point) => point.percent), ...chart.forecasts.map((forecast) => forecast.toPercent)];
  const step = Math.max(...values) - Math.min(...values) > 20 ? 10 : 2;
  const yMin = Math.max(0, Math.floor(Math.min(...values) / step) * step);
  const yMax = Math.min(100, Math.ceil(Math.max(...values) / step) * step);

  const x = (at: number) => MARGIN.left + ((at - xStart) / (xEnd - xStart)) * (width - MARGIN.left - MARGIN.right);
  const y = (value: number) => MARGIN.top + ((yMax - value) / (yMax - yMin)) * (HEIGHT - MARGIN.top - MARGIN.bottom);

  const yTicks = range(yMin, yMax, step);
  const xStep = width < 480 ? HALF_HOUR * 2 : HALF_HOUR;
  const xTicks = range(Math.ceil(xStart / xStep) * xStep, xEnd, xStep);

  const index = hovered === null ? null : Math.min(hovered, points.length - 1);
  const active = index === null ? null : points[index];
  // Tebakan terlama yang masih mencakup saat ini: yang paling jauh melihat ke depan.
  const activeForecast = active ? forecasts.find((f) => f.from < active.at && f.to >= active.at) : undefined;
  const latest = forecasts.at(-1);

  function moveTo(clientX: number, box: DOMRect) {
    const at = xStart + ((clientX - box.left - MARGIN.left) / (width - MARGIN.left - MARGIN.right)) * (xEnd - xStart);
    let nearest = 0;
    points.forEach((point, i) => {
      if (Math.abs(point.at - at) < Math.abs(points[nearest].at - at)) nearest = i;
    });
    setHovered(nearest);
  }

  return (
    <section className="chart">
      <h2 className="mt-12 font-medium">Arah tebakan dan yang sungguh terjadi</h2>
      <p className="mt-1 text-sm opacity-70">
        Isi baterai dalam persen. Tiap garis putus-putus adalah tebakan untuk satu jam sesudahnya.
      </p>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 text-sm">
        <ul className="flex gap-5">
          <li className="flex items-center gap-2">
            <Key color="var(--series-recorded)" /> Tercatat
          </li>
          {forecasts.length > 0 && (
            <li className="flex items-center gap-2">
              <Key color="var(--series-forecast)" dashed /> Tebakan
            </li>
          )}
        </ul>
        {windows.length > 1 && (
          <label className="flex items-center gap-2">
            <span className="opacity-70">Dasar tebakan</span>
            <select
              value={windowMinutes}
              onChange={(event) => setChosen(Number(event.target.value))}
              className="rounded-md border border-current/25 bg-background px-2 py-1"
            >
              {windows.map((minutes) => (
                <option key={minutes} value={minutes}>
                  {minutes} menit terakhir
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div ref={frame} className="relative mt-3" style={{ height: HEIGHT }}>
        {width > 0 && (
          <svg
            width={width}
            height={HEIGHT}
            role="img"
            aria-label={`Isi baterai tercatat dan ${forecasts.length} garis tebakan. Angkanya ada di tabel di bawah grafik.`}
            tabIndex={0}
            className="touch-pan-y rounded-sm outline-offset-4"
            onPointerMove={(event) => moveTo(event.clientX, event.currentTarget.getBoundingClientRect())}
            onPointerLeave={() => setHovered(null)}
            onFocus={() => setHovered((current) => current ?? points.length - 1)}
            onBlur={() => setHovered(null)}
            onKeyDown={(event) => {
              const move = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
              if (!move) return;
              event.preventDefault();
              setHovered(Math.min(Math.max((index ?? points.length - 1) + move, 0), points.length - 1));
            }}
          >
            {yTicks.map((tick) => (
              <g key={tick}>
                <line x1={MARGIN.left} x2={width - MARGIN.right} y1={y(tick)} y2={y(tick)} stroke="var(--chart-grid)" />
                <text x={MARGIN.left - 8} y={y(tick)} dy="0.32em" textAnchor="end" className="chart-text">
                  {tick}%
                </text>
              </g>
            ))}
            {xTicks.map((tick) => (
              <text key={tick} x={x(tick)} y={HEIGHT - 8} textAnchor="middle" className="chart-text">
                {hourMinute(tick)}
              </text>
            ))}

            {active && (
              <line x1={x(active.at)} x2={x(active.at)} y1={MARGIN.top} y2={HEIGHT - MARGIN.bottom} stroke="currentColor" strokeOpacity={0.4} />
            )}

            {forecasts.map((forecast) => (
              <g key={forecast.from} opacity={activeForecast && activeForecast !== forecast ? 0.3 : 1}>
                <line
                  x1={x(forecast.from)}
                  y1={y(forecast.fromPercent)}
                  x2={x(forecast.to)}
                  y2={y(forecast.toPercent)}
                  stroke="var(--series-forecast)"
                  strokeWidth={2}
                  strokeDasharray="5 5"
                  strokeLinecap="round"
                />
                <circle cx={x(forecast.to)} cy={y(forecast.toPercent)} r={4} fill="var(--series-forecast)" stroke="var(--background)" strokeWidth={2} />
              </g>
            ))}

            {chart.recorded.map((segment) => (
              <polyline
                key={segment[0].at}
                points={segment.map((point) => `${x(point.at)},${y(point.percent)}`).join(" ")}
                fill="none"
                stroke="var(--series-recorded)"
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ))}

            {latest && (
              <text x={x(latest.to) + 9} y={y(latest.toPercent)} dy="0.32em" className="chart-text chart-value">
                {percent(latest.toPercent)}
              </text>
            )}
            {active && (
              <circle cx={x(active.at)} cy={y(active.percent)} r={5} fill="var(--series-recorded)" stroke="var(--background)" strokeWidth={2} />
            )}
          </svg>
        )}

        {active && (
          <div
            className="pointer-events-none absolute top-0 rounded-md border border-current/20 bg-background px-3 py-2 text-sm shadow-sm"
            style={x(active.at) > width / 2 ? { right: width - x(active.at) + 12 } : { left: x(active.at) + 12 }}
          >
            <p className="opacity-70">{hourMinute(active.at)}</p>
            <p className="mt-1 flex items-center gap-2 whitespace-nowrap">
              <Key color="var(--series-recorded)" />
              <strong className="font-semibold">{percent(active.percent)}</strong>
              <span className="opacity-70">tercatat</span>
            </p>
            {activeForecast && (
              <p className="mt-1 flex items-center gap-2 whitespace-nowrap">
                <Key color="var(--series-forecast)" dashed />
                <strong className="font-semibold">{percent(along(activeForecast, active.at))}</strong>
                <span className="opacity-70">ditebak dari {hourMinute(activeForecast.from)}</span>
              </p>
            )}
          </div>
        )}
      </div>

      {forecasts.length > 0 && <ForecastTable forecasts={forecasts} />}
    </section>
  );
}

function ForecastTable({ forecasts }: { forecasts: Forecast[] }) {
  return (
    <details className="mt-3 text-sm">
      <summary className="cursor-pointer opacity-70">Lihat sebagai tabel</summary>
      <table className="mt-2 w-full tabular-nums">
        <thead className="text-left opacity-70">
          <tr>
            <th className="py-2 font-normal">Ditebak pada</th>
            <th className="py-2 font-normal">Untuk</th>
            <th className="py-2 text-right font-normal">Tebakan</th>
            <th className="py-2 text-right font-normal">Kenyataan</th>
          </tr>
        </thead>
        <tbody>
          {forecasts.map((forecast) => (
            <tr key={forecast.from} className="border-t border-current/15">
              <td className="py-2">{hourMinute(forecast.from)}</td>
              <td className="py-2">{hourMinute(forecast.to)}</td>
              <td className="py-2 text-right">{percent(forecast.toPercent)}</td>
              <td className="py-2 text-right">
                {forecast.actualPercent === null ? "belum ada" : percent(forecast.actualPercent)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

function Key({ color, dashed = false }: { color: string; dashed?: boolean }) {
  return (
    <svg width="18" height="4" aria-hidden="true" className="shrink-0">
      <line x1="1" x2="17" y1="2" y2="2" stroke={color} strokeWidth="2" strokeLinecap="round" strokeDasharray={dashed ? "3 4" : undefined} />
    </svg>
  );
}

/** Lebar sebenarnya, supaya tulisan di grafik tidak ikut mengecil di layar HP. */
function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return [ref, width] as const;
}

/** Isi menurut satu garis tebakan pada satu saat. Modelnya memang garis lurus. */
function along(forecast: Forecast, at: number): number {
  const progress = (at - forecast.from) / (forecast.to - forecast.from);
  return forecast.fromPercent + (forecast.toPercent - forecast.fromPercent) * progress;
}

function range(from: number, to: number, step: number): number[] {
  return Array.from({ length: Math.max(0, Math.floor((to - from) / step) + 1) }, (_, i) => from + i * step);
}
