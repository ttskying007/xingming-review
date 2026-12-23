/**
 * M5-T5.1：形家量化编排器（runXingjiaQuantify）
 *
 * 将 M1-M4 各量化模块收敛为统一 XingjiaElement[] 输出链（spec §4 模块表）：
 *   峰态剖面提取（8 方向归一化）→ classifyPeakForm 峰态五形
 *   → classifyMountainWuxingWithConfidence 五星 + classifyNineStarPeak 九星
 *   → analyzeXueStar 穴星微地形（仅 HD DEM，standard 降级 null）
 *   → classifySandOrientation 砂体朝向（F8）
 * 产出四端消费（spec §6.3）：
 *   - elements → buildXingjiaAnnotations（R6 标注管线）
 *   - tokens   → terrainFeatureList / feature_registry（条文接通）
 *   - peakCtx  → evaluateXuePoint 第 11 参（F1/F2/F3/F6 xue 评分 delta）
 *   - sandCtx  → evaluateXuePoint 第 12 参（F8 sand 评分 delta）
 * 无幽灵键：details.xingjiaElements 由 analyzeYinHouse 主链注入（index.ts），
 * manual_merge.ts 消费端已就绪——本模块保证"引擎必产出"。
 */
import type { DEMGrid } from './terrain.ts';
import { coordToGrid, gridToCoord, getElevationProfile } from './terrain.ts';
import type { DragonVein } from '../types.ts';
import {
  classifyPeakForm,
  peakFormToken,
  peakFormScore,
  wuxingFitDelta,
  type PeakFormResult,
  type PeakScoringContext,
} from './xingjia_peak.ts';
import {
  analyzeXueStar,
  classifySandOrientation,
  type SandOrientationResult,
  type XueStarMetrics,
} from './xingjia_xue.ts';
import { classifyMountainWuxingWithConfidence, type WuxingShape } from './mountain_method.ts';
import {
  classifyNineStarPeak,
  nineStarScoreAdjust,
  type NineStarPeak,
} from './nine_star_peaks.ts';
import type { XingjiaElement } from './xingjia_types.ts';

// ═══════════════════════════════════════
// 类型定义
// ═══════════════════════════════════════

export interface XingjiaQuantifyContext {
  dem: DEMGrid;
  /** 穴点经纬度（峰/山/砂/穴的公共锚点） */
  coord: { lat: number; lng: number };
  /** 朝向（0=北顺时针；默认 180 朝南，供砂体方位与穴星球檐检测） */
  facing?: number;
  /** 龙脉（可选）：提供时汇总 vein 要素（主龙脉等级/强度） */
  dragonVeins?: DragonVein[];
}

export interface XingjiaResult {
  /** 形家要素（标注/条文/人工覆盖链共用） */
  elements: XingjiaElement[];
  /** 全要素 token 去重（供 terrainFeatureList / feature_registry 注入） */
  tokens: string[];
  /** 形家评分上下文（F1/F2/F3/F6 → evaluateXuePoint 第 11 参） */
  peakCtx: PeakScoringContext;
  /** 砂体朝向上下文（F8 → evaluateXuePoint 第 12 参） */
  sandCtx: SandOrientationResult;
  /** 穴星微地形（仅 HD DEM 非 null；standard 降级 null） */
  xueStar: XueStarMetrics | null;
}

// ═══════════════════════════════════════
// 常量
// ═══════════════════════════════════════

/** 九星 → feature_registry token 映射（与台账 NINE_STAR_TOKEN 命名对齐） */
const NINE_STAR_TOKEN: Record<string, string> = {
  '贪狼': 'greedy_wolf_peak',
  '巨门': 'giant_gate_peak',
  '廉贞': 'fire_star_peak',
  '破军': 'broken_army_shape',
  '禄存': 'salary_star_body',
  '武曲': 'military_star_peak',
  '左辅': 'left_assistant_peak',
  '右弼': 'right_assist_hidden',
  // 文曲正形蛇行样（《撼龙经》）→ 蛇行龙脉语义（与龙脉蜿蜒 token 同源）
  '文曲': 'snake_like_dragon',
};

