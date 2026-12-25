import * as THREE from "three";
import type { AtmosphereLiveState } from "../config/atmospheres";
import { PAGODA_CONFIGS, type PagodaLoreEntry } from "../config/suns";
import type { ProceduralTexturePack } from "../textures/proceduralTextures";

export interface FloatingPagodaInstance {
  config: PagodaLoreEntry;
  group: THREE.Group;
  baseY: number;
  baseAngle: number;
  pickProxy: THREE.Mesh;
}

export interface FloatingPagodasHandle {
  group: THREE.Group;
  pagodas: FloatingPagodaInstance[];
  pickables: THREE.Object3D[];
  update: (elapsed: number, atmo: AtmosphereLiveState) => void;
  dispose: () => void;
}

function createCurvedPagodaRoofGeometry(outerRadius: number, height: number): THREE.LatheGeometry {
  // Concave sweeping Chinese pagoda eave profile with upturned rim tip
  const profile = [
    new THREE.Vector2(0.01, height),
    new THREE.Vector2(outerRadius * 0.24, height * 0.72),
    new THREE.Vector2(outerRadius * 0.56, height * 0.36),
    new THREE.Vector2(outerRadius * 0.86, height * 0.1),
    new THREE.Vector2(outerRadius * 1.0, height * 0.16), // graceful upturned eave tip
    new THREE.Vector2(outerRadius * 0.94, 0.0),
    new THREE.Vector2(outerRadius * 0.45, height * 0.04),
  ];
  return new THREE.LatheGeometry(profile, 8);
}

function createFloatingRockGeometry(radius: number, depth: number, seed: number): THREE.BufferGeometry {
  const geom = new THREE.ConeGeometry(radius, depth, 9, 5);
  // Flip upside down so flat moss plateau is on top and craggy pinnacle tapers downward
  geom.rotateX(Math.PI);
  const pos = geom.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const a = Math.atan2(z, x);
    const isTop = y > depth * 0.38;
    const jag = isTop
      ? 0.95 + 0.08 * Math.sin(a * 4 + seed)
      : 0.78 + 0.34 * Math.sin(a * 3 + seed + y * 0.8) + 0.15 * Math.cos(a * 6 - y);
    pos.setXYZ(i, x * jag, y, z * jag);
  }
  geom.translate(0, -depth * 0.5, 0);
  geom.computeVertexNormals();
  return geom;
}

