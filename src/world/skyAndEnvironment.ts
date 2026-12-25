import * as THREE from "three";
import * as BufferGeometryUtils from "three/addons/utils/BufferGeometryUtils.js";
import type { AtmosphereLiveState } from "../config/atmospheres";
import type { ProceduralTexturePack } from "../textures/proceduralTextures";

export interface SkyAndEnvironmentHandle {
  group: THREE.Group;
  update: (elapsed: number, dt: number, atmo: AtmosphereLiveState, sunDir: THREE.Vector3) => void;
  dispose: () => void;
}

function makeSeededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function createSkyDome(): {
  mesh: THREE.Mesh;
  uniforms: Record<string, THREE.IUniform>;
  dispose: () => void;
} {
  const geometry = new THREE.SphereGeometry(215, 48, 32);
  const uniforms: Record<string, THREE.IUniform> = {
    uTime: { value: 0 },
    uZenith: { value: new THREE.Color("#1f2447") },
    uMid: { value: new THREE.Color("#694d6a") },
    uHorizon: { value: new THREE.Color("#f2b265") },
    uSunGlow: { value: new THREE.Color("#ffe5a1") },
    uSunDir: { value: new THREE.Vector3(0.3, 0.5, -0.4).normalize() },
    uStarIntensity: { value: 0.1 },
    uEclipse: { value: 0.0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uSunGlow;
      uniform vec3 uSunDir;
      uniform float uStarIntensity;
      uniform float uEclipse;

      varying vec3 vWorldDir;

      float hash31(vec3 p) {
        p = fract(p * vec3(443.897, 441.423, 437.195));
        p += dot(p, p.yzx + 19.19);
        return fract((p.x + p.y) * p.z);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5453);
        float b = fract(sin(dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7))) * 43758.5453);
        float c = fract(sin(dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7))) * 43758.5453);
        float d = fract(sin(dot(i + vec2(1.0, 1.0), vec2(127.1, 311.7))) * 43758.5453);
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise2(p);
          p = p * 2.03 + vec2(7.3, 19.1);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, 0.0, 1.0);

        // Rich three-stop mythic horizon-to-zenith gradient
        vec3 sky = mix(uHorizon, uMid, smoothstep(0.0, 0.34, h));
        sky = mix(sky, uZenith, smoothstep(0.28, 0.88, h));

        // Subtle atmospheric horizon band warmth
        float hBand = abs(dir.y - 0.04) * 6.5;
        float horizonRibbon = exp(-(hBand * hBand));
        sky += uHorizon * horizonRibbon * 0.25;

        // Sweeping painted mythic sky cloud strata
        if (dir.y > -0.02) {
          vec2 cloudUV = dir.xz / (dir.y + 0.24) * 0.85;
          float n1 = fbm(cloudUV + vec2(uTime * 0.012, uTime * 0.005));
          float n2 = fbm(cloudUV * 2.1 - vec2(uTime * 0.018, -uTime * 0.008));
          float clouds = smoothstep(0.42, 0.86, n1 * 0.72 + n2 * 0.35);
          float cloudFade = smoothstep(0.01, 0.14, dir.y) * (1.0 - smoothstep(0.62, 0.95, dir.y));

          float sunAlign = clamp(dot(dir, normalize(uSunDir)), 0.0, 1.0);
          vec3 cloudLit = mix(uMid * 1.15, uSunGlow, 0.38 + 0.52 * (sunAlign * sunAlign));
          sky = mix(sky, cloudLit, clouds * cloudFade * (0.42 + uEclipse * 0.18));
        }

        // Solar atmospheric scatter tracking the soaring Golden Crow
        float sunDot = clamp(dot(dir, normalize(uSunDir)), 0.0001, 1.0);
        float wideScatter = pow(sunDot, 4.0) * 0.36;
        float tightScatter = pow(sunDot, 28.0) * 0.45;
        sky += uSunGlow * (wideScatter + tightScatter) * (1.0 - uEclipse * 0.35);

        // Crisp pinpoint round twinkling starfield + subtle Milky Way ribbon (zero square artifacts!)
        if (uStarIntensity > 0.02 && dir.y > 0.02) {
          float horizonFade = smoothstep(0.04, 0.24, dir.y);
          // Spherical sky UV for clean round star points
          vec2 skyPolar = vec2(atan(dir.z, dir.x), asin(clamp(dir.y, -1.0, 1.0)));
          vec2 starGrid = skyPolar * vec2(78.0, 78.0);
          vec2 cell = floor(starGrid);
          vec2 local = fract(starGrid) - 0.5;
          float s1 = hash31(vec3(cell, 11.7));
          float s2 = hash31(vec3(cell, 29.3));
          float s3 = hash31(vec3(cell, 47.9));
          vec2 jitter = (vec2(s2, s3) - 0.5) * 0.65;
          float dStar = length(local - jitter);
          float hasStar = step(0.92, s1);
          float starSize = mix(0.045, 0.11, fract(s1 * 31.7));
          float roundPinpoint = smoothstep(starSize, 0.0, dStar) * hasStar;
          float twinkle = 0.55 + 0.45 * sin(uTime * (2.2 + s2 * 5.0) + s3 * 62.8);
          vec3 starCol = mix(vec3(0.76, 0.91, 1.0), vec3(1.0, 0.91, 0.72), fract(s1 * 17.3));
          sky += starCol * roundPinpoint * twinkle * horizonFade * uStarIntensity * 1.95;

          // Second finer background star layer
          vec2 fineGrid = skyPolar * vec2(150.0, 150.0) + vec2(13.4, 7.1);
          vec2 fCell = floor(fineGrid);
          vec2 fLocal = fract(fineGrid) - 0.5;
          float fs = hash31(vec3(fCell, 73.1));
          float fDot = smoothstep(0.08, 0.0, length(fLocal)) * step(0.955, fs);
          sky += vec3(0.82, 0.92, 1.0) * fDot * horizonFade * uStarIntensity * 1.1;

          // Celestial Milky Way mist diagonal
          float milkyD = (dir.x * 0.65 - dir.z * 0.5 + dir.y * 0.35 - 0.18) * 3.8;
          float milky = exp(-(milkyD * milkyD));
          float milkyNoise = fbm(dir.xz * 4.5 + vec2(3.1, 1.7));
          sky += vec3(0.22, 0.46, 0.78) * milky * milkyNoise * horizonFade * uStarIntensity * 0.28;
        }

        gl_FragColor = vec4(sky, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const mesh = new THREE.Mesh(geometry, material);
  return {
    mesh,
    uniforms,
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}

function createShanShuiMountains(): {
  mesh: THREE.Mesh;
  uniforms: Record<string, THREE.IUniform>;
  dispose: () => void;
} {
  const rand = makeSeededRandom(55109);
  const parts: THREE.BufferGeometry[] = [];

  // Two encircling dramatic karst rings (inner majestic peaks + distant silhouette spires)
  const rings = [
    { count: 18, minR: 56, maxR: 78, minH: 18, maxH: 36, minW: 8.5, maxW: 15.5 },
    { count: 24, minR: 84, maxR: 122, minH: 26, maxH: 52, minW: 12.0, maxW: 22.0 },
  ];

  for (const ring of rings) {
    for (let i = 0; i < ring.count; i++) {
      const baseAngle = (i / ring.count) * Math.PI * 2 + (rand() - 0.5) * 0.22;
      const dist = ring.minR + rand() * (ring.maxR - ring.minR);
      const height = ring.minH + rand() * (ring.maxH - ring.minH);
      const baseRadius = ring.minW + rand() * (ring.maxW - ring.minW);

      // Sculpted Guilin karst pinnacle with rugged stepped cliffs & craggy summit ridges
      const radialSegs = 12 + Math.floor(rand() * 4);
      const heightSegs = 14;
      const peak = new THREE.CylinderGeometry(baseRadius * 0.16, baseRadius, height, radialSegs, heightSegs, false);
      const pos = peak.attributes.position;
      const seedOffset = rand() * 100;

      for (let v = 0; v < pos.count; v++) {
        const vx = pos.getX(v);
        const vy = pos.getY(v);
        const vz = pos.getZ(v);
        const hNorm = (vy + height * 0.5) / height; // 0 at base, 1 at summit
        const a = Math.atan2(vz, vx);

        // Craggy terraced Chinese shan-shui karst silhouette (steep jagged cliffs, not smooth cones!)
        const silhouette = Math.pow(1.0 - hNorm * 0.82, 0.62);
        const crag =
          1.0 +
          Math.sin(a * 3.0 + seedOffset) * 0.34 +
          Math.cos(a * 5.0 - hNorm * 5.5 + seedOffset) * 0.22 +
          Math.sin(hNorm * 14.0 + a * 3.0 + seedOffset) * 0.12;

        const rScale = (0.3 + 0.78 * silhouette) * crag;
        // Organic irregular multi-ridge summit height variation
        const ridgeLift = hNorm > 0.75 ? (Math.sin(a * 2.0 + seedOffset) * 2.4 + Math.cos(a * 4.0) * 1.1) * (hNorm - 0.75) * 3.0 : 0;
        const leanX = Math.sin(seedOffset) * hNorm * hNorm * baseRadius * 0.28;
        const leanZ = Math.cos(seedOffset) * hNorm * hNorm * baseRadius * 0.28;

        pos.setXYZ(v, vx * rScale + leanX, vy + ridgeLift, vz * rScale + leanZ);
      }

      peak.computeVertexNormals();
      const nonIndexed = peak.index ? peak.toNonIndexed() : peak;
      if (peak.index) peak.dispose();

      // Translate peak onto the encircling mountain ring
      const px = Math.cos(baseAngle) * dist;
      const pz = Math.sin(baseAngle) * dist;
      nonIndexed.rotateY(rand() * Math.PI * 2);
      nonIndexed.translate(px, height * 0.44 - 2.0, pz);
      parts.push(nonIndexed);

      // Add a smaller flanking twin crag on some mountains for authentic layered ink-wash silhouettes
      if (rand() > 0.42) {
        const subH = height * (0.48 + rand() * 0.25);
        const subR = baseRadius * (0.45 + rand() * 0.22);
        const sub = new THREE.ConeGeometry(subR, subH, 7, 6);
        const spos = sub.attributes.position;
        for (let v = 0; v < spos.count; v++) {
          const sx = spos.getX(v);
          const sy = spos.getY(v);
          const sz = spos.getZ(v);
          const ang = Math.atan2(sz, sx);
          const jitter = 0.82 + 0.32 * Math.sin(ang * 3.0 + seedOffset * 1.7 + sy * 0.2);
          spos.setXYZ(v, sx * jitter, sy, sz * jitter);
        }
        sub.computeVertexNormals();
        const subNonIdx = sub.index ? sub.toNonIndexed() : sub;
        if (sub.index) sub.dispose();
        const sideAng = baseAngle + (rand() > 0.5 ? 0.075 : -0.075);
        const sideDist = dist - 4 + rand() * 8;
        subNonIdx.translate(Math.cos(sideAng) * sideDist, subH * 0.44 - 2.0, Math.sin(sideAng) * sideDist);
        parts.push(subNonIdx);
      }
    }
  }

  const merged = BufferGeometryUtils.mergeGeometries(parts, false);
  for (const g of parts) g.dispose();

  const uniforms: Record<string, THREE.IUniform> = {
    uNearColor: { value: new THREE.Color("#1b2235") },
    uFarColor: { value: new THREE.Color("#4e4459") },
    uMistColor: { value: new THREE.Color("#c48b6e") },
    uRidgeColor: { value: new THREE.Color("#f9c47c") },
    uSunDir: { value: new THREE.Vector3(0.3, 0.5, -0.4).normalize() },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uNearColor;
      uniform vec3 uFarColor;
      uniform vec3 uMistColor;
      uniform vec3 uRidgeColor;
      uniform vec3 uSunDir;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 L = normalize(uSunDir);
        vec3 V = normalize(cameraPosition - vWorldPos);

        float dist = length(vWorldPos.xz);
        float distFactor = smoothstep(52.0, 125.0, dist);

        // Ink-wash layered cliff color (darker crisp ridges near, atmospheric silhouettes far)
        vec3 baseRock = mix(uNearColor, uFarColor, distFactor);

        // Directional sunlit crag faces + backlit golden/crimson ridge glow
        float ndl = max(dot(N, L), 0.0);
        float rim = pow(max(1.0 - clamp(dot(N, V), 0.0, 1.0), 0.0001), 2.5) * max(dot(N, L) * 0.5 + 0.5, 0.0);
        float summitFactor = smoothstep(4.0, 32.0, vWorldPos.y);

        vec3 col = baseRock * (0.72 + 0.52 * ndl);
        col += uRidgeColor * (ndl * 0.28 + rim * 0.44) * summitFactor * (1.0 - distFactor * 0.42);

        // Shan-shui vertical valley mist enveloping the mountain feet
        float baseMist = 1.0 - smoothstep(-1.0, 16.5 + distFactor * 8.0, vWorldPos.y);
        col = mix(col, uMistColor, clamp(baseMist * 0.92 + distFactor * 0.28, 0.0, 0.95));

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const mesh = new THREE.Mesh(merged, material);
  return {
    mesh,
    uniforms,
    dispose() {
      merged.dispose();
      material.dispose();
    },
  };
}

interface CloudInstanceMeta {
  angle: number;
  radius: number;
  y: number;
  speed: number;
  scaleX: number;
  scaleY: number;
  phase: number;
}

function createCloudSea(cloudMap: THREE.CanvasTexture): {
  group: THREE.Group;
  update: (elapsed: number, atmo: AtmosphereLiveState) => void;
  dispose: () => void;
} {
  const rand = makeSeededRandom(31907);
  const group = new THREE.Group();
  const planeGeom = new THREE.PlaneGeometry(1, 1);

  const uniforms = {
    uMap: { value: cloudMap },
    uLightColor: { value: new THREE.Color("#f6c992") },
    uShadowColor: { value: new THREE.Color("#4a3c59") },
    uOpacity: { value: 0.56 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying float vDist;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vDist = length(wp.xz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform vec3 uLightColor;
      uniform vec3 uShadowColor;
      uniform float uOpacity;

      varying vec2 vUv;
      varying float vDist;

      void main() {
        vec4 tex = texture(uMap, vUv);
        if (tex.a < 0.01) discard;
        // Top of cloud puff catches sky/sun warmth, underside holds atmospheric shadow
        float topLit = smoothstep(0.15, 0.85, vUv.y);
        vec3 col = mix(uShadowColor, uLightColor, topLit * 0.85 + 0.12);
        float fade = 1.0 - smoothstep(82.0, 148.0, vDist);
        gl_FragColor = vec4(col, tex.a * uOpacity * fade);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const count = 92;
  const instanced = new THREE.InstancedMesh(planeGeom, material, count);
  instanced.frustumCulled = false;

  const metas: CloudInstanceMeta[] = [];
  for (let i = 0; i < count; i++) {
    const isHighWisp = i >= 68;
    const angle = (i / (isHighWisp ? 24 : 68)) * Math.PI * 2 + (rand() - 0.5) * 0.45;
    const radius = isHighWisp ? 24 + rand() * 38 : 34 + rand() * 58;
    const y = isHighWisp ? 8.5 + rand() * 11.0 : 1.6 + rand() * 7.2;
    const scaleX = isHighWisp ? 16 + rand() * 14 : 26 + rand() * 28;
    const scaleY = scaleX * (0.34 + rand() * 0.16);
    const speed = (0.008 + rand() * 0.012) * (isHighWisp ? 1.35 : 0.85);
    metas.push({ angle, radius, y, speed, scaleX, scaleY, phase: rand() * Math.PI * 2 });
  }

  const dummy = new THREE.Object3D();
  const updateMatrices = (elapsed: number) => {
    for (let i = 0; i < count; i++) {
      const m = metas[i];
      const a = m.angle + elapsed * m.speed;
      dummy.position.set(
        Math.cos(a) * m.radius,
        m.y + Math.sin(elapsed * 0.35 + m.phase) * 0.65,
        Math.sin(a) * m.radius,
      );
      // Tangential orientation around the central amphitheater so puffs look lush from all angles
      dummy.rotation.set(0, -a + Math.PI * 0.5, 0);
      dummy.scale.set(m.scaleX, m.scaleY, 1);
      dummy.updateMatrix();
      instanced.setMatrixAt(i, dummy.matrix);
    }
    instanced.instanceMatrix.needsUpdate = true;
  };

  updateMatrices(0);
  group.add(instanced);

  return {
    group,
    update(elapsed, atmo) {
      uniforms.uLightColor.value.copy(atmo.cloudLight);
      uniforms.uShadowColor.value.copy(atmo.cloudShadow);
      updateMatrices(elapsed);
    },
    dispose() {
      instanced.dispose();
      planeGeom.dispose();
      material.dispose();
    },
  };
}

function createAmbientParticles(glowMap: THREE.CanvasTexture): {
  points: THREE.Points;
  update: (elapsed: number, atmo: AtmosphereLiveState) => void;
  dispose: () => void;
} {
  const count = 1100;
  const rand = makeSeededRandom(92014);
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 4); // radius, baseAngle, speed, size

  for (let i = 0; i < count; i++) {
    const r = 4.5 + Math.pow(rand(), 0.72) * 42.0;
    const angle = rand() * Math.PI * 2;
    const y = rand() * 30.0;
    positions[i * 3] = Math.cos(angle) * r;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = Math.sin(angle) * r;

    seeds[i * 4] = r;
    seeds[i * 4 + 1] = angle;
    seeds[i * 4 + 2] = 0.22 + rand() * 0.65;
    seeds[i * 4 + 3] = 0.55 + rand() * 1.45;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 4));

  const uniforms = {
    uTime: { value: 0 },
    uMap: { value: glowMap },
    uColorA: { value: new THREE.Color("#ffe39b") },
    uColorB: { value: new THREE.Color("#ff8e3c") },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec4 aSeed;
      uniform float uTime;
      uniform float uPixelRatio;

      varying float vAlpha;
      varying float vMix;

      void main() {
        float radius = aSeed.x;
        float baseAngle = aSeed.y;
        float speed = aSeed.z;
        float pSize = aSeed.w;

        float y = mod(position.y + uTime * speed * 1.15, 30.0);
        float angle = baseAngle + uTime * (0.04 + 0.25 / (radius + 4.0));
        float wobble = sin(uTime * 1.3 + baseAngle * 3.0) * 0.8;

        vec3 pos = vec3(
          cos(angle) * (radius + wobble),
          y + 0.6,
          sin(angle) * (radius + wobble)
        );

        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPos;

        float lifeFade = smoothstep(0.0, 3.0, y) * (1.0 - smoothstep(23.0, 30.0, y));
        float flicker = 0.62 + 0.38 * sin(uTime * 3.2 + baseAngle * 9.0);
        vAlpha = lifeFade * flicker * 0.85;
        vMix = fract(baseAngle * 3.71);

        gl_PointSize = clamp((58.0 * pSize * uPixelRatio) / max(-mvPos.z, 1.0), 2.0, 26.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform vec3 uColorA;
      uniform vec3 uColorB;

      varying float vAlpha;
      varying float vMix;

      void main() {
        vec4 tex = texture(uMap, gl_PointCoord);
        vec3 col = mix(uColorA, uColorB, vMix);
        gl_FragColor = vec4(col * 1.35, tex.a * vAlpha);
      }
    `,
  });

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;

  return {
    points,
    update(elapsed, atmo) {
      uniforms.uTime.value = elapsed;
      uniforms.uColorA.value.copy(atmo.oceanHighlight);
      uniforms.uColorB.value.copy(atmo.sunCorona);
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}

export function createSkyAndEnvironment(textures: ProceduralTexturePack): SkyAndEnvironmentHandle {
  const group = new THREE.Group();
  const sky = createSkyDome();
  const mountains = createShanShuiMountains();
  const clouds = createCloudSea(textures.cloudPuffMap);
  const particles = createAmbientParticles(textures.glowRadialMap);

  group.add(sky.mesh, mountains.mesh, clouds.group, particles.points);

  return {
    group,
    update(elapsed, _dt, atmo, sunDir) {
      sky.uniforms.uTime.value = elapsed;
      sky.uniforms.uZenith.value.copy(atmo.skyZenith);
      sky.uniforms.uMid.value.copy(atmo.skyMid);
      sky.uniforms.uHorizon.value.copy(atmo.skyHorizon);
      sky.uniforms.uSunGlow.value.copy(atmo.skySunGlow);
      sky.uniforms.uSunDir.value.copy(sunDir);
      sky.uniforms.uStarIntensity.value = atmo.starIntensity;
      sky.uniforms.uEclipse.value = atmo.eclipseFactor;

      mountains.uniforms.uNearColor.value.copy(atmo.mountainNear);
      mountains.uniforms.uFarColor.value.copy(atmo.mountainFar);
      mountains.uniforms.uMistColor.value.copy(atmo.mountainMist);
      mountains.uniforms.uRidgeColor.value.copy(atmo.mountainRidge);
      mountains.uniforms.uSunDir.value.copy(sunDir);

      clouds.update(elapsed, atmo);
      particles.update(elapsed, atmo);
    },
    dispose() {
      sky.dispose();
      mountains.dispose();
      clouds.dispose();
      particles.dispose();
    },
  };
}
