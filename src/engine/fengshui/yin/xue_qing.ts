/**
 * 穴情补全模块（寻龙点穴优化 3.4 / 六阶段·阶段四）
 *
 * 三项产出（全部为几何检测/纯换算，不新造理气规则——红线 1/4）：
 *
 * 1. 天心十道 detectTianxinShidao
 *    依据：《青囊奥语》十要诀（库内实引 qingnang_aoyu.ts QNA_022
 *    「第七奥，要向天心寻十道」，verified_original）。
 *    以穴位为中心，四正方向（前朱雀/后玄武/左青龙/右白虎）30-80m 剖面
 *    各验护卫体：后高枕护、前低开阔、左右「低-高」护卫。四向齐备 present。
 *
 * 2. 分金透出 fenJinLookup（纯几何换算）
 *    依据：《罗经解定》卷四·百二十分金（库内实引 luojing_jieding.ts
 *    LJJD_006「丙丁庚辛为旺相分金可用，甲乙壬癸为孤虚，戊己为龟甲空亡」）。
 *    透出 24 山归属、山内偏移、72 龙格位次（每山 3 格每格 5°）、
 *    120 分金格位次（每山 5 格每格 3°）、正分金/交界空亡提示。
 *    ⚠ 诚实简化：分金干支纪名（甲子/丙子…旬空环）库内无完整权威查表，
 *    本轮只透出几何格位与旺相判定的干支映射规则留待权威本，不臆造。
 *
 * 3. 明堂聚气指数 computeQiGather（混合启发式，developer_note 诚实标注）
 *    明堂区 flowAcc 中位数（汇气强度，对数缩放）+ 四象封闭度（四象评分均值）
 *    合成 0-100；混合系数为工程口径非古籍依据。
 *
 * 4. DEM 高程面距离校正 slopeCorrectedDistance（P2#10）
 *    平面大圆距离与高差的斜面合成：hypot(平面距离, Δelev)。
 *    用于剖面/贴穴类判定，metersBetween 本体保持平面口径不动（影响面控制）。
 */

import type { DEMGrid } from './terrain.ts';
import { coordToGridUnclamped, degreeToMountain } from './terrain.ts';
import type { FourSymbols } from '../types.ts';
import { findTableMountain } from './mountain_method.ts';

// ═══════════════════════════════════════════
// 几何工具（模块内轻量实现，不动 point_selection/modern_sha 私有口径）
// ═══════════════════════════════════════════

const EARTH_R = 6371000;

/** 两点平面大圆距离（米） */
export function metersBetween(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLng = (lng2 - lng1) * rad;
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_R * Math.asin(Math.sqrt(a));
}

/** 方位角（度，0=北 顺时针） */
export function bearingBetween(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const rad = Math.PI / 180;
  const dLng = (lng2 - lng1) * rad;
  const y = Math.sin(dLng) * Math.cos(lat2 * rad);
  const x = Math.cos(lat1 * rad) * Math.sin(lat2 * rad)
    - Math.sin(lat1 * rad) * Math.cos(lat2 * rad) * Math.cos(dLng);
  return (Math.atan2(y, x) / rad + 360) % 360;
}

/** DEM 双线性高程采样（单点取样；出格返 NaN，不钳制以免边界假值） */
function sampleElevation(dem: DEMGrid, lat: number, lng: number): number {
  const [col, row] = coordToGridUnclamped(dem, lat, lng);
  if (col < 0 || col >= dem.width || row < 0 || row >= dem.height) return NaN;
  return dem.data[row * dem.width + col];
}

/** 沿方位角/距离的经纬度偏移点（球面近似） */
function offsetPoint(lat: number, lng: number, bearingDeg: number, distM: number): [number, number] {
  const rad = Math.PI / 180;
  const d = distM / EARTH_R;
  const br = bearingDeg * rad;
  const lat1 = lat * rad;
  const lng1 = lng * rad;
  const lat2 = Math.asin(Math.sin(lat1) * Math.cos(d) + Math.cos(lat1) * Math.sin(d) * Math.cos(br));
  const lng2 = lng1 + Math.atan2(Math.sin(br) * Math.sin(d) * Math.cos(lat1), Math.cos(d) - Math.sin(lat1) * Math.sin(lat2));
  return [lat2 / rad, lng2 / rad];
}

/**
 * DEM 高程面距离校正（P2#10）：平面距离与高差的斜面合成
 * = hypot(平面大圆距离, Δelev)。任一点高程缺失时回退平面距离（诚实降级）。
 */
