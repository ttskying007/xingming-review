/**
 * 龙水交会联合判读（B1034）
 *
 * 形法依据：《葬经》「**气乘风则散，界水则止**」——《雪心赋》《葬经翼》皆以「龙水交会」为结穴之要：
 *   · 龙（山脊线）与**随龙水/界水**交会处，是「**界水而止**」的止气之所，宜为穴场所在或近旁；
 *   · 水**横过**龙（近乎垂直）为「界水」「割脚」之别，须看**水与穴的远近、来去向**；
 *   · 水**顺龙直冲**（近乎平行且贴龙）为「**水直冲龙**」之忌，主人财不聚。
 *
 * ⚠️ 诚实标注（红线 4/5）：本模块只做**几何关系量化与提示**，
 *   不判定「必发/必败」，也不修改任何既有评分；「交会角」的吉凶仍需**形法眼力与实地踏勘**。
 */

export interface DragonWaterInput {
  /** 龙脉路径（[lat, lng][]） */
  veinPath: Array<[number, number]>;
  /** 水系路径（随龙水/界水，[lat, lng][]） */
  waterPath: Array<[number, number]>;
  /** 穴场位置（可选，用于计算交会点与穴的关系） */
  xuePos?: [number, number] | null;
  /** 视为「交会」的最大间距（米），默认 120m（内河山地区域的工程取值） */
  meetDistanceM?: number;
}

export interface DragonWaterMeeting {
  /** 龙、水最近点对 */
  veinPoint: [number, number];
  waterPoint: [number, number];
  /** 最近距离（米，等距圆柱近似） */
  gapM: number;
  /** 是否构成「交会」（gap ≤ meetDistanceM） */
  meets: boolean;
  /** 交会处（中点） */
  at: [number, number];
  /** 交会处距穴（米；无穴场时为 null） */
  distanceToXueM: number | null;
  /** 龙脉局部走向（度，0=北） */
  veinBearingDeg: number;
  /** 水路局部走向（度） */
  waterBearingDeg: number;
  /** 交会角（0–90°：0 ≈ 平行「顺龙」；90 ≈ 垂直「横过」） */
  crossingAngleDeg: number;
  /** 关系类型 */
  relation: 'meet' | 'parallel' | 'perpendicular' | 'near' | 'apart';
  /** 提示文案（**advisory-only**） */
  note: string;
}

/** 等距圆柱近似的两点距离（米） */
function distM(a: [number, number], b: [number, number]): number {
  const cosLat = Math.cos((((a[0] + b[0]) / 2) * Math.PI) / 180);
  const dx = (b[1] - a[1]) * 111320 * cosLat;
  const dy = (b[0] - a[0]) * 111320;
  return Math.hypot(dx, dy);
}

/** 由两点求方位（度，0=北，顺时针） */
function bearingDeg(a: [number, number], b: [number, number]): number {
  const cosLat = Math.cos((((a[0] + b[0]) / 2) * Math.PI) / 180);
  const dx = (b[1] - a[1]) * cosLat;
  const dy = b[0] - a[0];
  return ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360;
}

/** 轴向夹角（折叠到 [0, 90]） */
function axialAngle(a: number, b: number): number {
  let d = Math.abs((((a - b) % 360) + 360) % 360);
  if (d > 180) d = 360 - d;
  return d > 90 ? 180 - d : d;
}

/** 在折线上取 idx 附近的局部走向（前后各取 k 点平均，避免单段抖动） */
function localBearing(path: Array<[number, number]>, idx: number, k = 2): number {
  const i0 = Math.max(0, idx - k);
  const i1 = Math.min(path.length - 1, idx + k);
  if (i1 <= i0) return 0;
  return bearingDeg(path[i0], path[i1]);
}

/** 折线最近点对（暴力 O(n·m)，路径已重采样至 ~100m 级，规模可控） */
function closestPair(
  a: Array<[number, number]>,
  b: Array<[number, number]>,
): { ai: number; bi: number; gap: number } | null {
  if (!a.length || !b.length) return null;
  let best: { ai: number; bi: number; gap: number } | null = null;
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < b.length; j++) {
      const gap = distM(a[i], b[j]);
      if (!best || gap < best.gap) best = { ai: i, bi: j, gap };
    }
  }
  return best;
}

/**
 * 龙水交会判读。
 *
 * 关系判定：
 *   · `meet`         —— 龙水距离 ≤ 阈值 **且** 交会角 ≥ 45°（横界，界水而止之正象）；
 *   · `parallel`     —— 距离 ≤ 阈值 但交会角 < 25°（水**顺龙**而行，须察是否贴龙冲刷）；
 *   · `perpendicular`—— 交会角 ≥ 70° 但距离 > 阈值（正交但未交，宜看远近与来去）；
 *   · `near`         —— 距离 ≤ 3×阈值（邻近未交）；
 *   · `apart`        —— 其余（相隔较远）。
 */
