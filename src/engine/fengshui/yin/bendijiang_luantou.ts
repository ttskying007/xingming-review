/**
 * 本地姜地理峦头诀三法实装（B156，2026-09-03）
 *
 * 语料来源：docs/gj/txt/bendijiang_luantou.txt（B155a 采集，清·梁凿贵手抄本，
 * daizhige 易藏/术数；挖掘裁定见 docs/古籍挖掘报告_B155b_20260903.md）。
 *
 * 实装三条（原文明确定义、可 DEM 参数化）：
 * 1. 地理三畏忌（到头硬直 / 穴前倾泻 / 顺砂过堂）——穴场扣分警示；
 * 2. 过峡迎送结穴预测（"送少迎多行必远，来高去小结穴近前"）——峡后结穴远近推判；
 * 3. 下砂进神旁证（"天门欲其开，地门欲其闭"、"剪进神莫剪退神"）——吉证标注。
 *
 * 诚实化声明：
 * - 原文全部为定性描述，本模块全部量化阈值（米/米落差/砂峰高差比）为工程实现约定，
 *   逐条在代码注释登记"实现约定"字样，非古籍数值；
 * - 不做权重评分输出（扣分权重待 case 库校验后再评估，同 B154 断语模块口径）；
 * - 原文行号可回溯（bendijiang_luantou.txt）。
 */
import type { DEMGrid } from './terrain.ts';
import { getElevation, coordToGridUnclamped } from './terrain.ts';
import type { MapAnnotation } from '../annotation_schema.ts';
import type { WaterFeature } from '../types.ts';

// ═══════════════════════════════════════════
// 通用工具
// ═══════════════════════════════════════════

/** 从原点沿方位角偏移 distM 米（经纬度近似；bearing 0=北顺时针） */
function offsetBearing(origin: [number, number], bearingDeg: number, distM: number): [number, number] {
  const rad = (bearingDeg * Math.PI) / 180;
  return [
    origin[0] + (Math.cos(rad) * distM) / 110540,
    origin[1] + (Math.sin(rad) * distM) / (111320 * Math.cos((origin[0] * Math.PI) / 180)),
  ];
}

/** 探测点高程（越界返回 NaN；用 Unclamped 取真实索引避免边缘假值） */
function probeElev(dem: DEMGrid, origin: [number, number], bearingDeg: number, distM: number): number {
  const [lat, lng] = offsetBearing(origin, bearingDeg, distM);
  const [c, r] = coordToGridUnclamped(dem, lat, lng);
  if (c < 0 || r < 0 || c >= dem.width || r >= dem.height) return NaN;
  return getElevation(dem, c, r);
}

/** 去水方位角（度）：优先去水路径末段航向，回退二十四山方位 */
function waterExitBearingDeg(waterExit: WaterFeature | undefined): number | null {
  if (waterExit?.path && waterExit.path.length >= 2) {
    const a = waterExit.path[waterExit.path.length - 2];
    const b = waterExit.path[waterExit.path.length - 1];
    const rad = Math.atan2(b[1] - a[1], b[0] - a[0]);
    return ((rad * 180) / Math.PI + 360) % 360;
  }
  if (waterExit?.direction) {
    const names = ['壬', '子', '癸', '丑', '艮', '寅', '甲', '卯', '乙', '辰', '巽', '巳', '丙', '午', '丁', '未', '坤', '申', '庚', '酉', '辛', '戌', '乾', '亥'];
    const i = names.indexOf(waterExit.direction);
    if (i >= 0) return i * 15;
  }
  return null;
}

/** 剖面高程序列（逐点探测，跳过越界点） */
function profile(dem: DEMGrid, origin: [number, number], bearingDeg: number, dists: number[]): number[] {
  return dists.map((d) => probeElev(dem, origin, bearingDeg, d)).filter((e) => !isNaN(e));
}

/** 线性拟合 R²（最小二乘） */
function linearR2(ys: number[]): number {
  const n = ys.length;
  if (n < 3) return 0;
  const xs = ys.map((_, i) => i);
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (xs[i] - mx) * (ys[i] - my);
    sxx += (xs[i] - mx) ** 2;
    syy += (ys[i] - my) ** 2;
  }
  if (sxx === 0 || syy === 0) return 0;
  return (sxy * sxy) / (sxx * syy);
}

