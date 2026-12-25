import "./style.css";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ATMOSPHERES, type AtmosphereId } from "./config/atmospheres";
import { SUN_LORE } from "./config/suns";
import { CameraDirector } from "./systems/cameraController";
import { WorldInteractor } from "./systems/interaction";
import { MythicSoundscape } from "./systems/soundscape";
import { WorldStateManager } from "./systems/worldState";
import { createProceduralTextures } from "./textures/proceduralTextures";
import { createMythicHud } from "./ui/hud";
import { createArmillaryRings } from "./world/armillaryRings";
import { createFloatingPagodas } from "./world/floatingPagodas";
import { createFusangTree } from "./world/fusangTree";
import { createSkyAndEnvironment } from "./world/skyAndEnvironment";
import { createTangguOcean } from "./world/tangguOcean";
import { createTenSunsSystem } from "./world/tenSunsSystem";

async function bootstrap(): Promise<void> {
  const canvasRoot = document.getElementById("canvas-root");
  const hudRoot = document.getElementById("hud-root");
  const loadingVeil = document.getElementById("loading-veil");
  if (!canvasRoot || !hudRoot) {
    throw new Error("Missing root mount elements.");
  }

  // 1. Renderer setup (Three.js r186 best practices)
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.14;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  canvasRoot.appendChild(renderer.domElement);

  // 2. Scene, Fog & IBL Environment for burnished bronze/gold reflections
  const scene = new THREE.Scene();
  const initialPalette = ATMOSPHERES.dawn;
  const fog = new THREE.FogExp2(initialPalette.fogColor, initialPalette.fogDensity);
  scene.fog = fog;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTex = pmrem.fromScene(roomEnv, 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.62;
  roomEnv.dispose();
  pmrem.dispose();

  // 3. Camera & OrbitControls
  const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.4, 480);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enablePan = true;
  controls.panSpeed = 0.65;

  // 4. Dynamic Lighting Rig
  const keyLight = new THREE.DirectionalLight(initialPalette.keyLightColor, initialPalette.keyLightIntensity);
  keyLight.position.set(16, 32, 18);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.left = -26;
  keyLight.shadow.camera.right = 26;
  keyLight.shadow.camera.top = 28;
  keyLight.shadow.camera.bottom = -10;
  keyLight.shadow.camera.near = 4;
  keyLight.shadow.camera.far = 90;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.03;

  const hemiLight = new THREE.HemisphereLight(
    initialPalette.hemiSkyColor,
    initialPalette.hemiGroundColor,
    initialPalette.hemiIntensity,
  );

  // Physically scaled candela point light radiating from inside the ancient Fusang heart & root shrine
  const coreLight = new THREE.PointLight(
    initialPalette.coreLightColor,
    initialPalette.coreLightIntensity,
    46,
    2,
  );
  coreLight.position.set(0, 11.5, 2.5);

  const rimLight = new THREE.DirectionalLight(initialPalette.rimLightColor, initialPalette.rimLightIntensity);
  rimLight.position.set(-22, 16, -24);

  scene.add(keyLight, hemiLight, coreLight, rimLight);

  // 5. Post-Processing Pipeline (HalfFloat HDR target -> RenderPass -> UnrealBloomPass -> OutputPass)
  // Avoid MSAA samples on HalfFloatType to prevent black frames / incomplete FBOs on embedded ANGLE drivers
  const initW = Math.max(window.innerWidth, 1);
  const initH = Math.max(window.innerHeight, 1);
  const renderTarget = new THREE.WebGLRenderTarget(initW, initH, {
    type: THREE.HalfFloatType,
  });
  const composer = new EffectComposer(renderer, renderTarget);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(initW, initH);

  const renderPass = new RenderPass(scene, camera);
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(initW, initH),
    initialPalette.bloomStrength,
    0.58,
    initialPalette.bloomThreshold,
  );
  const outputPass = new OutputPass();
  composer.addPass(renderPass);
  composer.addPass(bloomPass);
  composer.addPass(outputPass);

  // 6. Procedural Textures & World Construction
  const textures = createProceduralTextures();
  const state = new WorldStateManager("dawn");

  const skyEnv = createSkyAndEnvironment(textures);
  const ocean = createTangguOcean();
  const fusangTree = createFusangTree(textures);
  const pagodas = createFloatingPagodas(textures);
  const armillary = createArmillaryRings(textures);
  const tenSuns = createTenSunsSystem(fusangTree.perchPoints, textures);

  scene.add(
    skyEnv.group,
    ocean.mesh,
    fusangTree.group,
    pagodas.group,
    armillary.group,
    tenSuns.group,
  );

  // 7. Audio, Camera Director, HUD & Direct 3D Raycasting Interaction
  const soundscape = new MythicSoundscape();

  let hudRef: ReturnType<typeof createMythicHud> | null = null;
  const cameraDirector = new CameraDirector(camera, controls, (presetId) => {
    hudRef?.syncCameraPreset(presetId);
  });

  const triggerAscent = (preferredSunId?: number) => {
    state.triggerSolarAscent(preferredSunId);
    soundscape.playSolarAscentChime();
    hudRef?.pulseAscentButton();
    const lore = SUN_LORE[state.activeSunId] ?? SUN_LORE[0];
    hudRef?.syncActiveSun(state.activeSunId);
    hudRef?.showLore(
      `SOLAR ASCENT · KIM Ô XUẤT THẾ (${state.activeSunId + 1}/10)`,
      `${lore.nameVi} — ${lore.titleCn}`,
      lore.description,
    );
  };

  const selectAtmosphere = (id: AtmosphereId) => {
    state.setAtmosphere(id);
    soundscape.setAtmosphere(id);
    hudRef?.syncAtmosphere(id);
  };

  const hud = createMythicHud(hudRoot, state, {
    onSelectAtmosphere: selectAtmosphere,
    onSelectCameraPreset: (presetId) => cameraDirector.selectPreset(presetId),
    onTriggerSolarAscent: () => triggerAscent(),
    onToggleAudio: () => soundscape.toggle(),
    onToggleAutoOrbit: () => {
      state.autoOrbit = !state.autoOrbit;
      return state.autoOrbit;
    },
    onUpdateSettings: (partial) => {
      if (partial.orbitSpeed !== undefined) state.orbitSpeed = partial.orbitSpeed;
      if (partial.flightSpeed !== undefined) state.flightSpeed = partial.flightSpeed;
      if (partial.bloomMultiplier !== undefined) state.bloomMultiplier = partial.bloomMultiplier;
      if (partial.showOrbitArc !== undefined) state.showOrbitArc = partial.showOrbitArc;
    },
    onToggleFullscreen: () => {
      if (!document.fullscreenElement) {
        void document.documentElement.requestFullscreen?.();
      } else {
        void document.exitFullscreen?.();
      }
    },
  });
  hudRef = hud;

  // Keep HUD synced when automatic cycle launches the next sun
  state.subscribe({
    onSolarAscent: (activeSunId) => {
      hud.syncActiveSun(activeSunId);
    },
  });

  const allPickables = [...tenSuns.pickables, ...pagodas.pickables];
  const interactor = new WorldInteractor(renderer.domElement, camera, allPickables, {
    onHover: (entity, x, y) => {
      tenSuns.setHoveredSunSlot(entity?.kind === "sun" ? (entity.slotIndex ?? null) : null);
      hud.setHoverTooltip(entity, x, y);
    },
    onSelectSun: (sunId) => {
      triggerAscent(sunId);
    },
    onSelectPagoda: (entity) => {
      cameraDirector.focusOnWorldPoint(entity.worldPosition, 9.5);
      hud.showLore("TIÊN ĐÌNH PHÙ TANG", `${entity.title} · ${entity.subtitle}`, entity.description);
    },
  });

  // 8. Pre-compile shaders before first frame to prevent stutter, then lift loading veil
  await renderer.compileAsync(scene, camera);
  if (loadingVeil) {
    loadingVeil.classList.add("is-hidden");
  }

  // Expose lightweight runtime inspection handle
  (window as unknown as Record<string, unknown>).__FUSANG_WORLD__ = {
    setAtmosphere: selectAtmosphere,
    triggerSolarAscent: triggerAscent,
    selectCameraPreset: (id: "overview" | "shrines" | "armillary" | "crow") =>
      cameraDirector.selectPreset(id),
    getSnapshot: () => ({
      atmosphere: state.targetAtmosphere,
      activeSunId: state.activeSunId,
      arcProgress: state.arcProgress,
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
    }),
  };

  // 9. Zero-allocation Animation Loop driven by THREE.Timer
  const timer = new THREE.Timer();
  timer.connect(document);

  const ascSunPos = new THREE.Vector3();
  const ascSunDir = new THREE.Vector3();

  const onResize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (w <= 0 || h <= 0) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
  };
  window.addEventListener("resize", onResize);

  renderer.setAnimationLoop(() => {
    timer.update();
    const dt = Math.min(timer.getDelta(), 0.1);
    const elapsed = timer.getElapsed();

    state.update(dt);
    const atmo = state.atmosphere;

    // Update Ten Suns & Golden Crow first so lighting & ocean specular track live crow position
    tenSuns.update(elapsed, dt, atmo, state, camera.position);
    tenSuns.getAscendingSunPosition(ascSunPos);
    tenSuns.getAscendingSunDirection(ascSunDir);

    // Sync scene atmosphere, lighting & post-processing smoothly
    fog.color.copy(atmo.fogColor);
    fog.density = atmo.fogDensity;
    renderer.toneMappingExposure = atmo.exposure;

    keyLight.color.copy(atmo.keyLightColor);
    keyLight.intensity = atmo.keyLightIntensity + state.ascentPulse * 0.9;
    keyLight.position.set(ascSunPos.x * 0.85, Math.max(16, ascSunPos.y * 1.15), ascSunPos.z * 0.85 + 14);

    hemiLight.color.copy(atmo.hemiSkyColor);
    hemiLight.groundColor.copy(atmo.hemiGroundColor);
    hemiLight.intensity = atmo.hemiIntensity;

    coreLight.color.copy(atmo.coreLightColor);
    coreLight.intensity = atmo.coreLightIntensity + Math.sin(elapsed * 2.3) * 28 + state.ascentPulse * 140;

    rimLight.color.copy(atmo.rimLightColor);
    rimLight.intensity = atmo.rimLightIntensity;

    bloomPass.strength = (atmo.bloomStrength + state.ascentPulse * 0.25) * state.bloomMultiplier;
    bloomPass.threshold = atmo.bloomThreshold;

    // Update world subsystems
    skyEnv.update(elapsed, dt, atmo, ascSunDir);
    ocean.update(elapsed, atmo, ascSunPos, state.ascentPulse);
    fusangTree.update(elapsed, atmo);
    pagodas.update(elapsed, atmo);
    armillary.update(elapsed, dt, atmo, state.ascentPulse);
    cameraDirector.update(dt, ascSunPos, state.autoOrbit, state.orbitSpeed);

    composer.render();
  });

  // Clean disposal on page teardown
  window.addEventListener("beforeunload", () => {
    window.removeEventListener("resize", onResize);
    renderer.setAnimationLoop(null);
    timer.dispose();
    interactor.dispose();
    cameraDirector.dispose();
    soundscape.dispose();
    hud.dispose();
    skyEnv.dispose();
    ocean.dispose();
    fusangTree.dispose();
    pagodas.dispose();
    armillary.dispose();
    tenSuns.dispose();
    textures.dispose();
    envTex.dispose();
    composer.dispose();
    renderTarget.dispose();
    renderer.dispose();
  });
}

void bootstrap();