export function analyzeDragonWaterMeeting(input: DragonWaterInput): DragonWaterMeeting | null {
  const { veinPath, waterPath } = input;
  if (!veinPath || veinPath.length < 2 || !waterPath || waterPath.length < 2) return null;
  const limit = input.meetDistanceM ?? 120;

  const pair = closestPair(veinPath, waterPath)!;
  const veinPoint = veinPath[pair.ai];
  const waterPoint = waterPath[pair.bi];
  const vb = localBearing(veinPath, pair.ai);
  const wb = localBearing(waterPath, pair.bi);
  const cross = axialAngle(vb, wb);
  const at: [number, number] = [(veinPoint[0] + waterPoint[0]) / 2, (veinPoint[1] + waterPoint[1]) / 2];
  const dXue = input.xuePos ? distM(input.xuePos, at) : null;

  let relation: DragonWaterMeeting['relation'];
  // 判定顺序（距离优先于角度）：先看是否「相交/贴近」，再看「邻近未交」，最后才是「正交但较远」。
  // 说明：水与龙相隔很远时，即便几何上正交，对结穴亦无参考价值 ⇒ 归 apart 更贴近实际判读。
  if (pair.gap <= limit && cross >= 45) relation = 'meet';
  else if (pair.gap <= limit) relation = 'parallel';
  else if (pair.gap <= limit * 3 && cross >= 70) relation = 'perpendicular';
  else if (pair.gap <= limit * 3) relation = 'near';
  else relation = 'apart';

  const gapTxt = `${Math.round(pair.gap)}m`;
  const crossTxt = `${Math.round(cross)}°`;
  const xueTxt = dXue !== null ? `，距穴约 ${Math.round(dXue)}m` : '';

  const notes: Record<DragonWaterMeeting['relation'], string> = {
    meet: `龙水**交会**（最近 ${gapTxt}，交会角 ${crossTxt}${xueTxt}）——「界水而止」之象，宜核该处是否结穴、穴与水之远近是否得当（**提示性**，须实地踏勘）。`,
    parallel: `龙水**顺行（近平行）**（最近 ${gapTxt}，交会角仅 ${crossTxt}${xueTxt}）——须察是否**贴龙冲刷**（割脚之嫌）或水随龙护送至尽结；宜实地看水势缓急与堤岸。`,
    perpendicular: `水路**正交**龙脉但**未交**（最近 ${gapTxt}，交会角 ${crossTxt}${xueTxt}）——宜察水与穴的来去关系与远近，「界水」以近为要。`,
    near: `龙水**邻近未交**（最近 ${gapTxt}，交会角 ${crossTxt}${xueTxt}）——可作随龙水参看，结穴另寻止气之处。`,
    apart: `龙水**相隔较远**（最近 ${gapTxt}）——本段难以「界水而止」，宜扩界查找或另取证佐（须实地核验水势与龙止之处）。`,
  };

  return {
    veinPoint,
    waterPoint,
    gapM: Math.round(pair.gap),
    meets: relation === 'meet',
    at,
    distanceToXueM: dXue !== null ? Math.round(dXue) : null,
    veinBearingDeg: Number(vb.toFixed(1)),
    waterBearingDeg: Number(wb.toFixed(1)),
    crossingAngleDeg: Number(cross.toFixed(1)),
    relation,
    note: notes[relation],
  };
}

// ═══════════════════════════════════════
// 过峡束气 ↔ 水（峡中水法，B1035）
// ═══════════════════════════════════════

export interface GorgeWaterInput {
  /** 过峡点 [lat, lng]（来自 `GorgeMorphInfo.pos`） */
  gorgePos: [number, number];
  /** 过峡附近龙脉走向（度；缺省时按 veinPath 局部估计） */
  veinBearingDeg?: number;
  /** 龙脉路径（用于估计峡处走向，可缺省） */
  veinPath?: Array<[number, number]>;
  /** 水体路径集合（[lat, lng][]） */
  waterPaths: Array<Array<[number, number]>>;
  /** 视为「峡中有水」的最大距离（米），默认 150m */
  nearDistanceM?: number;
}

