/**
 * 阴宅形势引擎 — 龙法深化分类器
 *
 * 在 dragon_vein_trace.ts（脊线追踪/祖山追溯）基础上补齐：
 * 1. 入首五式分类（直龙/横龙/回龙/飞龙/潜龙）——《地理人子须知》入首格
 * 2. 龙之九势分类（回龙/出洋/降龙/生龙/飞龙/卧龙/隐龙/腾龙/领群）——《撼龙经》九势
 * 3. 剥换检测（沿脊线海拔台阶式下降，老龙脱卸换嫩）
 * 4. 开帐检测（横向支脉对称展开如帐幕，复用过峡窗口扫描模式）
 *
 * 所有检测输出统一 { type, confidence, evidence } 结构 + MapAnnotation[]，
 * 并产出与条文库 feature_match 对齐的特征标记（dragon_undulating 等）。
 */

import type { DEMGrid } from './terrain.ts';
import { coordToGrid, coordToGridUnclamped, getElevation, degreeToMountain } from './terrain.ts';
import type { DragonVein } from '../types.ts';
import type { DragonMorphology } from './dragon_vein_trace.ts';
import { countWrappingLayers } from './dragon_vein_trace.ts';
import type { MapAnnotation } from '../annotation_schema.ts';
import { nextAnnotationId } from '../annotation_schema.ts';

// ═══════════════════════════════════════════
// 通用几何辅助
// ═══════════════════════════════════════════

/** 两经纬度点间距离（米） */
function distMeters(a: [number, number], b: [number, number]): number {
  const dlng = (b[1] - a[1]) * 111320 * Math.cos(a[0] * Math.PI / 180);
  const dlat = (b[0] - a[0]) * 110540;
  return Math.sqrt(dlng * dlng + dlat * dlat);
}

/** 两点地理方位角（0=北，顺时针，度） */
function bearingDeg(from: [number, number], to: [number, number]): number {  const dlng = (to[1] - from[1]) * Math.cos(from[0] * Math.PI / 180);
  const dlat = to[0] - from[0];
  let b = Math.atan2(dlng, dlat) * 180 / Math.PI;
  if (b < 0) b += 360;
  return b;
}

/** 两方位角夹角（0-180度） */
function angleDiff(a: number, b: number): number {
  let d = Math.abs(((a % 360) + 360) % 360 - ((b % 360) + 360) % 360);
  if (d > 180) d = 360 - d;
  return d;
}

/**
 * 龙脉路径上某点附近的方向（A7：开帐 sector 扇形用）
 * 找 position 最近的路径点索引，用前后点计算穿心方向
 */
function directionAtPath(path: [number, number][], position: [number, number]): number {
  if (path.length < 2) return 0;
  let best = 0, bestDist = Infinity;
  for (let i = 0; i < path.length; i++) {
    const d = (path[i][0] - position[0]) ** 2 + (path[i][1] - position[1]) ** 2;
    if (d < bestDist) { bestDist = d; best = i; }
  }
  const a = path[Math.max(0, best - 1)];
  const b = path[Math.min(path.length - 1, best + 1)];
  return bearingDeg(a, b);
}

/**
 * 取路径末段（近穴端）累计约 targetMeters 的子路径
 * 路径约定：从高处（起点/祖山方向）到低处（末端/近穴）
 */
function tailSegment(path: [number, number][], targetMeters: number): [number, number][] {
  if (path.length < 2) return path.slice();
  const seg: [number, number][] = [path[path.length - 1]];
  let accum = 0;
  for (let i = path.length - 1; i > 0; i--) {
    accum += distMeters(path[i], path[i - 1]);
    seg.unshift(path[i - 1]);
    if (accum >= targetMeters) break;
  }
  return seg;
}

/** 沿路径采样高程序列 */
function sampleElevations(dem: DEMGrid, path: [number, number][]): number[] {
  const out: number[] = [];
  for (const [lat, lng] of path) {
    const [c, r] = coordToGrid(dem, lat, lng);
    const e = getElevation(dem, c, r);
    out.push(isNaN(e) ? 0 : e);
  }
  return out;
}

// ═══════════════════════════════════════════
// 1. 入首五式分类
// ═══════════════════════════════════════════

export type RushouType = '直龙入首' | '横龙入首' | '回龙入首' | '飞龙入首' | '潜龙入首';

export interface RushouResult {
  type: RushouType;
  confidence: number;        // 0-1
  evidence: string;          // 人类可读判定依据
  approachBearing: number;   // 入首段来龙方位角（度）
  approachMountain: string;  // 入首二十四山
}

/**
 * 入首五式分类器
 *
 * 判定规则（《地理人子须知》入首五格）：
 * - 潜龙入首：平受脉，入首段高差极小（<8m）且整段平缓——龙潜地中
 * - 飞龙入首：上聚仰高而结，入首段末端明显抬升（穴高于来脉段均值）
 * - 回龙入首：翻身顾祖，入首段方向与来龙整体方向夹角>135°
 * - 横龙入首：脉从侧来，入首方向与坐向轴线夹角60-120°
 * - 直龙入首：撞背直来，入首方向与坐向轴线夹角<30°（余为直/横间过渡按就近归类）
 *
 * @param dem           DEM 网格
 * @param vein          龙脉（path 从高到低，末端近穴）
 * @param xuePoint      穴位 [lat, lng]
 * @param sittingDegree 坐山方位角（0=北顺时针；坐山指穴位背靠方向）
 */