// ═══════════════════════════════════════════
// 一、地理三畏忌
// ═══════════════════════════════════════════

export interface SanweiCheck {
  /** 畏忌项：到头硬直 / 穴前倾泻 / 顺砂过堂 */
  item: 'daotou_yingzhi' | 'xueqian_qingxie' | 'shunsha_guotang';
  name: string;
  violated: boolean;
  evidence: string;
  passage: { book: string; text: string };
}

export interface SanweiResult {
  checks: SanweiCheck[];
  violatedCount: number;
  /** 下砂进神吉证（非畏忌，旁证输出） */
  jinshen: { detected: boolean; evidence: string };
}

/**
 * 三畏之一：到头硬直。
 * 原文："凡作穴之处，务要平正……枪头莫下，鼠尾莫扦。劝君莫下枪头穴，葬下人丁绝。"
 * 实现约定：沿坐向（来龙方向）自穴点向后 30-150m 取 5 点剖面（30m 步长，
 * 避免采样点落入同一 DEM 格），
 * 若高程线性拟合 R²>0.97（笔直如臂）且无内部起伏极值且总落差≥15m（确为斜坡非平地）→ 犯。
 */
function checkDaotouYingzhi(dem: DEMGrid, xuePoint: [number, number], facingDegree: number): SanweiCheck {
  const sitting = (facingDegree + 180) % 360;
  const dists = [30, 60, 90, 120, 150];
  const ys = profile(dem, xuePoint, sitting, dists);
  let violated = false;
  let detail = '剖面数据不足，未判';
  if (ys.length >= 5) {
    const range = Math.max(...ys) - Math.min(...ys);
    let interiorExtremum = false;
    for (let i = 1; i < ys.length - 1; i++) {
      if ((ys[i] > ys[i - 1] && ys[i] > ys[i + 1]) || (ys[i] < ys[i - 1] && ys[i] < ys[i + 1])) {
        interiorExtremum = true;
        break;
      }
    }
    const r2 = linearR2(ys);
    violated = r2 > 0.97 && !interiorExtremum && range >= 15;
    detail = `坐向剖面 R²=${r2.toFixed(2)}，起伏 ${Math.round(range)}m，${interiorExtremum ? '有' : '无'}中间起伏`;
  }
  return {
    item: 'daotou_yingzhi',
    name: '到头硬直',
    violated,
    evidence: violated ? `来脉笔直无束气起伏（${detail}），畏忌：到头硬直如枪` : `到头未见硬直（${detail}）`,
    passage: { book: '本地姜地理峦头诀·三畏忌', text: '枪头莫下，鼠尾莫扦。劝君莫下枪头穴，葬下人丁绝。' },
  };
}

/**
 * 三畏之二：穴前倾泻。
 * 原文："砂主人丁水主财。水聚财聚，水散财则散……明堂如播米，子孙穷到底。龙虎似推车，田地不留些。"
 * 实现约定：沿向首前方 100-500m 取 6 点剖面，若整体单调下降（下降步≥80%）
 * 且总落差≥25m，且穴前两侧 150m/250m 处无高于穴场 10m 的拦砂 → 犯。
 */
