import * as THREE from 'three';
import type { EnvironmentSpec } from './types';

export interface ProceduralTexturePack {
  roadMap: THREE.CanvasTexture;
  roadBump: THREE.CanvasTexture;
  groundMap: THREE.CanvasTexture;
  buildingMap: THREE.CanvasTexture;
  signMap: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  skyBackdrop: THREE.CanvasTexture;
  dispose: () => void;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 12, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.36)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRoadTextures(
  env: EnvironmentSpec,
  maxAnisotropy: number,
): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Base asphalt
  ctx.fillStyle = env.roadBase;
  ctx.fillRect(0, 0, w, h);

  // Subtle asphalt aggregate speckles & tire wear tracks
  for (let i = 0; i < 4200; i++) {
    const x = (i * 197) % w;
    const y = (i * 353) % h;
    const shade = env.isNight ? 18 + (i % 18) : 34 + (i % 24);
    ctx.fillStyle = `rgba(${shade}, ${shade + 2}, ${shade + 6}, 0.25)`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle darker tire-track bands along the 4 lanes
  ctx.fillStyle = env.isNight ? 'rgba(0, 0, 0, 0.24)' : 'rgba(0, 0, 0, 0.14)';
  for (let lane = 0; lane < 4; lane++) {
    const cx = w * (0.14 + lane * 0.24);
    ctx.fillRect(cx - 28, 0, 16, h);
    ctx.fillRect(cx + 12, 0, 16, h);
  }

  // Shoulder rumble stripes on outer edges
  ctx.fillStyle = env.roadShoulder;
  ctx.fillRect(10, 0, 10, h);
  ctx.fillRect(w - 20, 0, 10, h);

  // Crisp alternating curb edge blocks
  for (let y = 0; y < h; y += 64) {
    ctx.fillStyle = (y / 64) % 2 === 0 ? env.roadShoulder : '#f1f5f9';
    ctx.fillRect(0, y, 8, 64);
    ctx.fillRect(w - 8, y, 8, 64);
  }

  // Center double line (subtle glow on night city)
  ctx.fillStyle = env.isNight ? '#00e5ff' : '#fbbf24';
  ctx.fillRect(w * 0.5 - 5, 0, 3, h);
  ctx.fillRect(w * 0.5 + 2, 0, 3, h);

  // Dashed lane dividers between outer and inner lanes
  ctx.fillStyle = env.roadLine;
  const dashPositions = [w * 0.26, w * 0.74];
  for (const dx of dashPositions) {
    for (let y = 24; y < h; y += 128) {
      ctx.fillRect(dx - 3, y, 6, 68);
    }
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1, 22);
  map.anisotropy = maxAnisotropy;

  // Linear grayscale bump texture for asphalt micro-grain
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 256;
  bumpCanvas.height = 256;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const x = (i * 89) % 256;
    const y = (i * 173) % 256;
    const v = 96 + ((i * 37) % 64);
    bCtx.fillStyle = `rgb(${v},${v},${v})`;
    bCtx.fillRect(x, y, 2, 2);
  }
  const bump = new THREE.CanvasTexture(bumpCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(2, 28);
  bump.anisotropy = maxAnisotropy;

  return { map, bump };
}

export function createGroundTexture(env: EnvironmentSpec, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = env.groundColor;
  ctx.fillRect(0, 0, 256, 256);

  if (env.id === 'desert_road' || env.id === 'coastal_highway') {
    // Wind-rippled sand bands
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 3;
    for (let y = 8; y < 256; y += 22) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(85, y - 6, 170, y + 6, 256, y);
      ctx.stroke();
    }
  } else if (env.id === 'mountain_road') {
    // Grass & mossy earth noise
    for (let i = 0; i < 1600; i++) {
      const x = (i * 71) % 256;
      const y = (i * 139) % 256;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(20,55,28,0.28)' : 'rgba(95,140,80,0.2)';
      ctx.fillRect(x, y, 4, 4);
    }
  } else {
    // Urban concrete / sidewalk tiles
    ctx.strokeStyle = env.isNight ? 'rgba(0, 212, 255, 0.08)' : 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 2;
    for (let p = 0; p < 256; p += 32) {
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, 256);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(256, p);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(24, 36);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createBuildingFacadeTexture(isNight: boolean, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = isNight ? '#0c1022' : '#1d283d';
  ctx.fillRect(0, 0, 256, 512);

  // Structural vertical ribs
  ctx.fillStyle = isNight ? '#151c36' : '#293752';
  for (let x = 0; x < 256; x += 32) {
    ctx.fillRect(x, 0, 5, 512);
  }

  // Lit glass windows
  const palette = isNight
    ? ['#00e5ff', '#ff5cc8', '#ffe082', '#7c4dff', '#182442']
    : ['#93c5fd', '#fde68a', '#bae6fd', '#334155', '#475569'];

  for (let row = 0; row < 28; row++) {
    for (let col = 0; col < 8; col++) {
      const hash = (row * 17 + col * 31) % 11;
      const lit = isNight ? hash < 6 : hash < 8;
      ctx.fillStyle = lit ? palette[hash % palette.length] : '#0f1629';
      ctx.fillRect(col * 32 + 8, row * 18 + 4, 20, 11);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createHighwaySignTexture(
  env: EnvironmentSpec,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = env.isNight ? '#1b0f3a' : '#065f46';
  ctx.fillRect(0, 0, 512, 128);

  // Outer reflective border
  ctx.strokeStyle = env.isNight ? '#00e5ff' : '#e2e8f0';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 112);

  // Route shield box on left
  ctx.fillStyle = env.isNight ? '#00e5ff' : '#f8fafc';
  ctx.fillRect(26, 26, 76, 76);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(env.isNight ? 'N9' : 'I-88', 64, 76);

  // Highway label + directional arrows
  ctx.fillStyle = env.isNight ? '#f8fafc' : '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(env.isNight ? 'NEON EXPRESSWAY' : 'CITY BAY EXPRESS', 124, 58);

  ctx.fillStyle = env.isNight ? '#ff4ecd' : '#fbbf24';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('EXIT 4  ▼   ▼   THRU LANES', 124, 96);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createSkyGradientTexture(env: EnvironmentSpec): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, env.skyTop);
  grad.addColorStop(0.58, env.skyHorizon);
  grad.addColorStop(1, env.fogColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 256);

  if (env.isNight) {
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    for (let i = 0; i < 45; i++) {
      const x = (i * 23) % 64;
      const y = (i * 19) % 110;
      ctx.fillRect(x, y, 1, 1);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildEnvironmentTextures(
  env: EnvironmentSpec,
  maxAnisotropy: number,
): ProceduralTexturePack {
  const road = createRoadTextures(env, maxAnisotropy);
  const groundMap = createGroundTexture(env, maxAnisotropy);
  const buildingMap = createBuildingFacadeTexture(env.isNight, maxAnisotropy);
  const signMap = createHighwaySignTexture(env, maxAnisotropy);
  const contactShadow = createContactShadowTexture();
  const skyBackdrop = createSkyGradientTexture(env);

  return {
    roadMap: road.map,
    roadBump: road.bump,
    groundMap,
    buildingMap,
    signMap,
    contactShadow,
    skyBackdrop,
    dispose: () => {
      road.map.dispose();
      road.bump.dispose();
      groundMap.dispose();
      buildingMap.dispose();
      signMap.dispose();
      contactShadow.dispose();
      skyBackdrop.dispose();
    },
  };
}