export function classifyRushou(
  dem: DEMGrid,
  vein: DragonVein,
  xuePoint: [number, number],
  sittingDegree: number,
): RushouResult {
  const path = vein.path;
  const fallback: RushouResult = {
    type: '直龙入首', confidence: 0.3, evidence: '龙脉路径过短，默认按直龙处理',
    approachBearing: sittingDegree, approachMountain: degreeToMountain(sittingDegree),
  };
  if (path.length < 3) return fallback;

  // 入首段：末端300m；来龙整体方向：全路径起点→末端
  const approach = tailSegment(path, 300);
  const approachBearing = bearingDeg(approach[0], approach[approach.length - 1]);
  const overallBearing = bearingDeg(path[0], path[path.length - 1]);
  const approachMountain = degreeToMountain(approachBearing);

  // 高程特征
  const elevAll = sampleElevations(dem, path);
  const elevApproach = sampleElevations(dem, approach);
  const rangeAll = Math.max(...elevAll) - Math.min(...elevAll);
  const [xc, xr] = coordToGrid(dem, xuePoint[0], xuePoint[1]);
  const xueElev = getElevation(dem, xc, xr);
  const approachMean = elevApproach.reduce((s, e) => s + e, 0) / Math.max(1, elevApproach.length);

  // 潜龙：整段高差极小（平受）
  if (rangeAll < 8) {
    return {
      type: '潜龙入首',
      confidence: rangeAll < 4 ? 0.85 : 0.65,
      evidence: `龙脉全程高差仅${rangeAll.toFixed(1)}m，脉潜地中平受入穴`,
      approachBearing, approachMountain,
    };
  }

  // 飞龙：穴位明显高于入首段均值（上聚仰高）
  if (!isNaN(xueElev) && xueElev - approachMean > 15) {
    return {
      type: '飞龙入首',
      confidence: Math.min(0.9, 0.5 + (xueElev - approachMean) / 100),
      evidence: `穴位高程${Math.round(xueElev)}m高于入首段均值${Math.round(approachMean)}m，仰高而结`,
      approachBearing, approachMountain,
    };
  }

  // 回龙：入首方向与来龙整体方向反转
  const turnBack = angleDiff(approachBearing, overallBearing);
  if (turnBack > 135) {
    return {
      type: '回龙入首',
      confidence: Math.min(0.9, 0.5 + (turnBack - 135) / 90),
      evidence: `入首方位${Math.round(approachBearing)}°与来龙整体${Math.round(overallBearing)}°夹角${Math.round(turnBack)}°，翻身顾祖`,
      approachBearing, approachMountain,
    };
  }

  // 直/横：以入首方向与坐向轴线（坐→穴的行进方向 = sittingDegree+180 的反方向即穴的入脉方向）
  // 坐山方位 = 穴位背靠方向，直龙撞背 → 入首方向应与"坐→向"轴线一致，即入首方位 ≈ 坐山方位+180
  const axisBearing = (sittingDegree + 180) % 360;
  const axisDiff = angleDiff(approachBearing, axisBearing);
  if (axisDiff >= 60 && axisDiff <= 120) {
    return {
      type: '横龙入首',
      confidence: 0.6 + (1 - Math.abs(axisDiff - 90) / 30) * 0.25,
      evidence: `入首方位与坐向轴线夹角${Math.round(axisDiff)}°，脉从侧来横受`,
      approachBearing, approachMountain,
    };
  }
  return {
    type: '直龙入首',
    confidence: axisDiff < 30 ? 0.85 : 0.55,
    evidence: `入首方位与坐向轴线夹角${Math.round(axisDiff)}°，撞背直来正受`,
    approachBearing, approachMountain,
  };
}

// ═══════════════════════════════════════════
// 2. 龙之九势分类
// ═══════════════════════════════════════════

export type DragonShiType =
  | '回龙' | '出洋龙' | '降龙' | '生龙' | '飞龙'
  | '卧龙' | '隐龙' | '腾龙' | '领群龙';

export interface DragonShiResult {
  type: DragonShiType;
  confidence: number;
  evidence: string;
  /** 各势得分明细（调试与详情展示用） */
  scores: Record<DragonShiType, number>;
}

/**
 * 龙之九势分类（《撼龙经》九势）
 *
 * 基于形态特征打分归类：
 * - 生龙：起伏度高+蜿蜒>1.3，形活力足
 * - 降龙：总高差大（>200m），自高而降
 * - 腾龙：末端仍处高位（末端高程/起点高程>0.7 且绝对高程高），势欲上腾
 * - 卧龙：长而起伏平缓，蜿蜒低，安稳蟠踞
 * - 隐龙：起伏微弱（平原特征），脉隐地中
 * - 飞龙：起伏大且蜿蜒高，如翔如舞
 * - 回龙：转折多（turns 高）且尾段回转
 * - 出洋龙：长距离低蜿蜒直出，末端入低处
 * - 领群龙：分支众多（branchCount≥3）
 *
 * @param morphology  形态评分（computeDragonMorphology 产出）
 * @param dem         DEM 网格
 * @param vein        龙脉
 * @param turns       转折数（analyzeDragonDirection 产出）
 * @param branchCount 分支数（buildDragonVeinHierarchy 层级中的子龙数，可选）
 */
