import * as THREE from 'three';

export interface PitchTextureSet {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  normalMap: THREE.DataTexture;
}

export interface OutfieldTextureSet {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  normalMap: THREE.DataTexture;
}

export interface PbrMapPair {
  map: THREE.CanvasTexture;
  normalMap: THREE.DataTexture;
}

export interface ConcreteTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.DataTexture;
  aoMap: THREE.CanvasTexture;
}

export interface CricketBallTextureSet {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  normalMap: THREE.DataTexture;
}

export type GiantScreenMode =
  | 'live'
  | 'pending'
  | 'out'
  | 'not_out'
  | 'four'
  | 'six'
  | 'wicket';

export interface GiantScreenRenderState {
  mode: GiantScreenMode;
  animTime: number;
  battingTeam?: string;
  bowlingTeam?: string;
  battingShort: string;
  bowlingShort: string;
  runs: number;
  wickets: number;
  oversText: string;
  crrText?: string;
  innings?: 1 | 2;
  targetRuns: number | null;
  strikerName?: string;
  strikerRuns?: number;
  strikerBalls?: number;
  nonStrikerName?: string;
  nonStrikerRuns?: number;
  nonStrikerBalls?: number;
  bowlerName?: string;
  bowlerWickets?: number;
  bowlerRuns?: number;
  bowlerOvers?: string;
  lastOutcome: string;
  softSignal: 'OUT' | 'NOT_OUT';
  appealLabel: string;
  reviewTitle?: string;
}

/**
 * Converts a scalar height canvas into a tangent-space normal map DataTexture.
 */
