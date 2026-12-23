/**
 * B3745 — **水系折线吸附到谷底**（用户反馈"水等真实元素贴合差 / 标识不准确"）
 *
 * 实测（`scripts/audit_yin3d_element_accuracy.mjs`，秦始皇陵 20km 场景）：
 * ```
 * 龙脉 9 条：高程分位均值 0.875（主脉 0.995）  ← 确实走在山脊上
 * 山脊骨架 13 条（对照）：      0.923
 * 来水 1 条 162 点：            **0.527**      ← 与"随机一条线"没有区别
 * ```
 * 0.527 说明它既不在谷里、也不在山脊上 —— 它是从水口方向拉出来的**几何连线**，
 * 并没有跟着地形排水走。用户看到的就是"水在空中/山腰划过去"。
 *
 * 处置：以 DEM 为唯一依据，把每个采样点吸附到**垂直于走向的局部最低点**（限制横向位移），
 * 迭代数次收敛到谷底。纯函数，方便单测与回归（判据：吸附后均值分位显著下降）。
 */
import { sampleElevationAt } from './terrain';
import type { DEMGrid } from './terrain';

export interface ValleySnapOptions {
  /** 每次迭代允许的横向搜索半径（DEM 单元格数），默认 3 */
  searchCells?: number;
  /** 迭代次数，默认 4（每轮都在上一轮结果上再收一次） */
  iterations?: number;
  /** 首尾点是否锁定（水系两端常是水口/穴位，不宜移动），默认 true */
  lockEnds?: boolean;
  /** 单点累计最大位移（DEM 单元格数），默认 12——防止"吸"到很远的另一条沟 */
  maxShiftCells?: number;
  /**
   * 最陡下降步数（0=关）。横切沟谷的线只靠"垂直走向搜索最低点"修不好，
   * 必须顺地形真正往下走；默认 12 步（≈12 格，与 maxShift 同量级）。
   */
  gradientSteps?: number;
}

const CELL_DEG = (dem: DEMGrid): { lat: number; lng: number } => ({
  lat: Math.abs(dem.bbox[3] - dem.bbox[1]) / Math.max(1, dem.height - 1),
  lng: Math.abs(dem.bbox[2] - dem.bbox[0]) / Math.max(1, dem.width - 1),
});

/**
 * 把折线吸附到谷底（保持点数量不变，只改坐标）。
 * @param path [lat, lng] 序列
 */