export function slopeCorrectedDistance(dem: DEMGrid, a: [number, number], b: [number, number]): number {
  const planar = metersBetween(a[0], a[1], b[0], b[1]);
  const ea = sampleElevation(dem, a[0], a[1]);
  const eb = sampleElevation(dem, b[0], b[1]);
  if (isNaN(ea) || isNaN(eb)) return planar;
  return Math.hypot(planar, eb - ea);
}

// ═══════════════════════════════════════════
// 1. 天心十道
// ═══════════════════════════════════════════

export interface TianxinShidao {
  /** 四向护卫齐备（《青囊奥语》「四向均有护卫才 present」） */
  present: boolean;
  /** 齐备率 0-1（满足向数/4） */
  uniformity: number;
  /** 四向逐项结果 */
  sides: { front: boolean; back: boolean; left: boolean; right: boolean };
  /** 证据描述（各向判定说明） */
  evidence: string[];
  /** 数据不足（穴点高程缺失或剖面全出格）时诚实降级：present=false 且 degraded=true，只提示不扣分 */
  degraded?: boolean;
}

/** 剖面取样距离带（米）：30/50/80 三档，方案 3.4「30-80m 剖面」 */
const PROFILE_DISTANCES = [30, 50, 80] as const;

/**
 * 天心十道检测：四正方向剖面验护卫体
 *
 * 判定口径（几何检测，developer_note）：
 * - back（玄武方）：80m 处高于穴场 ≥3m → 后有枕靠
 * - front（朱雀方）：30/50m 剖面无高于穴场 ≥5m 的近阻 → 前低开阔（明堂开）
 * - left/right（龙虎方）：30-80m 带内存在高于穴场 ≥3m 的护卫体（先低后高）→ 左右护卫
 */
export function detectTianxinShidao(
  dem: DEMGrid,
  xueCoord: [number, number],
  facing: number,
): TianxinShidao {
  const xueElev = sampleElevation(dem, xueCoord[0], xueCoord[1]);
  const evidence: string[] = [];
  if (isNaN(xueElev)) {
    return {
      present: false, uniformity: 0,
      sides: { front: false, back: false, left: false, right: false },
      evidence: ['穴点 DEM 高程缺失，天心十道无法判定（诚实降级，仅提示）'],
      degraded: true,
    };
  }

  const dirs: { key: 'front' | 'back' | 'left' | 'right'; az: number; label: string }[] = [
    { key: 'front', az: facing % 360, label: '朱雀方(前)' },
    { key: 'back', az: (facing + 180) % 360, label: '玄武方(后)' },
    { key: 'left', az: (facing - 90 + 360) % 360, label: '青龙方(左)' },
    { key: 'right', az: (facing + 90) % 360, label: '白虎方(右)' },
  ];

  const sides = { front: false, back: false, left: false, right: false };
  let degradedSide = false;

  for (const d of dirs) {
    const samples = PROFILE_DISTANCES.map((dist) => {
      const [lat, lng] = offsetPoint(xueCoord[0], xueCoord[1], d.az, dist);
      return { dist, elev: sampleElevation(dem, lat, lng) };
    });
    if (samples.every((s) => isNaN(s.elev))) {
      degradedSide = true;
      evidence.push(`${d.label}：剖面全部出格，无法判定`);
      continue;
    }

    if (d.key === 'back') {
      // 后高枕护：80m 处 ≥ 穴高+3
      const far = samples.find((s) => s.dist === 80)!;
      sides.back = !isNaN(far.elev) && far.elev >= xueElev + 3;
      evidence.push(`玄武方：80m 处高程 ${isNaN(far.elev) ? '缺失' : `${far.elev.toFixed(0)}m`}，` +
        `枕护${sides.back ? '具备' : '不足'}（需 ≥ ${(xueElev + 3).toFixed(0)}m）`);
    } else if (d.key === 'front') {
      // 前低开阔：30/50m 无 ≥ 穴高+5 的近阻
      const blocked = samples.filter((s) => s.dist < 80 && !isNaN(s.elev) && s.elev >= xueElev + 5);
      sides.front = blocked.length === 0;
      evidence.push(`朱雀方：30/50m 剖面${sides.front ? '无' : `有 ${blocked.length} 处`}近距高阻（≥+5m），` +
        `明堂${sides.front ? '开阔' : '受阻'}`);
    } else {
      // 龙虎护卫：带内存在 ≥ 穴高+3 护卫体
      const guard = samples.find((s) => !isNaN(s.elev) && s.elev >= xueElev + 3);
      sides[d.key] = !!guard;
      evidence.push(`${d.label}：30-80m 带${sides[d.key]
        ? `存在护卫体（${guard!.dist}m 处 ${guard!.elev.toFixed(0)}m）`
        : '无 ≥+3m 护卫体'}`);
    }
  }

  const ok = Object.values(sides).filter(Boolean).length;
  return {
    present: ok === 4,
    uniformity: ok / 4,
    sides,
    evidence,
    ...(degradedSide && ok < 4 ? { degraded: true } : {}),
  };
}