function checkXueqianQingxie(dem: DEMGrid, xuePoint: [number, number], facingDegree: number): SanweiCheck {
  const dists = [100, 175, 250, 325, 400, 500];
  const ys = profile(dem, xuePoint, facingDegree, dists);
  let violated = false;
  let detail = '剖面数据不足，未判';
  if (ys.length >= 5) {
    const drops = ys.slice(1).filter((e, i) => e < ys[i]).length;
    const totalDrop = ys[0] - ys[ys.length - 1];
    // 拦砂检测：穴前两侧（垂直于向首 ±90°）150m/250m 处探峰
    const perpL = (facingDegree + 90) % 360;
    const perpR = (facingDegree + 270) % 360;
    let hasInterceptor = false;
    for (const perp of [perpL, perpR]) {
      for (const d of [150, 250]) {
        const e = probeElev(dem, offsetBearing(xuePoint, facingDegree, d), perp, 150);
        const xe = probeElev(dem, xuePoint, facingDegree, 0);
        if (!isNaN(e) && !isNaN(xe) && e > xe + 10) {
          hasInterceptor = true;
          break;
        }
      }
      if (hasInterceptor) break;
    }
    violated = drops / (ys.length - 1) >= 0.8 && totalDrop >= 25 && !hasInterceptor;
    detail = `前方落差 ${Math.round(totalDrop)}m（下降步 ${drops}/${ys.length - 1}），${hasInterceptor ? '有' : '无'}拦砂`;
  }
  return {
    item: 'xueqian_qingxie',
    name: '穴前倾泻',
    violated,
    evidence: violated ? `穴前明堂直流倾泻无拦（${detail}）` : `穴前未见倾泻（${detail}）`,
    passage: { book: '本地姜地理峦头诀·三畏忌', text: '明堂如播米，子孙穷到底。龙虎似推车，田地不留些。' },
  };
}

/**
 * 三畏之三：顺砂过堂。
 * 原文："如右水倒左，凡在左边有高山……凡一级高一级，皆谓之下砂，谓之进神……
 * 若上有此砂，不论长短，谓之顺砂，谓之退神。躥而过者，尤至毒害，万顷田庄，无不立尽。"
 * 实现约定：以去水方位为基准，来水侧（去水反向）200-1000m 剖面呈逐级抬升
 * （末端高于始端 15m 且上升步占比≥60%）→ 顺砂过堂犯；去水侧同判抬升 → 下砂进神吉证。
 */
function checkShunshaGuotang(
  dem: DEMGrid,
  xuePoint: [number, number],
  waterExit: WaterFeature | undefined,
): { check: SanweiCheck; jinshen: SanweiResult['jinshen'] } {
  const dists = [200, 400, 600, 800, 1000];
  const exitBearing = waterExitBearingDeg(waterExit);
  const emptyCheck: SanweiCheck = {
    item: 'shunsha_guotang',
    name: '顺砂过堂',
    violated: false,
    evidence: '无去水数据，未判',
    passage: { book: '本地姜地理峦头诀·三畏忌', text: '剪下砂莫剪上砂，剪进神莫剪退神。天门欲其开，地门欲其闭。' },
  };
  const noJin: SanweiResult['jinshen'] = { detected: false, evidence: '无去水数据，未判' };
  if (exitBearing == null) return { check: emptyCheck, jinshen: noJin };

  const tierRise = (bearing: number): { rise: boolean; ratio: number; drop: number } | null => {
    const ys = profile(dem, xuePoint, bearing, dists);
    if (ys.length < 4) return null;
    const rises = ys.slice(1).filter((e, i) => e > ys[i]).length;
    return {
      rise: ys[ys.length - 1] > ys[0] + 15 && rises / (ys.length - 1) >= 0.6,
      ratio: rises / (ys.length - 1),
      drop: ys[ys.length - 1] - ys[0],
    };
  };

  // 来水侧逐级抬升 → 顺砂（退神）过堂
  const inSide = tierRise((exitBearing + 180) % 360);
  const check: SanweiCheck = {
    ...emptyCheck,
    violated: inSide?.rise ?? false,
    evidence: inSide
      ? inSide.rise
        ? `来水侧砂体逐级抬升过堂（落差 ${Math.round(inSide.drop)}m），顺砂退神畏忌`
        : `来水侧未见顺砂过堂（落差 ${Math.round(inSide.drop)}m，抬升步 ${Math.round(inSide.ratio * 100)}%）`
      : '来水侧剖面数据不足，未判',
  };
  // 去水侧逐级抬升 → 下砂进神（吉证）
  const outSide = tierRise(exitBearing);
  const jinshen: SanweiResult['jinshen'] = {
    detected: outSide?.rise ?? false,
    evidence: outSide
      ? outSide.rise
        ? `去水侧下砂逐级抬升（落差 ${Math.round(outSide.drop)}m），进神愈出愈长而福愈盛`
        : `去水侧无进神砂（落差 ${Math.round(outSide.drop)}m）`
      : '去水侧剖面数据不足，未判',
  };
  return { check, jinshen };
}

