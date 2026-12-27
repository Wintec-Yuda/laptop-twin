import type { ScoreBoard } from "@/modules/model/score-models";
import { number, points } from "./format";
import { useSeen } from "./hooks/use-element";

const BASELINE = "Tidak berubah";
/** Saat yang dinilai berjarak semenit dan saling tumpang tindih, jadi di bawah ini baru bukti awal. */
const ENOUGH_MOMENTS = 240;

export function Scores({ board }: { board: ScoreBoard }) {
  const [frame, seen] = useSeen();
  const worst = Math.max(...board.scores.map((score) => score.averageMiss), 0.1);

  return (
    <div ref={frame} data-seen={seen}>
      <h3 className="text-lg font-medium">Seberapa meleset</h3>
      {board.moments === 0 ? (
        <p className="mt-2 text-sm text-soft">
          Belum bisa dinilai. Butuh satu jam lebih memakai baterai tanpa dicas dan tanpa tidur.
        </p>
      ) : (
        <>
          <p className="mt-2 text-sm text-soft">
            Rata-rata jarak dari kenyataan dalam poin persen, diulang dari {number(board.moments)} saat. Makin pendek makin baik.
          </p>
          <ul className="mt-6 space-y-5">
            {board.scores.map((score) => (
              <li key={score.name}>
                <p className="flex items-baseline justify-between gap-4">
                  <span>{score.name}</span>
                  <span className="font-medium tabular-nums">{points(score.averageMiss)}</span>
                </p>
                <div className="mt-2 h-2 rounded-sm bg-line">
                  <div
                    className={`grow h-full rounded-sm ${score.name === BASELINE ? "bg-soft" : "bg-forecast"}`}
                    style={{ width: `${(score.averageMiss / worst) * 100}%` }}
                  />
                </div>
                <p className="mt-1.5 text-sm text-soft">
                  Terburuk {points(score.worstMiss)}, {lean(score.bias)}
                </p>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-sm">
            {verdict(board)}
            {board.moments < ENOUGH_MOMENTS && " Ini baru bukti awal, karena saat yang dinilai masih berdekatan."}
          </p>
        </>
      )}
    </div>
  );
}

/** Kesimpulannya dihitung dari nilainya, jadi ikut berubah kalau modelnya membaik. */
function verdict({ scores }: ScoreBoard): string {
  const baseline = scores.find((score) => score.name === BASELINE);
  const best = scores.filter((score) => score !== baseline).sort((a, b) => a.averageMiss - b.averageMiss)[0];
  if (!baseline || !best) return "";
  if (best.averageMiss < baseline.averageMiss) {
    return `Model dari ${best.name} mengalahkan pembanding, yaitu menebak isinya tidak berubah sama sekali.`;
  }
  return (
    "Modelnya masih kalah dari pembanding, yaitu menebak isinya tidak berubah sama sekali. " +
    "Laptop punya dua keadaan, menganggur dan dipakai, dan rata-ratanya jatuh di antara keduanya."
  );
}

/** Selisih kecil dianggap seimbang, karena isi baterai sendiri cuma perkiraan. */
function lean(bias: number): string {
  if (Math.abs(bias) < 0.3) return "seimbang";
  return `condong terlalu ${bias > 0 ? "optimis" : "pesimis"}`;
}
