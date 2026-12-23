/**
 * procedural_textures — 程序化材质纹理库（P1-6 3D 纹理贴图）
 *
 * Canvas 2D 生成木纹/砖纹/大理石/石纹/瓦纹贴图（128×128，RepeatWrapping），
 * 无外部资源依赖、离线可用；按 kind 单例缓存，切换模式时由 fengshui_materials
 * setSceneTextureMode 统一释放。
 */
// @ts-ignore
import * as THREE from 'three';

/** 纹理模式选项（'none' = 纯色科技风，保持原观感） */
export interface ProceduralTextureOption {
  id: string;
  label: string;
}

export const PROCEDURAL_TEXTURE_OPTIONS: ProceduralTextureOption[] = [
  { id: 'none', label: '纯色' },
  { id: 'wood', label: '木纹' },
  { id: 'brick', label: '砖纹' },
  { id: 'marble', label: '大理石' },
  { id: 'stone', label: '石纹' },
  { id: 'tile', label: '瓦纹' },
];

const TEX_SIZE = 128;

/** 固定种子伪随机（保证同模式纹理稳定可缓存） */
function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** 木纹：竖向年轮条纹（深浅棕交替 + 正弦扰动边缘） */
function drawWood(ctx: CanvasRenderingContext2D): void {
  const rand = seededRand(0x9e3779b9);
  ctx.fillStyle = '#a4714a';
  ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
  let x = -4;
  while (x < TEX_SIZE) {
    const w = 3 + rand() * 9;
    const dark = rand() > 0.5;
    ctx.fillStyle = dark ? '#6b4226' : '#c69c6d';
    ctx.beginPath();
    ctx.moveTo(x, 0);
    for (let y = 0; y <= TEX_SIZE; y += 8) {
      ctx.lineTo(x + Math.sin(y * 0.35 + rand() * 6) * 1.8, y);
    }
    ctx.lineTo(x + w, TEX_SIZE);
    for (let y = TEX_SIZE; y >= 0; y -= 8) {
      ctx.lineTo(x + w + Math.sin(y * 0.35 + rand() * 6) * 1.8, y);
    }
    ctx.closePath();
    ctx.fill();
    x += w + 1.5 + rand() * 4;
  }
  // 细亮纹（髓线）
  ctx.strokeStyle = 'rgba(255, 236, 200, 0.28)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const x0 = rand() * TEX_SIZE;
    ctx.beginPath();
    ctx.moveTo(x0, 0);
    ctx.bezierCurveTo(x0 + 4, TEX_SIZE * 0.33, x0 - 4, TEX_SIZE * 0.66, x0 + 2, TEX_SIZE);
    ctx.stroke();
  }
}

/** 砖纹：错缝砖块 + 灰缝 */
function drawBrick(ctx: CanvasRenderingContext2D): void {
  const rand = seededRand(0x85ebca6b);
  const brickH = 22, mortar = 4;
  ctx.fillStyle = '#3a322c';
  ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
  let row = 0;
  for (let y = 0; y < TEX_SIZE; y += brickH + mortar, row++) {
    const off = row % 2 === 0 ? 0 : -(brickH * 1.5);
    for (let x = off; x < TEX_SIZE + brickH * 2; x += brickH * 2 + mortar) {
      const shade = 0.88 + rand() * 0.24;
      ctx.fillStyle = `rgb(${Math.round(138 * shade)}, ${Math.round(90 * shade)}, ${Math.round(68 * shade)})`;
      ctx.fillRect(x + 1, y + 1, brickH * 2 - 2, brickH - 2);
    }
  }
}

