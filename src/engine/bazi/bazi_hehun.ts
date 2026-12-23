/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 八字合婚引擎
 *
 * 基于传统命理学"合婚六法"：
 *   1. 天干合（甲己合化土、乙庚合化金、丙辛合化水、丁壬合化木、戊癸合化火）
 *   2. 地支合（六合、三合、半合）
 *   3. 纳音关系（金金、金木、金水…相生相克）
 *   4. 用神互补（双方喜用神互为所需）
 *   5. 日柱关系（日干生克合 + 日支冲合刑害）
 *   6. 刑冲害惩罚（六合六冲三刑六害叠加扣分）
 *
 * 评分区间：0 - 100
 *   ≥ 85  上等婚（琴瑟和鸣，天作之合）
 *   60-84 中等婚（中和稳润，可配需调）
 *   < 60  下等婚（气滞有克，慎重考量）
 */

import { TIANGAN, BRANCHES as DIZHI } from "../constants.ts";
import { NAYIN_MAP } from "./ganzhi.ts";
import {
  getElement, elementRelation, generates,
} from "./bazi_wuxing_utils.ts";
import type { BaziChart } from "./bazi_engine.ts";

// ═══════════════════════════════════════════════════════
// 类型声明
// ═══════════════════════════════════════════════════════

export interface HehunResult {
  /** 天干合评分（0-20） */
  tianganHe: {
    hasHe: boolean;
    heType: string;
    score: number;
  };
  /** 地支合评分（0-20） */
  dizhiHe: {
    liuhe: boolean;
    sanhe: boolean;
    score: number;
  };
  /** 纳音关系评分（0-15） */
  nayinRelation: {
    relation: string;
    score: number;
  };
  /** 用神互补评分（0-15） */
  yongshenComplement: {
    complementary: boolean;
    score: number;
  };
  /** 日柱关系评分（0-15） */
  dayPillarRelation: {
    relation: string;
    score: number;
  };
  /** 刑冲害惩罚（0 至 -15） */
  xingchong: {
    hasXing: boolean;
    hasChong: boolean;
    hasHai: boolean;
    penalty: number;
  };
  /** 总分（0-100） */
  totalScore: number;
  /** 合婚等级 */
  level: string;
  /** 综合分析文本 */
  analysis: string;
}

// ═══════════════════════════════════════════════════════
// 常量表
// ═══════════════════════════════════════════════════════

// 天干五合
const TIANGAN_HE: [string, string, string][] = [
  ["甲", "己", "土"], ["乙", "庚", "金"], ["丙", "辛", "水"],
  ["丁", "壬", "木"], ["戊", "癸", "火"],
];

// 地支六合
const DIZHI_LIUHE: [string, string, string][] = [
  ["子", "丑", "土"], ["寅", "亥", "木"], ["卯", "戌", "火"],
  ["辰", "酉", "金"], ["巳", "申", "水"], ["午", "未", "火"],
];

// 地支三合局
const DIZHI_SANHE: [string, string, string, string][] = [
  ["申", "子", "辰", "水"], ["巳", "酉", "丑", "金"],
  ["寅", "午", "戌", "火"], ["亥", "卯", "未", "木"],
];

// 地支六冲
const DIZHI_CHONG: [string, string][] = [
  ["子", "午"], ["丑", "未"], ["寅", "申"],
  ["卯", "酉"], ["辰", "戌"], ["巳", "亥"],
];

// 地支六害
const DIZHI_HAI: [string, string][] = [
  ["子", "未"], ["丑", "午"], ["寅", "巳"],
  ["卯", "辰"], ["申", "亥"], ["酉", "戌"],
];

// 地支三刑
const DIZHI_XING: [string, string, string][] = [
  ["寅", "巳", "申"], ["丑", "戌", "未"],
  ["子", "卯", "卯"], // 无礼之刑（子卯）
];
// 自刑
const ZIXING: string[] = ["辰", "午", "酉", "亥"];

// 纳音五行提取
const NAYIN_ELEMENT: Record<string, string> = {};
for (const [gz, ny] of Object.entries(NAYIN_MAP)) {
  const el = ny.slice(-1); // 最后一个字通常是五行（金/木/水/火/土）
  if (["金", "木", "水", "火", "土"].includes(el)) {
    NAYIN_ELEMENT[gz] = el;
  } else {
    // 特殊纳音名处理
    NAYIN_ELEMENT[gz] = "土"; // 默认
  }
}

