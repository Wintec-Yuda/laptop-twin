import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  EdgesGeometry,
  Float32BufferAttribute,
  Object3D,
  SRGBColorSpace,
  TubeGeometry,
  Vector3,
  type Group,
  type InstancedMesh,
  type LineBasicMaterial,
  type MeshStandardMaterial,
  type ShaderMaterial,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { createBatteryMaterial } from "./battery-material";
import type { Part } from "./camera-rig";
import { ease, LIFT, LIFT_SPEED } from "./motion";

// Satuan 1 = 1 cm. Ukuran luar MacBook Air M1: 30,4 x 21,2 cm.
export const WIDTH = 30.4;
export const DEPTH = 21.2;
const METAL = "#a3a9b3";

type LayerProps = { opened: boolean; animate: boolean };
type Pickable = { onPick: (part: Part) => void };

/** Klik yang sebenarnya akhir dari seretan tidak dihitung sebagai memilih. */
function pick(part: Part, onPick: (part: Part) => void) {
  return (event: ThreeEvent<MouseEvent>) => {
    if (event.delta > 5) return;
    event.stopPropagation();
    onPick(part);
  };
}

export function BottomCase() {
  const shape = useMemo(() => new RoundedBoxGeometry(WIDTH, 0.4, DEPTH, 4, 0.2), []);
  return (
    <mesh geometry={shape} position={[0, 0.2, 0]}>
      <meshStandardMaterial color="#5d636d" metalness={0.9} roughness={0.42} />
    </mesh>
  );
}

type BatteryProps = LayerProps &
  Pickable & { chargePercent: number; nextPercent: number | null; currentMa: number };

const CELL = { width: 26, height: 0.55, depth: 7.4, y: 0.72, z: 5.8 };

export function Battery({ chargePercent, nextPercent, currentMa, opened, animate, onPick }: BatteryProps) {
  const group = useRef<Group>(null);
  const material = useRef<ShaderMaterial>(null);
  const body = useMemo(() => createBatteryMaterial(), []);

  useFrame((_, delta) => {
    if (group.current) {
      const lift = opened ? LIFT.battery : 0;
      group.current.position.y = ease(group.current.position.y, CELL.y + lift, LIFT_SPEED, delta, animate);
    }
    const uniforms = material.current?.uniforms;
    if (!uniforms) return;
    uniforms.fill.value = ease(uniforms.fill.value, chargePercent / 100, 3, delta, animate);
    const next = nextPercent === null ? -1 : nextPercent / 100;
    uniforms.next.value = next < 0 || uniforms.next.value < 0 ? next : ease(uniforms.next.value, next, 3, delta, animate);
    if (animate) uniforms.travel.value = (uniforms.travel.value - Math.min(delta, 0.1) * (currentMa / 900)) % 1;
  });

  return (
    <group ref={group} position={[0, CELL.y, CELL.z]} onClick={pick("battery", onPick)}>
      <mesh>
        <boxGeometry args={[CELL.width, CELL.height, CELL.depth]} />
        <primitive ref={material} object={body} attach="material" />
      </mesh>
      <Edges size={[CELL.width, CELL.height, CELL.depth]} color="#6f9fd6" />
    </group>
  );
}

const CHIPS: [x: number, z: number, width: number, depth: number][] = [
  [-7.6, -0.6, 2, 1.5],
  [-4.6, 0.5, 1.5, 1.5],
  [5, -0.7, 2.4, 1.3],
  [8.4, 0.3, 1.6, 2],
  [3.4, 1.2, 0.9, 0.9],
  [-9.8, 1.1, 1, 1],
];

/** Papan utama. Terang cipnya mengikuti daya total, karena sensor tidak tahu pembagian per bagian. */
export function Board({ loadMa, opened, animate, onPick }: LayerProps & Pickable & { loadMa: number }) {
  const group = useRef<Group>(null);
  const chip = useRef<MeshStandardMaterial>(null);
  const traces = useMemo(() => createTraces(), []);

  useFrame(({ clock }, delta) => {
    if (group.current) {
      const lift = opened ? LIFT.board : 0;
      group.current.position.y = ease(group.current.position.y, 0.6 + lift, LIFT_SPEED, delta, animate);
    }
    if (chip.current) {
      const pulse = animate ? 0.85 + 0.15 * Math.sin(clock.elapsedTime * 3) : 1;
      const glow = Math.min(loadMa / 500, 1.4) * pulse;
      chip.current.emissiveIntensity = ease(chip.current.emissiveIntensity, glow, 4, delta, animate);
    }
  });

  return (
    <group ref={group} position={[0, 0.6, -6]} onClick={pick("board", onPick)}>
      <mesh>
        <boxGeometry args={[23, 0.16, 5]} />
        <meshStandardMaterial color="#0f2a2c" metalness={0.2} roughness={0.6} />
      </mesh>
      <Edges size={[23, 0.16, 5]} color="#3b7d78" />
      <lineSegments geometry={traces}>
        <lineBasicMaterial color="#4fb3a5" transparent opacity={0.55} />
      </lineSegments>
      <mesh position={[0, 0.24, 0]}>
        <boxGeometry args={[3, 0.32, 3]} />
        <meshStandardMaterial ref={chip} color="#30343b" metalness={0.6} roughness={0.3} emissive="#ffb347" emissiveIntensity={0} />
      </mesh>
      {CHIPS.map(([x, z, width, depth]) => (
        <mesh key={`${x},${z}`} position={[x, 0.18, z]}>
          <boxGeometry args={[width, 0.2, depth]} />
          <meshStandardMaterial color="#16191e" metalness={0.3} roughness={0.45} />
        </mesh>
      ))}
    </group>
  );
}

