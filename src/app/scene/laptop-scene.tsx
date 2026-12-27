"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import { PMREMGenerator, Vector3 } from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { DEMO } from "../mode";
import { CameraRig, type Part } from "./camera-rig";
import { Floor } from "./floor";
import { Flow } from "./flow";
import { ease, LIFT, LIFT_SPEED } from "./motion";
import { Battery, Board, BottomCase, Cable, Lid, TopCase } from "./parts";

/** Semua yang perlu diketahui laptop 3D. Ia hanya menggambar, tidak menghitung apa pun soal baterai. */
export type LaptopState = {
  chargePercent: number;
  /** Isi satu jam lagi menurut model atau skenario. Null kalau tidak ada tebakan. */
  nextPercent: number | null;
  /** Plus berarti mengisi, minus berarti dipakai. */
  currentMa: number;
  pluggedIn: boolean;
  screenOn: boolean;
  status: string;
  /** Berubah setiap ada catatan baru. */
  readingKey: string;
  /** Tulisan jadi untuk label. Null berarti sedang tidak perlu. */
  flowLabel: string | null;
  batteryLabel: string;
};

// Versi live jalan di laptop yang sedang diukur, jadi menggambar terlalu sering ikut menguras baterai
// yang mau ditiru. Di demo, yang diputar cuma rekaman.
const FRAME_MS = 1000 / (DEMO ? 60 : 30);

type LaptopSceneProps = {
  state: LaptopState;
  part: Part | null;
  opened: boolean;
  covered: number;
  animate: boolean;
  onPick: (part: Part) => void;
};

export default function LaptopScene({ state, part, opened, covered, animate, onPick }: LaptopSceneProps) {
  const [supported] = useState(hasWebGl);
  const [frame, visible] = useOnScreen();
  const labels = useRef<{ [key in LabelKey]?: HTMLDivElement | null }>({});
  const inspecting = part === "battery" || part === "board";
  // Mendekat ke layar berarti melihat laptopnya utuh, walau tadinya sedang dibongkar.
  const raised = inspecting || (opened && part !== "screen");
  const texts = { flow: part ? null : state.flowLabel, battery: part ? null : state.batteryLabel };

  /** Menaruh label di samping titik yang ditunjuknya, tanpa keluar dari bingkai. */
  const place: PlaceLabel = (key, x, y) => {
    const label = labels.current[key];
    const box = frame.current;
    if (!label || !box) return;
    const half = box.clientWidth / 2 - covered / 2;
    const middle = box.clientWidth / 2;
    const left = Math.min(Math.max(x, middle - half), middle + half - label.offsetWidth);
    label.style.transform = `translate(${left}px, ${y}px)`;
  };

  if (!supported) {
    return <p className="p-6 text-sm text-soft">Browser ini tidak bisa menampilkan 3D. Semua angkanya tetap ada di halaman ini.</p>;
  }

  return (
    <div ref={frame} className="absolute inset-0 overflow-hidden">
      <div role="img" aria-label={describe(state)} className="h-full cursor-grab active:cursor-grabbing [&_canvas]:touch-pan-y!">
        <Canvas frameloop="demand" dpr={[1, 1.75]} camera={{ fov: 30, near: 1, far: 600 }} scene={{ environmentIntensity: 0.55 }}>
          <Reflections />
          <directionalLight position={[14, 34, 22]} intensity={1.6} />
          <directionalLight position={[-20, 12, -18]} intensity={1.1} color="#5aa2ff" />
          <Ticker running={visible && animate} />
          <CameraRig part={part} opened={raised} covered={covered} animate={animate} />
          <Floor pulseKey={state.readingKey} animate={animate} />
          <BottomCase />
          <Battery
            chargePercent={state.chargePercent}
            nextPercent={state.nextPercent}
            currentMa={state.currentMa}
            opened={raised}
            animate={animate}
            onPick={onPick}
          />
          <Board loadMa={Math.max(-state.currentMa, 0)} opened={raised} animate={animate} onPick={onPick} />
          <TopCase opened={raised} faded={inspecting} animate={animate} />
          <Lid
            chargePercent={state.chargePercent}
            nextPercent={state.nextPercent}
            screenOn={state.screenOn}
            status={state.status}
            opened={raised}
            faded={inspecting}
            animate={animate}
            onPick={onPick}
          />
          {state.pluggedIn && <Cable />}
          <Flow currentMa={state.currentMa} opened={raised} animate={animate} />
          <LabelTracker charging={state.currentMa > 0} opened={raised} animate={animate} onMove={place} />
        </Canvas>
      </div>
      {LABEL_KEYS.map((key) => (
        <div
          key={key}
          ref={(element) => {
            labels.current[key] = element;
          }}
          hidden={!texts[key]}
          className="pointer-events-none absolute top-0 left-0"
        >
          <p className={`callout callout-${key}`}>{texts[key]}</p>
        </div>
      ))}
    </div>
  );
}

const LABEL_KEYS = ["flow", "battery"] as const;
type LabelKey = (typeof LABEL_KEYS)[number];
type PlaceLabel = (key: LabelKey, x: number, y: number) => void;

/** Menghitung letak titik yang ditunjuk label di layar, juga saat laptop diputar atau dibongkar. */
function LabelTracker({ charging, opened, animate, onMove }: { charging: boolean; opened: boolean; animate: boolean; onMove: PlaceLabel }) {
  const lift = useRef(0);

  useFrame(({ camera, size }, delta) => {
    lift.current = ease(lift.current, opened ? 1 : 0, LIFT_SPEED, delta, animate);
    const points = {
      flow: charging ? new Vector3(-22, 0.4, -5) : new Vector3(9, 1.6 + lift.current * (LIFT.battery + 2), -1),
      battery: new Vector3(-7, 1 + lift.current * LIFT.battery, 9.4),
    };
    for (const key of LABEL_KEYS) {
      const point = points[key].project(camera);
      onMove(key, ((point.x + 1) / 2) * size.width, ((1 - point.y) / 2) * size.height);
    }
  });

  return null;
}

/** Pantulan ruangan, supaya bodinya terlihat seperti logam. */
function Reflections() {
  const gl = useThree((three) => three.gl);
  const texture = useMemo(() => new PMREMGenerator(gl).fromScene(new RoomEnvironment(), 0.04).texture, [gl]);
  return <primitive object={texture} attach="environment" />;
}

/** Meminta gambar baru secara berkala, hanya saat laptopnya terlihat dan animasinya menyala. */
function Ticker({ running }: { running: boolean }) {
  const invalidate = useThree((three) => three.invalidate);

  useEffect(() => {
    if (!running) return;
    let request = 0;
    let last = 0;
    const tick = (now: number) => {
      request = requestAnimationFrame(tick);
      if (now - last < FRAME_MS - 2) return;
      last = now;
      invalidate();
    };
    request = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(request);
  }, [running, invalidate]);

  return null;
}

function useOnScreen() {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return [ref, visible] as const;
}

function hasWebGl(): boolean {
  return document.createElement("canvas").getContext("webgl2") !== null;
}

function describe({ chargePercent, nextPercent, status }: LaptopState): string {
  const next = nextPercent === null ? "" : `, satu jam lagi ${Math.round(nextPercent)}%`;
  return `Laptop 3D: baterai ${Math.round(chargePercent)}%, ${status.toLowerCase()}${next}.`;
}
