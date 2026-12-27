import { useSyncExternalStore } from "react";

const KEY = "animasi";
const QUERY = "(prefers-reduced-motion: reduce)";
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  const system = window.matchMedia(QUERY);
  listeners.add(listener);
  system.addEventListener("change", listener);
  return () => {
    listeners.delete(listener);
    system.removeEventListener("change", listener);
  };
}

/** Awalnya mengikuti pengaturan "Kurangi gerakan" di komputer. Pilihan di halaman ini mengalahkannya. */
function read(): boolean {
  const chosen = localStorage.getItem(KEY);
  return chosen === null ? !window.matchMedia(QUERY).matches : chosen === "nyala";
}

export function setMotion(on: boolean) {
  localStorage.setItem(KEY, on ? "nyala" : "mati");
  listeners.forEach((listener) => listener());
}

export function useMotion(): boolean {
  return useSyncExternalStore(subscribe, read, () => false);
}
