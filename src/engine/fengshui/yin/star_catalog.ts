/**
 * 杨公九星 81 变体映射表 + 五星峰形分类（R15-T1.8）
 *
 * 《撼龙经》"九星变化三十六形，共为九九八十一变"——九星各主一形，随山形地势
 * 各生九变（贪狼九变、巨门九变……）。本表按每星九变归纳变体名与形态意象
 * （供星峰徽章展示与峰形匹配），变体名为形态意象归纳，非考据全录。
 *
 * 五星峰形依《雪心赋》"金圆木直水波火尖土方"：以峰形几何直接归五行，
 * 与九星五行（贪狼木/巨门土/禄存土/文曲水/廉贞火/武曲金/破军金/左辅土/右弼水）互为印证。
 */

import type { DEMGrid } from './terrain.ts';
import { getElevation } from './terrain.ts';
import type { NineStarPeak } from './nine_star_peaks.ts';

// ─── 81 变体表（九星 × 九变） ───

export interface StarVariant {
  /** 变体名（如"顿笏"） */
  name: string;
  /** 所属九星 */
  star: string;
  /** 形态意象描述 */
  desc: string;
  /** 形态关键词期望（供 matchStarVariant 匹配；各值 0~1 或 undefined=不约束） */
  metrics: {
    /** 顶尖陡（近圈/远圈高差比高=顶尖，低=顶平） */
    topFlat?: 'high' | 'low';
    /** 坡度比（高=陡峻，低=低缓） */
    steepness?: 'high' | 'low';
    /** 不对称度（高=偏斜破碎） */
    asymmetry?: 'high' | 'low';
    /** 体量（相对高差） */
    relHeight?: 'high' | 'low';
  };
}

