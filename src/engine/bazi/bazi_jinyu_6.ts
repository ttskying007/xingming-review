/**
 * B3069 三命通会·金玉赋批六（收官后补遗 4 判，B2125/B2127/B2129/B2131/B2133 后）
 * 语证（现行坐标）：金玉赋段 @466798-468167——
 * ①@467470 附近「柱中若逢华葢遇二徳乃清贵之人」②「煞旺要天赦二徳呈祥」
 * ③「月令值食神健旺善饮食而姿质丰盈」④「财星入墓少许刑冲必发」（与 jinyu_2⑥「财星入墓必定刑妻」
 * 同 anchor 词异义两判：彼=妻宫刑妻定性/此=刑冲触发发财定性，并立注记）。
 * 判据（结构域，定性注记不评总分）：
 * ①华盖支在柱（SANHE_TABLE.huagai 年支/日支组复用单源）+天德或月德在柱（MONTH_GAN_TABLE 复用）→清贵定性
 * ②七杀透+（天赦日柱或天德/月德在柱）→逢凶化吉呈祥定性
 * ③月支藏干本气十神=食神+食神透干→善饮食姿质丰盈定性
 * ④财透+财五行墓支在柱+柱见刑冲（六冲 CLASH_MAP 或三刑对组）→发财定性
 * 查重定谳：食神制煞=patterns 已装不装；身旺无依（xuanji_fu X1）≈「日干月令俱强草茅隐逸」近象不装；
 * 中和为福/身旺何劳印绶=评分制语义句登记；岁运句群（岁运欺/大运岁君逢寿星/岁运并临损用神）=岁运域维持
 * （岁运并临 readings 断语域已有）；无格有财官/有格无财官=格局域方法论句登记；爵星旺=爵星表未考证登记。
 */
import { ZHI_CANG_GAN, getTenGod } from './bazi_engine.ts';
import { SANHE_TABLE, MONTH_GAN_TABLE } from './shensha_calc.ts';
import { CLASH_MAP } from '../constants.ts';
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Jinyu6Hit { rank: string; verdict: string; quote: string; }
export interface Jinyu6Report { hits: Jinyu6Hit[]; summary: string | null; }

const GAN_WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const WX_MU: Record<string, string> = { 火: '戌', 金: '丑', 木: '未', 水: '辰', 土: '辰' };
const SAN_XING_PAIRS: Array<[string, string]> = [['寅', '巳'], ['巳', '申'], ['丑', '戌'], ['戌', '未']];
// 天赦：春戊寅/夏甲午/秋戊申/冬甲子（shensha_calc TANSHE_MAP 同口径本地复表，B249 日柱组合先例）
const TANSHE_LOCAL: Record<string, string> = { 春: '戊寅', 夏: '甲午', 秋: '戊申', 冬: '甲子' };
// B4004：月支不在十二支内 ⇒ 空串（旧写法在三元链尾兜「冬」——非法月支会被当成冬季去查天赦）
const seasonOf = (mz: string): string => (['寅', '卯', '辰'].includes(mz) ? '春' : ['巳', '午', '未'].includes(mz) ? '夏' : ['申', '酉', '戌'].includes(mz) ? '秋' : ['亥', '子', '丑'].includes(mz) ? '冬' : '');

const Q_JY6_1 = '柱中若逢华盖遇二德乃清贵之人';
const Q_JY6_2 = '煞旺要天赦二德呈祥';
const Q_JY6_3 = '月令值食神健旺善饮食而姿质丰盈';
const Q_JY6_4 = '财星入墓少许刑冲必发';

/** 值命中：值含天干查柱天干、值含地支查柱地支（MONTH_GAN_TABLE 口径） */
function zhiHits(v: string | string[], gans: string[], zhis: string[]): boolean {
  const arr = Array.isArray(v) ? v : [v];
  for (const x of arr) {
    if (GAN_WX[x] !== undefined && gans.includes(x)) return true;
    if (!GAN_WX[x] && zhis.includes(x)) return true;
  }
  return false;
}

