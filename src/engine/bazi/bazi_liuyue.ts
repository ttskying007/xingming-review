/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 八字流月分析引擎
 *
 * 对指定年份逐月计算八字流月分析：
 *   1. 流月干支推算（以年干为基准递推月干）
 *   2. 流月天干十神（对日主）
 *   3. 流月地支与原局四柱的关系（六合/六冲/刑/害/伏吟）
 *   4. 流月五行旺衰（结合月令季节）
 *   5. 流月神煞（驿马/桃花/天乙贵人/劫煞/华盖/将星/禄神/羊刃）
 *   6. 综合评分（0-100）与月度总结
 *
 * 月干支递推规则：
 *   以该年流年天干为基准，按"五虎遁月"法递推12个月的天干。
 *   正月（寅月）天干 = (2 * yearGanIdx + 2) % 10
 *   后续各月天干逐次递加。
 */

import { TIANGAN, BRANCHES as DIZHI } from "../constants.ts";
import { getElement } from "./bazi_wuxing_utils.ts";
import type { BaziChart } from "./bazi_engine.ts";
import { get60Ganzhi, getTenGod } from "./bazi_engine.ts";

// ═══════════════════════════════════════════════════════
// 类型声明
// ═══════════════════════════════════════════════════════

export interface LiuyueAnalysis {
  /** 月份序号（1-12，**节气月**：1=寅月（立春起）、2=卯月…，与五虎遁月同序；
   *  B961 勘正原注「农历近似」——本字段并非农历月，流月干支由五虎遁按**节气月**推出） */
  month: number;
  /** 流月干支 */
  monthGanZhi: string;
  /** 流月天干对日主的十神 */
  shishen: string;
  /** 流月地支与原局四柱地支的关系 */
  dizhiRelations: Record<string, string>;
  /** 流月天干五合化（月干与日主/年干/月支本气化神得地；无则空串） */
  tianGanHehua: string;
  /** 流月五行旺衰状态 */
  strength: string;
  /** 流月神煞列表 */
  shensha: string[];
  /** 综合评分（0-100） */
  score: number;
  /** 月度总结 */
  summary: string;
}

// ═══════════════════════════════════════════════════════
// 常量
// ═══════════════════════════════════════════════════════

// 地支六冲
const CHONG_MAP: Record<string, string> = {
  "子": "午", "丑": "未", "寅": "申", "卯": "酉", "辰": "戌", "巳": "亥",
  "午": "子", "未": "丑", "申": "寅", "酉": "卯", "戌": "辰", "亥": "巳",
};

// 地支六合
const LIUHE: [string, string, string][] = [
  ["子", "丑", "土"], ["寅", "亥", "木"], ["卯", "戌", "火"],
  ["辰", "酉", "金"], ["巳", "申", "水"], ["午", "未", "火"],
];

// 地支六害
const LIUHAI: [string, string][] = [
  ["子", "未"], ["丑", "午"], ["寅", "巳"],
  ["卯", "辰"], ["申", "亥"], ["酉", "戌"],
];

// 地支三合局
const SANHE: [string, string, string, string][] = [
  ["申", "子", "辰", "水"], ["巳", "酉", "丑", "金"],
  ["寅", "午", "戌", "火"], ["亥", "卯", "未", "木"],
];

// 五行相生（已导入自 bazi_wuxing_utils.ts）

// 月支固定序列（寅月起始对应正月）
const MONTH_ZHI = ["寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥", "子", "丑"];

// 季节映射
const SEASON_MAP: Record<string, string> = {
  "寅": "春", "卯": "春", "辰": "春",
  "巳": "夏", "午": "夏", "未": "夏",
  "申": "秋", "酉": "秋", "戌": "秋",
  "亥": "冬", "子": "冬", "丑": "冬",
};

// 四季五行旺衰
const SEASON_STRENGTH: Record<string, Record<string, string>> = {
  "春": { "木": "旺", "火": "相", "土": "死", "金": "囚", "水": "休" },
  "夏": { "火": "旺", "土": "相", "金": "死", "水": "囚", "木": "休" },
  "秋": { "金": "旺", "水": "相", "木": "死", "火": "囚", "土": "休" },
  "冬": { "水": "旺", "木": "相", "火": "死", "土": "囚", "金": "休" },
};

// ═══════════════════════════════════════════════════════
// 主函数
// ═══════════════════════════════════════════════════════

