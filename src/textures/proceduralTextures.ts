import * as THREE from "three";

export interface ProceduralTexturePack {
  barkMap: THREE.CanvasTexture;
  barkBump: THREE.CanvasTexture;
  leafClusterMap: THREE.CanvasTexture;
  brassMap: THREE.CanvasTexture;
  brassRoughness: THREE.CanvasTexture;
  brassEmissive: THREE.CanvasTexture;
  cloudPuffMap: THREE.CanvasTexture;
  glowRadialMap: THREE.CanvasTexture;
  lanternWindowMap: THREE.CanvasTexture;
  rockMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeSeededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function createCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not create 2D canvas context for procedural textures.");
  }
  return [canvas, ctx];
}

function createBarkTextures(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const w = 512;
  const h = 512;
  const [cCol, ctxCol] = createCanvas(w, h);
  const [cBmp, ctxBmp] = createCanvas(w, h);
  const rand = makeSeededRandom(10821);

  // Rich antique bronze-umber wood base
  ctxCol.fillStyle = "#3a2214";
  ctxCol.fillRect(0, 0, w, h);
  ctxBmp.fillStyle = "#666666";
  ctxBmp.fillRect(0, 0, w, h);

  // Deep vertical bark furrows + golden bronze grain highlights
  for (let i = 0; i < 160; i++) {
    const x = rand() * w;
    const width = 2 + rand() * 9;
    const sway = (rand() - 0.5) * 18;
    const isHighlight = rand() > 0.42;

    const gradCol = ctxCol.createLinearGradient(x - width, 0, x + width, 0);
    if (isHighlight) {
      gradCol.addColorStop(0, "rgba(38, 20, 10, 0)");
      gradCol.addColorStop(0.35, "rgba(128, 76, 36, 0.55)");
      gradCol.addColorStop(0.55, "rgba(196, 132, 62, 0.48)");
      gradCol.addColorStop(1, "rgba(38, 20, 10, 0)");
    } else {
      gradCol.addColorStop(0, "rgba(16, 9, 6, 0)");
      gradCol.addColorStop(0.5, "rgba(18, 9, 5, 0.78)");
      gradCol.addColorStop(1, "rgba(16, 9, 6, 0)");
    }

    ctxCol.strokeStyle = gradCol;
    ctxCol.lineWidth = width;
    ctxCol.beginPath();
    ctxCol.moveTo(x, -20);
    ctxCol.bezierCurveTo(x + sway, h * 0.33, x - sway, h * 0.66, x, h + 20);
    ctxCol.stroke();

    // Wrap seam horizontally
    if (x < 30 || x > w - 30) {
      const ox = x < 30 ? x + w : x - w;
      ctxCol.beginPath();
      ctxCol.moveTo(ox, -20);
      ctxCol.bezierCurveTo(ox + sway, h * 0.33, ox - sway, h * 0.66, ox, h + 20);
      ctxCol.stroke();
    }

    ctxBmp.strokeStyle = isHighlight ? "rgba(235, 235, 235, 0.38)" : "rgba(20, 20, 20, 0.55)";
    ctxBmp.lineWidth = width * 0.9;
    ctxBmp.beginPath();
    ctxBmp.moveTo(x, -20);
    ctxBmp.bezierCurveTo(x + sway, h * 0.33, x - sway, h * 0.66, x, h + 20);
    ctxBmp.stroke();
  }

  // Luminous golden resin sap veins weaving subtly along the ancient wood
  for (let i = 0; i < 36; i++) {
    const x = rand() * w;
    const sway = (rand() - 0.5) * 26;
    ctxCol.strokeStyle = "rgba(238, 178, 88, 0.28)";
    ctxCol.lineWidth = 1 + rand() * 2.2;
    ctxCol.beginPath();
    ctxCol.moveTo(x, 0);
    ctxCol.bezierCurveTo(x + sway, h * 0.35, x - sway, h * 0.7, x, h);
    ctxCol.stroke();
  }

  const map = new THREE.CanvasTexture(cCol);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 5);

  const bump = new THREE.CanvasTexture(cBmp);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(2, 5);

  return { map, bump };
}

