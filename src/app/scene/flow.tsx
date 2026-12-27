import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { AdditiveBlending, CatmullRomCurve3, Vector3, type BufferAttribute, type Points, type ShaderMaterial } from "three";
import { ease, LIFT, LIFT_SPEED } from "./motion";

const MOST_DOTS = 140;

/** Titik di jalur, dengan `battery` dan `board` sebagai tinggi lapisannya saat ini. */
const lanes = {
  using: [-9, -3, 3, 9].map((x) => (battery: number, board: number) => [
    new Vector3(x, 1.1 + battery, 3),
    new Vector3(x, 2 + (battery + board) / 2, -1),
    new Vector3(x * 0.7, 0.9 + board, -4.6),
    new Vector3(x * 0.2, 1 + board, -6),
  ]),
  charging: [
    (battery: number, board: number) => [
      new Vector3(-29, 0.4, -8),
      new Vector3(-22, 0.4, -5),
      new Vector3(-16, 0.7, -7),
      new Vector3(-11, 0.9 + board, -6),
      new Vector3(-11, 1.4 + (battery + board) / 2, 0),
      new Vector3(-8, 1.2 + battery, 5),
      new Vector3(6, 1.2 + battery, 6),
    ],
  ],
};

type FlowProps = { currentMa: number; opened: boolean; animate: boolean };

/** Listrik yang mengalir. Banyak dan cepatnya mengikuti arus, arahnya mengikuti mengisi atau dipakai. */
export function Flow({ currentMa, opened, animate }: FlowProps) {
  const points = useRef<Points>(null);
  const material = useRef<ShaderMaterial>(null);
  const lift = useRef(0);
  const travel = useRef(0);
  const uniforms = useMemo(() => ({ scale: { value: 1 } }), []);
  const start = useMemo(() => ({ places: new Float32Array(MOST_DOTS * 3), sizes: dotSizes() }), []);

  useFrame(({ size }, delta) => {
    const cloud = points.current;
    if (!cloud || !material.current) return;
    lift.current = ease(lift.current, opened ? 1 : 0, LIFT_SPEED, delta, animate);

    const strength = Math.min(Math.abs(currentMa) / 600, 2);
    if (animate) travel.current = (travel.current + Math.min(delta, 0.1) * (0.08 + strength * 0.28)) % 1;

    const active = currentMa > 0 ? lanes.charging : lanes.using;
    const curves = active.map((lane) => new CatmullRomCurve3(lane(lift.current * LIFT.battery, lift.current * LIFT.board)));
    const count = currentMa === 0 ? 0 : Math.round(Math.min(24 + strength * 58, MOST_DOTS));
    const places = cloud.geometry.attributes.position as BufferAttribute;
    const spot = new Vector3();
    for (let i = 0; i < count; i++) {
      const lane = i % curves.length;
      const step = Math.floor(i / curves.length) / Math.ceil(count / curves.length);
      // Tiap jalur digeser sedikit, supaya titiknya tidak berbaris seperti tentara.
      curves[lane].getPoint((step + travel.current + lane * 0.13) % 1, spot);
      places.setXYZ(i, spot.x, spot.y, spot.z);
    }
    places.needsUpdate = true;
    cloud.geometry.setDrawRange(0, count);
    material.current.uniforms.scale.value = size.height;
  });

  return (
    <points ref={points} frustumCulled={false} renderOrder={5}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[start.places, 3]} />
        <bufferAttribute attach="attributes-dot" args={[start.sizes, 1]} />
      </bufferGeometry>
      <shaderMaterial
        ref={material}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
        vertexShader={/* glsl */ `
          attribute float dot;
          uniform float scale;
          void main() {
            vec4 seen = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * seen;
            gl_PointSize = dot * scale * projectionMatrix[1][1] / -seen.z;
          }
        `}
        fragmentShader={/* glsl */ `
          void main() {
            float away = length(gl_PointCoord - 0.5) * 2.0;
            float core = smoothstep(0.32, 0.1, away);
            float halo = pow(max(1.0 - away, 0.0), 2.4) * 0.55;
            gl_FragColor = vec4(mix(vec3(1.0, 0.7, 0.22), vec3(1.0, 0.94, 0.75), core), core + halo);
          }
        `}
      />
    </points>
  );
}

function dotSizes(): Float32Array {
  return Float32Array.from({ length: MOST_DOTS }, (_, i) => 0.75 + ((i * 7) % 5) * 0.12);
}