/**
 * 分析指定年份12个月的八字流月运势。
 *
 * @param baziChart   本命八字排盘
 * @param year        流年公历年份
 * @param dayunGanZhi 当前大运干支（可选，用于辅助评分）
 * @returns 12个月的 LiuyueAnalysis 数组
 */
export function analyzeLiuyue(
  baziChart: BaziChart,
  year: number,
  dayunGanZhi: string = "",
): LiuyueAnalysis[] {
  const dayGan = baziChart.day.gan;
  const dayZhi = baziChart.day.zhi;
  const yearZhi = baziChart.year.zhi;

  // 流年天干（用于五虎遁月）
  const yearGanIdx = ((year - 4) % 10 + 10) % 10;
  const yearGan = TIANGAN[yearGanIdx];

  // 正月（寅月）天干 = (2 * yearGanIdx + 2) % 10
  const startMonthGanIdx = (2 * yearGanIdx + 2) % 10;

  const results: LiuyueAnalysis[] = [];

  for (let m = 0; m < 12; m++) {
    const monthNum = m + 1;
    const monthZhi = MONTH_ZHI[m];
    const monthGanIdx = (startMonthGanIdx + m) % 10;
    const monthGan = TIANGAN[monthGanIdx];
    const monthGanZhi = monthGan + monthZhi;

    // ── 1. 十神 ──
    const shishen = getTenGod(dayGan, monthGan);

    // ── 1b. 流月天干五合化（B92 补全：月级合化，与年级 bazi_career_09 同口径） ──
    // 天干五合：甲己土/乙庚金/丙辛水/丁壬木/戊癸火
    const WUHE: Record<string, { partner: string; hua: string }> = {
      "甲": { partner: "己", hua: "土" }, "己": { partner: "甲", hua: "土" },
      "乙": { partner: "庚", hua: "金" }, "庚": { partner: "乙", hua: "金" },
      "丙": { partner: "辛", hua: "水" }, "辛": { partner: "丙", hua: "水" },
      "丁": { partner: "壬", hua: "木" }, "壬": { partner: "丁", hua: "木" },
      "戊": { partner: "癸", hua: "火" }, "癸": { partner: "戊", hua: "火" },
    };
    // 地支本气五行（化神得地判定）
    const ZHI_EL: Record<string, string> = {
      "子": "水", "丑": "土", "寅": "木", "卯": "木", "辰": "土", "巳": "火",
      "午": "火", "未": "土", "申": "金", "酉": "金", "戌": "土", "亥": "水",
    };
    let tianGanHehua = "";
    const wuhe = WUHE[monthGan];
    if (wuhe) {
      const heDay = dayGan === wuhe.partner;
      const heYear = baziChart.year.gan === wuhe.partner;
      if (heDay || heYear) {
        const huaOk = ZHI_EL[monthZhi] === wuhe.hua;
        if (huaOk) {
          tianGanHehua = monthGan + (heDay ? "日主" : "年干") + "合化" + wuhe.hua;
        }
      }
    }


    // ── 2. 地支关系 ──
    const dizhiRelations: Record<string, string> = {};
    dizhiRelations["与年支"] = getDizhiRelation(monthZhi, baziChart.year.zhi);
    dizhiRelations["与月支"] = getDizhiRelation(monthZhi, baziChart.month.zhi);
    dizhiRelations["与日支"] = getDizhiRelation(monthZhi, baziChart.day.zhi);
    dizhiRelations["与时支"] = getDizhiRelation(monthZhi, baziChart.hour.zhi);

    // ── 3. 五行旺衰 ──
    // B3909：季节决定整条旺衰链；查不到 ⇒ 空串（下方 strength 落「平」，即不作强弱裁断）
    const season = SEASON_MAP[monthZhi] ?? '';
    const monthGanEl = getElement(monthGan);
    const monthZhiEl = getElement(monthZhi);
    const strength = SEASON_STRENGTH[season]?.[monthGanEl] || "平";

    // ── 4. 神煞 ──
    const shensha = calcMonthShensha(monthZhi, yearZhi, dayZhi, dayGan);

    // ── 5. 评分 ──
    const baseScore = calcMonthScore(
      baziChart, monthGan, monthZhi, shishen,
      dizhiRelations, strength, shensha, dayunGanZhi,
    );
    // 流月天干五合化得地（吉合升格，B92）
    const score = tianGanHehua ? Math.min(100, baseScore + 4) : baseScore;

    // ── 6. 总结 ──
    const summary = buildMonthSummary(monthNum, monthGanZhi, shishen, score, shensha, dizhiRelations, tianGanHehua);

    results.push({
      month: monthNum,
      monthGanZhi,
      shishen,
      dizhiRelations,
      tianGanHehua,
      strength,
      shensha,
      score,
      summary,
    });
  }

  return results;
}