export function classifyNineShi(
  morphology: DragonMorphology,
  dem: DEMGrid,
  vein: DragonVein,
  turns: number,
  branchCount: number = 0,
): DragonShiResult {
  const path = vein.path;
  const elevs = sampleElevations(dem, path);
  const startElev = elevs.length > 0 ? elevs[0] : 0;
  const endElev = elevs.length > 0 ? elevs[elevs.length - 1] : 0;
  const totalDrop = startElev - endElev;
  const maxElev = elevs.length > 0 ? Math.max(...elevs) : 0;

  // 尾段回转角
  let tailTurn = 0;
  if (path.length >= 3) {
    const approach = tailSegment(path, 300);
    tailTurn = angleDiff(
      bearingDeg(approach[0], approach[approach.length - 1]),
      bearingDeg(path[0], path[path.length - 1]),
    );
  }

  const scores: Record<DragonShiType, number> = {
    '生龙': 0, '降龙': 0, '腾龙': 0, '卧龙': 0, '隐龙': 0,
    '飞龙': 0, '回龙': 0, '出洋龙': 0, '领群龙': 0,
  };

  // 生龙：起伏度+蜿蜒
  scores['生龙'] = (morphology.undulation / 100) * 50 + (morphology.sinuosity > 1.3 ? 35 : morphology.sinuosity > 1.15 ? 20 : 0);
  // 降龙：总高差
  scores['降龙'] = totalDrop > 200 ? 70 + Math.min(20, (totalDrop - 200) / 20) : totalDrop > 100 ? 45 : 10;
  // 腾龙：末端仍高
  scores['腾龙'] = (startElev > 0 && endElev / Math.max(1, startElev) > 0.7 && maxElev > 300)
    ? 55 + Math.min(30, maxElev / 30) : 5;
  // 卧龙：长+平缓+低蜿蜒
  scores['卧龙'] = (morphology.length > 1000 && morphology.undulation < 40 && morphology.sinuosity < 1.2) ? 70 : 15;
  // 隐龙：起伏微弱
  scores['隐龙'] = morphology.undulation < 15 ? 75 : morphology.undulation < 30 ? 35 : 0;
  // 飞龙：起伏大+蜿蜒高
  scores['飞龙'] = (morphology.undulation > 60 && morphology.sinuosity > 1.4) ? 80 : (morphology.undulation > 50 ? 30 : 0);
  // 回龙：尾段回转+转折多
  scores['回龙'] = (tailTurn > 120 ? 60 : 0) + Math.min(25, turns * 4);
  // 出洋龙：长+低蜿蜒+落至低处
  scores['出洋龙'] = (morphology.length > 2000 && morphology.sinuosity < 1.25 && endElev < startElev * 0.4) ? 75 : 10;
  // 领群龙：分支数
  scores['领群龙'] = branchCount >= 3 ? 60 + Math.min(30, branchCount * 5) : branchCount * 12;

  let best: DragonShiType = '生龙';
  for (const k of Object.keys(scores) as DragonShiType[]) {
    if (scores[k] > scores[best]) best = k;
  }
  const bestScore = scores[best];
  const evidenceMap: Record<DragonShiType, string> = {
    '生龙': `起伏度${Math.round(morphology.undulation)}、蜿蜒指数${morphology.sinuosity.toFixed(2)}，龙行活泼有力`,
    '降龙': `全程高差${Math.round(totalDrop)}m，自高峰层层跌落`,
    '腾龙': `末端高程${Math.round(endElev)}m仍处高位，势欲上腾`,
    '卧龙': `长${Math.round(morphology.length)}m而起伏平缓，安稳蟠踞`,
    '隐龙': `起伏度仅${Math.round(morphology.undulation)}，脉隐地中（平洋之象）`,
    '飞龙': `起伏度${Math.round(morphology.undulation)}且蜿蜒${morphology.sinuosity.toFixed(2)}，如翔如舞`,
    '回龙': `尾段回转${Math.round(tailTurn)}°、转折${turns}次，翻身顾祖`,
    '出洋龙': `长${Math.round(morphology.length)}m直趋而出，末端落至${Math.round(endElev)}m`,
    '领群龙': `分支${branchCount}条，群龙有首`,
  };

  return {
    type: best,
    confidence: Math.max(0.3, Math.min(0.95, bestScore / 100)),
    evidence: evidenceMap[best],
    scores,
  };
}

// ═══════════════════════════════════════════
// 3. 剥换检测（老龙脱卸）
// ═══════════════════════════════════════════

export interface BohuanPoint {
  position: [number, number];  // [lat, lng]
  elevBefore: number;          // 台阶上沿高程
  elevAfter: number;           // 台阶下沿高程
  drop: number;                // 跌落幅度（米）
  confidence: number;
}

