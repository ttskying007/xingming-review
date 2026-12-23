/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 皇极经世 · 元会运世体系
 * 基于邵雍《皇极经世书》宇宙纪年推演
 *
 * 换算关系：
 *   1元 = 12会 = 360运 = 4320世 = 129600年
 *   1会 = 30运 = 360世 = 10800年
 *   1运 = 12世 = 360年
 *   1世 = 30年
 *
 * 十二消息卦对应十二会：
 *   会1(子)=复  会2(丑)=临  会3(寅)=泰  会4(卯)=大壮
 *   会5(辰)=夬  会6(巳)=乾  会7(午)=姤  会8(未)=遁
 *   会9(申)=否  会10(酉)=观 会11(戌)=剥 会12(亥)=坤
 */

import {
  HEXAGRAMS,
  HEXAGRAM_MAP,
  type HexagramData,
} from './huangji_hexagrams.ts';
import {
  deriveChangedHexagram,
  SHENG,
  KE,
} from './huangji_utils.ts';

// ═══════════════════════════════════════════
// 类型声明
// ═══════════════════════════════════════════

/** 宇宙纪年位置 */
export interface CosmicCycle {
  yuan: number;       // 元（当前所在元序号，从1起）
  hui: number;       // 会（1-12）
  yun: number;       // 运（1-360，元内全局序号）
  shi: number;       // 世（1-4320，元内全局序号）
  yunInHui: number;  // 会内运序（1-30）
  shiInYun: number;  // 运内世序（1-12）
  yearInShi: number; // 世内年序（1-30）
}

/** 世运卦推导结果 */
export interface WorldHexagramResult {
  huiGuaName: string;     // 会卦（消息卦）
  yunGuaName: string;     // 运卦
  shiGuaName: string;     // 世卦
  huiZhengGuaName: string; // 会正卦（正卦主宰）
  huiGua: HexagramData;
  yunGua: HexagramData;
  shiGua: HexagramData;
}

/** 世界运势评分 */
export interface WorldFortuneResult {
  cycle: CosmicCycle;
  hexagrams: WorldHexagramResult;
  worldFortune: number;       // 天运分（0-100）
  huiFortune: number;         // 会运分
  yunFortune: number;         // 运运分
  shiFortune: number;         // 世运分
  description: string;        // 运势描述
}

/** 个人命卦与天运交互评分 */
export interface PersonalWorldInteraction {
  personalGua: string;
  worldGua: string;
  interactionScore: number;   // 交互分（0-100）
  elementRelation: string;    // 五行关系
  synergyLevel: number;       // 协同等级（1-10）
  combinedFortune: number;    // 个人+天运叠加分
  description: string;
}

/** 大运世运叠加结果 */
export interface DayunWorldOverlay {
  dayunGua: string;
  worldShiGua: string;
  overlayScore: number;       // 叠加分（0-100）
  elementInteraction: string;
  description: string;
}

// ═══════════════════════════════════════════
// 常量
// ═══════════════════════════════════════════

/** 元长（年） */
const YUAN_YEARS = 129600;
/** 会长（年） */
const HUI_YEARS = 10800;
/** 运长（年） */
const YUN_YEARS = 360;
/** 世长（年） */
const SHI_YEARS = 30;

/**
 * 皇极经世纪元基准年
 * 当前元（第1元）的起始年，取67017 BC（天文年编号 -67016）
 * 此值使当前（2025年）落在第7会（午会·姤卦），与邵雍体系吻合
 */
const EPOCH_START_YEAR = -67017;

/** 十二消息卦（辟卦）名称，按会序1-12排列 */
const XIAOXI_GUA_NAMES: string[] = [
  '复', '临', '泰', '大壮', '夬', '乾',
  '姤', '遁', '否', '观', '剥', '坤',
];

/**
 * 午会5正卦主宰期
 * 午会起始年 = EPOCH_START_YEAR + 6 * HUI_YEARS = -2217
 * 每正卦主宰 10800/5 = 2160年（实际约432年×5）
 */
const WU_HUI_ZHENG_GUA: { startYear: number; endYear: number; gua: string }[] = (() => {
  const wuStart = EPOCH_START_YEAR + 6 * HUI_YEARS; // -2217
  const span = Math.ceil(HUI_YEARS / 5); // 2160年/正卦
  const names = ['姤', '大过', '鼎', '恒', '巽'];
  return names.map((gua, i) => ({
    startYear: wuStart + i * span,
    endYear: wuStart + (i + 1) * span - 1,
    gua,
  }));
})();