/** 大理石：浅灰底 + 贝塞尔细脉 */
function drawMarble(ctx: CanvasRenderingContext2D): void {
  const rand = seededRand(0x2545f491);
  ctx.fillStyle = '#cfcfd4';
  ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
  for (let i = 0; i < 9; i++) {
    ctx.strokeStyle = `rgba(110, 110, 128, ${0.25 + rand() * 0.3})`;
    ctx.lineWidth = 0.6 + rand() * 1.6;
    ctx.beginPath();
    const y0 = rand() * TEX_SIZE;
    ctx.moveTo(-4, y0);
    ctx.bezierCurveTo(
      TEX_SIZE * 0.3, y0 + (rand() - 0.5) * 46,
      TEX_SIZE * 0.7, y0 + (rand() - 0.5) * 46,
      TEX_SIZE + 4, y0 + (rand() - 0.5) * 24,
    );
    ctx.stroke();
  }
}

/** 石纹：深灰底 + 颗粒斑点 + 暗裂纹 */
function drawStone(ctx: CanvasRenderingContext2D): void {
  const rand = seededRand(0x83d44fb0);
  ctx.fillStyle = '#5c5c66';
  ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
  for (let i = 0; i < 220; i++) {
    const x = rand() * TEX_SIZE, y = rand() * TEX_SIZE, r = 0.6 + rand() * 2.4;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(71, 71, 79, 0.5)' : 'rgba(110, 110, 124, 0.45)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(40, 40, 46, 0.55)';
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 7; i++) {
    const x0 = rand() * TEX_SIZE, y0 = rand() * TEX_SIZE;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 + (rand() - 0.5) * 22, y0 + (rand() - 0.5) * 22);
    ctx.stroke();
  }
}

/** 瓦纹：大方格 + 高光边 */
function drawTile(ctx: CanvasRenderingContext2D): void {
  const rand = seededRand(0x51ed106b);
  const cell = 40, gap = 8;
  ctx.fillStyle = '#374050';
  ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
  for (let y = 0; y < TEX_SIZE; y += cell + gap) {
    for (let x = 0; x < TEX_SIZE; x += cell + gap) {
      const shade = 0.9 + rand() * 0.2;
      ctx.fillStyle = `rgb(${Math.round(74 * shade)}, ${Math.round(88 * shade)}, ${Math.round(112 * shade)})`;
      ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
      // 左上高光 + 右下暗边
      ctx.strokeStyle = 'rgba(160, 180, 210, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x + 2, y + cell - 2);
      ctx.lineTo(x + 2, y + 2);
      ctx.lineTo(x + cell - 2, y + 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(10, 14, 22, 0.45)';
      ctx.beginPath();
      ctx.moveTo(x + cell - 2, y + 2);
      ctx.lineTo(x + cell - 2, y + cell - 2);
      ctx.lineTo(x + 2, y + cell - 2);
      ctx.stroke();
    }
  }
}

const DRAWERS: Record<string, (ctx: CanvasRenderingContext2D) => void> = {
  wood: drawWood,
  brick: drawBrick,
  marble: drawMarble,
  stone: drawStone,
  tile: drawTile,
};

const texCache = new Map<string, THREE.CanvasTexture>();

/**
 * 获取程序化纹理（kind 单例缓存；wrap 默认 RepeatWrapping，repeat 可调）。
 * kind 未知时返回 null（调用方保持纯色）。
 */
export function createProceduralTexture(kind: string, repeatX = 1, repeatY = 1): THREE.CanvasTexture | null {
  const drawer = DRAWERS[kind];
  if (!drawer) return null;
  const key = `${kind}:${repeatX}x${repeatY}`;
  let tex = texCache.get(key);
  if (!tex) {
    const canvas = document.createElement('canvas');
    canvas.width = TEX_SIZE;
    canvas.height = TEX_SIZE;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    drawer(ctx);
    tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.colorSpace = THREE.SRGBColorSpace;
    texCache.set(key, tex);
  }
  return tex;
}

/** 释放全部程序化纹理（模式切换/热更时调用） */
export function disposeProceduralTextures(): void {
  for (const tex of texCache.values()) tex.dispose();
  texCache.clear();
}
