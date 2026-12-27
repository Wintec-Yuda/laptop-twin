import { ShaderMaterial, Vector3 } from "three";

/**
 * Baterai digambar oleh satu shader: bagian biru adalah isinya, bagian oranye bergaris adalah yang
 * diperkirakan terpakai satu jam ke depan, sisanya kosong.
 */
export function createBatteryMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: {
      fill: { value: 0 },
      next: { value: 0 },
      travel: { value: 0 },
      size: { value: new Vector3(26, 0.8, 7.4) },
    },
    vertexShader: /* glsl */ `
      varying vec3 place;
      varying vec3 face;
      varying vec3 toEye;
      uniform vec3 size;
      void main() {
        place = position / size + 0.5;
        face = normalize(normalMatrix * normal);
        vec4 seen = modelViewMatrix * vec4(position, 1.0);
        toEye = normalize(-seen.xyz);
        gl_Position = projectionMatrix * seen;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 place;
      varying vec3 face;
      varying vec3 toEye;
      uniform float fill;
      uniform float next;
      uniform float travel;

      void main() {
        float x = place.x;
        float light = 0.55 + 0.45 * max(dot(normalize(face), normalize(vec3(0.2, 0.9, 0.5))), 0.0);
        float rim = pow(1.0 - abs(dot(normalize(face), normalize(toEye))), 3.0);

        vec3 empty = vec3(0.035, 0.05, 0.075);
        float wave = smoothstep(0.55, 1.0, sin((x * 9.0 - place.z * 1.2 + travel) * 6.2832) * 0.5 + 0.5);
        vec3 full = mix(vec3(0.03, 0.2, 0.56), vec3(0.16, 0.5, 0.95), 0.35 + 0.5 * wave);
        float stripe = step(0.5, fract((x * 26.0 + place.z * 7.4) * 0.9));
        vec3 leaving = mix(vec3(0.42, 0.14, 0.03), vec3(0.98, 0.44, 0.16), stripe);

        float hasNext = step(0.0, next);
        float inFill = step(x, fill);
        float inLeaving = hasNext * inFill * step(next, x);
        vec3 color = mix(empty, mix(full, leaving, inLeaving), inFill) * light;

        // Tepi isi yang menyala, dan sekat antar sel.
        color += vec3(0.5, 0.8, 1.0) * smoothstep(0.012, 0.0, abs(x - fill)) * 0.9;
        float cell = abs(fract(x * 4.0) - 0.5);
        color *= mix(1.0, 0.25, smoothstep(0.488, 0.496, cell));
        color += rim * vec3(0.12, 0.25, 0.42);

        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}