/** Jalur di papan: garis lurus dari tiap cip ke cip utama, dengan satu belokan. */
function createTraces(): BufferGeometry {
  const points = CHIPS.flatMap(([x, z]) =>
    [-0.3, -0.1, 0.1, 0.3].flatMap((shift) => {
      const side = Math.sign(x) * 1.5;
      const end = z * 0.6 + shift;
      const turn = side + (x - side) * 0.55;
      return [x, 0.1, z + shift, turn, 0.1, z + shift, turn, 0.1, z + shift, turn - side * 0.3, 0.1, end, turn - side * 0.3, 0.1, end, side, 0.1, end];
    }),
  );
  return new BufferGeometry().setAttribute("position", new Float32BufferAttribute(points, 3));
}

const KEY_COLUMNS = 14;
const KEY_ROWS = 5;

type TopCaseProps = LayerProps & {
  /** Dibuat hampir hilang saat bagian di bawahnya sedang diperiksa. */
  faded: boolean;
};

/** Bodi atas dengan keyboard. Tembus pandang saat utuh, padat saat dibongkar. */
export function TopCase({ opened, faded, animate }: TopCaseProps) {
  const group = useRef<Group>(null);
  const metal = useRef<MeshStandardMaterial>(null);
  const keyMaterial = useRef<MeshStandardMaterial>(null);
  const edge = useRef<LineBasicMaterial>(null);
  const keys = useRef<InstancedMesh>(null);
  const shape = useMemo(() => new RoundedBoxGeometry(WIDTH, 0.35, DEPTH, 4, 0.17), []);
  const keyShape = useMemo(() => new RoundedBoxGeometry(1.62, 0.14, 1.6, 2, 0.07), []);

  useLayoutEffect(() => {
    const spot = new Object3D();
    for (let i = 0; i < KEY_COLUMNS * KEY_ROWS; i++) {
      spot.position.set(((i % KEY_COLUMNS) - (KEY_COLUMNS - 1) / 2) * 1.9, 0.22, Math.floor(i / KEY_COLUMNS) * 1.85 - 8.4);
      spot.updateMatrix();
      keys.current?.setMatrixAt(i, spot.matrix);
    }
    if (keys.current) keys.current.instanceMatrix.needsUpdate = true;
  }, [keyShape]);

  useFrame((_, delta) => {
    if (group.current) {
      const lift = opened ? LIFT.top : 0;
      group.current.position.y = ease(group.current.position.y, 1.15 + lift, LIFT_SPEED, delta, animate);
    }
    const solid = faded ? 0.05 : opened ? 0.92 : 0.16;
    for (const [material, opacity] of [
      [metal.current, solid],
      [keyMaterial.current, faded ? 0.04 : opened ? 1 : 0.2],
      [edge.current, faded ? 0.15 : 0.7],
    ] as const) {
      if (!material) continue;
      material.opacity = ease(material.opacity, opacity, 4, delta, animate);
      material.depthWrite = material.opacity > 0.8;
    }
  });

  return (
    <group ref={group} position={[0, 1.15, 0]}>
      <mesh geometry={shape} renderOrder={2}>
        <meshStandardMaterial ref={metal} color={METAL} metalness={0.85} roughness={0.38} transparent opacity={0.16} depthWrite={false} />
      </mesh>
      <instancedMesh ref={keys} args={[keyShape, undefined, KEY_COLUMNS * KEY_ROWS]} renderOrder={3} frustumCulled={false}>
        <meshStandardMaterial ref={keyMaterial} color="#1b1e24" roughness={0.6} transparent opacity={0.2} depthWrite={false} />
      </instancedMesh>
      <Edges size={[WIDTH, 0.35, DEPTH]} color="#9fb2c8" materialRef={edge} />
      <Edges size={[11.5, 0.02, 7.2]} position={[0, 0.19, 6]} color="#7f8b9a" />
    </group>
  );
}

const OPEN_ANGLE = -0.3;
const CLOSED_ANGLE = 1.5;

