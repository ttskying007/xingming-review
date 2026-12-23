/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 既有穴/坟评估（B3288，用户需求④核心）
 *
 * 用户需求：「**评估模式**：新增对已使用穴位或现有坟墓的评估功能。使用与寻龙点穴**完全相同**的
 *   龙脉计算方法和数据元素。判断该穴位/坟墓是否合理、龙脉是否有力、是否存在冲煞或气场问题，
 *   并给出明确结论与优化建议。」
 *
 * 实现原则（对齐需求）：
 *  - **同一计算链**：直接复用 `evaluateXuePoint`（同一五维评分/四象/外煞/罗盘/穴形判定），
 *    输入同一 DEM / 龙脉 / 水系 / 坡度 / 汇流 / OSM 人工地物 / 卫星上下文——不做第二套算法。
 *  - **同一数据元素**：龙脉（来龙/入首/过峡）、砂（四象）、水（来去水/水口）、周边路桥塔楼铁路、
 *    高低形局（坡度/高差）全部随链路过一遍。
 *  - **明确结论**：合用 / 基本合用 / 欠佳 / 不合用（受硬否决降档影响）+ 五维分值 + 龙脉关系。
 *  - **优化建议**：朝向优选（同一链路上扫描 8 向取最优并报增益）、按煞型给化解/规避方向、
 *    气脉不接时建议就近循脉另择。
 *
 * 诚实化：评估为「同一判据下的相对结论」，非实地勘验替代；被硬否决（四象/罗盘）时明确标注。
 */

import type { DEMGrid } from './terrain.ts';
import type { DragonVein, WaterFeature, XuePoint } from '../types.ts';
import {
  evaluateXuePoint,
  type ShaDetected,
} from './point_selection.ts';

export type ExistingXueLevel = 'good' | 'fair' | 'poor' | 'bad';

export interface ExistingXueIssue {
  kind: 'sha' | 'pitfall';
  name: string;
  severity?: 'high' | 'medium' | 'low';
  distance?: number;
  direction?: number;
  description: string;
}

/**
 * B3309：评估数据质量——粗 DEM 下结论的置信限制。
 *
 * 背景（用户主题「无高精度 DEM/GIS 如何保证准确」B3280/B3281 延续）：
 * 20km 寻龙档 → 40km bbox / 200 网格 → 实际约 200-230m 分辨率；该精度下山脊、
 * 窄谷、小尺度龙脉不可分辨，「距脉 2.4km / 不合用」这类结论可能源于采样不足而非
 * 穴场本身。故粗分辨率（> 60m，即精细档 30m 的 2 倍）时必须显式标注置信限制，
 * 禁止把低精度结论当作单方面否定依据。
 */
export interface ExistingXueDataQuality {
  /** DEM 分辨率（米，缺省按 0 处理） */
  demResolutionM: number;
  /** 是否处于粗分辨率（> 60m） */
  coarse: boolean;
  /** 置信限制说明（仅 coarse 时给出） */
  caveat?: string;
}

export interface ExistingXueEvaluation {
  coord: [number, number];
  facing: number;
  level: ExistingXueLevel;
  levelLabel: string;
  totalScore: number;
  dimensions: { dragon: number; sand: number; water: number; xue: number; facing: number };
  /**
   * B4411 —— **每一维的评分明细**（`factors[]` 带 measurement/ideal/contribution/reasoning）。
   *
   * 现场：评估卡只显示 `水 0`，用户无从知道是"没水"、"水法不合"还是"被外煞扣光"。
   * 候选点（`XuePoint.scoreBreakdowns`）本来就有明细，评估链只是**没把它带出来**。
   */
  breakdowns?: {
    dragon?: { dimension: string; totalScore: number; factors: Array<{ name: string; measurement: string; ideal?: string; contribution: number; reasoning?: string }> };
    sand?: { dimension: string; totalScore: number; factors: Array<{ name: string; measurement: string; ideal?: string; contribution: number; reasoning?: string }> };
    water?: { dimension: string; totalScore: number; factors: Array<{ name: string; measurement: string; ideal?: string; contribution: number; reasoning?: string }> };
    xue?: { dimension: string; totalScore: number; factors: Array<{ name: string; measurement: string; ideal?: string; contribution: number; reasoning?: string }> };
    facing?: { dimension: string; totalScore: number; factors: Array<{ name: string; measurement: string; ideal?: string; contribution: number; reasoning?: string }> };
  };
  /** 龙脉关系（同一龙脉数据） */
  dragonRelation: {
    nearestVeinM: number | null;
    veinLevel: string | null;
    veinStrength: number | null;
    /** 是否贴在脉线上（阈值随 DEM 分辨率自适应） */
    onVein: boolean;
    note: string;
  };
  /** 问题清单：冲煞（结构化）+ 评审判据提示 */
  issues: ExistingXueIssue[];
  /** 优化建议（可行动项） */
  suggestions: string[];
  /** 朝向优选结果（同一链路上扫描得到；无增益时不产出） */
  bestFacing?: { facing: number; score: number; delta: number };
  /** B3308：与来龙入首相合的理想朝向（向不合龙判据的 direction；无该判据时缺省） */
  idealFacingDeg?: number;
  /** B3309：数据质量与结论置信限制（粗 DEM 下不得单方面否定该穴） */
  dataQuality: ExistingXueDataQuality;
  /** 硬否决信息（四象/罗盘不合法时降档原因） */
  veto?: { vetoed: boolean; reasons: string[] };
}