/**
 * 十二会正卦表（方圆图60卦序，多源交叉验证）
 * 每会5个正卦，每正卦主宰2160年
 * 正卦由会消息卦的五爻变系统推导，与先天方圆图60卦序一致
 */
const HUI_ZHENG_GUA_NAMES: Record<number, string[]> = {
  1:  ['复', '颐', '屯', '益', '震'],          // 子会
  2:  ['噬嗑', '随', '无妄', '明夷', '贲'],    // 丑会
  3:  ['既济', '家人', '丰', '革', '同人'],     // 寅会
  4:  ['临', '损', '节', '中孚', '归妹'],       // 卯会
  5:  ['睽', '兑', '履', '泰', '大畜'],         // 辰会
  6:  ['需', '小畜', '大壮', '大有', '夬'],     // 巳会
  7:  ['姤', '大过', '鼎', '恒', '巽'],          // 午会（与 WU_HUI_ZHENG_GUA 一致）
  8:  ['井', '蛊', '升', '讼', '困'],            // 未会
  9:  ['未济', '解', '涣', '蒙', '师'],          // 申会
  10: ['遁', '咸', '旅', '小过', '渐'],          // 酉会
  11: ['蹇', '艮', '谦', '否', '萃'],            // 戌会
  12: ['晋', '豫', '观', '比', '剥'],            // 亥会
};

/** 十二消息卦对应的地支 */
const HUI_DIZHI: string[] = [
  '子', '丑', '寅', '卯', '辰', '巳',
  '午', '未', '申', '酉', '戌', '亥',
];

/** 十二消息卦的运势倾向（吉凶描述） */
const XIAOXI_FORTUNE: Record<string, string> = {
  '复': '一阳来复，万物萌生，否极泰来之象',
  '临': '二阳浸长，渐次通达，威临天下之象',
  '泰': '三阳开泰，阴阳和合，天地交泰之象',
  '大壮': '四阳盛壮，刚健有力，雷天大壮之象',
  '夬': '五阳决阴，刚决柔断，果决奋进之象',
  '乾': '六阳纯乾，天行刚健，元亨利贞之象',
  '姤': '一阴初生，阴气渐长，邂逅相遇之象',
  '遁': '二阴浸长，阳渐退避，隐遁保身之象',
  '否': '三阴成否，天地不交，闭塞不通之象',
  '观': '四阴观仰，阳德式微，观察审视之象',
  '剥': '五阴剥阳，阳气将尽，剥落衰败之象',
  '坤': '六阴纯坤，阴极阳生，厚德载物之象',
};

// SHENG / KE 五行生克常量统一从 huangji_utils 导入
// TRIGRAM_LINES / LINES_TO_TRIGRAM / deriveChangedHexagram 统一从 huangji_utils 导入

// ═══════════════════════════════════════════
// 核心算法
// ═══════════════════════════════════════════

/**
 * 根据公历年精确定位元/会/运/世
 * @param year 公历年份（可为负数，表BC）
 * @returns CosmicCycle 宇宙纪年位置
 */
export function locateCosmicPosition(year: number): CosmicCycle {
  const offset = year - EPOCH_START_YEAR; // 距元始的年数
  const safeOffset = offset >= 0 ? offset : offset + YUAN_YEARS * Math.ceil(Math.abs(offset) / YUAN_YEARS);

  const yuan = Math.floor(safeOffset / YUAN_YEARS) + 1;
  const remainAfterYuan = safeOffset % YUAN_YEARS;

  const hui = Math.floor(remainAfterYuan / HUI_YEARS) + 1;          // 1-12
  const remainAfterHui = remainAfterYuan % HUI_YEARS;

  const yunInHui = Math.floor(remainAfterHui / YUN_YEARS) + 1;      // 会内运序 1-30
  const yun = (hui - 1) * 30 + yunInHui;                              // 元内全局运序 1-360
  const remainAfterYun = remainAfterHui % YUN_YEARS;

  // B157 误判修正（2026-09-03）：原实现 shi 与 shiInYun 同式（运内世序 1-12），
  // 违反 CosmicCycle.shi 注释契约（元内全局世序 1-4320，four_system_complement3 测试
  // 亦按此断言）。改为由元内偏移直接计算全局世序；原运内值由 shiInYun 提供。
  // 心易发微历史锚点（黄帝世2145/禹八年世2161/洪武十七年世2281）验证通过。
  const shi = Math.floor(remainAfterYuan / SHI_YEARS) + 1;         // 元内全局世序 1-4320
  const shiInYun = Math.floor(remainAfterYun / SHI_YEARS) + 1;     // 运内世序 1-12
  const yearInShi = (remainAfterYun % SHI_YEARS) + 1;              // 世内年序 1-30

  return { yuan, hui, yun, shi, yunInHui, shiInYun, yearInShi };
}