function canvasToNormalTexture(
  heightCanvas: HTMLCanvasElement,
  strength: number,
  maxAnisotropy: number,
  repeat = false,
): THREE.DataTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const ctx = heightCanvas.getContext('2d')!;
  const src = ctx.getImageData(0, 0, w, h).data;
  const out = new Uint8Array(w * h * 4);

  const sampleH = (x: number, y: number): number => {
    const cx = repeat ? ((x % w) + w) % w : Math.max(0, Math.min(w - 1, x));
    const cy = repeat ? ((y % h) + h) % h : Math.max(0, Math.min(h - 1, y));
    return src[(cy * w + cx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const hL = sampleH(x - 1, y);
      const hR = sampleH(x + 1, y);
      const hU = sampleH(x, y - 1);
      const hD = sampleH(x, y + 1);

      const dx = (hL - hR) * strength;
      const dy = (hU - hD) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);

      const idx = (y * w + x) * 4;
      out[idx] = Math.round((dx * invLen * 0.5 + 0.5) * 255);
      out[idx + 1] = Math.round((dy * invLen * 0.5 + 0.5) * 255);
      out[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      out[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(out, w, h, THREE.RGBAFormat);
  tex.anisotropy = maxAnisotropy;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.flipY = true;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a detailed high-resolution mowed cricket outfield albedo, roughness & turf normal map.
 */
export function createOutfieldTexture(
  groundRadius: number,
  maxAnisotropy: number,
): OutfieldTextureSet {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 512;
  roughCanvas.height = 512;
  const rCtx = roughCanvas.getContext('2d')!;

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = 512;
  heightCanvas.height = 512;
  const hCtx = heightCanvas.getContext('2d')!;

  const worldToPx = (wx: number, wz: number): [number, number] => {
    const u = (wx / groundRadius + 1) * 0.5;
    const v = (-wz / groundRadius + 1) * 0.5;
    return [u * size, (1 - v) * size];
  };

  // Rich broadcast-emerald turf base
  ctx.fillStyle = '#277230';
  ctx.fillRect(0, 0, size, size);

  rCtx.fillStyle = 'rgb(218,218,218)';
  rCtx.fillRect(0, 0, 512, 512);

  hCtx.fillStyle = 'rgb(128,128,128)';
  hCtx.fillRect(0, 0, 512, 512);

  // Concentric mowed rings centered on the wicket
  const center = size * 0.5;
  const ringCount = 24;
  for (let r = ringCount; r >= 1; r--) {
    const radiusPx = (r / ringCount) * (size * 0.5);
    ctx.beginPath();
    ctx.arc(center, center, radiusPx, 0, Math.PI * 2);
    ctx.fillStyle = r % 2 === 0 ? '#2f843a' : '#246b2d';
    ctx.fill();

    hCtx.beginPath();
    hCtx.arc(256, 256, (r / ringCount) * 256, 0, Math.PI * 2);
    hCtx.fillStyle = r % 2 === 0 ? 'rgb(138,138,138)' : 'rgb(118,118,118)';
    hCtx.fill();
  }

  // Alternating north-south cross-cut mower stripes
  ctx.save();
  ctx.globalAlpha = 0.14;
  const stripeCount = 32;
  const stripeW = size / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#6ad46f' : '#123e17';
    ctx.fillRect(i * stripeW, 0, stripeW, size);

    rCtx.fillStyle = i % 2 === 0 ? 'rgb(196,196,196)' : 'rgb(236,236,236)';
    rCtx.fillRect((i * 512) / stripeCount, 0, 512 / stripeCount, 512);
  }
  ctx.restore();

  // Central pitch square (cut shorter & slightly warmer green)
  const [sqX1, sqY1] = worldToPx(-9.2, -13.2);
  const [sqX2, sqY2] = worldToPx(9.2, 13.2);
  ctx.fillStyle = 'rgba(92, 166, 78, 0.34)';
  ctx.fillRect(
    Math.min(sqX1, sqX2),
    Math.min(sqY1, sqY2),
    Math.abs(sqX2 - sqX1),
    Math.abs(sqY2 - sqY1),
  );

  // Subtle turf blade stippling noise in both color & height map
  const imgData = ctx.getImageData(0, 0, size, size);
  const data = imgData.data;
  for (let i = 0; i < data.length; i += 4) {
    const n = ((Math.sin(i * 12.9898) * 43758.5453) % 1) * 22 - 11;
    data[i] = Math.max(0, Math.min(255, data[i] + n));
    data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + n * 1.18));
    data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + n * 0.7));
  }
  ctx.putImageData(imgData, 0, 0);

  const hImg = hCtx.getImageData(0, 0, 512, 512);
  const hData = hImg.data;
  for (let i = 0; i < hData.length; i += 4) {
    const n = ((Math.sin(i * 78.233) * 43758.5453) % 1) * 48 - 24;
    const v = Math.max(0, Math.min(255, hData[i] + n));
    hData[i] = v;
    hData[i + 1] = v;
    hData[i + 2] = v;
  }
  hCtx.putImageData(hImg, 0, 0);

  // 30-yard fielding restriction circle (27.43m from middle stumps)
  const pxPerMeter = size / (groundRadius * 2);
  const circleRadiusPx = 27.43 * pxPerMeter;
  const [, northStumpPy] = worldToPx(0, -10.06);
  const [, southStumpPy] = worldToPx(0, 10.06);
  const [leftLinePx] = worldToPx(-27.43, 0);
  const [rightLinePx] = worldToPx(27.43, 0);

  ctx.strokeStyle = 'rgba(250, 252, 248, 0.92)';
  ctx.lineWidth = Math.max(2.2, 0.14 * pxPerMeter);
  ctx.lineCap = 'round';

  ctx.beginPath();
  ctx.arc(center, northStumpPy, circleRadiusPx, Math.PI, 0, false);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(center, southStumpPy, circleRadiusPx, 0, Math.PI, false);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(leftLinePx, northStumpPy);
  ctx.lineTo(leftLinePx, southStumpPy);
  ctx.moveTo(rightLinePx, northStumpPy);
  ctx.lineTo(rightLinePx, southStumpPy);
  ctx.stroke();

  // Inner 15-yard close-catching circle guide ticks
  ctx.save();
  ctx.setLineDash([4, 8]);
  ctx.strokeStyle = 'rgba(248, 250, 246, 0.25)';
  ctx.lineWidth = Math.max(1.5, 0.08 * pxPerMeter);
  ctx.beginPath();
  ctx.arc(center, northStumpPy, 13.72 * pxPerMeter, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Outer perimeter apron beyond boundary rope
  ctx.save();
  ctx.strokeStyle = 'rgba(14, 38, 16, 0.65)';
  ctx.lineWidth = 4.6 * pxPerMeter;
  ctx.beginPath();
  ctx.ellipse(center, center, 64 * pxPerMeter, 68 * pxPerMeter, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;
  map.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = maxAnisotropy;
  roughnessMap.needsUpdate = true;

  const normalMap = canvasToNormalTexture(heightCanvas, 1.35, maxAnisotropy, false);

  return { map, roughnessMap, normalMap };
}

/**
 * Generates realistic rolled-clay cricket pitch color, roughness & micro-crack normal maps.
 */
export function createPitchTextures(
  pitchWidth: number,
  pitchLength: number,
  maxAnisotropy: number,
): PitchTextureSet {
  const w = 512;
  const h = 1024;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const ctx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rCtx = roughCanvas.getContext('2d')!;

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = w;
  heightCanvas.height = h;
  const hCtx = heightCanvas.getContext('2d')!;

  // Base rolled clay color
  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, '#969262');
  grad.addColorStop(0.08, '#bda878');
  grad.addColorStop(0.5, '#d1bc8d');
  grad.addColorStop(0.92, '#bda878');
  grad.addColorStop(1, '#969262');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  rCtx.fillStyle = 'rgb(214,214,214)';
  rCtx.fillRect(0, 0, w, h);

  hCtx.fillStyle = 'rgb(140,140,140)';
  hCtx.fillRect(0, 0, w, h);

  // Subtle green grass stubble fading from the outer edges toward center
  for (let i = 0; i < 5200; i++) {
    const rx = Math.random();
    const edgeFactor = Math.abs(rx - 0.5) * 2;
    if (Math.random() < edgeFactor * 0.88 + 0.1) {
      const px = rx * w;
      const py = Math.random() * h;
      ctx.fillStyle =
        Math.random() > 0.45
          ? 'rgba(102, 128, 66, 0.28)'
          : 'rgba(148, 128, 86, 0.24)';
      ctx.fillRect(px, py, 1.5 + Math.random() * 2, 3 + Math.random() * 6);
      hCtx.fillStyle = 'rgb(154,154,154)';
      hCtx.fillRect(px, py, 2, 4);
    }
  }

  // Fine clay speckles & dry micro-cracks
  for (let i = 0; i < 4200; i++) {
    const px = Math.random() * w;
    const py = Math.random() * h;
    const dark = Math.random() > 0.5;
    ctx.fillStyle = dark ? 'rgba(84, 66, 42, 0.17)' : 'rgba(232, 216, 182, 0.16)';
    ctx.fillRect(px, py, 2, 2);

    rCtx.fillStyle = dark ? 'rgb(242,242,242)' : 'rgb(186,186,186)';
    rCtx.fillRect(px, py, 2, 2);

    hCtx.fillStyle = dark ? 'rgb(112,112,112)' : 'rgb(156,156,156)';
    hCtx.fillRect(px, py, 2, 2);
  }

  // Hairline dry pitch cracks near good length (depth in normal map too)
  ctx.strokeStyle = 'rgba(72, 56, 34, 0.3)';
  ctx.lineWidth = 1.2;
  hCtx.strokeStyle = 'rgb(64,64,64)';
  hCtx.lineWidth = 1.4;
  for (let c = 0; c < 36; c++) {
    const cx = w * (0.26 + Math.random() * 0.48);
    const cy = h * (0.16 + Math.random() * 0.68);
    const dx = (Math.random() - 0.5) * 30;
    const dy = (Math.random() - 0.5) * 20;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + dx, cy + dy);
    ctx.stroke();

    hCtx.beginPath();
    hCtx.moveTo(cx, cy);
    hCtx.lineTo(cx + dx, cy + dy);
    hCtx.stroke();
  }

  const worldToPitchPx = (wx: number, wz: number): [number, number] => {
    const px = (wx / pitchWidth + 0.5) * w;
    const py = (wz / pitchLength + 0.5) * h;
    return [px, py];
  };

  const drawWearPatch = (wx: number, wz: number, rxM: number, rzM: number, alpha: number) => {
    const [cx, cy] = worldToPitchPx(wx, wz);
    const rx = (rxM / pitchWidth) * w;
    const rz = (rzM / pitchLength) * h;
    const rg = ctx.createRadialGradient(cx, cy, rx * 0.1, cx, cy, Math.max(rx, rz));
    rg.addColorStop(0, `rgba(108, 86, 56, ${alpha})`);
    rg.addColorStop(0.65, `rgba(130, 105, 72, ${alpha * 0.55})`);
    rg.addColorStop(1, 'rgba(130, 105, 72, 0)');
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, rz / rx);
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fillStyle = rg;
    ctx.fill();
    ctx.restore();

    rCtx.save();
    rCtx.translate(cx, cy);
    rCtx.scale(1, rz / rx);
    rCtx.beginPath();
    rCtx.arc(0, 0, rx, 0, Math.PI * 2);
    rCtx.fillStyle = 'rgba(248,248,248,0.7)';
    rCtx.fill();
    rCtx.restore();

    hCtx.save();
    hCtx.translate(cx, cy);
    hCtx.scale(1, rz / rx);
    hCtx.beginPath();
    hCtx.arc(0, 0, rx, 0, Math.PI * 2);
    hCtx.fillStyle = 'rgba(85,85,85,0.45)';
    hCtx.fill();
    hCtx.restore();
  };

  // Bowler follow-through footmarks & good-length wear
  drawWearPatch(-0.85, -8.7, 0.48, 1.35, 0.45);
  drawWearPatch(0.82, -8.5, 0.36, 1.1, 0.32);
  drawWearPatch(-0.82, 8.7, 0.48, 1.35, 0.45);
  drawWearPatch(0.85, 8.5, 0.36, 1.1, 0.32);
  drawWearPatch(0, -8.84, 0.36, 0.7, 0.28);
  drawWearPatch(0, 8.84, 0.36, 0.7, 0.28);
  drawWearPatch(0.16, -4.6, 0.45, 1.5, 0.25);
  drawWearPatch(-0.16, 4.6, 0.45, 1.5, 0.25);

  const pxPerMX = w / pitchWidth;
  const pxPerMZ = h / pitchLength;
  const lineWidthPx = Math.max(3, 0.055 * pxPerMX);

  ctx.strokeStyle = '#f8f8f4';
  ctx.lineWidth = lineWidthPx;
  ctx.lineCap = 'square';

  const drawCreasesForEnd = (endSign: 1 | -1) => {
    const stumpZ = endSign * 10.06;
    const popZ = endSign * (10.06 - 1.22);
    const backZ = endSign * (10.06 + 1.22);

    const [, stumpPy] = worldToPitchPx(0, stumpZ);
    const [, popPy] = worldToPitchPx(0, popZ);
    const [, backPy] = worldToPitchPx(0, backZ);

    const [retLeftPx] = worldToPitchPx(-1.32, 0);
    const [retRightPx] = worldToPitchPx(1.32, 0);
    const [wideLeftPx] = worldToPitchPx(-0.89, 0);
    const [wideRightPx] = worldToPitchPx(0.89, 0);

    ctx.beginPath();
    ctx.moveTo(retLeftPx, stumpPy);
    ctx.lineTo(retRightPx, stumpPy);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, popPy);
    ctx.lineTo(w, popPy);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(retLeftPx, popPy);
    ctx.lineTo(retLeftPx, backPy);
    ctx.moveTo(retRightPx, popPy);
    ctx.lineTo(retRightPx, backPy);
    ctx.stroke();

    ctx.save();
    ctx.lineWidth = Math.max(2, 0.04 * pxPerMX);
    ctx.beginPath();
    ctx.moveTo(wideLeftPx, popPy);
    ctx.lineTo(wideLeftPx, stumpPy);
    ctx.moveTo(wideRightPx, popPy);
    ctx.lineTo(wideRightPx, stumpPy);
    ctx.stroke();
    ctx.restore();

    const [midPx] = worldToPitchPx(0, 0);
    ctx.fillStyle = 'rgba(248, 248, 244, 0.72)';
    ctx.fillRect(midPx - 1.5, popPy - 3 * pxPerMZ * 0.05, 3, 6);
  };

  drawCreasesForEnd(-1);
  drawCreasesForEnd(1);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;
  map.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = maxAnisotropy;
  roughnessMap.needsUpdate = true;

  const normalMap = canvasToNormalTexture(heightCanvas, 1.85, maxAnisotropy, false);

  return { map, roughnessMap, normalMap };
}

