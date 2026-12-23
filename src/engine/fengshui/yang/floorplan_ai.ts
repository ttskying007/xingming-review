/**
 * 户型识别 - CubiCasa5k AI 推理管线（Node/浏览器双端纯函数）
 *
 * 模型: cubicasa5k (ICCV 2019, Kalervo et al.) 官方 hg_furukawa_original
 * 权重: model_best_val_loss_var.pkl → ONNX (见 tools/convert_cubicasa_to_onnx.py)
 * 输出: [1, 44, H, W] 通道布局:
 *   [0:21]  junction heatmaps (sigmoid, 本管线暂不消费)
 *   [21:33] rooms 语义分割 12 类 (softmax):
 *           0 Background / 1 Outdoor / 2 Wall / 3 Kitchen / 4 LivingRoom /
 *           5 Bedroom / 6 Bath / 7 Entry / 8 Railing / 9 Storage / 10 Garage / 11 Other
 *   [33:44] icons 语义分割 11 类 (softmax):
 *           0 Empty / 1 Window / 2 Door / 3 Closet / 4 Electr.Appl. /
 *           5 Toilet / 6 Sink / 7 SaunaBench / 8 FirePlace / 9 Bathtub / 10 Chimney
 *
 * 后处理与官方 post_prosessing.py 对齐的简化版:
 *   - 房间: softmax argmax → 连通域 → bbox（官方为 junction 网格多边形合并，bbox 足够本系统使用）
 *   - 门/窗: icons argmax → 连通域 → bbox → 贴边方向
 *   - 墙: Wall 类 mask → Zhang-Suen 细化 → 骨架连通域 → 直线段拟合
 *
 * 架构位置: src/engine/fengshui/yang/floorplan_ai.ts
 */

import type { FloorPlan, FloorPlanRoom, DoorPosition } from './floorplan_models';
import { mergeCollinearWalls, filterIsolatedWalls } from './floorplan_morphology';

/** 模型推理输出通道常量（与训练一致） */
export const AI_ROOM_CLASSES = [
  'Background', 'Outdoor', 'Wall', 'Kitchen', 'LivingRoom', 'Bedroom',
  'Bath', 'Entry', 'Railing', 'Storage', 'Garage', 'Other',
] as const;
export const AI_ICON_CLASSES = [
  'Empty', 'Window', 'Door', 'Closet', 'Electr.Appl.', 'Toilet', 'Sink',
  'SaunaBench', 'FirePlace', 'Bathtub', 'Chimney',
] as const;

/** CubiCasa5k 房间类 → 本系统房间类型（10 Garage 无对应类型跳过；11 Other=洗衣房/杂物间等 → 储物间） */
const ROOM_TYPE_MAP: Partial<Record<number, FloorPlanRoom['type']>> = {
  3: 'kitchen',
  4: 'living',
  5: 'bedroom',
  6: 'bathroom',
  7: 'corridor', // Entry 入口/玄关 → 走廊
  9: 'storage',
  11: 'storage', // Other（洗衣房/杂物间/衣帽间等）→ 储物间
};

/** CubiCasa5k 房间类 → 中文名 */
const ROOM_NAME_MAP: Record<number, string> = {
  3: '厨房', 4: '客厅', 5: '卧室', 6: '卫生间', 7: '走廊', 9: '储物间', 11: '其他房间',
};

export interface AIWallSeg {
  x1: number; y1: number; x2: number; y2: number;
  thickness: number; confidence: number;
}

export interface AIResult {
  floorPlan: FloorPlan;
  confidence: number;
  walls: AIWallSeg[];
  doors: DoorPosition[];
  windows: { x: number; y: number; width: number; height: number; wallSide: string }[];
  roomMask: Uint8Array;      // 12 类房间分割（原图尺寸）
  iconMask: Uint8Array;      // 11 类图标分割（原图尺寸）
  debugInfo: string[];
}

export interface AIPreprocessResult {
  /** [3, size, size] float32，值域 [-1,1]（官方 svg_loader.transform 归一化） */
  tensor: Float32Array;
  size: number;
  /** 原图等比缩放后在图内的坐标变换（含 padding 偏移） */
  scale: number;
  padX: number;
  padY: number;
  outW: number;
  outH: number;
}

/** 默认推理分辨率（官方训练 256，推理常用 512 提升 heatmap 精度） */
export const AI_INPUT_SIZE = 512;

/**
 * 置信度过滤阈值：maxProb 低于阈值的像素强制为 Background/Empty。
 * 模型对陌生风格（效果图/深色截图）输出不确定时仍硬分到某类，
 * 会产生大量低置信碎片连通域——这正是"识别混乱"的直接来源。
 */
export const AI_MIN_ROOM_CONFIDENCE = 0.35;
export const AI_MIN_ICON_CONFIDENCE = 0.4;
/** 房间实例平均置信度下限（低于则视为噪声连通域，不输出） */
export const AI_MIN_ROOM_AREA_PROB = 0.4;

// ═══════════════════════════════════════
// 预处理：等比缩放 + 居中 padding（fill=255，与官方 ResizePaddedTorch 一致）
// ═══════════════════════════════════════

