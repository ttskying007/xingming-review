/**
 * 户型识别 - 形态学与几何纯函数工具
 *
 * 无 DOM 依赖，主线程引擎（floorplan_recognition.ts）与 Web Worker
 * （floorplan_worker.ts）共享同一实现，避免双份算法漂移。
 *
 * 覆盖计划板块4 point 1 的算法优化：
 * - Otsu 自适应二值化阈值（替代固定阈值）
 * - 形态学闭运算（膨胀+腐蚀）连接断墙
 * - 共线墙段合并（角度差 <5° 且间距 <墙厚）
 * - 剔除孤立短线段（<最小墙长 且 无邻接墙）
 * - 过滤面积过小/走廊误判房间
 *
 * 架构位置：src/engine/fengshui/yang/floorplan_morphology.ts
 */

// ═══════════════════════════════════════
// 本地几何类型（与引擎侧结构兼容，最小字段约束）
// ═══════════════════════════════════════

export interface WallSeg {
  x1: number; y1: number;
  x2: number; y2: number;
  thickness: number;
  confidence: number;
}

export interface RoomBox {
  x: number; y: number;
  width: number; height: number;
}

// ═══════════════════════════════════════
// 二值化：Otsu 自适应阈值
// ═══════════════════════════════════════

/**
 * Otsu 大津法：从灰度直方图求使类间方差最大的阈值。
 * @param gray 灰度像素（0-255）
 * @returns 最佳阈值（0-255）；空输入回退 128
 */
export function otsuThreshold(gray: Uint8Array | number[]): number {
  const hist = new Array(256).fill(0);
  const total = gray.length;
  if (total === 0) return 128;
  for (let i = 0; i < total; i++) {
    const v = gray[i] | 0;
    hist[v < 0 ? 0 : v > 255 ? 255 : v]++;
  }

  let sum = 0;
  for (let t = 0; t < 256; t++) sum += t * hist[t];

  let sumB = 0;
  let wB = 0;
  let maxVar = -1;
  let firstT = 128;
  let lastT = 128;

  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (wB === 0) continue;
    const wF = total - wB;
    if (wF === 0) break;
    sumB += t * hist[t];
    const mB = sumB / wB;
    const mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) * (mB - mF);
    if (between > maxVar + 1e-6) {
      maxVar = between;
      firstT = t;
      lastT = t;
    } else if (between >= maxVar - 1e-6) {
      // 并列最大：扩展平台区间，最终取中点，使阈值落在两峰之间
      lastT = t;
    }
  }
  return Math.round((firstT + lastT) / 2);
}

/**
 * 二值化：>= threshold → 255，否则 0。
 */
export function binarize(gray: Uint8Array | number[], threshold: number): Uint8Array {
  const out = new Uint8Array(gray.length);
  for (let i = 0; i < gray.length; i++) {
    out[i] = gray[i] >= threshold ? 255 : 0;
  }
  return out;
}

// ═══════════════════════════════════════
// 形态学：膨胀 / 腐蚀 / 闭运算（3x3 结构元）
// ═══════════════════════════════════════

/**
 * 膨胀：任一 3x3 邻域含前景(255)则输出前景。
 */
export function dilate(bin: Uint8Array, w: number, h: number): Uint8Array {
  const out = new Uint8Array(bin.length);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let on = 0;
      for (let dy = -1; dy <= 1 && !on; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= h) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= w) continue;
          if (bin[ny * w + nx] === 255) { on = 1; break; }
        }
      }
      out[y * w + x] = on ? 255 : 0;
    }
  }
  return out;
}

/**
 * 腐蚀：3x3 邻域全为前景(255)才输出前景。边界像素若邻域越界则视为腐蚀掉。
 */
export function erode(bin: Uint8Array, w: number, h: number): Uint8Array {
  const out = new Uint8Array(bin.length);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let all = 1;
      for (let dy = -1; dy <= 1 && all; dy++) {
        const ny = y + dy;
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= w || ny < 0 || ny >= h || bin[ny * w + nx] !== 255) {
            all = 0; break;
          }
        }
      }
      out[y * w + x] = all ? 255 : 0;
    }
  }
  return out;
}