/**
 * Generates architectural stadium concrete albedo, normal & AO textures.
 */
export function createConcreteTexture(maxAnisotropy: number): ConcreteTextureSet {
  const size = 512;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const ctx = cCanvas.getContext('2d')!;

  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hCtx = hCanvas.getContext('2d')!;

  const aoCanvas = document.createElement('canvas');
  aoCanvas.width = size;
  aoCanvas.height = size;
  const aCtx = aoCanvas.getContext('2d')!;

  ctx.fillStyle = '#6c7681';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = 'rgb(132,132,132)';
  hCtx.fillRect(0, 0, size, size);
  aCtx.fillStyle = 'rgb(240,240,240)';
  aCtx.fillRect(0, 0, size, size);

  // Subtle concrete panel seams & poured grain
  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const dark = Math.random() > 0.5;
    ctx.fillStyle = dark ? 'rgba(30,38,48,0.09)' : 'rgba(220,230,240,0.08)';
    ctx.fillRect(x, y, 2, 2);
    hCtx.fillStyle = dark ? 'rgb(112,112,112)' : 'rgb(150,150,150)';
    hCtx.fillRect(x, y, 2, 2);
  }

  ctx.strokeStyle = 'rgba(24, 30, 38, 0.24)';
  ctx.lineWidth = 2;
  hCtx.strokeStyle = 'rgb(70,70,70)';
  hCtx.lineWidth = 3;
  aCtx.strokeStyle = 'rgb(175,175,175)';
  aCtx.lineWidth = 5;
  for (let g = 0; g < size; g += 128) {
    ctx.beginPath();
    ctx.moveTo(0, g);
    ctx.lineTo(size, g);
    ctx.moveTo(g, 0);
    ctx.lineTo(g, size);
    ctx.stroke();

    hCtx.beginPath();
    hCtx.moveTo(0, g);
    hCtx.lineTo(size, g);
    hCtx.moveTo(g, 0);
    hCtx.lineTo(g, size);
    hCtx.stroke();

    aCtx.beginPath();
    aCtx.moveTo(0, g);
    aCtx.lineTo(size, g);
    aCtx.moveTo(g, 0);
    aCtx.lineTo(g, size);
    aCtx.stroke();
  }

  const map = new THREE.CanvasTexture(cCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(6, 2);
  map.anisotropy = maxAnisotropy;
  map.needsUpdate = true;

  const normalMap = canvasToNormalTexture(hCanvas, 1.4, maxAnisotropy, true);
  normalMap.repeat.set(6, 2);

  const aoMap = new THREE.CanvasTexture(aoCanvas);
  aoMap.wrapS = THREE.RepeatWrapping;
  aoMap.wrapT = THREE.RepeatWrapping;
  aoMap.repeat.set(6, 2);
  aoMap.anisotropy = maxAnisotropy;
  aoMap.needsUpdate = true;

  return { map, normalMap, aoMap };
}

/**
 * Generates a soft radial additive glare texture for floodlights.
 */
export function createSoftGlowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.02,
    size / 2,
    size / 2,
    size * 0.5,
  );
  grad.addColorStop(0, 'rgba(255, 251, 236, 0.95)');
  grad.addColorStop(0.22, 'rgba(255, 240, 200, 0.45)');
  grad.addColorStop(0.55, 'rgba(220, 236, 255, 0.12)');
  grad.addColorStop(1, 'rgba(220, 236, 255, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a soft radial contact shadow texture for grounded characters & props.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.06,
    size / 2,
    size / 2,
    size * 0.48,
  );
  grad.addColorStop(0, 'rgba(5, 14, 7, 0.72)');
  grad.addColorStop(0.55, 'rgba(5, 14, 7, 0.32)');
  grad.addColorStop(1, 'rgba(5, 14, 7, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a crisp stadium fascia / boundary board texture.
 */
export function createBoundaryCushionTexture(
  bgHex: string,
  fgHex: string,
  label: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 128);

  ctx.fillStyle = fgHex;
  ctx.fillRect(0, 0, 512, 10);
  ctx.fillRect(0, 118, 512, 10);

  ctx.fillStyle = fgHex;
  ctx.font = 'bold 44px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 256, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Creates a 1024x512 dynamic LED CanvasTexture for the Stadium Giant Screens.
 */
export function createGiantScreenTexture(maxAnisotropy: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;

  return { canvas, ctx, texture };
}

/**
 * Renders the Giant Stadium Screen broadcast display:
 * - 'live': stadium scoreboard only (NO replay footage)
 * - 'pending': animated 'DECISION PENDING' Run Out Third Umpire graphic (NO replay footage)
 * - 'out': dramatic animated crimson 'OUT' graphic (NO 'DECISION PENDING')
 * - 'not_out': dramatic animated emerald 'NOT OUT' graphic (NO 'DECISION PENDING')
 */
function drawTeamCrest(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  shortCode: string,
  primary: string,
  accent: string,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx, cy - radius);
  ctx.lineTo(cx + radius * 0.86, cy - radius * 0.56);
  ctx.lineTo(cx + radius * 0.72, cy + radius * 0.42);
  ctx.lineTo(cx, cy + radius * 0.96);
  ctx.lineTo(cx - radius * 0.72, cy + radius * 0.42);
  ctx.lineTo(cx - radius * 0.86, cy - radius * 0.56);
  ctx.closePath();

  const grad = ctx.createLinearGradient(cx, cy - radius, cx, cy + radius);
  grad.addColorStop(0, primary);
  grad.addColorStop(1, '#071224');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = accent;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${Math.round(radius * 0.62)}px system-ui, -apple-system, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(shortCode.slice(0, 3), cx, cy + 1);
  ctx.restore();
}

