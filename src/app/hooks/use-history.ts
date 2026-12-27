import { useEffect, useState } from "react";
import type { HistoryRow } from "@/modules/history/history";
import { unpackRow } from "@/modules/history/stored-rows";
import { DEMO } from "../mode";

// Catatan baru datang tiap 60 detik, jadi bertanya tiap 10 detik sudah terasa langsung.
const ASK_EVERY_MS = 10_000;

export type LoadedHistory = {
  rows: HistoryRow[];
  /** Kapan catatannya dibaca. Dipakai untuk tahu angkanya basi atau tidak. */
  readAt: number;
};

/** Catatan yang ditampilkan: dari laptop di versi live, dari rekaman di versi demo. */
export function useHistory() {
  const [history, setHistory] = useState<LoadedHistory | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;

    async function load() {
      // Tab yang tidak dilihat tidak perlu bertanya.
      if (!DEMO && document.hidden) return;
      try {
        const rows = (await (DEMO ? readRecording() : readLive())).map(unpackRow);
        if (!active) return;
        const readAt = DEMO ? (rows.at(-1)?.measuredAt.getTime() ?? 0) : Date.now();
        // Kalau tidak ada yang baru, catatan lama dipertahankan supaya penilaiannya tidak dihitung ulang.
        setHistory((before) => ({ rows: before && isSame(before.rows, rows) ? before.rows : rows, readAt }));
        setFailed(false);
      } catch {
        if (active) setFailed(true);
      }
    }

    load();
    if (DEMO) return () => void (active = false);

    const timer = setInterval(load, ASK_EVERY_MS);
    document.addEventListener("visibilitychange", load);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, []);

  return { history, failed };
}

async function readRecording(): Promise<number[][]> {
  return (await import("@/demo/recording.json")).default;
}

async function readLive(): Promise<number[][]> {
  const response = await fetch("/api/live");
  if (!response.ok) throw new Error(`Status ${response.status}`);
  return response.json();
}

function isSame(before: HistoryRow[], after: HistoryRow[]): boolean {
  return (
    before.length === after.length && before.at(-1)?.measuredAt.getTime() === after.at(-1)?.measuredAt.getTime()
  );
}
