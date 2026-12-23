/**
 * B4772 —— 随龙水 / 元辰水（阴宅水法两项此前「引擎无产出端」的 P2 挂账）
 *
 * ## 语料依据（仓内原文锚）
 * - **随龙水**（又名送龙水）：《疑龙经》「龙行必有随龙水，水随龙行龙行止。龙止水交穴自生，
 *   龙行水去穴难成。」（`passages/yilongjing.ts` L171）；《葬书》「水有四源：随龙水、证穴水、
 *   会局水、淋穴水。前三者用之，淋穴之水急当避之。」（`passages/kanyu_shuoyuan.ts` KYSY_040）——
 *   判据核心是**「水随龙行」**：水体走向与龙脉走向大体平行、且贴着龙身。
 * - **元辰水**：《平砂玉尺经》「元辰水到，功名白首。垣星入局，立霸封侯。」刘基释：
 *   「辅龙发源血脉大为元辰，曲屈随龙到堂交合会内外朝流而去是元辰入局」（`passages/pingsha_yuchi.ts` L993-995）——
 *   判据三要素：**发源（源在龙之发源处）+ 曲屈（蜿蜒）+ 到堂（水尾入明堂/穴）**。
 *
 * ## 诚实边界（阈值属工程标定，语料未给米数）
 * 语料只给"随龙/发源/到堂"的定性，**没有距离与角度**。下列默认值来自本项目 DEM 30m 精度下的
 * 工程标定（与 B3104 五大水局同口径），全部可经 `opts` 覆盖，且**结果里回写实际用的阈值**，
 * 避免读者把"没检出"读成"此地没有水"。
 */

import type { WaterFeature } from '../types';
/**
 * B3924 口径：**同名同义必须收敛**。方位角与夹角已在 `sha_detection.ts` 实现
 * （同一套球面公式），这里直接复用，不再写第二份（否则两处各改一次必然漂移，B4711 同族）。
 */
import { bearingDeg, angleDiff as angleDiffDeg } from '../sha_detection';

export type LatLng = [number, number];

/** 复用的几何原语（对外保持本模块 API 稳定；定义在 `sha_detection.ts`，不重复实现） */
export { bearingDeg, angleDiffDeg };

const R_EARTH_M = 6371000;
const toRad = (d: number) => (d * Math.PI) / 180;

/** 两点地表距离（米，等距圆柱近似——分析尺度 ≤ 数十 km，误差可忽略） */
export function distanceM(a: LatLng, b: LatLng): number {
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const midLat = toRad((a[0] + b[0]) / 2);
  const x = dLng * Math.cos(midLat);
  return Math.sqrt(dLat * dLat + x * x) * R_EARTH_M;
}

/** 折线长度（米） */
export function pathLengthM(path: readonly LatLng[]): number {
  let sum = 0;
  for (let i = 1; i < path.length; i += 1) sum += distanceM(path[i - 1], path[i]);
  return sum;
}

/** 蜿蜒指数（路径长 / 首尾直线距离；<1.05 近直线） */
export function sinuosityOf(path: readonly LatLng[]): number {
  if (path.length < 2) return 1;
  const chord = distanceM(path[0], path[path.length - 1]);
  const len = pathLengthM(path);
  if (chord <= 0) return 1;
  return len / chord;
}

/** 点到折线的最近距离（米） */
export function distanceToPathM(p: LatLng, path: readonly LatLng[]): number {
  let best = Number.POSITIVE_INFINITY;
  for (let i = 1; i < path.length; i += 1) {
    const a = path[i - 1];
    const b = path[i];
    // 以 a 为原点的局部平面（米），求垂足参数 t ∈ [0,1]
    const cosLat = Math.cos(toRad(a[0])) || 1;
    const ax = 0;
    const ay = 0;
    const bx = (b[1] - a[1]) * 111320 * cosLat;
    const by = (b[0] - a[0]) * 110540;
    const px = (p[1] - a[1]) * 111320 * cosLat;
    const py = (p[0] - a[0]) * 110540;
    const dx = bx - ax;
    const dy = by - ay;
    const denom = dx * dx + dy * dy;
    const t = denom > 0 ? Math.max(0, Math.min(1, (px * dx + py * dy) / denom)) : 0;
    const qx = ax + t * dx;
    const qy = ay + t * dy;
    const d = Math.hypot(px - qx, py - qy);
    if (d < best) best = d;
  }
  return best;
}

// ═══════════════════════════════════════════
// 随龙水
// ═══════════════════════════════════════════