export function createFloatingPagodas(textures: ProceduralTexturePack): FloatingPagodasHandle {
  const rootGroup = new THREE.Group();
  const pagodas: FloatingPagodaInstance[] = [];
  const pickables: THREE.Object3D[] = [];
  const disposables: { dispose: () => void }[] = [];

  // Shared materials across all 5 floating pagodas
  const rockMat = new THREE.MeshStandardMaterial({
    map: textures.rockMap,
    color: new THREE.Color("#3b444c"),
    roughness: 0.88,
    metalness: 0.1,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#2a3742"),
    roughness: 0.42,
    metalness: 0.48,
    emissive: new THREE.Color("#1f160c"),
    emissiveIntensity: 0.25,
  });
  const timberMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#6e1f19"),
    roughness: 0.62,
    metalness: 0.16,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#e8bd68"),
    roughness: 0.28,
    metalness: 0.84,
    emissive: new THREE.Color("#6b4412"),
    emissiveIntensity: 0.35,
  });
  const windowMat = new THREE.MeshStandardMaterial({
    map: textures.lanternWindowMap,
    emissiveMap: textures.lanternWindowMap,
    color: new THREE.Color("#f5c878"),
    emissive: new THREE.Color("#ed8c24"),
    emissiveIntensity: 1.25,
    roughness: 0.35,
  });
  const mistMat = new THREE.MeshBasicMaterial({
    map: textures.cloudPuffMap,
    color: new THREE.Color("#ffdba3"),
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const pickMat = new THREE.MeshBasicMaterial({ visible: false });

  disposables.push(rockMat, roofMat, timberMat, goldTrimMat, windowMat, mistMat, pickMat);

  const lanternSphereGeom = new THREE.SphereGeometry(0.11, 8, 6);
  const mistRingGeom = new THREE.PlaneGeometry(5.6, 5.6);
  mistRingGeom.rotateX(-Math.PI / 2);
  const spireGeom = new THREE.ConeGeometry(0.14, 1.05, 8);
  const spireOrbGeom = new THREE.SphereGeometry(0.16, 10, 8);
  disposables.push(lanternSphereGeom, mistRingGeom, spireGeom, spireOrbGeom);

  for (const cfg of PAGODA_CONFIGS) {
    const pGroup = new THREE.Group();

    // Floating craggy basalt island pedestal
    const rockGeom = createFloatingRockGeometry(2.15, 3.2, cfg.id * 7.3 + 1.1);
    disposables.push(rockGeom);
    const rockMesh = new THREE.Mesh(rockGeom, rockMat);
    rockMesh.castShadow = true;
    rockMesh.receiveShadow = true;
    pGroup.add(rockMesh);

    // Soft glowing cloud mist cushion hugging underside of the floating rock
    const mistMesh = new THREE.Mesh(mistRingGeom, mistMat);
    mistMesh.position.y = -1.65;
    pGroup.add(mistMesh);

    // Carved stone foundation terrace
    const baseGeom = new THREE.CylinderGeometry(1.55, 1.72, 0.36, 8);
    disposables.push(baseGeom);
    const baseMesh = new THREE.Mesh(baseGeom, rockMat);
    baseMesh.position.y = 0.18;
    pGroup.add(baseMesh);

    // Build tiered pagoda floors with upturned concave eaves & glowing rice-paper lattice windows
    let cursorY = 0.36;
    for (let tier = 0; tier < cfg.tiers; tier++) {
      const shrink = Math.pow(0.77, tier);
      const wallRadius = 1.18 * shrink;
      const wallHeight = 1.08 * (tier === 0 ? 1.1 : 0.92);
      const roofRadius = 1.98 * shrink;
      const roofHeight = 0.72 * shrink;

      // Illuminated lantern core chamber
      const coreGeom = new THREE.CylinderGeometry(wallRadius * 0.88, wallRadius * 0.9, wallHeight, 8);
      disposables.push(coreGeom);
      const coreMesh = new THREE.Mesh(coreGeom, windowMat);
      coreMesh.position.y = cursorY + wallHeight * 0.5;
      pGroup.add(coreMesh);

      // Eight exterior crimson-lacquered gallery columns
      const colGeom = new THREE.CylinderGeometry(0.055 * shrink, 0.065 * shrink, wallHeight, 6);
      disposables.push(colGeom);
      for (let c = 0; c < 8; c++) {
        const ca = (c / 8) * Math.PI * 2 + Math.PI / 8;
        const col = new THREE.Mesh(colGeom, timberMat);
        col.position.set(
          Math.cos(ca) * wallRadius * 1.04,
          cursorY + wallHeight * 0.5,
          Math.sin(ca) * wallRadius * 1.04,
        );
        pGroup.add(col);
      }

      // Upturned curved octagonal eave roof
      const roofGeom = createCurvedPagodaRoofGeometry(roofRadius, roofHeight);
      disposables.push(roofGeom);
      const roofMesh = new THREE.Mesh(roofGeom, roofMat);
      roofMesh.position.y = cursorY + wallHeight - 0.06;
      roofMesh.castShadow = true;
      pGroup.add(roofMesh);

      // Gilded rim accent ring under the eave
      const trimGeom = new THREE.TorusGeometry(roofRadius * 0.96, 0.035 * shrink, 6, 8);
      trimGeom.rotateX(Math.PI / 2);
      disposables.push(trimGeom);
      const trimMesh = new THREE.Mesh(trimGeom, goldTrimMat);
      trimMesh.position.y = cursorY + wallHeight + 0.05;
      pGroup.add(trimMesh);

      // Hanging glowing palace lanterns on lower tiers
      if (tier === 0) {
        for (let l = 0; l < 4; l++) {
          const la = (l / 4) * Math.PI * 2 + Math.PI / 4;
          const lantern = new THREE.Mesh(lanternSphereGeom, windowMat);
          lantern.position.set(
            Math.cos(la) * roofRadius * 0.92,
            cursorY + wallHeight - 0.22,
            Math.sin(la) * roofRadius * 0.92,
          );
          pGroup.add(lantern);
        }
      }

      cursorY += wallHeight + roofHeight * 0.62;
    }

    // Golden spire & lotus pearl crowning the pagoda roof
    const spire = new THREE.Mesh(spireGeom, goldTrimMat);
    spire.position.y = cursorY + 0.42;
    const orb = new THREE.Mesh(spireOrbGeom, windowMat);
    orb.position.y = cursorY + 0.96;
    pGroup.add(spire, orb);

    // Invisible layer-1 pick proxy for clean raycasting
    const pickGeom = new THREE.SphereGeometry(2.6, 12, 10);
    disposables.push(pickGeom);
    const pickProxy = new THREE.Mesh(pickGeom, pickMat);
    pickProxy.position.y = cursorY * 0.45;
    pickProxy.layers.set(1); // pick-only proxy
    pickProxy.userData = {
      kind: "pagoda",
      id: cfg.id,
      title: `${cfg.nameVi}`,
      subtitle: cfg.nameEn,
      description: cfg.description,
      inspectTarget: pGroup,
    };
    pGroup.add(pickProxy);
    pickables.push(pickProxy);

    pGroup.scale.setScalar(cfg.scale);
    pGroup.position.set(
      Math.cos(cfg.angle) * cfg.radius,
      cfg.elevation,
      Math.sin(cfg.angle) * cfg.radius,
    );
    pGroup.lookAt(0, cfg.elevation, 0);

    rootGroup.add(pGroup);
    pagodas.push({
      config: cfg,
      group: pGroup,
      baseY: cfg.elevation,
      baseAngle: cfg.angle,
      pickProxy,
    });
  }

  return {
    group: rootGroup,
    pagodas,
    pickables,
    update(elapsed, atmo) {
      windowMat.emissiveIntensity = atmo.lanternEmissive;
      mistMat.color.copy(atmo.cloudLight);

      for (const p of pagodas) {
        const phase = p.config.id * 1.45;
        const slowAngle = p.baseAngle + Math.sin(elapsed * 0.08 + phase) * 0.045;
        p.group.position.x = Math.cos(slowAngle) * p.config.radius;
        p.group.position.z = Math.sin(slowAngle) * p.config.radius;
        p.group.position.y = p.baseY + Math.sin(elapsed * 0.72 + phase) * 0.42;
        p.group.rotation.y = -slowAngle + Math.PI * 0.5 + Math.sin(elapsed * 0.25 + phase) * 0.08;
      }
    },
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}