/**
 * 形态学闭运算：先膨胀后腐蚀，用于连接断裂的墙体边缘。
 * @param iterations 迭代次数（默认 1）
 */
export function morphologyClose(bin: Uint8Array, w: number, h: number, iterations = 1): Uint8Array {
  let cur = bin;
  for (let i = 0; i < iterations; i++) cur = dilate(cur, w, h);
  for (let i = 0; i < iterations; i++) cur = erode(cur, w, h);
  return cur;
}

// ═══════════════════════════════════════
// 墙段几何：共线合并 / 孤立剔除
// ═══════════════════════════════════════

function segAngleDeg(s: WallSeg): number {
  // 归一化到 [0,180) 无向角
  let a = Math.atan2(s.y2 - s.y1, s.x2 - s.x1) * 180 / Math.PI;
  a = ((a % 180) + 180) % 180;
  return a;
}

function segLength(s: WallSeg): number {
  return Math.hypot(s.x2 - s.x1, s.y2 - s.y1);
}

function angleDiffDeg(a: number, b: number): number {
  let d = Math.abs(a - b) % 180;
  if (d > 90) d = 180 - d;
  return d;
}

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}

/** 点到直线（由线段所在无限直线）的垂距 */
function pointToLineDist(px: number, py: number, s: WallSeg): number {
  const dx = s.x2 - s.x1;
  const dy = s.y2 - s.y1;
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) return dist(px, py, s.x1, s.y1);
  return Math.abs(dy * px - dx * py + s.x2 * s.y1 - s.y2 * s.x1) / len;
}

/**
 * 共线墙段合并：角度差 < angleTolDeg 且端点间距 < gapTol 且横向偏移 < 墙厚 时，
 * 合并为一条覆盖两者投影极值的长墙段。迭代直到稳定。
 */
export function mergeCollinearWalls(
  walls: WallSeg[],
  angleTolDeg = 5,
  gapTol = 8
): WallSeg[] {
  let segs = walls.slice();
  let changed = true;
  let guard = 0;
  while (changed && guard < 50) {
    changed = false;
    guard++;
    const used = new Array(segs.length).fill(false);
    const next: WallSeg[] = [];
    for (let i = 0; i < segs.length; i++) {
      if (used[i]) continue;
      let cur = segs[i];
      used[i] = true;
      for (let j = i + 1; j < segs.length; j++) {
        if (used[j]) continue;
        const other = segs[j];
        if (angleDiffDeg(segAngleDeg(cur), segAngleDeg(other)) > angleTolDeg) continue;
        // 横向偏移：other 端点到 cur 直线的垂距，需小于墙厚
        const lateral = Math.max(
          pointToLineDist(other.x1, other.y1, cur),
          pointToLineDist(other.x2, other.y2, cur)
        );
        const maxThick = Math.max(cur.thickness, other.thickness, 1);
        if (lateral > maxThick) continue;
        // 端点间距：任一端点对之间的最小距离需小于 gapTol（或重叠）
        const gaps = [
          dist(cur.x2, cur.y2, other.x1, other.y1),
          dist(cur.x1, cur.y1, other.x2, other.y2),
          dist(cur.x1, cur.y1, other.x1, other.y1),
          dist(cur.x2, cur.y2, other.x2, other.y2),
        ];
        if (Math.min(...gaps) > gapTol) continue;
        cur = mergeTwo(cur, other);
        used[j] = true;
        changed = true;
      }
      next.push(cur);
    }
    segs = next;
  }
  return segs;
}