export interface SuiLongWaterOptions {
  /** 水体任一点到主脉的最近距离上限（米） */
  maxMinDistM?: number;
  /** 水体各采样点到主脉的平均距离上限（米） */
  maxMeanDistM?: number;
  /** 走向与主脉走向的允许夹角（度） */
  maxParallelDeg?: number;
  /** 水体最短长度（米）——过短不足以论"随龙" */
  minLengthM?: number;
}

export interface SuiLongWaterResult {
  /** 命中的水体在传入数组中的下标 */
  waterIndex: number;
  /** 水体类型（river/lake/stream/reservoir/canal；DEM 推演水为 undefined） */
  kind?: string;
  /** 最近点距主脉（米） */
  minDistM: number;
  /** 采样点平均距主脉（米） */
  meanDistM: number;
  /** 水体长度（米） */
  lengthM: number;
  /** 与主脉走向的夹角（度，0=完全平行） */
  parallelDeg: number;
  /** 水体来源（osm 实测 / dem_inferred 推演） */
  source?: 'osm' | 'dem_inferred';
  judgment: 'accompany';
  note: string;
  /** 实际使用的阈值（诚实回写） */
  thresholds: Required<SuiLongWaterOptions>;
}

const SUI_LONG_DEFAULTS: Required<SuiLongWaterOptions> = {
  maxMinDistM: 500,
  maxMeanDistM: 900,
  maxParallelDeg: 45,
  minLengthM: 200,
};

/**
 * 随龙水：与**主脉**走向大体平行、且贴着龙身的水体（"水随龙行"）。
 *
 * 只认**主脉**（`level === 'main'` 由调用方筛好）：支脉/砂的走向与主龙不同，
 * 拿支脉判"随龙"会把所有横向水都算进来。
 * 无合格水体 ⇒ `null`（不产出"未知"，B3918）。
 */
export function detectSuiLongWater(
  mainVeinPath: readonly LatLng[],
  waters: readonly WaterFeature[],
  opts: SuiLongWaterOptions = {},
): SuiLongWaterResult | null {
  if (!Array.isArray(mainVeinPath) || mainVeinPath.length < 2) return null;
  const o: Required<SuiLongWaterOptions> = { ...SUI_LONG_DEFAULTS, ...opts };
  const veinBearing = bearingDeg(mainVeinPath[0], mainVeinPath[mainVeinPath.length - 1]);

  let best: SuiLongWaterResult | null = null;
  waters.forEach((w, idx) => {
    const path = (w?.path ?? []) as LatLng[];
    if (path.length < 2) return;
    const lengthM = pathLengthM(path);
    if (lengthM < o.minLengthM) return;
    const parallelDeg = angleDiffDeg(bearingDeg(path[0], path[path.length - 1]), veinBearing);
    if (parallelDeg > o.maxParallelDeg) return;
    // 采样（每 2 点一次，控制 O(n·m)）
    let minDistM = Number.POSITIVE_INFINITY;
    let sum = 0;
    let n = 0;
    for (let i = 0; i < path.length; i += 2) {
      const d = distanceToPathM(path[i], mainVeinPath);
      if (d < minDistM) minDistM = d;
      sum += d;
      n += 1;
    }
    if (!Number.isFinite(minDistM) || n === 0) return;
    const meanDistM = sum / n;
    if (minDistM > o.maxMinDistM || meanDistM > o.maxMeanDistM) return;
    if (!best || meanDistM < best.meanDistM) {
      best = {
        waterIndex: idx,
        kind: w?.kind,
        minDistM: Math.round(minDistM),
        meanDistM: Math.round(meanDistM),
        lengthM: Math.round(lengthM),
        parallelDeg: Math.round(parallelDeg * 10) / 10,
        source: w?.source,
        judgment: 'accompany',
        note:
          `随龙水：走向与主脉平行（夹角 ${Math.round(parallelDeg)}°）、` +
          `最近 ${Math.round(minDistM)}m／平均 ${Math.round(meanDistM)}m 贴身而行（长度 ${Math.round(lengthM)}m）——` +
          `《疑龙经》「龙行必有随龙水，水随龙行龙行止」`,
        thresholds: o,
      };
    }
  });
  return best;
}

// ═══════════════════════════════════════════
// 元辰水
// ═══════════════════════════════════════════

