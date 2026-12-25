import * as THREE from "three";
import * as BufferGeometryUtils from "three/addons/utils/BufferGeometryUtils.js";
import type { AtmosphereLiveState } from "../config/atmospheres";
import type { ProceduralTexturePack } from "../textures/proceduralTextures";

export interface FusangTreeHandle {
  group: THREE.Group;
  perchPoints: THREE.Vector3[];
  update: (elapsed: number, atmo: AtmosphereLiveState) => void;
  dispose: () => void;
}

function makeSeededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

/**
 * Generates an organic tapered & fluted tube along a CatmullRomCurve3,
 * returning non-indexed BufferGeometry ready for BufferGeometryUtils.mergeGeometries.
 */
function buildTaperedFlutedTube(
  curve: THREE.CatmullRomCurve3,
  rStart: number,
  rEnd: number,
  tubularSegs: number,
  radialSegs: number,
  fluteAmp = 0.14,
  fluteFreq = 4,
  twistTurns = 1.2,
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const ringStride = radialSegs + 1;
  const vertCount = (tubularSegs + 1) * ringStride;
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices: number[] = [];

  const pt = new THREE.Vector3();
  const offset = new THREE.Vector3();

  let pIdx = 0;
  let uvIdx = 0;

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    curve.getPointAt(t, pt);

    // Smooth organic taper with slight flared root base
    const baseFlare = Math.pow(1 - t, 3.0) * 0.25;
    const radius = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(t, 0.85)) * (1 + baseFlare);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const twist = t * Math.PI * 2 * twistTurns;

    for (let j = 0; j <= radialSegs; j++) {
      const v = j / radialSegs;
      const theta = v * Math.PI * 2;
      const flute = 1.0 + fluteAmp * Math.sin(theta * fluteFreq + twist);
      const r = radius * flute;

      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      offset
        .set(0, 0, 0)
        .addScaledVector(N, cosT * r)
        .addScaledVector(B, sinT * r);

      positions[pIdx++] = pt.x + offset.x;
      positions[pIdx++] = pt.y + offset.y;
      positions[pIdx++] = pt.z + offset.z;

      uvs[uvIdx++] = v * 1.4;
      uvs[uvIdx++] = t * 2.4;
    }
  }

  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * ringStride + j;
      const b = (i + 1) * ringStride + j;
      const c = (i + 1) * ringStride + (j + 1);
      const d = i * ringStride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geom.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  const nonIndexed = geom.toNonIndexed();
  geom.dispose();
  return nonIndexed;
}

/**
 * Crossed cupped botanical tuft geometry (two intersecting gently curved quads)
 * so foliage has rich 3D volume from every orbit angle with zero flat billboard popping.
 */
function buildCrossedLeafTuftGeometry(): THREE.BufferGeometry {
  const p1 = new THREE.PlaneGeometry(1.58, 1.58, 2, 2);
  const pos1 = p1.attributes.position;
  for (let i = 0; i < pos1.count; i++) {
    const x = pos1.getX(i);
    const y = pos1.getY(i);
    // Gentle upward cup curvature
    pos1.setZ(i, -(x * x + y * y) * 0.16);
  }
  p1.computeVertexNormals();
  const g1 = p1.toNonIndexed();
  p1.dispose();

  const g2 = g1.clone();
  g2.rotateY(Math.PI * 0.5);

  const g3 = g1.clone();
  g3.rotateX(Math.PI * 0.42);
  g3.rotateZ(Math.PI * 0.25);
  g3.scale(0.88, 0.88, 0.88);

  const merged = BufferGeometryUtils.mergeGeometries([g1, g2, g3], false);
  g1.dispose();
  g2.dispose();
  g3.dispose();
  return merged;
}

