/**
 * B3271：五行精纪卷卅三「鬼谷遗文」八限+灾位限 行运判读（注记级不评分）。
 *
 * 语源：docs/gj/txt/wuxing_jingji.txt @179026-179458（卷卅三末段；卷二 @4176-4195 重复收录，文字一致）：
 * 「【天官杀】三元到中庸之地，见贵逢合……君子将荣，庶人护安，百事吉。
 *  【得势限】三元俱到旺相地，四柱相承贵。
 *  【龟藏限】禄金入土干下，命金入土支下，身金入土纳音下者，则享暮年之优游，不利君子，利小人。盖子弱母胜也。
 *  【波浪限】金人到亥子岁运是也，木人在此大厄，飘泛如舟。
 *  【风雨限】运到三元衰绝处，气运小运又为禄鬼，故吉凶来去，迅若风雨。
 *  【布素限】行运到身旺相，支干死绝是也。若太岁小运扶助，虽入灾运，十年之间，亦有五年之吉，不致凶甚，故名布素限，或分前后五年，前吉则后凶，后吉则前凶。
 *  【失所限】三元俱值鬼，二运见三刑，併冲，四柱主本与行年不相承，作黄泉失所之人也。
 *  【破碎限】此非死限，只是主破资财，运气沐浴，更逢真鬼，如甲衰而有庚之类。
 *  灾位限：运到伏吟上，逢丧吊、白衣、飞廉、孤寡、岁刑克身者，定主灾厄。凡得此限，不利亲戚，主有丧服。（并鬼谷遗文）」
 *
 * 装机判据（「三元」概念以日干五行近似为主元，年柱纳音为禄元——简化口径逐条登记）：
 * - 得势限：大运支为日干五行长生/临官/帝旺（旺相地）。〔三元俱全简化为日主旺相〕
 * - 龟藏限：年柱纳音金（禄金）+大运干为土干（戊己）+大运支纳音土（禄金入土干下/身金入土纳音下粗判）。
 * - 波浪限：年柱纳音金+大运支亥/子（金人到亥子岁运）；年柱纳音木同支（木人在此大厄，飘泛如舟）。
 * - 风雨限：大运支为日干五行衰/病/死/绝（衰绝处）。〔「气运小运又为禄鬼」小运交互简化不判，登记〕
 * - 布素限：大运纳音五行==年柱纳音五行（身旺相）且大运支为日干五行死/绝（支干死绝）。
 * - 失所限：大运干克年干且大运支纳音克年柱纳音（三元俱值鬼粗判）。〔三刑併冲/行年不相承简化，登记〕
 * - 破碎限：运支为年干五行衰位/沐浴位（原文例「如甲衰而有庚」→甲遇庚运：甲木衰于丑）且大运干克年干（真鬼）。
 * - 灾位限：大运支==年支（伏吟上）且四柱见丧门（年支前二辰）/吊客（年支后二辰）。
 * - 天官杀限：泛象不装（「中庸之地/见贵逢合」无结构化判据——OCR 域诚实登记）。
 *
 * verdict 文案红线：不含「寿/夭」字；「大厄/黄泉失所」照录古籍义理改写为厄象措辞。
 * 注记级不评分（B2181/B2185/B2189/B2191/B2193/B2195/B3211/B3213 体例）。
 */

import { getTwelveChangsheng } from './bazi_engine.ts';
import { getNayin, getNayinElement } from './bazi_nayin.ts';
import { dayGanElement } from './bazi_dayun_xingdi.ts';

export interface XianyunBayinNote {
  /** 限名 */
  limit: string;
  /** 大运干支 */
  ganZhi: string;
  verdict: string;
  quote: string;
}

/** 五行→克我之五行（KE_MAP[X]=克 X 者；木被金克） */
const KE_MAP: Record<string, string> = { 木: '金', 金: '火', 土: '木', 水: '土', 火: '水' };
/** 五行→克我之干组（真鬼干） */
const GHOST_GANS: Record<string, string[]> = {
  木: ['庚', '辛'], 金: ['丙', '丁'], 土: ['甲', '乙'], 水: ['戊', '己'], 火: ['壬', '癸'],
};
const GANS_WUXING: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};
const WANG_XIANG = ['长生', '临官', '帝旺'];
const SHUAI_JUE = ['衰', '病', '死', '绝'];

const Q = {
  deshi: '三元俱到旺相地，四柱相承贵',
  guicang: '禄金入土干下，命金入土支下，身金入土纳音下者，则享暮年之优游',
  bolang: '金人到亥子岁运是也，木人在此大厄，飘泛如舟',
  fengyu: '运到三元衰绝处，气运小运又为禄鬼，故吉凶来去，迅若风雨',
  busu: '行运到身旺相，支干死绝是也……十年之间，亦有五年之吉，不致凶甚',
  shisuo: '三元俱值鬼，二运见三刑，併冲，四柱主本与行年不相承',
  posui: '此非死限，只是主破资财，运气沐浴，更逢真鬼，如甲衰而有庚之类',
  zaizwei: '运到伏吟上，逢丧吊、白衣、飞廉、孤寡、岁刑克身者，定主灾厄',
} as const;

