import * as THREE from "three";
import type { AtmosphereLiveState } from "../config/atmospheres";

export interface TangguOceanHandle {
  mesh: THREE.Mesh;
  update: (elapsed: number, atmo: AtmosphereLiveState, sunPos: THREE.Vector3, ascentPulse: number) => void;
  dispose: () => void;
}

function buildPolarOceanGeometry(maxRadius: number, radialSegs: number, angularSegs: number): THREE.BufferGeometry {
  const vertexCount = (radialSegs + 1) * (angularSegs + 1);
  const positions = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);
  const indices: number[] = [];

  let ptr = 0;
  let uvPtr = 0;

  for (let ir = 0; ir <= radialSegs; ir++) {
    const u = ir / radialSegs;
    // Denser vertices near the vortex center for crisp spiral displacement
    const r = maxRadius * Math.pow(u, 1.55);
    for (let ia = 0; ia <= angularSegs; ia++) {
      const v = ia / angularSegs;
      const angle = v * Math.PI * 2;
      positions[ptr++] = Math.cos(angle) * r;
      positions[ptr++] = 0;
      positions[ptr++] = Math.sin(angle) * r;

      uvs[uvPtr++] = u;
      uvs[uvPtr++] = v;
    }
  }

  const stride = angularSegs + 1;
  for (let ir = 0; ir < radialSegs; ir++) {
    for (let ia = 0; ia < angularSegs; ia++) {
      const a = ir * stride + ia;
      const b = (ir + 1) * stride + ia;
      const c = (ir + 1) * stride + (ia + 1);
      const d = ir * stride + (ia + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geom.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

export function createTangguOcean(): TangguOceanHandle {
  const geometry = buildPolarOceanGeometry(175, 130, 150);

  const uniforms = {
    uTime: { value: 0 },
    uAscentPulse: { value: 0 },
    uSunPos: { value: new THREE.Vector3(10, 26, -8) },
    uDeepColor: { value: new THREE.Color("#052638") },
    uShallowColor: { value: new THREE.Color("#156a7e") },
    uFoamColor: { value: new THREE.Color("#7aeae6") },
    uHighlightColor: { value: new THREE.Color("#ffd584") },
    uFogColor: { value: new THREE.Color("#7c5c66") },
    uEclipse: { value: 0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uAscentPulse;

      varying vec3 vWorldPos;
      varying float vRadialDist;
      varying float vWaveCrest;

      void main() {
        vec3 pos = position;
        float r = length(pos.xz);
        float angle = atan(pos.z, pos.x);

        // Dampen wave height right under the central obsidian island and far at the horizon
        float innerMask = smoothstep(4.2, 9.2, r);
        float outerMask = 1.0 - smoothstep(32.0, 95.0, r);
        float vortexMask = innerMask * outerMask;

        // Concentric swirling vortex wave bands
        float spiral1 = sin(r * 0.92 - angle * 3.0 - uTime * 1.45);
        float spiral2 = sin(r * 1.78 - angle * 2.0 - uTime * 2.15 + 1.4);
        float pulseWave = sin(r * 0.62 - uTime * 5.2) * uAscentPulse * 0.55 * (1.0 - smoothstep(12.0, 48.0, r));

        float height = (spiral1 * 0.34 + spiral2 * 0.14) * vortexMask + pulseWave * innerMask;
        // Slight central funnel basin depression around the roots
        float basinD = (r - 9.0) * 0.12;
        height -= exp(-(basinD * basinD)) * 0.35;

        pos.y += height;
        vec4 worldPos = modelMatrix * vec4(pos, 1.0);
        vWorldPos = worldPos.xyz;
        vRadialDist = r;
        vWaveCrest = (spiral1 * 0.65 + spiral2 * 0.35) * 0.5 + 0.5;

        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uAscentPulse;
      uniform vec3 uSunPos;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uFoamColor;
      uniform vec3 uHighlightColor;
      uniform vec3 uFogColor;
      uniform float uEclipse;

      varying vec3 vWorldPos;
      varying float vRadialDist;
      varying float vWaveCrest;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2D(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float val = 0.0;
        float amp = 0.5;
        for (int i = 0; i < 4; i++) {
          val += amp * noise2D(p);
          p = p * 2.04 + vec2(13.1, 7.7);
          amp *= 0.5;
        }
        return val;
      }

      void main() {
        float r = vRadialDist;
        float angle = atan(vWorldPos.z, vWorldPos.x);

        // Organic swirling coordinate distortion
        float swirlTheta = angle + 6.5 / (r + 5.5) - uTime * 0.14;
        vec2 swirlUV = vec2(cos(swirlTheta), sin(swirlTheta)) * (r * 0.14);
        float turb = fbm(swirlUV + vec2(uTime * 0.08, -uTime * 0.06));
        float fineTurb = fbm(swirlUV * 2.6 - vec2(uTime * 0.14, uTime * 0.11));

        // Concentric swirling vortex rings (crisp luminous Tanggu ripples over deep abyssal troughs)
        float ringPhase1 = r * 1.38 - angle * 3.0 - uTime * 1.55 + turb * 2.4;
        float ringPhase2 = r * 2.55 - angle * 2.0 - uTime * 2.1 + fineTurb * 1.9;
        float ringPhase3 = r * 0.68 - angle * 4.0 - uTime * 0.95 + turb * 1.8;

        // Sharper ridges so dark troughs contrast dramatically against glowing turquoise/crimson rings
        float ridge1 = pow(max(smoothstep(0.45, 0.98, sin(ringPhase1) * 0.5 + 0.5), 0.0001), 1.5);
        float ridge2 = pow(max(smoothstep(0.62, 0.99, sin(ringPhase2) * 0.5 + 0.5), 0.0001), 1.8);
        float broadSwirl = sin(ringPhase3) * 0.5 + 0.5;

        // Concentrate iconic luminous spiral rings around r = 5.5..38, softening smoothly outward
        float vortexZone = smoothstep(4.5, 7.8, r) * (1.0 - smoothstep(26.0, 74.0, r));
        float outerWaterMask = 1.0 - smoothstep(55.0, 155.0, r);

        // Deep dramatic abyssal water base
        vec3 baseCol = mix(uDeepColor, uShallowColor, broadSwirl * 0.52 + vortexZone * 0.18);

        // Crisp radiant spiral foam veins without washing out the troughs
        float foamMask = (ridge1 * 0.68 + ridge2 * 0.42) * (0.45 + 0.55 * turb) * vortexZone;
        foamMask += smoothstep(0.76, 0.98, fineTurb) * 0.18 * vortexZone;

        // Subtle warm/bioluminescent eddy hugging the Fusang root shore
        float rootD = (r - 7.4) * 0.34;
        float rootGlow = exp(-(rootD * rootD)) * (0.55 + 0.45 * turb);

        // Outward golden shock-ring during Solar Ascent
        float pulseD = (r - (8.0 + (1.0 - uAscentPulse) * 34.0)) * 0.42;
        float pulseRing = exp(-(pulseD * pulseD)) * uAscentPulse;

        vec3 col = mix(baseCol, uFoamColor, clamp(foamMask * 0.95, 0.0, 0.92));
        col += uFoamColor * (foamMask * foamMask * 0.38);
        col += uHighlightColor * (rootGlow * 0.32 + pulseRing * 0.95);

        // Analytic perturbed normal for Fresnel sky reflection & moving sun glints
        vec2 radialDir = normalize(vWorldPos.xz + vec2(0.0001));
        vec2 tangentDir = vec2(-radialDir.y, radialDir.x);
        float dWaveR = cos(ringPhase1) * 0.24 * vortexZone + (fineTurb - 0.5) * 0.25;
        float dWaveT = (turb - 0.5) * 0.2;
        vec3 N = normalize(vec3(
          -radialDir.x * dWaveR - tangentDir.x * dWaveT,
          1.0,
          -radialDir.y * dWaveR - tangentDir.y * dWaveT
        ));

        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunPos - vWorldPos);
        vec3 H = normalize(V + L);

        float fresnel = pow(max(1.0 - clamp(dot(N, V), 0.0, 1.0), 0.0001), 3.8);
        float specTight = pow(max(dot(N, H), 0.0001), 110.0);
        float specBroad = pow(max(dot(N, H), 0.0001), 22.0);

        // Sun reflection path across the swirling water
        col += uHighlightColor * (specTight * 1.45 + specBroad * 0.24) * outerWaterMask;
        col = mix(col, mix(uFogColor, uShallowColor, 0.45), fresnel * 0.32);

        // Eclipse molten inner-vortex intensification
        col += uFoamColor * (uEclipse * ridge2 * vortexZone * 0.32);

        // Seamless horizon atmospheric mist merge
        float horizonFog = smoothstep(54.0, 152.0, r);
        col = mix(col, uFogColor, horizonFog);

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.y = 0;
  mesh.receiveShadow = true;

  return {
    mesh,
    update(elapsed, atmo, sunPos, ascentPulse) {
      uniforms.uTime.value = elapsed;
      uniforms.uAscentPulse.value = ascentPulse;
      uniforms.uSunPos.value.copy(sunPos);
      uniforms.uDeepColor.value.copy(atmo.oceanDeep);
      uniforms.uShallowColor.value.copy(atmo.oceanShallow);
      uniforms.uFoamColor.value.copy(atmo.oceanFoam);
      uniforms.uHighlightColor.value.copy(atmo.oceanHighlight);
      uniforms.uFogColor.value.copy(atmo.fogColor);
      uniforms.uEclipse.value = atmo.eclipseFactor;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
