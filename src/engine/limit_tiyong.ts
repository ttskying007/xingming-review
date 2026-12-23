/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 七政四余限运体用分析引擎
 *
 * 体用规则：
 * - 命为体，限为用
 * - 限主生命主 → 大限得力，诸事顺遂（生）
 * - 限主克命主 → 大限受制，多阻碍（克）
 * - 命主生限主 → 耗泄精力，付出多回报少（泄）
 * - 命主克限主 → 费力可得，辛苦有成（耗）
 * - 比和 → 平稳过渡（比和）
 */

import type {
  AstroChart,
  TimingPeriod,
  StarPosition,
  FullXMSYReport,
} from "./types.ts";
import { MANSION_CONFIG } from "./mansion_config.ts";
import { BRANCHES } from "./constants.ts";

// ── 五行属性映射 ──
const STAR_EL: Record<string, "木" | "火" | "土" | "金" | "水"> = {
  "木星": "木", "紫气": "木",
  "火星": "火", "太阳": "火", "罗睺": "火",
  "土星": "土", "计都": "土",
  "金星": "金",
  "水星": "水", "太阴": "水", "月孛": "水",
};

const EL_NAMES: Record<string, string> = {
  "木": "木", "火": "火", "土": "土", "金": "金", "水": "水",
};

// ── 五行生克关系 ──
const EL_GENERATES: Record<string, string> = {
  "木": "火", "火": "土", "土": "金", "金": "水", "水": "木",
};
const EL_OVERCOMES: Record<string, string> = {
  "木": "土", "土": "水", "水": "火", "火": "金", "金": "木",
};

// ── 五行旺衰季节矩阵 ──
const SEASON_MATRIX: Record<string, Record<string, string>> = {
  // 通行五态（原「胎」为「休」之误，2026-08-30 批次21修正）
  "春": { "木": "旺", "火": "相", "土": "死", "金": "囚", "水": "休" },
  "夏": { "火": "旺", "土": "相", "金": "死", "水": "囚", "木": "休" },
  "秋": { "金": "旺", "水": "相", "木": "死", "火": "囚", "土": "休" },
  "冬": { "水": "旺", "木": "相", "火": "死", "土": "囚", "金": "休" },
};

// ══════════════════════════════════════════════
// 接口定义
// ══════════════════════════════════════════════

export type TiyongRelation = "生" | "克" | "比和" | "泄" | "耗";

export interface LimitTiyong {
  /** 大限信息 */
  limitPalace: string;
  limitRuler: string;
  mingduRuler: string;

  /** 体用关系 */
  relation: TiyongRelation;
  limitToMingRelation: string;
  mingToLimitRelation: string;

  /** 分析 */
  analysis: {
    overall: string;
    career: string;
    wealth: string;
    health: string;
  };

  /** 评分 (0-100) */
  score: number;

  /** 逐年概要 */
  yearlySummary: {
    year: number;
    transitStar: string;
    interaction: string;
    score: number;
  }[];
}

// ══════════════════════════════════════════════
// 核心辅助函数
// ══════════════════════════════════════════════

/**
 * 由星名取五行
 */
function getStarElement(starName: string): string {
  return STAR_EL[starName] ?? "木";
}

/**
 * 判断两五行之间的体用关系（以A对B的视角：A是施动者，B是受动者）
 * - A生B → 从A看是"泄"，从B看是"生"
 * - A克B → 从A看是"耗"，从B看是"克"
 */
function determineRelation(elA: string, elB: string): TiyongRelation {
  if (elA === elB) return "比和";
  if (EL_GENERATES[elA] === elB) return "泄"; // A生B → A泄
  if (EL_OVERCOMES[elA] === elB) return "耗"; // A克B → A耗
  if (EL_GENERATES[elB] === elA) return "生"; // B生A → A得生
  if (EL_OVERCOMES[elB] === elA) return "克"; // B克A → A受克
  return "比和";
}

/**
 * 由大限宫位获取限宫主星
 */
function getLimitPalaceRuler(chart: AstroChart, period: TimingPeriod): string {
  const palaceEntry = chart.palaces[period.palaceName];
  return palaceEntry?.rulerStar ?? chart.mingDuRuler;
}

/**
 * 由大限宿度获取限度主星
 */
function getLimitMansionRuler(chart: AstroChart, period: TimingPeriod): string {
  const mansionName = period.mansionName?.replace("宿", "") ?? "";
  const mansionList = MANSION_CONFIG[chart.mansionSystem ?? "CLASSICAL_LIMIT"] ?? MANSION_CONFIG.CLASSICAL_LIMIT;
  const mItem = mansionList.find((m) => m.name === mansionName);
  return mItem?.ruler ?? getLimitPalaceRuler(chart, period);
}

