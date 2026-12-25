# Fusang & The Ten Suns Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a visually rich, 60 FPS interactive 3D mythic web world of Fusang and the Ten Suns in Vite + TypeScript + Three.js with 3 real-time atmospheres, Solar Ascent animation, clickable suns/pagodas, cinematic cameras, and procedural WebAudio.

**Architecture:** Clean modular TypeScript architecture under `src/` separating deterministic domain state/configs (`src/config/`), procedural Canvas2D texture generators (`src/textures/`), GLSL shaders & world builders (`src/world/`), camera/interaction/audio controllers (`src/systems/`), and the minimal mythic HUD (`src/ui/`), composed by `src/main.ts`.

**Tech Stack:** Vite, TypeScript, Three.js (`three`, `EffectComposer`, `UnrealBloomPass`, `OutputPass`, `OrbitControls`), Vitest.

**Spec:** `docs/superpowers/specs/2026-12-25-fusang-ten-suns-design.md`

## Global Constraints
- Use modern Three.js conventions (`THREE.Timer`, `PCFShadowMap`, `renderer.setAnimationLoop`, `ACESFilmicToneMapping`, `EffectComposer` + `OutputPass`).
- All custom GLSL `ShaderMaterial` fragment shaders include `#include <tonemapping_fragment>` and `#include <colorspace_fragment>` (unless intentionally additive/HDR for bloom).
- Cap pixel ratio to `Math.min(window.devicePixelRatio, 2)`.
- Zero per-frame allocations inside `animate()` hot paths; raycast only explicit pickable lists on layer 1.
- Pure state/atmosphere/camera/ascent math is covered by Vitest unit tests before full browser visual verification.

## Review Focus
- Rapid atmosphere switching mid-transition (must smoothly blend from current interpolated state without snapping or NaN).
- Triggering Solar Ascent repeatedly while an ascent transition is already underway (must swap cleanly without losing a sun or leaving 0/2 suns on the arc).
- User manually dragging/scrolling during a cinematic camera preset glide or Golden Crow follow mode (must immediately yield camera control without fighting the user).
- Clicking vs dragging on the 3D canvas (dragging to orbit over a sun or pagoda must NOT falsely trigger a click/launch).
- Window resize & WebAudio initialization before/after user gesture (composer + camera must resize cleanly; AudioContext must never throw when suspended or unavailable).

---