export function renderGiantScreenCanvas(
  ctx: CanvasRenderingContext2D,
  texture: THREE.CanvasTexture,
  state: GiantScreenRenderState,
): void {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const t = state.animTime;

  ctx.clearRect(0, 0, w, h);

  if (state.mode === 'pending') {
    // High-contrast broadcast amber/navy Third Umpire pending screen (never displays replay footage)
    const pulse = 0.5 + 0.5 * Math.sin(t * 5.2);
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#071121');
    bg.addColorStop(0.5, '#0c1e3b');
    bg.addColorStop(1, '#060e1c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Animated diagonal broadcast light sweep
    const sweepX = ((t * 420) % (w + 460)) - 230;
    const sweepGrad = ctx.createLinearGradient(sweepX - 120, 0, sweepX + 120, h);
    sweepGrad.addColorStop(0, 'rgba(245, 158, 11, 0)');
    sweepGrad.addColorStop(0.5, 'rgba(245, 158, 11, 0.14)');
    sweepGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = sweepGrad;
    ctx.fillRect(0, 0, w, h);

    // Header bar
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, 0, w, 68);
    ctx.fillStyle = '#071121';
    ctx.font = '900 32px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const headerTitle = state.reviewTitle
      ? `THIRD UMPIRE · ${state.reviewTitle}`
      : 'THIRD UMPIRE · OFFICIAL REVIEW';
    ctx.fillText(headerTitle, w / 2, 35);

    // Glowing border frame
    ctx.strokeStyle = `rgba(251, 191, 36, ${0.55 + pulse * 0.45})`;
    ctx.lineWidth = 8;
    ctx.strokeRect(24, 92, w - 48, h - 166);

    // Large crisp DECISION PENDING display
    ctx.save();
    ctx.shadowColor = 'rgba(245, 158, 11, 0.85)';
    ctx.shadowBlur = 18 + pulse * 18;
    ctx.fillStyle = '#fef3c7';
    ctx.font = '900 84px system-ui, -apple-system, sans-serif';
    ctx.fillText('DECISION', w / 2, 206);
    ctx.fillStyle = '#fbbf24';
    ctx.font = '900 94px system-ui, -apple-system, sans-serif';
    ctx.fillText('PENDING', w / 2, 304);
    ctx.restore();

    // Animated scanner progress strip
    const barW = 540;
    const barX = (w - barW) / 2;
    const barY = 382;
    ctx.fillStyle = 'rgba(15, 33, 62, 0.95)';
    ctx.fillRect(barX, barY, barW, 18);
    const segW = 140;
    const segPos = barX + ((t * 360) % (barW - segW));
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(segPos, barY, segW, 18);

    // Bottom ticker
    ctx.fillStyle = '#94a3b8';
    ctx.font = '800 22px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      `SOFT SIGNAL: ${state.softSignal.replace('_', ' ')}   ·   MH STADIUM BROADCAST`,
      w / 2,
      462,
    );
  } else if (
    state.mode === 'out' ||
    state.mode === 'not_out' ||
    state.mode === 'four' ||
    state.mode === 'six' ||
    state.mode === 'wicket'
  ) {
    const isOut = state.mode === 'out' || state.mode === 'wicket';
    const isWicketAnim = state.mode === 'wicket';
    const isFour = state.mode === 'four';
    const isSix = state.mode === 'six';
    const revealP = Math.min(1, t / 0.28);
    const scalePop = 0.86 + 0.14 * Math.sin(revealP * Math.PI * 0.5);
    const pulse = 0.5 + 0.5 * Math.sin(t * 7.5);

    const bg = ctx.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, w * 0.62);
    if (isOut) {
      bg.addColorStop(0, '#991b1b');
      bg.addColorStop(0.58, '#450a0a');
      bg.addColorStop(1, '#120406');
    } else if (isFour) {
      bg.addColorStop(0, '#0369a1');
      bg.addColorStop(0.58, '#0c4a6e');
      bg.addColorStop(1, '#041626');
    } else if (isSix) {
      bg.addColorStop(0, '#b45309');
      bg.addColorStop(0.58, '#78350f');
      bg.addColorStop(1, '#1c0c04');
    } else {
      bg.addColorStop(0, '#065f46');
      bg.addColorStop(0.58, '#022c22');
      bg.addColorStop(1, '#02120e');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Animated energy sweep bands
    const sweepX = ((t * 580) % (w + 500)) - 250;
    const sweepGrad = ctx.createLinearGradient(sweepX - 110, 0, sweepX + 110, h);
    sweepGrad.addColorStop(0, 'rgba(255,255,255,0)');
    sweepGrad.addColorStop(
      0.5,
      isOut
        ? 'rgba(248,113,113,0.22)'
        : isFour
          ? 'rgba(56,189,248,0.24)'
          : isSix
            ? 'rgba(251,191,36,0.24)'
            : 'rgba(52,211,153,0.22)',
    );
    sweepGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sweepGrad;
    ctx.fillRect(0, 0, w, h);

    // Top banner
    ctx.fillStyle = isOut ? '#ef4444' : isFour ? '#0ea5e9' : isSix ? '#f59e0b' : '#10b981';
    ctx.fillRect(0, 0, w, 66);
    ctx.fillStyle = isSix ? '#0b1220' : '#ffffff';
    ctx.font = '900 30px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      isWicketAnim
        ? 'WICKET FALLEN!'
        : isFour || isSix
          ? 'BOUNDARY CONFIRMED'
          : 'OFFICIAL MATCH DECISION',
      w / 2,
      34,
    );

    // Pulsing outer frame
    ctx.strokeStyle = isOut
      ? `rgba(252, 165, 165, ${0.65 + pulse * 0.35})`
      : isFour
        ? `rgba(125, 211, 252, ${0.65 + pulse * 0.35})`
        : isSix
          ? `rgba(253, 224, 71, ${0.65 + pulse * 0.35})`
          : `rgba(110, 231, 183, ${0.65 + pulse * 0.35})`;
    ctx.lineWidth = 10;
    ctx.strokeRect(24, 90, w - 48, h - 160);

    // Huge animated WICKET / OUT / NOT OUT / FOUR / SIX reveal
    const verdictText = isWicketAnim
      ? 'WICKET!'
      : isOut
        ? 'OUT'
        : isFour
          ? 'FOUR (4)'
          : isSix
            ? 'SIX (6)'
            : 'NOT OUT';
    ctx.save();
    ctx.translate(w / 2, h / 2 + 12);
    ctx.scale(scalePop, scalePop);
    ctx.shadowColor = isOut
      ? 'rgba(239, 68, 68, 0.95)'
      : isFour
        ? 'rgba(14, 165, 233, 0.95)'
        : isSix
          ? 'rgba(245, 158, 11, 0.95)'
          : 'rgba(16, 185, 129, 0.95)';
    ctx.shadowBlur = 24 + pulse * 18;
    ctx.fillStyle = '#ffffff';
    ctx.font =
      state.mode === 'out'
        ? '900 178px system-ui, -apple-system, sans-serif'
        : '900 132px system-ui, -apple-system, sans-serif';
    ctx.fillText(verdictText, 0, 0);
    ctx.restore();

    ctx.fillStyle = isOut ? '#fecaca' : isFour ? '#bae6fd' : isSix ? '#fde68a' : '#a7f3d0';
    ctx.font = '800 24px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      `${state.battingShort}  ${state.runs}/${state.wickets}  (${state.oversText})   ·   CRR ${state.crrText ?? '0.00'}`,
      w / 2,
      464,
    );
  } else {
    // Live match stadium broadcast scoreboard (never displays replay video)
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#071426');
    bg.addColorStop(0.55, '#0b1e38');
    bg.addColorStop(1, '#06101f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Top Match Header Band with Team Logos & Names
    ctx.fillStyle = '#0f284a';
    ctx.fillRect(0, 0, w, 78);
    ctx.fillStyle = '#10b981';
    ctx.fillRect(0, 74, w, 4);

    drawTeamCrest(ctx, 52, 39, 24, state.battingShort, '#ea580c', '#fde047');
    drawTeamCrest(ctx, w - 52, 39, 24, state.bowlingShort, '#1d4ed8', '#7dd3fc');

    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 24px system-ui, -apple-system, sans-serif';
    ctx.fillText(state.battingTeam || state.battingShort, 90, 39);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#fbbf24';
    ctx.font = '900 20px system-ui, -apple-system, sans-serif';
    ctx.fillText('VS', w / 2, 39);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '900 24px system-ui, -apple-system, sans-serif';
    ctx.fillText(state.bowlingTeam || state.bowlingShort, w - 90, 39);

    // Main Score Block (Top-Center Card)
    ctx.fillStyle = 'rgba(13, 33, 61, 0.92)';
    ctx.fillRect(28, 96, w - 56, 146);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
    ctx.lineWidth = 3;
    ctx.strokeRect(28, 96, w - 56, 146);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#fb923c';
    ctx.font = '900 32px system-ui, -apple-system, sans-serif';
    ctx.fillText(state.battingShort, 56, 140);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 88px system-ui, -apple-system, sans-serif';
    ctx.fillText(`${state.runs}/${state.wickets}`, 56, 200);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#38bdf8';
    ctx.font = '800 30px system-ui, -apple-system, sans-serif';
    ctx.fillText(`OVERS ${state.oversText}`, w - 56, 138);

    ctx.fillStyle = '#34d399';
    ctx.font = '800 28px system-ui, -apple-system, sans-serif';
    const rateLine =
      state.targetRuns !== null
        ? `CRR ${state.crrText ?? '0.00'}   ·   TARGET ${state.targetRuns}`
        : `${state.innings === 2 ? '2ND INN' : '1ST INN'}   ·   CRR ${state.crrText ?? '0.00'}`;
    ctx.fillText(rateLine, w - 56, 186);

    ctx.fillStyle = '#fbbf24';
    ctx.font = '800 21px system-ui, -apple-system, sans-serif';
    ctx.fillText(`LAST BALL: ${state.lastOutcome || 'MATCH READY'}`, w - 56, 224);

    // Lower Split Cards: Left = Batsmen | Right = Bowler
    const cardY = 262;
    const cardH = 156;
    const leftW = 472;
    const rightX = 524;
    const rightW = w - 28 - rightX;

    ctx.fillStyle = 'rgba(10, 26, 48, 0.94)';
    ctx.fillRect(28, cardY, leftW, cardH);
    ctx.fillRect(rightX, cardY, rightW, cardH);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 2;
    ctx.strokeRect(28, cardY, leftW, cardH);
    ctx.strokeRect(rightX, cardY, rightW, cardH);

    // Batsmen Card
    ctx.textAlign = 'left';
    ctx.fillStyle = '#34d399';
    ctx.font = '900 18px system-ui, -apple-system, sans-serif';
    ctx.fillText('BATTERS', 48, cardY + 26);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 26px system-ui, -apple-system, sans-serif';
    ctx.fillText(`* ${state.strikerName || 'Striker'}`, 48, cardY + 70);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fde047';
    ctx.fillText(`${state.strikerRuns ?? 0} (${state.strikerBalls ?? 0})`, 28 + leftW - 22, cardY + 70);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '800 24px system-ui, -apple-system, sans-serif';
    ctx.fillText(`${state.nonStrikerName || 'Non-Striker'}`, 48, cardY + 118);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(
      `${state.nonStrikerRuns ?? 0} (${state.nonStrikerBalls ?? 0})`,
      28 + leftW - 22,
      cardY + 118,
    );

    // Bowler Card
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fb923c';
    ctx.font = '900 18px system-ui, -apple-system, sans-serif';
    ctx.fillText('CURRENT BOWLER', rightX + 20, cardY + 26);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 28px system-ui, -apple-system, sans-serif';
    ctx.fillText(state.bowlerName || 'Bowler', rightX + 20, cardY + 76);

    ctx.fillStyle = '#38bdf8';
    ctx.font = '900 30px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      `${state.bowlerWickets ?? 0}-${state.bowlerRuns ?? 0}  (${state.bowlerOvers ?? '0.0'} ov)`,
      rightX + 20,
      cardY + 122,
    );

    // Bottom Ticker Strip
    ctx.fillStyle = '#0f284a';
    ctx.fillRect(28, 434, w - 56, 52);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '800 22px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      `MH CRICKET STADIUM   ·   LATEST: ${state.lastOutcome || 'LIVE PLAY'}`,
      w / 2,
      460,
    );
  }

  // Subtle LED pixel matrix scanlines for jumbo screen realism
  ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
  for (let y = 0; y < h; y += 6) {
    ctx.fillRect(0, y, w, 2);
  }

  texture.needsUpdate = true;
}