/** 沿主方向取四端点投影极值，合并两段为一段 */
function mergeTwo(a: WallSeg, b: WallSeg): WallSeg {
  const pts = [
    { x: a.x1, y: a.y1 }, { x: a.x2, y: a.y2 },
    { x: b.x1, y: b.y1 }, { x: b.x2, y: b.y2 },
  ];
  // 主方向单位向量取较长段
  const base = segLength(a) >= segLength(b) ? a : b;
  let ux = base.x2 - base.x1;
  let uy = base.y2 - base.y1;
  const ul = Math.hypot(ux, uy) || 1;
  ux /= ul; uy /= ul;
  let minP = Infinity, maxP = -Infinity;
  let minPt = pts[0], maxPt = pts[0];
  for (const p of pts) {
    const proj = p.x * ux + p.y * uy;
    if (proj < minP) { minP = proj; minPt = p; }
    if (proj > maxP) { maxP = proj; maxPt = p; }
  }
  const totalLen = segLength(a) + segLength(b);
  return {
    x1: minPt.x, y1: minPt.y,
    x2: maxPt.x, y2: maxPt.y,
    thickness: Math.max(a.thickness, b.thickness),
    // 置信度按长度加权，长墙更可信
    confidence: totalLen > 0
      ? (a.confidence * segLength(a) + b.confidence * segLength(b)) / totalLen
      : Math.max(a.confidence, b.confidence),
  };
}

/**
 * 剔除孤立短墙：长度 < minLen 且无任何端点与其他墙端点相邻（距离 < connectTol）的墙段删除。
 * 长墙即便孤立也保留（可能是外墙单边）。
 */
export function filterIsolatedWalls(
  walls: WallSeg[],
  minLen = 30,
  connectTol = 12
): WallSeg[] {
  return walls.filter((wall, i) => {
    if (segLength(wall) >= minLen) return true;
    for (let j = 0; j < walls.length; j++) {
      if (j === i) continue;
      const o = walls[j];
      const endpoints: Array<[number, number]> = [
        [wall.x1, wall.y1], [wall.x2, wall.y2],
      ];
      const otherEnds: Array<[number, number]> = [
        [o.x1, o.y1], [o.x2, o.y2],
      ];
      for (const [ex, ey] of endpoints) {
        for (const [ox, oy] of otherEnds) {
          if (dist(ex, ey, ox, oy) < connectTol) return true;
        }
      }
    }
    return false;
  });
}

// ═══════════════════════════════════════
// 房间过滤：小面积 / 走廊误判
// ═══════════════════════════════════════

/**
 * 过滤面积过小与走廊误判房间。
 * @param minArea 最小面积（像素²），小于则剔除
 * @param corridorRatio 长宽比阈值：超过则判为走廊状（默认 6，即极狭长）——仅当面积也偏小才剔除
 */
export function filterSmallRooms<T extends RoomBox>(
  rooms: T[],
  minArea: number,
  corridorRatio = 6
): T[] {
  return rooms.filter((r) => {
    const area = r.width * r.height;
    if (area < minArea) return false;
    const long = Math.max(r.width, r.height);
    const short = Math.max(1, Math.min(r.width, r.height));
    const ratio = long / short;
    // 极狭长且面积不足 2 倍最小面积 → 判为走廊误判
    if (ratio >= corridorRatio && area < minArea * 2) return false;
    return true;
  });
}

// ═══════════════════════════════════════
// 分步置信度聚合
// ═══════════════════════════════════════

/**
 * 按权重聚合各识别步骤的置信度，返回 0-1。
 * @param steps 每步 { value: 0-1, weight }；总权重归一化。
 */
export function stepConfidence(steps: Array<{ value: number; weight: number }>): number {
  let sum = 0;
  let wsum = 0;
  for (const s of steps) {
    const v = Math.max(0, Math.min(1, s.value));
    const w = Math.max(0, s.weight);
    sum += v * w;
    wsum += w;
  }
  if (wsum === 0) return 0;
  return Math.max(0, Math.min(1, sum / wsum));
}

/**
 * R2-4: 从边缘命中数组提取连续 run（允许 gapTolerance 间隔）。
 *
 * PPHT 分段提取的核心逻辑：沿候选直线扫描得到边缘命中数组后，
 * 用本函数切分为若干连续段，每段返回起止索引与覆盖率（命中数/段长）。
 *
 * @param hits 边缘命中数组（沿直线逐像素采样）
 * @param gapTolerance 允许的连续未命中数（超过则断开）
 * @param minLength 最小段长（索引数），短于此丢弃
 * @returns 每段 { start, end, coverage }（coverage ∈ [0,1]）
 */