/** 五星判形 → feature_registry token（buildMountainShapeElement 恒产出） */
const WUXING_TOKEN: Record<WuxingShape, string> = {
  '金形': 'metal_mountain',
  '木形': 'wood_mountain',
  '水形': 'water_mountain',
  '火形': 'fire_mountain',
  '土形': 'earth_mountain',
};

/** 峰态剖面提取半径（米）——覆盖方峰判定"峰顶 100m 内平台段"所需剖面长度 */
const PEAK_PROFILE_RADIUS_M = 120;

/** 8 方向单位向量（网格坐标 [dc, dr]，行增=南，与 classifySandOrientation 方位约定一致） */
const PEAK_DIRS: Array<[number, number]> = [
  [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1],
];

/** 砂体朝向类型 → 中文标签 */
const SAND_TYPE_LABEL: Record<SandOrientationResult['qinglong']['type'], string> = {
  facing_xue: '朝穴',
  facing_away: '反背',
  fleeing: '斜飞',
  neutral: '无砂',
};

// ═══════════════════════════════════════
// 峰态剖面提取
// ═══════════════════════════════════════

/**
 * M5-T5.1：8 方向峰态剖面提取。
 * 以穴点为圆心向 8 方向各延伸 PEAK_PROFILE_RADIUS_M（网格格数=半径/分辨率），
 * 末端 clamp 到 DEM 边界，经 gridToCoord 转经纬度后调 getElevationProfile
 * （Bresenham 逐格采样），归一化 p_i=(h_i-h_last)/(h_0-h_last)。
 * 峰顶不高于末端（h_0-h_last≤0，平原/洼地）或剖面过短的剖面丢弃。
 *
 * @returns 归一化剖面数组（长度 0 = 无有效峰态信息）
 */
export function extractPeakProfiles(
  dem: DEMGrid,
  coord: { lat: number; lng: number },
): number[][] {
  const [pc, pr] = coordToGrid(dem, coord.lat, coord.lng);
  const radius = Math.max(1, Math.round(PEAK_PROFILE_RADIUS_M / dem.resolution));
  const profiles: number[][] = [];
  for (const [dc, dr] of PEAK_DIRS) {
    const ec = Math.max(0, Math.min(dem.width - 1, pc + dc * radius));
    const er = Math.max(0, Math.min(dem.height - 1, pr + dr * radius));
    const [elat, elng] = gridToCoord(dem, ec, er);
    const raw = getElevationProfile(dem, [coord.lat, coord.lng], [elat, elng]);
    if (raw.length < 4) continue;
    const h0 = raw[0];
    const hLast = raw[raw.length - 1];
    const denom = h0 - hLast;
    if (!(denom > 0)) continue; // 峰顶不高于末端 → 无下降峰态
    profiles.push(raw.map(h => (h - hLast) / denom));
  }
  return profiles;
}

// ═══════════════════════════════════════
// 要素构建（五星/九星/砂体/穴星）
// ═══════════════════════════════════════

/**
 * M5-T5.1：峰要素构建（峰态五形 + 五星 + 九星判形聚合）。
 * 五星/九星以穴点网格坐标为峰顶判形（与 classifyNineStarPeak 约定一致），
 * 同时构造 peakCtx 评分上下文（F1/F2/F3 供 evaluateXuePoint 第 11 参）。
 * 无有效峰态（peakForm=null）时仅返回上下文、不产要素（平原不画峰）。
 */