export function snapPathToValley(
  path: Array<[number, number]>,
  dem: DEMGrid,
  opts: ValleySnapOptions = {},
): Array<[number, number]> {
  const searchCells = Math.max(1, opts.searchCells ?? 3);
  const iterations = Math.max(1, opts.iterations ?? 4);
  const lockEnds = opts.lockEnds !== false;
  // 注意：maxShift 不能被 searchCells 抬高（首版写成 Math.max(searchCells, maxShiftCells)，
  // 于是「限制 4 格」在 searchCells=6 时实际是 6 格 —— 测试直接抓到了这个越界）
  const maxShift = Math.max(1, opts.maxShiftCells ?? Math.max(searchCells * 2, 8));
  if (!Array.isArray(path) || path.length < 2) return path ? path.map((p) => [p[0], p[1]] as [number, number]) : [];

  const cell = CELL_DEG(dem);
  const out = path.map((p) => [p[0], p[1]] as [number, number]);
  const origin = out.map((p) => [p[0], p[1]] as [number, number]);

  for (let iter = 0; iter < iterations; iter += 1) {
    for (let i = 0; i < out.length; i += 1) {
      if (lockEnds && (i === 0 || i === out.length - 1)) continue;
      let [lat0, lng0] = out[i];

      // ① 最陡下降（8 邻域，走 gridSteps 步）——"横切沟谷"的线靠垂直搜索永远修不好，
      //    必须真的顺着地形往下走。步长 1 格，总位移同样受 maxShift 限制。
      if (opts.gradientSteps && opts.gradientSteps > 0) {
        let curLat = lat0; let curLng = lng0;
        let curElev = sampleElevationAt(dem, curLat, curLng);
        for (let g = 0; g < opts.gradientSteps; g += 1) {
          let bestE = curElev; let bestLat = curLat; let bestLng = curLng;
          for (let dr = -1; dr <= 1; dr += 1) {
            for (let dc = -1; dc <= 1; dc += 1) {
              if (dr === 0 && dc === 0) continue;
              const nLat = curLat + dr * cell.lat;
              const nLng = curLng + dc * cell.lng;
              const shift = Math.hypot((nLat - origin[i][0]) / Math.max(1e-12, cell.lat), (nLng - origin[i][1]) / Math.max(1e-12, cell.lng));
              if (shift > maxShift) continue;
              const e2 = sampleElevationAt(dem, nLat, nLng);
              if (e2 < bestE) { bestE = e2; bestLat = nLat; bestLng = nLng; }
            }
          }
          if (bestE >= curElev) break;   // 已经是局部最低
          curLat = bestLat; curLng = bestLng; curElev = bestE;
        }
        out[i] = [curLat, curLng];
        // 关键：后续的"垂直搜索"必须从**下降后的点**继续，
        // 否则会把梯度结果覆盖回原来的山坡位置（首版就是这么互相打架的：0.418 → 0.434）
        lat0 = curLat;
        lng0 = curLng;
      }
      // 局部走向（用相邻点估切向）→ 垂直方向 = 谷底候选搜索方向
      const a = out[Math.max(0, i - 1)];
      const b = out[Math.min(out.length - 1, i + 1)];
      let tx = b[1] - a[1];
      let ty = b[0] - a[0];
      const len = Math.hypot(tx, ty);
      if (len < 1e-12) { tx = 0; ty = 1; } else { tx /= len; ty /= len; }
      const nx = -ty; const ny = tx;   // 垂直（经度, 纬度）分量

      let best = { lat: lat0, lng: lng0, elev: sampleElevationAt(dem, lat0, lng0) };
      for (let k = 1; k <= searchCells; k += 1) {
        for (const sign of [-1, 1]) {
          const stepLng = nx * k * cell.lng * sign;
          const stepLat = ny * k * cell.lat * sign;
          const candLat = lat0 + stepLat;
          const candLng = lng0 + stepLng;
          // 限制累计位移
          const shift = Math.hypot((candLat - origin[i][0]) / Math.max(1e-12, cell.lat), (candLng - origin[i][1]) / Math.max(1e-12, cell.lng));
          if (shift > maxShift) continue;
          const elev = sampleElevationAt(dem, candLat, candLng);
          if (elev < best.elev) best = { lat: candLat, lng: candLng, elev };
        }
      }
      // 每轮结束都把点夹回"距原点 ≤ maxShift 格"的圆内（多轮迭代会逐步漂移，必须显式夹）
      const sx = (best.lng - origin[i][1]) / Math.max(1e-12, cell.lng);
      const sy = (best.lat - origin[i][0]) / Math.max(1e-12, cell.lat);
      const dist = Math.hypot(sx, sy);
      if (dist > maxShift) {
        const k = maxShift / dist;
        out[i] = [origin[i][0] + sy * k * cell.lat, origin[i][1] + sx * k * cell.lng];
      } else {
        out[i] = [best.lat, best.lng];
      }
    }
  }
  return out;
}

/** 折线上的平均高程分位（0=全图最低，1=最高）——审计/回归判据 */
export function meanElevationPercentile(
  path: Array<[number, number]>,
  dem: DEMGrid,
): number | null {
  const stride = Math.max(1, Math.floor(dem.data.length / 20000));
  const sample: number[] = [];
  for (let i = 0; i < dem.data.length; i += stride) {
    const v = dem.data[i];
    if (Number.isFinite(v)) sample.push(v);
  }
  // B5658（复审 NUM-01）：只有 1 个有效样本时 `(n-1)=0` ⇒ 分位变成 0/0=NaN。
  // 少于 2 个样本无法定义"分位"，返回 null（调用方显示不可用），不返回 NaN。
  if (sample.length < 2) return null;
  sample.sort((a, b) => a - b);
  /**
   * B5663（复审 NUM-01 的"并列值中秩"）—— 分位用**中秩**，不是 lower-rank。
   *
   * 旧实现 `lowerBound/(n-1)`：大量等高值（平坦区/水面）时会把同一高程压到区间下沿，
   * 两个"相对判据"样本看似差很多。中秩 = (#<v + 0.5·#==v)/n，落在 0..1，平坦区恒 0.5。
   */
  const lowerBound = (v: number): number => {
    let lo = 0; let hi = sample.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (sample[mid] < v) lo = mid + 1; else hi = mid; }
    return lo;
  };
  const upperBound = (v: number): number => {
    let lo = 0; let hi = sample.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (sample[mid] <= v) lo = mid + 1; else hi = mid; }
    return lo;
  };
  const pct = (v: number): number => {
    const lo = lowerBound(v);
    const hi = upperBound(v);
    return (lo + (hi - lo) / 2) / sample.length;
  };
  const vals: number[] = [];
  for (const [lat, lng] of path) {
    const v = sampleElevationAt(dem, lat, lng, Number.NaN);
    if (Number.isFinite(v)) vals.push(pct(v));
  }
  return vals.length ? vals.reduce((s, x) => s + x, 0) / vals.length : null;
}