// ═══════════════════════════════════════════════════════
// 地支关系检测
// ═══════════════════════════════════════════════════════

function getDizhiRelation(monthZhi: string, natalZhi: string): string {
  const parts: string[] = [];

  if (monthZhi === natalZhi) parts.push("伏吟");

  // 六合
  for (const [a, b, el] of LIUHE) {
    if ((a === monthZhi && b === natalZhi) || (b === monthZhi && a === natalZhi)) {
      parts.push(`六合化${el}`);
    }
  }

  // 六冲
  if (CHONG_MAP[monthZhi] === natalZhi) parts.push("六冲");

  // 六害
  for (const [a, b] of LIUHAI) {
    if ((a === monthZhi && b === natalZhi) || (b === monthZhi && a === natalZhi)) {
      parts.push("六害");
    }
  }

  return parts.length > 0 ? parts.join("·") : "无特殊";
}

// ═══════════════════════════════════════════════════════
// 流月神煞
// ═══════════════════════════════════════════════════════

function calcMonthShensha(
  monthZhi: string,
  yearZhi: string,
  dayZhi: string,
  dayGan: string,
): string[] {
  const list: string[] = [];

  // 驿马
  const getYima = (z: string): string => {
    if (["申", "子", "辰"].includes(z)) return "寅";
    if (["寅", "午", "戌"].includes(z)) return "申";
    if (["巳", "酉", "丑"].includes(z)) return "亥";
    if (["亥", "卯", "未"].includes(z)) return "巳";
    return "";
  };
  if (monthZhi === getYima(yearZhi) || monthZhi === getYima(dayZhi)) {
    list.push("驿马");
  }

  // 桃花
  const getTaohua = (z: string): string => {
    if (["申", "子", "辰"].includes(z)) return "酉";
    if (["寅", "午", "戌"].includes(z)) return "卯";
    if (["巳", "酉", "丑"].includes(z)) return "午";
    if (["亥", "卯", "未"].includes(z)) return "子";
    return "";
  };
  if (monthZhi === getTaohua(yearZhi) || monthZhi === getTaohua(dayZhi)) {
    list.push("桃花");
  }

  // 天乙贵人
  const tianyiMap: Record<string, string[]> = {
    "甲": ["丑", "未"], "戊": ["丑", "未"], "庚": ["丑", "未"],
    "乙": ["子", "申"], "己": ["子", "申"],
    "丙": ["亥", "酉"], "丁": ["亥", "酉"],
    "壬": ["卯", "巳"], "癸": ["卯", "巳"],
    "辛": ["午", "寅"],
  };
  if ((tianyiMap[dayGan] || []).includes(monthZhi)) {
    list.push("天乙贵人");
  }

  // 劫煞
  const getJiesha = (z: string): string => {
    if (["申", "子", "辰"].includes(z)) return "巳";
    if (["寅", "午", "戌"].includes(z)) return "亥";
    if (["巳", "酉", "丑"].includes(z)) return "寅";
    if (["亥", "卯", "未"].includes(z)) return "申";
    return "";
  };
  if (monthZhi === getJiesha(yearZhi) || monthZhi === getJiesha(dayZhi)) {
    list.push("劫煞");
  }

  // 华盖
  const getHuagai = (z: string): string => {
    if (["申", "子", "辰"].includes(z)) return "辰";
    if (["寅", "午", "戌"].includes(z)) return "戌";
    if (["巳", "酉", "丑"].includes(z)) return "丑";
    if (["亥", "卯", "未"].includes(z)) return "未";
    return "";
  };
  if (monthZhi === getHuagai(yearZhi) || monthZhi === getHuagai(dayZhi)) {
    list.push("华盖");
  }

  // 将星
  const getJiangxing = (z: string): string => {
    if (["申", "子", "辰"].includes(z)) return "子";
    if (["寅", "午", "戌"].includes(z)) return "午";
    if (["巳", "酉", "丑"].includes(z)) return "酉";
    if (["亥", "卯", "未"].includes(z)) return "卯";
    return "";
  };
  if (monthZhi === getJiangxing(yearZhi) || monthZhi === getJiangxing(dayZhi)) {
    list.push("将星");
  }

  // 禄神
  const luMap: Record<string, string> = {
    "甲": "寅", "乙": "卯", "丙": "巳", "丁": "午", "戊": "巳",
    "己": "午", "庚": "申", "辛": "酉", "壬": "亥", "癸": "子",
  };
  if (monthZhi === luMap[dayGan]) {
    list.push("禄神");
  }

  // 羊刃
  const yangrenMap: Record<string, string> = {
    "甲": "卯", "乙": "辰", "丙": "午", "丁": "未", "戊": "午",
    "己": "未", "庚": "酉", "辛": "戌", "壬": "子", "癸": "丑",
  };
  if (monthZhi === yangrenMap[dayGan]) {
    list.push("羊刃");
  }

  return list;
}