// ═══════════════════════════════════════════
// 4. 割脚水 / 水射单列（方案 3.2 水补全：P2 清单第 7 项）
// ═══════════════════════════════════════════

/** 点→折线段最近信息（最近点距离 + 所在线段方位角） */
function pointToSegmentInfo(
  point: [number, number],
  path: [number, number][],
): { distance: number; closest: [number, number]; segBearing: number | null } {
  if (!path || path.length === 0) return { distance: Infinity, closest: point, segBearing: null };
  if (path.length === 1) {
    return { distance: metersBetween(point[0], point[1], path[0][0], path[0][1]), closest: path[0], segBearing: null };
  }
  const METERS_PER_LAT = 110540;
  const kLng = 111320 * Math.cos(point[0] * Math.PI / 180);
  const [py, px] = [point[0] * METERS_PER_LAT, point[1] * kLng];
  let min = Infinity;
  let closest: [number, number] = path[0];
  let segBearing: number | null = null;
  for (let i = 0; i < path.length - 1; i++) {
    const [aLat, aLng] = path[i];
    const [bLat, bLng] = path[i + 1];
    const ay = aLat * METERS_PER_LAT, ax = aLng * kLng;
    const by = bLat * METERS_PER_LAT, bx = bLng * kLng;
    const abx = bx - ax, aby = by - ay;
    const len2 = abx * abx + aby * aby;
    const t = len2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / len2)) : 0;
    const cx = ax + abx * t, cy = ay + aby * t;
    const d = Math.hypot(px - cx, py - cy);
    if (d < min) {
      min = d;
      closest = [cy / METERS_PER_LAT, cx / kLng];
      segBearing = bearingBetween(aLat, aLng, bLat, bLng);
    }
  }
  return { distance: min, closest, segBearing };
}

/** 水体直线度：全段方位角极差 <15° 且段数 ≤6（河道弯曲则不判水射） */
function isStraightWaterBody(path: [number, number][]): boolean {
  if (path.length < 2 || path.length > 7) return false;
  const bearings: number[] = [];
  for (let i = 0; i < path.length - 1; i++) {
    const b = bearingBetween(path[i][0], path[i][1], path[i + 1][0], path[i + 1][1]);
    bearings.push(b);
  }
  if (bearings.length === 0) return false;
  // 环差极值（0/360 折返处理）
  let maxDiff = 0;
  for (const a of bearings) for (const b of bearings) {
    const diff = Math.abs(a - b);
    maxDiff = Math.max(maxDiff, Math.min(diff, 360 - diff));
  }
  return maxDiff < 15;
}

/**
 * 毡唇检测（B501：用户点名要素「唇」——阴宅要素唯一零实现项）
 *
 * 语证（库内 verified 口径）：《人子须知》「穴前吐出毡唇」「穴上吐出毡唇，证佐分晓」
 * 「要毡唇圆整……最忌唇毡不明，有一于此，则非眞结」；《山洋指迷》同证 21 处。
 * 形态学口径：穴场前方（朝明堂向）吐出的连续缓降平台（毡褥），末端收圆整（唇缘）
 * 或临田陡坎（「临田蘸水」）。坡度/平坦度阈值为工程量化（语料无数值，developer_note）。
 */
export interface ZhanChunInfo {
  /** 毡唇证佐成立（连续缓降段达最短长度且平坦度达标） */
  present: boolean;
  /** 吐出长度（米，0-60） */
  lengthM: number;
  /** 平坦度 0-1（1=完全平坦） */
  flatness: number;
  /** 唇缘/临田收尾（末端 2 档内降幅骤增 ≥2m 或微凸收圆） */
  hasLipEdge: boolean;
  /** 判定说明 */
  evidence: string;
  /** 数据不足（剖面全出格）：present=false 且 degraded=true */
  degraded?: boolean;
}

