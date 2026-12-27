import { MathUtils } from "three";

/** Mendekati tujuan dengan halus. Saat animasi dimatikan, langsung sampai. */
export function ease(current: number, target: number, speed: number, delta: number, animate: boolean): number {
  if (!animate) return target;
  // Jeda panjang, misalnya sesudah tab disembunyikan, tidak boleh membuat gambarnya melompat.
  return MathUtils.damp(current, target, speed, Math.min(delta, 0.1));
}

/** Tinggi tiap lapisan saat dibongkar, dalam cm dari tempat aslinya. */
export const LIFT = { battery: 5, board: 9.5, top: 19 };

/** Satu kecepatan untuk semua lapisan, supaya label dan aliran listrik ikut naik bersamaan. */
export const LIFT_SPEED = 3.5;