/**
 * RGB 数据 → 模型输入张量
 * @param rgb  [w*h*3] 0-255
 * @param w    原图宽
 * @param h    原图高
 * @param size 模型输入边长
 *
 * 输出张量值域 [-1,1]：官方 svg_loader.transform() 的 2*(x/255)-1 归一化，
 * 白底 padding 对应 1.0（CubiCasa5k 模型输入域，[0,255] 原值会导致 BN 统计错位输出退化）
 */
export function preprocessAI(rgb: Uint8Array, w: number, h: number, size = AI_INPUT_SIZE): AIPreprocessResult {
  const scale = Math.min(size / w, size / h);
  const outW = Math.max(1, Math.round(w * scale));
  const outH = Math.max(1, Math.round(h * scale));
  const padX = Math.floor((size - outW) / 2);
  const padY = Math.floor((size - outH) / 2);

  // 白底 padding = 1.0（归一化后白色）
  const tensor = new Float32Array(3 * size * size).fill(1);
  const dst = new Uint8Array(outW * outH * 3);

  // 双线性缩放
  for (let y = 0; y < outH; y++) {
    const srcY = Math.min(h - 1, (y + 0.5) / scale - 0.5);
    const y0 = Math.floor(srcY);
    const y1 = Math.min(h - 1, y0 + 1);
    const fy = srcY - y0;
    for (let x = 0; x < outW; x++) {
      const srcX = Math.min(w - 1, (x + 0.5) / scale - 0.5);
      const x0 = Math.floor(srcX);
      const x1 = Math.min(w - 1, x0 + 1);
      const fx = srcX - x0;
      for (let c = 0; c < 3; c++) {
        const i00 = (y0 * w + x0) * 3 + c;
        const i01 = (y0 * w + x1) * 3 + c;
        const i10 = (y1 * w + x0) * 3 + c;
        const i11 = (y1 * w + x1) * 3 + c;
        const top = rgb[i00] * (1 - fx) + rgb[i01] * fx;
        const bot = rgb[i10] * (1 - fx) + rgb[i11] * fx;
        dst[(y * outW + x) * 3 + c] = Math.round(top * (1 - fy) + bot * fy);
      }
    }
  }

  // CHW 布局填充入 tensor（带 padding），同步做 [-1,1] 归一化
  for (let y = 0; y < outH; y++) {
    for (let x = 0; x < outW; x++) {
      const src = (y * outW + x) * 3;
      const dy = y + padY;
      const dx = x + padX;
      tensor[dy * size + dx] = (dst[src] / 255) * 2 - 1;
      tensor[size * size + dy * size + dx] = (dst[src + 1] / 255) * 2 - 1;
      tensor[2 * size * size + dy * size + dx] = (dst[src + 2] / 255) * 2 - 1;
    }
  }

  return { tensor, size, scale, padX, padY, outW, outH };
}

// ═══════════════════════════════════════
// 基础工具
// ═══════════════════════════════════════

/**
 * CHW 布局张量顺时针旋转 k 次（90° 为单位），TTA 用
 * @param src [c, h, w] float32，要求 h === w（推理输入为正方形）
 */
export function rot90CHW(src: Float32Array, c: number, h: number, w: number, k: number): Float32Array {
  const kk = ((k % 4) + 4) % 4;
  const dst = new Float32Array(src.length);
  if (kk === 0) { dst.set(src); return dst; }
  for (let ch = 0; ch < c; ch++) {
    const base = ch * h * w;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        // 顺时针 90°: (x, y) → (h-1-y, x)；旋转 kk 次
        let nx = x, ny = y;
        for (let r = 0; r < kk; r++) {
          const ox = nx, oy = ny;
          nx = h - 1 - oy;
          ny = ox;
        }
        dst[base + ny * w + nx] = src[base + y * w + x];
      }
    }
  }
  return dst;
}

/** 对每个通道做 softmax（原地），返回 argmax 索引图 */
function softmaxArgmax(pred: Float32Array, channelStart: number, nClasses: number, w: number, h: number):
  { argmax: Uint8Array; maxProb: Float32Array } {
  const argmax = new Uint8Array(w * h);
  const maxProb = new Float32Array(w * h);
  const total = w * h;
  for (let p = 0; p < total; p++) {
    let mx = -Infinity;
    let mi = 0;
    let sum = 0;
    for (let c = 0; c < nClasses; c++) {
      const v = pred[(channelStart + c) * total + p];
      if (v > mx) { mx = v; mi = c; }
      sum += Math.exp(v);
    }
    argmax[p] = mi;
    maxProb[p] = Math.exp(mx) / sum;
  }
  return { argmax, maxProb };
}