function buildCentralRootIsland(rockMap: THREE.CanvasTexture): {
  group: THREE.Group;
  shrineGlowMat: THREE.MeshStandardMaterial;
  dispose: () => void;
} {
  const group = new THREE.Group();
  const rand = makeSeededRandom(20441);

  // Sculpted obsidian-basalt root mound emerging from the Tanggu whirlpool
  const moundGeom = new THREE.CylinderGeometry(4.8, 7.6, 3.6, 20, 6);
  const pos = moundGeom.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const a = Math.atan2(z, x);
    const rFactor = 0.88 + 0.2 * Math.sin(a * 5.0 + y * 0.7) + 0.1 * Math.cos(a * 9.0);
    pos.setXYZ(i, x * rFactor, y + (rand() - 0.5) * 0.28, z * rFactor);
  }
  moundGeom.computeVertexNormals();

  const rockMat = new THREE.MeshStandardMaterial({
    map: rockMap,
    color: new THREE.Color("#2b2626"),
    roughness: 0.88,
    metalness: 0.12,
  });
  const mound = new THREE.Mesh(moundGeom, rockMat);
  mound.position.y = 0.65;
  mound.receiveShadow = true;
  mound.castShadow = true;
  group.add(mound);

  // Carved terraced stone steps ascending into the front root shrine alcove
  const stoneParts: THREE.BufferGeometry[] = [];
  for (let s = 0; s < 9; s++) {
    const t = s / 8;
    const step = new THREE.BoxGeometry(2.5 - t * 0.7, 0.28, 0.65);
    step.translate(0, 0.32 + s * 0.3, 6.8 - s * 0.44);
    const ni = step.toNonIndexed();
    step.dispose();
    stoneParts.push(ni);
  }

  // Two carved stone gate pillars & curved arch lintel framing the glowing root sanctuary
  const leftPillar = new THREE.CylinderGeometry(0.16, 0.2, 2.5, 8);
  leftPillar.translate(-1.02, 4.0, 3.45);
  const rightPillar = new THREE.CylinderGeometry(0.16, 0.2, 2.5, 8);
  rightPillar.translate(1.02, 4.0, 3.45);
  const lintel = new THREE.BoxGeometry(2.9, 0.24, 0.42);
  lintel.translate(0, 5.25, 3.45);
  const upperLintel = new THREE.BoxGeometry(3.35, 0.18, 0.52);
  upperLintel.translate(0, 5.56, 3.45);

  for (const g of [leftPillar, rightPillar, lintel, upperLintel]) {
    stoneParts.push(g.toNonIndexed());
    g.dispose();
  }

  const mergedShrineStone = BufferGeometryUtils.mergeGeometries(stoneParts, false);
  for (const g of stoneParts) g.dispose();

  const shrineStoneMat = new THREE.MeshStandardMaterial({
    map: rockMap,
    color: new THREE.Color("#2e2623"),
    roughness: 0.84,
    metalness: 0.16,
  });
  const shrineStoneMesh = new THREE.Mesh(mergedShrineStone, shrineStoneMat);
  shrineStoneMesh.castShadow = true;
  shrineStoneMesh.receiveShadow = true;
  group.add(shrineStoneMesh);

  // Glowing golden sanctuary lantern portal & flanking brazier orbs (rich amber, controlled bloom)
  const shrineGlowMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#ffd280"),
    emissive: new THREE.Color("#f0821f"),
    emissiveIntensity: 1.25,
    roughness: 0.3,
  });

  const portalGeom = new THREE.PlaneGeometry(1.45, 2.15);
  const portal = new THREE.Mesh(portalGeom, shrineGlowMat);
  portal.position.set(0, 3.9, 3.22);
  group.add(portal);

  const lanternGeom = new THREE.SphereGeometry(0.17, 10, 8);
  const brazierOffsets: [number, number, number][] = [
    [-1.4, 1.5, 5.75],
    [1.4, 1.5, 5.75],
    [-1.18, 3.2, 4.0],
    [1.18, 3.2, 4.0],
    [0, 5.0, 3.65],
  ];
  for (const [bx, by, bz] of brazierOffsets) {
    const orb = new THREE.Mesh(lanternGeom, shrineGlowMat);
    orb.position.set(bx, by, bz);
    group.add(orb);
  }

  return {
    group,
    shrineGlowMat,
    dispose() {
      moundGeom.dispose();
      rockMat.dispose();
      mergedShrineStone.dispose();
      shrineStoneMat.dispose();
      portalGeom.dispose();
      lanternGeom.dispose();
      shrineGlowMat.dispose();
    },
  };
}