export function extractEdgeRuns(
  hits: boolean[],
  gapTolerance: number,
  minLength: number,
): Array<{ start: number; end: number; coverage: number }> {
  const runs: Array<{ start: number; end: number; coverage: number }> = [];
  let runStart = -1;
  let gapCount = 0;

  for (let s = 0; s < hits.length; s++) {
    if (hits[s]) {
      if (runStart === -1) runStart = s;
      gapCount = 0;
    } else {
      if (runStart !== -1) {
        gapCount++;
        if (gapCount > gapTolerance) {
          const runEnd = s - gapCount;
          const runLen = runEnd - runStart + 1;
          if (runLen >= minLength) {
            const hitCount = hits.slice(runStart, runEnd + 1).filter(Boolean).length;
            runs.push({ start: runStart, end: runEnd, coverage: hitCount / runLen });
          }
          runStart = -1;
          gapCount = 0;
        }
      }
    }
  }
  // 处理末尾 run
  if (runStart !== -1) {
    const runEnd = hits.length - 1 - gapCount;
    const runLen = runEnd - runStart + 1;
    if (runLen >= minLength) {
      const hitCount = hits.slice(runStart, runEnd + 1).filter(Boolean).length;
      runs.push({ start: runStart, end: runEnd, coverage: hitCount / runLen });
    }
  }
  return runs;
}

// ═══════════════════════════════════════
// 识别阈值决策（Worker 与主线程共享，纯函数便于回归测试）
// ═══════════════════════════════════════

export interface RecognitionThresholds {
  cannyLow: number;
  cannyHigh: number;
  houghThreshold: number;
}

/**
 * 解析识别阈值：显式参数优先；缺省回退固定阈值 50/150/80。
 * 注意：曾用 edgePixelCount*0.15 自适应 Hough 阈值，在 2000px 级图纸上
 * 被放大到数千~数万，墙线投票（数百）全灭 → 0 墙 1 房 → 置信度 10%，
 * 故回归固定阈值（与主线程版 floorplan_recognition 一致，实测有效）。
 */
export function resolveRecognitionThresholds(
  opts: { cannyLow?: number; cannyHigh?: number; houghThreshold?: number } | undefined,
  _edgePixelCount: number,
): RecognitionThresholds {
  return {
    cannyLow: opts?.cannyLow ?? 50,
    cannyHigh: opts?.cannyHigh ?? 150,
    houghThreshold: opts?.houghThreshold ?? 80,
  };
}

// ═══════════════════════════════════════
// 墙段缺口检测与封堵（门洞闭合，供房间分割）
// ═══════════════════════════════════════

export interface WallGap {
  /** 缺口中心 */
  x: number;
  y: number;
  /** 缺口宽度（两端点距离，px） */
  width: number;
  /** 缺口/墙线方向 */
  direction: 'horizontal' | 'vertical';
  /** 构成缺口的两段墙索引 */
  wallA: number;
  wallB: number;
}

/**
 * 检测墙段端点之间的共线缺口（门洞）。
 *
 * PPHT 分段提取后，墙段内部已是连续边缘 run，门洞必然位于两段墙的
 * 端点之间；这些缺口会让 floodFill 连通相邻房间甚至内外空间，导致
 * 整个户型被漫灌成 1 个"客厅"。识别缺口后可在房间分割前封堵。
 */
