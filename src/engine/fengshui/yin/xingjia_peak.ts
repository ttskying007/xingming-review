/**
 * M2-T2.1/T2.2：山形与峰态（F1/F2/F3）
 *
 * 峰态五形分类（spec §2.1）：以峰顶为圆心的 8 方向高程剖面（归一化 1→0，由调用方
 * 复用 terrain.getElevationProfile 提取）各自判形，多数票为最终形态：
 *   方 square  峰顶 100m 内平台段（归一化坡度≈0 且无曲率），累计宽 ≥50m
 *   尖 sharp  凸段占比 ≥50% + 剖面单调递减 + 首段陡峭（坡度向外渐缓）
 *   直 straight 剖面近似直线（曲率≈0 的直段占比 ≥60%）
 *   曲 curved 剖面呈 S 形（凸凹曲率符号交替 ≥2 次，含上升段故非单调）
 *   圆 round  兜底（峰顶平缓过渡带隆起）
 * 判定顺序 square → sharp → straight → curved → round（特异形优先于一般形）。
 *
 * F1 五星贴合：wuxingFitDelta —— 多尺度投票置信度 ≥0.7 视为贴合 +6 / conflict -4
 * F2 九星吉凶：复用 nineStarScoreAdjust(peak, isAncestor)（廉贞作祖反转由既有函数处理）
 * F3 峰态分档：peakFormScore —— 尖圆方 +4 / 直 +2 / 曲 -2
 * F6 化生脑（M4-T4.1）：xueStar.huaShengNao 检出 +4（xingjia_xue.analyzeXueStar 产出，仅 HD DEM）
 * xueShapeDelta 四者求和（delta 0~±8 量纲，与 nineStarScoreAdjust 一致，
 * 经 scoreXue 截断前夹逼并入 xue 评分）。
 */
import { nineStarScoreAdjust, type NineStarPeak } from './nine_star_peaks.ts';
import type { WuxingShape } from './mountain_method.ts';
import type { XueStarMetrics } from './xingjia_xue.ts';

/** 峰态五形 */
export type PeakForm = 'sharp' | 'round' | 'square' | 'straight' | 'curved';

/** 单条剖面判形投票 */
export interface PeakVote {
  form: PeakForm;
  label: string;
  evidence: string;
}

/** 峰态判形结果（8 方向剖面多数票） */
export interface PeakFormResult {
  form: PeakForm;
  label: string;
  /** 判形依据摘要（票数/剖面数） */
  evidence: string;
  /** 各方向剖面判形明细 */
  votes: PeakVote[];
}

/** M2-T2.2：xue 评分形家上下文（F1/F2/F3/F6 输入；缺省字段不贡献 delta） */
export interface PeakScoringContext {
  /** F1 五星判形（shape + 多尺度投票置信度） */
  wuxing?: { shape: WuxingShape; confidence: number } | null;
  /** F2 九星判形（吉凶 delta 复用 nineStarScoreAdjust） */
  nineStar?: NineStarPeak | null;
  /** F3 峰态判形 */
  peakForm?: PeakFormResult | null;
  /** F6 穴星微地形（M4-T4.1：xingjia_xue.analyzeXueStar，仅 HD DEM 产出） */
  xueStar?: XueStarMetrics | null;
}

const PEAK_FORM_LABEL: Record<PeakForm, string> = {
  sharp: '尖峰',
  round: '圆峰',
  square: '方峰',
  straight: '直峰',
  curved: '曲峰',
};

/** M2-T2.2：峰态 → 特征 token（供 terrainFeatureList / feature_registry 消费） */
export function peakFormToken(form: PeakForm): string {
  return `peak_${form}`;
}

/** M2-T2.2：F3 峰态分档 delta（尖圆方 +4 / 直 +2 / 曲 -2，spec §5.1） */
export function peakFormScore(form: PeakForm): number {
  switch (form) {
    case 'sharp':
    case 'round':
    case 'square':
      return 4;
    case 'straight':
      return 2;
    case 'curved':
      return -2;
  }
}

/**
 * M2-T2.2：F1 五星贴合 delta（spec §5.1）
 * 多尺度投票置信度 ≥0.7 视为投票一致（贴合）→ +6；<0.7（conflict）→ -4。
 */
export function wuxingFitDelta(confidence: number): number {
  return confidence >= 0.7 ? 6 : -4;
}

/**
 * M2-T2.2：F1+F2+F3 形家 delta 求和（缺省字段不贡献，空上下文 = 0 不扣分）。
 * F2 复用 nineStarScoreAdjust(peak, false)——吉星 ±8×conf、廉贞作祖反转由调用方传参。
 * M4-T4.2：F6 化生脑检出 +4（spec §5.1）。
 */
export function xueShapeDelta(ctx: PeakScoringContext): number {
  let d = 0;
  if (ctx.wuxing != null) d += wuxingFitDelta(ctx.wuxing.confidence);
  if (ctx.nineStar != null) d += nineStarScoreAdjust(ctx.nineStar, false);
  if (ctx.peakForm != null) d += peakFormScore(ctx.peakForm.form);
  if (ctx.xueStar?.huaShengNao) d += 4;
  return d;
}