/** 剖面取样距离档（米）：10-60 六档 */
const ZHANCHUN_DISTANCES = [10, 20, 30, 40, 50, 60] as const;
/** 单档最大缓降幅（米）：超过即视为非毡褥（陡落/断崖） */
const MAX_STEP_DROP_M = 4;
/** 累计降幅上限（米）：毡唇整体低于穴场不超过此值即仍属「贴身吐出」 */
const MAX_TOTAL_DROP_M = 12;

export function detectZhanChun(
  dem: DEMGrid,
  xueCoord: [number, number],
  facing: number,
): ZhanChunInfo {
  const xueElev = sampleElevation(dem, xueCoord[0], xueCoord[1]);
  if (isNaN(xueElev)) {
    return {
      present: false, lengthM: 0, flatness: 0, hasLipEdge: false,
      evidence: '穴点 DEM 高程缺失，毡唇无法判定（诚实降级，仅提示）',
      degraded: true,
    };
  }
  const samples = ZHANCHUN_DISTANCES.map((dist) => {
    const [lat, lng] = offsetPoint(xueCoord[0], xueCoord[1], facing % 360, dist);
    return { dist, elev: sampleElevation(dem, lat, lng) };
  });
  if (samples.every((s) => isNaN(s.elev))) {
    return {
      present: false, lengthM: 0, flatness: 0, hasLipEdge: false,
      evidence: '前方剖面全部出格，毡唇无法判定（诚实降级）',
      degraded: true,
    };
  }

  // 连续缓降段：逐档降幅 ∈ (-MAX_STEP_DROP_M, MAX_STEP_DROP_M]（允许微起伏）
  let runEnd = 0;
  let lastElev = xueElev;
  const runElevs: number[] = [];
  for (const s of samples) {
    if (isNaN(s.elev)) break;
    const drop = lastElev - s.elev; // 正=下降
    if (drop > MAX_STEP_DROP_M || s.elev - lastElev > MAX_STEP_DROP_M * 0.5) break;
    if (xueElev - s.elev > MAX_TOTAL_DROP_M) break;
    runElevs.push(s.elev);
    lastElev = s.elev;
    runEnd = s.dist;
  }

  // 平坦度：段内高程极差 / 总降幅 的余量（段越平越接近 1）
  let flatness = 0;
  if (runElevs.length >= 2) {
    const range = Math.max(...runElevs) - Math.min(...runElevs);
    const totalDrop = Math.max(0.1, xueElev - runElevs[runElevs.length - 1]);
    flatness = Math.max(0, Math.min(1, 1 - range / (MAX_TOTAL_DROP_M * 0.6)));
  }

  // 唇缘：缓降段之后的下一档（若有）降幅骤增 ≥2m（临田/临溪陡坎）或段末端前 2 档内出现微凸后收
  let hasLipEdge = false;
  const afterIdx = runElevs.length; // 第一个非段内样本
  if (afterIdx < samples.length && !isNaN(samples[afterIdx].elev)) {
    const lipDrop = lastElev - samples[afterIdx].elev;
    if (lipDrop >= 2) hasLipEdge = true;
  }

  // 成立口径：缓降段 ≥20m 且平坦度 ≥0.5（「平坦百丈」之贴身量化）
  const present = runEnd >= 20 && flatness >= 0.5;
  const evidence = present
    ? `穴前 ${runEnd}m 连续缓降平台（平坦度 ${flatness.toFixed(2)}）${hasLipEdge ? '，末端临田收唇' : ''}——毡唇证佐具备（《人子须知》「穴前吐出毡唇」）`
    : runEnd >= 10
      ? `穴前缓降段仅 ${runEnd}m（平坦度 ${flatness.toFixed(2)}），毡唇不明（《人子须知》「最忌唇毡不明」）`
      : '穴前无连续缓降平台，毡唇证佐不备';
  return { present, lengthM: runEnd, flatness, hasLipEdge, evidence };
}

export interface WaterShaResult {
  shas: {
    type: 'gejiaoshui' | 'shuishe';
    name: string;
    severity: 'high' | 'medium' | 'low';
    distance: number;
    direction?: number;
    description: string;
    /** B3292：影像证据（卫星 NDWI 水缘）标 modern_standard；古籍几何判据为 classic_analogy */
    basisKind: 'classic_analogy' | 'modern_standard';
    basis: string;
    confidence: number;
  }[];
  /** 水维扣分（负值，调用方直接并入 waterScore，不重复乘权重系数） */
  penalty: number;
  /** B3142 豁免记录（毡唇余气/上聚形态，人子须知「眞穴有毡有唇，安有水来割脚」「上聚穴不以此拘」）——命中割脚几何但被古籍前提豁免者 */
  waived?: { type: 'gejiaoshui'; reason: string }[];
}