/**
 * 确定出生季节
 */
function getSeasonFromChart(chart: AstroChart): string {
  const monthZhi = chart.bazi?.month.zhi ?? "寅";
  if (["寅", "卯", "辰"].includes(monthZhi)) return "春";
  if (["巳", "午", "未"].includes(monthZhi)) return "夏";
  if (["申", "酉", "戌"].includes(monthZhi)) return "秋";
  return "冬";
}

/**
 * 由流年地支获取太岁星（简化的流年主星）
 */
function getTransitStarForYear(chart: AstroChart, year: number): string {
  const branchIdx = ((year - 1984) % 12 + 12) % 12;
  const branch = BRANCHES[branchIdx];
  // 地支对应宫主星
  const palaceEntry = Object.values(chart.palaces).find(
    (p) => p.branchPalace === branch
  );
  return palaceEntry?.rulerStar ?? "太阳";
}

// ══════════════════════════════════════════════
// 分析文本模板
// ══════════════════════════════════════════════

const OVERALL_TEMPLATES: Record<TiyongRelation, string[]> = {
  "生": [
    "大限宫主生命度主，运势得力，诸事顺遂，如有神助。",
    "限主生扶命度，天时地利皆备，此运为人生黄金期。",
    "限星恩泽命主，外力充沛，贵人频现，万事亨通。",
  ],
  "克": [
    "大限宫主克命度主，运势受制，多阻碍波折，宜静守。",
    "限主克伐命度，外压沉重，行事多掣肘，须谨慎应对。",
    "限星难星当头，此运压力巨大，凡事以退为进为宜。",
  ],
  "比和": [
    "大限宫主与命度主比和，运势平稳，不温不火，循规蹈矩。",
    "限主与命主同气，运程平顺过渡，无大吉亦无大凶。",
    "限星平和命度，此运稳定发展，宜深耕细作。",
  ],
  "泄": [
    "命度主生大限宫主，精力耗泄，付出多而回报少。",
    "命主生扶限主，泄气过重，需防入不敷出，宜节制收敛。",
    "限星吸纳命度之气，此运耗神费力，须量力而行。",
  ],
  "耗": [
    "命度主克大限宫主，费力可得，辛苦有成。",
    "命主克伐限主，虽能克服阻力但耗费巨大，得中有失。",
    "限星被命度所克，此运劳碌奔波，终有所获但不轻松。",
  ],
};

const CAREER_TEMPLATES: Record<TiyongRelation, string> = {
  "生": "事业方面得运势加持，贵人提携，升职加薪机会多。宜主动出击，大胆拓展。",
  "克": "事业方面阻力重重，竞争激烈，易遭小人暗算。宜低调保守，稳扎稳打。",
  "比和": "事业方面平稳发展，按部就班。宜维持现状，不宜冒进。",
  "泄": "事业方面付出巨大但回报有限，易感疲惫。宜调整节奏，避免过度消耗。",
  "耗": "事业方面辛苦奋斗终有所成，但过程曲折。宜坚持目标，不怕吃苦。",
};

const WEALTH_TEMPLATES: Record<TiyongRelation, string> = {
  "生": "财运亨通，正偏财皆旺。投资得利，收入水涨船高。",
  "克": "财运低迷，破财风险高。不宜投机冒险，以守为主。",
  "比和": "财运平稳，收支平衡。不宜大额投资，宜稳健理财。",
  "泄": "财运不聚，花销大于收入。须节制开支，防入不敷出。",
  "耗": "财运辛苦得财，劳碌求财。虽有所获但代价不菲。",
};

const HEALTH_TEMPLATES: Record<TiyongRelation, string> = {
  "生": "健康状态良好，精力充沛，元气旺盛。但仍需保持规律作息。",
  "克": "健康需格外注意，易有暗疾或意外伤损。宜定期体检，劳逸结合。",
  "比和": "健康平稳，无大碍。保持良好生活习惯即可。",
  "泄": "精力易耗散，需防疲劳过度、心神不宁。宜静养调息。",
  "耗": "身体消耗较大，易因劳累致病。须注意休息与营养补充。",
};

// ══════════════════════════════════════════════
// 主函数
// ══════════════════════════════════════════════

/**
 * 计算单个大限的体用关系
 */