function createLeafClusterTexture(): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = createCanvas(size, size);
  const rand = makeSeededRandom(44903);
  const cx = size * 0.5;
  const cy = size * 0.5;

  ctx.clearRect(0, 0, size, size);

  // Subtle shadowed core silhouette so clusters look full & painterly from afar
  const coreGrad = ctx.createRadialGradient(cx, cy, 18, cx, cy, 165);
  coreGrad.addColorStop(0, "rgba(170, 165, 155, 0.88)");
  coreGrad.addColorStop(0.55, "rgba(190, 186, 180, 0.52)");
  coreGrad.addColorStop(1, "rgba(190, 186, 180, 0)");
  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 165, 0, Math.PI * 2);
  ctx.fill();

  // Draw 54 layered botanical pointed leaves radiating organically
  const leafCount = 54;
  for (let i = 0; i < leafCount; i++) {
    const layer = i / leafCount; // 0 = inner darker leaves, 1 = outer bright sunlit tips
    const angle = (i * 2.39996) + (rand() - 0.5) * 0.35; // golden angle phyllotaxis
    const radius = 26 + Math.pow(layer, 0.78) * 145;
    const lx = cx + Math.cos(angle) * radius;
    const ly = cy + Math.sin(angle) * radius;
    const leafLen = 42 + rand() * 34 * (1.15 - layer * 0.35);
    const leafWid = leafLen * (0.42 + rand() * 0.16);
    const rot = angle + (rand() - 0.5) * 0.65;

    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);

    // Grayscale shading (white = sunlit tips, mid-gray = shaded interior) so instanceColor tints cleanly!
    const shade = Math.round(145 + layer * 105 + (rand() - 0.5) * 18);
    const tipShade = Math.min(255, shade + 28);
    const grad = ctx.createLinearGradient(-leafLen * 0.3, 0, leafLen * 0.75, 0);
    grad.addColorStop(0, `rgb(${Math.max(85, shade - 42)}, ${Math.max(82, shade - 45)}, ${Math.max(78, shade - 48)})`);
    grad.addColorStop(0.65, `rgb(${shade}, ${shade}, ${shade})`);
    grad.addColorStop(1, `rgb(${tipShade}, ${tipShade}, ${tipShade})`);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-leafLen * 0.32, 0);
    ctx.bezierCurveTo(-leafLen * 0.05, -leafWid, leafLen * 0.45, -leafWid * 0.75, leafLen * 0.75, 0);
    ctx.bezierCurveTo(leafLen * 0.45, leafWid * 0.75, -leafLen * 0.05, leafWid, -leafLen * 0.32, 0);
    ctx.closePath();
    ctx.fill();

    // Fine central vein highlight
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.14 + layer * 0.16})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-leafLen * 0.24, 0);
    ctx.lineTo(leafLen * 0.56, 0);
    ctx.stroke();

    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  return tex;
}

