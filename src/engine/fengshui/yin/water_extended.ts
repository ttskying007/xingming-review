/**
 * 阴宅形势引擎 — 水法细分识别
 *
 * 在 water_method.ts（六分类形态/三合/九星水法）基础上细分：
 * 1. 五形水城分类（金城环抱/木城直/水城曲/火城尖射/土城方平）——《水龙经》五星城垣
 * 2. 九曲水检测（曲折≥3次的来水，御街水主大贵）
 * 3. 虾须/合襟水（穴位两侧微水交合，复用 detectArcShape 几何判定）
 * 4. 天门地户（来水方宜开阔=天门开，去水方宜关闭=地户闭）
 *
 * 输出 MapAnnotation[]（category 'water-form'）+ 条文特征标记。
 */

import type { DEMGrid } from './terrain.ts';
import { coordToGrid, getElevation } from './terrain.ts';
import type { WaterFeature } from '../types.ts';
import { detectArcShape } from './water_method.ts';
import type { MapAnnotation } from '../annotation_schema.ts';
import { nextAnnotationId } from '../annotation_schema.ts';

// ═══════════════════════════════════════════
// 类型定义
// ═══════════════════════════════════════════

export type WaterCityForm = '金城' | '木城' | '水城' | '火城' | '土城';

export interface WaterCityResult {
  form: WaterCityForm;
  tone: 'auspicious' | 'inauspicious' | 'neutral';
  /** 曲折次数（方向变化>30°计一折） */
  bendCount: number;
  /** 平均折角（度） */
  avgTurnAngle: number;
  /** 是否环抱穴位 */
  embracing: boolean;
  description: string;
  confidence: number;
}

export interface JiuquResult {
  isJiuqu: boolean;
  bendCount: number;
  description: string;
}

export interface XiaxuHejinResult {
  /** 虾须水：穴后分水沿两侧而下 */
  xiaxu: boolean;
  /** 合襟水：两侧微水在穴前交合 */
  hejin: boolean;
  leftPath?: [number, number][];
  rightPath?: [number, number][];
  mergePoint?: [number, number];
  description: string;
  confidence: number;
}

export interface TianmenDihuResult {
  /** 天门（来水方）开阔度 0-100 */
  tianmenOpenness: number;
  /** 地户（去水方）关闭度 0-100 */
  dihuClosure: number;
  tianmenOpen: boolean;   // 天门开=吉
  dihuClosed: boolean;    // 地户闭=吉
  description: string;
}

export interface WaterExtendedResult {
  cityForms: { water: WaterFeature; result: WaterCityResult }[];
  jiuqu: JiuquResult | null;
  xiaxuHejin: XiaxuHejinResult | null;
  tianmenDihu: TianmenDihuResult | null;
  /** B3104：五大水局判定（《人子须知》水法·五大水局，FSLX_053） */
  waterJu: WaterJuResult | null;
  /**
   * B5648 —— 水局判定失败时的**可见原因**（水局卡不会"整块消失且没人知道为什么"）。
   * 正常判定为 null 表示无异常；非 null 时报告/面板可显示"为什么没有水局"。
   */
  waterJuNote?: string | null;
  annotations: MapAnnotation[];
  features: string[];
}

export interface WaterJuResult {
  /** 朝水/顺水/横水/聚水/旱龙 */
  ju: '朝水局' | '顺水局' | '横水局' | '聚水局' | '旱龙局';
  tone: 'auspicious' | 'warning' | 'inauspicious' | 'neutral';
  /** 裁断语（含局名+吉凶+条件） */
  verdict: string;
  /** 判定依据（诚实化：几何/数据源） */
  evidence: string;
  confidence: number;
  /** B3208 严格天心义：仅聚水局填——面状水体在朝向 ±45° 前扇区（明堂正中）才 true；
   * 《地理古镜》割脚水诀「天心水聚自然休」豁免仅天心严格义生效（宽松面状水体不豁）。 */
  tianxin?: boolean;
}

// ═══════════════════════════════════════════
// 几何辅助
// ═══════════════════════════════════════════

