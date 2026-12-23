/**
 * 紫微行限古籍通则同步模块（B302）
 *
 * 将《紫微斗数全书》第350/352/353/355 篇行限总论接线至大限/流年批算展示：
 *   - 第350篇 论大限十年祸福何如（大限吉凶总纲、并夹、倒限、寿星可解）
 *   - 第352篇 论行限分南北斗和流年太岁吉凶（南北斗应期、太岁三方对照）
 *   - 第353篇 论羊陀迭并、七杀重逢、阴骘延寿（迭并/重逢定义与可解条件）
 *   - 第355篇 论大小二限星辰过十二宫遇十二支人所忌诀（十二支生年忌诀+五行局宫歌）
 *
 * 数据源：ziwei_passages.ts zw_xx_001-022（verified_original 直录）。
 * 全部为原文直录通则（无 rule 计分，红线 5），仅作展示性断语：命中条件按原文
 * 逐字映射（如子年忌寅申、辰戌天罗地网），不做任何跨条推演或扩展。
 *
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import ziweiPassages from '../classics/ziwei_passages.ts';
import type { ZiweiChart } from '../ziwei/ziwei_engine.ts';

/** 行限通则条目（原文直录 + 适用范围说明） */
export interface XingxianPassage {
  id: string;
  /** 篇章名 */
  chapter: string;
  /** 原文 */
  text: string;
  /** 编辑注记（形讹照录/断语适用范围说明） */
  interp?: string;
}

/** 十二支生年忌诀（第355篇歌诀+释文，按生年地支索引 0-11） */
const ZHI_JIJUE_IDS: Record<number, string[]> = {
  0: ['zw_xx_013'],                    // 子：忌寅申岁限、忌子午冲
  1: ['zw_xx_014'],                    // 丑：忌午丑岁限
  2: ['zw_xx_015'],                    // 寅：忌巳亥岁限
  3: ['zw_xx_015'],                    // 卯：忌巳亥岁限
  4: ['zw_xx_016'],                    // 辰：伏吟忌辰限（天罗）忌戌（地网）
  5: ['zw_xx_016'],                    // 巳：忌伏吟（本身临）
  6: ['zw_xx_013'],                    // 午：忌子午冲（附丑午生人条互参）
  7: ['zw_xx_014', 'zw_xx_018'],       // 未：忌午丑岁限；未生人忌酉亥岁限
  8: ['zw_xx_017'],                    // 申：忌火铃二星、忌寅年冲
  9: ['zw_xx_020'],                    // 酉：忌羊陀、忌卯宫限/卯年冲
  10: ['zw_xx_019'],                   // 戌：忌羊陀、忌辰（天罗）戌（地网）
  11: ['zw_xx_019'],                   // 亥：忌羊陀
};

/** 五行局数 → 五行（2水 3木 4金 5土 6火） */
const JU_WUXING: Record<number, string> = {
  2: '水', 3: '木', 4: '金', 5: '土', 6: '火',
};

function pick(id: string): XingxianPassage | null {
  const e = ziweiPassages.find((p) => p.id === id);
  if (!e) return null;
  return { id: e.id, chapter: e.chapter ?? '', text: e.text, interp: e.interpretation };
}

function pickAll(ids: string[]): XingxianPassage[] {
  return ids.map(pick).filter((x): x is XingxianPassage => x !== null);
}

/**
 * 大限吉凶总纲（第350篇）：任何大限详批均可引用的总则条文。
 * 按大限宫星情分层引用：吉星庙旺无煞 / 煞星为伴 / 陷地凶凑。
 */
export function getDayunGeneralPassages(report: {
  majorStars: string[];
  evilStars: string[];
  score: number;
}): XingxianPassage[] {
  const out: XingxianPassage[] = [];
  const hasSha = report.evilStars.length > 0;
  const hasJi = report.majorStars.length > 0;
  // 总纲两句始终给出（吉凶两层）
  out.push(...pickAll(['zw_xx_001', 'zw_xx_002']));
  // 煞重时补凶凑+并夹+可解
  if (hasSha) out.push(...pickAll(['zw_xx_005', 'zw_xx_006']));
  // 吉众无煞补昌曲断
  if (hasJi && !hasSha) {
    const f = pick('zw_xx_004');
    if (f) out.push(f);
  }
  // 去重
  const seen = new Set<string>();
  return out.filter((p) => (seen.has(p.id) ? false : (seen.add(p.id), true)));
}

/**
 * 生年忌诀（第355篇）：按命主生年地支给出专属忌限条文。
 */
export function getBirthYearJijue(chart: ZiweiChart): XingxianPassage[] {
  const yzhi = chart.birthYearZhiIndex;
  if (yzhi == null || yzhi < 0 || yzhi > 11) return [];
  return pickAll(ZHI_JIJUE_IDS[yzhi] ?? []);
}

/**
 * 五行局宫歌（第355篇末）：按命主五行局给出行限受克宫位歌诀。
 */
export function getWuxingJuGonge(chart: ZiweiChart): XingxianPassage | null {
  const wx = JU_WUXING[chart.wuxingJu];
  if (!wx) return null;
  // 立命行限宫歌按五行取用，全部五行共用同一歌诀，附注本命局五行
  const e = pick('zw_xx_022');
  if (!e) return null;
  return { ...e, interp: `本命${wx}局（五行局数 ${chart.wuxingJu}）。${e.interp ?? ''}` };
}

/**
 * 羊陀迭并/七杀重逢提示（第353篇）：大限宫见擎羊/陀罗（evilStars）或七杀（主星）时引用。
 */
export function getYangtuoQishaPassages(report: {
  majorStars: string[];
  evilStars: string[];
}): XingxianPassage[] {
  const hasYangtuo = report.evilStars.some((s) => s.includes('擎羊') || s.includes('陀罗'));
  const hasQisha = report.majorStars.some((s) => s.includes('七杀'));
  if (!hasYangtuo && !hasQisha) return [];
  const out: XingxianPassage[] = [];
  if (hasYangtuo) out.push(pick('zw_xx_010')!);
  if (hasQisha) out.push(pick('zw_xx_011')!);
  if (out.length > 0) out.push(pick('zw_xx_012')!); // 阴骘延寿可解
  return out.filter((p) => p !== undefined);
}

/**
 * 一步式：大限页签行限通则汇总（供 ZiweiDayunTab 引用）。
 * 顺序：生年忌诀 → 大限总纲 → 羊陀七杀 → 五行局宫歌。
 */
export function getXingxianTongze(
  chart: ZiweiChart,
  report: { majorStars: string[]; evilStars: string[]; score: number },
): XingxianPassage[] {
  const out = [
    ...getBirthYearJijue(chart),
    ...getDayunGeneralPassages(report),
    ...getYangtuoQishaPassages(report),
  ];
  const gonge = getWuxingJuGonge(chart);
  if (gonge) out.push(gonge);
  return out;
}