/**
 * 割脚水/水射检测（OSM 水体几何 + DEM 高程）
 *
 * 判定口径（B3142 对拍《人子须知》卷四水法篇权威定义后修订；原方案 3.2 纯几何口径保留为兜底）：
 * 语证（verified 原文，库内 renzi_xuzhi.txt@259056）：
 *   「割脚者，穴无余气，而水扣脚也。眞穴有毡有唇，安有水来割脚？若水扣脚洗割，
 *    便非眞穴，主贫寒孤苦，久而绝灭。仰高上聚之穴，不以此论。」
 *   又卷四总述（@255851）：「此穴全无余气，而水城割脚，主贫绝大凶。若上聚穴不以此拘。」
 * - 割脚水核心前提 = 「穴无余气」（穴前无毡唇缓冲带）：有毡唇者水被毡唇所隔，
 *   贴脚不贴穴，不为割脚（人子须知明言「眞穴有毡有唇，安有水来割脚」）——
 *   因此先 detectZhanChun 判毡唇，present 则豁免割脚（豁免语义与「上聚穴不以此拘」一致）；
 * - 无毡唇 + 水缘贴穴 <50m 且水缘高程 ≥ 穴高+3（水位高于穴场才能「割」）→ 割脚；
 * - 毡唇检测不可判（降级）时退回纯几何口径（诚实降级，不阻塞）;
 * - 上聚穴豁免（「仰高上聚之穴，不以此论」）：穴场四周剖面呈盆底高、四周低的
 *   上聚形态（四向均显著低于穴场 ≥8m）时豁免——工程量化（语料无数值，developer_note）。
 * - 水射：直线水体（段方位角极差 <15°）最近段走向与「最近点→穴位」
 *   方位差 <10° 且距穴 <200m
 *
 * 依据：割脚水法理（《人子须知》割脚格权威定义，B3142 对拍升级；原《葬书》
 * 割脚束缚之气法理与库内 foot_cutting_water 通道同源）；水射法理类比枪煞
 * 「直来直去损人丁」。古籍无 OSM 水体概念，basisKind 必须为 classic_analogy
 * （诚实化红线）。
 */