/** 九星各九变：变体名按形态意象（尖/方/圆/波/裂/拖/破/低/隐）归纳 */
const VARIANTS: StarVariant[] = [
  // 贪狼（木）九变：尖长挺拔之变
  { name: '顿笏', star: '贪狼', desc: '尖圆如朝笏竖立，主文贵', metrics: { topFlat: 'high', steepness: 'high', relHeight: 'high' } },
  { name: '出阵', star: '贪狼', desc: '尖峰成列出阵，主武贵带兵', metrics: { topFlat: 'high', steepness: 'high' } },
  { name: '象笏', star: '贪狼', desc: '顶尖微圆如象笏，贵而和缓', metrics: { topFlat: 'high', steepness: 'high' } },
  { name: '仙桥', star: '贪狼', desc: '尖峰连拱如仙桥，主官阶连升', metrics: { topFlat: 'high' } },
  { name: '玉尺', star: '贪狼', desc: '尖而修长如玉尺，主度量之贵', metrics: { topFlat: 'high', steepness: 'high' } },
  { name: '笋尖', star: '贪狼', desc: '细长尖圆如春笋，主清贵文秀', metrics: { topFlat: 'high', steepness: 'high', relHeight: 'high' } },
  { name: '笔架', star: '贪狼', desc: '三尖并立如笔架，主科甲文星', metrics: { topFlat: 'high', asymmetry: 'high' } },
  { name: '贵人', star: '贪狼', desc: '端尖如贵人端立，主贵显', metrics: { topFlat: 'high' } },
  { name: '伏虎', star: '贪狼', desc: '尖而卧势如伏虎，主武略', metrics: { topFlat: 'high', steepness: 'low' } },
  // 巨门（土）九变：方正如屏之变
  { name: '天马', star: '巨门', desc: '方正横展如天马，主贵而速发', metrics: { topFlat: 'low', relHeight: 'high' } },
  { name: '平几', star: '巨门', desc: '顶平方正如几案，主富厚', metrics: { topFlat: 'low' } },
  { name: '书箱', star: '巨门', desc: '方正厚实如书箱，主文教藏书', metrics: { topFlat: 'low', relHeight: 'high' } },
  { name: '屏风', star: '巨门', desc: '宽平方正如屏风，主护卫聚气', metrics: { topFlat: 'low', asymmetry: 'low' } },
  { name: '钟鼎', star: '巨门', desc: '方而稳重如钟鼎，主重器大贵', metrics: { topFlat: 'low', relHeight: 'high' } },
  { name: '玉屏', star: '巨门', desc: '方整如玉屏风，主玉堂清贵', metrics: { topFlat: 'low' } },
  { name: '金柜', star: '巨门', desc: '方厚如金柜，主富藏', metrics: { topFlat: 'low', relHeight: 'high' } },
  { name: '银瓶', star: '巨门', desc: '方顶略圆如银瓶，主富而有文', metrics: { topFlat: 'low' } },
  { name: '玉案', star: '巨门', desc: '方平如书案，主案台贵格', metrics: { topFlat: 'low', asymmetry: 'low' } },
  // 禄存（土）九变：顶圆脚拖之变
  { name: '顿鼓', star: '禄存', desc: '顶圆如鼓顿地，形浊而厚', metrics: { topFlat: 'low', asymmetry: 'high', relHeight: 'high' } },
  { name: '覆釜', star: '禄存', desc: '圆顶覆釜、脚拖如带', metrics: { topFlat: 'low', asymmetry: 'high' } },
  { name: '犁头', star: '禄存', desc: '圆而斜拖如犁头，主劳', metrics: { asymmetry: 'high' } },
  { name: '脚拖', star: '禄存', desc: '顶圆脚拖长尾，主余气拖带', metrics: { asymmetry: 'high' } },
  { name: '斜飞', star: '禄存', desc: '顶圆身斜如飞势，主偏发', metrics: { asymmetry: 'high', steepness: 'high' } },
  { name: '带剑', star: '禄存', desc: '圆顶拖尾如带剑，主武刑', metrics: { asymmetry: 'high', steepness: 'high' } },
  { name: '投笔', star: '禄存', desc: '圆而斜伸如投笔，主文途阻滞', metrics: { asymmetry: 'high' } },
  { name: '负戈', star: '禄存', desc: '圆顶负戈之形，主军旅', metrics: { asymmetry: 'high', steepness: 'high' } },
  { name: '抛球', star: '禄存', desc: '圆顶旁起小圆如抛球，主散财', metrics: { asymmetry: 'high', relHeight: 'low' } },
  // 文曲（水）九变：波折蛇行之变
  { name: '蛇行', star: '文曲', desc: '低缓蜿蜒如蛇行，气弱而活', metrics: { steepness: 'low', topFlat: 'high' } },
  { name: '金蛇', star: '文曲', desc: '蜿蜒而光彩如金蛇，主巧艺', metrics: { steepness: 'low' } },
  { name: '草蛇', star: '文曲', desc: '低伏蜿蜒如草蛇，主卑而活', metrics: { steepness: 'low', relHeight: 'low' } },
  { name: '虾蟆', star: '文曲', desc: '低圆波折如虾蟆，主浊', metrics: { steepness: 'low', asymmetry: 'high' } },
  { name: '鱼鳅', star: '文曲', desc: '低长圆滑如鱼鳅，主柔顺', metrics: { steepness: 'low', relHeight: 'low' } },
  { name: '波涌', star: '文曲', desc: '波浪层涌如波纹，主变动', metrics: { steepness: 'low', asymmetry: 'high' } },
  { name: '藕丝', star: '文曲', desc: '细长连延如藕丝，主缠绵', metrics: { steepness: 'low', relHeight: 'low' } },
  { name: '蛛网', star: '文曲', desc: '四向分支如蛛网，主盘错', metrics: { steepness: 'low', asymmetry: 'high' } },
  { name: '罗带', star: '文曲', desc: '蜿蜒如罗带飘垂，主风流文采', metrics: { steepness: 'low', topFlat: 'high' } },
  // 廉贞（火）九变：尖耸带裂之变
  { name: '独火', star: '廉贞', desc: '高耸带尖裂如独火，作祖为权星', metrics: { topFlat: 'high', steepness: 'high', relHeight: 'high' } },
  { name: '石棱', star: '廉贞', desc: '石棱嶙峋尖裂，主刚烈', metrics: { topFlat: 'high', asymmetry: 'high', steepness: 'high' } },
  { name: '尖裂', star: '廉贞', desc: '顶尖带裂纹如焰，主燥烈', metrics: { topFlat: 'high', asymmetry: 'high' } },
  { name: '火焰', star: '廉贞', desc: '尖峰参差如火焰，主文明之炽', metrics: { topFlat: 'high', asymmetry: 'high', steepness: 'high' } },
  { name: '攒峰', star: '廉贞', desc: '尖峰攒聚如簇，主拥贵', metrics: { topFlat: 'high', relHeight: 'high' } },
  { name: '云梯', star: '廉贞', desc: '尖而层叠如云梯，主登高', metrics: { topFlat: 'high', steepness: 'high' } },
  { name: '登坛', star: '廉贞', desc: '尖峰高耸如登坛，主将帅', metrics: { topFlat: 'high', relHeight: 'high' } },
  { name: '孤曜', star: '廉贞', desc: '孤峰尖耸如曜，主独贵而险', metrics: { topFlat: 'high', relHeight: 'high' } },
  { name: '石笋', star: '廉贞', desc: '尖如石笋参天，主峭拔', metrics: { topFlat: 'high', steepness: 'high' } },
  // 武曲（金）九变：圆润饱满之变
  { name: '钟釜', star: '武曲', desc: '圆顶如钟如釜，主富且贵', metrics: { steepness: 'high', asymmetry: 'low', relHeight: 'high' } },
  { name: '覆钟', star: '武曲', desc: '圆覆如钟，主厚重富足', metrics: { steepness: 'high', asymmetry: 'low' } },
  { name: '玉釜', star: '武曲', desc: '圆润如玉釜，主玉堂富贵', metrics: { asymmetry: 'low', relHeight: 'high' } },
  { name: '金钟', star: '武曲', desc: '圆正如金钟，主贵而鸣', metrics: { steepness: 'high', asymmetry: 'low' } },
  { name: '覆鼎', star: '武曲', desc: '圆而微方如覆鼎，主鼎食之贵', metrics: { asymmetry: 'low', relHeight: 'high' } },
  { name: '宝盖', star: '武曲', desc: '圆顶平展如宝盖，主荫护', metrics: { asymmetry: 'low' } },
  { name: '席帽', star: '武曲', desc: '圆顶微平如席帽，主富厚', metrics: { asymmetry: 'low' } },
  { name: '浮笠', star: '武曲', desc: '圆如斗笠浮水，主隐贵', metrics: { asymmetry: 'low', relHeight: 'low' } },
  { name: '龙楼', star: '武曲', desc: '圆峰连起如龙楼，主帝座之贵', metrics: { asymmetry: 'low', relHeight: 'high' } },
  // 破军（金）九变：破碎尖斜之变
  { name: '走旗', star: '破军', desc: '破碎尖斜如走旗，主刑煞', metrics: { topFlat: 'high', asymmetry: 'high', steepness: 'high' } },
  { name: '飞旗', star: '破军', desc: '尖斜飞扬如旗，主飞灾', metrics: { asymmetry: 'high', steepness: 'high' } },
  { name: '破伞', star: '破军', desc: '破碎如破伞，主倾覆', metrics: { topFlat: 'high', asymmetry: 'high' } },
  { name: '裂旗', star: '破军', desc: '斜裂如裂旗，主战伤', metrics: { asymmetry: 'high' } },
  { name: '斜罟', star: '破军', desc: '斜如破网罟，主散乱', metrics: { asymmetry: 'high' } },
  { name: '拖枪', star: '破军', desc: '尖斜拖尾如拖枪，主军刑', metrics: { asymmetry: 'high', steepness: 'high' } },
  { name: '断梁', star: '破军', desc: '横断如断梁，主中折', metrics: { topFlat: 'low', asymmetry: 'high' } },
  { name: '折剑', star: '破军', desc: '尖折如断剑，主武挫', metrics: { topFlat: 'high', asymmetry: 'high' } },
  { name: '坠石', star: '破军', desc: '散碎如坠石，主崩损', metrics: { topFlat: 'high', asymmetry: 'high', relHeight: 'low' } },
  // 左辅（土）九变：低圆如幞头之变
  { name: '幞头', star: '左辅', desc: '低圆如幞头帽，护卫贵器', metrics: { topFlat: 'low', relHeight: 'low', asymmetry: 'low' } },
  { name: '包巾', star: '左辅', desc: '低圆如包巾，主护从', metrics: { topFlat: 'low', relHeight: 'low' } },
  { name: '玉印', star: '左辅', desc: '低平方正如玉印，主印信之贵', metrics: { topFlat: 'low', relHeight: 'low' } },
  { name: '案台', star: '左辅', desc: '低平如案台，主案前贵', metrics: { topFlat: 'low', relHeight: 'low', asymmetry: 'low' } },
  { name: '平几辅', star: '左辅', desc: '低平如几，辅弼主簿之贵', metrics: { topFlat: 'low', relHeight: 'low' } },
  { name: '印台', star: '左辅', desc: '低平方如印台，主掌印', metrics: { topFlat: 'low', relHeight: 'low' } },
  { name: '包袱', star: '左辅', desc: '低圆如包袱，主随行货财', metrics: { relHeight: 'low', asymmetry: 'low' } },
  { name: '书笈', star: '左辅', desc: '低方如书笈，主文随', metrics: { topFlat: 'low', relHeight: 'low' } },
  { name: '玉几', star: '左辅', desc: '低平如玉几，主贵侍', metrics: { topFlat: 'low', relHeight: 'low' } },
  // 右弼（水）九变：隐曜无峰之变
  { name: '隐曜', star: '右弼', desc: '隐曜无峰、脉隐平地，善藏', metrics: { relHeight: 'low', steepness: 'low' } },
  { name: '无峰', star: '右弼', desc: '无峰无突、平地行脉', metrics: { relHeight: 'low' } },
  { name: '平坡', star: '右弼', desc: '低平缓坡如履，主平顺', metrics: { relHeight: 'low', steepness: 'low' } },
  { name: '拖尾', star: '右弼', desc: '隐脉拖尾于后，主余荫', metrics: { relHeight: 'low' } },
  { name: '眠弓', star: '右弼', desc: '隐伏如眠弓，主藏锋', metrics: { relHeight: 'low', steepness: 'low' } },
  { name: '潜踪', star: '右弼', desc: '踪迹潜隐不可见，主隐贵', metrics: { relHeight: 'low' } },
  { name: '伏地', star: '右弼', desc: '伏地隐行如潜龙，主潜发', metrics: { relHeight: 'low', steepness: 'low' } },
  { name: '绵延', star: '右弼', desc: '隐脉绵延不断，主绵长', metrics: { relHeight: 'low' } },
  { name: '藏形', star: '右弼', desc: '藏形于地、外无峰影，主善藏', metrics: { relHeight: 'low' } },
];

