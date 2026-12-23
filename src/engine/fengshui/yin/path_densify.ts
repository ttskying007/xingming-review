/**
 * B3744 — **折线按 DEM 网格加密**（用户反馈"龙脉/水系与地形贴合差、表示效果差"的第二个根因）
 *
 * 由来：3D 里龙脉管、水系缎带的**高程**是在折线顶点处用 `latlngToScene` 采样 DEM 得来的，
 * 顶点之间由 CatmullRom/直线插值。20km 级场景一次只给 16 个点（≈1.2km 一段），
 * 而 DEM 网格约 100–200m —— 中间那一公里没有任何高程采样，管道就会**浮在山脊上/切进山谷里**。
 *
 * 处置：落位前先把折线按"半个 DEM 网格"加密，保证每个网格起伏都被采到。
 * 纯函数，便于单测（不依赖 three.js）。
 */

export type LatLng = [number, number]; // [lat, lng]

/** 由 bbox 与 DEM 网格尺寸推算单元格跨度（度） */
export function demCellSpan(
  bbox: [number, number, number, number],
  width: number,
  height: number,
): { lat: number; lng: number } {
  const [, minLat, , maxLat] = bbox;
  const dLat = Math.abs(maxLat - minLat);
  const dLng = Math.abs(bbox[2] - bbox[0]);
  const w = Math.max(1, width);
  const h = Math.max(1, height);
  return { lat: dLat / h, lng: dLng / w };
}

/**
 * 按距离等比加密折线（保留首尾与拐点，段内线性插值）。
 *
 * @param maxStepDeg 允许的最大步长（度）。取纬度/经度步长的较小者，保证两个方向都够密。
 * @param maxPoints   安全上限（防极端数据把几何撑爆）；超限时退化为等分而非放弃加密。
 */
export interface DensifyStats {
  /** 实际最大相邻步长（度） */
  maxStepDeg: number;
  /** 超过请求步长的段数（预算不足时会 >0） */
  overLimitSegments: number;
  /** 原顶点超出上限、被按索引抽稀 */
  thinned: boolean;
}

export function densifyLatLngPath(path: LatLng[], maxStepDeg: number, maxPoints = 4000): LatLng[] {
  return densifyLatLngPathDetailed(path, maxStepDeg, maxPoints).path;
}

/**
 * B5664（复审 MAP-01 的诊断要求）—— 除结果外**报告实际最大步长与超限段数**。
 * 预算不足时我们只按比例缩步（静默），复审要求"报告实际最大步长和超限段数，不声称仍为半格"。
 */
