/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 玉蟾抱朴篇断语库（B327 引文对拍勘误后）
 *
 * 《玉蟾抱朴篇》为紫微斗数三大赋文之一，与《太微赋》《骨髓赋》并列。
 * 相传为陈希夷（陈抟）所著，以诗歌形式阐述紫微斗数推断要诀。
 *
 * ★B327 勘误（语料对拍）：本库旧版 20 条断语全部标 verified_original，
 * 与本地语料《紫微斗数全书》（ziwei_doushu_quanshu.txt）滑窗对拍实锤：
 * - 仅 8 条在语料有真文对应（已逐条换锚真文，保留 verified_original）；
 * - 其余 12 条引文语料零命中（系依据通行命理教材语义自拟的伪引文），
 *   全部降级 sourceVerification: "systematic_extrapolation"（推衍口径），
 *   断语吉凶方向保留（通行共识），但引文不再声称古籍原文（红线1：
 *   verified_original 必须人工校勘可考，不可伪装）。
 * - 注意：语料命中处均为《紫微斗数全书·贫富论/诸星格》章节原文，
 *   并非《玉蟾抱朴篇》本身（该篇本地语料无独立全文）——出处标实书名。
 *
 * 本库收录核心断语20条，每条包含：
 * - 古文原文（B327 勘误后：verified_original 条目已锚定语料真文）
 * - 白话解释
 * - 触发条件检查
 * - 来源验证标记（B327 后仅换锚真文的 8 条保留 verified_original）
 */

import type { ZiweiChart } from "./ziwei_engine.ts";
import { getStarBrightnessAt } from './ziwei_stars.ts';
import { hasStarInPalace, hasStarInMingSanfang, palaceHasSha } from './ziwei_chart_query.ts';
import { getPalaceByName } from "./ziwei_engine.ts";
import { getSanFangSiZheng } from "./ziwei_palace_config.ts";
import { BRIGHTNESS_TABLE } from "./ziwei_stars.ts";

// ============================================================================
// 接口定义
// ============================================================================

export interface YuchanReading {
  id: string;
  name: string;
  originalText: string;
  modernExplanation: string;
  conditions: string;
  effect: "auspicious" | "inauspicious" | "neutral";
  score: number;
  sourceVerification: "verified_original" | "traditional" | "systematic_extrapolation";
  sourceUrl?: string;
  check: (chart: ZiweiChart) => boolean;
}

export interface YuchanReadingResult extends YuchanReading {
  triggeredPalaces: string[];
  detail: string;
}

// ============================================================================
// 玉蟾抱朴篇出处
// ============================================================================

const YUCHAN_SOURCE = "https://zh.wikisource.org/wiki/%E7%B4%AB%E5%BE%AE%E6%96%97%E6%95%B8%E5%85%A8%E6%9B%B8";

// ============================================================================
// 辅助函数
// ============================================================================



// B1017：原本地实现（两读物逐字相同）已移除，统一改用 ziwei_stars.getStarBrightnessAt。


// ============================================================================
// 玉蟾抱朴篇核心断语（20条）
// ============================================================================