type LidProps = LayerProps & Pickable & ScreenProps & { faded: boolean };

export function Lid({ opened, faded, animate, onPick, ...screen }: LidProps) {
  const group = useRef<Group>(null);
  const shell = useRef<MeshStandardMaterial>(null);
  const texture = useScreenTexture(screen);
  const shape = useMemo(() => new RoundedBoxGeometry(WIDTH, 20.4, 0.42, 4, 0.2), []);

  useFrame((_, delta) => {
    if (!group.current) return;
    const lift = opened ? LIFT.top : 0;
    group.current.position.y = ease(group.current.position.y, 1.3 + lift, LIFT_SPEED, delta, animate);
    // Layarnya membuka sekali saat halaman dibuka.
    group.current.rotation.x = ease(group.current.rotation.x, OPEN_ANGLE, 2.2, delta, animate);
  });

  return (
    <group ref={group} position={[0, 1.3, -DEPTH / 2]} rotation={[CLOSED_ANGLE, 0, 0]} visible={!faded} onClick={pick("screen", onPick)}>
      <mesh geometry={shape} position={[0, 10.2, 0]}>
        <meshStandardMaterial ref={shell} color={METAL} metalness={0.9} roughness={0.35} />
      </mesh>
      <mesh position={[0, 10.2, 0.22]}>
        <planeGeometry args={[WIDTH - 0.5, 19.9]} />
        <meshBasicMaterial color="#050607" />
      </mesh>
      <mesh position={[0, 10.2, 0.24]}>
        <planeGeometry args={[28.6, 17.9]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
    </group>
  );
}

export function Cable() {
  const shape = useMemo(
    () =>
      new TubeGeometry(
        new CatmullRomCurve3([
          new Vector3(-WIDTH / 2, 0.6, -7),
          new Vector3(-WIDTH / 2 - 3, 0.6, -7),
          new Vector3(-WIDTH / 2 - 7, 0.25, -5),
          new Vector3(-WIDTH / 2 - 14, 0.25, -8),
        ]),
        40,
        0.2,
        10,
      ),
    [],
  );
  return (
    <mesh geometry={shape}>
      <meshStandardMaterial color="#e6e9ee" roughness={0.5} />
    </mesh>
  );
}

type EdgesProps = {
  size: [number, number, number];
  color: string;
  position?: [number, number, number];
  materialRef?: React.Ref<LineBasicMaterial>;
};

function Edges({ size: [width, height, depth], color, position, materialRef }: EdgesProps) {
  const shape = useMemo(() => new EdgesGeometry(new BoxGeometry(width, height, depth)), [width, height, depth]);
  return (
    <lineSegments geometry={shape} position={position} renderOrder={4}>
      <lineBasicMaterial ref={materialRef} color={color} transparent opacity={0.7} />
    </lineSegments>
  );
}

type ScreenProps = { chargePercent: number; nextPercent: number | null; screenOn: boolean; status: string };

/** Isi layar laptop 3D, digambar ke kanvas biasa lalu ditempel. */
function useScreenTexture({ chargePercent, nextPercent, screenOn, status }: ScreenProps) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1144;
    canvas.height = 716;
    const pen = canvas.getContext("2d")!;
    const font = getComputedStyle(document.body).fontFamily;
    const left = 90;
    const width = canvas.width - left * 2;

    const back = pen.createLinearGradient(0, 0, canvas.width, canvas.height);
    back.addColorStop(0, screenOn ? "#0d2742" : "#0b0d10");
    back.addColorStop(1, screenOn ? "#081220" : "#0b0d10");
    pen.fillStyle = back;
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.globalAlpha = screenOn ? 1 : 0.35;

    pen.fillStyle = "#a9c4e2";
    pen.font = `400 46px ${font}`;
    pen.fillText(status, left, 150);
    pen.fillStyle = "#ffffff";
    pen.font = `600 250px ${font}`;
    pen.fillText(`${Math.round(chargePercent)}%`, left - 14, 395);

    pen.fillStyle = "#1c3350";
    pen.fillRect(left, 470, width, 34);
    pen.fillStyle = "#338ced";
    pen.fillRect(left, 470, (width * chargePercent) / 100, 34);
    if (nextPercent !== null) {
      pen.fillStyle = "#e76624";
      pen.fillRect(left + (width * nextPercent) / 100, 470, (width * Math.max(chargePercent - nextPercent, 0)) / 100, 34);
      pen.fillStyle = "#ffb48a";
      pen.font = `400 50px ${font}`;
      pen.fillText(`Satu jam lagi ${Math.round(nextPercent)}%`, left, 595);
    }

    const result = new CanvasTexture(canvas);
    result.colorSpace = SRGBColorSpace;
    result.anisotropy = 8;
    return result;
  }, [chargePercent, nextPercent, screenOn, status]);

  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}