### Task 1: Project Scaffold, Configs, and Core Domain State (TDD)

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/style.css`
- Create: `src/config/atmospheres.ts`
- Create: `src/config/suns.ts`
- Create: `src/systems/worldState.ts`
- Test: `src/systems/__tests__/worldState.test.ts`

**Interfaces:**
- Produces: `AtmosphereId` (`"dawn" | "eclipse" | "starry"`), `ATMOSPHERES`, `lerpAtmosphereState()`, `SUN_LORE` (10 mythic suns), `CAMERA_PRESETS` (4 viewpoints), `WorldStateManager` (manages atmosphere blending, active/roosted suns, solar ascent progress, orbit/flight speeds, bloom multiplier, HUD visibility).

- [ ] **Step 1:** Initialize Vite + TypeScript + Three.js + Vitest project files and install dependencies via `npm.cmd install`.
- [ ] **Step 2:** Write Vitest tests in `src/systems/__tests__/worldState.test.ts` covering atmosphere blending (including rapid mid-transition switching), Solar Ascent launching specific suns and rapid re-triggers, and sun slot conservation (always 9 perched + 1 ascending).
- [ ] **Step 3:** Implement `src/config/atmospheres.ts`, `src/config/suns.ts`, and `src/systems/worldState.ts` to pass all tests.
- [ ] **Step 4:** Run `npx.cmd vitest run` and verify PASS.

---

### Task 2: Procedural PBR & Painterly Texture Generators

**Files:**
- Create: `src/textures/proceduralTextures.ts`

**Interfaces:**
- Produces: `createProceduralTextures()` returning `{ barkMap, barkBump, leafClusterMap, brassMap, brassRoughness, brassEmissive, cloudPuffMap, glowRadialMap, lanternWindowMap, rockMap }` with proper `SRGBColorSpace` / `NoColorSpace`, wrapping, and mipmaps, plus a `dispose()` helper.

- [ ] **Step 1:** Implement rich Canvas2D generators: ancient grooved golden-bronze tree bark + bump, painterly layered mulberry/maple botanical leaf cluster with alpha, engraved antique Chinese bronze armillary strip with degree ticks & solar glyph runes, soft organic cloud puff, radial corona glow, warm lattice pagoda lantern window, and mossy karst rock texture.

---

### Task 3: Atmospheric Sky Dome, Shan-Shui Mountains, Cloud Sea & Tanggu Vortex Ocean

**Files:**
- Create: `src/world/skyAndEnvironment.ts`
- Create: `src/world/tangguOcean.ts`

**Interfaces:**
- Consumes: `AtmosphereBlendState` from `src/config/atmospheres.ts`, `cloudPuffMap` & `rockMap` from `src/textures/proceduralTextures.ts`.
- Produces: `createSkyAndEnvironment(textures)` → `{ group, update(elapsed, dt, atmo, sunDir), dispose }`; `createTangguOcean()` → `{ mesh, update(elapsed, atmo, sunPos), dispose }`.

- [ ] **Step 1:** Implement `src/world/skyAndEnvironment.ts`: custom GLSL procedural sky dome (horizon-to-zenith gradient, sunlit cloud bands, twinkling stars + shooting star streaks in Starry Tide), 360° two-ring Guilin karst mountain spires with atmospheric ink-mist shader, drifting multi-layer volumetric-style cloud sea billboards, and ambient rising sun-mote / ember / starlight particle field.
- [ ] **Step 2:** Implement `src/world/tangguOcean.ts`: custom GLSL concentric spiral whirlpool ocean shader with animated spiral ridges, foam veins, specular sun-path glints tracking the ascending Golden Crow, root eddy glow, and horizon mist fade.

---

### Task 4: Ancient Fusang Sacred Tree, Foliage Canopy, Root Shrine & Floating Pagodas

**Files:**
- Create: `src/world/fusangTree.ts`
- Create: `src/world/floatingPagodas.ts`

**Interfaces:**
- Consumes: textures from `src/textures/proceduralTextures.ts`, `SUN_LORE` perch coordinates.
- Produces: `createFusangTree(textures)` → `{ group, perchPoints: THREE.Vector3[], update(elapsed, atmo, activePerchIndex), dispose }`; `createFloatingPagodas(textures)` → `{ group, pagodas, pickables, update(elapsed, atmo), dispose }`.

- [ ] **Step 1:** Implement `src/world/fusangTree.ts`: tapered fluted custom tube builder for 6 intertwined twisting trunk strands, 18 sprawling gnarled roots gripping a central obsidian island, carved glowing root shrine gate + stone stairs, 24 primary/secondary spreading branches + twigs, and ~2,800 instanced multi-hued painterly foliage tufts (emerald, celadon, amber gold, cinnabar, vermilion) with wind sway and subtle solar backlighting. Export exact 9 canopy perch anchors for the perched suns.
- [ ] **Step 2:** Implement `src/world/floatingPagodas.ts`: 5 multi-tiered floating East-Asian pagodas on rocky sky islands with upturned curved eaves, crimson pillars, warm glowing lattice lantern windows, golden spire finials, wispy cloud rings underneath, gentle floating motion, and layer-1 pick proxies.

---

### Task 5: Celestial Armillary Rings, Ten Suns & Animated Golden Crow (Kim Ô)

**Files:**
- Create: `src/world/armillaryRings.ts`
- Create: `src/world/tenSunsSystem.ts`

**Interfaces:**
- Consumes: `SUN_LORE`, `perchPoints` from `fusangTree`, textures, `WorldStateManager`.
- Produces: `createArmillaryRings(textures)` → `{ group, update(elapsed, dt, atmo, ascentPulse), dispose }`; `createTenSunsSystem(perchPoints, textures)` → `{ group, pickables, getAscendingSunPosition(out), getCrowLookTarget(out), update(elapsed, dt, atmo, state), dispose }`.

- [ ] **Step 1:** Implement `src/world/armillaryRings.ts`: 4 nested sculpted antique brass/gold armillary rings with beveled profiles, engraved runes, ornate clasps, orbiting star beads, and harmonic rotation accelerated gently on Solar Ascent.
- [ ] **Step 2:** Implement `src/world/tenSunsSystem.ts`: custom GLSL Solar Plasma + Eclipse Morph shader (smooth black-hole eclipse + blazing corona transition), 9 perched suns with rotating rune halos + corona sprites + pick proxies, sculpted 3D animated Three-Legged Golden Crow (beating feathered wings, tail plumes, 3 talons) framed inside the ascending sun, luminous curved sky trajectory ribbon + floating celestial waypoint rings + dynamic fire-comet ribbon trail & spark particles.

---

### Task 6: Camera Controller, Raycaster Interaction, WebAudio Soundscape & Mythic HUD

**Files:**
- Create: `src/systems/cameraController.ts`
- Create: `src/systems/interaction.ts`
- Create: `src/systems/soundscape.ts`
- Create: `src/ui/hud.ts`
- Create: `src/main.ts`
- Test: `src/systems/__tests__/cameraController.test.ts`

**Interfaces:**
- Consumes: all world modules and `WorldStateManager`.
- Produces: full interactive application mounted to `#app`.

- [ ] **Step 1:** Write unit tests in `src/systems/__tests__/cameraController.test.ts` verifying preset glide damping, immediate release on user drag/wheel, and follow-crow target tracking.
- [ ] **Step 2:** Implement `cameraController.ts`, `interaction.ts` (drag-threshold click vs orbit guard, hover reticle & tooltip, click sun to launch, click pagoda to inspect), `soundscape.ts` (WebAudio synthesized wind, swirling sea swell, pentatonic chimes, bronze temple bell), and `hud.ts` (museum-grade East-Asian glassmorphic HUD + keyboard shortcuts `1/2/3`, `Space`, `H`, `R`).
- [ ] **Step 3:** Implement `src/main.ts` wiring `WebGLRenderer`, `EffectComposer` (`RenderPass` + `UnrealBloomPass` + `OutputPass`), dynamic lighting rig, `THREE.Timer`, resize handler, and `renderer.setAnimationLoop`.

---

### Task 7: Verification, Production Build & Live Visual Inspection

- [ ] **Step 1:** Run `npx.cmd vitest run` and `npm.cmd run build` (TypeScript + Vite production bundle) — verify zero errors.
- [ ] **Step 2:** Launch Vite dev server and open in the live browser to visually inspect all 3 atmospheres (`Dawn of Tanggu`, `Solar Eclipse Solstice`, `Mythic Starry Tide`), Solar Ascent launch, camera presets, and HUD legibility; fix any visual or console issues until genuinely frame-worthy.
