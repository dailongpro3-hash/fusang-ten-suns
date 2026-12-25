import * as THREE from "three";
import type { AtmosphereLiveState } from "../config/atmospheres";
import type { ProceduralTexturePack } from "../textures/proceduralTextures";

export interface ArmillaryRingsHandle {
  group: THREE.Group;
  update: (elapsed: number, dt: number, atmo: AtmosphereLiveState, ascentPulse: number) => void;
  dispose: () => void;
}

interface RingDef {
  radius: number;
  bandHeight: number;
  thickness: number;
  tiltX: number;
  tiltZ: number;
  spinSpeed: number;
  precessSpeed: number;
  claspCount: number;
  pearlCount: number;
}

const RING_DEFS: readonly RingDef[] = [
  {
    radius: 12.6,
    bandHeight: 0.42,
    thickness: 0.14,
    tiltX: 0.32,
    tiltZ: -0.28,
    spinSpeed: 0.12,
    precessSpeed: 0.045,
    claspCount: 4,
    pearlCount: 2,
  },
  {
    radius: 14.5,
    bandHeight: 0.56,
    thickness: 0.16,
    tiltX: -0.44,
    tiltZ: 0.36,
    spinSpeed: -0.09,
    precessSpeed: -0.032,
    claspCount: 6,
    pearlCount: 3,
  },
  {
    radius: 16.5,
    bandHeight: 0.44,
    thickness: 0.15,
    tiltX: 0.72,
    tiltZ: 0.22,
    spinSpeed: 0.072,
    precessSpeed: 0.026,
    claspCount: 8,
    pearlCount: 3,
  },
  {
    radius: 18.6,
    bandHeight: 0.36,
    thickness: 0.13,
    tiltX: 1.38,
    tiltZ: -0.14,
    spinSpeed: -0.052,
    precessSpeed: 0.018,
    claspCount: 8,
    pearlCount: 4,
  },
];