/**
 * 获取会正卦（正卦主宰）
 * 所有12会统一使用 HUI_ZHENG_GUA_NAMES + 年份范围查找
 * 每正卦主宰 10800/5 = 2160年
 * @param year 公历年份
 * @param hui 会序号 (1-12)
 * @returns 正卦卦名
 */
export function getHuiZhengGua(year: number, hui: number): string {
  const guaList = HUI_ZHENG_GUA_NAMES[hui] || HUI_ZHENG_GUA_NAMES[7]!;
  const huiStart = EPOCH_START_YEAR + (hui - 1) * HUI_YEARS;
  const span = Math.ceil(HUI_YEARS / 5); // 2160年/正卦
  const offset = year - huiStart;
  if (offset < 0) return guaList[0]!;
  const idx = Math.max(0, Math.min(4, Math.floor(offset / span)));
  return guaList[idx] || guaList[0]!;
}

export function deriveWorldHexagrams(cycle: CosmicCycle): WorldHexagramResult {
  // 会卦：十二消息卦
  const huiGuaName = XIAOXI_GUA_NAMES[(cycle.hui - 1) % 12];
  const huiGua = HEXAGRAM_MAP[huiGuaName] || HEXAGRAMS[0];

  // 会正卦：当前主宰正卦
  const approxYear = EPOCH_START_YEAR + (cycle.yuan - 1) * YUAN_YEARS
    + (cycle.hui - 1) * HUI_YEARS + (cycle.yunInHui - 1) * YUN_YEARS
    + (cycle.shiInYun - 1) * SHI_YEARS + (cycle.yearInShi - 1);
  const huiZhengGuaName = getHuiZhengGua(approxYear, cycle.hui);

  // 运卦：由正卦（huiZhengGua）的6爻变推导
  const yunInZhengGua = ((cycle.yunInHui - 1) % 6) + 1;
  const zhengGuaHex = HEXAGRAM_MAP[huiZhengGuaName] || HEXAGRAMS[0];
  const yunGua = deriveChangedHexagram(zhengGuaHex, yunInZhengGua);

  // 世卦：由运卦的6爻变推导
  const bianYaoPos = Math.floor((cycle.shiInYun - 1) / 2) + 1;
  const shiGua = deriveChangedHexagram(yunGua, bianYaoPos);

  return {
    huiGuaName: huiGua.name,
    yunGuaName: yunGua.name,
    shiGuaName: shiGua.name,
    huiZhengGuaName,
    huiGua,
    yunGua,
    shiGua,
  };
}

// ═══════════════════════════════════════════
// 世界运势评分
// ═══════════════════════════════════════════

/**
 * 计算世界运势（天运）分值
 * 综合会运、运运、世运三层卦气分
 */
export function calculateWorldFortune(cycle: CosmicCycle): WorldFortuneResult {
  const hexagrams = deriveWorldHexagrams(cycle);

  const huiFortune = hexagrams.huiGua.energy;
  const yunFortune = hexagrams.yunGua.energy;
  const shiFortune = hexagrams.shiGua.energy;

  const worldFortune = Math.round(
    huiFortune * 0.40 + yunFortune * 0.35 + shiFortune * 0.25,
  );

  const huiDesc = XIAOXI_FORTUNE[hexagrams.huiGuaName] || '运势不明';
  const description = `第${cycle.yuan}元·${HUI_DIZHI[cycle.hui - 1]}会（${hexagrams.huiGuaName}卦·正卦${hexagrams.huiZhengGuaName}）·${cycle.yunInHui}运（${hexagrams.yunGuaName}卦）·${cycle.shiInYun}世（${hexagrams.shiGuaName}卦）。${huiDesc}。`;

  return {
    cycle,
    hexagrams,
    worldFortune,
    huiFortune,
    yunFortune,
    shiFortune,
    description,
  };
}

/**
 * 计算五行关系（使用共享 SHENG/KE 常量）
 */
function getElementRelation(elemA: string, elemB: string): string {
  if (elemA === elemB) return '比和';
  if (SHENG[elemA] === elemB) return '相生（我生天运）';
  if (SHENG[elemB] === elemA) return '相生（天运生我）';
  if (KE[elemA] === elemB) return '相克（我克天运）';
  if (KE[elemB] === elemA) return '相克（天运克我）';
  return '无关';
}

/**
 * 个人命卦与世运卦的交互评分
 */