export interface YuanChenWaterOptions {
  /** 水**发源**（首点）到祖山（主脉起点）的距离上限（米） */
  maxSourceDistM?: number;
  /** 水**尾**（末点）到穴位/明堂的距离上限（米） */
  maxMouthDistM?: number;
  /** 蜿蜒指数下限（"曲屈随龙"） */
  minSinuosity?: number;
  /** 水体最短长度（米） */
  minLengthM?: number;
}

export interface YuanChenWaterResult {
  waterIndex: number;
  /** 水体类型（river/lake/stream/reservoir/canal；DEM 推演水为 undefined） */
  kind?: string;
  /** 发源点 → 祖山 距离（米） */
  sourceDistM: number;
  /** 水尾 → 穴位 距离（米） */
  mouthDistM: number;
  lengthM: number;
  sinuosity: number;
  source?: 'osm' | 'dem_inferred';
  /** 反向存点（水尾在前）时为 true —— 判据用 min(两种朝向) */
  reversed: boolean;
  judgment: 'enter_court';
  note: string;
  thresholds: Required<YuanChenWaterOptions>;
}

const YUAN_CHEN_DEFAULTS: Required<YuanChenWaterOptions> = {
  maxSourceDistM: 1500,
  maxMouthDistM: 1200,
  minSinuosity: 1.03,
  minLengthM: 300,
};

/**
 * 元辰水：**发源**于龙之发源（主脉起点＝祖山）、**曲屈**随龙、**到堂**（水尾入穴/明堂）。
 *
 * 语料：「辅龙发源血脉大为元辰，曲屈随龙到堂交合会内外朝流而去是元辰入局」
 * ⇒ 三要素缺一不可，故只有**同时**满足才产出；否则 `null`（不臆断）。
 *
 * 水体存点方向不保证（上游→下游 / 反之），因此**两种朝向各算一次取较优**。
 */
export function detectYuanChenWater(
  mainVeinPath: readonly LatLng[],
  waters: readonly WaterFeature[],
  xue: LatLng | null | undefined,
  opts: YuanChenWaterOptions = {},
): YuanChenWaterResult | null {
  if (!Array.isArray(mainVeinPath) || mainVeinPath.length < 2) return null;
  const origin = mainVeinPath[0]; // 祖山（path[0] → path[last]=结穴，见 B4421 口径）
  const mouth = xue ?? mainVeinPath[mainVeinPath.length - 1];
  const o: Required<YuanChenWaterOptions> = { ...YUAN_CHEN_DEFAULTS, ...opts };

  let best: YuanChenWaterResult | null = null;
  waters.forEach((w, idx) => {
    const path = (w?.path ?? []) as LatLng[];
    if (path.length < 2) return;
    const lengthM = pathLengthM(path);
    if (lengthM < o.minLengthM) return;
    const sinuosity = sinuosityOf(path);
    if (sinuosity < o.minSinuosity) return;

    const forward = {
      sourceDistM: distanceM(path[0], origin),
      mouthDistM: distanceM(path[path.length - 1], mouth),
      reversed: false,
    };
    const backward = {
      sourceDistM: distanceM(path[path.length - 1], origin),
      mouthDistM: distanceM(path[0], mouth),
      reversed: true,
    };
    const pick = forward.sourceDistM + forward.mouthDistM <= backward.sourceDistM + backward.mouthDistM
      ? forward
      : backward;
    if (pick.sourceDistM > o.maxSourceDistM || pick.mouthDistM > o.maxMouthDistM) return;
    const score = pick.sourceDistM + pick.mouthDistM;
    const bestScore = best ? best.sourceDistM + best.mouthDistM : Number.POSITIVE_INFINITY;
    if (score >= bestScore) return;
    best = {
      waterIndex: idx,
      kind: w?.kind,
      sourceDistM: Math.round(pick.sourceDistM),
      mouthDistM: Math.round(pick.mouthDistM),
      lengthM: Math.round(lengthM),
      sinuosity: Math.round(sinuosity * 100) / 100,
      source: w?.source,
      reversed: pick.reversed,
      judgment: 'enter_court',
      note:
        `元辰水：发源距祖山 ${Math.round(pick.sourceDistM)}m、水尾入堂 ${Math.round(pick.mouthDistM)}m、` +
        `蜿蜒指数 ${sinuosity.toFixed(2)}（长度 ${Math.round(lengthM)}m）——` +
        `《平砂玉尺经》「辅龙发源…曲屈随龙到堂…是元辰入局」（元辰水到，功名白首）`,
      thresholds: o,
    };
  });
  return best;
}