// ═══════════════════════════════════════════════════════
// 评分计算
// ═══════════════════════════════════════════════════════

function calcMonthScore(
  baziChart: BaziChart,
  monthGan: string,
  monthZhi: string,
  shishen: string,
  dizhiRelations: Record<string, string>,
  strength: string,
  shensha: string[],
  dayunGanZhi: string,
): number {
  let score = 55; // 基础分

  // 十神加分
  const shishenBonus: Record<string, number> = {
    "正财": 5, "偏财": 4, "正官": 6, "正印": 5, "食神": 4,
    "偏印": 1, "伤官": -2, "七杀": -3, "比肩": 0, "劫财": -3,
  };
  score += shishenBonus[shishen] ?? 0;

  // 五行旺衰
  const strengthBonus: Record<string, number> = {
    "旺": 8, "相": 5, "休": 0, "囚": -5, "死": -8,
  };
  score += strengthBonus[strength] ?? 0;

  // 地支关系
  for (const rel of Object.values(dizhiRelations)) {
    if (rel.includes("六合")) score += 5;
    if (rel.includes("六冲")) score -= 7;
    if (rel.includes("六害")) score -= 3;
    if (rel.includes("伏吟")) score -= 2;
  }

  // 神煞
  for (const ss of shensha) {
    switch (ss) {
      case "天乙贵人": score += 6; break;
      case "禄神": score += 5; break;
      case "将星": score += 4; break;
      case "桃花": score += 2; break;
      case "华盖": score += 1; break;
      case "驿马": score += 1; break;
      case "劫煞": score -= 4; break;
      case "羊刃": score -= 5; break;
    }
  }

  // 大运叠加
  if (dayunGanZhi) {
    const dayunZhi = dayunGanZhi[1] || "";
    const dayunRel = getDizhiRelation(monthZhi, dayunZhi);
    if (dayunRel.includes("六合")) score += 3;
    if (dayunRel.includes("六冲")) score -= 3;
  }

  return Math.max(0, Math.min(100, Math.round(score)));
}

// ═══════════════════════════════════════════════════════
// 月度总结生成
// ═══════════════════════════════════════════════════════

function buildMonthSummary(
  month: number,
  monthGanZhi: string,
  shishen: string,
  score: number,
  shensha: string[],
  dizhiRelations: Record<string, string>,
  tianGanHehua: string = "",
): string {
  let summary = "";

  // 基调
  if (score >= 75) summary = `${month}月（${monthGanZhi}）运势旺盛`;
  else if (score >= 60) summary = `${month}月（${monthGanZhi}）运势平顺`;
  else if (score >= 45) summary = `${month}月（${monthGanZhi}）运势平淡`;
  else summary = `${month}月（${monthGanZhi}）运势低迷`;

  // 十神
  summary += `，十神${shishen}`;

  // 流月天干五合化（B92 补全）
  if (tianGanHehua) {
    summary += `，${tianGanHehua}`;
  }

  // 地支关系摘要
  const notable = Object.entries(dizhiRelations)
    .filter(([, rel]) => rel !== "无特殊")
    .map(([pos, rel]) => `${pos}${rel}`);
  if (notable.length > 0) {
    summary += `，${notable.join("、")}`;
  }

  // 神煞
  if (shensha.length > 0) {
    summary += `，神煞：${shensha.join("、")}`;
  }

  // 建议
  if (score >= 75) summary += "。宜积极进取把握良机。";
  else if (score >= 60) summary += "。稳中求进，顺势而为。";
  else if (score >= 45) summary += "。宜守成蓄力，不宜冒进。";
  else summary += "。宜韬光养晦，谨慎行事。";

  return summary;
}