// 五行生克关系已导入自 bazi_wuxing_utils.ts

// ═══════════════════════════════════════════════════════
// 主函数
// ═══════════════════════════════════════════════════════

/**
 * 分析两人八字合婚匹配度。
 *
 * @param person1 第一人八字命盘（BaziChart）
 * @param person2 第二人八字命盘（BaziChart）
 * @returns HehunResult 合婚分析结果
 */
export function analyzeHehun(person1: BaziChart, person2: BaziChart): HehunResult {
  const p1 = person1;
  const p2 = person2;

  // ── 1. 天干合（0-20）──
  const tianganHe = calcTianganHe(p1, p2);

  // ── 2. 地支合（0-20）──
  const dizhiHe = calcDizhiHe(p1, p2);

  // ── 3. 纳音关系（0-15）──
  const nayinRelation = calcNayinRelation(p1, p2);

  // ── 4. 用神互补（0-15）──
  const yongshenComplement = calcYongshenComplement(p1, p2);

  // ── 5. 日柱关系（0-15）──
  const dayPillarRelation = calcDayPillarRelation(p1, p2);

  // ── 6. 刑冲害惩罚（0 至 -15）──
  const xingchong = calcXingchong(p1, p2);

  // ── 总分 ──
  const totalScore = Math.max(
    0,
    Math.min(
      100,
      tianganHe.score +
        dizhiHe.score +
        nayinRelation.score +
        yongshenComplement.score +
        dayPillarRelation.score +
        xingchong.penalty
    )
  );

  // ── 等级 ──
  let level: string;
  if (totalScore >= 85) level = "上等婚";
  else if (totalScore >= 60) level = "中等婚";
  else level = "下等婚";

  // ── 综合分析文本 ──
  const analysis = buildAnalysis(
    p1, p2, tianganHe, dizhiHe, nayinRelation,
    yongshenComplement, dayPillarRelation, xingchong,
    totalScore, level,
  );

  return {
    tianganHe,
    dizhiHe,
    nayinRelation,
    yongshenComplement,
    dayPillarRelation,
    xingchong,
    totalScore,
    level,
    analysis,
  };
}

// ═══════════════════════════════════════════════════════
// 子模块 1：天干合
// ═══════════════════════════════════════════════════════

function calcTianganHe(
  p1: BaziChart,
  p2: BaziChart,
): { hasHe: boolean; heType: string; score: number } {
  // 重点看日干之间的天干合，其次看年干
  const dayGan1 = p1.day.gan;
  const dayGan2 = p2.day.gan;
  const yearGan1 = p1.year.gan;
  const yearGan2 = p2.year.gan;

  let hasHe = false;
  let heType = "";
  let score = 8; // 基础分（天干相合为加分项，不合不扣分）

  // 日干合
  for (const [a, b, el] of TIANGAN_HE) {
    if ((a === dayGan1 && b === dayGan2) || (b === dayGan1 && a === dayGan2)) {
      hasHe = true;
      heType = `日干合化${el}（${a}${b}）`;
      score = 20;
      break;
    }
  }

  // 年干合（如果日干已合则叠加半分）
  for (const [a, b, el] of TIANGAN_HE) {
    if ((a === yearGan1 && b === yearGan2) || (b === yearGan1 && a === yearGan2)) {
      if (hasHe) {
        heType += ` + 年干合化${el}`;
        score = Math.min(20, score + 3);
      } else {
        hasHe = true;
        heType = `年干合化${el}（${a}${b}）`;
        score = 15;
      }
      break;
    }
  }

  // 如果无合，检测天干五行关系
  if (!hasHe) {
    const el1 = getElement(dayGan1);
    const el2 = getElement(dayGan2);
    const rel = elementRelation(el1, el2);
    if (rel === "生我" || rel === "我生") {
      score = 12;
      heType = `日干五行${rel}（${el1}↔${el2}）`;
    } else if (rel === "比和") {
      score = 10;
      heType = `日干五行比和（${el1}↔${el2}）`;
    } else {
      score = 6;
      heType = `日干五行${rel}（${el1}↔${el2}），需磨合`;
    }
  }

  return { hasHe, heType, score: Math.min(20, score) };
}

// ═══════════════════════════════════════════════════════
// 子模块 2：地支合
// ═══════════════════════════════════════════════════════

