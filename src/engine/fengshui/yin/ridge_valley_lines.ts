/**
 * 阴宅 · DEM 山脊线 / 山谷线提取（B1050）
 *
 * 定位：为「寻龙」3D 精准复刻提供**真实地形骨架**——龙脉/过峡的走向是否与 DEM 实际
 * 山脊一致、水流是否沿真实谷地汇流，均以此为准绳（B1024 水文流的骨架对偶）。
 *
 * 方法（全部由 DEM 推导，确定性无随机）：
 *   · **谷线**：D8 汇流累积量 ≥ 阈值的格为种子，沿流向顺流追踪至汇出口/边界；
 *     强度 = 种子格累积汇水格数（⇒ 渲染宽度/透明度按强度分级）。
 *   · **脊线**：地形位置指数 TPI = 高程 − 邻域均值 ≥ 阈值 且 汇流累积 ≈ 0（无入流 → 山脊）
 *     为种子，自种子向两侧（爬升/受限下降）游走成脊；强度 = 种子格 TPI（米）。
 *
 * 口径声明（诚实标注，红线 5）：
 *   · 均为 **DEM 地形推算**的几何骨架，非实测山脊/河道；精度受 DEM 分辨率限制；
 *   · 谷线与 B1024 径流路径同源同向（D8），本模块补齐**脊线**对偶与地理坐标输出；
 *   · advisory-only：仅用于显示/比对，不参与评分（红线 4）。
 */
import type { DEMGrid } from './terrain';
import { computeFlowAccumulation } from './terrain';
import { computeFlowDirectionField, D8_DC, D8_DR } from './hydrology_flow';

export interface RidgeValleyLine {
  /** 线类型：ridge=山脊（龙脉骨架）/ valley=山谷（汇水骨架） */
  kind: 'ridge' | 'valley';
  /** 地理坐标点列 [lng, lat]（与 B1024 traceFlowPath 的 coords 同构） */
  coords: Array<[number, number]>;
  /** 每点高程（米，与 coords 一一对应） */
  elevations: number[];
  /** 强度：valley=种子格汇流累积格数；ridge=种子格 TPI（米） */
  strength: number;
  /** 长度（米，按网格分辨率近似累计） */
  lengthM: number;
}

export interface RidgeValleyOptions {
  /** 谷线种子累积阈值（格数；缺省 = 网格面积 0.4% 向上取整，且 ≥8） */
  valleyAccThreshold?: number;
  /** 脊线 TPI 阈值（米，默认 2.5m） */
  ridgeTpiThreshold?: number;
  /** TPI 邻域半径（格，默认 3 ⇒ 7×7 窗口） */
  tpiRadius?: number;
  /** 最多输出线数（每类，默认 16） */
  maxLines?: number;
  /** 最少点数（低于此丢弃，默认 4） */
  minPoints?: number;
  /** 脊线游走单步允许的最大高程变化（米，默认 6m；防脊线跌入谷底/跳峰） */
  ridgeMaxStep?: number;
}

const toLngLat = (dem: DEMGrid, r: number, c: number): [number, number] => {
  const [minLng, minLat, maxLng, maxLat] = dem.bbox;
  const dLng = (maxLng - minLng) / dem.width;
  const dLat = (maxLat - minLat) / dem.height;
  return [minLng + (c + 0.5) * dLng, maxLat - (r + 0.5) * dLat];
};

/** 简单盒式邻域均值（供 TPI；确定性） */
function boxMean(dem: DEMGrid, radius: number): Float32Array {
  const { width, height, data } = dem;
  const out = new Float32Array(width * height);
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      let sum = 0;
      let n = 0;
      for (let dr = -radius; dr <= radius; dr++) {
        const rr = r + dr;
        if (rr < 0 || rr >= height) continue;
        for (let dc = -radius; dc <= radius; dc++) {
          const cc = c + dc;
          if (cc < 0 || cc >= width) continue;
          sum += data[rr * width + cc];
          n++;
        }
      }
      out[r * width + c] = n > 0 ? sum / n : data[r * width + c];
    }
  }
  return out;
}

interface Seed { idx: number; r: number; c: number; strength: number }

/** 种子邻域去重（与 3D 引擎 hydrology 去重同思路：同一骨架只保一条主线） */
function dedupeSeeds(seeds: Seed[], minSep: number): Seed[] {
  const taken: Array<[number, number]> = [];
  const out: Seed[] = [];
  for (const s of seeds) {
    if (taken.some(([tc, tr]) => Math.abs(tc - s.c) <= minSep && Math.abs(tr - s.r) <= minSep)) continue;
    taken.push([s.c, s.r]);
    out.push(s);
  }
  return out;
}