/** 4 邻域连通域标记（BFS），返回 组件号图 + 组件统计；忽略值等于 ignore 的像素 */
function connectedComponents(
  mask: Uint8Array, w: number, h: number,
  minArea: number,
): { labels: Int32Array; count: number; stats: { area: number; minX: number; minY: number; maxX: number; maxY: number }[] } {
  const labels = new Int32Array(w * h).fill(-1);
  const stats: { area: number; minX: number; minY: number; maxX: number; maxY: number }[] = [];
  let nextLabel = 0;
  const queue = new Int32Array(w * h);
  for (let start = 0; start < w * h; start++) {
    if (mask[start] === 0 || labels[start] >= 0) continue;
    // BFS
    let qh = 0, qt = 0;
    queue[qt++] = start;
    labels[start] = nextLabel;
    let area = 0;
    let minX = w, minY = h, maxX = -1, maxY = -1;
    while (qh < qt) {
      const p = queue[qh++];
      const x = p % w;
      const y = (p / w) | 0;
      area++;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (x > 0 && mask[p - 1] && labels[p - 1] < 0) { labels[p - 1] = nextLabel; queue[qt++] = p - 1; }
      if (x < w - 1 && mask[p + 1] && labels[p + 1] < 0) { labels[p + 1] = nextLabel; queue[qt++] = p + 1; }
      if (y > 0 && mask[p - w] && labels[p - w] < 0) { labels[p - w] = nextLabel; queue[qt++] = p - w; }
      if (y < h - 1 && mask[p + w] && labels[p + w] < 0) { labels[p + w] = nextLabel; queue[qt++] = p + w; }
    }
    if (area >= minArea) {
      stats.push({ area, minX, minY, maxX, maxY });
      nextLabel++;
    } else {
      // 回填为 -2 表示忽略
      for (let i = 0; i < w * h; i++) if (labels[i] === nextLabel) labels[i] = -2;
    }
  }
  // 组件号重排为 0..count-1
  const remap = new Int32Array(nextLabel).fill(-1);
  let cnt = 0;
  for (let i = 0; i < w * h; i++) {
    const l = labels[i];
    if (l >= 0) {
      if (remap[l] < 0) remap[l] = cnt++;
      labels[i] = remap[l];
    }
  }
  return { labels, count: cnt, stats };
}

/** Zhang-Suen 细化（骨架化），返回骨架 mask（1=骨架像素） */
export function zhangSuenThinning(mask: Uint8Array, w: number, h: number): Uint8Array {
  const p = new Uint8Array(mask);
  let changed = true;
  while (changed) {
    changed = false;
    for (let iter = 0; iter < 2; iter++) {
      const toDelete: number[] = [];
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const idx = y * w + x;
          if (!p[idx]) continue;
          const p2 = p[idx - w], p3 = p[idx - w + 1], p4 = p[idx + 1],
            p5 = p[idx + w + 1], p6 = p[idx + w], p7 = p[idx + w - 1],
            p8 = p[idx - 1], p9 = p[idx - w - 1];
          const B = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;
          if (B < 2 || B > 6) continue;
          let A = 0;
          const seq = [p2, p3, p4, p5, p6, p7, p8, p9, p2];
          for (let i = 0; i < 8; i++) if (seq[i] === 0 && seq[i + 1] === 1) A++;
          if (A !== 1) continue;
          const cond2 = iter === 0
            ? (p2 * p4 * p6 === 0 && p4 * p6 * p8 === 0)
            : (p2 * p4 * p8 === 0 && p2 * p6 * p8 === 0);
          if (cond2) toDelete.push(idx);
        }
      }
      for (const i of toDelete) p[i] = 0;
      if (toDelete.length > 0) changed = true;
    }
  }
  return p;
}

/** 骨架像素 → 折线段（按连通域 + 分支点拆分后直线拟合） */
function skeletonToLines(skel: Uint8Array, w: number, h: number, minLen: number): AIWallSeg[] {
  // 标记分支点（3+ 邻接）
  const degree = new Uint8Array(w * h);
  const branch = new Uint8Array(w * h);
  const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]];
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      if (!skel[idx]) continue;
      let d = 0;
      for (const [dx, dy] of dirs) if (skel[(y + dy) * w + (x + dx)]) d++;
      degree[idx] = d;
      if (d >= 3) branch[idx] = 1;
    }
  }

  const visited = new Uint8Array(w * h);
  const lines: AIWallSeg[] = [];

  const trace = (start: number): void => {
    // 沿骨架走到端点/分支点，收集像素
    let x = start % w, y = (start / w) | 0;
    let prev = -1;
    const pts: { x: number; y: number }[] = [];
    while (true) {
      const idx = y * w + x;
      if (visited[idx]) break;
      visited[idx] = 1;
      pts.push({ x, y });
      if (branch[idx] && pts.length > 1) break;
      // 找下一个未访问邻接
      let nx = -1, ny = -1;
      for (const [dx, dy] of dirs) {
        const tx = x + dx, ty = y + dy;
        if (tx < 0 || ty < 0 || tx >= w || ty >= h) continue;
        const ti = ty * w + tx;
        if (!skel[ti] || visited[ti] || ti === prev) continue;
        nx = tx; ny = ty;
        break;
      }
      if (nx < 0) break;
      prev = idx;
      x = nx; y = ny;
    }
    if (pts.length >= minLen) {
      // 直线拟合（首尾 + 最大偏差检查，超差则分段）
      fitPolyline(pts, minLen, lines);
    }
  };

  const fitPolyline = (pts: { x: number; y: number }[], minLen: number, out: AIWallSeg[]): void => {
    // 简单递归：首尾连线，最大偏离点递归分割
    const split = (a: number, b: number): void => {
      if (b - a < 1) return;
      const p1 = pts[a], p2 = pts[b];
      const dx = p2.x - p1.x, dy = p2.y - p1.y;
      const len2 = dx * dx + dy * dy;
      let maxDist = 0, maxIdx = -1;
      for (let i = a + 1; i < b; i++) {
        const d = Math.abs(dy * pts[i].x - dx * pts[i].y + p2.x * p1.y - p2.y * p1.x) / Math.sqrt(Math.max(len2, 1));
        if (d > maxDist) { maxDist = d; maxIdx = i; }
      }
      if (maxIdx >= 0 && maxDist > 3) {
        split(a, maxIdx);
        split(maxIdx, b);
      } else if (b - a >= minLen - 1) {
        out.push({
          x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y,
          thickness: 1, confidence: 0.85,
        });
      }
    };
    split(0, pts.length - 1);
  };

  for (let i = 0; i < w * h; i++) {
    if (skel[i] && !visited[i] && degree[i] <= 2) trace(i);
  }
  // 剩余闭环（无端点的环形骨架）
  for (let i = 0; i < w * h; i++) {
    if (skel[i] && !visited[i]) trace(i);
  }
  return lines;
}