/** 煞型 → 化解/规避方向（形家通行处置，非古籍条文，标注为建议） */
const SHA_ADVICE: Record<string, string> = {
  chuanxin: '穿心煞：以屏风/绿篱遮挡门面正对之径，或调整朝向错开中轴',
  luchong: '路冲：门前设缓冲（矮墙/绿植/停车带），或改门位错开冲射方向',
  tianzhan: '天斩煞：正对窄缝处加设屏障或错开视线，必要时考虑另择门位',
  aofeng: '凹风：于缺风口补植乔木/挡墙，收束来风',
  xiangbuhe: '向不合龙：调整朝向与来龙入首呼应（见朝向建议）',
  fanbo: '反背：审视穴位与龙脉背向关系，可另择脉侧结作',
  gejiao: '割脚（水/路）：留出缓冲距离或抬高穴场，避免紧贴',
  gejiaoshui: '割脚水：避开水缘紧逼处，或筑护坡抬高穴场',
  shuishe: '水射：水直冲穴场，宜以砂/堤导流或另择水抱之处',
  bridgechong: '桥冲：桥梁直冲处宜遮挡或错开',
  bridgegejiao: '桥割脚：桥梁紧贴压迫，宜保持距离',
  bridgepress: '桥逼压：高架/大桥迫近，宜另择开阔处',
  jiansha: '尖射（塔/高楼）：于尖射方向置屏或移门位；必要时另择',
  biya: '逼压（塔/高楼）：背侧受压，宜择后靠舒缓之地',
  dianci: '电磁：远离高压/通信设施至安全距离',
  fengsha: '风煞（风机）：距风机过近，宜移至 <300m 外或背风处',
  railway: '铁路（重罚路）：远离轨道声振区（建议 >300m）',
};

function distM(a: [number, number], b: [number, number]): number {
  const dLat = (a[0] - b[0]) * 110540;
  const dLng = (a[1] - b[1]) * 111320 * Math.cos((a[0] * Math.PI) / 180);
  return Math.hypot(dLat, dLng);
}

/** 点到折线最短距离（米） */
function pointToPathM(pt: [number, number], path: [number, number][]): number {
  let best = Infinity;
  for (let i = 0; i < path.length - 1; i++) {
    const [la1, ln1] = path[i];
    const [la2, ln2] = path[i + 1];
    const x = pt[1], y = pt[0];
    const x1 = ln1, y1 = la1, x2 = ln2, y2 = la2;
    const kLng = 111320 * Math.cos((pt[0] * Math.PI) / 180);
    const px = (x - x1) * kLng, py = (y - y1) * 110540;
    const dx = (x2 - x1) * kLng, dy = (y2 - y1) * 110540;
    const len2 = dx * dx + dy * dy;
    let t = len2 > 0 ? (px * dx + py * dy) / len2 : 0;
    t = Math.max(0, Math.min(1, t));
    const d = Math.hypot(px - t * dx, py - t * dy);
    if (d < best) best = d;
  }
  if (best === Infinity && path.length === 1) best = distM(pt, path[0]);
  return best;
}

export interface ExistingXueArgs {
  dem: DEMGrid;
  coord: [number, number];
  /** 朝向（度，0=北顺时针）；缺省按该点默认朝向求解 */
  facing?: number;
  veins?: DragonVein[];
  waters?: WaterFeature[];
  slope?: Float32Array;
  flowAcc?: Float32Array;
  osm?: Parameters<typeof evaluateXuePoint>[8];
  satCtx?: Parameters<typeof evaluateXuePoint>[12];
  curtain?: Parameters<typeof evaluateXuePoint>[13];
  /** 朝向扫描步长（度）；缺省 45°（8 向）。传 0 关闭扫描 */
  facingScanStep?: number;
}

/**
 * 评估既有穴/坟（与寻龙点穴同一计算链）。
 */