/**
 * 剥换检测：沿脊线检测海拔台阶式下降
 *
 * 算法（复用 traceAncestors 的窗口扫描模式）：
 * 前窗口均值 - 后窗口均值 ≥ 阈值（30m），且窗口内部各自平稳
 * （标准差 < 跌落幅度的一半）→ 台阶跌落点=剥换处。
 * 依据《撼龙经》：龙不剥换不脱煞，剥换愈多龙愈嫩。
 */
export function detectBohuan(dem: DEMGrid, path: [number, number][]): BohuanPoint[] {
  if (path.length < 12) return [];
  const elevs = sampleElevations(dem, path);
  const WINDOW = 5;
  // 势评估基础：龙脉高程范围（剥换显著性相对该脉起伏衡量，山龙/平原龙自适应）
  const valid = elevs.filter(e => !isNaN(e));
  const elevRange = valid.length > 0 ? Math.max(...valid) - Math.min(...valid) : 0;
  const DROP_THRESHOLD = Math.min(90, Math.max(20, elevRange * 0.1));
  const results: BohuanPoint[] = [];
  let lastHit = -WINDOW * 2; // 防止相邻点重复报告
  let lastHitPos: [number, number] | null = null;
  // 最小间距（米）：相邻剥换点过近（<200m）视为同一台阶的锯齿重复，只保留最显著者——
  // 用户反馈“剥换标识过多”根因：陡峭山龙连续台阶密集报告
  const MIN_GAP_M = 200;

  const stat = (arr: number[]) => {
    const mean = arr.reduce((s, v) => s + v, 0) / arr.length;
    const sd = Math.sqrt(arr.reduce((s, v) => s + (v - mean) ** 2, 0) / arr.length);
    return { mean, sd };
  };

  for (let i = WINDOW; i < elevs.length - WINDOW; i++) {
    if (i - lastHit < WINDOW) continue;
    const before = stat(elevs.slice(i - WINDOW, i));
    const after = stat(elevs.slice(i + 1, i + 1 + WINDOW));
    const drop = before.mean - after.mean;
    if (drop >= DROP_THRESHOLD && before.sd < drop / 2 && after.sd < drop / 2) {
      // 势评估（看势不看数量）：剥换 = 老龙脱卸换嫩，需满足——
      // 1) 台阶纯度（已有：两侧平台稳定 sd < drop/2）
      // 2) 相对显著度：台阶落差须占该脉高程范围显著比例（山龙 400m 起伏中 30m 台阶不构成剥换；
      //    平原龙 40m 起伏中 15m 台阶则显著）——数量由势决定，不固定封顶
      const relDrop = drop / Math.max(1, elevRange);
      if (relDrop < 0.06) continue;
      // 最小间距过滤：与上一剥换点水平距离 <200m 则跳过（防锯齿重复标识）
      if (lastHitPos) {
        const dlng = (path[i][1] - lastHitPos[1]) * 111320 * Math.cos(path[i][0] * Math.PI / 180);
        const dlat = (path[i][0] - lastHitPos[0]) * 110540;
        if (Math.hypot(dlat, dlng) < MIN_GAP_M) continue;
      }
      results.push({
        position: path[i],
        elevBefore: Math.round(before.mean),
        elevAfter: Math.round(after.mean),
        drop: Math.round(drop),
        confidence: Math.min(0.95, 0.5 + drop / 200),
      });
      lastHit = i;
      lastHitPos = path[i];
    }
  }
  return results;
}

// ═══════════════════════════════════════════
// 4. 开帐检测（横向支脉对称展开）
// ═══════════════════════════════════════════

export interface KaizhangResult {
  position: [number, number];  // 帐幕中心（脊线上的点）
  spanMeters: number;          // 两翼展开总宽度（米）
  symmetry: number;            // 对称度 0-1（两翼高程衰减相似度）
  confidence: number;
  /** 开帐角度（两翼对称轴偏离穿心垂直方向的最大角度，0-60°；中出 0-15°，偏出 15-40°，旁出 >40°） */
  kaizhangAngleDeg?: number;
}

/**
 * 开帐检测：在脊线各点垂直方向做横断面，
 * 若两侧均有先高后降的"翼"（横断面呈山字/帐幕形：中心高、
 * 两侧一定距离内仍有次高体、再远处显著下降），判为开帐。
 *
 * 依据《撼龙经》：龙脉开帐穿心而过，帐幕愈阔龙力愈大。
 */