export interface GorgeWaterRelation {
  /** 最近水体点与距离（米） */
  nearestWater: [number, number] | null;
  waterGapM: number | null;
  /** 峡处龙脉走向 / 最近水体走向 / 交会角（0 平行、90 正交） */
  veinBearingDeg: number;
  waterBearingDeg: number | null;
  crossingAngleDeg: number | null;
  /** 关系类型 */
  relation: 'water-cross' | 'water-along' | 'water-near' | 'dry' | 'unknown';
  /** 提示文案（advisory-only） */
  note: string;
}

/**
 * 过峡束气与水的关系（**峡中水法**）。
 *
 * 形法要点（古籍通说，非本系统独创）：
 *   · 过峡为龙脉**束气**之处，最忌**水劫**（水横冲峡中）与**风吹气散**；
 *   · 峡中有水**护送/界止**（水顺峡而行、或横界而不冲），则气有所聚。
 *
 * ⚠️ 诚实标注：本函数只给**几何关系与提示**，不判定吉凶结果；
 *   水之缓急、堤岸高下、以及是否真「劫」仍须**实地踏勘**。
 */
export function analyzeGorgeWaterRelation(input: GorgeWaterInput): GorgeWaterRelation {
  const nearLimit = input.nearDistanceM ?? 150;
  const vb = input.veinBearingDeg
    ?? (input.veinPath && input.veinPath.length >= 2
      ? localBearing(input.veinPath, nearestIndex(input.veinPath, input.gorgePos))
      : 0);

  let best: { point: [number, number]; gap: number; bearing: number } | null = null;
  for (const path of input.waterPaths ?? []) {
    if (!path || path.length < 2) continue;
    const j = nearestIndex(path, input.gorgePos);
    const gap = distM(input.gorgePos, path[j]);
    if (!best || gap < best.gap) {
      best = { point: path[j], gap, bearing: localBearing(path, j) };
    }
  }

  if (!best) {
    return {
      nearestWater: null,
      waterGapM: null,
      veinBearingDeg: Number(vb.toFixed(1)),
      waterBearingDeg: null,
      crossingAngleDeg: null,
      relation: 'unknown',
      note: '峡中**未取得水系数据**——峡中最忌水劫与风吹，宜实地察看峡中有无水与两侧蔽护。',
    };
  }

  const cross = axialAngle(vb, best.bearing);
  const gap = best.gap;

  if (gap > nearLimit) {
    return {
      nearestWater: best.point,
      waterGapM: Math.round(gap),
      veinBearingDeg: Number(vb.toFixed(1)),
      waterBearingDeg: Number(best.bearing.toFixed(1)),
      crossingAngleDeg: Number(cross.toFixed(1)),
      relation: 'dry',
      note: `峡中**附近无水**（最近 ${Math.round(gap)}m）——过峡束气恐乏水界止，宜察两侧蔽护（忌风吹气散）；须实地踏勘。`,
    };
  }

  if (cross >= 60) {
    return {
      nearestWater: best.point,
      waterGapM: Math.round(gap),
      veinBearingDeg: Number(vb.toFixed(1)),
      waterBearingDeg: Number(best.bearing.toFixed(1)),
      crossingAngleDeg: Number(cross.toFixed(1)),
      relation: 'water-cross',
      note: `水**横交峡中**（最近 ${Math.round(gap)}m，交会角 ${Math.round(cross)}°）——古法忌「水劫」，宜实地看是否冲射峡心、有无砂石关拦。`,
    };
  }

  if (cross <= 25) {
    return {
      nearestWater: best.point,
      waterGapM: Math.round(gap),
      veinBearingDeg: Number(vb.toFixed(1)),
      waterBearingDeg: Number(best.bearing.toFixed(1)),
      crossingAngleDeg: Number(cross.toFixed(1)),
      relation: 'water-along',
      note: `水**顺峡而行**（最近 ${Math.round(gap)}m，交会角 ${Math.round(cross)}°）——水护送龙，气有所聚；仍宜实地看水势缓急与堤岸。`,
    };
  }

  return {
    nearestWater: best.point,
    waterGapM: Math.round(gap),
    veinBearingDeg: Number(vb.toFixed(1)),
    waterBearingDeg: Number(best.bearing.toFixed(1)),
    crossingAngleDeg: Number(cross.toFixed(1)),
    relation: 'water-near',
    note: `峡近水（最近 ${Math.round(gap)}m，交会角 ${Math.round(cross)}°）——水与峡成斜交，宜实地看其对峡心有无冲射。`,
  };
}

/** 折线上距给定点最近的下标 */
function nearestIndex(path: Array<[number, number]>, p: [number, number]): number {
  let bi = 0;
  let bg = Number.POSITIVE_INFINITY;
  for (let i = 0; i < path.length; i++) {
    const g = distM(p, path[i]);
    if (g < bg) { bg = g; bi = i; }
  }
  return bi;
}