/**
 * B3307：问题清单构建——结构化冲煞 + 判据提示，**按同文去重**。
 *
 * 背景：`point_selection.evaluateXuePoint` 对同一判据（如「向不合龙」）同时写入
 * `shaDetected`（结构化，含 severity/direction）与 `pitfalls`（文本 `名：描述`），
 * 供不同消费方使用；旧实装两路全收 → 评估卡「问题」列表同一问题重复两行（实机复检
 * 2026-10-20 秦始皇陵：问题（2）两行同文）。本函数以结构化描述为基准跳过同文 pitfall，
 * 并顺带去重完全相同的 pitfall 文本。
 */
export function buildExistingXueIssues(
  shaDetected: ShaDetected[],
  pitfalls: string[],
): ExistingXueIssue[] {
  const shaIssues: ExistingXueIssue[] = shaDetected.map((s) => ({
    kind: 'sha' as const,
    name: s.name,
    severity: s.severity,
    ...(s.distance != null ? { distance: s.distance } : {}),
    ...(s.direction != null ? { direction: s.direction } : {}),
    description: s.description,
  }));
  const shaTexts = shaIssues.map((i) => i.description);
  const seen = new Set<string>();
  const pitfallIssues: ExistingXueIssue[] = [];
  for (const raw of pitfalls) {
    const text = raw.trim();
    if (!text || seen.has(text)) continue;
    seen.add(text);
    // 「名：描述」→ 取描述段与结构化条目比对（同一判据两路写法）
    const body = text.includes('：') ? text.slice(text.indexOf('：') + 1) : text;
    if (shaTexts.some((d) => d === body || d === text)) continue;
    pitfallIssues.push({ kind: 'pitfall', name: '评审判据提示', description: text });
  }
  return [...shaIssues, ...pitfallIssues];
}