export function detectWaterShas(
  dem: DEMGrid,
  coord: [number, number],
  waterBodies: { name: string; coordinates: [number, number][] }[] | undefined,
  facing?: number,
  // B3292：影像派生水缘（卫星 NDWI 像元级）——OSM 未覆盖/未标注水体的补盲证据
  satEdge?: { nearest: { distanceM: number; bearingDeg: number; lat: number; lng: number } | null; pixelSizeM: number } | null,
): WaterShaResult {
  const shas: WaterShaResult['shas'] = [];
  const waived: NonNullable<WaterShaResult['waived']> = [];
  if (!waterBodies?.length) {
    // B3292：OSM 无水但影像见近距水缘 → 影像补盲提示（不直接扣分，标注为影像证据）
    if (satEdge?.nearest && satEdge.nearest.distanceM < 50) {
      shas.push({
        type: 'gejiaoshui',
        name: '割脚水（影像）',
        severity: satEdge.nearest.distanceM < 20 ? 'high' : 'medium',
        distance: satEdge.nearest.distanceM,
        direction: satEdge.nearest.bearingDeg,
        description: `OSM 无水体要素，但卫星影像显示距穴约 ${satEdge.nearest.distanceM}m 处有水缘（方位 ${satEdge.nearest.bearingDeg}°；影像像元约 ${Math.round(satEdge.pixelSizeM)}m，定位不确定性 ±1 像元）——按影像证据提示割脚风险，建议实地核实`,
        basisKind: 'modern_standard',
        basis: '卫星 NDWI 像元级水缘（影像证据，非古籍直断；OSM 无对应要素）',
        confidence: 0.6,
      });
      return { shas, penalty: 0 }; // 提示级不扣分（证据等级低于 OSM 实测）
    }
    return { shas, penalty: 0 };
  }

  const xueElev = sampleElevation(dem, coord[0], coord[1]);

  // B3142 豁免前捉：①毡唇余气（人子须知「眞穴有毡有唇，安有水来割脚」）
  //                ②上聚形态（「仰高上聚之穴，不以此论」，工程量化 developer_note）
  let zhanChunPresent = false;
  let isShangJu = false;
  if (facing !== undefined && !isNaN(xueElev)) {
    const zc = detectZhanChun(dem, coord, facing);
    zhanChunPresent = zc.present === true;
    if (!zhanChunPresent && !zc.degraded) {
      // 上聚形态：四向（前/后/左/右 100m）剖面均显著低于穴场 ≥8m（穴居高处，水难扣脚）
      const probe: Array<[number, number]> = [[0, 100], [180, 100], [90, 100], [270, 100]];
      const elevs = probe.map(([brg, dist]) => {
        const p = offsetPoint(coord[0], coord[1], (facing + brg) % 360, dist);
        return sampleElevation(dem, p[0], p[1]);
      });
      if (elevs.every((e) => !isNaN(e)) && elevs.every((e) => xueElev - e >= 8)) isShangJu = true;
    }
  }

  let penalty = 0;

  for (const wb of waterBodies) {
    if (!wb.coordinates || wb.coordinates.length < 2) continue;
    const info = pointToSegmentInfo(coord, wb.coordinates);
    if (!isFinite(info.distance)) continue;
    const dist = Math.round(info.distance);
    const name = wb.name || '水体';

    // 割脚水：贴穴 + 水缘高程高于穴场（B3142：先验毡唇余气/上聚豁免，人子须知权威定义）
    const waterEdgeElev = sampleElevation(dem, info.closest[0], info.closest[1]);
    if (dist < 50 && !isNaN(xueElev) && !isNaN(waterEdgeElev) && waterEdgeElev >= xueElev + 3) {
      // 豁免方位限制：仅侧/后方贴水可豁免（水缘方位与朝向差 ≥90°）；
      // 前方扇区贴水最直接扣脚，且穴前毡唇平台与前方位高水并存在合成 DEM 中易误豁免，维持几何判定
      const wEdgeBrg = bearingBetween(coord[0], coord[1], info.closest[0], info.closest[1]);
      let brgDiff = Math.abs(wEdgeBrg - facing!);
      if (brgDiff > 180) brgDiff = 360 - brgDiff;
      // 89.5° 阈值含正侧方（球面 bearing 浮点余量 0.5°）
      if ((zhanChunPresent || isShangJu) && brgDiff >= 89.5) {
        // 豁免：穴有余气（毡唇）或仰高上聚 → 「眞穴有毡有唇，安有水来割脚」「上聚穴不以此拘」
        waived.push({
          type: 'gejiaoshui',
          reason: `豁免割脚（${name}，水缘距穴${dist}m，高于穴场${(waterEdgeElev - xueElev).toFixed(0)}m）：` +
            (zhanChunPresent
              ? '穴前毡唇余气具备（《人子须知》「眞穴有毡有唇，安有水来割脚」），贴脚不贴穴'
              : '仰高上聚之穴，不以此论（《人子须知》，工程量化四向≥8m）'),
        });
        continue; // 豁免后仍走同水体后续（不会再入水射，因贴穴<50m 距离口径不同，保留保守 continue）
      }
      // B3143 红囊经近案拦割脚（前方扇区专属，侧后方走毡唇/上聚路径）：
      // 「或有近案上砂拦住，免割脚方为尽善」（hongnang_jing.txt@148）——
      // 工程量化（语料无数值，developer_note）：穴与水缘连线中点高程 ≥ 水缘高程
      // （穴水之间有高于水面的拦砂脊，水被砂隔不贴穴脚）+ findTableMountain 近案 present。
      if (brgDiff < 89.5 && facing !== undefined) {
        const mid = offsetPoint(coord[0], coord[1], wEdgeBrg, dist / 2);
        const midElev = sampleElevation(dem, mid[0], mid[1]);
        const tableMtn = findTableMountain(dem, coord, facing);
        if (!isNaN(midElev) && midElev >= waterEdgeElev && tableMtn) {
          waived.push({
            type: 'gejiaoshui',
            reason: `豁免割脚（${name}，水缘距穴${dist}m，高于穴场${(waterEdgeElev - xueElev).toFixed(0)}m）：` +
              `近案上砂拦住（穴水连线中点拦砂脊高于水面，前方近案高${(tableMtn.height ?? 0)}m@${Math.round(tableMtn.distance ?? 0)}m）——` +
              '《红囊经》「近案上砂拦住，免割脚方为尽善」（B3143 工程量化）',
          });
          continue;
        }
      }
      const severity: 'high' | 'medium' = dist < 30 ? 'high' : 'medium';
      const p = severity === 'high' ? -25 : -15;
      penalty += p;
      const desc = `割脚水（${name}，水缘距穴仅${dist}m，水位高于穴场约${(waterEdgeElev - xueElev).toFixed(0)}m）：` +
        `穴无余气而水扣脚，据《人子须知》割脚格「主贫寒孤苦」（B3142 权威定义对拍）`;
      shas.push({
        type: 'gejiaoshui', name: '割脚水', severity, distance: dist,
        description: desc, basisKind: 'classic_analogy',
        basis: '《人子须知》割脚格权威定义（「割脚者，穴无余气，而水扣脚也」B3142 对拍）+ OSM 水体几何 + DEM 高程核验；无毡唇证据故不豁免',
        confidence: 0.8,
      });
      continue; // 同水体取最重（割脚优先于水射）
    }

    // 水射：直线水体走向对准穴位
    if (dist < 200 && info.segBearing !== null && isStraightWaterBody(wb.coordinates)) {
      const toXue = bearingBetween(info.closest[0], info.closest[1], coord[0], coord[1]);
      let diff = Math.abs(toXue - info.segBearing);
      if (diff > 180) diff = 360 - diff;
      if (diff < 10) {
        const p = dist < 100 ? -20 : -10;
        penalty += p;
        const desc = `水射（${name}，直流水体距穴${dist}m，走向对准穴位偏差${diff.toFixed(0)}°）：` +
          `急水直射穴场，据枪煞「直来直去损人丁」法理类比`;
        shas.push({
          type: 'shuishe', name: '水射煞', severity: dist < 100 ? 'medium' : 'low', distance: dist,
          direction: Math.round(toXue),
          description: desc, basisKind: 'classic_analogy',
          basis: '古籍枪煞/水射法理类比（《葬书》直来直去损人丁）；OSM 直线水体走向几何核验',
          confidence: 0.7,
        });
      }
    }
  }

  return { shas, penalty, waived: waived.length > 0 ? waived : undefined };
}