/** 九星 → 五行映射（与 nine_star_peaks.STAR_META 同源） */
export const NINE_STAR_WUXING: Record<string, '金' | '木' | '水' | '火' | '土'> = {
  贪狼: '木', 巨门: '土', 禄存: '土', 文曲: '水', 廉贞: '火',
  武曲: '金', 破军: '金', 左辅: '土', 右弼: '水',
};

/** 吉凶（吉星：贪巨武辅弼；凶星：破禄廉文） */
export const NINE_STAR_AUSPICIOUS: Record<string, boolean> = {
  贪狼: true, 巨门: true, 禄存: false, 文曲: false, 廉贞: false,
  武曲: true, 破军: false, 左辅: true, 右弼: true,
};

/** 取某星的九变体列表（供报告/面板展示） */
export function getStarVariants(star: string): StarVariant[] {
  return VARIANTS.filter(v => v.star === star);
}

/** 全部 81 变体（校验用途：断言九星 × 九变 = 81） */
export function getAllVariants(): StarVariant[] {
  return VARIANTS.slice();
}

/** 指标档位判定（峰形实测值 → 档位；相对量以九星分类产出为准） */
function bucket(value: number | undefined, hiThreshold: number, loThreshold: number): 'high' | 'low' | undefined {
  if (value == null) return undefined;
  if (value >= hiThreshold) return 'high';
  if (value <= loThreshold) return 'low';
  return undefined;
}

