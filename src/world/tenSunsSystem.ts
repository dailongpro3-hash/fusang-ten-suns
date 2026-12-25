import * as THREE from "three";
import type { AtmosphereLiveState } from "../config/atmospheres";
import { SUN_LORE } from "../config/suns";
import type { WorldStateManager } from "../systems/worldState";
import type { ProceduralTexturePack } from "../textures/proceduralTextures";

export interface TenSunsSystemHandle {
  group: THREE.Group;
  pickables: THREE.Object3D[];
  setHoveredSunSlot: (slotIndex: number | null) => void;
  getAscendingSunPosition: (out: THREE.Vector3) => THREE.Vector3;
  getAscendingSunDirection: (out: THREE.Vector3) => THREE.Vector3;
  update: (
    elapsed: number,
    dt: number,
    atmo: AtmosphereLiveState,
    state: WorldStateManager,
    cameraPos: THREE.Vector3,
  ) => void;
  dispose: () => void;
}

function createSolarPlasmaMaterial(phaseOffset: number): {
  material: THREE.ShaderMaterial;
  uniforms: Record<string, THREE.IUniform>;
} {
  const uniforms: Record<string, THREE.IUniform> = {
    uTime: { value: 0 },
    uPhase: { value: phaseOffset },
    uCoreColor: { value: new THREE.Color("#fffbe6") },
    uCoronaColor: { value: new THREE.Color("#ffad3d") },
    uOuterColor: { value: new THREE.Color("#ff691a") },
    uEclipse: { value: 0 },
    uHoverBoost: { value: 0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vLocalPos;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

      void main() {
        vLocalPos = normalize(position);
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uPhase;
      uniform vec3 uCoreColor;
      uniform vec3 uCoronaColor;
      uniform vec3 uOuterColor;
      uniform float uEclipse;
      uniform float uHoverBoost;

      varying vec3 vLocalPos;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

      float hash31(vec3 p) {
        p = fract(p * vec3(443.897, 441.423, 437.195));
        p += dot(p, p.yzx + 19.19);
        return fract((p.x + p.y) * p.z);
      }

      float noise3(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float n000 = hash31(i + vec3(0,0,0));
        float n100 = hash31(i + vec3(1,0,0));
        float n010 = hash31(i + vec3(0,1,0));
        float n110 = hash31(i + vec3(1,1,0));
        float n001 = hash31(i + vec3(0,0,1));
        float n101 = hash31(i + vec3(1,0,1));
        float n011 = hash31(i + vec3(0,1,1));
        float n111 = hash31(i + vec3(1,1,1));
        return mix(
          mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
          mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
          f.z
        );
      }

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndv = clamp(dot(N, V), 0.0, 1.0);
        float oneMinusNdv = max(1.0 - ndv, 0.0001);
        float fresnel = pow(oneMinusNdv, 2.1);

        // Animated solar convection plasma
        vec3 sampleP = vLocalPos * 4.2 + vec3(uTime * 0.42 + uPhase, -uTime * 0.31, uTime * 0.27);
        float plasma = noise3(sampleP) * 0.65 + noise3(sampleP * 2.1 - uTime * 0.5) * 0.35;

        // Normal radiant mythic sun (HDR bright core -> golden corona -> fiery rim)
        vec3 normalSun = mix(uCoreColor * 1.85, uCoronaColor * 1.45, smoothstep(0.15, 0.72, fresnel + plasma * 0.28));
        normalSun = mix(normalSun, uOuterColor * 1.35, smoothstep(0.55, 0.96, fresnel));

        // Signature Solar Eclipse Solstice look: deep pitch-black obsidian core + razor-bright fiery corona ring!
        float blackMask = smoothstep(0.32, 0.46, ndv);
        float coronaRing = smoothstep(0.08, 0.58, oneMinusNdv) * (1.0 - blackMask) * (0.9 + 0.6 * plasma);
        float tightRim = pow(oneMinusNdv, 3.0);
        vec3 eclipseSun = vec3(0.008, 0.002, 0.004);
        eclipseSun += uCoronaColor * (coronaRing * 3.1 + tightRim * 4.4);
        eclipseSun += uOuterColor * (pow(oneMinusNdv, 1.7) * 2.1 * (1.0 - blackMask * 0.85));

        vec3 finalCol = mix(normalSun, eclipseSun, uEclipse);
        finalCol *= (1.0 + uHoverBoost * 0.45);

        gl_FragColor = vec4(finalCol, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  return { material, uniforms };
}

/**
 * Builds a sculptural 3D Three-Legged Golden Crow (Kim Ô / 三足金烏)
 * with articulated sweeping multi-feather wings, crested avian head,
 * flowing tail plumes, and three iconic mythic talons.
 */
function createGoldenCrowRig(): {
  group: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  tailGroup: THREE.Group;
  uniforms: Record<string, THREE.IUniform>;
  dispose: () => void;
} {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  const uniforms: Record<string, THREE.IUniform> = {
    uEclipse: { value: 0 },
    uRimColor: { value: new THREE.Color("#ffd97a") },
  };

  // Backlit mythic silhouette shader: obsidian-bronze interior with incandescent gold Fresnel rim
  // In Eclipse mode, shifts to blazing golden-ember silhouette so the crow shines inside the black sun!
  const crowMat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uEclipse;
      uniform vec3 uRimColor;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(max(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 0.0001), 2.2);

        // Dawn / Starry: sharp dark mythic crow silhouette edged in molten gold
        vec3 dawnBody = vec3(0.11, 0.045, 0.018) + uRimColor * fresnel * 1.45;
        // Eclipse: blazing divine golden crow shining brightly inside the pitch-black eclipsed solar disc!
        vec3 eclipseBody = uRimColor * (1.25 + fresnel * 1.8);

        vec3 col = mix(dawnBody, eclipseBody, uEclipse);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  disposables.push(crowMat);

  // Streamlined avian body (+Z is forward flight direction)
  const bodyGeom = new THREE.SphereGeometry(0.32, 14, 12);
  bodyGeom.scale(0.75, 0.65, 2.05);
  disposables.push(bodyGeom);
  const body = new THREE.Mesh(bodyGeom, crowMat);
  group.add(body);

  // Arched neck, head, beak & royal crown crest
  const headGeom = new THREE.SphereGeometry(0.2, 12, 10);
  headGeom.scale(0.85, 0.9, 1.2);
  const beakGeom = new THREE.ConeGeometry(0.08, 0.34, 6);
  beakGeom.rotateX(Math.PI * 0.5);
  const crestGeom = new THREE.ConeGeometry(0.06, 0.42, 5);
  crestGeom.rotateX(-Math.PI * 0.34);
  disposables.push(headGeom, beakGeom, crestGeom);

  const head = new THREE.Mesh(headGeom, crowMat);
  head.position.set(0, 0.16, 0.66);
  const beak = new THREE.Mesh(beakGeom, crowMat);
  beak.position.set(0, 0.14, 0.95);
  const crest = new THREE.Mesh(crestGeom, crowMat);
  crest.position.set(0, 0.34, 0.5);
  group.add(head, beak, crest);

  // Sculpted sweeping feathered wing builder
  const buildWingSide = (side: 1 | -1): THREE.Group => {
    const wing = new THREE.Group();
    wing.position.set(side * 0.2, 0.08, 0.12);

    // Wing arm spar
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.bezierCurveTo(side * 0.7, 0.25, side * 1.55, 0.32, side * 2.25, -0.15);
    shape.bezierCurveTo(side * 1.65, -0.58, side * 0.85, -0.62, 0, -0.42);
    shape.closePath();

    const wingPlaneGeom = new THREE.ShapeGeometry(shape, 12);
    wingPlaneGeom.rotateX(-Math.PI * 0.5);
    disposables.push(wingPlaneGeom);
    const mainWing = new THREE.Mesh(wingPlaneGeom, crowMat);
    wing.add(mainWing);

    // Five sweeping primary pinion feathers fanning from wing tip
    const featherGeom = new THREE.ConeGeometry(0.11, 1.05, 5);
    featherGeom.scale(1.0, 1.0, 0.25);
    featherGeom.rotateZ(side * -Math.PI * 0.5);
    disposables.push(featherGeom);

    for (let f = 0; f < 5; f++) {
      const t = f / 4;
      const feather = new THREE.Mesh(featherGeom, crowMat);
      feather.position.set(side * (1.25 + t * 0.95), 0.02, -0.18 - (1 - t) * 0.32);
      feather.rotation.y = side * (-0.18 - (1 - t) * 0.42);
      feather.scale.setScalar(0.82 + t * 0.38);
      wing.add(feather);
    }

    return wing;
  };

  const leftWing = buildWingSide(-1);
  const rightWing = buildWingSide(1);
  group.add(leftWing, rightWing);

  // Flowing fanned mythic tail plumes
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 0.04, -0.6);
  const plumeGeom = new THREE.ConeGeometry(0.14, 1.55, 5);
  plumeGeom.scale(1.15, 1.0, 0.22);
  plumeGeom.rotateX(-Math.PI * 0.5);
  disposables.push(plumeGeom);

  const tailAngles = [-0.28, 0, 0.28];
  for (let i = 0; i < tailAngles.length; i++) {
    const plume = new THREE.Mesh(plumeGeom, crowMat);
    plume.position.set(Math.sin(tailAngles[i]) * 0.32, 0, -0.62);
    plume.rotation.y = tailAngles[i];
    plume.scale.setScalar(i === 1 ? 1.18 : 0.92);
    tailGroup.add(plume);
  }
  group.add(tailGroup);

  // Iconic Three Talons (Tam Túc Kim Ô / 三足) tucked gracefully below torso
  const legGeom = new THREE.CylinderGeometry(0.032, 0.022, 0.42, 5);
  disposables.push(legGeom);
  const legOffsets: [number, number, number][] = [
    [-0.14, -0.26, -0.15],
    [0.0, -0.29, -0.26],
    [0.14, -0.26, -0.15],
  ];
  for (const [lx, ly, lz] of legOffsets) {
    const leg = new THREE.Mesh(legGeom, crowMat);
    leg.position.set(lx, ly, lz);
    leg.rotation.x = 0.55;
    group.add(leg);
  }

  return {
    group,
    leftWing,
    rightWing,
    tailGroup,
    uniforms,
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}

export function createTenSunsSystem(
  perchPoints: THREE.Vector3[],
  textures: ProceduralTexturePack,
): TenSunsSystemHandle {
  const rootGroup = new THREE.Group();
  const pickables: THREE.Object3D[] = [];
  const disposables: { dispose: () => void }[] = [];

  // Shared geometries (bolder luminous perched suns!)
  const perchedSphereGeom = new THREE.SphereGeometry(1.16, 26, 20);
  const perchedRuneRingGeom = new THREE.TorusGeometry(1.62, 0.036, 8, 48);
  const pickProxyGeom = new THREE.SphereGeometry(2.15, 12, 10);
  const pickMat = new THREE.MeshBasicMaterial({ visible: false });

  const miniRingMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#ffd984"),
    emissive: new THREE.Color("#ffad3d"),
    emissiveIntensity: 1.15,
    metalness: 0.85,
    roughness: 0.25,
  });

  disposables.push(perchedSphereGeom, perchedRuneRingGeom, pickProxyGeom, pickMat, miniRingMat);

  interface PerchedSunVisual {
    slotIndex: number;
    group: THREE.Group;
    sphere: THREE.Mesh;
    halo: THREE.Sprite;
    haloMat: THREE.SpriteMaterial;
    runeRing: THREE.Mesh;
    uniforms: Record<string, THREE.IUniform>;
    pickProxy: THREE.Mesh;
    basePos: THREE.Vector3;
  }

  const perchedVisuals: PerchedSunVisual[] = [];
  let hoveredSlot: number | null = null;

  for (let i = 0; i < perchPoints.length; i++) {
    const basePos = perchPoints[i].clone();
    const g = new THREE.Group();
    g.position.copy(basePos);

    const { material, uniforms } = createSolarPlasmaMaterial(i * 1.9 + 0.5);
    disposables.push(material);
    const sphere = new THREE.Mesh(perchedSphereGeom, material);
    g.add(sphere);

    const haloMat = new THREE.SpriteMaterial({
      map: textures.glowRadialMap,
      color: new THREE.Color("#ffbf5a"),
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    disposables.push(haloMat);
    const halo = new THREE.Sprite(haloMat);
    halo.scale.setScalar(5.0);
    g.add(halo);

    const runeRing = new THREE.Mesh(perchedRuneRingGeom, miniRingMat);
    runeRing.rotation.set(0.6 + i * 0.4, i * 0.7, 0.3);
    g.add(runeRing);

    const pickProxy = new THREE.Mesh(pickProxyGeom, pickMat);
    pickProxy.layers.set(1);
    pickProxy.userData = {
      kind: "sun",
      slotIndex: i,
      sunId: i + 1,
    };
    g.add(pickProxy);
    pickables.push(pickProxy);

    rootGroup.add(g);
    perchedVisuals.push({
      slotIndex: i,
      group: g,
      sphere,
      halo,
      haloMat,
      runeRing,
      uniforms,
      pickProxy,
      basePos,
    });
  }

  // Sweeping high celestial flight arc framed heroically inside the default Panorama view
  const skyArcCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-34, 3.6, -7.5),
    new THREE.Vector3(-22, 18.2, -2.5),
    new THREE.Vector3(-9, 25.0, 0.8),
    new THREE.Vector3(0, 26.8, 1.8),
    new THREE.Vector3(9, 25.0, 0.8),
    new THREE.Vector3(22, 18.2, -2.5),
    new THREE.Vector3(34, 3.6, -7.5),
  ]);

  // Translucent luminous celestial trajectory arc & floating golden waypoint rings
  const arcGroup = new THREE.Group();
  const arcTubeGeom = new THREE.TubeGeometry(skyArcCurve, 120, 0.09, 8, false);
  const arcUniforms = {
    uTime: { value: 0 },
    uColor: { value: new THREE.Color("#ffd98a") },
    uOpacity: { value: 0.46 },
  };
  const arcMat = new THREE.ShaderMaterial({
    uniforms: arcUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float endFade = smoothstep(0.0, 0.14, vUv.x) * (1.0 - smoothstep(0.86, 1.0, vUv.x));
        float shimmer = 0.72 + 0.28 * sin(vUv.x * 48.0 - uTime * 3.2);
        gl_FragColor = vec4(uColor * (1.1 + shimmer * 0.45), endFade * uOpacity);
      }
    `,
  });
  disposables.push(arcTubeGeom, arcMat);
  const arcTubeMesh = new THREE.Mesh(arcTubeGeom, arcMat);
  arcGroup.add(arcTubeMesh);

  // Floating delicate celestial rings spaced along the trajectory (inspired by panels 2 & 3!)
  const waypointRingGeom = new THREE.TorusGeometry(0.95, 0.025, 6, 32);
  const waypointMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color("#ffe2a0"),
    transparent: true,
    opacity: 0.36,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(waypointRingGeom, waypointMat);

  const tmpPos = new THREE.Vector3();
  const tmpTan = new THREE.Vector3();
  const tmpUp = new THREE.Vector3(0, 0, 1);
  const tmpQuat = new THREE.Quaternion();

  for (let w = 1; w <= 11; w++) {
    const t = w / 12;
    skyArcCurve.getPointAt(t, tmpPos);
    skyArcCurve.getTangentAt(t, tmpTan).normalize();
    const ring = new THREE.Mesh(waypointRingGeom, waypointMat);
    ring.position.copy(tmpPos);
    tmpQuat.setFromUnitVectors(tmpUp, tmpTan);
    ring.quaternion.copy(tmpQuat);
    const scale = 0.72 + Math.sin(t * Math.PI) * 0.65;
    ring.scale.setScalar(scale);
    arcGroup.add(ring);
  }
  rootGroup.add(arcGroup);

  // Ascending Hero Sun + Sculpted Three-Legged Golden Crow (Kim Ô)
  const ascendingGroup = new THREE.Group();
  const ascSunGeom = new THREE.SphereGeometry(2.05, 32, 24);
  const { material: ascSunMat, uniforms: ascSunUniforms } = createSolarPlasmaMaterial(0.0);
  disposables.push(ascSunGeom, ascSunMat);
  const ascSunMesh = new THREE.Mesh(ascSunGeom, ascSunMat);
  ascendingGroup.add(ascSunMesh);

  const ascHaloMat = new THREE.SpriteMaterial({
    map: textures.glowRadialMap,
    color: new THREE.Color("#ffd075"),
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  disposables.push(ascHaloMat);
  const ascHalo = new THREE.Sprite(ascHaloMat);
  ascHalo.scale.setScalar(11.8);
  ascendingGroup.add(ascHalo);

  // Sculpted Golden Crow soaring inside/just ahead of the ascending Sun halo
  const crowRig = createGoldenCrowRig();
  crowRig.group.scale.setScalar(1.04);
  ascendingGroup.add(crowRig.group);
  rootGroup.add(ascendingGroup);

  // Blazing Fire-Comet Ribbon Trail behind the soaring Golden Crow (updated in-place with zero allocs!)
  const trailSegs = 46;
  const trailVertCount = (trailSegs + 1) * 2;
  const trailPositions = new Float32Array(trailVertCount * 3);
  const trailUvs = new Float32Array(trailVertCount * 2);
  const trailIndices: number[] = [];
  for (let i = 0; i <= trailSegs; i++) {
    const u = i / trailSegs;
    trailUvs[i * 4] = u;
    trailUvs[i * 4 + 1] = 0;
    trailUvs[i * 4 + 2] = u;
    trailUvs[i * 4 + 3] = 1;
    if (i < trailSegs) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      trailIndices.push(a, b, c, b, d, c);
    }
  }
  const trailGeom = new THREE.BufferGeometry();
  const trailPosAttr = new THREE.BufferAttribute(trailPositions, 3);
  trailPosAttr.setUsage(THREE.DynamicDrawUsage);
  trailGeom.setAttribute("position", trailPosAttr);
  trailGeom.setAttribute("uv", new THREE.BufferAttribute(trailUvs, 2));
  trailGeom.setIndex(trailIndices);

  const trailUniforms = {
    uTime: { value: 0 },
    uColorHead: { value: new THREE.Color("#fff5cf") },
    uColorTail: { value: new THREE.Color("#ff6d1f") },
  };
  const trailMat = new THREE.ShaderMaterial({
    uniforms: trailUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColorHead;
      uniform vec3 uColorTail;
      varying vec2 vUv;

      void main() {
        // vUv.x = 0 at crow head, 1 at trailing tail tip
        float across = max(1.0 - abs(vUv.y * 2.0 - 1.0), 0.0001);
        float core = pow(across, 1.8);
        float lengthFade = pow(max(1.0 - vUv.x, 0.0001), 1.55);
        float wisps = 0.7 + 0.3 * sin(vUv.x * 26.0 - uTime * 7.5 + vUv.y * 5.0);
        vec3 col = mix(uColorHead * 1.5, uColorTail * 1.3, smoothstep(0.05, 0.72, vUv.x));
        gl_FragColor = vec4(col, core * lengthFade * wisps * 0.85);
      }
    `,
  });
  disposables.push(trailGeom, trailMat);
  const trailMesh = new THREE.Mesh(trailGeom, trailMat);
  trailMesh.frustumCulled = false;
  rootGroup.add(trailMesh);

  // Branch departure flare burst ring (fires when a perched sun launches on Solar Ascent)
  const burstGeom = new THREE.RingGeometry(0.65, 1.05, 36);
  const burstMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color("#ffe79e"),
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(burstGeom, burstMat);
  const burstRing = new THREE.Mesh(burstGeom, burstMat);
  rootGroup.add(burstRing);

  // Pre-allocated scratch vectors for zero-GC animation loop
  const curAscPos = new THREE.Vector3();
  const curAscTan = new THREE.Vector3();
  const trailPt = new THREE.Vector3();
  const trailTan = new THREE.Vector3();
  const trailSide = new THREE.Vector3();
  const worldUp = new THREE.Vector3(0, 1, 0);
  const crowLookTarget = new THREE.Vector3();
  const dirToCam = new THREE.Vector3();

  // Initialize starting position
  skyArcCurve.getPointAt(0.38, curAscPos);
  ascendingGroup.position.copy(curAscPos);

  return {
    group: rootGroup,
    pickables,
    setHoveredSunSlot(slotIndex) {
      hoveredSlot = slotIndex;
    },
    getAscendingSunPosition(out) {
      return out.copy(curAscPos);
    },
    getAscendingSunDirection(out) {
      return out.copy(curAscPos).normalize();
    },
    update(elapsed, dt, atmo, state, cameraPos) {
      // Update perched suns
      miniRingMat.emissive.copy(atmo.sunCorona);
      miniRingMat.emissiveIntensity = 1.2 + atmo.eclipseFactor * 0.9 + state.ascentPulse * 1.1;

      for (let i = 0; i < perchedVisuals.length; i++) {
        const pv = perchedVisuals[i];
        const sunId = state.perchedSunIds[i] ?? i + 1;
        const lore = SUN_LORE[sunId] ?? SUN_LORE[0];
        pv.pickProxy.userData.sunId = sunId;
        pv.pickProxy.userData.title = `${lore.nameVi} (${lore.titleCn})`;
        pv.pickProxy.userData.subtitle = `${lore.nameEn} · Nhấn để phóng lên quỹ đạo`;
        pv.pickProxy.userData.description = lore.description;

        const isHovered = hoveredSlot === i;
        pv.uniforms.uTime.value = elapsed;
        pv.uniforms.uCoreColor.value.copy(atmo.sunCore);
        pv.uniforms.uCoronaColor.value.copy(atmo.sunCorona);
        pv.uniforms.uOuterColor.value.copy(atmo.sunOuter);
        pv.uniforms.uEclipse.value = atmo.eclipseFactor;
        pv.uniforms.uHoverBoost.value = THREE.MathUtils.lerp(
          pv.uniforms.uHoverBoost.value as number,
          isHovered ? 1.0 : 0.0,
          Math.min(1, dt * 10),
        );

        // Gentle breath & levitation above branch
        pv.group.position.y = pv.basePos.y + Math.sin(elapsed * 1.45 + i * 1.2) * 0.24;
        const targetScale = isHovered ? 1.28 : 1.0 + Math.sin(elapsed * 2.1 + i) * 0.04;
        const nextScale = THREE.MathUtils.lerp(pv.sphere.scale.x, targetScale, Math.min(1, dt * 9));
        pv.sphere.scale.setScalar(nextScale);

        pv.haloMat.color.copy(atmo.sunCorona);
        const haloScale = (isHovered ? 7.4 : 5.8) * (1.0 - atmo.eclipseFactor * 0.36);
        pv.halo.scale.setScalar(haloScale + Math.sin(elapsed * 2.4 + i) * 0.28);
        pv.haloMat.opacity = 0.84 - atmo.eclipseFactor * 0.62;

        pv.runeRing.rotation.z += dt * (0.45 + (i % 3) * 0.14);
        pv.runeRing.rotation.x += dt * 0.18;
      }

      // Update trajectory arc visibility & color
      arcGroup.visible = state.showOrbitArc;
      arcUniforms.uTime.value = elapsed;
      arcUniforms.uColor.value.copy(atmo.oceanHighlight).lerp(atmo.sunCorona, 0.5);
      waypointMat.color.copy(atmo.oceanHighlight);

      // Update Ascending Sun + Sculpted 3D Golden Crow along sky arc
      const tArc = THREE.MathUtils.clamp(state.arcProgress, 0.01, 0.99);
      skyArcCurve.getPointAt(tArc, curAscPos);
      skyArcCurve.getTangentAt(tArc, curAscTan).normalize();

      ascendingGroup.position.copy(curAscPos);
      // Scale smoothly at very low horizon entry/exit
      const horizonPresence = THREE.MathUtils.smoothstep(tArc, 0.0, 0.08) * (1.0 - THREE.MathUtils.smoothstep(tArc, 0.92, 1.0));
      const ascScale = 0.72 + 0.34 * horizonPresence + state.ascentPulse * 0.24;
      ascSunMesh.scale.setScalar(ascScale);

      ascSunUniforms.uTime.value = elapsed;
      ascSunUniforms.uCoreColor.value.copy(atmo.sunCore);
      ascSunUniforms.uCoronaColor.value.copy(atmo.sunCorona);
      ascSunUniforms.uOuterColor.value.copy(atmo.sunOuter);
      ascSunUniforms.uEclipse.value = atmo.eclipseFactor;

      ascHaloMat.color.copy(atmo.sunCorona);
      ascHalo.scale.setScalar((11.6 + state.ascentPulse * 3.8) * (1.0 - atmo.eclipseFactor * 0.25));
      ascHaloMat.opacity = 0.92 - atmo.eclipseFactor * 0.56;

      // Orient & animate the Three-Legged Golden Crow — framed cleanly on the viewer-facing side of the sun from any 360° angle!
      dirToCam.subVectors(cameraPos, curAscPos).normalize();
      const crowOffsetDist = 2.05 * ascScale + 0.35;
      crowRig.group.position.copy(dirToCam).multiplyScalar(crowOffsetDist);
      crowLookTarget.copy(curAscPos).add(crowRig.group.position).add(curAscTan);
      crowRig.group.lookAt(crowLookTarget);

      // Graceful mythic wingbeats with soaring glides
      const wingBeat = Math.sin(elapsed * 4.8) * 0.46 + Math.sin(elapsed * 9.6) * 0.08;
      crowRig.leftWing.rotation.z = -wingBeat;
      crowRig.rightWing.rotation.z = wingBeat;
      crowRig.tailGroup.rotation.x = Math.sin(elapsed * 4.8 - 0.8) * 0.16;
      crowRig.uniforms.uEclipse.value = atmo.eclipseFactor;
      crowRig.uniforms.uRimColor.value.copy(atmo.sunCorona);

      // Update blazing comet fire ribbon trail in-place
      trailUniforms.uTime.value = elapsed;
      trailUniforms.uColorHead.value.copy(atmo.oceanHighlight);
      trailUniforms.uColorTail.value.copy(atmo.sunOuter);

      const trailSpan = 0.22 + state.ascentPulse * 0.08;
      for (let i = 0; i <= trailSegs; i++) {
        const u = i / trailSegs;
        const sampleT = Math.max(0.002, tArc - u * trailSpan);
        skyArcCurve.getPointAt(sampleT, trailPt);
        skyArcCurve.getTangentAt(sampleT, trailTan).normalize();

        // Cross tangent with worldUp to get graceful ribbon width perpendicular to arc
        trailSide.crossVectors(trailTan, worldUp);
        if (trailSide.lengthSq() < 0.001) trailSide.set(0, 0, 1);
        trailSide.normalize();

        const halfWidth = (1.15 - u * 0.96) * (1.0 + state.ascentPulse * 0.55) * horizonPresence;
        const flutter = Math.sin(u * 14.0 - elapsed * 6.0) * 0.18 * u;

        const idx = i * 6;
        trailPositions[idx] = trailPt.x + trailSide.x * halfWidth;
        trailPositions[idx + 1] = trailPt.y + trailSide.y * halfWidth + flutter;
        trailPositions[idx + 2] = trailPt.z + trailSide.z * halfWidth;

        trailPositions[idx + 3] = trailPt.x - trailSide.x * halfWidth;
        trailPositions[idx + 4] = trailPt.y - trailSide.y * halfWidth - flutter;
        trailPositions[idx + 5] = trailPt.z - trailSide.z * halfWidth;
      }
      trailPosAttr.needsUpdate = true;

      // Branch departure flare burst when Solar Ascent launches
      if (state.ascentPulse > 0.01) {
        const slot = perchedVisuals[state.lastLaunchedSlot] ?? perchedVisuals[0];
        burstRing.visible = true;
        burstRing.position.copy(slot.basePos);
        burstRing.rotation.set(elapsed * 2.0, elapsed * 1.4, 0);
        const expand = 1.0 + (1.0 - state.ascentPulse) * 6.5;
        burstRing.scale.setScalar(expand);
        burstMat.color.copy(atmo.sunCorona);
        burstMat.opacity = state.ascentPulse * 0.85;
      } else {
        burstRing.visible = false;
      }
    },
    dispose() {
      crowRig.dispose();
      for (const d of disposables) d.dispose();
    },
  };
}