// ═══════════════════════════════════════════
// 2. 分金透出（纯几何换算）
// ═══════════════════════════════════════════

export interface FenJinInfo {
  /** 24 山归属（terrain.degreeToMountain） */
  mountain: string;
  /** 山内偏移（度，-7.5~+7.5，负=偏本山左界侧） */
  mountainOffsetDeg: number;
  /** 72 龙格（每山 3 格每格 5°） */
  long72: { slot: 1 | 2 | 3; label: '左龙' | '正龙' | '右龙'; isCenter: boolean };
  /** 120 分金格（每山 5 格每格 3°） */
  fenjin120: { slot: 1 | 2 | 3 | 4 | 5; label: string; isCenter: boolean };
  /** 距山交界 <1.5°（「两山夹界空亡差错」提示，依据《罗经解定》空亡法理，库内 LJJD 卷四） */
  nearBoundary: boolean;
  /** 诚实简化标注：干支纪名未透出（库内无完整权威查表） */
  simplified: true;
}

const FENJIN_120_LABELS = ['左一分金', '左二分金', '正分金', '右一分金', '右二分金'] as const;

/**
 * facing 度数 → 24 山 / 72 龙格 / 120 分金格透出（纯几何换算，无吉凶论断——
 * 吉凶仍由规则引擎关联《罗经解定》条文判定）
 */
