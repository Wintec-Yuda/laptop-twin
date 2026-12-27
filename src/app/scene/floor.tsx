import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import type { ShaderMaterial } from "three";

/** Lantai bergaris. Setiap ada catatan baru, satu gelombang menyebar dari laptopnya. */
export function Floor({ pulseKey, animate }: { pulseKey: string; animate: boolean }) {
  const material = useRef<ShaderMaterial>(null);
  const age = useRef(1);
  const uniforms = useMemo(() => ({ age: { value: 1 } }), []);

  useEffect(() => {
    if (animate) age.current = 0;
  }, [pulseKey, animate]);

  useFrame((_, delta) => {
    age.current = Math.min(age.current + Math.min(delta, 0.1) / 1.8, 1);
    if (material.current) material.current.uniforms.age.value = age.current;
  });

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.6, 0]} renderOrder={-1}>
      <planeGeometry args={[220, 220]} />
      <shaderMaterial
        ref={material}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        vertexShader={/* glsl */ `
          varying vec2 place;
          void main() {
            place = position.xy;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `}
        fragmentShader={/* glsl */ `
          varying vec2 place;
          uniform float age;
          float lines(float every) {
            vec2 cell = abs(fract(place / every - 0.5) - 0.5) * every;
            vec2 wide = fwidth(place);
            vec2 line = 1.0 - smoothstep(vec2(0.0), wide * 1.4, cell);
            return max(line.x, line.y);
          }
          void main() {
            float away = length(place);
            float fade = pow(max(1.0 - away / 85.0, 0.0), 1.8);
            float glow = exp(-away * away / 520.0) * 0.32;
            float ring = smoothstep(3.0, 0.0, abs(away - age * 75.0)) * (1.0 - age);
            vec3 blue = vec3(0.2, 0.55, 0.93);
            float strength = (lines(4.0) * 0.16 + lines(20.0) * 0.2) * fade + glow + ring * 0.6 * fade;
            gl_FragColor = vec4(blue, strength);
          }
        `}
      />
    </mesh>
  );
}
