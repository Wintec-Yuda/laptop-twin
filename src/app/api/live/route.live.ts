import { resolve } from "node:path";
import { connection } from "next/server";
import { openHistory } from "@/modules/history/history";
import { packRow } from "@/modules/history/stored-rows";

const SHOWN_HOURS = 24;

// Akhiran ".live.ts" membuat alamat ini tidak ikut di versi demo. Lihat next.config.ts.
export async function GET() {
  // Selalu dibaca saat diminta. Tanpa ini, jawabannya bisa dibekukan sekali saat build.
  await connection();

  const history = openHistory(resolve(process.cwd(), "data/history.db"));
  try {
    const rows = history.since(new Date(Date.now() - SHOWN_HOURS * 60 * 60 * 1000));
    return Response.json(rows.map(packRow), { headers: { "Cache-Control": "no-store" } });
  } finally {
    history.close();
  }
}
