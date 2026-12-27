import { LiveBattery } from "./live-battery";

export default function Home() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Laptop Twin</h1>
      <p className="mt-3 opacity-70">Kembaran digital baterai laptop ini.</p>
      <LiveBattery />
    </main>
  );
}
