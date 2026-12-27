import { resolve } from "node:path";
import { connection } from "next/server";
import { openHistory } from "@/modules/history/history";
import { buildLiveSnapshot } from "@/modules/live/live-snapshot";

const SHOWN_HOURS = 24;

export async function GET() {
  // Selalu dibaca saat diminta. Tanpa ini, jawabannya bisa dibekukan sekali saat build.
  await connection();

  const now = new Date();
  const history = openHistory(resolve(process.cwd(), "data/history.db"));
  try {
    const rows = history.since(new Date(now.getTime() - SHOWN_HOURS * 60 * 60 * 1000));
    return Response.json(buildLiveSnapshot(rows, now), { headers: { "Cache-Control": "no-store" } });
  } finally {
    history.close();
  }
}