export function densifyLatLngPathDetailed(path: LatLng[], maxStepDeg: number, maxPoints = 4000): { path: LatLng[]; stats: DensifyStats } {
  const emptyStats: DensifyStats = { maxStepDeg: 0, overLimitSegments: 0, thinned: false };
  if (!Array.isArray(path) || path.length === 0) return { path: [], stats: emptyStats };
  if (path.length === 1) return { path: [[path[0][0], path[0][1]]], stats: emptyStats };
  const step = maxStepDeg > 0 ? maxStepDeg : 0;
  if (step === 0) return { path: path.map((p) => [p[0], p[1]] as LatLng), stats: emptyStats };

  /**
   * B5657（复审 MAP-01）—— **预算核算重写**。
   *
   * 旧实现的三个缺陷（同一段代码里）：
   *  ① `n` 的上界用 `budget - out.length`，而 `out.length` 已含已插入点 ⇒ **重复扣**；
   *  ② 每段结束又 `budget -= n` ⇒ 再扣一次；
   *  ③ `budget <= 0` 时 `break` ⇒ **末段/后续拐点被整段丢掉**（不是"少插一个点"）。
   * 反例：(30,100)→(30,101)→(31,101)→(31,100)，步长 0.0001°、上限 5 或 4000，
   * 旧实现都停在 (31,101)，最后一段 (31,101)→(31,100) **完全消失**。
   *
   * 新口径（与复审建议一致）：
   *  1. 原顶点 < 上限 ⇒ **每个原顶点都保留**（拐点不丢），余额按各段"需要多少子段"分摊；
   *  2. 原顶点 > 上限 ⇒ 先按索引抽稀（保首尾），再分段；
   *  3. 分摊用最大余数法，保证 `sum(counts) = 可用余额`，总数 ≤ 上限。
   */
  const limit = Math.max(2, Math.floor(maxPoints));
  let src = path;
  if (src.length > limit) {
    // 原顶点就超预算：按索引抽稀（保首尾）——此时无法保证"保全尖角"，调用方需分块
    const thinned: LatLng[] = [];
    const span = src.length - 1;
    for (let i = 0; i < limit; i += 1) {
      const idx = i === limit - 1 ? span : Math.round((i * span) / (limit - 1));
      thinned.push([src[idx][0], src[idx][1]]);
    }
    src = thinned;
  }

  const segs = src.length - 1;
  const available = limit - 1; // 子段总数上限（每个子段产生 1 个点，外加起点）
  // 每段"按步长需要"的子段数（≥1，保证原顶点保留）
  const need: number[] = [];
  for (let i = 0; i < segs; i += 1) {
    const [lat0, lng0] = src[i];
    const [lat1, lng1] = src[i + 1];
    const spanDeg = Math.max(Math.abs(lat1 - lat0), Math.abs(lng1 - lng0));
    need.push(Math.max(1, Math.ceil(spanDeg / step)));
  }
  const totalNeed = need.reduce((a, b) => a + b, 0);

  let counts: number[];
  if (totalNeed <= available) {
    counts = need;
  } else {
    // 最大余数法：先按比例取整（≥1），再把余额分给小数部分最大的段
    const base = need.map((m) => Math.max(1, Math.floor((m * available) / totalNeed)));
    let sum = base.reduce((a, b) => a + b, 0);
    // 若 floor 后仍超（segments 很多、available 很小），从最大 base 往下削，但不低于 1
    while (sum > available) {
      let maxIdx = 0;
      for (let i = 1; i < base.length; i += 1) if (base[i] > base[maxIdx]) maxIdx = i;
      if (base[maxIdx] <= 1) break;
      base[maxIdx] -= 1;
      sum -= 1;
    }
    const frac = need.map((m, i) => ((m * available) / totalNeed) - Math.floor((m * available) / totalNeed));
    const order = need.map((_, i) => i).sort((a, b) => frac[b] - frac[a] || need[b] - need[a]);
    let cursor = 0;
    while (sum < available && cursor < order.length) {
      base[order[cursor]] += 1;
      sum += 1;
      cursor += 1;
      if (cursor >= order.length && sum < available) {
        // 段数很少而余额仍多：把剩余全加给需求最大的段（避免丢点）
        const maxIdx = need.indexOf(Math.max(...need));
        base[maxIdx] += available - sum;
        sum = available;
      }
    }
    if (sum < available) {
      const maxIdx = need.indexOf(Math.max(...need));
      base[maxIdx] += available - sum;
    }
    counts = base;
  }

  const out: LatLng[] = [[src[0][0], src[0][1]]];
  for (let i = 0; i < segs; i += 1) {
    const [lat0, lng0] = src[i];
    const [lat1, lng1] = src[i + 1];
    const n = counts[i];
    for (let k = 1; k <= n; k += 1) {
      const t = k / n;
      out.push([lat0 + (lat1 - lat0) * t, lng0 + (lng1 - lng0) * t]);
    }
  }
  let maxStepOut = 0;
  let overLimitSegments = 0;
  for (let i = 1; i < out.length; i += 1) {
    const d = Math.max(Math.abs(out[i][0] - out[i - 1][0]), Math.abs(out[i][1] - out[i - 1][1]));
    if (d > maxStepOut) maxStepOut = d;
    if (d > step + 1e-12) overLimitSegments += 1;
  }
  return { path: out, stats: { maxStepDeg: maxStepOut, overLimitSegments, thinned: src !== path } };
}

/**
 * 面向 DEM 的加密：步长取**半个网格的较小边**。
 * 半个网格是经验值——一个网格内最多插一个中间点即可让线性段与地形表面的偏差
 * 小于一格高差的一半；再密只增加顶点数，不再提升贴合。
 */
export function densifyPathForDem(
  path: LatLng[],
  bbox: [number, number, number, number],
  width: number,
  height: number,
  cellFactor = 0.5,
): LatLng[] {
  const cell = demCellSpan(bbox, width, height);
  const step = Math.min(cell.lat, cell.lng) * cellFactor;
  return densifyLatLngPath(path, step);
}

/** B5664：带统计的 DEM 加密（引擎用它把"实际最大步长/超限段数"写进 layerCounters） */
export function densifyPathForDemDetailed(
  path: LatLng[],
  bbox: [number, number, number, number],
  width: number,
  height: number,
  cellFactor = 0.5,
): { path: LatLng[]; stats: DensifyStats } {
  const cell = demCellSpan(bbox, width, height);
  const step = Math.min(cell.lat, cell.lng) * cellFactor;
  return densifyLatLngPathDetailed(path, step);
}