function calcDizhiHe(
  p1: BaziChart,
  p2: BaziChart,
): { liuhe: boolean; sanhe: boolean; score: number } {
  const pillars1 = [p1.year, p1.month, p1.day, p1.hour];
  const pillars2 = [p2.year, p2.month, p2.day, p2.hour];

  let liuheCount = 0;
  let sanheCount = 0;
  let hasLiuhe = false;
  let hasSanhe = false;
  const liuheDetails: string[] = [];
  const sanheDetails: string[] = [];

  // 检测所有柱之间的六合
  for (const pi1 of pillars1) {
    for (const pi2 of pillars2) {
      for (const [a, b, el] of DIZHI_LIUHE) {
        if ((a === pi1.zhi && b === pi2.zhi) || (b === pi1.zhi && a === pi2.zhi)) {
          liuheCount++;
          hasLiuhe = true;
          liuheDetails.push(`${pi1.zhi}${pi2.zhi}合化${el}`);
        }
      }
    }
  }

  // 检测三合局（双方四柱地支合在一起构成三合）
  const allZhis = [...pillars1.map(p => p.zhi), ...pillars2.map(p => p.zhi)];
  for (const [a, b, c, el] of DIZHI_SANHE) {
    if (allZhis.includes(a) && allZhis.includes(b) && allZhis.includes(c)) {
      sanheCount++;
      hasSanhe = true;
      sanheDetails.push(`${a}${b}${c}三合${el}局`);
    }
  }

  // 评分
  let score = 6; // 基础分
  score += liuheCount * 4; // 每对六合 +4
  score += sanheCount * 5; // 每个三合 +5
  score = Math.min(20, score);

  return {
    liuhe: hasLiuhe,
    sanhe: hasSanhe,
    score,
  };
}

// ═══════════════════════════════════════════════════════
// 子模块 3：纳音关系
// ═══════════════════════════════════════════════════════

function calcNayinRelation(
  p1: BaziChart,
  p2: BaziChart,
): { relation: string; score: number } {
  // 以日柱纳音为主
  // B3959：纳音五行查不到 ⇒ **不作裁断**（旧写法 `|| "土"` 会让两侧都落土 ⇒ 判「纳音比和」13 分）
  const ny1 = NAYIN_ELEMENT[p1.day.ganzhi] ?? "";
  const ny2 = NAYIN_ELEMENT[p2.day.ganzhi] ?? "";
  if (!ny1 || !ny2) {
    return { relation: "日柱纳音五行未解析，纳音合婚不作判定（不计分）", score: 0 };
  }

  const rel = elementRelation(ny1, ny2);
  let score = 8; // 基础
  let relation = `${p1.day.nayin}(${ny1}) ↔ ${p2.day.nayin}(${ny2})：`;

  if (rel === "比和") {
    score = 13;
    relation += "纳音比和，性趣相近";
  } else if (rel === "生我") {
    score = 15;
    relation += "对方纳音生我，得滋养";
  } else if (rel === "我生") {
    score = 12;
    relation += "我纳音生对方，乐于付出";
  } else if (rel === "克我") {
    score = 5;
    relation += "对方纳音克我，需多包容";
  } else {
    score = 6;
    relation += "我纳音克对方，需多体谅";
  }

  // 年柱纳音辅助（B3959：任一侧未解析 ⇒ 不加这 2 分，也不按土比较）
  const nyYear1 = NAYIN_ELEMENT[p1.year.ganzhi] ?? "";
  const nyYear2 = NAYIN_ELEMENT[p2.year.ganzhi] ?? "";
  if (nyYear1 && nyYear2) {
    const yearRel = elementRelation(nyYear1, nyYear2);
    if (yearRel === "生我" || yearRel === "我生" || yearRel === "比和") {
      score = Math.min(15, score + 2);
    }
  }

  return { relation, score: Math.min(15, score) };
}

// ═══════════════════════════════════════════════════════
// 子模块 4：用神互补
// ═══════════════════════════════════════════════════════