export function detectKaizhang(dem: DEMGrid, path: [number, number][]): KaizhangResult[] {
  if (path.length < 5) return [];
  const results: KaizhangResult[] = [];
  const SAMPLE_STEP = Math.max(1, Math.floor(path.length / 20)); // 至多检查20个点
  const wingDist = Math.max(dem.resolution * 3, 200);            // 翼展探测距离（米）
  let lastHitIdx = -10;

  for (let i = 2; i < path.length - 2; i += SAMPLE_STEP) {
    if (i - lastHitIdx < SAMPLE_STEP * 2) continue;
    const curr = path[i];
    const dirBearing = bearingDeg(path[i - 1], path[i + 1]);
    const [cc, cr] = coordToGrid(dem, curr[0], curr[1]);
    const centerElev = getElevation(dem, cc, cr);
    if (isNaN(centerElev)) continue;

    // 垂直两侧方向
    const perpL = (dirBearing + 270) % 360;
    const perpR = (dirBearing + 90) % 360;
    const probe = (bearing: number, meters: number): number => {
      const rad = bearing * Math.PI / 180;
      const dlat = Math.cos(rad) * meters / 110540;
      const dlng = Math.sin(rad) * meters / (111320 * Math.cos(curr[0] * Math.PI / 180));
      // W8：unclamped 索引 + getElevation NaN 守卫，避免越界钳制到边缘高程误判帐形
      const [c, r] = coordToGridUnclamped(dem, curr[0] + dlat, curr[1] + dlng);
      return getElevation(dem, c, r);
    };

    // 两侧近点（半翼展）与远点（全翼展）高程
    const lNear = probe(perpL, wingDist / 2);
    const lFar = probe(perpL, wingDist);
    const rNear = probe(perpR, wingDist / 2);
    const rFar = probe(perpR, wingDist);
    if ([lNear, lFar, rNear, rFar].some(isNaN)) continue;

    // 帐形判定：两侧近点保持相当高度（>中心的60%相对高差），远点显著下降
    const lWing = lNear - lFar;
    const rWing = rNear - rFar;
    const nearOk = lNear > centerElev - 30 && rNear > centerElev - 30;
    const farDrop = lWing > 15 && rWing > 15;
    if (nearOk && farDrop) {
      const symmetry = 1 - Math.abs(lWing - rWing) / Math.max(lWing, rWing);
      if (symmetry > 0.4) {
        // F5：扇区探测两翼实际展开方向偏离穿心垂直方向的角度（中出/偏出/旁出分档依据）
        const devL = findWingDeviation(dem, curr, perpL, wingDist) ?? 0;
        const devR = findWingDeviation(dem, curr, perpR, wingDist) ?? 0;
        results.push({
          position: curr,
          spanMeters: Math.round(wingDist * 2),
          symmetry: Math.round(symmetry * 100) / 100,
          confidence: Math.min(0.9, 0.4 + symmetry * 0.5),
          kaizhangAngleDeg: Math.max(devL, devR),
        });
        lastHitIdx = i;
      }
    }
  }
  return results;
}

/** B1087 开帐摘要（panel/PDF 直注；null=无开帐，诚实省略） */
export interface KaizhangSummary {
  count: number;
  widestSpanMeters: number;
  avgSymmetry: number;
  /** 最优（最小偏角）帐的档位：≤15° 中出，>15° 侧出（撼龙经「中出贵」） */
  grade: '中出' | '侧出';
  /** 单行判读（advisory-only 不评分） */
  note: string;
}

export function summarizeKaizhang(results: KaizhangResult[]): KaizhangSummary | null {
  if (!results.length) return null;
  const widest = Math.max(...results.map((r) => r.spanMeters));
  const avgSymmetry = Math.round((results.reduce((a, r) => a + r.symmetry, 0) / results.length) * 100) / 100;
  const angles = results.map((r) => r.kaizhangAngleDeg).filter((a): a is number => typeof a === 'number');
  const bestAngle = angles.length ? Math.min(...angles) : undefined;
  const grade: KaizhangSummary['grade'] = bestAngle !== undefined && bestAngle > 15 ? '侧出' : '中出';
  const angleTxt = bestAngle !== undefined ? `·最优偏角 ${Math.round(bestAngle)}°` : '';
  return {
    count: results.length,
    widestSpanMeters: widest,
    avgSymmetry,
    grade,
    note: `开帐 ${results.length} 处·最阔 ${widest}m·对称均值 ${avgSymmetry}·${grade}${angleTxt}（帐阔龙力大，供参考不评分）`,
  };
}

/** B1428 缠护重数摘要（countWrappingLayers B1427 产出 → 用户可见；layers=0 亦诚实呈现） */
export interface ChanhuSummary {
  layers: number;
  /** 单行判读（advisory-only 不评分；评分走 HNL_001 条文） */
  note: string;
}

export function summarizeChanhu(layers: number): ChanhuSummary {
  const phrase =
    layers >= 3
      ? '重关紧锁，王侯之格之应'
      : layers === 2
        ? '两重缠护，关锁已成'
        : layers === 1
          ? '仅一重纒，富豪之様'
          : '两侧未见次级脊峰，非关锁之局';
  return { layers, note: `缠护 ${layers} 重·${phrase}（一重纒是一重关，供参考不评分）` };
}

/** B1088 过峡束气摘要（vein.gorgeWidthRatio F4 → 用户可见；null=无数据诚实省略） */
export interface GorgeSummary {
  ratio: number;
  grade: '蜂腰' | '束气偏窄' | '正常';
  /** 单行判读（advisory-only 不评分） */
  note: string;
}

export function summarizeGorge(ratio: number | undefined): GorgeSummary | null {
  if (ratio == null || !Number.isFinite(ratio)) return null;
  const grade: GorgeSummary['grade'] = ratio < 0.6 ? '蜂腰' : ratio < 0.8 ? '束气偏窄' : '正常';
  const r = Math.round(ratio * 100) / 100;
  return {
    ratio: r,
    grade,
    note: `过峡束气宽度比 ${r}·${grade}（蜂腰鹤膝多结穴处；与过峡分档条文同源，供参考不评分）`,
  };
}