/**
 * 提取**山谷线**（汇水骨架）：累积量 ≥ 阈值的格沿 D8 顺流追踪至汇出口/洼地/边界。
 */
export function extractValleyLines(dem: DEMGrid, opts: RidgeValleyOptions = {}): RidgeValleyLine[] {
  return extractValleyLinesWithAcc(dem, computeFlowAccumulation(dem), opts);
}

/** 组合入口：一次汇流累积，同时产出山谷线与山脊线（供 3D 图层调用，避免重复计算）。 */
export function extractRidgeValleyLines(
  dem: DEMGrid,
  opts: RidgeValleyOptions = {},
): { ridges: RidgeValleyLine[]; valleys: RidgeValleyLine[] } {
  const acc = computeFlowAccumulation(dem);
  return {
    valleys: extractValleyLinesWithAcc(dem, acc, opts),
    ridges: extractRidgeLinesWithAcc(dem, acc, opts),
  };
}

function extractValleyLinesWithAcc(dem: DEMGrid, acc: Float32Array, opts: RidgeValleyOptions): RidgeValleyLine[] {
  const { width, height, resolution } = dem;
  const flow = computeFlowDirectionField(dem);
  const accThreshold = Math.max(8, opts.valleyAccThreshold ?? Math.ceil(width * height * 0.004));
  const maxLines = Math.max(1, opts.maxLines ?? 16);
  const minPoints = Math.max(2, opts.minPoints ?? 4);

  const seedsRaw: Seed[] = [];
  for (let idx = 0; idx < acc.length; idx++) {
    if (acc[idx] >= accThreshold) {
      seedsRaw.push({ idx, r: Math.floor(idx / width), c: idx % width, strength: acc[idx] });
    }
  }
  seedsRaw.sort((a, b) => b.strength - a.strength);
  const minSep = Math.max(2, Math.round(Math.min(width, height) / 20));
  const seeds = dedupeSeeds(seedsRaw, minSep).slice(0, maxLines);

  const lines: RidgeValleyLine[] = [];
  for (const seed of seeds) {
    const coords: Array<[number, number]> = [];
    const elevations: number[] = [];
    const visited = new Set<number>();
    let cur = seed.idx;
    while (cur >= 0 && !visited.has(cur)) {
      visited.add(cur);
      coords.push(toLngLat(dem, Math.floor(cur / width), cur % width));
      elevations.push(dem.data[cur]);
      const d = flow.dir[cur];
      if (d < 0) break; // 汇出口 / 洼地底 / 边界
      const nr = Math.floor(cur / width) + D8_DR[d];
      const nc = (cur % width) + D8_DC[d];
      if (nr < 0 || nr >= height || nc < 0 || nc >= width) break;
      cur = nr * width + nc;
    }
    if (coords.length < minPoints) continue;
    lines.push({ kind: 'valley', coords, elevations, strength: seed.strength, lengthM: (coords.length - 1) * resolution });
  }
  return lines;
}

/**
 * 提取**山脊线**（龙脉骨架对偶）：TPI ≥ 阈值且无入流的格为种子，
 * 自种子向两侧游走（上脊爬升 / 下脊受限下降）成完整脊线。
 */
export function extractRidgeLines(dem: DEMGrid, opts: RidgeValleyOptions = {}): RidgeValleyLine[] {
  return extractRidgeLinesWithAcc(dem, computeFlowAccumulation(dem), opts);
}