function calcYongshenComplement(
  p1: BaziChart,
  p2: BaziChart,
): { complementary: boolean; score: number } {
  // 从四柱五行分布推断双方旺衰与所需
  const countElements = (chart: BaziChart): Record<string, number> => {
    const counts: Record<string, number> = { "木": 0, "火": 0, "土": 0, "金": 0, "水": 0 };
    for (const pillar of [chart.year, chart.month, chart.day, chart.hour]) {
      const eGan = getElement(pillar.gan);
      const eZhi = getElement(pillar.zhi);
      counts[eGan] = (counts[eGan] || 0) + 1;
      counts[eZhi] = (counts[eZhi] || 0) + 1;
    }
    return counts;
  };

  const counts1 = countElements(p1);
  const counts2 = countElements(p2);

  // 找出各自最旺和最弱的五行
  let max1 = "", min1 = "", max2 = "", min2 = "";
  let maxVal1 = -1, minVal1 = 99, maxVal2 = -1, minVal2 = 99;
  for (const el of ["木", "火", "土", "金", "水"]) {
    if (counts1[el] > maxVal1) { maxVal1 = counts1[el]; max1 = el; }
    if (counts1[el] < minVal1) { minVal1 = counts1[el]; min1 = el; }
    if (counts2[el] > maxVal2) { maxVal2 = counts2[el]; max2 = el; }
    if (counts2[el] < minVal2) { minVal2 = counts2[el]; min2 = el; }
  }

  // 互补判定：甲旺补乙缺，乙旺补甲缺
  let complementary = false;
  let complementCount = 0;
  if (max1 && min2 && max1 === min2) complementCount++;
  if (max2 && min1 && max2 === min1) complementCount++;

  let score = 6; // 基础
  if (complementCount >= 2) {
    complementary = true;
    score = 15;
  } else if (complementCount === 1) {
    complementary = true;
    score = 11;
  } else {
    // 检测日主五行是否互补
    const dayEl1 = getElement(p1.day.gan);
    const dayEl2 = getElement(p2.day.gan);
    if (generates(dayEl1, dayEl2) || generates(dayEl2, dayEl1)) {
      score = 10;
    } else {
      score = 7;
    }
  }

  return { complementary, score: Math.min(15, score) };
}

// ═══════════════════════════════════════════════════════
// 子模块 5：日柱关系
// ═══════════════════════════════════════════════════════

function calcDayPillarRelation(
  p1: BaziChart,
  p2: BaziChart,
): { relation: string; score: number } {
  const dayGan1 = p1.day.gan;
  const dayGan2 = p2.day.gan;
  const dayZhi1 = p1.day.zhi;
  const dayZhi2 = p2.day.zhi;

  const el1 = getElement(dayGan1);
  const el2 = getElement(dayGan2);
  const ganRel = elementRelation(el1, el2);

  let relation = `日干：${dayGan1}(${el1})↔${dayGan2}(${el2})，${ganRel}。`;
  let score = 8;

  // 日干关系评分
  if (ganRel === "生我" || ganRel === "我生") score += 3;
  else if (ganRel === "比和") score += 2;
  else score -= 1;

  // 日支关系
  let zhiRel = "无特殊";
  for (const [a, b, el] of DIZHI_LIUHE) {
    if ((a === dayZhi1 && b === dayZhi2) || (b === dayZhi1 && a === dayZhi2)) {
      zhiRel = `六合化${el}`;
      score += 3;
      break;
    }
  }
  for (const [a, b] of DIZHI_CHONG) {
    if ((a === dayZhi1 && b === dayZhi2) || (b === dayZhi1 && a === dayZhi2)) {
      zhiRel = "六冲";
      score -= 4;
      break;
    }
  }
  // 日支相同（伏吟）
  if (dayZhi1 === dayZhi2) {
    zhiRel = "伏吟（日支相同）";
    score -= 1;
  }

  relation += ` 日支：${dayZhi1}↔${dayZhi2}，${zhiRel}。`;
  score = Math.max(0, Math.min(15, score));

  return { relation, score };
}

// ═══════════════════════════════════════════════════════
// 子模块 6：刑冲害惩罚
// ═══════════════════════════════════════════════════════

