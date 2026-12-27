import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { MathUtils, Vector3, type PerspectiveCamera } from "three";
import { ease } from "./motion";

export type Part = "battery" | "board" | "screen";

type View = { target: [number, number, number]; radius: number; azimuth: number; polar: number };

const WHOLE: View = { target: [0, 7, -1], radius: 19, azimuth: 0.42, polar: 1.02 };
const OPENED: View = { target: [0, 19, -4], radius: 27, azimuth: 0.6, polar: 1.33 };
const CLOSE_UP: Record<Part, View> = {
  battery: { target: [0, 6, 5.8], radius: 13.5, azimuth: 0.25, polar: 0.75 },
  board: { target: [0, 10, -6], radius: 10.5, azimuth: -0.3, polar: 0.8 },
  screen: { target: [0, 10.5, -13], radius: 12.5, azimuth: 0.12, polar: 1.4 },
};

const DRAG = 0.006;
const SWAY_AFTER_MS = 2500;

type CameraRigProps = {
  part: Part | null;
  opened: boolean;
  /** Lebar yang tertutup panel di kiri dan kanan, supaya laptopnya tetap muat di antaranya. */
  covered: number;
  animate: boolean;
};

/** Kamera yang mengikuti bagian yang dipilih, bisa diputar dengan menyeret. */
export function CameraRig({ part, opened, covered, animate }: CameraRigProps) {
  const canvas = useThree((three) => three.gl.domElement);
  const invalidate = useThree((three) => three.invalidate);
  const drag = useRef({ azimuth: 0, polar: 0, at: 0 });
  const shown = useRef({ azimuth: 0.9, polar: 1.25, distance: 130, target: new Vector3(0, 7, 0), started: false });
  const view = part ? CLOSE_UP[part] : opened ? OPENED : WHOLE;
  const goal = useMemo(() => new Vector3(...view.target), [view]);

  // Pilihan baru memulai dari sudut pandangnya sendiri, bukan dari sisa putaran sebelumnya.
  useEffect(() => {
    drag.current = { azimuth: 0, polar: 0, at: 0 };
    invalidate();
  }, [view, invalidate]);

  useEffect(() => {
    let last: { x: number; y: number } | null = null;
    const down = (event: PointerEvent) => {
      last = { x: event.clientX, y: event.clientY };
    };
    const move = (event: PointerEvent) => {
      if (!last) return;
      const turn = drag.current;
      turn.azimuth = MathUtils.clamp(turn.azimuth - (event.clientX - last.x) * DRAG, -1.5, 1.2);
      turn.polar = MathUtils.clamp(turn.polar - (event.clientY - last.y) * DRAG, -0.7, 0.35);
      turn.at = performance.now();
      last = { x: event.clientX, y: event.clientY };
      invalidate();
    };
    const up = () => {
      last = null;
    };
    canvas.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      canvas.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, [canvas, invalidate]);

  useFrame(({ camera, size, clock }, delta) => {
    const now = shown.current;
    const turn = drag.current;
    const free = Math.max(size.width - covered, size.width * 0.4);
    const vertical = MathUtils.degToRad((camera as PerspectiveCamera).fov) / 2;
    const horizontal = Math.atan((Math.tan(vertical) * free) / size.height);
    const distance = view.radius / Math.sin(Math.min(vertical, horizontal));
    const resting = performance.now() - turn.at > SWAY_AFTER_MS;
    const sway = animate && resting ? Math.sin(clock.elapsedTime * 0.35) * 0.1 : 0;
    // Saat diseret harus langsung mengikuti jari, saat berpindah pandangan boleh melayang.
    const speed = resting ? 2.6 : 14;

    now.azimuth = ease(now.azimuth, view.azimuth + turn.azimuth + sway, speed, delta, animate);
    now.polar = ease(now.polar, MathUtils.clamp(view.polar + turn.polar, 0.25, 1.5), speed, delta, animate);
    now.distance = ease(now.distance, distance, 2.6, delta, animate);
    now.target.x = ease(now.target.x, goal.x, 2.6, delta, animate);
    now.target.y = ease(now.target.y, goal.y, 2.6, delta, animate);
    now.target.z = ease(now.target.z, goal.z, 2.6, delta, animate);

    camera.position.setFromSphericalCoords(now.distance, now.polar, now.azimuth).add(now.target);
    camera.lookAt(now.target);
    camera.updateMatrixWorld();
  });

  return null;
}
