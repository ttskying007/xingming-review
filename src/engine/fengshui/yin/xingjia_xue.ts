/**
 * M4-T4.1/T4.2/T4.3：穴星微地形与砂体朝向（F6/F8）
 *
 * T4.1 穴星微地形（spec §8 T4.1；§4.1 阴宅默认 HD DEM）：
 *   仅 HD DEM（metadata.gridSize='hd'）产出分析结果，standard 降级 null——
 *   化生脑/球檐/穴星高度需高分辨率网格才有判别意义。
 *   化生脑：穴点相对 1 格环带凸起 ≥0.5m（中心圆润微突，穴星灵气所钟）；
 *   球檐：穴前 2-3 格带相对同距离环带整体凸起 ≥0.5m（圆唇/余气/毡褥）；
 *   穴星高度：穴点相对 3 格环带平均高差（穴星耸立度）。
 *
 * T4.2 穴形口径映射（spec §2.4 窝钳乳突 → 窟突脉息，宽松映射并存不互斥）：
 *   mapXueShapeClassic —— 供条文口径与既有穴形分类对齐。
 *
 * T4.3 砂体朝向（spec §5.1 F8；青龙=左前45°、白虎=右前45°，与 four_symbols
 *   evaluateEmbrace 方位约定一致）：
 *   以穴点为中心在侧前方扇区（中心角 ±30°、距离 2-8 格）搜索砂峰，
 *   比较砂峰内侧（朝向穴点侧）与外侧（背离穴点侧）环带均高：
 *     内侧高 → 朝穴有情 +4（facing_xue）
 *     外侧高 → 反背 -5（facing_away）
 *     外侧高出内测 >10m → 斜飞（fleeing，追加 fleeing_sand）
 *     砂逼近穴场（距穴 ≤3.5 格且突出 >3m）→ 窥砂（追加 peeping_sand）
 *   两侧 delta 求和并钳制 [-8,8]（与 nineStarScoreAdjust 同量纲）。
 */

import type { DEMGrid } from './terrain.ts';
import { coordToGrid } from './terrain.ts';

// ═══════════════════════════════════════════
// 类型定义
// ═══════════════════════════════════════════

/** 穴星微地形分析结果（仅 HD DEM 产出；standard 由 analyzeXueStar 返回 null） */
export interface XueStarMetrics {
  /** 化生脑检出（穴点相对 1 格环带凸起 ≥0.5m） */
  huaShengNao: boolean;
  /** 化生脑凸起量（米） */
  huaShengNaoRise: number;
  /** 球檐检出（穴前 2-3 格带相对同距离环带整体凸起 ≥0.5m） */
  qiuYan: boolean;
  /** 穴星相对高度（穴点 − 3 格环带平均，米） */
  xueHeight: number;
  gridSize: 'hd';
  tokens: string[];
  evidence: string;
}

/** 砂体朝向类型 */
export type SandOrientationType = 'facing_xue' | 'facing_away' | 'fleeing' | 'neutral';

/** 单侧砂体朝向判定结果 */
export interface SandSideResult {
  side: 'qinglong' | 'baihu';
  type: SandOrientationType;
  /** 朝穴 +4 / 反背（含斜飞）-5 / 无砂 0 */
  delta: number;
  tokens: string[];
  /** 砂峰相对穴点高差（米） */
  peakHeight: number;
  /** 砂峰距穴距离（格） */
  distance: number;
  evidence: string;
}

/** 砂体朝向判定结果（两侧聚合） */
export interface SandOrientationResult {
  qinglong: SandSideResult;
  baihu: SandSideResult;
  /** 两侧 delta 求和，钳制 [-8,8] */
  delta: number;
  tokens: string[];
}

// ═══════════════════════════════════════════
// T4.1: 穴星微地形
// ═══════════════════════════════════════════

const HUA_SHENG_NAO_RISE_M = 0.5; // 化生脑凸起阈值（米）
const QIU_YAN_RISE_M = 0.5;       // 球檐凸起阈值（米）

/**
 * T4.1：穴星微地形分析（化生脑/球檐/穴星高度）。
 * 仅 HD DEM（metadata.gridSize='hd'）产出结果；standard/无元数据返回 null（不抛异常）。
 *
 * @param dem   DEM 网格
 * @param coord 穴点经纬度（可选 facing 朝角，0=北顺时针；默认 180 朝南）
 * @returns 分析结果；非 HD DEM 返回 null（调用方按"无穴星信息"降级，不扣分）
 */