/** B1089 剥换（bohuan 台阶跌落）摘要 → 用户可见；null=无剥换诚实省略 */
export interface BohuanSummary {
  count: number;
  totalDropMeters: number;
  maxDropMeters: number;
  /** 单行判读（advisory-only 不评分） */
  note: string;
}

export function summarizeBohuan(points: BohuanPoint[]): BohuanSummary | null {
  if (!points.length) return null;
  const drops = points.map((p) => p.drop);
  const total = Math.round(drops.reduce((a, d) => a + d, 0));
  const max = Math.round(Math.max(...drops));
  return {
    count: points.length,
    totalDropMeters: total,
    maxDropMeters: max,
    note: `剥换 ${points.length} 处·累计跌落 ${total}m·最大 ${max}m（剥换有度龙气渐纯，供参考不评分）`,
  };
}

/**
 * 扇区探测翼方向偏差：以 baseBearing（穿心垂直方向）为基准，
 * 在 ±60° 内以 15° 步进旋转探测轴，取翼形态最显著
 * （近-远高差最大，且对偏角施加 0.2°/度 惩罚）的扇区作为帐臂实际展开方向，
 * 返回其偏角绝对值（0-60°）。无有效翼形（高差 ≤15m）返回 null。
 *
 * 翼形有效性约束：近点（半翼展处）不得显著高于起点（>+5m）。
 * 偏离翼轴的路径点向翼轴斜向探测时，近点会撞上翼轴中心峰
 * （如西翼坡上点沿 45° 东北向探测恰好到达翼轴中心），产生先升后降的
 * 假大翼形；真翼形沿穿心方向探测时近点与起点同高或更低。
 */
function findWingDeviation(
  dem: DEMGrid,
  curr: [number, number],
  baseBearing: number,
  wingDist: number,
): number | null {
  const probe = (bearing: number, meters: number): number => {
    const rad = bearing * Math.PI / 180;
    const dlat = Math.cos(rad) * meters / 110540;
    const dlng = Math.sin(rad) * meters / (111320 * Math.cos(curr[0] * Math.PI / 180));
    const [c, r] = coordToGridUnclamped(dem, curr[0] + dlat, curr[1] + dlng);
    return getElevation(dem, c, r);
  };
  const [cc, cr] = coordToGridUnclamped(dem, curr[0], curr[1]);
  const centerElev = getElevation(dem, cc, cr);
  if (isNaN(centerElev)) return null;
  let best: { off: number; score: number } | null = null;
  for (let off = -60; off <= 60; off += 15) {
    const bearing = (baseBearing + off + 360) % 360;
    const near = probe(bearing, wingDist / 2);
    const far = probe(bearing, wingDist);
    if (isNaN(near) || isNaN(far)) continue;
    if (near > centerElev + 5) continue; // 近点显著高于起点 → 斜撞翼轴的假翼形
    const wing = near - far;
    if (wing <= 15) continue;
    const score = wing - Math.abs(off) * 0.2;
    if (!best || score > best.score) best = { off, score };
  }
  return best ? Math.abs(best.off) : null;
}

// ═══════════════════════════════════════════
// 5. 聚合入口：龙法深化分类 + 标注 + 特征标记
// ═══════════════════════════════════════════

export interface DragonClassification {
  rushou: RushouResult;
  nineShi: DragonShiResult;
  bohuan: BohuanPoint[];
  kaizhang: KaizhangResult[];
  /** B1087 开帐摘要（引擎侧单一来源，供面板/PDF 直注） */
  kaizhangSummary: KaizhangSummary | null;
  /** B1088 过峡束气摘要（同上） */
  gorgeSummary: GorgeSummary | null;
  /** B1089 剥换摘要（同上） */
  bohuanSummary: BohuanSummary | null;
  /** B1428 缠护重数摘要（B1427 countWrappingLayers → 面板直注） */
  chanhuSummary: ChanhuSummary | null;
  annotations: MapAnnotation[];
  /** 条文规则特征标记（注入 PassageRuleContext.terrainFeatures） */
  features: string[];
}

/**
 * 龙法深化分类总入口
 *
 * @param dem           DEM 网格
 * @param vein          主龙脉
 * @param xuePoint      穴位 [lat, lng]
 * @param sittingDegree 坐山方位角
 * @param morphology    形态评分（computeDragonMorphology 产出）
 * @param turns         转折数
 * @param branchCount   分支数（可选）
 */