/**
 * 81 变体匹配：在所属九星的九变中，按形态指标档位与变体期望的吻合数取最优。
 * @param star    九星名（classifyNineStarPeak 产出）
 * @param metrics 峰形实测指标（topFlat/steepness/asymmetry/relHeight）
 * @returns 变体名；无吻合（或指标缺失）时 undefined
 */
export function matchStarVariant(
  star: string,
  metrics: Pick<NineStarPeak, 'topFlat' | 'steepness' | 'asymmetry' | 'relHeight'>,
): string | undefined {
  const candidates = getStarVariants(star);
  if (candidates.length === 0) return undefined;
  const actual: Record<'topFlat' | 'steepness' | 'asymmetry' | 'relHeight', 'high' | 'low' | undefined> = {
    topFlat: bucket(metrics.topFlat, 0.6, 0.35),
    steepness: bucket(metrics.steepness, 0.3, 0.12),
    asymmetry: bucket(metrics.asymmetry, 0.55, 0.3),
    relHeight: bucket(metrics.relHeight, 40, 15),
  };
  let best: { name: string; score: number } | undefined;
  for (const v of candidates) {
    let score = 0;
    let constraint = 0;
    (Object.keys(v.metrics) as Array<keyof StarVariant['metrics']>).forEach(k => {
      const expect = v.metrics[k];
      if (!expect || !actual[k]) return;
      constraint++;
      if (actual[k] === expect) score++;
    });
    // 有约束且至少命中一项才采信，命中越多分越高
    if (constraint === 0) continue;
    if (!best || score > best.score) best = { name: v.name, score };
  }
  return best && best.score > 0 ? best.name : undefined;
}