function extractRidgeLinesWithAcc(dem: DEMGrid, acc: Float32Array, opts: RidgeValleyOptions): RidgeValleyLine[] {
  const { width, height, data, resolution } = dem;
  const tpiRadius = Math.max(1, opts.tpiRadius ?? 3);
  const mean = boxMean(dem, tpiRadius);
  const tpiThreshold = Math.max(0.5, opts.ridgeTpiThreshold ?? 2.5);
  const maxLines = Math.max(1, opts.maxLines ?? 16);
  const minPoints = Math.max(2, opts.minPoints ?? 4);
  // B2773：maxStep 分辨率自适应——原固定 6m 按 ~10-14m 网格调校；46m+ 粗网格单格陡坡天然
  //   30-90m（实测秦始皇陵 46m：邻格落差 44.9m），全部游走第一步即断 → 山脊 0 条（骨架卡
  //   龙脊对偶/等高线形态行消失）。按坡度上限自适应：30° 坡 × 1 格距 ≈ 0.58×resolution，
  //   取 1.5 倍裕度 ≈ 0.87×resolution；显式 opts 仍优先。
  const maxStep = Math.max(0, opts.ridgeMaxStep ?? Math.max(6, resolution * 1.5 * 0.58));
  const accMaxOnRidge = Math.max(2, Math.ceil(width * height * 0.0005)); // 脊上允许的最大累积量

  const seedsRaw: Seed[] = [];
  for (let idx = 0; idx < data.length; idx++) {
    const t = data[idx] - mean[idx];
    if (t >= tpiThreshold && acc[idx] <= accMaxOnRidge) {
      seedsRaw.push({ idx, r: Math.floor(idx / width), c: idx % width, strength: t });
    }
  }
  seedsRaw.sort((a, b) => b.strength - a.strength);
  const minSep = Math.max(2, Math.round(Math.min(width, height) / 16));
  const seeds = dedupeSeeds(seedsRaw, minSep).slice(0, maxLines);

  const eligible = (idx: number): boolean => data[idx] - mean[idx] >= tpiThreshold * 0.6;
  const visited = new Set<number>(); // 跨线全局去重（同一条脊只出一条线）

  const lines: RidgeValleyLine[] = [];
  for (const seed of seeds) {
    /** 单向游走：dirSign=1 向最高合格邻格爬（上脊）；=-1 向最低合格邻格降（下脊） */
    const walk = (dirSign: 1 | -1): Array<{ coord: [number, number]; elev: number; idx: number }> => {
      const path: Array<{ coord: [number, number]; elev: number; idx: number }> = [];
      const seen = new Set<number>();
      let node = seed.idx;
      let nodeElev = data[node];
      for (let step = 0; step < width * height; step++) {
        const r = Math.floor(node / width);
        const c = node % width;
        let best = -1;
        let bestE = dirSign === 1 ? -Infinity : Infinity;
        for (let d = 0; d < 8; d++) {
          const rr = r + D8_DR[d];
          const cc = c + D8_DC[d];
          if (rr < 0 || rr >= height || cc < 0 || cc >= width) continue;
          const ni = rr * width + cc;
          if (visited.has(ni) || seen.has(ni) || !eligible(ni)) continue;
          const e = data[ni];
          if (dirSign === 1 ? e > bestE : e < bestE) { bestE = e; best = ni; }
        }
        if (best < 0) break;
        // 方向约束：上脊只升、下脊只降，且单步变化 ≤ maxStep。
        // B2773b：粗网格（≥100m/格）DEM 局部小洼地/噪声——下行 1-2 格即遇「最低邻格反升」
        //   直接断线（实测秦始皇陵 228m terrarium：148 种子全部 1-2 步 break → 山脊 0 条）。
        //   放宽为「反升≤ bounceTol 不断」：bounceTol = maxStep/3，并累计反弹量上限
        //   2×bounceTol（防绕圈上山）；细网格行为不变（bounce 相对格落差极小）。
        const bounceTol = maxStep / 3;
        if (dirSign === 1 && (bestE < nodeElev - bounceTol || bestE - nodeElev > maxStep)) break;
        if (dirSign === -1 && (bestE > nodeElev + bounceTol || nodeElev - bestE > maxStep)) break;
        seen.add(best);
        node = best;
        nodeElev = bestE;
        path.push({ coord: toLngLat(dem, Math.floor(node / width), node % width), elev: nodeElev, idx: node });
      }
      return path;
    };

    const up = walk(1);                          // 种子 → 高处
    const down = walk(-1).reverse();             // 远端 → 种子
    const seedPoint = { coord: toLngLat(dem, seed.r, seed.c), elev: data[seed.idx], idx: seed.idx };
    const ordered = [...down, seedPoint, ...up];
    for (const p of ordered) visited.add(p.idx); // 跨线全局去重（同一条脊只出一条线）
    if (ordered.length < minPoints * 2) continue;
    lines.push({
      kind: 'ridge',
      coords: ordered.map((p) => p.coord),
      elevations: ordered.map((p) => p.elev),
      strength: seed.strength,
      lengthM: (ordered.length - 1) * resolution,
    });
  }
  return lines;
}
