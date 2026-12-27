"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import { BoxGeometry, CanvasTexture, EdgesGeometry, SRGBColorSpace, Vector3, type Group } from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { wholePercent } from "./format";

/** Semua yang perlu diketahui laptop 3D. Ia hanya menggambar, tidak menghitung apa pun soal baterai. */
export type LaptopState = {
  chargePercent: number;
  /** Isi satu jam lagi menurut model atau skenario. Null kalau tidak ada tebakan. */
  nextPercent: number | null;
  /** Plus berarti mengisi, minus berarti dipakai. */
  currentMa: number;
  pluggedIn: boolean;
  screenOn: boolean;
  labels: LaptopLabels;
};

type Label = { title: string; note: string };

/** Tulisan jadi untuk tiap bagian. Null berarti bagian itu sedang tidak perlu label. */
export type LaptopLabels = { flow: Label | null; battery: Label; health: Label };

// Satuan 1 = 1 cm. Ukuran luar MacBook Air M1: 30,4 x 21,2 cm.
const WIDTH = 30.4;
const DEPTH = 21.2;
const BASE = 1.2;
const BATTERY = { width: 26, height: 0.7, depth: 7.4, y: 0.6, z: 5.8 };

const BLUE = "#338ced";
const ORANGE = "#e76624";
const SILVER = "#c4c8ce";

/**
 * Digambar 24 kali per detik, bukan 60 atau 120. Halaman ini jalan di laptop yang sedang diukur,
 * jadi menggambar terlalu sering ikut menguras baterai yang mau ditiru.
 */
const FRAME_MS = 1000 / 24;