function buildPeakElement(
  dem: DEMGrid,
  coord: { lat: number; lng: number },
  peakForm: PeakFormResult | null,
): { element: XingjiaElement | null; peakCtx: PeakScoringContext } {
  const [pc, pr] = coordToGrid(dem, coord.lat, coord.lng);
  const wuxing = classifyMountainWuxingWithConfidence(dem, pc, pr, 3);
  const nineStar = classifyNineStarPeak(dem, [pc, pr]);
  const peakCtx: PeakScoringContext = { wuxing, nineStar, peakForm };
  if (!peakForm) return { element: null, peakCtx };

  const tokens: string[] = [peakFormToken(peakForm.form)];
  if (nineStar) {
    const tok = NINE_STAR_TOKEN[nineStar.star];
    if (tok) tokens.push(tok);
    // M5-T5.2：九星判出 → 九星聚形成局（接通 nine_star_formation 条文）
    tokens.push('nine_star_formation');
  }
  // M5-T5.2：峰形衍生 token（真实可判：方峰体 / 方峰+土形印星 / 火形廉贞作祖）
  if (peakForm.form === 'square') tokens.push('square_peak_body');
  if (peakForm.form === 'square' && wuxing.shape === '土形') tokens.push('seal_shaped_peak');
  if (wuxing.shape === '火形') tokens.push('fire_star_ancestor');
  const formDelta = peakFormScore(peakForm.form);
  const wuxingDelta = wuxingFitDelta(wuxing.confidence);
  const nineDelta = nineStar ? nineStarScoreAdjust(nineStar, false) : 0;
  const score = Math.max(0, Math.min(100, 55 + formDelta * 4 + wuxingDelta + nineDelta));

  const metrics: Record<string, number | string> = {
    form: peakForm.form,
    peakFormScore: formDelta,
    wuxingShape: wuxing.shape,
    wuxingConfidence: Math.round(wuxing.confidence * 100) / 100,
  };
  if (nineStar) {
    metrics.nineStar = nineStar.star;
    metrics.nineStarDelta = nineDelta;
  }

  const evidenceParts = [
    peakForm.evidence,
    `五星${wuxing.shape}（置信 ${Math.round(wuxing.confidence * 100)}%）`,
  ];
  if (nineStar) {
    evidenceParts.push(`九星${nineStar.star}（${nineStar.auspicious ? '吉' : '凶'}，置信 ${Math.round(nineStar.confidence * 100)}%）`);
  }

  return {
    element: {
      id: 'xj_peak',
      type: 'peak',
      label: peakForm.label,
      score,
      metrics,
      geometry: { lat: coord.lat, lng: coord.lng, radiusKm: 0.2 },
      tokens,
      evidence: evidenceParts.join('；'),
    },
    peakCtx,
  };
}

/** 山形要素（五星判形，luantou 类别；score=置信度×100 可溯源） */
function buildMountainShapeElement(
  coord: { lat: number; lng: number },
  wuxing: { shape: WuxingShape; confidence: number },
): XingjiaElement {
  return {
    id: 'xj_mountain_shape',
    type: 'mountain_shape',
    label: wuxing.shape,
    score: Math.round(wuxing.confidence * 100),
    metrics: {
      shape: wuxing.shape,
      confidence: Math.round(wuxing.confidence * 100) / 100,
    },
    geometry: { lat: coord.lat, lng: coord.lng, radiusKm: 0.3 },
    // M5-T5.2：五星判形恒产出 token（金形→metal_mountain 等，接通五星山体条文）
    tokens: [WUXING_TOKEN[wuxing.shape]],
    evidence: `五星${wuxing.shape}，多尺度投票置信 ${Math.round(wuxing.confidence * 100)}%`,
  };
}

/** 砂体要素（XingjiaElementType 无 sand：砂体归入 mountain_shape，luantou 语义吻合；非 neutral 侧才产出） */
function buildSandElements(
  coord: { lat: number; lng: number },
  sandCtx: SandOrientationResult,
): XingjiaElement[] {
  const els: XingjiaElement[] = [];
  for (const side of [sandCtx.qinglong, sandCtx.baihu]) {
    if (side.type === 'neutral') continue;
    els.push({
      id: `xj_sand_${side.side}`,
      type: 'mountain_shape',
      label: `${side.side === 'qinglong' ? '青龙' : '白虎'}砂·${SAND_TYPE_LABEL[side.type]}`,
      score: Math.max(0, Math.min(100, 50 + side.delta * 5)),
      metrics: {
        side: side.side,
        type: side.type,
        delta: side.delta,
        peakHeight: side.peakHeight,
        distance: side.distance,
      },
      geometry: { lat: coord.lat, lng: coord.lng, radiusKm: 0.15 },
      tokens: side.tokens,
      evidence: side.evidence,
    });
  }
  return els;
}