/** 统计路径折角序列：每3点计算方向变化角（度）。W10：经度差按中心纬度 cos 校正，消除高纬度横向拉伸导致的折角失真 */
function computeTurnAngles(path: [number, number][]): number[] {
  const angles: number[] = [];
  if (path.length < 3) return angles;
  const cosLat = Math.cos((path[Math.floor(path.length / 2)][0] * Math.PI) / 180);
  for (let i = 1; i < path.length - 1; i++) {
    const b1 = Math.atan2((path[i][1] - path[i - 1][1]) * cosLat, path[i][0] - path[i - 1][0]);
    const b2 = Math.atan2((path[i + 1][1] - path[i][1]) * cosLat, path[i + 1][0] - path[i][0]);
    let d = Math.abs(b2 - b1) * 180 / Math.PI;
    if (d > 180) d = 360 - d;
    angles.push(d);
  }
  return angles;
}

/** 曲折次数：方向变化>30°的转折点数（相邻转折间隔≥2点去噪） */
function countBends(path: [number, number][]): number {
  const angles = computeTurnAngles(path);
  let bends = 0;
  let lastBend = -3;
  for (let i = 0; i < angles.length; i++) {
    if (angles[i] > 30 && i - lastBend >= 2) {
      bends++;
      lastBend = i;
    }
  }
  return bends;
}

// ═══════════════════════════════════════════
// 1. 五形水城分类
// ═══════════════════════════════════════════

/**
 * 五形水城分类（《水龙经》五星城垣）
 * - 金城：圆弧环抱穴位（arc=embrace 且折角平缓）——上吉
 * - 水城：屈曲之玄多弯（bendCount≥2 且折角中等）——吉
 * - 土城：方平横过（折角少且近直角转折或平直横流）——平
 * - 木城：直硬无弯（bendCount=0 且直线度高）——凶（木城直射）
 * - 火城：尖射折角锐利（存在>60°锐折且指向穴位或反弓）——大凶
 */
export function classifyWaterCity(
  waterPath: [number, number][],
  xuePoint: [number, number],
): WaterCityResult {
  const fallback: WaterCityResult = {
    form: '土城', tone: 'neutral', bendCount: 0, avgTurnAngle: 0,
    embracing: false, description: '水路过短，无法判定水城形态', confidence: 0.3,
  };
  if (!waterPath || waterPath.length < 5) return fallback;

  const arc = detectArcShape(waterPath, xuePoint);
  const angles = computeTurnAngles(waterPath);
  const bendCount = countBends(waterPath);
  const avgTurn = angles.length > 0 ? angles.reduce((s, a) => s + a, 0) / angles.length : 0;
  const maxTurn = angles.length > 0 ? Math.max(...angles) : 0;
  const embracing = arc.arc === 'embrace';

  // 火城：锐利折角（>60°）且反弓或直冲
  if (maxTurn > 60 && (arc.arc === 'reverse' || arc.isRushing)) {
    return {
      form: '火城', tone: 'inauspicious', bendCount, avgTurnAngle: Math.round(avgTurn),
      embracing: false,
      description: `水路折角锐利（最大${Math.round(maxTurn)}°）且${arc.isRushing ? '直冲' : '反弓'}穴场，火城尖射为大凶，主血光官非`,
      confidence: 0.75,
    };
  }
  // 金城：环抱且折角平缓
  if (embracing && maxTurn < 45) {
    return {
      form: '金城', tone: 'auspicious', bendCount, avgTurnAngle: Math.round(avgTurn),
      embracing: true,
      description: `水路圆弧环抱（曲率${arc.curvature.toFixed(1)}），金城水上吉，《水龙经》云"金城环抱主富贵绵远"`,
      confidence: 0.85,
    };
  }
  // 水城：屈曲多弯
  if (bendCount >= 2) {
    return {
      form: '水城', tone: 'auspicious', bendCount, avgTurnAngle: Math.round(avgTurn),
      embracing,
      description: `水路屈曲${bendCount}折成之玄，水城主智巧文贵，曲则有情`,
      confidence: 0.7,
    };
  }
  // 木城：直硬无弯
  if (bendCount === 0 && avgTurn < 15) {
    return {
      form: '木城', tone: 'inauspicious', bendCount, avgTurnAngle: Math.round(avgTurn),
      embracing: false,
      description: `水路直硬无弯，木城直流${arc.isRushing ? '且直冲穴场' : ''}，主漏财无情`,
      confidence: 0.7,
    };
  }
  // 土城：方平横过
  return {
    form: '土城', tone: 'neutral', bendCount, avgTurnAngle: Math.round(avgTurn),
    embracing,
    description: `水路方平横过，土城水平稳，吉凶视方位理气而定`,
    confidence: 0.55,
  };
}