export default function LaptopScene({ state }: { state: LaptopState }) {
  const [supported] = useState(hasWebGl);
  const [frame, visible] = useOnScreen();
  // Awalnya mengikuti pengaturan "Kurangi gerakan" di komputer, tapi tetap bisa dijalankan sendiri.
  const [moving, setMoving] = useState(() => !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const flowing = state.currentMa !== 0;
  const labelElements = useRef<{ [key in keyof LaptopLabels]?: HTMLDivElement | null }>({});
  const lineElements = useRef<{ [key in keyof LaptopLabels]?: SVGLineElement | null }>({});

  /** Menarik garis penunjuk dari label ke titiknya di laptop. */
  const pointTo: PointTo = (key, x, y) => {
    const label = labelElements.current[key];
    const line = lineElements.current[key];
    if (!label || !line) return;
    const below = label.offsetTop > y;
    line.setAttribute("x1", String(label.offsetLeft + label.offsetWidth / 2));
    line.setAttribute("y1", String(below ? label.offsetTop : label.offsetTop + label.offsetHeight));
    line.setAttribute("x2", String(x));
    line.setAttribute("y2", String(y));
  };

  if (!supported) {
    return <p className="mt-8 text-sm opacity-70">Browser ini tidak bisa menampilkan 3D. Semua angkanya tetap ada di bawah.</p>;
  }

  return (
    <div className="mt-6">
      <div ref={frame} className="relative h-96 pb-16 sm:h-[28rem]">
        <div role="img" aria-label={describe(state)} className="h-full cursor-grab active:cursor-grabbing [&_canvas]:touch-pan-y!">
          <Canvas flat frameloop="demand" dpr={[1, 1.5]} camera={{ position: [22, 40, 53], fov: 34 }}>
            <ambientLight intensity={1.4} />
            <directionalLight position={[12, 30, 20]} intensity={2.2} />
            <Controls />
            <Ticker running={visible && moving && flowing} />
            <Lid state={state} />
            <Base />
            <Battery chargePercent={state.chargePercent} nextPercent={state.nextPercent} />
            {state.pluggedIn && <Cable />}
            <Flow currentMa={state.currentMa} />
            <LabelTracker charging={state.currentMa > 0} onMove={pointTo} />
          </Canvas>
        </div>
        <svg aria-hidden="true" className="pointer-events-none absolute inset-0 size-full">
          {LABEL_KEYS.map(
            (key) =>
              state.labels[key] && (
                <line
                  key={key}
                  ref={(element) => {
                    lineElements.current[key] = element;
                  }}
                  stroke="currentColor"
                  strokeOpacity={0.6}
                />
              ),
          )}
        </svg>
        {LABEL_KEYS.map((key) => {
          const label = state.labels[key];
          return (
            label && (
              <div
                key={key}
                ref={(element) => {
                  labelElements.current[key] = element;
                }}
                className={`pointer-events-none absolute rounded-md border border-current/20 bg-background px-2.5 py-1.5 text-xs whitespace-nowrap ${LABEL_CORNERS[key]}`}
              >
                <p className="text-sm font-semibold">{label.title}</p>
                <p className="opacity-70">{label.note}</p>
              </div>
            )
          );
        })}
        </div>
      {flowing && (
        <button
          type="button"
          onClick={() => setMoving(!moving)}
          className="mt-3 rounded-md border border-current/25 bg-background px-3 py-1.5 text-sm"
        >
          {moving ? "Hentikan aliran" : "Jalankan aliran"}
        </button>
      )}
    </div>
  );
}

/** Bodi bawah dibuat tembus pandang supaya isinya kelihatan. */
function Base() {
  return (
    <group>
      <mesh position={[0, BASE / 2, 0]}>
        <boxGeometry args={[WIDTH, BASE, DEPTH]} />
        <meshStandardMaterial color={SILVER} transparent opacity={0.22} depthWrite={false} />
      </mesh>
      <Outline size={[WIDTH, BASE, DEPTH]} position={[0, BASE / 2, 0]} color="#8d939c" />
      {/* Papan utama, tujuan listrik dari baterai. */}
      <mesh position={[0, 0.4, -6]}>
        <boxGeometry args={[23, 0.3, 5]} />
        <meshStandardMaterial color="#3d4650" />
      </mesh>
      <mesh position={[0, 0.7, -6]}>
        <boxGeometry args={[3, 0.3, 3]} />
        <meshStandardMaterial color="#15181c" />
      </mesh>
      <Keyboard />
    </group>
  );
}

function Keyboard() {
  const keys = Array.from({ length: 5 * 13 }, (_, i) => [(i % 13) * 2 - 12, Math.floor(i / 13) * 1.8 - 8.2]);
  return keys.map(([x, z]) => (
    <mesh key={`${x},${z}`} position={[x, BASE + 0.05, z]}>
      <boxGeometry args={[1.6, 0.1, 1.4]} />
      <meshStandardMaterial color="#5b636d" transparent opacity={0.3} depthWrite={false} />
    </mesh>
  ));
}

function Battery({ chargePercent, nextPercent }: { chargePercent: number; nextPercent: number | null }) {
  const { width, height, depth, y, z } = BATTERY;
  const filled = Math.max(0.01, (width * chargePercent) / 100);
  const at = (value: number) => -width / 2 + (width * value) / 100;

  return (
    <group position={[0, y, z]}>
      <Outline size={[width, height, depth]} position={[0, 0, 0]} color="#8d939c" />
      <mesh position={[-width / 2 + filled / 2, 0, 0]} scale={[filled, 1, 1]}>
        <boxGeometry args={[1, height * 0.9, depth * 0.96]} />
        <meshStandardMaterial color={BLUE} />
      </mesh>
      {nextPercent !== null && (
        <mesh position={[at(nextPercent), 0.45, 0]}>
          <boxGeometry args={[0.28, 1.5, depth + 0.8]} />
          <meshStandardMaterial color={ORANGE} />
        </mesh>
      )}
    </group>
  );
}

function Lid({ state }: { state: LaptopState }) {
  const texture = useScreenTexture(state);
  return (
    <group position={[0, BASE, -DEPTH / 2]} rotation={[-0.3, 0, 0]}>
      <mesh position={[0, 10.2, 0]}>
        <boxGeometry args={[WIDTH, 20.4, 0.4]} />
        <meshStandardMaterial color={SILVER} />
      </mesh>
      <mesh position={[0, 10.2, 0.21]}>
        <planeGeometry args={[WIDTH - 0.6, 19.8]} />
        <meshBasicMaterial color="#0c0d0f" />
      </mesh>
      <mesh position={[0, 10.2, 0.23]}>
        <planeGeometry args={[28.6, 17.9]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
    </group>
  );
}

function Cable() {
  return (
    <mesh position={[-WIDTH / 2 - 4, BASE / 2, -7]} rotation={[0, 0, Math.PI / 2]}>
      <cylinderGeometry args={[0.22, 0.22, 8, 12]} />
      <meshStandardMaterial color="#eceef1" />
    </mesh>
  );
}

const TO_BOARD = [-9, 0, 9].map((x) => [new Vector3(x, 1, 2.4), new Vector3(x, 1, -4.5)]);
const FROM_CHARGER = [[new Vector3(-22, 0.9, -7), new Vector3(-14, 0.9, -7), new Vector3(-14, 0.9, 5), new Vector3(-11, 1.1, 5)]];
const DOTS_PER_LANE = 5;

/** Titik yang mengalir. Kecepatannya mengikuti arus, arahnya mengikuti sedang mengisi atau dipakai. */
function Flow({ currentMa }: { currentMa: number }) {
  const group = useRef<Group>(null);
  const progress = useRef(0);
  const lanes = currentMa > 0 ? FROM_CHARGER : TO_BOARD;
  const dots = currentMa > 0 ? DOTS_PER_LANE * 2 : DOTS_PER_LANE;

  useFrame((_, delta) => {
    // Jeda panjang, misalnya sesudah tab disembunyikan, tidak boleh membuat titiknya melompat.
    const speed = Math.min(Math.abs(currentMa) / 600, 1.5);
    progress.current = (progress.current + Math.min(delta, 0.1) * speed) % 1;
    group.current?.children.forEach((dot, i) => {
      const lane = lanes[Math.floor(i / dots)];
      if (lane) placeAlong(lane, ((i % dots) / dots + progress.current) % 1, dot.position);
    });
  });

  if (currentMa === 0) return null;
  return (
    <group ref={group}>
      {Array.from({ length: lanes.length * dots }, (_, i) => (
        <mesh key={i}>
          <sphereGeometry args={[0.32, 12, 12]} />
          <meshBasicMaterial color="#ffd166" />
        </mesh>
      ))}
    </group>
  );
}

function placeAlong(path: Vector3[], progress: number, target: Vector3) {
  const lengths = path.slice(1).map((point, i) => point.distanceTo(path[i]));
  let left = progress * lengths.reduce((sum, length) => sum + length, 0);
  for (let i = 0; i < lengths.length; i++) {
    if (left <= lengths[i]) {
      target.lerpVectors(path[i], path[i + 1], left / lengths[i]);
      return;
    }
    left -= lengths[i];
  }
}

function Outline({ size, position, color }: { size: [number, number, number]; position: [number, number, number]; color: string }) {
  const [width, height, depth] = size;
  const edges = useMemo(() => new EdgesGeometry(new BoxGeometry(width, height, depth)), [width, height, depth]);
  return (
    <lineSegments geometry={edges} position={position}>
      <lineBasicMaterial color={color} />
    </lineSegments>
  );
}

const LABEL_KEYS = ["flow", "battery", "health"] as const;

/** Label ditaruh di pinggir supaya tidak menutupi baterainya. */
const LABEL_CORNERS = { flow: "top-0 left-0", battery: "bottom-0 left-0", health: "right-0 bottom-0" };

/** Titik di laptop yang ditunjuk tiap label. */
const LABEL_POINTS = {
  flow: new Vector3(-9, 1, 0),
  battery: new Vector3(-9, 0.9, 8.5),
  health: new Vector3(12.4, 0.9, 8),
};

/** Saat mengisi, listriknya lewat sisi kiri dari charger. */
const CHARGING_POINT = new Vector3(-14, 0.9, -3);

type PointTo = (key: keyof LaptopLabels, x: number, y: number) => void;

/** Menghitung letak tiap titik di layar, juga saat laptop diputar. */
function LabelTracker({ charging, onMove }: { charging: boolean; onMove: PointTo }) {
  useFrame(({ camera, size }) => {
    // Tanpa ini, letaknya dihitung dari posisi kamera di gambar sebelumnya.
    camera.updateMatrixWorld();
    for (const key of LABEL_KEYS) {
      const target = key === "flow" && charging ? CHARGING_POINT : LABEL_POINTS[key];
      const point = target.clone().project(camera);
      onMove(key, ((point.x + 1) / 2) * size.width, ((1 - point.y) / 2) * size.height);
    }
  });

  return null;
}

/** Memutar dengan menyeret. Zoom dan geser dimatikan supaya halaman tetap bisa digulir. */
function Controls() {
  const camera = useThree((three) => three.camera);
  const canvas = useThree((three) => three.gl.domElement);
  const invalidate = useThree((three) => three.invalidate);

  useEffect(() => {
    const controls = new OrbitControls(camera, canvas);
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.minPolarAngle = 0.3;
    controls.maxPolarAngle = 1.45;
    // Cukup sampai samping, supaya layar tidak membelakangi dan menutupi baterainya.
    controls.minAzimuthAngle = -1.2;
    controls.maxAzimuthAngle = 1.2;
    controls.target.set(0, 7.5, 0);
    controls.addEventListener("change", () => invalidate());
    controls.update();
    return () => controls.dispose();
  }, [camera, canvas, invalidate]);

  return null;
}

/** Meminta gambar baru secara berkala, hanya saat laptopnya terlihat dan ada yang bergerak. */
function Ticker({ running }: { running: boolean }) {
  const invalidate = useThree((three) => three.invalidate);

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      if (!document.hidden) invalidate();
    }, FRAME_MS);
    return () => clearInterval(timer);
  }, [running, invalidate]);

  return null;
}