function createBrassArmillaryTextures(): {
  map: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
  emissive: THREE.CanvasTexture;
} {
  const w = 1024;
  const h = 256;
  const [cCol, ctxCol] = createCanvas(w, h);
  const [cRough, ctxRough] = createCanvas(w, h);
  const [cEmis, ctxEmis] = createCanvas(w, h);

  // Antique burnished bronze-gold base
  const bg = ctxCol.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, "#7c5827");
  bg.addColorStop(0.16, "#d9a954");
  bg.addColorStop(0.5, "#b78338");
  bg.addColorStop(0.84, "#dfb15e");
  bg.addColorStop(1, "#6b491f");
  ctxCol.fillStyle = bg;
  ctxCol.fillRect(0, 0, w, h);

  // Roughness base (smooth polished rims, slightly rougher patina center)
  ctxRough.fillStyle = "#4d4d4d";
  ctxRough.fillRect(0, 0, w, h);
  ctxRough.fillStyle = "#2b2b2b";
  ctxRough.fillRect(0, 0, w, 34);
  ctxRough.fillRect(0, h - 34, w, 34);

  // Emissive black base
  ctxEmis.fillStyle = "#000000";
  ctxEmis.fillRect(0, 0, w, h);

  // Brushed horizontal metal micro-lines
  for (let y = 0; y < h; y += 3) {
    ctxCol.fillStyle = y % 6 === 0 ? "rgba(255, 232, 178, 0.08)" : "rgba(42, 24, 10, 0.09)";
    ctxCol.fillRect(0, y, w, 1);
  }

  // Engraved recessed double tracks
  ctxCol.strokeStyle = "#472c12";
  ctxCol.lineWidth = 5;
  ctxCol.beginPath();
  ctxCol.moveTo(0, 42);
  ctxCol.lineTo(w, 42);
  ctxCol.moveTo(0, h - 42);
  ctxCol.lineTo(w, h - 42);
  ctxCol.stroke();

  // Astronomical degree graduation ticks
  const tickCount = 128;
  for (let i = 0; i < tickCount; i++) {
    const x = (i / tickCount) * w;
    const isMajor = i % 8 === 0;
    const len = isMajor ? 28 : 14;
    ctxCol.strokeStyle = isMajor ? "#fff0c4" : "#5c3b19";
    ctxCol.lineWidth = isMajor ? 3 : 1.5;
    ctxCol.beginPath();
    ctxCol.moveTo(x, 44);
    ctxCol.lineTo(x, 44 + len);
    ctxCol.moveTo(x, h - 44);
    ctxCol.lineTo(x, h - 44 - len);
    ctxCol.stroke();

    if (isMajor) {
      ctxEmis.strokeStyle = "#ffd37a";
      ctxEmis.lineWidth = 2.5;
      ctxEmis.beginPath();
      ctxEmis.moveTo(x, 44);
      ctxEmis.lineTo(x, 44 + len);
      ctxEmis.moveTo(x, h - 44);
      ctxEmis.lineTo(x, h - 44 - len);
      ctxEmis.stroke();
    }
  }

  // Etched glowing mythic celestial glyphs along center band
  const glyphs = ["扶", "桑", "十", "日", "金", "烏", "湯", "谷", "羲", "和", "天", "陽", "星", "辰", "東", "明"];
  ctxCol.font = 'bold 54px "Noto Serif", Georgia, serif';
  ctxCol.textAlign = "center";
  ctxCol.textBaseline = "middle";
  ctxEmis.font = ctxCol.font;
  ctxEmis.textAlign = "center";
  ctxEmis.textBaseline = "middle";

  for (let i = 0; i < glyphs.length; i++) {
    const gx = ((i + 0.5) / glyphs.length) * w;
    // Recessed dark groove
    ctxCol.fillStyle = "rgba(46, 25, 10, 0.72)";
    ctxCol.fillText(glyphs[i], gx + 2, h * 0.5 + 2);
    // Warm sunlit gold infill
    ctxCol.fillStyle = "#ffe9b0";
    ctxCol.fillText(glyphs[i], gx, h * 0.5);
    // Subtle glowing emissive rune
    ctxEmis.fillStyle = "#ffb94d";
    ctxEmis.fillText(glyphs[i], gx, h * 0.5);

    // Ornate diamond separator
    const dx = (i / glyphs.length) * w;
    ctxCol.fillStyle = "#fff1c7";
    ctxCol.beginPath();
    ctxCol.moveTo(dx, h * 0.5 - 12);
    ctxCol.lineTo(dx + 8, h * 0.5);
    ctxCol.lineTo(dx, h * 0.5 + 12);
    ctxCol.lineTo(dx - 8, h * 0.5);
    ctxCol.closePath();
    ctxCol.fill();
  }

  const map = new THREE.CanvasTexture(cCol);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(4, 1);

  const roughness = new THREE.CanvasTexture(cRough);
  roughness.wrapS = roughness.wrapT = THREE.RepeatWrapping;
  roughness.repeat.set(4, 1);

  const emissive = new THREE.CanvasTexture(cEmis);
  emissive.colorSpace = THREE.SRGBColorSpace;
  emissive.wrapS = emissive.wrapT = THREE.RepeatWrapping;
  emissive.repeat.set(4, 1);

  return { map, roughness, emissive };
}