/**
 * 五星峰形分类（《雪心赋》"金圆木直水波火尖土方"，独立于九星的几何判定）：
 * - 木：尖长挺拔（顶尖陡、坡度大）
 * - 火：尖耸带裂（顶尖、破碎）
 * - 金：圆润饱满（圆顶中坡、对称）
 * - 土：方正端稳（顶平、对称）
 * - 水：波折低缓（低矮、波折或绵延）
 * @returns { wuxing, desc }；峰顶高程无效返回 null
 */
export function classifyWuxingPeak(
  dem: DEMGrid,
  peakGrid: [number, number],
): { wuxing: '金' | '木' | '水' | '火' | '土'; desc: string } | null {
  // 独立于九星的峰形几何采样（近圈看顶形、远圈看体势），保证五星/九星互为印证不打架
  const [pc, pr] = peakGrid;
  const peakElev = getElevation(dem, pc, pr);
  if (isNaN(peakElev)) return null;

  const DIRS: Array<[number, number]> = [
    [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1],
  ];
  const nearStep = 2;
  const farStep = 5;
  const nearDiffs: number[] = [];
  const farDiffs: number[] = [];
  for (const [dc, dr] of DIRS) {
    const en = getElevation(dem, pc + dc * nearStep, pr + dr * nearStep);
    const ef = getElevation(dem, pc + dc * farStep, pr + dr * farStep);
    nearDiffs.push(isNaN(en) ? 0 : peakElev - en);
    farDiffs.push(isNaN(ef) ? 0 : peakElev - ef);
  }
  const avg = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
  const nearAvg = avg(nearDiffs);
  const farAvg = avg(farDiffs);
  const farMax = Math.max(...farDiffs);
  const farMin = Math.min(...farDiffs);
  const relHeight = farAvg;
  const topFlat = farAvg > 1 ? nearAvg / farAvg : 0;
  const steepness = farAvg / (farStep * dem.resolution);
  const asymmetry = farMax > 1 ? (farMax - farMin) / farMax : 0;
  let jump = 0;
  for (let i = 0; i < farDiffs.length; i++) {
    jump += Math.abs(farDiffs[i] - farDiffs[(i + 1) % farDiffs.length]);
  }
  const raggedness = farAvg > 1 ? jump / farDiffs.length / farAvg : 0;

  let wuxing: '金' | '木' | '水' | '火' | '土';
  let desc: string;
  if (relHeight < 8) {
    wuxing = '水'; desc = '低矮隐伏如水形（右弼之属），主平顺绵长';
  } else if (topFlat > 0.6 && steepness > 0.2 && raggedness < 0.75) {
    wuxing = '木'; desc = '顶尖坡陡如木形（贪狼之属），主文贵发秀';
  } else if (steepness > 0.45 && raggedness > 0.55) {
    wuxing = '火'; desc = '尖耸带裂如火形（廉贞之属），作祖为权星';
  } else if (asymmetry > 0.55 || raggedness > 0.75) {
    wuxing = '金'; desc = '破碎尖斜如金形之变（破军之属），主刑煞';
  } else if (topFlat < 0.35 && asymmetry < 0.55 && relHeight > 15) {
    wuxing = '土'; desc = '顶平方正如土形（巨门之属），主财禄端重';
  } else if (asymmetry > 0.45) {
    wuxing = '土'; desc = '顶圆脚拖如土形之变（禄存之属），形浊而厚';
  } else {
    wuxing = '金'; desc = '圆顶饱满如金形（武曲之属），主富且贵';
  }
  return { wuxing, desc };
}