export function calculateLimitTiyong(
  chart: AstroChart,
  limitPeriod: TimingPeriod
): LimitTiyong {
  const mingduRuler = chart.mingDuRuler;
  const limitRuler = getLimitPalaceRuler(chart, limitPeriod);
  const limitMansionRuler = getLimitMansionRuler(chart, limitPeriod);

  const mingEl = getStarElement(mingduRuler);
  const limitEl = getStarElement(limitRuler);
  const mansionEl = getStarElement(limitMansionRuler);

  // 综合限主五行（宫主与度主加权，以宫主为主）
  const effectiveLimitEl = limitEl;

  // 从限主角度看对命主的关系
  const limitToMing = determineRelation(effectiveLimitEl, mingEl);
  // 从命主角度看对限主的关系
  const mingToLimit = determineRelation(mingEl, effectiveLimitEl);

  // 选择主要体用关系（以限主对命主为主）
  const relation = limitToMing;

  // 评分计算
  const season = getSeasonFromChart(chart);
  const mingSeasonalStrength = SEASON_MATRIX[season]?.[mingEl] ?? "平";
  const limitSeasonalStrength = SEASON_MATRIX[season]?.[effectiveLimitEl] ?? "平";

  let baseScore = 60;
  switch (relation) {
    case "生": baseScore = 85; break;
    case "克": baseScore = 35; break;
    case "比和": baseScore = 65; break;
    case "泄": baseScore = 45; break;
    case "耗": baseScore = 50; break;
  }

  // 季节旺衰修正
  if (mingSeasonalStrength === "旺" || mingSeasonalStrength === "相") {
    baseScore += 5;
  } else if (mingSeasonalStrength === "囚" || mingSeasonalStrength === "死") {
    baseScore -= 5;
  }
  if (limitSeasonalStrength === "旺" || limitSeasonalStrength === "相") {
    baseScore += 3;
  } else if (limitSeasonalStrength === "囚" || limitSeasonalStrength === "死") {
    baseScore -= 3;
  }

  // 命度主亮度修正
  const mingStarObj = chart.stars[mingduRuler];
  if (mingStarObj?.brightness === "明") baseScore += 5;
  else if (mingStarObj?.brightness === "暗") baseScore -= 5;

  // 限宫主亮度修正
  const limitStarObj = chart.stars[limitRuler];
  if (limitStarObj?.brightness === "明") baseScore += 3;
  else if (limitStarObj?.brightness === "暗") baseScore -= 3;

  // 限度主亮度修正
  const mansionRulerObj = chart.stars[limitMansionRuler];
  if (mansionRulerObj?.brightness === "明" && !mansionRulerObj?.isRetrograde) {
    baseScore += 2;
  }

  // 大限 hitStars 碰撞修正（来自 timing_trigger）
  const scoreDelta = limitPeriod.timing_trigger?.score_delta ?? 0;
  baseScore += scoreDelta;

  baseScore = Math.max(5, Math.min(98, baseScore));

  // 选择分析文本
  const templateIdx = (limitPeriod.startAge + limitPeriod.endAge) % 3;
  const overall = OVERALL_TEMPLATES[relation][templateIdx] ?? OVERALL_TEMPLATES[relation][0];
  const career = CAREER_TEMPLATES[relation];
  const wealth = WEALTH_TEMPLATES[relation];
  const health = HEALTH_TEMPLATES[relation];

  // 逐年概要
  const birthYear = parseInt(chart.birthTime.split("-")[0]) || new Date().getFullYear();
  const yearlySummary: LimitTiyong["yearlySummary"] = [];
  const annualDetails = limitPeriod.annualLimitDetails ?? [];

  for (const ad of annualDetails) {
    const transitStar = getTransitStarForYear(chart, ad.year);
    const transitEl = getStarElement(transitStar);
    const transitToMing = determineRelation(transitEl, mingEl);

    let yearScore = baseScore;
    switch (transitToMing) {
      case "生": yearScore += 8; break;
      case "克": yearScore -= 10; break;
      case "比和": yearScore += 2; break;
      case "泄": yearScore -= 3; break;
      case "耗": yearScore -= 5; break;
    }
    yearScore = Math.max(5, Math.min(98, yearScore));

    const interactionText =
      `流年主星[${transitStar}](${EL_NAMES[transitEl]})对命度主[${mingduRuler}](${EL_NAMES[mingEl]})呈${transitToMing}关系`;

    yearlySummary.push({
      year: ad.year,
      transitStar,
      interaction: interactionText,
      score: yearScore,
    });
  }

  // 若没有逐年明细，生成概要版本
  if (yearlySummary.length === 0) {
    for (let age = limitPeriod.startAge; age <= limitPeriod.endAge; age++) {
      const year = birthYear + age - 1;
      const transitStar = getTransitStarForYear(chart, year);
      const transitEl = getStarElement(transitStar);
      const transitToMing = determineRelation(transitEl, mingEl);

      let yearScore = baseScore;
      switch (transitToMing) {
        case "生": yearScore += 8; break;
        case "克": yearScore -= 10; break;
        case "比和": yearScore += 2; break;
        case "泄": yearScore -= 3; break;
        case "耗": yearScore -= 5; break;
      }
      yearScore = Math.max(5, Math.min(98, yearScore));

      yearlySummary.push({
        year,
        transitStar,
        interaction: `流年主星[${transitStar}](${EL_NAMES[transitEl]})对命度主[${mingduRuler}](${EL_NAMES[mingEl]})呈${transitToMing}关系`,
        score: yearScore,
      });
    }
  }

  const limitToMingText =
    `限宫主[${limitRuler}](${EL_NAMES[effectiveLimitEl]})对命度主[${mingduRuler}](${EL_NAMES[mingEl]})呈${limitToMing}关系`;
  const mingToLimitText =
    `命度主[${mingduRuler}](${EL_NAMES[mingEl]})对限宫主[${limitRuler}](${EL_NAMES[effectiveLimitEl]})呈${mingToLimit}关系`;

  return {
    limitPalace: limitPeriod.palaceName,
    limitRuler,
    mingduRuler,
    relation,
    limitToMingRelation: limitToMingText,
    mingToLimitRelation: mingToLimitText,
    analysis: { overall, career, wealth, health },
    score: Math.round(baseScore),
    yearlySummary,
  };
}