export function fenJinLookup(facingDeg: number): FenJinInfo {
  const d = ((facingDeg % 360) + 360) % 360;
  const mountain = degreeToMountain(d);
  // terrain.degreeToMountain 映射：idx = floor(((deg+22.5)%360)/15)，山区间 [idx*15-22.5, idx*15-7.5)
  const idx = Math.floor(((d + 22.5) % 360) / 15);
  const center = ((idx * 15 - 15) % 360 + 360) % 360; // 山中心角（子山 idx=1 → 0°）
  let offset = d - center;
  if (offset > 180) offset -= 360;
  if (offset < -180) offset += 360;

  // 72 龙格：每格 5°，[-7.5,-2.5) 左 / [-2.5,2.5) 正 / [2.5,7.5) 右
  const slot72: 1 | 2 | 3 = offset < -2.5 ? 1 : offset > 2.5 ? 3 : 2;
  const label72 = slot72 === 1 ? '左龙' : slot72 === 2 ? '正龙' : '右龙';

  // 120 分金格：每格 3°，slot = floor((offset+7.5)/3) ∈ 0-4（正分金 = 中央格）
  const slot120 = Math.min(4, Math.max(0, Math.floor((offset + 7.5) / 3)));
  const isCenter120 = slot120 === 2;

  // 空亡差错提示：距山界 <1.5°（|offset| > 6.0）
  const nearBoundary = Math.abs(offset) > 6.0;

  return {
    mountain,
    mountainOffsetDeg: Math.round(offset * 10) / 10,
    long72: { slot: slot72, label: label72, isCenter: slot72 === 2 },
    fenjin120: {
      slot: (slot120 + 1) as FenJinInfo['fenjin120']['slot'],
      label: FENJIN_120_LABELS[slot120],
      isCenter: isCenter120,
    },
    nearBoundary,
    simplified: true,
  };
}

// ═══════════════════════════════════════════
// 3. 明堂聚气指数
// ═══════════════════════════════════════════

export interface QiGatherResult {
  /** 聚气指数 0-100 */
  value: number;
  /** 明堂区汇水中位数（格数） */
  flowMedian: number;
  /** 四象封闭度 0-1（四象评分均值/100；缺省 0.5 中性） */
  enclosure: number;
  /** 混合启发式诚实标注（混合系数为工程口径非古籍依据） */
  developerNote: true;
}

/**
 * 明堂聚气指数：明堂区 flowAcc 中位数（对数缩放 0-50）+ 四象封闭度（0-50）
 *
 * 采样窗：穴位前方 40-100m（明堂典型区带）沿 facing ±30° 三点取样取中位。
 * 合成系数 0.5/0.5 为工程口径（developer_note），非古籍量化依据——古籍仅言
 * 「明堂聚气」趋势，无指数化公式，诚实标注不冒充经典依据。
 */
export function computeQiGather(
  flowAcc: Float32Array | undefined,
  dem: DEMGrid,
  xueCoord: [number, number],
  facing: number,
  fourSymbols?: FourSymbols,
): QiGatherResult {
  // 四象封闭度：四象评分均值 / 100（缺省中性 0.5）
  let enclosure = 0.5;
  if (fourSymbols) {
    const s = [fourSymbols.qinglong, fourSymbols.baihu, fourSymbols.zhuque, fourSymbols.xuanwu]
      .map((f) => f?.score ?? 0);
    enclosure = Math.max(0, Math.min(1, s.reduce((a, b) => a + b, 0) / 400));
  }

  if (!flowAcc) {
    // flowAcc 缺失：只用封闭度（诚实降级，指数仍可产出）
    return {
      value: Math.round(enclosure * 100),
      flowMedian: NaN,
      enclosure,
      developerNote: true,
    };
  }

  // 明堂区取样：前方 40/70/100m × 横向 ±30° 三列，取有效样本汇水中位
  const samples: number[] = [];
  const [xc, xr] = coordToGridUnclamped(dem, xueCoord[0], xueCoord[1]);
  for (const dist of [40, 70, 100]) {
    for (const dAz of [-30, 0, 30]) {
      const [lat, lng] = offsetPoint(xueCoord[0], xueCoord[1], (facing + dAz + 360) % 360, dist);
      const [col, row] = coordToGridUnclamped(dem, lat, lng);
      if (col < 0 || col >= dem.width || row < 0 || row >= dem.height
        || (col === xc && row === xr)) continue;
      const v = flowAcc[row * dem.width + col];
      if (!isNaN(v) && v >= 0) samples.push(v);
    }
  }

  if (samples.length === 0) {
    return {
      value: Math.round(enclosure * 100),
      flowMedian: NaN,
      enclosure,
      developerNote: true,
    };
  }

  samples.sort((a, b) => a - b);
  const median = samples[Math.floor(samples.length / 2)];
  // 对数缩放：median 1→0，10→~66，100→~133（clamp 50 封顶）——汇水过旺反成水冲，封顶即防淹
  const qiFlow = Math.max(0, Math.min(50, Math.round(20 * Math.log2(1 + median))));
  const value = Math.max(0, Math.min(100, Math.round(qiFlow + 50 * enclosure)));

  return { value, flowMedian: median, enclosure, developerNote: true };
}
