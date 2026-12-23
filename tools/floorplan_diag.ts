/**
 * 户型识别诊断脚本（Node 端复现 floorplan_worker 核心链路）
 * 运行: npx tsx tools/floorplan_diag.ts <图片路径>
 * 目的: 复现"用户上传精装户型图识别失效"的真实数据，定位失效环节
 */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const jpeg = require('jpeg-js');
const fs = require('node:fs');
import {
  otsuThreshold,
  morphologyClose,
  mergeCollinearWalls,
  filterIsolatedWalls,
  resolveRecognitionThresholds,
} from '../src/engine/fengshui/yang/floorplan_morphology';

// ── 基础图像函数（与 floorplan_worker 一致） ──
function toGrayscale(px: Uint8ClampedArray): Uint8Array {
  const g = new Uint8Array(px.length / 4);
  for (let i = 0, j = 0; i < px.length; i += 4, j++) {
    g[j] = Math.round(0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]);
  }
  return g;
}

function gaussianBlur(src: Uint8Array, w: number, h: number, radius = 2): Uint8Array {
  const out = new Uint8Array(src.length);
  const size = radius * 2 + 1;
  const kernel = [1, 2, 1].map((v) => v);
  const k = new Array<number>(size);
  for (let i = 0; i < size; i++) k[i] = 1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let sum = 0, cnt = 0;
      for (let dy = -radius; dy <= radius; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= h) continue;
        for (let dx = -radius; dx <= radius; dx++) {
          const xx = x + dx;
          if (xx < 0 || xx >= w) continue;
          sum += src[yy * w + xx];
          cnt++;
        }
      }
      out[y * w + x] = sum / cnt;
    }
  }
  return out;
}

/** 深色掩码（与 worker buildDarkMask 一致：gray < threshold → 255） */
function buildDarkMask(gray: Uint8Array, w: number, h: number, threshold: number): Uint8Array {
  const mask = new Uint8Array(w * h);
  for (let i = 0; i < gray.length; i++) mask[i] = gray[i] < threshold ? 255 : 0;
  return mask;
}

/** 简化 Canny：Sobel 梯度 + 非极大抑制 + 双阈值滞后（仅用于诊断统计） */
function simpleEdges(gray: Uint8Array, w: number, h: number, low: number, high: number): Uint8Array {
  const gx = new Float32Array(w * h);
  const gy = new Float32Array(w * h);
  const mag = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      gx[i] = -gray[i - w - 1] + gray[i - w + 1] - 2 * gray[i - 1] + 2 * gray[i + 1] - gray[i + w - 1] + gray[i + w + 1];
      gy[i] = -gray[i - w - 1] - 2 * gray[i - w] - gray[i - w + 1] + gray[i + w - 1] + 2 * gray[i + w] + gray[i + w + 1];
      mag[i] = Math.sqrt(gx[i] * gx[i] + gy[i] * gy[i]);
    }
  }
  const edges = new Uint8Array(w * h);
  // 简化：梯度幅值 + 双阈值（不做 NMS 与滞后，仅诊断用）
  for (let i = 0; i < mag.length; i++) {
    if (mag[i] >= high) edges[i] = 255;
    else if (mag[i] >= low) edges[i] = 128;
  }
  return edges;
}

/** 标准 Hough 直线检测（诊断用：rho 量化 2px，theta 1°） */
function houghLines(edges: Uint8Array, w: number, h: number, threshold: number) {
  const thetaStep = 1;
  const rhoStep = 2;
  const maxRho = Math.ceil(Math.sqrt(w * w + h * h));
  const numRho = Math.ceil((2 * maxRho) / rhoStep) + 1;
  const numTheta = Math.ceil(180 / thetaStep);
  const acc = new Int32Array(numRho * numTheta);
  for (let y = 0; y < h; y += 2) {
    for (let x = 0; x < w; x += 2) {
      if (edges[y * w + x] !== 255) continue;
      for (let t = 0; t < numTheta; t++) {
        const theta = (t * thetaStep * Math.PI) / 180;
        const rho = x * Math.cos(theta) + y * Math.sin(theta);
        const r = Math.round((rho + maxRho) / rhoStep);
        if (r >= 0 && r < numRho) acc[r * numTheta + t]++;
      }
    }
  }
  let count = 0;
  for (let i = 0; i < acc.length; i++) if (acc[i] >= threshold) count++;
  return { count, acc, numRho, numTheta, maxRho };
}