export function classifyDragonAdvanced(
  dem: DEMGrid,
  vein: DragonVein,
  xuePoint: [number, number],
  sittingDegree: number,
  morphology: DragonMorphology,
  turns: number,
  branchCount: number = 0,
): DragonClassification {
  const rushou = classifyRushou(dem, vein, xuePoint, sittingDegree);
  const nineShi = classifyNineShi(morphology, dem, vein, turns, branchCount);
  const bohuan = detectBohuan(dem, vein.path);
  const kaizhang = detectKaizhang(dem, vein.path);
  const kaizhangSummary = summarizeKaizhang(kaizhang);
  const gorgeSummary = summarizeGorge(vein.gorgeWidthRatio);
  const bohuanSummary = summarizeBohuan(bohuan);
  // B1428 缠护重数：沿主脉中段量化左右次级脊峰（撼龙经「一重纒是一重关」）
  const chanhu = countWrappingLayers(vein.path, dem);
  const chanhuSummary = summarizeChanhu(chanhu.layers);

  const annotations: MapAnnotation[] = [];
  const features: string[] = [];

  // 入首标注（近穴端）
  if (vein.path.length >= 2) {
    const tail = vein.path[vein.path.length - 1];
    annotations.push({
      id: nextAnnotationId('rushou'),
      category: 'dragon',
      tone: 'info',
      geometry: { kind: 'label', position: tail },
      label: rushou.type,
      detail: `${rushou.evidence}<br/>入首方位：${rushou.approachMountain}（${Math.round(rushou.approachBearing)}°）`,
      priority: 8,
      termId: 'dragon_rushou',
      linkId: 'dragon-rushou',
    });
  }

  // 九势标注（龙脉起点）
  if (vein.path.length >= 1) {
    annotations.push({
      id: nextAnnotationId('jiushi'),
      category: 'dragon',
      tone: 'info',
      geometry: { kind: 'label', position: vein.path[0] },
      label: nineShi.type,
      detail: nineShi.evidence,
      priority: 7,
      termId: 'dragon_jiushi',
      linkId: 'dragon-jiushi',
    });
  }

  // 剥换点标注
  for (const b of bohuan) {
    annotations.push({
      id: nextAnnotationId('bohuan'),
      category: 'dragon',
      tone: 'auspicious',
      geometry: { kind: 'point', position: b.position },
      label: '剥换',
      detail: `台阶跌落${b.drop}m（${b.elevBefore}m→${b.elevAfter}m），老龙脱卸换嫩`,
      priority: 6,
      minZoom: 13,
      termId: 'dragon_bohuan',
      linkId: 'dragon-bohuan',
      value: b.drop,
    });
  }

  // 开帐标注（A7：point → sector 扇形——两翼帐幕展开方向垂直于穿心线）
  for (const k of kaizhang) {
    const dir = directionAtPath(vein.path, k.position);
    annotations.push({
      id: nextAnnotationId('kaizhang'),
      category: 'dragon',
      tone: 'auspicious',
      geometry: {
        kind: 'sector',
        center: k.position,
        radiusMeters: Math.max(150, k.spanMeters / 2),
        startAngle: (dir + 270) % 360, // 左翼（逆时针侧）
        endAngle: (dir + 90) % 360,    // 右翼（顺时针侧），跨 0° 由渲染器处理
      },
      label: '开帐',
      detail: `帐幕展开约${k.spanMeters}m，对称度${Math.round(k.symmetry * 100)}%，龙力雄厚`,
      priority: 6,
      minZoom: 13,
      termId: 'dragon_kaizhang',
      linkId: 'dragon-kaizhang',
    });
  }

  // 条文特征标记（对齐既有条文库 feature_match 用词）
  if (morphology.undulation > 40 && morphology.sinuosity > 1.15) features.push('dragon_undulating');
  if (morphology.sinuosity < 1.08 && morphology.undulation < 20) features.push('dragon_straight');
  if (rushou.type === '回龙入首') features.push('dragon_turn_back');
  if (bohuan.length > 0) features.push('dragon_bohuan');
  if (kaizhang.length > 0) features.push('dragon_kaizhang');
  if (nineShi.type === '生龙') features.push('dragon_alive');
  if (nineShi.type === '隐龙') features.push('flat_terrain');

  return { rushou, nineShi, bohuan, kaizhang, kaizhangSummary, gorgeSummary, bohuanSummary, chanhuSummary, annotations, features };
}

// ═══════════════════════════════════════════
// B2607：龙真伪联合裁断（纯函数，无 DEM 依赖）
// ═══════════════════════════════════════════

/**
 * B2607 龙真伪联合裁断（《人子须知》L476 辨龙真假语证实装）
 *
 * 语证：「假龙误人甚多……故今辨龙真伪要诀，**只入首近穴数节内察之**。
 *   远龙虽寻常，**入穴数节合格者，决为真**；远龙虽美，**入穴数节内不吉者，决为假**。
 *   又须以穴辨之。假龙必无穴，真龙必有穴。此又至紧要的切法也。」
 *
 * 优先级：入首五格 confidence 为主判据（近穴数节），开帐真伪（B2606 双门控）为佐证。
 * 裁断三态：真（rushou conf ≥0.6 且无开帐反证）/ 存疑（conf 中段或佐证冲突）/ 假（conf <0.4 或开帐门控双扣）。
 */