/**
 * 计算所有大限的体用关系
 */
export function calculateAllLimitTiyong(
  chart: AstroChart,
  timeline: TimingPeriod[]
): LimitTiyong[] {
  return timeline.map((period) => calculateLimitTiyong(chart, period));
}

/**
 * 生成限运体用报告文本（**ASCII 文本版**：`═` 边框 + 缩进 + 逐年 ▲▼─）
 *
 * @unwired 已知未接线（B4859）：**项目内所有展示位都走结构化渲染** ——
 * 报告模式是 `ZiweiQizhengSection` 的卡片（6 步明细），PDF 是表格 + "一生限运"汇总行
 * （B4859 补的，读同一份 `limitTiyong` 数组）。
 * ASCII 文本块在 PDF/网页里都比表格差（等宽字体、无法换行、移动端断行），
 * 因此没有合适的消费者。若要"纯文本导出"（CLI/记事本），再接线本函数。
 */
export function generateLimitReport(limits: LimitTiyong[]): string {
  if (limits.length === 0) return "暂无大限体用分析数据。";

  const lines: string[] = [];
  lines.push("═══════════════════════════════════════");
  lines.push("        七政四余·限运体用总论");
  lines.push("═══════════════════════════════════════");
  lines.push("");

  for (const lim of limits) {
    lines.push(`【${lim.limitPalace}限】(${lim.score}分) 体用：${lim.relation}`);
    lines.push(`  限宫主：${lim.limitRuler}  命度主：${lim.mingduRuler}`);
    lines.push(`  ${lim.limitToMingRelation}`);
    lines.push(`  ${lim.mingToLimitRelation}`);
    lines.push(`  总论：${lim.analysis.overall}`);
    lines.push(`  事业：${lim.analysis.career}`);
    lines.push(`  财运：${lim.analysis.wealth}`);
    lines.push(`  健康：${lim.analysis.health}`);

    if (lim.yearlySummary.length > 0) {
      lines.push("  逐年概要：");
      for (const ys of lim.yearlySummary) {
        const marker = ys.score >= 70 ? "▲" : ys.score <= 40 ? "▼" : "─";
        lines.push(`    ${marker} ${ys.year}年 [${ys.transitStar}] ${ys.interaction} (${ys.score}分)`);
      }
    }
    lines.push("");
  }

  // 综合评分
  const avgScore = Math.round(
    limits.reduce((sum, l) => sum + l.score, 0) / limits.length
  );
  const bestLimit = limits.reduce((a, b) => (a.score > b.score ? a : b));
  const worstLimit = limits.reduce((a, b) => (a.score < b.score ? a : b));

  lines.push("───────────────────────────────────────");
  lines.push(`  一生限运综合评分：${avgScore}分`);
  lines.push(`  最佳大限：${bestLimit.limitPalace}限 (${bestLimit.score}分)`);
  lines.push(`  最需留意：${worstLimit.limitPalace}限 (${worstLimit.score}分)`);
  lines.push("═══════════════════════════════════════");

  return lines.join("\n");
}