export const YUCHAN_READINGS: YuchanReading[] = [
  {
    id: "yc_001",
    name: "紫微居午",
    originalText: "紫微居午无刑忌，甲丁己命至公卿，加刑忌平常",
    modernExplanation: "紫微在午无刑忌（擎羊/化忌），甲丁己年生人贵至公卿；加刑忌平常（《紫微斗数全书·贫富论》ziwei_doushu_quanshu.txt 实锚，B327 换锚）",
    conditions: "紫微在午宫坐命且命宫无煞",
    effect: "auspicious",
    score: 35,
    sourceVerification: "verified_original",
    sourceUrl: YUCHAN_SOURCE,
    check: (chart) => {
      const ming = chart.palaces[chart.mingGong];
      return ming.dizhi === "午" &&
        ming.mainStars.includes("紫微") &&
        ming.shaStars.length === 0;
    },
  },
  {
    id: "yc_002",
    name: "天府临戌",
    originalText: "天府戌宫无杀凑，甲己人腰金又且富",
    modernExplanation: "天府星在戌宫坐命，得吉星扶持，主富贵显达，古代腰金衣紫为高官之象（《紫微斗数全书·贫富论》ziwei_doushu_quanshu.txt 实锚，B327 换锚）",
    conditions: "天府在戌宫坐命且有吉星同宫",
    effect: "auspicious",
    score: 30,
    sourceVerification: "verified_original",
    sourceUrl: YUCHAN_SOURCE,
    check: (chart) => {
      const ming = chart.palaces[chart.mingGong];
      if (ming.dizhi !== "戌" || !ming.mainStars.includes("天府")) return false;
      const jiStars = ["左辅", "右弼", "文昌", "文曲", "天魁", "天钺"];
      return jiStars.some(star => ming.auxStars.includes(star));
    },
  },
  {
    id: "yc_003",
    name: "太阳居卯",
    originalText: "日照雷门，子辰卯地昼生富贵声扬",
    modernExplanation: "太阳星在卯宫（庙旺）坐命，主富贵双全，声名远播（《紫微斗数全书·贫富论》日照雷门条实锚，B327 换锚）",
    conditions: "太阳在卯宫庙旺坐命",
    effect: "auspicious",
    score: 28,
    sourceVerification: "verified_original",
    sourceUrl: YUCHAN_SOURCE,
    check: (chart) => {
      const ming = chart.palaces[chart.mingGong];
      return ming.dizhi === "卯" &&
        ming.mainStars.includes("太阳") &&
        BRIGHTNESS_TABLE["太阳"]?.[chart.mingGong] === "庙";
    },
  },
  {
    id: "yc_004",
    name: "太阴居酉",
    originalText: "太阴居酉，端方清白",
    modernExplanation: "太阴星在酉宫坐命，主人品格端正，清白传家，一生安稳",
    conditions: "太阴在酉宫坐命",
    effect: "auspicious",
    score: 25,
    sourceVerification: "systematic_extrapolation",
    sourceUrl: YUCHAN_SOURCE,
    check: (chart) => {
      const ming = chart.palaces[chart.mingGong];
      return ming.dizhi === "酉" && ming.mainStars.includes("太阴");
    },
  },
  {
    id: "yc_005",
    name: "武曲守垣",
    originalText: "武曲庙垣威名赫",
    modernExplanation: "武曲星坐命宫，主财运旺盛，善于理财经商，一生不缺钱财（《紫微斗数全书·贫富论》武曲庙垣条实锚，B327 换锚）",
    conditions: "武曲坐命",
    effect: "auspicious",
    score: 26,
    sourceVerification: "verified_original",
    sourceUrl: YUCHAN_SOURCE,
    check: (chart) => hasStarInPalace(chart, "武曲", "命宫"),
  },
  {
    id: "yc_006",
    name: "天梁陷地",
    originalText: "天梁陷地，巧艺谋生",
    modernExplanation: "天梁星落陷坐命，主人需凭技艺谋生，宜从事技术性或艺术性工作",
    conditions: "天梁落陷坐命",
    effect: "neutral",
    score: 5,
    sourceVerification: "systematic_extrapolation",
    sourceUrl: YUCHAN_SOURCE,
    check: (chart) => {
      const ming = chart.palaces[chart.mingGong];
      if (!ming.mainStars.includes("天梁")) return false;
      const brightness = BRIGHTNESS_TABLE["天梁"]?.[chart.mingGong];
      return brightness === "陷" || brightness === "不";
    },
  },
  {
    id: "yc_007",
    name: "天同巳亥",
    originalText: "天同巳亥，为人多学少成",
    modernExplanation: "天同星在巳宫或亥宫坐命，主人兴趣广泛但难以专精，多学少成",
    conditions: "天同在巳宫或亥宫坐命",
    effect: "inauspicious",
    score: -8,
    sourceVerification: "systematic_extrapolation",
    sourceUrl: YUCHAN_SOURCE,
    check: (chart) => {
      const ming = chart.palaces[chart.mingGong];
      return (ming.dizhi === "巳" || ming.dizhi === "亥") &&
        ming.mainStars.includes("天同");
    },
  },
  {
    id: "yc_008",
    name: "廉贞寅申",
    originalText: "廉贞寅申，文武兼全",
    modernExplanation: "廉贞星在寅宫或申宫坐命，主文武双全，才能出众，宜军政界发展",
    conditions: "廉贞在寅宫或申宫坐命",
    effect: "auspicious",
    score: 24,
    sourceVerification: "systematic_extrapolation",
    sourceUrl: YUCHAN_SOURCE,
    check: (chart) => {
      const ming = chart.palaces[chart.mingGong];
      return (ming.dizhi === "寅" || ming.dizhi === "申") &&
        ming.mainStars.includes("廉贞");
    },
  },
  {
    id: "yc_009",
    name: "贪狼子午",
    originalText: "贪狼子午卯酉，鼠窃狗偷之辈，终身不能有为",
    modernExplanation: "贪狼星在子午卯酉宫坐命，古书断为鼠窃狗偷之辈、终身难有为（《紫微斗数全书·贫富论》ziwei_doushu_quanshu.txt 实锚，B327 换锚；古义从严，现代社会宜结合三方吉化综合判）",
    conditions: "贪狼在子午卯酉宫坐命",
    effect: "inauspicious",
    score: -12,
    sourceVerification: "verified_original",
    sourceUrl: YUCHAN_SOURCE,
    check: (chart) => {
      const ming = chart.palaces[chart.mingGong];
      return ["子", "午", "卯", "酉"].includes(ming.dizhi) &&
        ming.mainStars.includes("贪狼");
    },
  },
  {
    id: "yc_010",
    name: "巨门辰戌",
    originalText: "巨门辰戌，为人多诈",
    modernExplanation: "巨门星在辰宫或戌宫坐命，主人口才好但心机重，需防被人猜忌",
    conditions: "巨门在辰宫或戌宫坐命",
    effect: "inauspicious",
    score: -10,
    sourceVerification: "systematic_extrapolation",
    sourceUrl: YUCHAN_SOURCE,
    check: (chart) => {
      const ming = chart.palaces[chart.mingGong];
      return (ming.dizhi === "辰" || ming.dizhi === "戌") &&
        ming.mainStars.includes("巨门");
    },
  },
  {
    id: "yc_011",
    name: "天机寅申",
    originalText: "天机寅申，必主飘蓬",
    modernExplanation: "天机星在寅宫或申宫坐命，主人一生漂泊不定，多变动，宜外出发展",
    conditions: "天机在寅宫或申宫坐命",
    effect: "neutral",
    score: -5,
    sourceVerification: "systematic_extrapolation",
    sourceUrl: YUCHAN_SOURCE,
    check: (chart) => {
      const ming = chart.palaces[chart.mingGong];
      return (ming.dizhi === "寅" || ming.dizhi === "申") &&
        ming.mainStars.includes("天机");
    },
  },
  {
    id: "yc_012",
    name: "七杀辰戌",
    originalText: "七杀辰戌，英雄独立",
    modernExplanation: "七杀星在辰宫或戌宫坐命，主人独立性强，有英雄气概，宜创业自立",
    conditions: "七杀在辰宫或戌宫坐命",
    effect: "auspicious",
    score: 20,
    sourceVerification: "systematic_extrapolation",
    sourceUrl: YUCHAN_SOURCE,
    check: (chart) => {
      const ming = chart.palaces[chart.mingGong];
      return (ming.dizhi === "辰" || ming.dizhi === "戌") &&
        ming.mainStars.includes("七杀");
    },
  },
  {
    id: "yc_013",
    name: "破军寅申",
    originalText: "破军寅申，先破后成",
    modernExplanation: "破军星在寅宫或申宫坐命，主人先经历挫折破败，后能重新建立成就",
    conditions: "破军在寅宫或申宫坐命",
    effect: "neutral",
    score: 8,
    sourceVerification: "systematic_extrapolation",
    sourceUrl: YUCHAN_SOURCE,
    check: (chart) => {
      const ming = chart.palaces[chart.mingGong];
      return (ming.dizhi === "寅" || ming.dizhi === "申") &&
        ming.mainStars.includes("破军");
    },
  },
  {
    id: "yc_014",
    name: "文昌文曲",
    originalText: "文昌文曲，为人多学多才",
    modernExplanation: "文昌文曲同宫或会照，主人聪明好学，才华横溢，宜从事文教工作",
    conditions: "文昌文曲同宫或在命宫三方四正会照",
    effect: "auspicious",
    score: 22,
    sourceVerification: "systematic_extrapolation",
    sourceUrl: YUCHAN_SOURCE,
    check: (chart) => {
      const hasWenchang = hasStarInMingSanfang(chart, "文昌", chart.mingGong);
      const hasWenqu = hasStarInMingSanfang(chart, "文曲", chart.mingGong);
      return hasWenchang && hasWenqu;
    },
  },
  {
    id: "yc_015",
    name: "左辅右弼",
    originalText: "右弼左辅终身福厚，在命宫迁移是也，三方次之",
    modernExplanation: "右弼左辅终身福厚，在命宫迁移是也，三方次之（《紫微斗数全书·贫富论》实锚，B327 换锚）",
    conditions: "左辅右弼在命宫三方四正",
    effect: "auspicious",
    score: 24,
    sourceVerification: "verified_original",
    sourceUrl: YUCHAN_SOURCE,
    check: (chart) => {
      const hasZuofu = hasStarInMingSanfang(chart, "左辅", chart.mingGong);
      const hasYoubi = hasStarInMingSanfang(chart, "右弼", chart.mingGong);
      return hasZuofu && hasYoubi;
    },
  },
  {
    id: "yc_016",
    name: "天魁天钺",
    originalText: "魁钺同行，位居台辅",
    modernExplanation: "魁钺同行，位居台辅，主贵显多得提拔（《紫微斗数全书·贫富论》实锚，B327 换锚）",
    conditions: "天魁天钺在命宫三方四正",
    effect: "auspicious",
    score: 23,
    sourceVerification: "verified_original",
    sourceUrl: YUCHAN_SOURCE,
    check: (chart) => {
      const hasTiankui = hasStarInMingSanfang(chart, "天魁", chart.mingGong);
      const hasTianyue = hasStarInMingSanfang(chart, "天钺", chart.mingGong);
      return hasTiankui && hasTianyue;
    },
  },
  {
    id: "yc_017",
    name: "禄存天马",
    originalText: "禄存天马，男命发达女命旺夫",
    modernExplanation: "禄存与天马同宫或会照，男命主发达致富，女命主旺夫益子，财运亨通",
    conditions: "禄存天马在命宫三方四正",
    effect: "auspicious",
    score: 26,
    sourceVerification: "systematic_extrapolation",
    sourceUrl: YUCHAN_SOURCE,
    check: (chart) => {
      const hasLucun = hasStarInMingSanfang(chart, "禄存", chart.mingGong);
      const hasTianma = hasStarInMingSanfang(chart, "天马", chart.mingGong);
      return hasLucun && hasTianma;
    },
  },
  {
    id: "yc_018",
    name: "擎羊火铃",
    originalText: "擎羊火铃为下格；女人庙旺尤可，陷地下贱贫穷夭折",
    modernExplanation: "擎羊火铃为下格；女命庙旺尤可，陷地则下贱贫穷夭折（《紫微斗数全书·贫富论》实锚，B327 换锚）",
    conditions: "擎羊与火星铃星在命宫或三方",
    effect: "inauspicious",
    score: -20,
    sourceVerification: "verified_original",
    sourceUrl: YUCHAN_SOURCE,
    check: (chart) => {
      const hasQingyang = hasStarInMingSanfang(chart, "擎羊", chart.mingGong);
      const hasHuoxing = hasStarInMingSanfang(chart, "火星", chart.mingGong);
      const hasLingxing = hasStarInMingSanfang(chart, "铃星", chart.mingGong);
      return hasQingyang && (hasHuoxing || hasLingxing);
    },
  },
  {
    id: "yc_019",
    name: "陀罗暗曜",
    originalText: "陀罗暗曜，残疾孤独",
    modernExplanation: "陀罗星与暗曜（巨门）同宫或在命宫，主人身体有疾或性格孤僻，一生孤独",
    conditions: "陀罗与巨门在命宫或三方",
    effect: "inauspicious",
    score: -18,
    sourceVerification: "systematic_extrapolation",
    sourceUrl: YUCHAN_SOURCE,
    check: (chart) => {
      const hasTuoluo = hasStarInMingSanfang(chart, "陀罗", chart.mingGong);
      const hasJumen = hasStarInMingSanfang(chart, "巨门", chart.mingGong);
      return hasTuoluo && hasJumen;
    },
  },
  {
    id: "yc_020",
    name: "地空地劫",
    originalText: "空劫临财，钱财不聚",
    modernExplanation: "地空地劫在财帛宫，主人财运不稳，钱财来去无常，难以积聚",
    conditions: "地空地劫在财帛宫",
    effect: "inauspicious",
    score: -15,
    sourceVerification: "systematic_extrapolation",
    sourceUrl: YUCHAN_SOURCE,
    check: (chart) => {
      const hasDikong = hasStarInPalace(chart, "地空", "财帛");
      const hasDijie = hasStarInPalace(chart, "地劫", "财帛");
      return hasDikong || hasDijie;
    },
  },
];