function createCloudPuffTexture(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size, size);
  const rand = makeSeededRandom(8831);
  ctx.clearRect(0, 0, size, size);

  // Layered offset billowing cloud lobes with silky alpha falloff
  const lobes = [
    { x: 128, y: 132, r: 90, a: 0.42 },
    { x: 86, y: 138, r: 68, a: 0.34 },
    { x: 170, y: 138, r: 66, a: 0.34 },
    { x: 112, y: 102, r: 62, a: 0.36 },
    { x: 148, y: 108, r: 58, a: 0.34 },
    { x: 58, y: 150, r: 46, a: 0.24 },
    { x: 198, y: 150, r: 44, a: 0.24 },
  ];

  for (const lobe of lobes) {
    const jx = lobe.x + (rand() - 0.5) * 10;
    const jy = lobe.y + (rand() - 0.5) * 8;
    const g = ctx.createRadialGradient(jx, jy - lobe.r * 0.14, 4, jx, jy, lobe.r);
    g.addColorStop(0, `rgba(255, 255, 255, ${lobe.a})`);
    g.addColorStop(0.45, `rgba(235, 238, 245, ${lobe.a * 0.62})`);
    g.addColorStop(1, "rgba(210, 218, 230, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(jx, jy, lobe.r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGlowRadialTexture(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size, size);
  const half = size * 0.5;
  ctx.clearRect(0, 0, size, size);

  // Physically smooth corona halo
  const g = ctx.createRadialGradient(half, half, 0, half, half, half);
  g.addColorStop(0.0, "rgba(255, 255, 255, 1.0)");
  g.addColorStop(0.14, "rgba(255, 245, 220, 0.92)");
  g.addColorStop(0.32, "rgba(255, 212, 138, 0.45)");
  g.addColorStop(0.62, "rgba(255, 152, 64, 0.12)");
  g.addColorStop(1.0, "rgba(255, 110, 20, 0.0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  // Subtle 4-way mythic diffraction cross flare
  ctx.save();
  ctx.translate(half, half);
  for (let i = 0; i < 2; i++) {
    ctx.rotate((i * Math.PI) / 2);
    const ray = ctx.createLinearGradient(-half, 0, half, 0);
    ray.addColorStop(0, "rgba(255, 230, 175, 0)");
    ray.addColorStop(0.42, "rgba(255, 240, 200, 0.14)");
    ray.addColorStop(0.5, "rgba(255, 255, 245, 0.36)");
    ray.addColorStop(0.58, "rgba(255, 240, 200, 0.14)");
    ray.addColorStop(1, "rgba(255, 230, 175, 0)");
    ctx.fillStyle = ray;
    ctx.fillRect(-half, -4, size, 8);
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLanternWindowTexture(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size, size);

  // Warm illuminated rice-paper glow
  const g = ctx.createRadialGradient(size * 0.5, size * 0.5, 10, size * 0.5, size * 0.5, size * 0.72);
  g.addColorStop(0, "#fff5cc");
  g.addColorStop(0.55, "#ffbd52");
  g.addColorStop(1, "#c9661e");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  // Traditional East-Asian dark mahogany timber lattice
  ctx.strokeStyle = "#2b120b";
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, size - 10, size - 10);

  ctx.lineWidth = 5;
  const step = size / 4;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(i * step, 0);
    ctx.lineTo(i * step, size);
    ctx.moveTo(0, i * step);
    ctx.lineTo(size, i * step);
    ctx.stroke();
  }

  // Ornamental inner frame accent
  ctx.lineWidth = 3;
  ctx.strokeRect(step * 0.5, step * 0.5, size - step, size - step);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRockTexture(): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = createCanvas(size, size);
  const rand = makeSeededRandom(77341);

  ctx.fillStyle = "#293038";
  ctx.fillRect(0, 0, size, size);

  // Vertical shan-shui basalt/karst cliff striations
  for (let i = 0; i < 240; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 6 + rand() * 30;
    const h = 40 + rand() * 140;
    const v = Math.floor(32 + rand() * 52);
    ctx.fillStyle = `rgba(${v}, ${v + 8}, ${v + 14}, ${0.22 + rand() * 0.25})`;
    ctx.fillRect(x, y, w, h);
  }

  // Mineral jade-moss & amber cliff highlights
  for (let i = 0; i < 70; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 10 + rand() * 32;
    const isJade = rand() > 0.35;
    ctx.fillStyle = isJade ? "rgba(42, 92, 82, 0.16)" : "rgba(155, 118, 72, 0.13)";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

export function createProceduralTextures(): ProceduralTexturePack {
  const bark = createBarkTextures();
  const leafClusterMap = createLeafClusterTexture();
  const brass = createBrassArmillaryTextures();
  const cloudPuffMap = createCloudPuffTexture();
  const glowRadialMap = createGlowRadialTexture();
  const lanternWindowMap = createLanternWindowTexture();
  const rockMap = createRockTexture();

  const all = [
    bark.map,
    bark.bump,
    leafClusterMap,
    brass.map,
    brass.roughness,
    brass.emissive,
    cloudPuffMap,
    glowRadialMap,
    lanternWindowMap,
    rockMap,
  ];

  return {
    barkMap: bark.map,
    barkBump: bark.bump,
    leafClusterMap,
    brassMap: brass.map,
    brassRoughness: brass.roughness,
    brassEmissive: brass.emissive,
    cloudPuffMap,
    glowRadialMap,
    lanternWindowMap,
    rockMap,
    dispose: () => {
      for (const tex of all) tex.dispose();
    },
  };
}