export function analyzeXueStar(
  dem: DEMGrid,
  coord: { lat: number; lng: number; facing?: number },
): XueStarMetrics | null {
  if (dem.metadata?.gridSize !== 'hd') return null;

  const [cc, cr] = coordToGrid(dem, coord.lat, coord.lng);
  const xueElev = dem.data[cr * dem.width + cc];
  if (isNaN(xueElev)) return null;

  // 1) 化生脑：穴点相对 1 格环带平均凸起
  const ring1 = ringMean(dem, cc, cr, 0.6, 1.6);
  const huaShengNaoRise = ring1 == null ? 0 : xueElev - ring1;
  const huaShengNao = huaShengNaoRise >= HUA_SHENG_NAO_RISE_M;

  // 2) 球檐：穴前 2-3 格带相对同距离全环平均凸起
  const qiuYan = detectQiuYan(dem, cc, cr, coord.facing ?? 180);

  // 3) 穴星高度：穴点相对 3 格环带平均
  const ring3 = ringMean(dem, cc, cr, 2.6, 3.6);
  const xueHeight = ring3 == null ? 0 : xueElev - ring3;

  return {
    huaShengNao,
    huaShengNaoRise: Math.round(huaShengNaoRise * 100) / 100,
    qiuYan,
    xueHeight: Math.round(xueHeight * 100) / 100,
    gridSize: 'hd',
    tokens: huaShengNao ? ['hua_sheng_nao'] : [],
    evidence: [
      `化生脑${huaShengNao ? '检出' : '未检出'}（凸起 ${huaShengNaoRise.toFixed(2)}m）`,
      `球檐${qiuYan ? '检出' : '未检出'}`,
      `穴星相对高度 ${xueHeight.toFixed(2)}m`,
    ].join('；'),
  };
}

/** 环带平均高程（欧式距离 [lo, hi] 格环带，排除穴点自身；无有效点返回 null）
 * 性能优化（P0）：由全网格扫描改为穴点局部邻域（仅扫 ±ceil(hi) 范围，
 * HD 100×100 下从 10000 次迭代降至 ~49 次，候选点评估 200 倍加速）。
 * 注意：此前全局扫描命中远处 NaN 会轻微稀释均值，局部扫描仅邻域有效点，
 * 对 3.6 格环带（球檐/穴星判定域）无语义差异——评估结果一致。 */
function ringMean(dem: DEMGrid, cc: number, cr: number, lo: number, hi: number): number | null {
  let sum = 0;
  let n = 0;
  const r0 = Math.max(0, cr - Math.ceil(hi) - 1);
  const r1 = Math.min(dem.height - 1, cr + Math.ceil(hi) + 1);
  const c0 = Math.max(0, cc - Math.ceil(hi) - 1);
  const c1 = Math.min(dem.width - 1, cc + Math.ceil(hi) + 1);
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const d = Math.hypot(c - cc, r - cr);
      if (d < lo || d > hi) continue;
      if (c === cc && r === cr) continue;
      const v = dem.data[r * dem.width + c];
      if (isNaN(v)) continue;
      sum += v;
      n++;
    }
  }
  return n > 0 ? sum / n : null;
}

/**
 * 球檐检测：穴前（朝向方向）2-3 格带相对同距离全环带整体凸起 ≥0.5m。
 * 球檐即穴前圆唇/毡褥余气——穴星气足之征。
 */
function detectQiuYan(dem: DEMGrid, cc: number, cr: number, facing: number): boolean {
  const face = ((facing % 360) + 360) % 360;
  const rad = face * Math.PI / 180;
  // 朝向向量 (sin, -cos)，横向垂直向量 (cos, sin)
  let fSum = 0;
  let fN = 0;
  for (let k = 2; k <= 3; k++) {
    for (let w = -2; w <= 2; w++) {
      const col = Math.round(cc + Math.sin(rad) * k + Math.cos(rad) * w);
      const row = Math.round(cr - Math.cos(rad) * k + Math.sin(rad) * w);
      if (col < 0 || col >= dem.width || row < 0 || row >= dem.height) continue;
      const v = dem.data[row * dem.width + col];
      if (isNaN(v)) continue;
      fSum += v;
      fN++;
    }
  }
  if (fN === 0) return false;
  const frontMean = fSum / fN;
  const ringMean2 = ringMean(dem, cc, cr, 1.5, 3.5);
  return ringMean2 != null && frontMean - ringMean2 >= QIU_YAN_RISE_M;
}

// ═══════════════════════════════════════════
// T4.2: 穴形口径映射
// ═══════════════════════════════════════════

const XUE_SHAPE_CLASSIC_MAP: Array<[string, string]> = [
  ['窝', '窟'],
  ['钳', '突'],
  ['乳', '脉'],
  ['突', '息'],
];

/**
 * T4.2：穴形 → 经典脉息窟突口径映射（spec §2.4，宽松映射并存不互斥）。
 * 窝→窟、钳→突、乳→脉、突→息；非窝钳乳突穴形原样返回。
 */