function main() {
  const imgPath = process.argv[2];
  if (!imgPath) { console.error('用法: npx tsx tools/floorplan_diag.ts <图片路径>'); process.exit(1); }
  const buf = fs.readFileSync(imgPath);
  const raw = jpeg.decode(buf, { useTArray: true, maxMemoryUsageInMB: 1024 });
  const w = raw.width, h = raw.height;
  const px = new Uint8ClampedArray(raw.data.buffer, raw.data.byteOffset, raw.data.byteLength);
  console.log(`== 图片: ${imgPath}`);
  console.log(`尺寸: ${w}x${h} (${(w * h / 1e6).toFixed(1)} MP)`);

  const gray = toGrayscale(px);
  const blurred = gaussianBlur(gray, w, h, 2);
  const otsu = otsuThreshold(blurred);
  console.log(`灰度统计: Otsu=${otsu}`);

  // 1) 深色掩码路径（当前优先路径）
  const darkMask = buildDarkMask(gray, w, h, 90);
  let darkCnt = 0;
  for (let i = 0; i < darkMask.length; i++) if (darkMask[i] === 255) darkCnt++;
  const darkRatio = darkCnt / (w * h);
  console.log(`[掩码路径] 深色(<90)占比=${(darkRatio * 100).toFixed(1)}% → ${darkRatio >= 0.01 && darkRatio <= 0.5 ? '触发' : '不触发(走Canny)'}`);

  const maskClosed = morphologyClose(darkMask, w, h, 1);
  const maskH = houghLines(maskClosed, w, h, 40);
  console.log(`[掩码路径] 闭运算后 Hough(阈值40) 检测到 ${maskH.count} 条候选直线`);
  const maskH2 = houghLines(maskClosed, w, h, 120);
  console.log(`[掩码路径] Hough(阈值120) 检测到 ${maskH2.count} 条候选直线`);

  // 2) Canny 经典路径
  const { cannyLow, cannyHigh, houghThreshold } = resolveRecognitionThresholds({}, 0);
  const edges = simpleEdges(blurred, w, h, cannyLow, cannyHigh);
  let edgeCnt = 0;
  for (let i = 0; i < edges.length; i++) if (edges[i] === 255) edgeCnt++;
  const edgeRatio = edgeCnt / (w * h);
  console.log(`[Canny路径] 边缘像素占比=${(edgeRatio * 100).toFixed(2)}% (${edgeCnt}px)`);
  const cHough = houghLines(edges, w, h, houghThreshold);
  console.log(`[Canny路径] Hough(阈值${houghThreshold}) 检测到 ${cHough.count} 条候选直线`);
  const cHough2 = houghLines(edges, w, h, 40);
  console.log(`[Canny路径] Hough(阈值40) 检测到 ${cHough2.count} 条候选直线`);

  // 3) 墙体线像素占比粗估（掩码中的长直线占比）
  console.log(`\n诊断结论参考:`);
  console.log(`- 掩码候选线(≥40票): ${maskH.count} 条 — ${maskH.count > 500 ? '家具/纹理噪声主导' : '正常'}`);
  console.log(`- 边缘占比 ${(edgeRatio * 100).toFixed(2)}% — ${edgeRatio > 0.05 ? '图像细节极多(家具/纹理), Canny路径易被噪声淹没' : '正常'}`);
}

main();