/** 三畏忌总检（B156） */
export function detectSanwei(
  dem: DEMGrid,
  xuePoint: [number, number],
  facingDegree: number,
  waterExit?: WaterFeature,
): SanweiResult {
  const checks: SanweiCheck[] = [];
  checks.push(checkDaotouYingzhi(dem, xuePoint, facingDegree));
  checks.push(checkXueqianQingxie(dem, xuePoint, facingDegree));
  const { check, jinshen } = checkShunshaGuotang(dem, xuePoint, waterExit);
  checks.push(check);
  return {
    checks,
    violatedCount: checks.filter((c) => c.violated).length,
    jinshen,
  };
}

// ═══════════════════════════════════════════
// 二、过峡迎送结穴预测
// ═══════════════════════════════════════════

export interface GorgeXuePrediction {
  /** 过峡点 [lat, lng] */
  position: [number, number];
  /** '近前'（来高去小）| '远'（送少迎多）| '中'（证据不足） */
  prediction: '近前' | '远' | '中';
  evidence: string;
  passage: { book: string; text: string };
}

/**
 * 过峡后结穴远近预测。
 * 原文："此乃真龙须当寻，过峡跌断必可追。送少迎多行必远，来高去小结穴近前。"
 *
 * 实现约定（原文定性→工程量化）：
 * - 来高去小：峡点前 3 点与后 3 点高程差（沿脉路径）≥15m → 结穴近前（峡后龙气即尽，穴在近前）；
 * - 送少迎多：峡后 500m 内逐站（5 站）探两侧 ±150m 有无高于中轴 10m 的伴护峰，
 *   ≥3 站有护 → 行必远（迎送砂多护送有力，龙尚远行）；
 * - 两判据皆不成立 → '中'（诚实登记证据不足，不定判）。
 */