export function interactPersonalAndWorld(
  personalHex: string,
  worldHex: string,
  personalScore: number = 50,
): PersonalWorldInteraction {
  const personalGua = HEXAGRAM_MAP[personalHex] || HEXAGRAMS[0];
  const worldGua = HEXAGRAM_MAP[worldHex] || HEXAGRAMS[0];

  const elemP = personalGua.element;
  const elemW = worldGua.element;
  const relation = getElementRelation(elemP, elemW);

  let interactionDelta = 0;
  let synergyLevel = 5;

  if (relation === '比和') {
    interactionDelta = 20;
    synergyLevel = 8;
  } else if (relation === '相生（天运生我）') {
    interactionDelta = 15;
    synergyLevel = 9;
  } else if (relation === '相生（我生天运）') {
    interactionDelta = -5;
    synergyLevel = 4;
  } else if (relation === '相克（天运克我）') {
    interactionDelta = -15;
    synergyLevel = 2;
  } else if (relation === '相克（我克天运）') {
    interactionDelta = -10;
    synergyLevel = 3;
  } else {
    interactionDelta = 0;
    synergyLevel = 5;
  }

  const interactionScore = Math.max(0, Math.min(100, 50 + interactionDelta));
  const combinedFortune = Math.round(personalScore * 0.6 + interactionScore * 0.4);

  const descMap: Record<string, string> = {
    '比和': `个人命卦${personalHex}（${elemP}）与天运${worldHex}（${elemW}）五行比和，顺天应人，运势平顺通达。`,
    '相生（天运生我）': `天运${worldHex}（${elemW}）生个人命卦${personalHex}（${elemP}），天时助力，贵人扶持，事业顺遂。`,
    '相生（我生天运）': `个人命卦${personalHex}（${elemP}）生天运${worldHex}（${elemW}），泄气耗散，劳多获少，宜守不宜进。`,
    '相克（天运克我）': `天运${worldHex}（${elemW}）克个人命卦${personalHex}（${elemP}），天时不利，压力增大，宜韬光养晦。`,
    '相克（我克天运）': `个人命卦${personalHex}（${elemP}）克天运${worldHex}（${elemW}），逆天而行，阻力较大，需谨慎行事。`,
    '无关': `个人命卦${personalHex}（${elemP}）与天运${worldHex}（${elemW}）五行无关，各行其道，无明显助益或损害。`,
  };

  return {
    personalGua: personalHex,
    worldGua: worldHex,
    interactionScore,
    elementRelation: relation,
    synergyLevel,
    combinedFortune,
    description: descMap[relation] || '关系不明。',
  };
}

/**
 * 大运世运叠加（个人大运 + 天运世卦）
 */
export function overlayDayunAndWorld(
  dayunGuaName: string,
  worldShiGuaName: string,
): DayunWorldOverlay {
  const dayunGua = HEXAGRAM_MAP[dayunGuaName] || HEXAGRAMS[0];
  const worldGua = HEXAGRAM_MAP[worldShiGuaName] || HEXAGRAMS[0];

  const relation = getElementRelation(dayunGua.element, worldGua.element);

  let overlayScore = 50;
  let desc = '';

  if (relation === '比和') {
    overlayScore = 75;
    desc = `大运${dayunGuaName}与天运${worldShiGuaName}比和，个人运势与天时同步，事半功倍。`;
  } else if (relation === '相生（天运生我）') {
    overlayScore = 70;
    desc = `天运生大运，贵人运旺盛，机遇频现。`;
  } else if (relation === '相生（我生天运）') {
    overlayScore = 42;
    desc = `大运生天运，精力外泄，付出多于回报。`;
  } else if (relation === '相克（天运克我）') {
    overlayScore = 30;
    desc = `天运克大运，外部压力增大，需稳健应对。`;
  } else if (relation === '相克（我克天运）') {
    overlayScore = 38;
    desc = `大运克天运，逆势而为，需加倍努力。`;
  } else {
    overlayScore = 50;
    desc = `大运与天运各行其道，无显著叠加效应。`;
  }

  return {
    dayunGua: dayunGuaName,
    worldShiGua: worldShiGuaName,
    overlayScore,
    elementInteraction: relation,
    description: desc,
  };
}

// ═══════════════════════════════════════════
// 便捷入口
// ═══════════════════════════════════════════

/**
 * 一站式获取某年的完整天运信息
 */
export function getWorldFortuneForYear(year: number): WorldFortuneResult {
  const cycle = locateCosmicPosition(year);
  return calculateWorldFortune(cycle);
}

/**
 * 获取某年的世卦名（便捷方法）
 */
export function getWorldShiGuaName(year: number): string {
  const cycle = locateCosmicPosition(year);
  const hexagrams = deriveWorldHexagrams(cycle);
  return hexagrams.shiGuaName;
}
