"use client";

import { isGap } from "@/modules/history/find-gaps";
import type { HistoryRow } from "@/modules/history/history";
import { clock, hourMinute } from "./format";
import { useWidth } from "./hooks/use-element";

const HEIGHT = 96;
const LINE = { top: 12, bottom: 46 };
const BASE = 92;
const TALLEST = 36;

type TimelineProps = {
  rows: HistoryRow[];
  start: number;
  end: number;
  at: number;
  playing: boolean;
  atEnd: boolean;
  onSeek: (at: number) => void;
  onToggle: () => void;
  /** Ada hanya kalau sedang melihat masa lalu di versi live. */
  onNow: (() => void) | null;
};

/** Seluruh catatan dalam satu garis. Digeser, laptopnya ikut kembali ke saat itu. */
export function Timeline({ rows, start, end, at, playing, atEnd, onSeek, onToggle, onNow }: TimelineProps) {
  const [frame, width] = useWidth();
  const x = (time: number) => ((time - start) / Math.max(end - start, 1)) * width;
  const levels = rows.map((row) => row.chargeMah / row.fullMah);
  const [low, high] = [Math.min(...levels), Math.max(...levels)];
  const y = (level: number) => LINE.bottom - ((level - low) / Math.max(high - low, 0.001)) * (LINE.bottom - LINE.top);
  const strongest = Math.max(...rows.map((row) => Math.abs(row.currentMa)), 1);
  const barWidth = Math.max(1, Math.min(6, width / rows.length - 1.5));
  const unplugged = rows.filter((row, i) => i > 0 && rows[i - 1].pluggedIn !== row.pluggedIn);

  const segments: HistoryRow[][] = [];
  rows.forEach((row, i) => {
    if (i === 0 || isGap(rows[i - 1], row)) segments.push([]);
    segments.at(-1)!.push(row);
  });

  return (
    <section aria-label="Garis waktu" className="px-5 pt-4 pb-6 sm:px-8">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <button type="button" onClick={onToggle} className="button min-w-28">
          {playing ? "Jeda" : atEnd ? "Putar ulang" : "Lanjutkan"}
        </button>
        <p className="text-lg font-medium tabular-nums">{clock(at)}</p>
        {onNow && (
          <button type="button" onClick={onNow} className="text-sm text-soft underline underline-offset-4">
            Kembali ke sekarang
          </button>
        )}
        <ul className="ml-auto flex gap-5 text-sm text-soft">
          <li className="flex items-center gap-2">
            <span aria-hidden="true" className="h-0.5 w-4 bg-recorded" /> Isi
          </li>
          <li className="flex items-center gap-2">
            <span aria-hidden="true" className="h-3 w-1 bg-flow" /> Arus
          </li>
        </ul>
      </div>

      <div ref={frame} className="relative mt-3" style={{ height: HEIGHT }}>
        {width > 0 && (
          <>
            <svg width={width} height={HEIGHT} aria-hidden="true" className="absolute inset-0">
              {rows.map((row) => {
                const time = row.measuredAt.getTime();
                const tall = (Math.abs(row.currentMa) / strongest) * TALLEST;
                return (
                  <rect
                    key={time}
                    x={x(time) - barWidth / 2}
                    y={BASE - tall}
                    width={barWidth}
                    height={Math.max(tall, 1)}
                    fill="var(--flow)"
                    opacity={time <= at ? 0.85 : 0.22}
                  />
                );
              })}
              {segments.map((segment) => (
                <polyline
                  key={segment[0].measuredAt.getTime()}
                  points={segment.map((row) => `${x(row.measuredAt.getTime())},${y(row.chargeMah / row.fullMah)}`).join(" ")}
                  fill="none"
                  stroke="var(--recorded)"
                  strokeWidth={2}
                  strokeLinejoin="round"
                />
              ))}
              {unplugged.map((row) => (
                <line
                  key={row.measuredAt.getTime()}
                  x1={x(row.measuredAt.getTime())}
                  x2={x(row.measuredAt.getTime())}
                  y1={0}
                  y2={BASE}
                  stroke="var(--soft)"
                  strokeDasharray="2 4"
                />
              ))}
            </svg>
            <div className="glide pointer-events-none absolute inset-y-0 left-0 w-px bg-foreground" style={{ transform: `translateX(${x(at)}px)` }}>
              <span className="absolute -top-1 -left-1.5 size-3 rounded-full bg-foreground" />
            </div>
            <input
              type="range"
              aria-label="Waktu yang ditampilkan"
              aria-valuetext={clock(at)}
              min={start}
              max={end}
              step={60_000}
              value={at}
              onChange={(event) => onSeek(Number(event.target.value))}
              className="absolute inset-0 size-full cursor-ew-resize touch-pan-y opacity-0 [&:focus-visible+div]:opacity-100"
            />
            <div className="pointer-events-none absolute -inset-1 rounded-md border-2 border-recorded opacity-0" />
          </>
        )}
      </div>
      <div className="relative mt-2 h-5 text-xs text-soft tabular-nums">
        <span className="absolute left-0">{hourMinute(start)}</span>
        {unplugged.map((row) => {
          const place = x(row.measuredAt.getTime());
          // Terlalu dekat tepi akan menabrak jam di ujung.
          if (place < 48 || place > width - 150) return null;
          return (
            <span key={row.measuredAt.getTime()} className="absolute" style={{ left: place }}>
              {row.pluggedIn ? "Charger dipasang" : "Charger dicabut"}
            </span>
          );
        })}
        <span className="absolute right-0">{hourMinute(end)}</span>
      </div>
    </section>
  );
}