/** Angka di layar laptop 3D, digambar ke kanvas biasa lalu ditempel. */
function useScreenTexture({ chargePercent, nextPercent, screenOn }: LaptopState) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1144;
    canvas.height = 716;
    const pen = canvas.getContext("2d")!;
    pen.fillStyle = screenOn ? "#12324f" : "#14171b";
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.textAlign = "center";
    pen.fillStyle = screenOn ? "#ffffff" : "#6d747d";
    pen.font = "600 210px system-ui, sans-serif";
    pen.fillText(wholePercent(chargePercent), canvas.width / 2, 400);
    if (nextPercent !== null) {
      pen.font = "400 64px system-ui, sans-serif";
      pen.fillStyle = screenOn ? "#ffb48a" : "#6d747d";
      pen.fillText(`satu jam lagi ${wholePercent(nextPercent)}`, canvas.width / 2, 530);
    }
    const result = new CanvasTexture(canvas);
    result.colorSpace = SRGBColorSpace;
    result.anisotropy = 4;
    return result;
  }, [chargePercent, nextPercent, screenOn]);

  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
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

function describe({ chargePercent, nextPercent, currentMa, pluggedIn }: LaptopState): string {
  const flow = currentMa > 0 ? "sedang mengisi" : pluggedIn ? "charger terpasang" : "memakai baterai";
  const next = nextPercent === null ? "" : `, satu jam lagi ${wholePercent(nextPercent)}`;
  return `Laptop 3D: baterai ${wholePercent(chargePercent)}, ${flow}${next}.`;
}
