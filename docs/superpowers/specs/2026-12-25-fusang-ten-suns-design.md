# Fusang & The Ten Suns (Phù Tang & Thập Nhật) — Design Spec

## Intent & Vision
Build a museum-grade interactive 3D mythic world in the browser inspired by the ancient myth of **Fusang and the Ten Suns (Phù Tang & Thập Nhật)**. Combine the layered East-Asian *shan-shui* environmental depth (sculptural Fusang tree, multi-hued foliage, misty karst mountains, floating lantern pagodas, swirling Tanggu whirlpool, 3 dramatic lighting moods) with sleek, luminous rotating celestial armillary rings and an animated Golden Crow (*Kim Ô*) soaring along a glowing orbital arc.

## Approved Approaches & Tech Choices
- **Approach Selected:** Modular **Vite + TypeScript + Three.js (`WebGLRenderer` + `EffectComposer`)** with 100% procedural high-craft geometry, Canvas2D procedural PBR/painterly textures, custom GLSL shaders, and synthesized WebAudio ambient soundscape.
  - *Why:* Zero external binary asset dependencies (instant deterministic load, zero broken URLs), crisp artistic control over the 3 real-time atmosphere transitions and eclipse morph shader, smooth 60 FPS via instancing/merging, and clean testable state/math modules via Vitest.
  - *Alternatives Rejected:* Single monolithic HTML file (hard to maintain/test shaders and procedural builders); pre-baked static GLB models (cannot dynamically sculpt multi-strand roots, wind-swayed foliage colors, or custom eclipse shaders cleanly without heavy external assets).

## Core Experience & Features
1. **Centerpiece — Ancient Fusang Sacred Tree & Tanggu Vortex Sea**
   - Multi-strand twisting sculpted bronze-barked trunk with sprawling aerial roots descending into a central obsidian pedestal with a glowing carved root shrine and stone steps.
   - Wide dome canopy of layered painterly foliage tufts (`InstancedMesh`) in emerald jade, celadon, burnished gold, cinnabar orange, and imperial vermilion with gentle wind sway and backlit warm glow near perched suns.
   - Custom GLSL **Tanggu Vortex Ocean** with concentric spiral ripples, animated water normals, sun-path reflections, and glowing spiral energy veins.
2. **Celestial Armillary Rings & Ten Suns + Three-Legged Golden Crow**
   - 4 nested antique bronze-gold armillary rings with procedural engraved graduations/runes rotating smoothly around the canopy.
   - 10 named mythic suns: 9 perched across the canopy branches (each with solar plasma shader, eclipse morph support, corona halo, mini rune ring, hover reticle, click-to-launch) + 1 ascending along a sweeping celestial trajectory arc.
   - Sculpted animated 3D **Three-Legged Golden Crow (Kim Ô)** inside the ascending solar orb with beating wings, glowing comet ribbon trail, floating waypoint rings, and rising embers.
   - **Solar Ascent** trigger (button, `Space`, or clicking any perched sun) launches a chosen sun along the sky arc while returning the previous sun to its branch.
3. **Surrounding Shan-Shui World**
   - 5 multi-tiered floating East-Asian pagodas on mossy floating rocks with curved eaves, crimson pillars, and glowing warm lantern windows (clickable to inspect).
   - 360° encircling misty *shan-shui* karst peaks with atmospheric height-mist shader.
   - Layered drifting procedural cloud sea + custom procedural sky dome (dawn glow, blood eclipse clouds, twinkling starry constellations + meteor streaks) + ambient floating sun-motes/sparks.
4. **3 Real-Time Atmospheres (Smooth Transition)**
   - `dawn` — **Dawn of Tanggu** (warm golden-amber dawn, lavender-indigo zenith, teal-aqua glowing ocean).
   - `eclipse` — **Solar Eclipse Solstice** (crimson blood sky, fiery scarlet whirlpool, all 10 suns morph into black-core solar eclipses with blazing corona rings and radiant Golden Crow silhouette).
   - `starry` — **Mythic Starry Tide** (deep celestial indigo night, twinkling starfield & meteors, bioluminescent cyan vortex ripples, warm lantern contrast).
5. **Interactive Controls, Camera & Procedural Spatial Audio**
   - Full 360° damped `OrbitControls` + 4 cinematic camera presets (`Overview`, `Root Shrines & Pagodas`, `Armillary Canopy`, `Follow Golden Crow`) that yield immediately on manual user drag/zoom.
   - Minimal mythic glassmorphic HUD (title + red chop-seal `扶桑`, atmosphere selector, camera viewpoint diamonds, `Solar Ascent` button, subtle audio/orbit/tune/fullscreen/hide-HUD toggles, hover tooltip & lore card).
   - Procedural WebAudio engine (ambient wind, rhythmic vortex swell, pentatonic chimes, deep bronze temple bell on ascent/mood shift; muted until user enables to respect browser autoplay policies).

## Global Constraints
- Target `three` (modern r186+ conventions): use `THREE.Timer`, `PCFShadowMap`, `renderer.setAnimationLoop`, `EffectComposer` + `UnrealBloomPass` + `OutputPass`, `ACESFilmicToneMapping`, `#include <tonemapping_fragment>` and `#include <colorspace_fragment>` in custom GLSL shaders.
- Pixel ratio capped at `Math.min(window.devicePixelRatio, 2)`.
- Zero per-frame heap allocations inside hot animation loops; raycasting restricted to explicit pickable proxy lists on layer 1.
- Full clean responsiveness on window resize and zero console/WebGL errors.
- Language: Refined bilingual aesthetic (English mythic titles matching the reference video + Vietnamese labels/lore subtitles for the user).