// ═══════════════════════════════════════════
// 2. 九曲水检测
// ═══════════════════════════════════════════

/**
 * 九曲水检测：来水曲折次数≥3 即为九曲入堂之象（御街水）
 */
export function detectJiuquWater(waterEntry: WaterFeature): JiuquResult {
  const path = waterEntry.path;
  if (!path || path.length < 7) {
    return { isJiuqu: false, bendCount: 0, description: '来水路径过短，无法判定九曲' };
  }
  const bendCount = countBends(path);
  const isJiuqu = bendCount >= 3;
  return {
    isJiuqu,
    bendCount,
    description: isJiuqu
      ? `来水屈曲${bendCount}折，九曲入明堂，《葬书》云"九曲水当面朝堂主大贵"，御街水格`
      : `来水曲折${bendCount}次，未成九曲之格`,
  };
}

// ═══════════════════════════════════════════
// 3. 虾须/合襟水
// ═══════════════════════════════════════════

/**
 * 虾须/合襟水检测（穴位两侧微水交合）
 *
 * 算法：在穴位左右两侧（垂直坐向轴 60-200m）各探测局部低洼线
 * （比穴位低且比其外侧低=界水），两侧均有 → 虾须；
 * 两侧低洼的延伸在穴前（朝向方向 100-300m）汇于共同低点 → 合襟。
 */
export function detectXiaxuHejin(
  dem: DEMGrid,
  xuePoint: [number, number],
  facingDegree: number,
): XiaxuHejinResult {
  const none: XiaxuHejinResult = {
    xiaxu: false, hejin: false,
    description: '穴位两侧未见明显界水微流', confidence: 0.4,
  };
  const [xc, xr] = coordToGrid(dem, xuePoint[0], xuePoint[1]);
  const xueElev = getElevation(dem, xc, xr);
  if (isNaN(xueElev)) return none;

  // 在给定方位角、距离处采样高程
  const probe = (bearing: number, meters: number): { elev: number; pos: [number, number] } => {
    const rad = bearing * Math.PI / 180;
    const lat = xuePoint[0] + Math.cos(rad) * meters / 110540;
    const lng = xuePoint[1] + Math.sin(rad) * meters / (111320 * Math.cos(xuePoint[0] * Math.PI / 180));
    const [c, r] = coordToGrid(dem, lat, lng);
    return { elev: getElevation(dem, c, r), pos: [lat, lng] };
  };

  // 两侧界水检测：侧向 60-200m 内存在比穴位低≥2m 且比再外侧 100m 低的谷线点
  const findGully = (sideBearing: number): [number, number][] | null => {
    const gully: [number, number][] = [];
    for (let d = 60; d <= 200; d += Math.max(30, dem.resolution)) {
      const inner = probe(sideBearing, d);
      const outer = probe(sideBearing, d + 100);
      if (isNaN(inner.elev) || isNaN(outer.elev)) continue;
      if (inner.elev < xueElev - 2 && inner.elev < outer.elev - 1) {
        gully.push(inner.pos);
      }
    }
    return gully.length >= 2 ? gully : null;
  };

  const leftBearing = (facingDegree + 270) % 360;
  const rightBearing = (facingDegree + 90) % 360;
  const leftGully = findGully(leftBearing);
  const rightGully = findGully(rightBearing);
  const xiaxu = !!(leftGully && rightGully);
  if (!xiaxu) return none;

  // 合襟：穴前方 100-300m 是否有比两侧界水更低的汇合低点
  let hejin = false;
  let mergePoint: [number, number] | undefined;
  let lowestFront = Infinity;
  for (let d = 100; d <= 300; d += Math.max(30, dem.resolution)) {
    const front = probe(facingDegree, d);
    if (!isNaN(front.elev) && front.elev < lowestFront) {
      lowestFront = front.elev;
      mergePoint = front.pos;
    }
  }
  const sideMin = Math.min(
    ...(leftGully as [number, number][]).concat(rightGully as [number, number][]).map(p => {
      const [c, r] = coordToGrid(dem, p[0], p[1]);
      const e = getElevation(dem, c, r);
      return isNaN(e) ? Infinity : e;
    }),
  );
  if (lowestFront < sideMin + 1 && lowestFront < xueElev - 2) {
    hejin = true;
  }

  const lowRes = dem.resolution > 30;
  return {
    xiaxu,
    hejin,
    leftPath: leftGully || undefined,
    rightPath: rightGully || undefined,
    mergePoint: hejin ? mergePoint : undefined,
    description: hejin
      ? '穴位两侧界水如虾须分流，于穴前交合成合襟，界水分明生气凝聚，真穴之征'
      : '穴位两侧有虾须界水分流，惟穴前未见明显合襟交会',
    confidence: lowRes ? 0.4 : (hejin ? 0.75 : 0.6),
  };
}