function calcXingchong(
  p1: BaziChart,
  p2: BaziChart,
): { hasXing: boolean; hasChong: boolean; hasHai: boolean; penalty: number } {
  const zhisi1 = [p1.year.zhi, p1.month.zhi, p1.day.zhi, p1.hour.zhi];
  const zhisi2 = [p2.year.zhi, p2.month.zhi, p2.day.zhi, p2.hour.zhi];

  let chongCount = 0;
  let haiCount = 0;
  let xingCount = 0;

  // 六冲
  for (const z1 of zhisi1) {
    for (const z2 of zhisi2) {
      for (const [a, b] of DIZHI_CHONG) {
        if ((a === z1 && b === z2) || (b === z1 && a === z2)) {
          chongCount++;
        }
      }
    }
  }

  // 六害
  for (const z1 of zhisi1) {
    for (const z2 of zhisi2) {
      for (const [a, b] of DIZHI_HAI) {
        if ((a === z1 && b === z2) || (b === z1 && a === z2)) {
          haiCount++;
        }
      }
    }
  }

  // 三刑（双方地支交叉检测）
  const allZhis = [...zhisi1, ...zhisi2];
  for (const [a, b, c] of DIZHI_XING) {
    if (c === b) {
      // 子卯型（只需两个地支）
      if (allZhis.includes(a) && allZhis.filter(z => z === b).length >= 1) {
        // 确保双方各出一支
        if ((zhisi1.includes(a) && zhisi2.includes(b)) ||
            (zhisi2.includes(a) && zhisi1.includes(b))) {
          xingCount++;
        }
      }
    } else {
      // 三支型
      if (allZhis.includes(a) && allZhis.includes(b) && allZhis.includes(c)) {
        // 确保双方都有参与
        const has1 = zhisi1.some(z => z === a || z === b || z === c);
        const has2 = zhisi2.some(z => z === a || z === b || z === c);
        if (has1 && has2) xingCount++;
      }
    }
  }

  // 自刑
  for (const z of ZIXING) {
    if (zhisi1.includes(z) && zhisi2.includes(z)) {
      xingCount++;
    }
  }

  // 计算惩罚
  let penalty = 0;
  penalty -= chongCount * 3;
  penalty -= haiCount * 2;
  penalty -= xingCount * 3;
  penalty = Math.max(-15, penalty);

  return {
    hasXing: xingCount > 0,
    hasChong: chongCount > 0,
    hasHai: haiCount > 0,
    penalty,
  };
}

// ═══════════════════════════════════════════════════════
// 综合分析报告生成
// ═══════════════════════════════════════════════════════

function buildAnalysis(
  p1: BaziChart,
  p2: BaziChart,
  tgHe: { hasHe: boolean; heType: string; score: number },
  dzHe: { liuhe: boolean; sanhe: boolean; score: number },
  nayin: { relation: string; score: number },
  ysComp: { complementary: boolean; score: number },
  dayRel: { relation: string; score: number },
  xc: { hasXing: boolean; hasChong: boolean; hasHai: boolean; penalty: number },
  totalScore: number,
  level: string,
): string {
  const parts: string[] = [];

  parts.push(`【合婚总评】${level}，总分 ${totalScore}/100。`);

  parts.push(`【天干合（${tgHe.score}/20）】${tgHe.heType || "无天干合"}`);

  const dzParts: string[] = [];
  if (dzHe.liuhe) dzParts.push("有六合");
  if (dzHe.sanhe) dzParts.push("有三合局");
  parts.push(`【地支合（${dzHe.score}/20）】${dzParts.length > 0 ? dzParts.join("，") : "无地支合局"}`);

  parts.push(`【纳音（${nayin.score}/15）】${nayin.relation}`);

  parts.push(
    `【用神互补（${ysComp.score}/15）】${ysComp.complementary ? "双方五行互补，彼此滋养" : "互补性一般，需后天调和"}`
  );

  parts.push(`【日柱（${dayRel.score}/15）】${dayRel.relation}`);

  const xcParts: string[] = [];
  if (xc.hasChong) xcParts.push("有冲");
  if (xc.hasXing) xcParts.push("有刑");
  if (xc.hasHai) xcParts.push("有害");
  parts.push(
    `【刑冲害（${xc.penalty}分）】${xcParts.length > 0 ? xcParts.join("，") : "无刑冲害"}`
  );

  // 建议
  if (totalScore >= 85) {
    parts.push("【建议】天作之合，琴瑟和鸣，宜早结良缘。");
  } else if (totalScore >= 60) {
    parts.push("【建议】中等婚配，中和稳润，日常多沟通互谅可增进感情。");
  } else {
    parts.push("【建议】合婚偏低，气滞有克，需双方多加包容理解，辅以风水调理化解。");
  }

  return parts.join("\n");
}
