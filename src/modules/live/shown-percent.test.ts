import { expect, test } from "vitest";
import { toShownPercent } from "./shown-percent.ts";

const now = { rawPercent: 88, shownPercent: 93 };

test("isi sekarang sama persis dengan menu bar", () => {
  expect(toShownPercent(88, now)).toBe(93);
});

test("baterai habis tetap 0", () => {
  expect(toShownPercent(0, now)).toBe(0);
});

test("tidak pernah lebih dari 100", () => {
  expect(toShownPercent(99, now)).toBe(100);
});

test("angka mentah 0 tidak membuat hasilnya rusak", () => {
  expect(toShownPercent(50, { rawPercent: 0, shownPercent: 1 })).toBe(50);
});