/** 逐大运八限判定：命中即出注记（一运可多条，命中原义并列） */
export function assessXianyunBayin(
  input: { dayunGZ: string; yearGZ: string; dayGan: string; pillarZhis: string[] },
): XianyunBayinNote[] {
  const { dayunGZ, yearGZ, dayGan, pillarZhis } = input;
  if (!dayunGZ || dayunGZ.length < 2 || !yearGZ || yearGZ.length < 2) return [];
  const notes: XianyunBayinNote[] = [];
  const dyGan = dayunGZ[0];
  const dyZhi = dayunGZ[1];
  const yrGan = yearGZ[0];
  const yrZhi = yearGZ[1];

  const dayEl = dayGanElement(dayGan);
  const stage = dayEl ? getTwelveChangsheng(dayGan, dyZhi) : '平';
  const dyNayinEl = getNayinElement(getNayin(dayunGZ));
  const yrNayinEl = getNayinElement(getNayin(yearGZ));
  const yrEl = GANS_WUXING[yrGan] ?? '';

  // 得势限：日主旺相地
  if (dayEl && WANG_XIANG.includes(stage)) {
    notes.push({ limit: '得势限', ganZhi: dayunGZ, verdict: '三元到旺相地：君子将荣，百事吉（得势限·鬼谷遗文）', quote: Q.deshi });
  }
  // 龟藏限：年柱纳音金+大运土干+大运支纳音土
  if (yrNayinEl === '金' && ['戊', '己'].includes(dyGan) && dyNayinEl === '土') {
    notes.push({ limit: '龟藏限', ganZhi: dayunGZ, verdict: '禄金入土，享暮年之优游，不利君子利小人（龟藏限·鬼谷遗文）', quote: Q.guicang });
  }
  // 波浪限：金人/木人到亥子岁运
  if (['亥', '子'].includes(dyZhi) && (yrNayinEl === '金' || yrNayinEl === '木')) {
    const tag = yrNayinEl === '木' ? '木人在此大厄，飘泛如舟' : '金人飘泛如舟之厄';
    notes.push({ limit: '波浪限', ganZhi: dayunGZ, verdict: `${tag}（波浪限·鬼谷遗文）`, quote: Q.bolang });
  }
  // 风雨限：日主衰绝处（小运禄鬼交互简化登记）
  if (dayEl && SHUAI_JUE.includes(stage)) {
    notes.push({ limit: '风雨限', ganZhi: dayunGZ, verdict: '运到衰绝处，吉凶来去迅若风雨（风雨限·鬼谷遗文；小运禄鬼交互简化未判）', quote: Q.fengyu });
  }
  // 布素限：大运纳音==年柱纳音（身旺相）+大运支为日主死绝
  if (dayEl && dyNayinEl && dyNayinEl === yrNayinEl && ['死', '绝'].includes(stage)) {
    notes.push({ limit: '布素限', ganZhi: dayunGZ, verdict: '身旺相而支干死绝：十年之间亦有五年之吉，不致凶甚（布素限·鬼谷遗文）', quote: Q.busu });
  }
  // 失所限：运干克年干+运支纳音克年柱纳音（三元俱值鬼粗判）
  const dyKeYr = dyNayinEl && yrNayinEl && KE_MAP[yrNayinEl] === dyNayinEl;
  if (yrEl && GHOST_GANS[yrEl]?.includes(dyGan) && dyKeYr) {
    notes.push({ limit: '失所限', ganZhi: dayunGZ, verdict: '三元俱值鬼：主本与行年不相承，黄泉失所之厄（失所限·鬼谷遗文；三刑併冲简化未判）', quote: Q.shisuo });
  }
  // 破碎限：运支为年干五行衰/沐浴位+运干克年干（真鬼，如甲衰而有庚）
  const yrStage = yrEl ? getTwelveChangsheng(yrGan, dyZhi) : '平';
  if (['衰', '沐浴'].includes(yrStage) && GHOST_GANS[yrEl]?.includes(dyGan)) {
    notes.push({ limit: '破碎限', ganZhi: dayunGZ, verdict: '运气沐浴更逢真鬼：非死限，主破资财（破碎限·鬼谷遗文）', quote: Q.posui });
  }
  // 灰位限（灾位限）：运支==年支（伏吟上）+四柱见丧门（年支前二）/吊客（年支后二）
  const DIZHI12 = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  const yi = DIZHI12.indexOf(yrZhi);
  const sangmen = DIZHI12[(yi + 2) % 12];
  const diaoke = DIZHI12[(yi - 2 + 12) % 12];
  if (dyZhi === yrZhi && pillarZhis.includes(sangmen)) {
    notes.push({ limit: '灾位限', ganZhi: dayunGZ, verdict: '运到伏吟上逢丧门：定主灾厄丧服，不利亲戚（灾位限·鬼谷遗文）', quote: Q.zaizwei });
  } else if (dyZhi === yrZhi && pillarZhis.includes(diaoke)) {
    notes.push({ limit: '灾位限', ganZhi: dayunGZ, verdict: '运到伏吟上逢吊客：定主灾厄丧服，不利亲戚（灾位限·鬼谷遗文）', quote: Q.zaizwei });
  }
  return notes;
}