export function mapXueShapeClassic(shape: string): string {
  for (const [from, to] of XUE_SHAPE_CLASSIC_MAP) {
    if (shape.includes(from)) return to;
  }
  return shape;
}

// ═══════════════════════════════════════════
// T4.2: F6 化生脑 delta
// ═══════════════════════════════════════════

/** F6：化生脑检出 +4（spec §5.1）；未检出/null 不贡献 */
export function huaShengNaoDelta(xueStar?: XueStarMetrics | null): number {
  return xueStar?.huaShengNao ? 4 : 0;
}

/** F6：穴星微地形 → 特征 token（供 feature_registry / terrainFeatureList 消费） */
export function xueStarTokens(xueStar?: XueStarMetrics | null): string[] {
  return xueStar?.huaShengNao ? ['hua_sheng_nao'] : [];
}

// ═══════════════════════════════════════════
// T4.3: 砂体朝向
// ═══════════════════════════════════════════

const SAND_SECTOR_DEG = 30;   // 侧前方扇区半宽（中心角 ±30°）
const SAND_MIN_DIST = 2;      // 砂峰搜索最近距离（格）
const SAND_MAX_DIST = 8;      // 砂峰搜索最远距离（格）
const SAND_MIN_HEIGHT_M = 2;  // 显著砂峰最低高差（米）
const PEEPING_SAND_DIST = 3.5; // 窥砂判定：距穴 ≤3.5 格
const PEEPING_SAND_RISE_M = 3; // 窥砂判定：突出 >3m
const FLEEING_RISE_M = 10;     // 斜飞判定：外侧高于内侧 >10m

/**
 * B4215 — **整幅网格扫描的浪费**（候选点数 × 网格格数）。
 *
 * 三处循环都在「只关心距穴 R 格以内」的前提下扫描了**整个网格**：
 * 砂峰扇区 `≤ SAND_MAX_DIST(8)`、窥砂 `≤ PEEPING_SAND_DIST(3.5)`。
 * 实测（真 DEM 198×198 / 269 个候选）：`classifySandSide` self time **843ms**，
 * 其中 198²/17² ≈ **135 倍**是必然被 `continue` 掉的格子。
 *
 * 处置：只扫「以穴点为中心、边长 2R+1 的方窗」（钳到网格内）—— **判据完全不变**
 * （窗外格子的 `dist` 必然 > R，原样也会被 `continue`），锁里有暴力对拍。
 */
function cellWindow(dem: DEMGrid, cc: number, cr: number, radiusCells: number) {
  return {
    r0: Math.max(0, cr - Math.ceil(radiusCells)),
    r1: Math.min(dem.height - 1, cr + Math.ceil(radiusCells)),
    c0: Math.max(0, cc - Math.ceil(radiusCells)),
    c1: Math.min(dem.width - 1, cc + Math.ceil(radiusCells)),
  };
}

/**
 * T4.3：砂体朝向判定（F8，spec §5.1）。
 * 青龙=左前45°、白虎=右前45°（与 four_symbols evaluateEmbrace 约定一致），
 * 在侧前方扇区（中心角 ±30°、距离 2-8 格）内搜索最高砂峰，
 * 比较峰周内侧（朝向穴点侧）与外侧（背离穴点侧）环带均高。
 *
 * @param dem   DEM 网格
 * @param coord 穴点经纬度
 * @param facing 朝向角度（0=北，顺时针；默认 180 朝南）
 */
export function classifySandOrientation(
  dem: DEMGrid,
  coord: { lat: number; lng: number },
  facing: number = 180,
): SandOrientationResult {
  const [cc, cr] = coordToGrid(dem, coord.lat, coord.lng);
  const xueElev = dem.data[cr * dem.width + cc];
  const face = ((facing % 360) + 360) % 360;

  const qinglong = classifySandSide(dem, cc, cr, xueElev, face, 'qinglong');
  const baihu = classifySandSide(dem, cc, cr, xueElev, face, 'baihu');

  const delta = Math.max(-8, Math.min(8, qinglong.delta + baihu.delta));
  const tokens = Array.from(new Set([...qinglong.tokens, ...baihu.tokens]));
  return { qinglong, baihu, delta, tokens };
}