export function evaluateExistingXue(args: ExistingXueArgs): ExistingXueEvaluation {
  const { dem, coord } = args;
  const veins = args.veins ?? [];
  const waters = args.waters ?? [];
  const facing0 = args.facing ?? 180;

  const runAt = (facing: number): XuePoint =>
    evaluateXuePoint(dem, coord, veins, waters, facing, args.slope, args.flowAcc, '综合',
      args.osm, undefined, undefined, undefined, args.satCtx, args.curtain, 'strict');

  const p = runAt(facing0);

  // ── 龙脉关系（同一龙脉数据：最近脉距 + 脉级 + 强度）──
  let nearestVeinM: number | null = null;
  let veinLevel: string | null = null;
  let veinStrength: number | null = null;
  for (const v of veins) {
    const path = (v.pathFull && v.pathFull.length > 2 ? v.pathFull : v.path) as [number, number][];
    if (!path || path.length === 0) continue;
    const d = pointToPathM(coord, path);
    if (nearestVeinM == null || d < nearestVeinM) {
      nearestVeinM = d;
      veinLevel = (v as { level?: string }).level ?? null;
      veinStrength = typeof v.strength === 'number' ? v.strength : null;
    }
  }
  const onVeinThreshold = Math.max(60, (dem.resolution ?? 30) * 2);
  // B3309：数据质量（粗 DEM 置信限制）
  const demResolutionM = Math.round(dem.resolution ?? 0);
  const coarseDem = demResolutionM > 60;
  const dataQuality: ExistingXueDataQuality = {
    demResolutionM,
    coarse: coarseDem,
    ...(coarseDem
      ? {
          caveat:
            `本结论基于约 ${demResolutionM}m DEM（精细档 30m）：小尺度山脊/窄谷与龙脉节点不可分辨，`
            + '气脉、砂水与坐向判定置信下降——不宜据此单方面否定该穴；建议缩小寻龙范围（提高有效分辨率）或上传 ≤10m DEM 后复评',
        }
      : {}),
  };
  const onVein = nearestVeinM != null && nearestVeinM <= onVeinThreshold;
  const dragonNote = nearestVeinM == null
    ? '未取到龙脉数据，无法判定气脉关系'
    : onVein
      ? `该点距最近龙脉约 ${Math.round(nearestVeinM)}m（贴脉，气脉可接${veinLevel ? `，脉级=${veinLevel}` : ''}）`
      : `该点距最近龙脉约 ${Math.round(nearestVeinM)}m（超出贴脉阈值 ${onVeinThreshold}m，气脉承接偏弱）`;

  // ── 结论分级（五维总分 + 硬否决降档）──
  const totalScore = Math.round(p.score);
  const veto = (p as { veto?: { vetoed: boolean; reasons: string[] } }).veto;
  let level: ExistingXueLevel;
  if (veto?.vetoed) level = 'bad';
  else if (totalScore >= 75) level = 'good';
  else if (totalScore >= 60) level = 'fair';
  else if (totalScore >= 45) level = 'poor';
  else level = 'bad';
  const levelLabel = veto?.vetoed
    ? '不合用（命中硬否决）'
    : { good: '合用', fair: '基本合用', poor: '欠佳（建议优化或另择）', bad: '不合用' }[level];

  // ── 问题清单（同一判据产出：结构化冲煞 + 评审判据提示）──
  // B3307：**去重**——同一判据（如「向不合龙」）在 point_selection 中同时写入
  // shaDetected（结构化）与 pitfalls（文本「名：描述」），旧实装两路全收 → 评估卡
  // 同一问题重复列出（实机「问题（2）」两行同文）。现以结构化描述为基准，跳过同文 pitfall。
  const issues = buildExistingXueIssues(
    (p.shaDetected ?? []) as ShaDetected[],
    (p.pitfalls ?? []) as string[],
  );

  // ── 朝向优选（同一链路扫描；无增益不产出）──
  // B3308：两级细扫精修——旧实装只有粗扫网格（缺省 45°=8 向），推荐朝向被网格量化
  //   （实机秦始皇陵：理想 100°，粗扫只给到 135°）。现粗扫后在本格 ±step 内以 step/3
  //   精修，再在 ±2×5° 内以 5° 收口（同一判据、同一链路，不引入新评分口径）。
  const step = args.facingScanStep ?? 45;
  let bestFacing: ExistingXueEvaluation['bestFacing'];
  if (step > 0) {
    let bestScore = totalScore;
    let bestF = facing0;
    const evaluated = new Set<number>([facing0]);
    const consider = (f: number) => {
      const f2 = ((f % 360) + 360) % 360;
      if (evaluated.has(f2)) return;
      evaluated.add(f2);
      const pv = runAt(f2);
      if (pv.score > bestScore + 0.5) { bestScore = pv.score; bestF = f2; }
    };
    for (let f = 0; f < 360; f += step) consider(f);
    const scanAround = (center: number, radius: number, fine: number) => {
      for (let off = -radius; off <= radius; off += fine) consider(center + off);
    };
    const fine1 = Math.max(1, Math.round(step / 3));
    scanAround(bestF, step, fine1);
    const fine2 = Math.min(fine1, 5);
    scanAround(bestF, fine2 * 2, fine2);
    if (bestF !== facing0) {
      bestFacing = { facing: bestF, score: Math.round(bestScore), delta: Math.round(bestScore - totalScore) };
    }
  }

  // ── 理想朝向（与来龙入首相合；B3308 供建议文案解释扫描结果）──
  const xiangBuHe = ((p.shaDetected ?? []) as ShaDetected[]).find((x) => x.type === 'xiangbuhe');
  const idealFacingDeg = xiangBuHe && xiangBuHe.direction != null ? Math.round(xiangBuHe.direction) : undefined;

  // ── 建议（可行动项）──
  const suggestions: string[] = [];
  if (veto?.vetoed) suggestions.push(`硬否决原因：${veto.reasons.join('；')}——建议另择穴位`);
  if (bestFacing) {
    const idealNote = idealFacingDeg != null ? `；理想朝向约 ${idealFacingDeg}°（与来龙入首相合）` : '';
    suggestions.push(`朝向优选：可将朝向由 ${facing0}° 调至 ${bestFacing.facing}°（同判据评分 ${totalScore} → ${bestFacing.score}，+${bestFacing.delta}${idealNote}）`);
  }
  const shaIssues = issues.filter(i => i.kind === 'sha');
  for (const s of shaIssues) {
    const advice = Object.entries(SHA_ADVICE).find(([k]) => s.name.includes(k) || (s as unknown as { type?: string }).type === k);
    if (advice) suggestions.push(advice[1]);
  }
  if (shaIssues.length === 0 && issues.length === 0) suggestions.push('未检出结构性冲煞与评判缺口，穴位基本合理');
  if (nearestVeinM != null && !onVein && totalScore < 60) {
    suggestions.push(`气脉偏弱（距脉 ${Math.round(nearestVeinM)}m）且评分偏低——建议沿最近龙脉就近另择结作处`);
  }

  return {
    coord,
    facing: facing0,
    level,
    levelLabel,
    totalScore,
    dimensions: {
      dragon: Math.round(p.scores.dragon),
      sand: Math.round(p.scores.sand),
      water: Math.round(p.scores.water),
      xue: Math.round(p.scores.xue),
      facing: Math.round(p.scores.facing),
    },
    ...((p as { scoreBreakdowns?: ExistingXueEvaluation['breakdowns'] }).scoreBreakdowns
      ? { breakdowns: (p as { scoreBreakdowns?: ExistingXueEvaluation['breakdowns'] }).scoreBreakdowns }
      : {}),
    dragonRelation: { nearestVeinM: nearestVeinM == null ? null : Math.round(nearestVeinM), veinLevel, veinStrength, onVein, note: dragonNote },
    issues,
    suggestions: [...new Set(suggestions)],
    ...(bestFacing ? { bestFacing } : {}),
    ...(idealFacingDeg != null ? { idealFacingDeg } : {}),
    dataQuality,
  };
}
