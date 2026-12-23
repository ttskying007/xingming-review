/**
 * B3127 三命通会·惊神论批六（咸池华盖月时相犯 1 判）
 * 语证：sanming_tonghui.txt @459849 段（惊神论）——「咸池华葢月时相犯主伶仃」
 *   （语料「葢」异体；判文注记「葢=盖」）。
 * 判据口径：年支起咸池（三合旺位=桃花位）与华盖（三合墓位），月支与时支「相犯」=
 *   月、时两柱均命中咸池或华盖之一（两支各现其一即犯；双支同现同位=加倍面不细分，
 *   verdict 单条注记）。单支犯不成相犯（负例）。
 * 查重：咸池（桃花）/华盖单神煞=shensha_calc SANHE_TABLE 已装主链（B564 对拍）；
 *   「月时双犯」复合面此前未装（B3125 诚实登记、本批闭环）。
 * 简化口径注记：起位只取年支（B2157 同款；日支起歧义不评）；刑冲破害交叉面不展开。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Jingshen6Hit { rank: string; verdict: string; quote: string; }
export interface Jingshen6Report { hits: Jingshen6Hit[]; summary: string | null; }

/** 三合局表——与 shensha_calc SANHE_TABLE 同源（桃花=咸池） */
const XIANCHI: Record<string, string> = { 申: '酉', 寅: '卯', 巳: '午', 亥: '子' };
const HUAGAI: Record<string, string> = { 申: '辰', 寅: '戌', 巳: '丑', 亥: '未' };
/** 组首支归位（辰→申子辰、戌→寅午戌、丑→巳酉丑、未→亥卯未） */
const GROUP_OF: Record<string, string> = { 酉: '申', 卯: '寅', 午: '巳', 子: '亥', 辰: '申', 戌: '寅', 丑: '巳', 未: '亥' };

export function assessJingshen6(pillars: PillarLite[], yearZhi: string): Jingshen6Report {
  const empty: Jingshen6Report = { hits: [], summary: null };
  if (pillars.length < 4 || !yearZhi) return empty;
  const hits: Jingshen6Hit[] = [];
  const x1 = XIANCHI[yearZhi], w1 = HUAGAI[yearZhi];
  if (!x1 || !w1) return empty;
  const yue = pillars[1].zhi, shi = pillars[3].zhi;
  const FAN = new Set([x1, w1]);
  // 月时相犯：月支与时支均 ∈ {咸池, 华盖}
  if (FAN.has(yue) && FAN.has(shi)) {
    hits.push({
      rank: '咸池华盖月时相犯',
      verdict: `年支起咸池（${x1}）华盖（${w1}），月支${yue}、时支${shi}相犯（葢=盖）——主伶仃（孤克面，起位只取年支注记）`,
      quote: '咸池华葢月时相犯主伶仃',
    });
  }
  const summary = hits.length > 0 ? '惊神论批六命中 ' + hits.length + ' 条（B3127 简化口径）' : null;
  return { hits, summary };
}