/** 单侧砂体朝向判定 */
function classifySandSide(
  dem: DEMGrid,
  cc: number,
  cr: number,
  xueElev: number,
  facing: number,
  side: 'qinglong' | 'baihu',
): SandSideResult {
  const label = side === 'qinglong' ? '青龙' : '白虎';
  const centerAngle = side === 'qinglong'
    ? (facing - 45 + 360) % 360
    : (facing + 45) % 360;

  // 1) 扇区内搜索最高点作砂峰
  let peakElev = -Infinity;
  let peakCol = cc;
  let peakRow = cr;
  let peakDist = 0;
  const __peakWin = cellWindow(dem, cc, cr, SAND_MAX_DIST);
  for (let r = __peakWin.r0; r <= __peakWin.r1; r++) {
    for (let c = __peakWin.c0; c <= __peakWin.c1; c++) {
      const dc = c - cc;
      const dr = r - cr;
      const dist = Math.hypot(dc, dr);
      if (dist < SAND_MIN_DIST || dist > SAND_MAX_DIST) continue;
      if (angleDiff(gridAngle(dc, dr), centerAngle) > SAND_SECTOR_DEG) continue;
      const v = dem.data[r * dem.width + c];
      if (isNaN(v)) continue;
      if (v > peakElev) {
        peakElev = v;
        peakCol = c;
        peakRow = r;
        peakDist = dist;
      }
    }
  }

  const peakHeight = peakElev - xueElev;
  if (peakHeight < SAND_MIN_HEIGHT_M) {
    return {
      side,
      type: 'neutral',
      delta: 0,
      tokens: [],
      peakHeight: 0,
      distance: 0,
      evidence: `${label}方未发现显著砂峰（相对高差 ${peakHeight.toFixed(1)}m < 2m）`,
    };
  }

  // 2) 峰周环带（1.5-4.5 格）按"更近穴点=内"二分均高
  let innerSum = 0;
  let innerN = 0;
  let outerSum = 0;
  let outerN = 0;
  for (let r = peakRow - 5; r <= peakRow + 5; r++) {
    for (let c = peakCol - 5; c <= peakCol + 5; c++) {
      if (c < 0 || c >= dem.width || r < 0 || r >= dem.height) continue;
      const dp = Math.hypot(c - peakCol, r - peakRow);
      if (dp < 1.5 || dp > 4.5) continue;
      const v = dem.data[r * dem.width + c];
      if (isNaN(v)) continue;
      if (Math.hypot(c - cc, r - cr) < dp) {
        innerSum += v;
        innerN++;
      } else {
        outerSum += v;
        outerN++;
      }
    }
  }
  const innerMean = innerN > 0 ? innerSum / innerN : peakElev;
  const outerMean = outerN > 0 ? outerSum / outerN : peakElev;
  const rise = innerMean - outerMean;

  // 3) 朝向分类：内侧高朝穴 +4；外侧高反背 -5；外侧高出 >10m 斜飞（反背之甚）
  let type: SandOrientationType;
  let delta: number;
  const tokens: string[] = [];
  if (rise >= 0.5) {
    type = 'facing_xue';
    delta = 4;
  } else if (outerMean - innerMean > FLEEING_RISE_M) {
    type = 'fleeing';
    delta = -5;
    tokens.push('fleeing_sand', 'sand_facing_away');
  } else {
    type = 'facing_away';
    delta = -5;
    tokens.push('sand_facing_away');
  }

  // 4) 窥砂：砂逼近穴场（距穴 ≤3.5 格、突出 >3m、落在本侧扇区）
  const __peepWin = cellWindow(dem, cc, cr, PEEPING_SAND_DIST);
  peepLoop:
  for (let r = __peepWin.r0; r <= __peepWin.r1; r++) {
    for (let c = __peepWin.c0; c <= __peepWin.c1; c++) {
      const dist = Math.hypot(c - cc, r - cr);
      if (dist > PEEPING_SAND_DIST) continue;
      if (angleDiff(gridAngle(c - cc, r - cr), centerAngle) > SAND_SECTOR_DEG) continue;
      const v = dem.data[r * dem.width + c];
      if (!isNaN(v) && v - xueElev > PEEPING_SAND_RISE_M) {
        tokens.push('peeping_sand');
        break peepLoop;
      }
    }
  }

  return {
    side,
    type,
    delta,
    tokens: Array.from(new Set(tokens)),
    peakHeight: Math.round(peakHeight * 100) / 100,
    distance: Math.round(peakDist * 100) / 100,
    evidence: `${label}砂峰高 ${peakHeight.toFixed(1)}m（距穴 ${peakDist.toFixed(1)} 格），` +
      `内侧 ${innerMean.toFixed(1)}m / 外侧 ${outerMean.toFixed(1)}m → ${type}`,
  };
}

/** 网格偏移量 (dc, dr) → 方位角（0=北，顺时针；与 evaluateEmbrace 行列约定一致） */
function gridAngle(dc: number, dr: number): number {
  return (Math.atan2(dc, -dr) * 180 / Math.PI + 360) % 360;
}

/** 最小角差（0-180°） */
function angleDiff(a: number, b: number): number {
  let d = Math.abs(a - b);
  if (d > 180) d = 360 - d;
  return d;
}