export function createArmillaryRings(textures: ProceduralTexturePack): ArmillaryRingsHandle {
  const rootGroup = new THREE.Group();
  rootGroup.position.set(0, 14.1, 0);

  const disposables: { dispose: () => void }[] = [];

  const brassBandMat = new THREE.MeshStandardMaterial({
    map: textures.brassMap,
    roughnessMap: textures.brassRoughness,
    emissiveMap: textures.brassEmissive,
    color: new THREE.Color("#d4a24e"),
    emissive: new THREE.Color("#e89b32"),
    emissiveIntensity: 0.42,
    metalness: 0.88,
    roughness: 0.34,
    side: THREE.DoubleSide,
  });

  const rimRailMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#d9aa57"),
    metalness: 0.9,
    roughness: 0.28,
    emissive: new THREE.Color("#4f2f0a"),
    emissiveIntensity: 0.16,
  });

  const pearlMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#fff0c4"),
    emissive: new THREE.Color("#ffad3b"),
    emissiveIntensity: 1.55,
    roughness: 0.18,
    metalness: 0.2,
  });

  disposables.push(brassBandMat, rimRailMat, pearlMat);

  const claspGeom = new THREE.OctahedronGeometry(0.32, 0);
  const pointerGeom = new THREE.ConeGeometry(0.11, 0.72, 4);
  const pearlGeom = new THREE.SphereGeometry(0.22, 12, 10);
  disposables.push(claspGeom, pointerGeom, pearlGeom);

  const ringPivots: {
    outerPivot: THREE.Group;
    innerSpin: THREE.Group;
    def: RingDef;
    phase: number;
  }[] = [];

  for (let idx = 0; idx < RING_DEFS.length; idx++) {
    const def = RING_DEFS[idx];
    const outerPivot = new THREE.Group();
    outerPivot.rotation.set(def.tiltX, idx * 0.85, def.tiltZ);

    const innerSpin = new THREE.Group();
    outerPivot.add(innerSpin);

    // Wide cylindrical astrolabe band carrying engraved celestial runes & ticks
    const bandGeom = new THREE.CylinderGeometry(def.radius, def.radius, def.bandHeight, 96, 1, true);
    disposables.push(bandGeom);
    const bandMesh = new THREE.Mesh(bandGeom, brassBandMat);
    innerSpin.add(bandMesh);

    // Twin sculpted upper & lower torus molding rails for metallic silhouette highlights
    const railGeom = new THREE.TorusGeometry(def.radius, def.thickness * 0.55, 10, 96);
    railGeom.rotateX(Math.PI / 2);
    disposables.push(railGeom);

    const topRail = new THREE.Mesh(railGeom, rimRailMat);
    topRail.position.y = def.bandHeight * 0.5;
    const botRail = new THREE.Mesh(railGeom, rimRailMat);
    botRail.position.y = -def.bandHeight * 0.5;
    innerSpin.add(topRail, botRail);

    // Subtle slender inner companion halo wire
    const wireGeom = new THREE.TorusGeometry(def.radius - 0.52, 0.032, 6, 84);
    wireGeom.rotateX(Math.PI / 2);
    disposables.push(wireGeom);
    const wireMesh = new THREE.Mesh(wireGeom, rimRailMat);
    innerSpin.add(wireMesh);

    // Ornate diamond clasps & inward celestial pointers spaced symmetrically around the ring
    for (let c = 0; c < def.claspCount; c++) {
      const a = (c / def.claspCount) * Math.PI * 2;
      const cx = Math.cos(a) * def.radius;
      const cz = Math.sin(a) * def.radius;

      const clasp = new THREE.Mesh(claspGeom, rimRailMat);
      clasp.position.set(cx, 0, cz);
      clasp.scale.set(0.75, 1.35, 0.75);
      innerSpin.add(clasp);

      const pointer = new THREE.Mesh(pointerGeom, rimRailMat);
      pointer.position.set(Math.cos(a) * (def.radius - 0.55), 0, Math.sin(a) * (def.radius - 0.55));
      pointer.rotation.z = Math.PI / 2;
      pointer.rotation.y = -a;
      innerSpin.add(pointer);
    }

    // Orbiting luminous celestial pearls riding along the outer edge of each ring
    for (let p = 0; p < def.pearlCount; p++) {
      const pa = (p / def.pearlCount) * Math.PI * 2 + 0.4;
      const pearl = new THREE.Mesh(pearlGeom, pearlMat);
      pearl.position.set(Math.cos(pa) * (def.radius + 0.36), 0, Math.sin(pa) * (def.radius + 0.36));
      innerSpin.add(pearl);
    }

    rootGroup.add(outerPivot);
    ringPivots.push({ outerPivot, innerSpin, def, phase: idx * 1.3 });
  }

  return {
    group: rootGroup,
    update(elapsed, dt, atmo, ascentPulse) {
      const speedBoost = 1.0 + ascentPulse * 3.2;

      // Rune & pearl glow intensifies dynamically with Solar Ascent, Eclipse, and Starry Tide
      brassBandMat.emissive.copy(atmo.sunCorona);
      brassBandMat.emissiveIntensity =
        0.34 + atmo.starIntensity * 0.28 + atmo.eclipseFactor * 0.34 + ascentPulse * 1.05;
      pearlMat.emissive.copy(atmo.oceanHighlight);
      pearlMat.emissiveIntensity = 1.35 + ascentPulse * 1.4 + atmo.starIntensity * 0.45;

      for (const r of ringPivots) {
        r.innerSpin.rotation.y += r.def.spinSpeed * dt * speedBoost;
        r.outerPivot.rotation.y += r.def.precessSpeed * dt * (1 + ascentPulse * 1.4);
        r.outerPivot.rotation.x = r.def.tiltX + Math.sin(elapsed * 0.22 + r.phase) * 0.05;
      }
    },
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}