/**
 * 单条归一化剖面峰态判形（判定顺序：方→尖→直→曲→圆）。
 *
 * 剖面 p[0]=峰顶=1 向外递减至 0；一阶差分 d[i]=p[i]-p[i+1]（正=下降），
 * 二阶差分 c[i]=d[i]-d[i+1]（>0 凸/坡度向外渐缓，<0 凹/坡度向外渐增）。
 *
 * @param profiles 归一化高程剖面（调用方按 8 方向从 DEM 提取）
 * @param stepMeters 剖面采样间距（米，用于平台宽度换算）
 * @returns 单剖面判形；剖面过短（<4 点）或间距无效时返回 null
 */
function classifySingleProfile(
  profile: number[],
  stepMeters: number,
): { form: PeakForm; label: string; evidence: string } | null {
  if (profile.length < 4 || stepMeters <= 0) return null;
  const n = profile.length;
  const d: number[] = [];
  for (let i = 1; i < n; i++) d.push(profile[i - 1] - profile[i]);
  const c: number[] = [];
  for (let i = 1; i < d.length; i++) c.push(d[i - 1] - d[i]);
  const meanD = d.reduce((s, v) => s + v, 0) / d.length;

  // 1) 方：从峰顶连续的平坦段（归一化坡度≈0 且无曲率），累计宽 ≥50m 且在峰顶 100m 内
  const flatTh = Math.max(0.01, meanD * 0.1);
  let flatSegs = 0;
  for (let i = 0; i < d.length; i++) {
    if (Math.abs(d[i]) < flatTh && Math.abs(c[i] ?? 0) < 0.02) flatSegs++;
    else break;
  }
  const flatWidth = flatSegs * stepMeters;
  if (flatSegs >= 2 && flatWidth >= 50 && flatWidth <= 100) {
    return { form: 'square', label: '方峰', evidence: `峰顶平台宽 ${Math.round(flatWidth)}m（≤100m 内）` };
  }

  // 2) 尖：凸段（坡度向外渐缓）占比 ≥50% + 剖面单调递减 + 首段陡峭（峰顶突兀）
  const convex = c.filter(v => v > 0).length;
  const monotonic = profile.every((v, i) => i === 0 || v <= profile[i - 1]);
  if (convex / c.length >= 0.5 && monotonic && d[0] > meanD * 1.5) {
    return { form: 'sharp', label: '尖峰', evidence: `凸段占比 ${Math.round(convex / c.length * 100)}% 且首段坡 ${d[0].toFixed(2)}` };
  }

  // 3) 直：曲率≈0 的直段占比 ≥60%
  const straightSegs = c.filter(v => Math.abs(v) <= 0.03).length;
  if (straightSegs / c.length >= 0.6) {
    return { form: 'straight', label: '直峰', evidence: `直段占比 ${Math.round(straightSegs / c.length * 100)}%` };
  }

  // 4) 曲：凸凹交替（曲率符号变化，忽略 0）≥2 次 → S 形剖面
  let transitions = 0;
  for (let i = 1; i < c.length; i++) {
    if (c[i - 1] !== 0 && c[i] !== 0 && Math.sign(c[i - 1]) !== Math.sign(c[i])) transitions++;
  }
  if (transitions >= 2) {
    return { form: 'curved', label: '曲峰', evidence: `凸凹转换 ${transitions} 次` };
  }

  // 5) 圆：兜底（峰顶平缓过渡带隆起）
  return { form: 'round', label: '圆峰', evidence: `峰顶过渡带平缓（凸占比 ${Math.round(convex / c.length * 100)}%）` };
}

/**
 * M2-T2.1：峰态五形分类（spec §2.1）
 *
 * 对 8 方向归一化剖面各自判形，多数票为最终峰态（平票取靠前剖面）。
 *
 * @param profiles 8 方向归一化高程剖面（由调用方从 DEM 提取，见 M5 runXingjiaQuantify）
 * @param stepMeters 剖面采样间距（米）
 * @returns 判形结果；无有效剖面时返回 null
 */
export function classifyPeakForm(profiles: number[][], stepMeters: number): PeakFormResult | null {
  if (!Array.isArray(profiles) || profiles.length === 0) return null;
  const votes: PeakVote[] = [];
  for (const p of profiles) {
    const r = classifySingleProfile(p, stepMeters);
    if (r) votes.push(r);
  }
  if (votes.length === 0) return null;

  const counts = new Map<PeakForm, number>();
  for (const v of votes) counts.set(v.form, (counts.get(v.form) ?? 0) + 1);
  let best = votes[0].form;
  let bestCount = 0;
  for (const v of votes) {
    const c = counts.get(v.form)!;
    if (c > bestCount) { best = v.form; bestCount = c; }
  }
  const wins = votes.filter(v => v.form === best).length;
  return {
    form: best,
    label: PEAK_FORM_LABEL[best],
    evidence: `${wins}/${votes.length} 方向剖面判定为${PEAK_FORM_LABEL[best]}`,
    votes,
  };
}