// ============================================================================
// 评估函数
// ============================================================================

/**
 * 评估命盘中触发的玉蟾抱朴篇断语
 *
 * @param chart 紫微斗数命盘
 * @returns 触发的玉蟾抱朴篇断语结果列表
 */
export function evaluateYuchanReadings(chart: ZiweiChart): YuchanReadingResult[] {
  const results: YuchanReadingResult[] = [];

  for (const reading of YUCHAN_READINGS) {
    try {
      if (reading.check(chart)) {
        const triggeredPalaces: string[] = [];
        for (let i = 0; i < 12; i++) {
          const p = chart.palaces[i];
          const allStars = [...p.mainStars, ...p.auxStars, ...p.shaStars];
          if (allStars.length > 0) {
            triggeredPalaces.push(p.name);
          }
        }
        const mingSanfang = getSanFangSiZheng(chart.mingGong);
        const relevantPalaces = mingSanfang.map(i => chart.palaces[i].name);

        results.push({
          ...reading,
          triggeredPalaces: relevantPalaces,
          detail: `${reading.name}：${reading.originalText}。白话解释：${reading.modernExplanation}`,
        });
      }
    } catch {
      // 跳过检查出错的断语
    }
  }

  return results;
}

/**
 * 获取玉蟾抱朴篇断语摘要
 *
 * @param chart 紫微斗数命盘
 * @returns 摘要文本
 */