// ═══════════════════════════════════════════
// 4. 天门地户
// ═══════════════════════════════════════════

/**
 * 天门地户判定
 * - 天门（来水方）宜开阔：来水方向扇区（±30°、200-800m）平均高程低于穴位
 *   周边均值 → 开阔（水源方能纳堂）
 * - 地户（去水方）宜关闭：去水方向扇区有高体关拦（高差≥10m）→ 闭
 */
export function evaluateTianmenDihu(
  dem: DEMGrid,
  xuePoint: [number, number],
  entryBearing: number,
  exitBearing: number,
): TianmenDihuResult {
  const [xc, xr] = coordToGrid(dem, xuePoint[0], xuePoint[1]);
  const xueElev = getElevation(dem, xc, xr);
  const ref = isNaN(xueElev) ? 0 : xueElev;

  // 扇区高程统计
  const fanStats = (bearing: number): { mean: number; max: number; count: number } => {
    let sum = 0, max = -Infinity, count = 0;
    for (let d = 200; d <= 800; d += Math.max(50, dem.resolution)) {
      for (let a = -30; a <= 30; a += 10) {
        const rad = ((bearing + a) % 360) * Math.PI / 180;
        const lat = xuePoint[0] + Math.cos(rad) * d / 110540;
        const lng = xuePoint[1] + Math.sin(rad) * d / (111320 * Math.cos(xuePoint[0] * Math.PI / 180));
        const [c, r] = coordToGrid(dem, lat, lng);
        const e = getElevation(dem, c, r);
        if (!isNaN(e)) { sum += e; if (e > max) max = e; count++; }
      }
    }
    return { mean: count > 0 ? sum / count : ref, max: count > 0 ? max : ref, count };
  };

  const tianmen = fanStats(entryBearing);
  const dihu = fanStats(exitBearing);

  // 天门开阔度：来水方平均高程越接近或低于穴位越开阔
  const tianmenOpenness = Math.max(0, Math.min(100, Math.round(50 + (ref - tianmen.mean) * 2)));
  // 地户关闭度：去水方最高点相对穴位越高越闭
  const dihuClosure = Math.max(0, Math.min(100, Math.round((dihu.max - ref) * 3)));

  const tianmenOpen = tianmenOpenness >= 50;
  const dihuClosed = dihuClosure >= 30;

  const parts: string[] = [];
  parts.push(tianmenOpen
    ? `天门（来水方）开阔（开阔度${tianmenOpenness}），源水通流入堂`
    : `天门（来水方）壅塞（开阔度${tianmenOpenness}），来水受阻`);
  parts.push(dihuClosed
    ? `地户（去水方）关锁（关闭度${dihuClosure}），去水有拦财气不泄`
    : `地户（去水方）疏空（关闭度${dihuClosure}），去水直泄无拦`);

  return {
    tianmenOpenness, dihuClosure, tianmenOpen, dihuClosed,
    description: parts.join('；') + '。《入地眼》云"天门开地户闭，财源广聚"',
  };
}