export function findWallGaps(
  walls: WallSeg[],
  minGap = 30,
  maxGap = 160,
  angleTolDeg = 20,
): WallGap[] {
  const gaps: WallGap[] = [];
  for (let a = 0; a < walls.length; a++) {
    for (let b = a + 1; b < walls.length; b++) {
      const wa = walls[a];
      const wb = walls[b];
      // 1) 方向一致（共线前提）
      if (angleDiffDeg(segAngleDeg(wa), segAngleDeg(wb)) > angleTolDeg) continue;
      // 2) 横向偏移小于墙厚（同一堵墙的相邻断段）
      const maxThick = Math.max(wa.thickness, wb.thickness, 1);
      if (Math.max(pointToLineDist(wb.x1, wb.y1, wa), pointToLineDist(wb.x2, wb.y2, wa)) > maxThick) continue;
      // 3) 沿 a 方向投影，两墙之间不重叠的区间即为缺口（门洞）
      const ux = wa.x2 - wa.x1, uy = wa.y2 - wa.y1;
      const ul = Math.hypot(ux, uy) || 1;
      const px = ux / ul, py = uy / ul;
      const pa1 = wa.x1 * px + wa.y1 * py;
      const pa2 = wa.x2 * px + wa.y2 * py;
      const pb1 = wb.x1 * px + wb.y1 * py;
      const pb2 = wb.x2 * px + wb.y2 * py;
      const aMin = Math.min(pa1, pa2), aMax = Math.max(pa1, pa2);
      const bMin = Math.min(pb1, pb2), bMax = Math.max(pb1, pb2);
      let gapStart: number, gapEnd: number;
      if (bMin > aMax) { gapStart = aMax; gapEnd = bMin; }
      else if (aMin > bMax) { gapStart = bMax; gapEnd = aMin; }
      else continue; // 投影重叠：重影/交叉，非缺口
      const width = gapEnd - gapStart;
      if (width < minGap || width > maxGap) continue;
      // 4) 缺口区间内不得有其它共线墙段（避免跨段误检）
      let blocked = false;
      for (let k = 0; k < walls.length; k++) {
        if (k === a || k === b) continue;
        const wk = walls[k];
        if (angleDiffDeg(segAngleDeg(wa), segAngleDeg(wk)) > angleTolDeg) continue;
        if (Math.max(pointToLineDist(wk.x1, wk.y1, wa), pointToLineDist(wk.x2, wk.y2, wa)) > maxThick) continue;
        const pk1 = wk.x1 * px + wk.y1 * py;
        const pk2 = wk.x2 * px + wk.y2 * py;
        const kMin = Math.min(pk1, pk2), kMax = Math.max(pk1, pk2);
        if (kMin > gapStart + 1 && kMax < gapEnd - 1) { blocked = true; break; }
      }
      if (blocked) continue;
      // 缺口中心（沿 a 方向从 wa.x1 偏移）
      const mid = (gapStart + gapEnd) / 2 - pa1;
      const lineAng = segAngleDeg(wa);
      gaps.push({
        x: wa.x1 + mid * px, y: wa.y1 + mid * py, width,
        direction: lineAng < 45 || lineAng >= 135 ? 'horizontal' : 'vertical',
        wallA: a, wallB: b,
      });
    }
  }
  // 窄缺口优先，避免宽缺口（跨多墙段）先占位
  return gaps.sort((g1, g2) => g1.width - g2.width);
}

/**
 * 在栅格上封堵缺口：沿缺口方向画一条覆盖缺口、两端各延伸 pad 的实线。
 * 用于房间分割前闭合墙网（门洞处补墙），原地修改并返回 grid。
 */
export function sealWallGaps(
  grid: Uint8Array,
  w: number,
  h: number,
  gaps: WallGap[],
  thickness = 12,
  pad = 8,
): Uint8Array {
  const half = Math.floor(thickness / 2);
  for (const g of gaps) {
    if (g.direction === 'horizontal') {
      const x1 = Math.max(0, Math.round(g.x - g.width / 2 - pad));
      const x2 = Math.min(w - 1, Math.round(g.x + g.width / 2 + pad));
      for (let t = -half; t <= half; t++) {
        const py = g.y + t;
        if (py < 0 || py >= h) continue;
        for (let px = x1; px <= x2; px++) grid[py * w + px] = 255;
      }
    } else {
      const y1 = Math.max(0, Math.round(g.y - g.width / 2 - pad));
      const y2 = Math.min(h - 1, Math.round(g.y + g.width / 2 + pad));
      for (let t = -half; t <= half; t++) {
        const px = g.x + t;
        if (px < 0 || px >= w) continue;
        for (let py = y1; py <= y2; py++) grid[py * w + px] = 255;
      }
    }
  }
  return grid;
}