export interface DragonAuthenticityVerdict {
  verdict: '真' | '存疑' | '假';
  /** 裁断置信 0-1：主判据 rushou confidence 与佐证（开帐门控）加权 */
  confidence: number;
  /** 人类可读裁断依据（供面板/PDF 直注） */
  evidence: string;
  /** 主判据：入首五格类型与 confidence */
  primary: { source: '入首五格'; type: RushouType; confidence: number };
  /** 佐证：开帐真伪门控（B2606 exitAngleDeg/yingSong；无开帐数据时为 null） */
  secondary: { source: '开帐真伪'; exitAngleDeg?: number; song?: string; ying?: boolean; penalty: number } | null;
  /** B2615 第三佐证：以穴辨之（《人子须知》L476「又须以穴辨之。假龙必无穴，真龙必有穴」）；无穴数据时 null */
  tertiary: { source: '以穴辨之'; candidateCount: number; topScore: number } | null;
}

export function verdictDragonAuthenticity(
  rushou: Pick<RushouResult, 'type' | 'confidence'>,
  curtain?: { exitAngleDeg?: number; yingSong?: { song: string; ying: boolean } } | null,
  // B2615：以穴辨之（假龙必无穴真龙必有穴）——候选穴数与最优穴综合分
  xue?: { candidateCount: number; topScore: number } | null,
): DragonAuthenticityVerdict {
  const primary = { source: '入首五格' as const, type: rushou.type, confidence: rushou.confidence };
  // 佐证扣分：脉不穿心（偏角 ≥20°，B2606 评分同源）+ 穿心无迎送
  let penalty = 0;
  let secondary: DragonAuthenticityVerdict['secondary'] = null;
  if (curtain && (curtain.exitAngleDeg !== undefined || curtain.yingSong)) {
    const p1 = (curtain.exitAngleDeg ?? 0) >= 20 ? 0.2 : 0;
    const p2 = curtain.yingSong && (curtain.yingSong.song === '无' || !curtain.yingSong.ying) ? 0.15 : 0;
    penalty = p1 + p2;
    secondary = {
      source: '开帐真伪',
      exitAngleDeg: curtain.exitAngleDeg,
      song: curtain.yingSong?.song,
      ying: curtain.yingSong?.ying,
      penalty,
    };
  }

  const adj0 = Math.max(0, Math.min(1, rushou.confidence - penalty));

  // ── B2615 第三佐证：以穴辨之（L476「又须以穴辨之。假龙必无穴，真龙必有穴」）──
  // 无合格穴候选（candidateCount=0）→ 决定性假裁断（假龙必无穴）；有高分穴 → 真龙佐证加权。
  let tertiary: DragonAuthenticityVerdict['tertiary'] = null;
  let xuePenalty = 0;
  if (xue && xue.candidateCount >= 0) {
    tertiary = { source: '以穴辨之', candidateCount: xue.candidateCount, topScore: xue.topScore };
    if (xue.candidateCount === 0) {
      // 假龙必无穴：全域无合格穴 → 裁断锚定假，置信下修
      xuePenalty = 0.4;
    } else if (xue.topScore >= 60) {
      // 真龙必有穴：高分穴佐证，置信上修（不超过 1）
      xuePenalty = -0.05;
    }
  }

  const adj = Math.max(0, Math.min(1, adj0 - xuePenalty));
  // 三态裁断：主判据不足 + 佐证双扣 = 假；主判据充分且无佐证冲突 = 真；其间存疑；
  // B2615：无合格穴（xuePenalty≥0.4）为决定性假门
  const fakeGate = (rushou.confidence < 0.4) || (penalty >= 0.35 && rushou.confidence < 0.75) || xuePenalty >= 0.4;
  // xuePenalty<0=高分穴上修佐证（不阻真门）；>0=无穴假门（阻真）
  const trueGate = rushou.confidence >= 0.6 && penalty < 0.2 && xuePenalty <= 0;
  const verdict: DragonAuthenticityVerdict['verdict'] = fakeGate ? '假' : (trueGate ? '真' : '存疑');

  const parts: string[] = [`入首${rushou.type}（置信 ${Math.round(rushou.confidence * 100)}%）`];
  if (secondary) {
    const bits: string[] = [];
    if (secondary.exitAngleDeg !== undefined && secondary.exitAngleDeg >= 20) bits.push(`脉不穿心（偏出 ${secondary.exitAngleDeg}°）`);
    if (secondary.song !== undefined && (secondary.song === '无' || secondary.ying === false)) bits.push(`迎送欠备（送${secondary.song}/迎${secondary.ying ? '有' : '无'}）`);
    if (bits.length > 0) parts.push(`开帐佐证：${bits.join('，')}（扣 ${Math.round(penalty * 100)}%）`);
    else parts.push('开帐佐证无反证');
  } else {
    parts.push('无开帐佐证数据');
  }
  if (tertiary) {
    if (tertiary.candidateCount === 0) parts.push('以穴辨之：全域无合格穴候选（假龙必无穴）');
    else if (tertiary.topScore >= 60) parts.push(`以穴辨之：有合格穴（候选 ${tertiary.candidateCount}，最优 ${Math.round(tertiary.topScore)} 分，真龙必有穴）`);
    else parts.push(`以穴辨之：穴候选 ${tertiary.candidateCount}（最优 ${Math.round(tertiary.topScore)} 分，分数平平）`);
  }
  parts.push(`裁断：${verdict}（《人子须知》辨龙真假：只入首近穴数节内察之）`);

  return { verdict, confidence: adj, evidence: parts.join('；'), primary, secondary, tertiary };
}