// ═══════════════════════════════════════════
// 5. 聚合入口
// ═══════════════════════════════════════════

/** 方位角换算：从二十四山名反查中心角度（依 terrain.degreeToMountain 的顺序） */
const MOUNTAIN_CENTER_DEG: Record<string, number> = (() => {
  const names = [
    '壬', '子', '癸', '丑', '艮', '寅',
    '甲', '卯', '乙', '辰', '巽', '巳',
    '丙', '午', '丁', '未', '坤', '申',
    '庚', '酉', '辛', '戌', '乾', '亥',
  ];
  const map: Record<string, number> = {};
  // 与 terrain.degreeToMountain 互逆：壬 idx0 中线=345°，子 idx1 中线=0°，午 idx13 中线=180°
  for (let i = 0; i < 24; i++) map[names[i]] = (i * 15 + 345) % 360;
  return map;
})();

/** 角度差（0-180） */
function angDiffDeg(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

/**
 * B3104：五大水局机判（《人子须知》水法·五大水局，语料 FSLX_053：
 * 「朝水局逆水朝堂发福最速，顺水局须下关有力方免退败，横水局水横过穴前贵在环抱，
 *  聚水局诸水融聚天心最为上格，旱龙局无真水则以低田掌心窝为水论。」）
 *
 * 判据（几何/数据源可辩护，优先级：聚水 > 朝水 > 横水 > 顺水 > 旱龙）：
 * - 聚水局：穴前 1500m 内有面状水体（OSM lake/reservoir，kind 透传）；
 * - 朝水局：来水方位与朝向夹角 ≤45°（当面逆水朝堂）；
 * - 横水局：来去水均存、二者分居穴两侧（夹差 ≥90°）且均不在穴前 45° 扇区（水横过穴前）；
 * - 顺水局：去水方位与朝向夹角 ≤45°（水从穴前顺去）；
 * - 旱龙局：无任何水系（entry/exit 均无）→ 以低田掌心窝为水论。
 */
export function detectWaterJu(
  facingDegree: number,
  waterEntry: WaterFeature | null,
  waterExit: WaterFeature | null,
  allWaters: WaterFeature[],
): WaterJuResult | null {
  const degOf = (w: WaterFeature): number => MOUNTAIN_CENTER_DEG[w.direction] ?? -1;

  // 聚水局：面状水体（湖/库）近穴
  // B3208 精判：天心严格义=水体在朝向 ±45° 前扇区（明堂正中）；宽松机判仍推水局条（B3104），仅豁免语义收紧
  const pool = (allWaters ?? []).find(
    w => (w.kind === 'lake' || w.kind === 'reservoir') && w.distance <= 1500,
  );
  if (pool) {
    const poolDeg = degOf(pool);
    const tianxin = poolDeg >= 0 && angDiffDeg(poolDeg, facingDegree) <= 45;
    return {
      ju: '聚水局', tone: 'auspicious',
      verdict: '诸水融聚天心，最为上格，主财禄丰盈绵远',
      evidence: `穴前${pool.distance}m 有面状水体（${pool.kind === 'lake' ? '湖泊' : '水库'}，${pool.direction}方，与朝向夹角 ${Math.round(angDiffDeg(poolDeg, facingDegree))}°${tianxin ? '≤45°=天心正中' : '>45°=非朝向扇区（天心严格义不成立）'}`,
      confidence: 0.8,
      tianxin,
    };
  }

  // 朝水局：来水当面朝堂
  if (waterEntry) {
    const entryDeg = degOf(waterEntry);
    if (entryDeg >= 0 && angDiffDeg(entryDeg, facingDegree) <= 45) {
      return {
        ju: '朝水局', tone: 'auspicious',
        verdict: '逆水朝堂发福最速，主速发富贵（须对朝有情，急湍直射则与冲心同断）',
        evidence: `来水${waterEntry.direction}方距穴${waterEntry.distance}m，与朝向夹角 ${Math.round(angDiffDeg(entryDeg, facingDegree))}°≤45°`,
        confidence: 0.75,
      };
    }
  }

  // 横水局：来去分居两侧、均不在穴前（水横过穴前）
  if (waterEntry && waterExit) {
    const entryDeg = degOf(waterEntry);
    const exitDeg = degOf(waterExit);
    const sep = angDiffDeg(entryDeg, exitDeg);
    if (entryDeg >= 0 && exitDeg >= 0 && sep >= 90
        && angDiffDeg(entryDeg, facingDegree) > 45 && angDiffDeg(exitDeg, facingDegree) > 45) {
      return {
        ju: '横水局', tone: 'neutral',
        verdict: '水横过穴前，贵在环抱；弯环如带则吉，直硬反弓则减',
        evidence: `来水${waterEntry.direction}方/去水${waterExit.direction}方分居两侧（夹差${Math.round(sep)}°），均不在穴前 45° 扇区`,
        confidence: 0.7,
      };
    }
  }

  // 顺水局：去水在穴前顺去（须下关有力）
  if (waterExit) {
    const exitDeg = degOf(waterExit);
    if (exitDeg >= 0 && angDiffDeg(exitDeg, facingDegree) <= 45) {
      return {
        ju: '顺水局', tone: 'warning',
        verdict: '顺水局须下关有力方免退败（龙虎关拦紧密则可取）',
        evidence: `去水${waterExit.direction}方距穴${waterExit.distance}m，与朝向夹角 ${Math.round(angDiffDeg(exitDeg, facingDegree))}°≤45°`,
        confidence: 0.7,
      };
    }
  }

  // 旱龙局：无真水
  if (!(allWaters ?? []).length && !waterEntry && !waterExit) {
    return {
      ju: '旱龙局', tone: 'neutral',
      verdict: '无真水，以低田掌心窝为水论（干流水会聚处亦有生气）',
      evidence: '水系提取为空且无来去水主干',
      confidence: 0.6,
    };
  }

  // 有水但不落任何扇区判据（如来去均在侧后方）→ 不强判，诚实返回 null
  return null;
}

/**
 * 水法细分识别总入口
 *
 * @param dem          DEM 网格
 * @param xuePoint     穴位 [lat, lng]
 * @param facingDegree 朝向方位角
 * @param waterEntry   来水（determineWaterEntry 产出）
 * @param waterExit    去水（determineWaterExit 产出）
 * @param allWaters    全部水系（extractWaterSystem 产出）
 */
export function analyzeWaterExtended(
  dem: DEMGrid,
  xuePoint: [number, number],
  facingDegree: number,
  waterEntry: WaterFeature | null,
  waterExit: WaterFeature | null,
  allWaters: WaterFeature[],
): WaterExtendedResult {
  const annotations: MapAnnotation[] = [];
  const features: string[] = [];

  // 1. 五形水城（对有路径的各水系分类，最多取3条最近的）
  const cityForms: { water: WaterFeature; result: WaterCityResult }[] = [];
  const sorted = allWaters.filter(w => w.path && w.path.length >= 5)
    .sort((a, b) => a.distance - b.distance).slice(0, 3);
  for (const w of sorted) {
    const result = classifyWaterCity(w.path!, xuePoint);
    cityForms.push({ water: w, result });
    const midIdx = Math.floor(w.path!.length / 2);
    annotations.push({
      id: nextAnnotationId('watercity'),
      category: 'water-form',
      tone: result.tone,
      geometry: { kind: 'label', position: w.path![midIdx] },
      label: `${result.form}水`,
      detail: result.description,
      priority: result.tone === 'inauspicious' ? 7 : 6,
      minZoom: 13,
      termId: `water_${result.form === '金城' ? 'jincheng' : result.form === '木城' ? 'mucheng' : result.form === '水城' ? 'shuicheng' : result.form === '火城' ? 'huocheng' : 'tucheng'}`,
      linkId: `water-city-${cityForms.length}`,
    });
    if (result.form === '金城') features.push('water_curved_incoming');
    if (result.form === '火城' || (result.form === '木城' && result.tone === 'inauspicious')) {
      features.push('water_straight_incoming');
    }
    // W7 术语落地：反弓水单独产出标注（弓背向穴即挂 water_fangong，不限火城分支）
    const arcShape = detectArcShape(w.path!, xuePoint);
    if (arcShape.arc === 'reverse') {
      annotations.push({
        id: nextAnnotationId('fangong'),
        category: 'water-form',
        tone: 'inauspicious',
        geometry: { kind: 'polyline', path: w.path! },
        label: '反弓水',
        detail: `水流弓背向穴（曲率${arcShape.curvature.toFixed(1)}），反弓无情主退财离乡`,
        priority: 8, minZoom: 13,
        termId: 'water_fangong',
        linkId: `water-fangong-${cityForms.length}`,
        style: { dashArray: '6,4', weight: 2.5 },
      });
    }
  }

  // 2. 九曲水
  let jiuqu: JiuquResult | null = null;
  if (waterEntry && waterEntry.path && waterEntry.path.length >= 7) {
    jiuqu = detectJiuquWater(waterEntry);
    if (jiuqu.isJiuqu) {
      features.push('water_curved_incoming');
      annotations.push({
        id: nextAnnotationId('jiuqu'),
        category: 'water-form',
        tone: 'auspicious',
        geometry: { kind: 'polyline', path: waterEntry.path },
        label: `九曲水（${jiuqu.bendCount}折）`,
        detail: jiuqu.description,
        priority: 8,
        termId: 'water_jiuqu',
        linkId: 'water-jiuqu',
        value: jiuqu.bendCount,
        style: { weight: 3 },
      });
    }
  }

  // 3. 虾须合襟
  const xiaxuHejin = detectXiaxuHejin(dem, xuePoint, facingDegree);
  if (xiaxuHejin.xiaxu) {
    features.push('mingtang_present');
    if (xiaxuHejin.leftPath) {
      annotations.push({
        id: nextAnnotationId('xiaxu'),
        category: 'water-form',
        tone: 'auspicious',
        geometry: { kind: 'polyline', path: xiaxuHejin.leftPath },
        label: '虾须水（左）',
        detail: xiaxuHejin.description,
        priority: 5, minZoom: 15,
        termId: 'water_xiaxu', linkId: 'water-xiaxu',
        style: { dashArray: '3,3', weight: 1.5 },
      });
    }
    if (xiaxuHejin.rightPath) {
      annotations.push({
        id: nextAnnotationId('xiaxu'),
        category: 'water-form',
        tone: 'auspicious',
        geometry: { kind: 'polyline', path: xiaxuHejin.rightPath },
        label: '虾须水（右）',
        detail: xiaxuHejin.description,
        priority: 5, minZoom: 15,
        termId: 'water_xiaxu', linkId: 'water-xiaxu',
        style: { dashArray: '3,3', weight: 1.5 },
      });
    }
    if (xiaxuHejin.hejin && xiaxuHejin.mergePoint) {
      features.push('water_gathering');
      annotations.push({
        id: nextAnnotationId('hejin'),
        category: 'water-form',
        tone: 'auspicious',
        geometry: { kind: 'point', position: xiaxuHejin.mergePoint },
        label: '合襟',
        detail: xiaxuHejin.description,
        priority: 6, minZoom: 14,
        termId: 'water_hejin', linkId: 'water-hejin',
      });
    }
  }

  // 4. 天门地户
  let tianmenDihu: TianmenDihuResult | null = null;
  if (waterEntry && waterExit) {
    /**
     * B3881：**来/去水方向不认识时不许按"正北进、正南出"算天门地户**（B3863–B3880 同类）。
     * 原来 `MOUNTAIN_CENTER_DEG[dir] ?? 0 / ?? 180`：方向缺表 ⇒ 得到 0°/180° ——
     * 这是一对**具体方位**（正北来水、正南去水），会顺着算出一整套"天门开/地户闭"的吉凶与扇形标注。
     * 现在：任一方向缺表 ⇒ 不做天门地户判定（`tianmenDihu = null`），也不画扇形。
     */
    const entryDeg = MOUNTAIN_CENTER_DEG[waterEntry.direction];
    const exitDeg = MOUNTAIN_CENTER_DEG[waterExit.direction];
    if (typeof entryDeg !== 'number' || typeof exitDeg !== 'number') {
      // 与既有 features 标记同口径：让未判定在输出里可见（而不是变成一对默认方位）
      features.push('water_gate_unresolved');
    } else {
    tianmenDihu = evaluateTianmenDihu(dem, xuePoint, entryDeg, exitDeg);
    if (tianmenDihu.dihuClosed) {
      features.push('water_gate_locked');
    } else {
      features.push('wide_water_gate');
    }
    // 天门/地户扇形标注
    annotations.push({
      id: nextAnnotationId('tianmen'),
      category: 'water-form',
      tone: tianmenDihu.tianmenOpen ? 'auspicious' : 'warning',
      geometry: { kind: 'sector', center: xuePoint, radiusMeters: 500, startAngle: (entryDeg - 30 + 360) % 360, endAngle: (entryDeg + 30) % 360 },
      label: `天门${tianmenDihu.tianmenOpen ? '开' : '塞'}`,
      detail: tianmenDihu.description,
      priority: 5, minZoom: 13,
      termId: 'water_tianmen_dihu', linkId: 'water-tianmen',
      value: tianmenDihu.tianmenOpenness,
    });
    annotations.push({
      id: nextAnnotationId('dihu'),
      category: 'water-form',
      tone: tianmenDihu.dihuClosed ? 'auspicious' : 'inauspicious',
      geometry: { kind: 'sector', center: xuePoint, radiusMeters: 500, startAngle: (exitDeg - 30 + 360) % 360, endAngle: (exitDeg + 30) % 360 },
      label: `地户${tianmenDihu.dihuClosed ? '闭' : '开'}`,
      detail: tianmenDihu.description,
      priority: 5, minZoom: 13,
      termId: 'water_tianmen_dihu', linkId: 'water-dihu',
      value: tianmenDihu.dihuClosure,
    });
    } // B3881：方向未识别分支的闭合
  }

  // 5. 五大水局（B3104：朝水/顺水/横水/聚水/旱龙——FSLX_053 水法·五大水局机判）
  let waterJu: WaterJuResult | null = null;
  let waterJuNote: string | null = null;
  try {
    waterJu = detectWaterJu(facingDegree, waterEntry, waterExit, allWaters);
  } catch (e) {
    // B5648：兜底 + 原因（审计 B4091：catch 只 warn ⇒ 输出字段静默消失；这里给 waterJu 赋值并留原因）
    waterJu = null;
    waterJuNote = '水局判定失败：' + String((e as Error)?.message ?? e).slice(0, 80) + '（其余水形保持）';
  }
  if (waterJu) {
    annotations.push({
      id: nextAnnotationId('waterju'),
      category: 'water-form',
      tone: waterJu.tone === 'auspicious' ? 'auspicious' : waterJu.tone === 'inauspicious' ? 'inauspicious' : 'warning',
      geometry: { kind: 'label', position: xuePoint },
      label: `水局·${waterJu.ju}`,
      detail: `${waterJu.verdict}｜依据：${waterJu.evidence}`,
      priority: waterJu.tone === 'inauspicious' ? 8 : 6,
      minZoom: 13,
      termId: waterJu.ju === '聚水局' ? 'water_jujie' : waterJu.ju === '朝水局' ? 'water_zhengchao' : undefined,
      linkId: 'water-ju',
    });
    if (waterJu.ju === '聚水局') features.push('water_gathering');
    if (waterJu.ju === '朝水局') features.push('mingtang_water');
  }

  return { cityForms, jiuqu, xiaxuHejin: xiaxuHejin.xiaxu ? xiaxuHejin : null, tianmenDihu, waterJu, waterJuNote, annotations, features };
}