export function assessJinyu6(pillars: PillarLite[], dayGan: string): Jinyu6Report {
  const empty: Jinyu6Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const yZhi = pillars[0].zhi, mZhi = pillars[1].zhi, dZhi = pillars[2].zhi;
  const hits: Jinyu6Hit[] = [];

  // 华盖支（年支组/日支组双基准，shensha_calc 口径：申子辰→辰、寅午戌→戌、巳酉丑→丑、亥卯未→未）
  const huagaiSet = new Set<string>();
  for (const grp of ['申子辰', '寅午戌', '巳酉丑', '亥卯未']) {
    if (grp.includes(yZhi) || grp.includes(dZhi)) huagaiSet.add(SANHE_TABLE.huagai[grp[0]]);
  }
  const hasHuagai = zhis.some((z) => huagaiSet.has(z));
  // 天德/月德（月支查表）
  const td = MONTH_GAN_TABLE.tiande[mZhi];
  const yd = MONTH_GAN_TABLE.yuede[mZhi];
  const hasErde = (td !== undefined && zhiHits(td, gans, zhis)) || (yd !== undefined && zhiHits(yd, gans, zhis));
  // ①华盖逢二德
  if (hasHuagai && hasErde) {
    hits.push({ rank: '华盖逢二德', verdict: '柱见华盖（' + [...huagaiSet].join('/') + '）又得天德/月德——清贵之人定性', quote: Q_JY6_1 });
  }
  // ②煞旺天赦二德呈祥：七杀透+（天赦日柱或天德/月德在柱）
  const hasQisha = gans.some((g) => g !== dayGan && getTenGod(dayGan, g) === '七杀');
  const tianshe = gans[2] + zhis[2] === TANSHE_LOCAL[seasonOf(mZhi)];
  if (hasQisha && (tianshe || hasErde)) {
    hits.push({ rank: '煞旺天赦二德', verdict: '七杀透干' + (tianshe ? '且日柱天赦（' + TANSHE_LOCAL[seasonOf(mZhi)] + '）' : '且得天德/月德') + '——煞旺得赦呈祥定性', quote: Q_JY6_2 });
  }
  // ③月令食神健旺：月支藏干含食神（不限本气，寅中丙火同义）+食神透干
  const mCangAll = ZHI_CANG_GAN[mZhi] ?? [];
  const mShishen = mCangAll.find((cg) => getTenGod(dayGan, cg) === '食神');
  if (mShishen && gans.some((g) => getTenGod(dayGan, g) === '食神')) {
    hits.push({ rank: '月令食神健旺', verdict: '月令藏干食神（' + mZhi + '藏' + mShishen + '）又透干——善饮食姿质丰盈定性', quote: Q_JY6_3 });
  }
  // ④财星入墓刑冲必发：财透（我克者为财）+财墓支在柱+刑冲
  const dayWx = GAN_WX[dayGan];
  const caiWxTrue = dayWx === '木' ? '土' : dayWx === '土' ? '水' : dayWx === '水' ? '火' : dayWx === '火' ? '金' : '木';
  const hasCai = gans.some((g) => GAN_WX[g] === caiWxTrue);
  const muZhi = WX_MU[caiWxTrue];
  if (hasCai && muZhi && zhis.includes(muZhi)) {
    let hasXingChong = false;
    for (let i = 0; i < zhis.length; i++) {
      for (let j = i + 1; j < zhis.length; j++) {
        if (CLASH_MAP[zhis[i]] === zhis[j] || SAN_XING_PAIRS.some(([a, b]) => (zhis[i] === a && zhis[j] === b) || (zhis[i] === b && zhis[j] === a))) { hasXingChong = true; break; }
      }
      if (hasXingChong) break;
    }
    if (hasXingChong) {
      hits.push({ rank: '财墓刑冲必发', verdict: '财星（' + caiWxTrue + '）透干而入墓（' + muZhi + '），柱见刑冲——少许刑冲必发定性（与「财星入墓必定刑妻」同柱位异义两判并立）', quote: Q_JY6_4 });
    }
  }

  if (hits.length === 0) return empty;
  const summary = '金玉赋批六（定性注记不评总分）：华盖逢二德/煞旺天赦二德/月令食神健旺/财墓刑冲必发——金玉赋收官后补遗';
  return { hits, summary };
}