export function predictXueDistanceAfterGorge(
  dem: DEMGrid,
  path: [number, number][],
  gorgePos: [number, number],
): GorgeXuePrediction | null {
  if (path.length < 10) return null;
  // 找峡点最近路径索引
  let bestIdx = -1;
  let bestDist = Infinity;
  for (let i = 3; i < path.length - 4; i++) {
    const dLat = path[i][0] - gorgePos[0];
    const dLng = path[i][1] - gorgePos[1];
    const d = dLat * dLat + dLng * dLng;
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  if (bestIdx < 3 || bestIdx > path.length - 5) return null;
  const elevAt = (i: number): number => {
    const [c, r] = coordToGridUnclamped(dem, path[i][0], path[i][1]);
    if (c < 0 || r < 0 || c >= dem.width || r >= dem.height) return NaN;
    return getElevation(dem, c, r);
  };
  const laiElev = elevAt(bestIdx - 3);
  const quElev = elevAt(bestIdx + 3);
  const drop = !isNaN(laiElev) && !isNaN(quElev) ? laiElev - quElev : NaN;

  // 峡后 500m 伴护峰计数（5 站，每站两侧 ±150m）
  let guardStations = 0;
  let stations = 0;
  for (let s = 2; s <= 10; s += 2) {
    const i = bestIdx + s;
    if (i >= path.length - 1) break;
    const bearing =
      (Math.atan2(path[i][1] - path[i - 1][1], path[i][0] - path[i - 1][0]) * 180) / Math.PI;
    const center = elevAt(i);
    if (isNaN(center)) continue;
    stations++;
    const perpL = (bearing + 90 + 360) % 360;
    const perpR = (bearing + 270 + 360) % 360;
    const eL = probeElev(dem, path[i], perpL, 150);
    const eR = probeElev(dem, path[i], perpR, 150);
    if ((!isNaN(eL) && eL > center + 10) || (!isNaN(eR) && eR > center + 10)) guardStations++;
  }

  const passage = { book: '本地姜地理峦头诀', text: '送少迎多行必远，来高去小结穴近前。' };
  if (!isNaN(drop) && drop >= 15) {
    return {
      position: gorgePos,
      prediction: '近前',
      evidence: `峡前 ${Math.round(laiElev)}m → 峡后 ${Math.round(quElev)}m（落差 ${Math.round(drop)}m），来高去小，结穴近前（峡后 ${Math.round(guardStations)}/${stations} 站有护）`,
      passage,
    };
  }
  if (stations >= 4 && guardStations >= 3) {
    return {
      position: gorgePos,
      prediction: '远',
      evidence: `峡后 ${guardStations}/${stations} 站有伴护砂，送少迎多，行必远（峡前后落差 ${isNaN(drop) ? '未知' : Math.round(drop) + 'm'}）`,
      passage,
    };
  }
  return {
    position: gorgePos,
    prediction: '中',
    evidence: `峡前后落差 ${isNaN(drop) ? '未知' : Math.round(drop) + 'm'}，护砂 ${guardStations}/${stations} 站——两判据均不成立，证据不足不定判`,
    passage,
  };
}

// ═══════════════════════════════════════════
// 三、聚合入口
// ═══════════════════════════════════════════

export interface BendijiangResult {
  /** 地理三畏忌 */
  sanwei: SanweiResult;
  /** 过峡迎送结穴预测（无峡数据时空数组） */
  gorgePredictions: GorgeXuePrediction[];
  annotations: MapAnnotation[];
  /** 条文规则特征标记（注入 PassageRuleContext.terrainFeatures） */
  features: string[];
}

/**
 * 本地姜峦头诀分析聚合（供 runYinExtendedAnalysis E1.6 段挂载）。
 * @param gorgePositions 过峡/剥换点集（调用方由 vein.gorges 或 detectBohuan 产出；可为空）
 */
export function analyzeBendijiang(
  dem: DEMGrid,
  veinPath: [number, number][],
  xuePoint: [number, number],
  facingDegree: number,
  waterExit: WaterFeature | undefined,
  gorgePositions: [number, number][],
): BendijiangResult {
  const annotations: MapAnnotation[] = [];
  const features: string[] = [];

  const sanwei = detectSanwei(dem, xuePoint, facingDegree, waterExit);
  for (const c of sanwei.checks) {
    if (c.violated) {
      features.push(`三畏·${c.name}`);
      annotations.push({
        id: `bendijiang-sanwei-${c.item}`,
        category: 'luantou',
        tone: 'inauspicious',
        geometry: { kind: 'point', position: xuePoint },
        label: `三畏·${c.name}`,
        detail: `${c.evidence}｜原文：${c.passage.text}（本地姜地理峦头诀）`,
        priority: 6,
      });
    }
  }
  if (sanwei.jinshen.detected) {
    features.push('下砂进神');
    annotations.push({
      id: 'bendijiang-jinshen',
      category: 'luantou',
      tone: 'auspicious',
      geometry: { kind: 'point', position: xuePoint },
      label: '下砂进神',
      detail: `${sanwei.jinshen.evidence}｜原文：天门欲其开，地门欲其闭（本地姜地理峦头诀）`,
      priority: 5,
    });
  }

  const gorgePredictions: GorgeXuePrediction[] = [];
  for (const gp of gorgePositions.slice(0, 4)) {
    const pred = predictXueDistanceAfterGorge(dem, veinPath, gp);
    if (pred && pred.prediction !== '中') {
      gorgePredictions.push(pred);
      features.push(pred.prediction === '近前' ? '过峡结穴近前' : '过峡行必远');
      annotations.push({
        id: `bendijiang-gorge-${gp[0].toFixed(5)}-${gp[1].toFixed(5)}`,
        category: 'dragon',
        tone: 'info',
        geometry: { kind: 'point', position: gp },
        label: `过峡结穴${pred.prediction}`,
        detail: `${pred.evidence}｜原文：${pred.passage.text}（本地姜地理峦头诀）`,
        priority: 4,
      });
    }
  }

  return { sanwei, gorgePredictions, annotations, features };
}