// ═══════════════════════════════════════
// 后处理：模型输出 → FloorPlan
// ═══════════════════════════════════════

export interface PostprocessInput {
  /** [44, size, size] float32（ONNX 输出已 squeeze batch） */
  pred: Float32Array;
  size: number;
  /** 原图尺寸（用于坐标还原） */
  origW: number;
  origH: number;
  preprocess: AIPreprocessResult;
}

/**
 * 模型输出 → AIResult
 * @param pred  [44, size, size] 模型原始输出（未插值到原图）
 */
export function postprocessAI(input: PostprocessInput): AIResult {
  const { pred, size, origW, origH, preprocess } = input;
  const { scale, padX, padY, outW, outH } = preprocess;
  const debugInfo: string[] = [];

  // 1. 拆分 + softmax/argmax
  const rooms = softmaxArgmax(pred, 21, 12, size, size);
  const icons = softmaxArgmax(pred, 33, 11, size, size);
  const roomMask = rooms.argmax;
  const iconMask = icons.argmax;
  // 1b. 图标置信度过滤：低置信像素 → Empty（消灭门窗碎片噪声）。
  // ★ 房间 mask 不做像素级过滤：房产平面图（细墙线风格）模型置信度天然偏低，
  //   过滤会把完整房间"打洞"成碎片 → 多个重叠 bbox → "识别拥挤"；
  //   房间靠连通域平均置信度（AI_MIN_ROOM_AREA_PROB）+ 碎片合并保证质量
  for (let p = 0; p < size * size; p++) {
    if (icons.maxProb[p] < AI_MIN_ICON_CONFIDENCE) iconMask[p] = 0;
  }

  // 2. 去 padding（只在有效图区域操作）
  const validW = outW, validH = outH;

  // 3. 房间连通域（类 1-11，排除 Background 0 / Wall 2 / Railing 8）
  const roomAreas: { classId: number; minX: number; minY: number; maxX: number; maxY: number; prob: number }[] = [];
  const roomClsCount = new Map<number, number>();
  for (let cls = 1; cls < 12; cls++) {
    if (cls === 2 || cls === 8 || cls === 1 || cls === 10) continue; // Wall/Railing/Outdoor/Garage 不建房间
    const mask = new Uint8Array(size * size);
    for (let y = padY; y < padY + validH; y++) {
      for (let x = padX; x < padX + validW; x++) {
        const p = y * size + x;
        if (roomMask[p] === cls) mask[p] = 1;
      }
    }
    const minArea = Math.max(80, (validW * validH) / 800);
    const cc = connectedComponents(mask, size, size, minArea);
    for (let i = 0; i < cc.count; i++) {
      const s = cc.stats[i];
      // 平均概率
      let probSum = 0, cnt = 0;
      for (let y = s.minY; y <= s.maxY; y++) {
        for (let x = s.minX; x <= s.maxX; x++) {
          const p = y * size + x;
          if (mask[p]) { probSum += rooms.maxProb[p]; cnt++; }
        }
      }
      roomAreas.push({
        classId: cls,
        minX: s.minX, minY: s.minY, maxX: s.maxX, maxY: s.maxY,
        prob: cnt > 0 ? probSum / cnt : 0,
      });
      roomClsCount.set(cls, (roomClsCount.get(cls) || 0) + 1);
    }
  }
  debugInfo.push(`AI 房间实例: ${roomAreas.length} 个 (${[...roomClsCount.entries()].map(([c, n]) => `${AI_ROOM_CLASSES[c]}=${n}`).join(', ')})`);

  // 4. 门/窗连通域（icon class 2 Door / 1 Window）
  const doors: DoorPosition[] = [];
  const windows: AIResult['windows'] = [];
  const iconAreas: { classId: number; minX: number; minY: number; maxX: number; maxY: number }[] = [];
  for (const cls of [2, 1]) {
    const mask = new Uint8Array(size * size);
    for (let y = padY; y < padY + validH; y++) {
      for (let x = padX; x < padX + validW; x++) {
        const p = y * size + x;
        if (iconMask[p] === cls) mask[p] = 1;
      }
    }
    const minArea = Math.max(20, (validW * validH) / 4000);
    const cc = connectedComponents(mask, size, size, minArea);
    for (let i = 0; i < cc.count; i++) {
      const s = cc.stats[i];
      iconAreas.push({ classId: cls, minX: s.minX, minY: s.minY, maxX: s.maxX, maxY: s.maxY });
    }
  }
  // 门/窗方向判定：bbox 中心到四边距离最小者
  // ★ 修复：padX/padY 分别还原（原实现 `padX > 0 ? padX : padY` 在双轴均 padding 时错位）
  const toOrigX = (v: number): number => Math.round((v - padX) / scale);
  const toOrigY = (v: number): number => Math.round((v - padY) / scale);
  for (const a of iconAreas) {
    const cx = (a.minX + a.maxX) / 2;
    const cy = (a.minY + a.maxY) / 2;
    const dL = cx - padX, dR = padX + validW - cx, dT = cy - padY, dB = padY + validH - cy;
    const minD = Math.min(dL, dR, dT, dB);
    const wallSide = minD === dT ? 'north' : minD === dB ? 'south' : minD === dL ? 'west' : 'east';
    // 面积占比过滤：过小=噪声，过大=把房间/墙体误判为门窗
    const iconAreaRatio = (a.maxX - a.minX) * (a.maxY - a.minY) / (validW * validH);
    if (a.classId === 2 && (iconAreaRatio < 0.0001 || iconAreaRatio > 0.03)) continue;
    if (a.classId === 1 && (iconAreaRatio < 0.0002 || iconAreaRatio > 0.06)) continue;
    const x = toOrigX(a.minX), y = toOrigY(a.minY);
    const wPx = Math.max(1, Math.round((a.maxX - a.minX) / scale));
    const hPx = Math.max(1, Math.round((a.maxY - a.minY) / scale));
    if (a.classId === 2) {
      // 门宽上限（原图 220px），防大块误判；下限保持最小可见 30px
      if (wPx > 220) continue;
      doors.push({ x, y, width: Math.max(wPx, 30), height: Math.max(hPx, 10), direction: wallSide as DoorPosition['direction'], isMain: doors.length === 0 });
    } else {
      windows.push({ x, y, width: wPx, height: hPx, wallSide });
    }
  }
  debugInfo.push(`AI 门: ${doors.length} 个, 窗: ${windows.length} 个`);

  // 5. 墙线：Wall 类 mask → 细化 → 线段
  const wallMask = new Uint8Array(size * size);
  for (let y = padY; y < padY + validH; y++) {
    for (let x = padX; x < padX + validW; x++) {
      const p = y * size + x;
      if (roomMask[p] === 2) wallMask[p] = 1;
    }
  }
  const skel = zhangSuenThinning(wallMask, size, size);
  const minWallLen = Math.max(12, Math.round(validW / 60));
  let rawLines = skeletonToLines(skel, size, size, minWallLen);

  // 6. 坐标还原到原图 + 过滤
  const walls: AIWallSeg[] = [];
  const seen = new Set<string>();
  for (const l of rawLines) {
    const x1 = (l.x1 - padX) / scale;
    const y1 = (l.y1 - padY) / scale;
    const x2 = (l.x2 - padX) / scale;
    const y2 = (l.y2 - padY) / scale;
    // 过滤越界
    if (x1 < 0 || y1 < 0 || x2 >= origW || y2 >= origH || x1 >= origW || y1 >= origH || x2 < 0 || y2 < 0) continue;
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < minWallLen / scale * 0.8) continue;
    // 近似去重（同位置同长度）
    const key = `${Math.round(x1 / 8)},${Math.round(y1 / 8)},${Math.round(x2 / 8)},${Math.round(y2 / 8)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    walls.push({
      x1: Math.round(x1), y1: Math.round(y1),
      x2: Math.round(x2), y2: Math.round(y2),
      thickness: Math.max(4, Math.round(10 / scale)),
      confidence: 0.8,
    });
  }
  // 6b. 共线合并 + 孤立段过滤（与传统 CV 管线同源，消除骨架碎段）
  // 阈值放宽：AI 墙段来自 Wall mask 细化，比 CV 线稿可靠，minLen 按 24 骨架像素折算
  const merged = mergeCollinearWalls(walls, 5, Math.max(8, Math.round(20 / scale)));
  const cleaned = filterIsolatedWalls(merged, Math.max(12, Math.round(24 / scale)), Math.max(8, Math.round(16 / scale)));
  walls.length = 0;
  walls.push(...cleaned);
  rawLines = [];
  debugInfo.push(`AI 墙段: ${walls.length} 条`);

  // 7. 房间 → FloorPlanRoom：先合并重叠碎片（同一物理房间被切碎时 bbox 高度重叠），
  //    再转原图坐标（bbox 重叠 > 50% 视为同一房间，取并集 + 高置信度类型）
  roomAreas.sort((a, b) => b.prob - a.prob); // 高置信度优先，先处理者成为合并主体
  const mergedRooms: { classId: number; minX: number; minY: number; maxX: number; maxY: number; prob: number }[] = [];
  const smallOthers: typeof mergedRooms = []; // 小 Other 碎片：不参与合并，合并后独立判定
  let mergedCount = 0;
  for (const a of roomAreas) {
    const type = ROOM_TYPE_MAP[a.classId];
    if (!type) continue;
    // 低置信连通域 → 噪声，丢弃（高置信度优先排序后此处是保底过滤）
    if (a.prob < AI_MIN_ROOM_AREA_PROB) continue;
    let absorbed = false;
    const areaPx = (a.maxX - a.minX + 1) * (a.maxY - a.minY + 1);
    // 小 Other(11) 碎片不参与合并：否则会把相邻主要房间（客厅/卧室）吸收为“其他房间”
    if (a.classId === 11 && areaPx / (validW * validH) < 0.02) {
      smallOthers.push({ ...a });
      continue;
    }
    for (const m of mergedRooms) {
      const ix = Math.min(a.maxX, m.maxX) - Math.max(a.minX, m.minX);
      const iy = Math.min(a.maxY, m.maxY) - Math.max(a.minY, m.minY);
      if (ix > 0 && iy > 0) {
        const inter = ix * iy;
        const mArea = (m.maxX - m.minX + 1) * (m.maxY - m.minY + 1);
        const minArea = Math.min(areaPx, mArea);
        // 合并条件：重叠 > 50% 且面积比悬殊（小者 < 大者 70%）——
        // 打洞碎片 vs 主体面积差大；面积相近的相邻真实房间（如并排卫生间）不误并
        if (inter / minArea > 0.5 && minArea / Math.max(areaPx, mArea) < 0.7) {
          debugInfo.push(`  合并: ${AI_ROOM_CLASSES[a.classId]}(${a.minX},${a.minY},${a.maxX - a.minX}x${a.maxY - a.minY}) → ${AI_ROOM_CLASSES[m.classId]}(${m.minX},${m.minY},${m.maxX - m.minX}x${m.maxY - m.minY}) inter/min=${(inter / minArea).toFixed(2)}`);
          // 类型保底：被吸收者是主要房型（卧室/客厅/厨房/卫生间）且面积占比 > 20%
          // 时，覆盖主体的 storage/other 类——模型对主要类识别更可信，避免大房间被标成储物间
          const isPrimary = a.classId === 5 || a.classId === 4 || a.classId === 3 || a.classId === 6;
          const isWeak = m.classId === 9 || m.classId === 11 || m.classId === 7;
          if (isPrimary && isWeak && areaPx / mArea > 0.2) {
            m.classId = a.classId;
          }
          m.minX = Math.min(m.minX, a.minX);
          m.maxX = Math.max(m.maxX, a.maxX);
          m.minY = Math.min(m.minY, a.minY);
          m.maxY = Math.max(m.maxY, a.maxY);
          m.prob = Math.max(m.prob, a.prob);
          absorbed = true;
          mergedCount++;
          break;
        }
      }
    }
    if (!absorbed) mergedRooms.push({ ...a });
  }

  // 7a. 小 Other 碎片判定：面积 < 图 2% 的 Other(11) 碎片（主房间 mask 被打洞后的残余），
  //     与任何合并后房间重叠占比 > OTHER_FRAG_RATIO 即丢弃；独立/轻微接触（如真实小储物间）保留
  const OTHER_FRAG_RATIO = 0.5; // TODO: 按诊断数据调优
  let droppedOther = 0;
  for (const a of smallOthers) {
    const aArea = (a.maxX - a.minX + 1) * (a.maxY - a.minY + 1);
    let maxOverlap = 0;
    for (const m of mergedRooms) {
      const ix = Math.min(a.maxX, m.maxX) - Math.max(a.minX, m.minX);
      const iy = Math.min(a.maxY, m.maxY) - Math.max(a.minY, m.minY);
      if (ix > 0 && iy > 0) {
        const inter = ix * iy;
        const mArea = (m.maxX - m.minX + 1) * (m.maxY - m.minY + 1);
        maxOverlap = Math.max(maxOverlap, inter / Math.min(aArea, mArea));
      }
    }
    if (maxOverlap > OTHER_FRAG_RATIO) { droppedOther++; }
    else { mergedRooms.push(a); debugInfo.push(`  小Other保留: (${a.minX},${a.minY},${a.maxX - a.minX}x${a.maxY - a.minY}) 重叠=${maxOverlap.toFixed(2)}`); }
  }
  debugInfo.push(`AI 房间碎片合并: ${mergedCount} 次, 丢弃重叠 Other: ${droppedOther} 个`);

  // 7b. 部分重叠收缩：bbox 重叠 15%-50%（未达合并阈值）的房间对是相邻房间的边界侵入，
  //     沿重叠轴收缩重叠占比更大者（消除"拥挤"），收缩后过小的块在输出时被过滤
  for (let i = 0; i < mergedRooms.length; i++) {
    for (let j = 0; j < mergedRooms.length; j++) {
      if (i === j) continue;
      const a = mergedRooms[i], b = mergedRooms[j];
      const ix = Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX);
      const iy = Math.min(a.maxY, b.maxY) - Math.max(a.minY, b.minY);
      if (ix <= 0 || iy <= 0) continue;
      const inter = ix * iy;
      const ratioA = inter / ((a.maxX - a.minX + 1) * (a.maxY - a.minY + 1));
      const ratioB = inter / ((b.maxX - b.minX + 1) * (b.maxY - b.minY + 1));
      if (ratioA < 0.1 && ratioB < 0.1) continue; // 轻微接触不处理（<10% 视为噪声级侵入）
      // 收缩重叠占比更大者，沿重叠轴推向对方边界外
      const shrink = ratioA >= ratioB ? a : b;
      const other = shrink === a ? b : a;
      if (ix < iy) {
        if (shrink.maxX > other.maxX && shrink.minX < other.maxX) shrink.minX = other.maxX;
        else if (shrink.minX < other.minX && shrink.maxX > other.minX) shrink.maxX = other.minX;
      } else {
        if (shrink.maxY > other.maxY && shrink.minY < other.maxY) shrink.minY = other.maxY;
        else if (shrink.minY < other.minY && shrink.maxY > other.minY) shrink.maxY = other.minY;
      }
    }
  }

  // 7c. 完全包含碎片剔除：小 bbox 完全在大 bbox 内且面积 < 大者 30% 时，
  //     视为同一物理房间的误判碎片（7b 收缩无法处理完全包含的情况）
  let removedContained = 0;
  for (let i = 0; i < mergedRooms.length; i++) {
    const a = mergedRooms[i];
    const aArea = (a.maxX - a.minX + 1) * (a.maxY - a.minY + 1);
    for (let j = mergedRooms.length - 1; j >= 0; j--) {
      if (i === j) continue;
      const b = mergedRooms[j];
      const bArea = (b.maxX - b.minX + 1) * (b.maxY - b.minY + 1);
      const inner = bArea <= aArea ? b : a;
      const outer = inner === b ? a : b;
      const innerArea = Math.min(aArea, bArea);
      if (inner.minX >= outer.minX && inner.maxX <= outer.maxX &&
        inner.minY >= outer.minY && inner.maxY <= outer.maxY &&
        innerArea < 0.3 * Math.max(aArea, bArea)) {
        // 完全包含 + 小块占比 < 30% → 删除小块
        mergedRooms.splice(j, 1);
        removedContained++;
        if (j < i) i--; // 删除发生在 i 之前时修正索引
      }
    }
  }
  debugInfo.push(`AI 完全包含碎片剔除: ${removedContained} 个`);

  // 7d. 边缘房间过滤：紧贴图像边缘（<12px）且面积 < 图 8% 的房间丢弃。
  //     ★ 实测：照片/图纸边缘的横梁、边框被模型识别成小房间（download 图顶部
  //       两个假卫生间），其 bbox 边墙增强产生悬空墙线噪声，且因贴近自身 bbox
  //       逃过 6d 悬空段过滤；真实房间不会贴边 <12px 且面积 <8%
  {
    const edgeRoomMargin = Math.max(6, Math.round(12 / scale)); // 原图 12px
    const totalArea = validW * validH;
    const before = mergedRooms.length;
    const kept = mergedRooms.filter((a) => {
      const x1 = (a.minX - padX) / scale, y1 = (a.minY - padY) / scale;
      const x2 = (a.maxX + 1 - padX) / scale, y2 = (a.maxY + 1 - padY) / scale;
      const areaFrac = ((a.maxX - a.minX + 1) * (a.maxY - a.minY + 1)) / totalArea;
      const atEdge = x1 < edgeRoomMargin || y1 < edgeRoomMargin || x2 > origW - edgeRoomMargin || y2 > origH - edgeRoomMargin;
      return !(atEdge && areaFrac < 0.08);
    });
    mergedRooms.length = 0;
    mergedRooms.push(...kept);
    debugInfo.push(`AI 边缘房间过滤: 移除 ${before - kept.length} 个`);
  }

  // 6c. 房间 bbox 边墙增强：房产平面图墙线细、模型 Wall 类响应弱，
  //     房间 bbox 四条边即墙线近似位置，补入墙段并与 Wall 类墙段合并去重。
  //     ★ 图像边缘 30px 内的边不补：照片/图纸边缘的 bbox 边大概率是图纸外框
  //       或照片边缘（误判为墙），且实测会产生悬空墙线噪声（用户图顶部红带）
  {
    const bboxWalls: AIWallSeg[] = [];
    const minEdge = Math.max(24, Math.round(50 / scale)); // 太短的边不构成墙
    const edgeMargin = Math.max(12, Math.round(30 / scale)); // 原图 30px → 模型坐标系
    for (const a of mergedRooms) {
      const x1 = (a.minX - padX) / scale, y1 = (a.minY - padY) / scale;
      const x2 = (a.maxX + 1 - padX) / scale, y2 = (a.maxY + 1 - padY) / scale;
      if (x1 >= edgeMargin && x2 <= origW - edgeMargin) {
        if (x2 - x1 >= minEdge) {
          bboxWalls.push({ x1, y1, x2, y2: y1, thickness: 4, confidence: 0.55 });
          bboxWalls.push({ x1, y1: y2, x2, y2, thickness: 4, confidence: 0.55 });
        }
      }
      if (y1 >= edgeMargin && y2 <= origH - edgeMargin) {
        if (y2 - y1 >= minEdge) {
          bboxWalls.push({ x1, y1, x2: x1, y2, thickness: 4, confidence: 0.55 });
          bboxWalls.push({ x1: x2, y1, x2, y2, thickness: 4, confidence: 0.55 });
        }
      }
    }
    debugInfo.push(`AI bbox 边墙增强: ${bboxWalls.length} 条 (边缘${edgeMargin}px内跳过)`);
    const all = [...bboxWalls, ...walls];
    const mergedAll = mergeCollinearWalls(all, 5, Math.max(8, Math.round(20 / scale)));
    const seen2 = new Set<string>();
    const dedup: AIWallSeg[] = [];
    for (const l of mergedAll) {
      const key = `${Math.round(l.x1 / 8)},${Math.round(l.y1 / 8)},${Math.round(l.x2 / 8)},${Math.round(l.y2 / 8)}`;
      if (seen2.has(key)) continue;
      seen2.add(key);
      dedup.push(l);
    }
    walls.length = 0;
    walls.push(...dedup);
    debugInfo.push(`AI 墙段(含 bbox 边墙): ${walls.length} 条`);
  }

  // 6d. 悬空墙段过滤：与所有房间 bbox 相距 > 30px 的墙段丢弃。
  //     ★ 实测：照片/图纸边缘的横梁、外框被模型 Wall 类误判为墙，产生
  //       不与任何房间相关的悬空长线（用户图顶部红带），真实墙线必构成
  //       或贴近房间边界，bbox 边墙增强已覆盖房间四边，此处删悬空段
  {
    const wallMargin = Math.max(16, Math.round(30 / scale)); // 原图 30px
    const wallKeep: AIWallSeg[] = [];
    let removedHang = 0;
    for (const l of walls) {
      let near = false;
      for (const a of mergedRooms) {
        const ex1 = (a.minX - padX) / scale - wallMargin;
        const ey1 = (a.minY - padY) / scale - wallMargin;
        const ex2 = (a.maxX + 1 - padX) / scale + wallMargin;
        const ey2 = (a.maxY + 1 - padY) / scale + wallMargin;
        const lx1 = Math.min(l.x1, l.x2), lx2 = Math.max(l.x1, l.x2);
        const ly1 = Math.min(l.y1, l.y2), ly2 = Math.max(l.y1, l.y2);
        if (lx2 >= ex1 && lx1 <= ex2 && ly2 >= ey1 && ly1 <= ey2) { near = true; break; }
      }
      if (near) wallKeep.push(l);
      else removedHang++;
    }
    walls.length = 0;
    walls.push(...wallKeep);
    debugInfo.push(`AI 悬空墙段过滤: 移除 ${removedHang} 条`);
  }

  const roomsOut: FloorPlanRoom[] = [];
  const used = new Set<string>();
  let roomId = 1;
  for (const a of mergedRooms) {
    const x = Math.max(0, Math.round((a.minX - padX) / scale));
    const y = Math.max(0, Math.round((a.minY - padY) / scale));
    const wPx = Math.max(1, Math.round((a.maxX - a.minX) / scale));
    const hPx = Math.max(1, Math.round((a.maxY - a.minY) / scale));
    if (wPx < 20 || hPx < 20) continue;
    const key = `${Math.round(x / 20)},${Math.round(y / 20)},${Math.round(wPx / 20)},${Math.round(hPx / 20)}`;
    if (used.has(key)) continue;
    used.add(key);
    roomsOut.push({
      id: `ai_r${roomId++}`,
      name: ROOM_NAME_MAP[a.classId] ?? '其他',
      type: ROOM_TYPE_MAP[a.classId]!,
      x, y, width: wPx, height: hPx,
    });
  }

  // 8. 置信度：房间概率均值 + 覆盖度
  const roomProb = roomAreas.length > 0
    ? roomAreas.reduce((s, r) => s + r.prob, 0) / roomAreas.length : 0;
  const wallRatio = walls.length >= 4 ? Math.min(0.3, 0.06 * walls.length) : 0;
  const roomBonus = roomsOut.length >= 2 ? 0.3 : roomsOut.length === 1 ? 0.15 : 0;
  const confidence = Math.min(1, roomProb * 0.4 + roomBonus + wallRatio);

  const floorPlan: FloorPlan = {
    id: `ai_${Date.now()}`,
    name: 'AI识别户型',
    rooms: roomsOut,
    doors,
    dimensions: { width: origW, height: origH },
    orientation: 0,
  };

  return {
    floorPlan, confidence, walls, doors, windows,
    roomMask, iconMask,
    debugInfo,
  };
}

/** 便捷入口：RGB 图像 → 推理输出（配合调用方执行 ONNX session.run） */
/**
 * 组装户型推断的输入（内部构造器）。
 *
 * @unwired 已知未接线（B4851）：`floorplan_ai` 内部用；外部无需组装这一步（面板传原始识别结果）。
 */
export function buildInferenceInput(rgb: Uint8Array, w: number, h: number, size = AI_INPUT_SIZE):
  { tensor: Float32Array; size: number } {
  const pp = preprocessAI(rgb, w, h, size);
  return { tensor: pp.tensor, size: pp.size };
}