/**
 * Generates a high-resolution realistic human skin & facial map + matching micro-pore normal map.
 */
export function createFaceTexture(
  skinHex: number,
  options: { facialHair?: boolean; hairColor?: string } = {},
  maxAnisotropy = 4,
): PbrMapPair {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const hCanvas = document.createElement('canvas');
  hCanvas.width = w;
  hCanvas.height = h;
  const hCtx = hCanvas.getContext('2d')!;

  const skinColor = new THREE.Color(skinHex);
  const baseCss = `#${skinColor.getHexString()}`;
  const shadowCss = `#${skinColor.clone().multiplyScalar(0.7).getHexString()}`;
  const midShadowCss = `#${skinColor.clone().multiplyScalar(0.84).getHexString()}`;
  const highlightCss = `#${skinColor.clone().lerp(new THREE.Color(0xfff4ea), 0.24).getHexString()}`;
  const hairCss = options.hairColor ?? '#1a1615';

  ctx.fillStyle = baseCss;
  ctx.fillRect(0, 0, w, h);

  hCtx.fillStyle = 'rgb(128,128,128)';
  hCtx.fillRect(0, 0, w, h);

  // Subtle forehead, cheekbone & nose bridge highlight at face center (u=0.5 => x=256)
  const faceGrad = ctx.createRadialGradient(256, 124, 14, 256, 130, 128);
  faceGrad.addColorStop(0, highlightCss);
  faceGrad.addColorStop(0.62, 'rgba(0,0,0,0)');
  faceGrad.addColorStop(1, 'rgba(0,0,0,0.12)');
  ctx.fillStyle = faceGrad;
  ctx.fillRect(110, 34, 292, 208);

  // Natural cheek flush & skin warmth
  ctx.fillStyle = 'rgba(186, 86, 72, 0.14)';
  ctx.beginPath();
  ctx.ellipse(208, 148, 22, 13, 0, 0, Math.PI * 2);
  ctx.ellipse(304, 148, 22, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  // Orbital eye socket shading (3D eyeballs sit in sculpted sockets; subtle depth shadow here)
  ctx.fillStyle = midShadowCss;
  ctx.beginPath();
  ctx.ellipse(222, 118, 20, 12, 0, 0, Math.PI * 2);
  ctx.ellipse(290, 118, 20, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Hair cap on back & top of head with tapered sideburns
  ctx.fillStyle = hairCss;
  ctx.fillRect(0, 0, w, 66);
  ctx.fillRect(0, 62, 132, 112);
  ctx.fillRect(380, 62, 132, 112);
  ctx.beginPath();
  ctx.ellipse(256, 60, 112, 18, 0, Math.PI, 0);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(132, 70);
  ctx.lineTo(154, 120);
  ctx.lineTo(144, 152);
  ctx.lineTo(132, 148);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(380, 70);
  ctx.lineTo(358, 120);
  ctx.lineTo(368, 152);
  ctx.lineTo(380, 148);
  ctx.closePath();
  ctx.fill();

  // Eyebrow texture base
  ctx.strokeStyle = hairCss;
  ctx.lineWidth = 5.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(202, 108);
  ctx.quadraticCurveTo(222, 100, 240, 107);
  ctx.moveTo(272, 107);
  ctx.quadraticCurveTo(290, 100, 310, 108);
  ctx.stroke();

  // Detailed almond eyes (complemented by 3D glossy eyeballs)
  const drawEye = (cx: number, cy: number) => {
    ctx.strokeStyle = shadowCss;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.ellipse(cx, cy - 3.2, 15.2, 8.2, 0, Math.PI + 0.35, -0.35);
    ctx.stroke();

    ctx.fillStyle = '#f8f9fa';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 14.2, 7.8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#3d2c1e';
    ctx.beginPath();
    ctx.arc(cx, cy, 6.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#24180f';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.fillStyle = '#0a0b0e';
    ctx.beginPath();
    ctx.arc(cx, cy, 3.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx - 2.1, cy - 2.0, 1.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#1b1410';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(cx, cy - 0.8, 14.6, 7.6, 0, Math.PI + 0.2, -0.2);
    ctx.stroke();
  };
  drawEye(222, 122);
  drawEye(290, 122);

  // Nose bridge highlight & philtrum
  ctx.fillStyle = highlightCss;
  ctx.fillRect(253.5, 114, 5, 34);
  ctx.fillStyle = midShadowCss;
  ctx.fillRect(250, 116, 3.5, 32);
  ctx.fillRect(258.5, 116, 3.5, 32);
  ctx.fillStyle = shadowCss;
  ctx.beginPath();
  ctx.ellipse(256, 152, 12.5, 6.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = midShadowCss;
  ctx.fillRect(253.5, 159, 5, 11);

  // Fine skin micro-pores & beard stubble in both color & height map
  for (let i = 0; i < 1600; i++) {
    const px = 140 + Math.random() * 232;
    const py = 72 + Math.random() * 144;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(60,30,20,0.03)' : 'rgba(255,245,235,0.03)';
    ctx.fillRect(px, py, 1.5, 1.5);
    hCtx.fillStyle = Math.random() > 0.5 ? 'rgb(118,118,118)' : 'rgb(138,138,138)';
    hCtx.fillRect(px, py, 1.5, 1.5);
  }

  if (options.facialHair) {
    const beardGrad = ctx.createRadialGradient(256, 194, 16, 256, 194, 68);
    beardGrad.addColorStop(0, 'rgba(22, 17, 15, 0.6)');
    beardGrad.addColorStop(0.75, 'rgba(22, 17, 15, 0.34)');
    beardGrad.addColorStop(1, 'rgba(22, 17, 15, 0)');
    ctx.fillStyle = beardGrad;
    ctx.beginPath();
    ctx.ellipse(256, 196, 66, 48, 0, 0, Math.PI * 2);
    ctx.fill();

    // Fine beard follicle texture
    for (let i = 0; i < 650; i++) {
      const bx = 196 + Math.random() * 120;
      const by = 160 + Math.random() * 68;
      ctx.fillStyle = 'rgba(18, 14, 12, 0.38)';
      ctx.fillRect(bx, by, 1.2, 2.2);
      hCtx.fillStyle = 'rgb(154,154,154)';
      hCtx.fillRect(bx, by, 1.5, 2.5);
    }
  }

  // Sculpted upper & lower lips
  ctx.fillStyle = '#8b4943';
  ctx.beginPath();
  ctx.ellipse(256, 176.5, 20.5, 5.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9c5952';
  ctx.beginPath();
  ctx.ellipse(256, 179.2, 15.5, 3.4, 0, 0, Math.PI);
  ctx.fill();
  ctx.strokeStyle = '#5c2c28';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(236, 176);
  ctx.quadraticCurveTo(256, 178, 276, 176);
  ctx.stroke();

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;
  map.needsUpdate = true;

  const normalMap = canvasToNormalTexture(hCanvas, 0.75, maxAnisotropy, false);

  return { map, normalMap };
}

/**
 * Generates a high-resolution athletic cricket jersey texture with knit weave,
 * fabric drape folds, stitched raglan seams, crest badge, and matching normal map.
 */
export function createJerseyTexture(
  baseHex: number,
  accentHex: number,
  squadNumber: string,
  maxAnisotropy = 4,
): PbrMapPair {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const hCanvas = document.createElement('canvas');
  hCanvas.width = w;
  hCanvas.height = h;
  const hCtx = hCanvas.getContext('2d')!;

  const baseCol = new THREE.Color(baseHex);
  const base = `#${baseCol.getHexString()}`;
  const darkBase = `#${baseCol.clone().multiplyScalar(0.76).getHexString()}`;
  const accent = `#${new THREE.Color(accentHex).getHexString()}`;

  const bodyGrad = ctx.createLinearGradient(0, 0, 0, h);
  bodyGrad.addColorStop(0, base);
  bodyGrad.addColorStop(1, darkBase);
  ctx.fillStyle = bodyGrad;
  ctx.fillRect(0, 0, w, h);

  hCtx.fillStyle = 'rgb(128,128,128)';
  hCtx.fillRect(0, 0, w, h);

  // Breathable technical jersey knit texture + height weave
  ctx.fillStyle = 'rgba(255,255,255,0.038)';
  hCtx.fillStyle = 'rgb(140,140,140)';
  for (let x = 0; x < w; x += 6) {
    ctx.fillRect(x, 0, 2.5, h);
    hCtx.fillRect(x, 0, 2, h);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.05)';
  hCtx.fillStyle = 'rgb(116,116,116)';
  for (let y = 0; y < h; y += 8) {
    ctx.fillRect(0, y, w, 2);
    hCtx.fillRect(0, y, w, 2);
  }

  // Natural athletic jersey drape folds around torso waist & chest
  const folds = [
    [180, 280, 232, 340],
    [332, 280, 280, 340],
    [150, 360, 250, 410],
    [362, 360, 262, 410],
    [200, 420, 312, 442],
  ];
  ctx.lineCap = 'round';
  hCtx.lineCap = 'round';
  for (const [x1, y1, x2, y2] of folds) {
    ctx.strokeStyle = 'rgba(0,0,0,0.12)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    hCtx.strokeStyle = 'rgb(96,96,96)';
    hCtx.lineWidth = 8;
    hCtx.beginPath();
    hCtx.moveTo(x1, y1);
    hCtx.lineTo(x2, y2);
    hCtx.stroke();
  }

  // Side ventilation panels & chest athletic trim
  ctx.fillStyle = accent;
  ctx.fillRect(0, 184, w, 44);
  ctx.fillStyle = 'rgba(255,255,255,0.32)';
  ctx.fillRect(0, 232, w, 8);
  ctx.fillRect(0, 172, w, 6);

  // Stitched raglan shoulder seams (raised in normal map)
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(190, 20);
  ctx.lineTo(132, 138);
  ctx.moveTo(322, 20);
  ctx.lineTo(380, 138);
  ctx.stroke();

  hCtx.strokeStyle = 'rgb(176,176,176)';
  hCtx.lineWidth = 4;
  hCtx.beginPath();
  hCtx.moveTo(190, 20);
  hCtx.lineTo(132, 138);
  hCtx.moveTo(322, 20);
  hCtx.lineTo(380, 138);
  hCtx.stroke();

  // V-neck collar placket at front center (x = 256)
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(226, 36);
  ctx.lineTo(286, 36);
  ctx.lineTo(256, 108);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  ctx.fillRect(253, 82, 6, 34);

  // Team crest badge on left chest
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(308, 134, 21, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(308, 134, 8, 0, Math.PI * 2);
  ctx.fill();

  // Squad number on back (u=0 or u=1 wrap seam around x=0/512)
  ctx.fillStyle = accent;
  ctx.font = 'bold 104px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(squadNumber, 28, 224);
  ctx.fillText(squadNumber, w + 28, 224);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;
  map.needsUpdate = true;

  const normalMap = canvasToNormalTexture(hCanvas, 1.3, maxAnisotropy, false);

  return { map, normalMap };
}

/**
 * Generates high-detail vertical-ribbed cane batting & wicketkeeping pad texture + normal map.
 */
export function createPadTexture(maxAnisotropy = 4): PbrMapPair {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const hCanvas = document.createElement('canvas');
  hCanvas.width = w;
  hCanvas.height = h;
  const hCtx = hCanvas.getContext('2d')!;

  ctx.fillStyle = '#f6f6f2';
  ctx.fillRect(0, 0, w, h);
  hCtx.fillStyle = 'rgb(128,128,128)';
  hCtx.fillRect(0, 0, w, h);

  // 7 vertical cane ribs with soft shadow troughs & rounded height profile
  const ribW = w / 7;
  for (let i = 0; i < 7; i++) {
    const x = i * ribW;
    const rg = ctx.createLinearGradient(x, 0, x + ribW, 0);
    rg.addColorStop(0, '#c6ccd6');
    rg.addColorStop(0.24, '#ffffff');
    rg.addColorStop(0.76, '#f2f3ef');
    rg.addColorStop(1, '#bec5d0');
    ctx.fillStyle = rg;
    ctx.fillRect(x, 0, ribW, h);

    const hg = hCtx.createLinearGradient(x, 0, x + ribW, 0);
    hg.addColorStop(0, 'rgb(80,80,80)');
    hg.addColorStop(0.5, 'rgb(200,200,200)');
    hg.addColorStop(1, 'rgb(80,80,80)');
    hCtx.fillStyle = hg;
    hCtx.fillRect(x, 0, ribW, h);
  }

  // Horizontal bolster & knee-roll stitch lines
  ctx.fillStyle = 'rgba(110, 120, 135, 0.36)';
  hCtx.fillStyle = 'rgb(70,70,70)';
  for (const sy of [48, 108, 176]) {
    ctx.fillRect(0, sy, w, 4);
    hCtx.fillRect(0, sy, w, 4);
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;
  map.needsUpdate = true;

  const normalMap = canvasToNormalTexture(hCanvas, 1.5, maxAnisotropy, false);

  return { map, normalMap };
}

/**
 * Generates a high-resolution English willow wood grain texture + wood normal map.
 */
export function createBatWillowTexture(maxAnisotropy = 4): PbrMapPair {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const hCanvas = document.createElement('canvas');
  hCanvas.width = w;
  hCanvas.height = h;
  const hCtx = hCanvas.getContext('2d')!;

  ctx.fillStyle = '#ead09e';
  ctx.fillRect(0, 0, w, h);
  hCtx.fillStyle = 'rgb(132,132,132)';
  hCtx.fillRect(0, 0, w, h);

  for (let x = 4; x < w; x += 9) {
    ctx.fillStyle = x % 18 === 0 ? 'rgba(176, 132, 68, 0.38)' : 'rgba(202, 160, 96, 0.25)';
    ctx.fillRect(x, 0, 3.5, h);
    hCtx.fillStyle = x % 18 === 0 ? 'rgb(112,112,112)' : 'rgb(144,144,144)';
    hCtx.fillRect(x, 0, 3, h);
  }

  const woodGrad = ctx.createLinearGradient(0, 0, w, 0);
  woodGrad.addColorStop(0, 'rgba(145, 98, 42, 0.14)');
  woodGrad.addColorStop(0.5, 'rgba(255, 242, 214, 0.18)');
  woodGrad.addColorStop(1, 'rgba(145, 98, 42, 0.14)');
  ctx.fillStyle = woodGrad;
  ctx.fillRect(0, 0, w, h);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;
  map.needsUpdate = true;

  const normalMap = canvasToNormalTexture(hCanvas, 0.8, maxAnisotropy, false);

  return { map, normalMap };
}

/**
 * Generates a realistic red leather cricket ball color, roughness & raised stitched seam normal map.
 */
export function createCricketBallTexture(maxAnisotropy: number): CricketBallTextureSet {
  const w = 512;
  const h = 256;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const ctx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rCtx = roughCanvas.getContext('2d')!;

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = w;
  heightCanvas.height = h;
  const hCtx = heightCanvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#a30f1a');
  grad.addColorStop(0.45, '#c41926');
  grad.addColorStop(0.55, '#86121b');
  grad.addColorStop(1, '#6f1118');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Glossy polished hemisphere vs scuffed match-worn hemisphere
  rCtx.fillStyle = 'rgb(38,38,38)';
  rCtx.fillRect(0, 0, w, h / 2);
  rCtx.fillStyle = 'rgb(144,144,144)';
  rCtx.fillRect(0, h / 2, w, h / 2);

  hCtx.fillStyle = 'rgb(122,122,122)';
  hCtx.fillRect(0, 0, w, h);

  // Subtle leather pores
  for (let i = 0; i < 1200; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    hCtx.fillStyle = Math.random() > 0.5 ? 'rgb(112,112,112)' : 'rgb(132,132,132)';
    hCtx.fillRect(x, y, 2, 2);
  }

  for (let i = 0; i < 1100; i++) {
    const x = Math.random() * w;
    const y = h * 0.54 + Math.random() * (h * 0.44);
    ctx.fillStyle = 'rgba(58, 18, 16, 0.28)';
    ctx.fillRect(x, y, 2 + Math.random() * 4, 1.5);
    rCtx.fillStyle = 'rgb(194,194,194)';
    rCtx.fillRect(x, y, 2 + Math.random() * 4, 1.5);
  }

  // Prominent stitched white equator seam with twin outer rows & raised thread ridges
  const midY = h / 2;
  ctx.fillStyle = '#4e0a10';
  ctx.fillRect(0, midY - 11, w, 22);
  hCtx.fillStyle = 'rgb(165,165,165)';
  hCtx.fillRect(0, midY - 11, w, 22);

  ctx.fillStyle = '#faf7ec';
  hCtx.fillStyle = 'rgb(248,248,248)';
  for (let x = 2; x < w; x += 11) {
    ctx.fillRect(x, midY - 7.5, 7, 3);
    ctx.fillRect(x + 3, midY + 4.5, 7, 3);
    hCtx.fillRect(x, midY - 7.5, 7, 3);
    hCtx.fillRect(x + 3, midY + 4.5, 7, 3);
  }

  ctx.fillStyle = '#f2ead4';
  ctx.fillRect(0, midY - 1.5, w, 3);
  hCtx.fillStyle = 'rgb(236,236,236)';
  hCtx.fillRect(0, midY - 2, w, 4);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;
  map.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = maxAnisotropy;
  roughnessMap.needsUpdate = true;

  const normalMap = canvasToNormalTexture(heightCanvas, 2.2, maxAnisotropy, true);

  return { map, roughnessMap, normalMap };
}

/**
 * Generates high-contrast procedural metallic textures for the 3D Toss Coin
 * with distinct embossed HEADS (gold crown emblem) and TAILS (silver-inlaid cricket crest) faces.
 */
export function createTossCoinTextures(maxAnisotropy = 4): {
  headsMap: THREE.CanvasTexture;
  tailsMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const cx = size / 2;
  const cy = size / 2;

  const paintFace = (side: 'HEADS' | 'TAILS') => {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    const isHeads = side === 'HEADS';

    // Outer metallic coin disc radial sheen
    const outerGrad = ctx.createRadialGradient(cx - 48, cy - 58, 24, cx, cy, 252);
    if (isHeads) {
      outerGrad.addColorStop(0, '#fff4b8');
      outerGrad.addColorStop(0.42, '#f5c443');
      outerGrad.addColorStop(0.82, '#c88c17');
      outerGrad.addColorStop(1, '#8b5b08');
    } else {
      outerGrad.addColorStop(0, '#f8fafc');
      outerGrad.addColorStop(0.42, '#cbd5e1');
      outerGrad.addColorStop(0.82, '#94a3b8');
      outerGrad.addColorStop(1, '#475569');
    }
    ctx.fillStyle = outerGrad;
    ctx.fillRect(0, 0, size, size);

    // Outer gold bezel ring on both sides for cohesive bi-metallic look
    ctx.beginPath();
    ctx.arc(cx, cy, 232, 0, Math.PI * 2);
    ctx.lineWidth = 28;
    ctx.strokeStyle = isHeads ? '#a16c0b' : '#d49a22';
    ctx.stroke();

    // Fine reeded inner border ticks
    ctx.strokeStyle = isHeads ? 'rgba(92, 55, 4, 0.55)' : 'rgba(30, 41, 59, 0.45)';
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 204, cy + Math.sin(a) * 204);
      ctx.lineTo(cx + Math.cos(a) * 218, cy + Math.sin(a) * 218);
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Center recessed field
    ctx.beginPath();
    ctx.arc(cx, cy, 188, 0, Math.PI * 2);
    ctx.fillStyle = isHeads ? '#d89b20' : '#64748b';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = isHeads ? '#fde68a' : '#f1f5f9';
    ctx.stroke();

    // Crisp inner highlight ring
    ctx.beginPath();
    ctx.arc(cx, cy, 174, 0, Math.PI * 2);
    ctx.lineWidth = 2;
    ctx.strokeStyle = isHeads ? 'rgba(120, 72, 8, 0.55)' : 'rgba(15, 23, 42, 0.45)';
    ctx.stroke();

    // Central bold emblem
    ctx.save();
    ctx.translate(cx, cy - 16);
    if (isHeads) {
      // Sculpted Cricket Crown Crest + "H"
      ctx.fillStyle = '#fff3b0';
      ctx.strokeStyle = '#784804';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-64, 24);
      ctx.lineTo(-76, -34);
      ctx.lineTo(-34, -8);
      ctx.lineTo(0, -56);
      ctx.lineTo(34, -8);
      ctx.lineTo(76, -34);
      ctx.lineTo(64, 24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#784804';
      ctx.fillRect(-62, 32, 124, 16);
      ctx.fillStyle = '#fef3c7';
      ctx.font = '900 44px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('H', 0, -2);
    } else {
      // Crossed Stumps + Cricket Ball Crest
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      for (const sx of [-24, 0, 24]) {
        ctx.beginPath();
        ctx.moveTo(sx, -54);
        ctx.lineTo(sx, 38);
        ctx.stroke();
      }
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(-30, -54);
      ctx.lineTo(30, -54);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 4, 26, 0, Math.PI * 2);
      ctx.fillStyle = '#b91c1c';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#f8fafc';
      ctx.stroke();
    }
    ctx.restore();

    // Top engraved arc text + huge bottom HEADS / TAILS label
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isHeads ? '#451a03' : '#0f172a';
    ctx.font = '900 22px system-ui, -apple-system, sans-serif';
    ctx.fillText('MH CRICKET OFFICIAL', cx, cy - 122);

    // High-contrast embossed main label band
    ctx.fillStyle = isHeads ? '#451a03' : '#0f172a';
    ctx.fillRect(cx - 122, cy + 56, 244, 62);
    ctx.strokeStyle = isHeads ? '#fde68a' : '#f8fafc';
    ctx.lineWidth = 3;
    ctx.strokeRect(cx - 122, cy + 56, 244, 62);

    ctx.fillStyle = isHeads ? '#fde68a' : '#ffffff';
    ctx.font = '900 48px system-ui, -apple-system, sans-serif';
    ctx.fillText(side, cx, cy + 88);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    tex.needsUpdate = true;
    return tex;
  };

  // Shared metallic radial bump map
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = 'rgb(128,128,128)';
  bCtx.fillRect(0, 0, size, size);
  bCtx.beginPath();
  bCtx.arc(cx, cy, 232, 0, Math.PI * 2);
  bCtx.lineWidth = 28;
  bCtx.strokeStyle = 'rgb(218,218,218)';
  bCtx.stroke();
  bCtx.beginPath();
  bCtx.arc(cx, cy, 186, 0, Math.PI * 2);
  bCtx.lineWidth = 6;
  bCtx.strokeStyle = 'rgb(190,190,190)';
  bCtx.stroke();

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = maxAnisotropy;
  bumpMap.needsUpdate = true;

  return {
    headsMap: paintFace('HEADS'),
    tailsMap: paintFace('TAILS'),
    bumpMap,
  };
}