export function createFusangTree(textures: ProceduralTexturePack): FusangTreeHandle {
  const group = new THREE.Group();
  const rand = makeSeededRandom(161803);

  const rootIsland = buildCentralRootIsland(textures.rockMap);
  group.add(rootIsland.group);

  const woodGeoms: THREE.BufferGeometry[] = [];
  const canopyAnchors: { pos: THREE.Vector3; radius: number; tier: number }[] = [];

  // 1. Intertwined sculptural multi-strand ancient Fusang trunk (7 spiraling bronze-bark strands)
  const strandCount = 7;
  for (let i = 0; i < strandCount; i++) {
    const baseAngle = (i / strandCount) * Math.PI * 2;
    const spiralTwist = 1.15 + (i % 2) * 0.25;
    const pts: THREE.Vector3[] = [];
    for (let s = 0; s <= 6; s++) {
      const t = s / 6;
      const y = 1.2 + t * 12.6;
      // Wide root flare -> narrow sculpted waist -> dramatic upper crown flare
      const rEnvelope =
        t < 0.4
          ? THREE.MathUtils.lerp(2.75, 1.05, t / 0.4)
          : THREE.MathUtils.lerp(1.05, 2.35, (t - 0.4) / 0.6);
      const a = baseAngle + t * spiralTwist;
      const swayX = Math.sin(t * Math.PI * 1.15) * 0.65;
      const swayZ = Math.cos(t * Math.PI * 0.9) * 0.45 - 0.3;
      pts.push(new THREE.Vector3(Math.cos(a) * rEnvelope + swayX, y, Math.sin(a) * rEnvelope + swayZ));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    woodGeoms.push(buildTaperedFlutedTube(curve, 0.96, 0.46, 20, 7, 0.14, 4, 1.1));
  }

  // Central inner core column to keep the sculpted trunk dense & solid
  const coreCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.0, 0),
    new THREE.Vector3(0.45, 5.2, 0.2),
    new THREE.Vector3(-0.35, 9.6, -0.15),
    new THREE.Vector3(0.15, 13.8, 0.1),
  ]);
  woodGeoms.push(buildTaperedFlutedTube(coreCurve, 2.35, 1.25, 16, 8, 0.12, 5, 0.8));

  // 2. Twenty sprawling gnarled roots plunging down into the glowing Tanggu vortex sea
  const rootCount = 20;
  for (let i = 0; i < rootCount; i++) {
    const a = (i / rootCount) * Math.PI * 2 + (rand() - 0.5) * 0.18;
    // Leave a clean majestic opening for the front stone staircase around +Z (a ~ PI/2)
    const distFromFront = Math.abs(Math.atan2(Math.sin(a - Math.PI * 0.5), Math.cos(a - Math.PI * 0.5)));
    if (distFromFront < 0.36) continue;

    const reach = 5.4 + rand() * 3.8;
    const midR = reach * 0.52;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(a) * 1.8, 3.6 + rand() * 1.5, Math.sin(a) * 1.8),
      new THREE.Vector3(
        Math.cos(a + 0.12) * midR,
        2.1 + rand() * 1.1,
        Math.sin(a + 0.12) * midR,
      ),
      new THREE.Vector3(
        Math.cos(a - 0.08) * (reach * 0.84),
        0.75 + rand() * 0.4,
        Math.sin(a - 0.08) * (reach * 0.84),
      ),
      new THREE.Vector3(Math.cos(a) * (reach + 0.8), -1.85, Math.sin(a) * (reach + 0.8)),
    ]);
    woodGeoms.push(buildTaperedFlutedTube(curve, 0.72 + rand() * 0.22, 0.16, 12, 6, 0.16, 3, 0.6));
  }

  // 3. Spreading tiered mythic umbrella boughs (3 iconic canopy tiers)
  const branchTiers = [
    { count: 8, startY: 9.8, endY: 12.2, reachMin: 11.2, reachMax: 15.2, rStart: 0.72, tier: 0 },
    { count: 7, startY: 12.2, endY: 16.0, reachMin: 8.8, reachMax: 12.4, rStart: 0.58, tier: 1 },
    { count: 5, startY: 14.0, endY: 19.6, reachMin: 4.5, reachMax: 7.8, rStart: 0.48, tier: 2 },
  ];

  for (const cfg of branchTiers) {
    for (let i = 0; i < cfg.count; i++) {
      const a = (i / cfg.count) * Math.PI * 2 + cfg.tier * 0.48 + (rand() - 0.5) * 0.22;
      const reach = cfg.reachMin + rand() * (cfg.reachMax - cfg.reachMin);
      const endY = cfg.endY + (rand() - 0.5) * 1.6;
      const bendA = a + (rand() - 0.5) * 0.34;

      // Tuck branch origin cleanly inside central trunk column so zero seam or end-cap shows
      const p0 = new THREE.Vector3(Math.cos(a) * 0.22, cfg.startY - 0.65, Math.sin(a) * 0.22);
      const p1 = new THREE.Vector3(Math.cos(bendA) * reach * 0.4, cfg.startY + (endY - cfg.startY) * 0.62 + 0.6, Math.sin(bendA) * reach * 0.4);
      const p2 = new THREE.Vector3(Math.cos(a) * reach * 0.78, endY + 0.45, Math.sin(a) * reach * 0.78);
      const p3 = new THREE.Vector3(Math.cos(a) * reach, endY - 0.35 + (cfg.tier === 2 ? 0.9 : 0), Math.sin(a) * reach);

      const mainCurve = new THREE.CatmullRomCurve3([p0, p1, p2, p3]);
      woodGeoms.push(buildTaperedFlutedTube(mainCurve, cfg.rStart * 1.12, 0.14, 14, 6, 0.12, 3, 0.7));

      // Record foliage anchors along outer 65% of each main bough
      canopyAnchors.push({ pos: p2.clone(), radius: 3.1 + (2 - cfg.tier) * 0.45, tier: cfg.tier });
      canopyAnchors.push({ pos: p3.clone(), radius: 2.8 + (2 - cfg.tier) * 0.35, tier: cfg.tier });

      // Two sweeping secondary sub-branches forking sideways from each primary bough
      for (let sub = -1; sub <= 1; sub += 2) {
        const forkStart = mainCurve.getPointAt(0.48 + rand() * 0.18);
        const subAngle = a + sub * (0.42 + rand() * 0.25);
        const subLen = 3.2 + rand() * 2.6;
        const forkMid = forkStart
          .clone()
          .add(new THREE.Vector3(Math.cos(subAngle) * subLen * 0.55, 0.85 + rand() * 0.7, Math.sin(subAngle) * subLen * 0.55));
        const forkEnd = forkStart
          .clone()
          .add(new THREE.Vector3(Math.cos(subAngle) * subLen, 0.55 + rand() * 1.2, Math.sin(subAngle) * subLen));

        const subCurve = new THREE.CatmullRomCurve3([forkStart, forkMid, forkEnd]);
        woodGeoms.push(buildTaperedFlutedTube(subCurve, cfg.rStart * 0.46, 0.08, 8, 5, 0.08, 3, 0.4));
        canopyAnchors.push({ pos: forkEnd.clone(), radius: 2.45 + rand() * 0.6, tier: cfg.tier });
      }
    }
  }

  // Crown apex pad
  canopyAnchors.push({ pos: new THREE.Vector3(0, 20.1, 0), radius: 3.9, tier: 2 });

  const mergedWoodGeom = BufferGeometryUtils.mergeGeometries(woodGeoms, false);
  for (const g of woodGeoms) g.dispose();

  const barkMaterial = new THREE.MeshStandardMaterial({
    map: textures.barkMap,
    bumpMap: textures.barkBump,
    bumpScale: 0.26,
    color: new THREE.Color("#b88252"),
    roughness: 0.68,
    metalness: 0.22,
    emissive: new THREE.Color("#451f08"),
    emissiveIntensity: 0.32,
  });

  const trunkMesh = new THREE.Mesh(mergedWoodGeom, barkMaterial);
  trunkMesh.castShadow = true;
  trunkMesh.receiveShadow = true;
  group.add(trunkMesh);

  // 4. Nine sculptural perch points positioned boldly on outer/upper canopy silhouettes
  // Guaranteed foliage pockets around each sun ensure all 9 shine vividly like jewels in every mood!
  const perchPoints: THREE.Vector3[] = [
    new THREE.Vector3(0.0, 21.8, 3.2),       // Crown apex jewel
    new THREE.Vector3(-8.8, 19.2, 6.2),      // Upper-left crown silhouette
    new THREE.Vector3(8.5, 19.4, 6.0),       // Upper-right crown silhouette
    new THREE.Vector3(-14.6, 14.2, 5.4),     // Far-left outer branch tip
    new THREE.Vector3(14.5, 14.4, 5.2),      // Far-right outer branch tip
    new THREE.Vector3(-5.8, 14.8, 10.6),     // Front-left mid bough
    new THREE.Vector3(6.2, 14.2, 10.8),      // Front-right mid bough
    new THREE.Vector3(-7.6, 17.0, -9.2),     // Back-left outer bough
    new THREE.Vector3(7.9, 16.5, -8.9),      // Back-right outer bough
  ];

  // 5. Multi-layered Painterly Foliage Canopy (InstancedMesh with wind-sway shader injection!)
  const tuftGeom = buildCrossedLeafTuftGeometry();
  const foliageUniforms = {
    uTime: { value: 0 },
    uFoliageTint: { value: new THREE.Color("#ffffff") },
    uWarmth: { value: 0.24 },
  };

  const foliageMat = new THREE.MeshStandardMaterial({
    map: textures.leafClusterMap,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
    roughness: 0.72,
    metalness: 0.06,
    emissive: new THREE.Color("#4a220c"),
    emissiveIntensity: 0.22,
  });

  foliageMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = foliageUniforms.uTime;
    shader.uniforms.uFoliageTint = foliageUniforms.uFoliageTint;
    shader.uniforms.uWarmth = foliageUniforms.uWarmth;

    shader.vertexShader =
      `uniform float uTime;\n` +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
        #include <begin_vertex>
        vec4 instPos = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float swayPhase = instPos.x * 0.35 + instPos.z * 0.28 + instPos.y * 0.22;
        float breeze = sin(uTime * 1.15 + swayPhase) * 0.16 + cos(uTime * 1.85 + swayPhase * 1.7) * 0.06;
        transformed.x += breeze * (position.y * 0.35 + 0.5);
        transformed.z += cos(uTime * 1.05 + swayPhase) * 0.11;
        `,
      );

    shader.fragmentShader =
      `uniform vec3 uFoliageTint;\nuniform float uWarmth;\n` +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
        #include <color_fragment>
        diffuseColor.rgb *= uFoliageTint;
        `,
      ).replace(
        "#include <emissivemap_fragment>",
        `
        #include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * uWarmth;
        `,
      );
  };
  foliageMat.customProgramCacheKey = () => "fusang-foliage-v1";

  // Build rich multi-hued mineral-pigment botanical foliage tufts distributed across all branch pads
  const placements: { pos: THREE.Vector3; rot: THREE.Euler; scale: number; color: THREE.Color }[] = [];
  const paletteEmerald = [
    new THREE.Color("#114f41"),
    new THREE.Color("#1a6b58"),
    new THREE.Color("#258268"),
    new THREE.Color("#15453d"),
  ];
  const paletteAutumn = [
    new THREE.Color("#d98b24"),
    new THREE.Color("#cf651d"),
    new THREE.Color("#c23e18"),
    new THREE.Color("#9c1f14"),
    new THREE.Color("#e8af38"),
  ];
  const warmSunGlow = new THREE.Color("#ffc954");

  for (const anchor of canopyAnchors) {
    const tuftsPerPad = anchor.tier === 0 ? 48 : anchor.tier === 1 ? 44 : 40;
    for (let k = 0; k < tuftsPerPad; k++) {
      // Flattened oblate pad distribution (iconic layered bonsai/shan-shui cloud foliage tiers!)
      const u = rand();
      const v = rand();
      const theta = u * Math.PI * 2;
      const dist = Math.pow(v, 0.56) * anchor.radius;
      const dy = (rand() - 0.38) * (anchor.radius * 0.42);

      const p = new THREE.Vector3(
        anchor.pos.x + Math.cos(theta) * dist,
        anchor.pos.y + dy,
        anchor.pos.z + Math.sin(theta) * dist,
      );

      // Keep a crisp visual pocket around all 9 perched Suns so foliage never blocks them!
      let minSunDist = 999;
      for (const sp of perchPoints) {
        const d = p.distanceTo(sp);
        if (d < minSunDist) minSunDist = d;
      }
      if (minSunDist < 2.25) continue;

      // Signature rich multi-hue painterly mix: emerald/jade pockets woven with autumn gold & vermilion
      const radialFrac = Math.min(1, Math.hypot(p.x, p.z) / 15.0);
      const useWarm = rand() < 0.54 + radialFrac * 0.22 || minSunDist < 4.2;
      const basePool = useWarm ? paletteAutumn : paletteEmerald;
      const col = basePool[Math.floor(rand() * basePool.length)].clone();

      // Warm backlit halo near perched suns
      const sunInfluence = THREE.MathUtils.clamp(1 - (minSunDist - 2.2) / 3.4, 0, 1);
      if (sunInfluence > 0) {
        col.lerp(warmSunGlow, sunInfluence * 0.52);
      }
      // Stronger vertical ambient-occlusion contrast for lush depth
      const shadeMul = 0.58 + (dy / (anchor.radius * 0.42) + 0.5) * 0.54;
      col.multiplyScalar(THREE.MathUtils.clamp(shadeMul, 0.52, 1.18));

      placements.push({
        pos: p,
        rot: new THREE.Euler((rand() - 0.5) * 0.55, rand() * Math.PI * 2, (rand() - 0.5) * 0.55),
        scale: 0.74 + rand() * 0.62,
        color: col,
      });
    }
  }

  const foliageMesh = new THREE.InstancedMesh(tuftGeom, foliageMat, placements.length);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < placements.length; i++) {
    const item = placements[i];
    dummy.position.copy(item.pos);
    dummy.rotation.copy(item.rot);
    dummy.scale.setScalar(item.scale);
    dummy.updateMatrix();
    foliageMesh.setMatrixAt(i, dummy.matrix);
    foliageMesh.setColorAt(i, item.color);
  }
  foliageMesh.instanceMatrix.needsUpdate = true;
  if (foliageMesh.instanceColor) foliageMesh.instanceColor.needsUpdate = true;
  foliageMesh.receiveShadow = true;
  group.add(foliageMesh);

  return {
    group,
    perchPoints,
    update(elapsed, atmo) {
      foliageUniforms.uTime.value = elapsed;
      foliageUniforms.uFoliageTint.value.copy(atmo.foliageTint);
      foliageUniforms.uWarmth.value = atmo.foliageWarmth;
      rootIsland.shrineGlowMat.emissiveIntensity = atmo.lanternEmissive * 0.92;
      barkMaterial.emissiveIntensity = 0.14 + atmo.eclipseFactor * 0.24;
    },
    dispose() {
      rootIsland.dispose();
      mergedWoodGeom.dispose();
      barkMaterial.dispose();
      tuftGeom.dispose();
      foliageMat.dispose();
      foliageMesh.dispose();
    },
  };
}