/** 穴星要素（仅 HD DEM 产出；standard 降级不产要素） */
function buildXueElement(
  coord: { lat: number; lng: number },
  xueStar: XueStarMetrics | null,
): XingjiaElement | null {
  if (!xueStar) return null;
  const score = Math.max(0, Math.min(100,
    50 + (xueStar.huaShengNao ? 4 * 5 : 0) + (xueStar.qiuYan ? 4 * 5 : 0)));
  return {
    id: 'xj_xue',
    type: 'xue',
    label: xueStar.huaShengNao ? '穴星·化生脑' : '穴星',
    score,
    metrics: {
      huaShengNao: xueStar.huaShengNao ? 1 : 0,
      huaShengNaoRise: xueStar.huaShengNaoRise,
      qiuYan: xueStar.qiuYan ? 1 : 0,
      xueHeight: xueStar.xueHeight,
    },
    geometry: { lat: coord.lat, lng: coord.lng, radiusKm: 0.05 },
    tokens: xueStar.tokens,
    evidence: xueStar.evidence,
  };
}

/** 龙脉要素（dragonVeins 提供时汇总主龙等级/强度） */
function buildVeinElement(
  coord: { lat: number; lng: number },
  vein: DragonVein | undefined,
): XingjiaElement | null {
  if (!vein) return null;
  return {
    id: 'xj_vein',
    type: 'vein',
    label: vein.name ?? '来龙',
    score: Math.round(vein.strength ?? 50),
    metrics: {
      level: vein.level,
      strength: Math.round(vein.strength ?? 0),
      pathLength: vein.path.length,
    },
    geometry: { lat: coord.lat, lng: coord.lng, radiusKm: 0.4 },
    // M5-T5.2：龙脉 token（长距离来龙 / 蛇行蜿蜒，阈值与蜿蜒指数口径对齐）
    tokens: [
      ...(vein.path.length >= 20 ? ['long_distance_dragon' as string] : []),
      ...(((vein.sinuosity ?? 1) >= 1.3) ? ['snake_like_dragon' as string] : []),
    ],
    evidence: `主龙${vein.name ? `「${vein.name}」` : ''}等级 ${vein.level}，强度 ${Math.round(vein.strength ?? 0)}，脉长 ${vein.path.length} 点`,
  };
}

// ═══════════════════════════════════════
// 编排入口
// ═══════════════════════════════════════

/**
 * M5-T5.1：形家量化全链编排（spec §4 模块表）。
 * DEM/峰态/五星/九星/穴星/砂体/龙脉 → 统一 XingjiaElement[] + 去重 tokens +
 * 评分上下文（peakCtx/sandCtx）三端消费。
 *
 * 无幽灵键约束：本函数产出 details.xingjiaElements 的全部数据源，
 * analyzeYinHouse 主链调用后必须写入 details（见 index.ts 接线点）。
 */
export function runXingjiaQuantify(ctx: XingjiaQuantifyContext): XingjiaResult {
  const { dem, coord, facing = 180, dragonVeins } = ctx;

  // 1) 峰态剖面 → 判形（8 方向归一化剖面，多数票）
  const profiles = extractPeakProfiles(dem, coord);
  const peakForm = classifyPeakForm(profiles, dem.resolution);

  // 2) 峰要素 + 五星/九星评分上下文（F1/F2/F3）
  const { element: peakEl, peakCtx } = buildPeakElement(dem, coord, peakForm);

  // 3) 山形要素（五星判形；classifyMountainWuxingWithConfidence 恒有值）
  const shapeEl = buildMountainShapeElement(coord, peakCtx.wuxing!);

  // 4) 穴星微地形（仅 HD DEM 非 null；F6 上下文透传）
  const xueStar = analyzeXueStar(dem, { ...coord, facing });
  const xueEl = buildXueElement(coord, xueStar);
  if (xueStar) peakCtx.xueStar = xueStar;

  // 5) 砂体朝向（F8，恒有值）
  const sandCtx = classifySandOrientation(dem, coord, facing);
  const sandEls = buildSandElements(coord, sandCtx);

  // 6) 龙脉要素（可选输入）
  const veinEl = buildVeinElement(coord, dragonVeins?.[0]);

  const elements: XingjiaElement[] = [
    ...(peakEl ? [peakEl] : []),
    shapeEl,
    ...sandEls,
    ...(veinEl ? [veinEl] : []),
    ...(xueEl ? [xueEl] : []),
  ];
  const tokens = Array.from(new Set(elements.flatMap(e => e.tokens)));

  return { elements, tokens, peakCtx, sandCtx, xueStar };
}