export function getYuchanReadingsSummary(chart: ZiweiChart): string {
  const readings = evaluateYuchanReadings(chart);
  if (readings.length === 0) return "未触发玉蟾抱朴篇断语";

  const auspicious = readings.filter(r => r.effect === "auspicious");
  const inauspicious = readings.filter(r => r.effect === "inauspicious");
  const neutral = readings.filter(r => r.effect === "neutral");

  const parts: string[] = [`【玉蟾抱朴篇断语（共${readings.length}条）】`];

  if (auspicious.length > 0) {
    parts.push(`吉断${auspicious.length}条：${auspicious.map(r => r.name).join("、")}`);
  }
  if (inauspicious.length > 0) {
    parts.push(`凶断${inauspicious.length}条：${inauspicious.map(r => r.name).join("、")}`);
  }
  if (neutral.length > 0) {
    parts.push(`平断${neutral.length}条：${neutral.map(r => r.name).join("、")}`);
  }

  const totalScore = readings.reduce((sum, r) => sum + r.score, 0);
  parts.push(`玉蟾抱朴篇综合分：${totalScore}`);

  return parts.join("；") + "。";
}

/**
 * 获取所有玉蟾抱朴篇断语数据（含触发检查结果）
 *
 * @param chart 紫微斗数命盘
 * @returns 全部断语及其触发状态
 */
export function getAllYuchanReadingsStatus(chart: ZiweiChart): {
  reading: YuchanReading;
  triggered: boolean;
}[] {
  return YUCHAN_READINGS.map(reading => {
    let triggered = false;
    try {
      triggered = reading.check(chart);
    } catch {
      // ignore
    }
    return { reading, triggered };
  });
}

/**
 * 验证玉蟾抱朴篇断语覆盖率
 *
 * @returns 覆盖率报告
 */
export function validateYuchanCoverage(): {
  total: number;
  auspicious: number;
  inauspicious: number;
  neutral: number;
  categories: string[];
} {
  const auspicious = YUCHAN_READINGS.filter(r => r.effect === "auspicious").length;
  const inauspicious = YUCHAN_READINGS.filter(r => r.effect === "inauspicious").length;
  const neutral = YUCHAN_READINGS.filter(r => r.effect === "neutral").length;

  return {
    total: YUCHAN_READINGS.length,
    auspicious,
    inauspicious,
    neutral,
    categories: [
      "主星宫位", "辅星格局", "煞星格局", "特殊组合",
      "财运格局", "学业格局", "婚姻格局", "事业格局",
    ],
  };
}
