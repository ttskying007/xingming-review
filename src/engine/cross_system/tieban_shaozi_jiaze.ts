/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 铁板/邵子加则法整合引擎
 *
 * 功能：
 * 1. 同时调用铁板神数八卦加则法与邵子神数数取法
 * 2. 对比两系统先天卦象一致性
 * 3. 按领域合并条文，去重并标记双系统交叉命中
 * 4. 输出综合置信度与摘要
 */

import { calculateTieban, type TiebanResult, type TiebanClauseMatch, type TiebanBirthData } from "../tieban/index.ts";
import { calculateShaozi, type ShaoziResult, type ShaoziClauseMatch, type ShaoziBirthData } from "../shaozi/index.ts";
import type { BaziChart } from "../bazi/bazi_engine.ts";
import { getHourIndex } from "../shaozi/shaozi_sound_table.ts";

// ════════════════════════════════════════════════════════════
//  类型定义
// ════════════════════════════════════════════════════════════

/** 铁板/邵子加则法整合可选参数 */
export interface TiebanShaoziJiazeOptions {
  /** 性别 */
  gender?: "male" | "female";
  /** 出生小时（0-23），默认从 hourZhi 推导 */
  birthHour?: number;
  /** 出生分钟（0-59），默认 0 */
  birthMinute?: number;
  /** 出生公历年份 */
  birthYear?: number;
  /** 当前年龄或推运年龄 */
  age?: number;
  /** 父亲虚岁（用于邵子天命数） */
  fatherAge?: number;
  /** 母亲虚岁（用于邵子地命数） */
  motherAge?: number;
  /** 农历月份 1-12（用于邵子人命数） */
  lunarMonth?: number;
  /** 农历日期 1-30（用于邵子人命数） */
  lunarDay?: number;
  /** 铁板：使用备选先天卦法 */
  useAltMethod?: boolean;
  /** 铁板：已知六亲信息，用于考刻验证 */
  knownKinship?: { fatherZodiac?: string; motherZodiac?: string; spouseZodiac?: string };
}

/** 铁板/邵子加则法整合输入 */
export interface TiebanShaoziJiazeInput extends TiebanShaoziJiazeOptions {
  /** 年柱天干 */
  yearGan: string;
  /** 年柱地支 */
  yearZhi: string;
  /** 月柱天干 */
  monthGan: string;
  /** 月柱地支 */
  monthZhi: string;
  /** 日柱天干 */
  dayGan: string;
  /** 日柱地支 */
  dayZhi: string;
  /** 时柱天干 */
  hourGan: string;
  /** 时柱地支 */
  hourZhi: string;
  /** 可选：已排好的八字命盘，优先级高于单独四柱字段 */
  baziChart?: BaziChart;
}

/** 整合后的单一条文 */
export interface CombinedJiazeClause {
  /** 主ID（去重后优先保留铁板ID） */
  id: number;
  /** 来源系统 */
  source: "tieban" | "shaozi" | "both";
  /** 领域分类 */
  domain: string;
  /** 条文内容 */
  clause: string;
  /** 综合置信度 0-1 */
  confidence: number;
  /** 铁板原始ID列表 */
  tiebanIds: number[];
  /** 邵子原始ID列表 */
  shaoziIds: number[];
  /** 简短说明 */
  summary: string;
}

/** 卦象一致性分析 */
export interface JiazeHexagramAgreement {
  /** 铁板先天卦名 */
  tiebanXiantian: string;
  /** 铁板后天卦名 */
  tiebanHoutian: string;
  /** 邵子先天卦名（上卦+下卦） */
  shaoziXiantian: string;
  /** 两系统先天卦名是否一致 */
  match: boolean;
  /** 说明 */
  summary: string;
}

/** 领域统计 */
export interface JiazeDomainStat {
  /** 铁板条文数 */
  tiebanCount: number;
  /** 邵子条文数 */
  shaoziCount: number;
  /** 双系统交叉命中数 */
  bothCount: number;
  /** 该领域综合评分 0-100 */
  score: number;
}

/** 铁板/邵子加则法整合结果 */
export interface TiebanShaoziJiazeResult {
  /** 铁板神数结果 */
  tieban: TiebanResult;
  /** 邵子神数结果 */
  shaozi: ShaoziResult;
  /** 合并后的去重条文列表 */
  combinedClauses: CombinedJiazeClause[];
  /** 卦象一致性分析 */
  hexagramAgreement: JiazeHexagramAgreement;
  /** 按领域汇总 */
  domainSummary: Record<string, JiazeDomainStat>;
  /** 综合置信度 0-1 */
  confidence: number;
  /** 综合摘要 */
  summary: string;
}

// ════════════════════════════════════════════════════════════
//  常量
// ════════════════════════════════════════════════════════════

/** 地支 → 时辰索引（子=0, 丑=1, ..., 亥=11） */
const ZHI_TO_HOUR_IDX: Record<string, number> = {
  子: 0, 丑: 1, 寅: 2, 卯: 3, 辰: 4, 巳: 5,
  午: 6, 未: 7, 申: 8, 酉: 9, 戌: 10, 亥: 11,
};

/** 时辰索引 → 小时起点 */
const HOUR_IDX_TO_HOUR: number[] = [0, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21];

/** 领域关键词映射：邵子 category/subcategory → 统一领域 */
const SHAOZI_DOMAIN_KEYWORDS: Array<{ keywords: string[]; domain: string }> = [
  { keywords: ["父", "母", "妻", "子", "兄弟", "六亲"], domain: "六亲" },
  { keywords: ["财", "富", "禄"], domain: "财运" },
  { keywords: ["妻", "夫", "婚", "嫁", "娶"], domain: "婚姻" },
  { keywords: ["官", "职", "业", "仕"], domain: "事业" },
  { keywords: ["疾", "病", "寿"], domain: "健康" },
  { keywords: ["灾", "讼", "祸"], domain: "灾厄" },
];

/** 铁板 domain → 统一领域 */
const TIEBAN_DOMAIN_MAP: Record<string, string> = {
  father: "六亲",
  mother: "六亲",
  spouse: "六亲",
  children: "六亲",
  sibling: "六亲",
  destiny: "命运",
  annual: "流年",
  special: "特殊",
};

// ════════════════════════════════════════════════════════════
//  输入转换
// ════════════════════════════════════════════════════════════

/** 从输入构建铁板 BirthData */
function buildTiebanBirthData(input: TiebanShaoziJiazeInput): TiebanBirthData {
  return {
    yearGan: input.yearGan,
    yearZhi: input.yearZhi,
    monthGan: input.monthGan,
    monthZhi: input.monthZhi,
    dayGan: input.dayGan,
    dayZhi: input.dayZhi,
    hourGan: input.hourGan,
    hourZhi: input.hourZhi,
    gender: input.gender,
    useAltMethod: input.useAltMethod,
    knownKinship: input.knownKinship,
  };
}

/** 从输入构建邵子 BirthData */
function buildShaoziBirthData(input: TiebanShaoziJiazeInput): ShaoziBirthData {
  const hourIdx = ZHI_TO_HOUR_IDX[input.hourZhi] ?? 0;
  const birthHour = input.birthHour ?? HOUR_IDX_TO_HOUR[hourIdx] ?? 0;
  const birthMinute = input.birthMinute ?? 0;
  const lunarMonth = input.lunarMonth ?? 1;
  const lunarDay = input.lunarDay ?? 1;
  return {
    yearGan: input.yearGan,
    yearZhi: input.yearZhi,
    monthGan: input.monthGan,
    monthZhi: input.monthZhi,
    dayGan: input.dayGan,
    dayZhi: input.dayZhi,
    hourGan: input.hourGan,
    hourZhi: input.hourZhi,
    birthHour,
    birthMinute,
    birthYear: input.birthYear ?? 2000,
    age: input.age,
    gender: input.gender,
    fatherAge: input.fatherAge,
    motherAge: input.motherAge,
    lunarMonth,
    lunarDay,
  };
}

/** 从 BaziChart 构建输入 */
function inputFromBaziChart(chart: BaziChart, base: TiebanShaoziJiazeInput): TiebanShaoziJiazeInput {
  return {
    ...base,
    yearGan: chart.year.gan,
    yearZhi: chart.year.zhi,
    monthGan: chart.month.gan,
    monthZhi: chart.month.zhi,
    dayGan: chart.day.gan,
    dayZhi: chart.day.zhi,
    hourGan: chart.hour.gan,
    hourZhi: chart.hour.zhi,
    baziChart: chart,
  };
}

// ════════════════════════════════════════════════════════════
//  领域归一化
// ════════════════════════════════════════════════════════════

/** 将铁板 domain 映射到统一领域 */
function normalizeTiebanDomain(domain: string): string {
  return TIEBAN_DOMAIN_MAP[domain] ?? domain;
}

/** 将邵子 clause 映射到统一领域 */
function normalizeShaoziDomain(clause: ShaoziClauseMatch): string {
  const text = `${clause.category} ${clause.subcategory ?? ""} ${clause.clause}`;
  for (const { keywords, domain } of SHAOZI_DOMAIN_KEYWORDS) {
    if (keywords.some(k => text.includes(k))) return domain;
  }
  return clause.category ?? "其他";
}

// ════════════════════════════════════════════════════════════
//  条文合并
// ════════════════════════════════════════════════════════════

function mergeClauses(tieban: TiebanResult, shaozi: ShaoziResult): CombinedJiazeClause[] {
  const map = new Map<string, CombinedJiazeClause>();

  for (const c of tieban.clauses) {
    const key = c.clause.trim();
    if (!key) continue;
    const existing = map.get(key);
    if (existing) {
      existing.source = "both";
      if (!existing.tiebanIds.includes(c.id)) existing.tiebanIds.push(c.id);
      existing.confidence = Math.min(1, existing.confidence + c.confidence * 0.15);
      continue;
    }
    map.set(key, {
      id: c.id,
      source: "tieban",
      domain: normalizeTiebanDomain(c.domain),
      clause: c.clause,
      confidence: c.confidence,
      tiebanIds: [c.id],
      shaoziIds: [],
      summary: `铁板${c.domain}条文（key=${c.keyNumber}）`,
    });
  }

  for (const c of shaozi.clauses) {
    const key = c.clause.trim();
    if (!key) continue;
    const existing = map.get(key);
    if (existing) {
      existing.source = "both";
      if (!existing.shaoziIds.includes(c.id)) existing.shaoziIds.push(c.id);
      // 双系统交叉命中，置信度加成
      existing.confidence = Math.min(1, existing.confidence + 0.2);
      existing.summary = `铁板+邵子双系统交叉命中（${existing.domain}/${normalizeShaoziDomain(c)}）`;
      continue;
    }
    map.set(key, {
      id: c.id,
      source: "shaozi",
      domain: normalizeShaoziDomain(c),
      clause: c.clause,
      confidence: 0.75,
      tiebanIds: [],
      shaoziIds: [c.id],
      summary: `邵子${c.category}${c.subcategory ? `·${c.subcategory}` : ""}条文`,
    });
  }

  return Array.from(map.values()).sort((a, b) => b.confidence - a.confidence);
}

// ════════════════════════════════════════════════════════════
//  卦象一致性
// ════════════════════════════════════════════════════════════

function analyzeHexagramAgreement(tieban: TiebanResult, shaozi: ShaoziResult): JiazeHexagramAgreement {
  const shaoziXiantian = `${shaozi.xiantianMingGua.upper}下${shaozi.xiantianMingGua.lower}`;
  const tiebanXiantian = tieban.xiantianGua;
  const match = tiebanXiantian === shaozi.xiantianMingGua.upper || tiebanXiantian === shaoziXiantian;

  return {
    tiebanXiantian,
    tiebanHoutian: tieban.houtianGua,
    shaoziXiantian,
    match,
    summary: match
      ? `铁板先天卦「${tiebanXiantian}」与邵子先天卦「${shaoziXiantian}」一致，两系统卦象互证。`
      : `铁板先天卦「${tiebanXiantian}」与邵子先天卦「${shaoziXiantian}」不同，需结合后天卦「${tieban.houtianGua}」综合判断。`,
  };
}

// ════════════════════════════════════════════════════════════
//  领域汇总与置信度
// ════════════════════════════════════════════════════════════

function buildDomainSummary(combined: CombinedJiazeClause[]): Record<string, JiazeDomainStat> {
  const summary: Record<string, JiazeDomainStat> = {};
  for (const c of combined) {
    const stat = summary[c.domain] ?? { tiebanCount: 0, shaoziCount: 0, bothCount: 0, score: 0 };
    if (c.source === "tieban") stat.tiebanCount++;
    if (c.source === "shaozi") stat.shaoziCount++;
    if (c.source === "both") stat.bothCount++;
    summary[c.domain] = stat;
  }

  for (const domain of Object.keys(summary)) {
    const stat = summary[domain];
    const baseScore = Math.min(100, (stat.tiebanCount + stat.shaoziCount + stat.bothCount * 2) * 12);
    const crossBonus = stat.bothCount > 0 ? 10 : 0;
    stat.score = Math.min(100, baseScore + crossBonus);
  }

  return summary;
}

function calculateOverallConfidence(
  combined: CombinedJiazeClause[],
  hexagram: JiazeHexagramAgreement,
  tieban: TiebanResult,
  shaozi: ShaoziResult,
): number {
  let score = 0.5;

  // 条文数量
  score += Math.min(0.2, combined.length * 0.02);

  // 双系统交叉命中
  const bothCount = combined.filter(c => c.source === "both").length;
  score += Math.min(0.2, bothCount * 0.05);

  // 卦象一致性
  if (hexagram.match) score += 0.1;

  // 引擎自身分数
  score += (tieban.score / 100) * 0.1;
  score += (shaozi.score / 100) * 0.1;

  return Math.min(0.99, Math.max(0.2, Number(score.toFixed(2))));
}

function buildSummary(
  combined: CombinedJiazeClause[],
  hexagram: JiazeHexagramAgreement,
  confidence: number,
): string {
  const bothCount = combined.filter(c => c.source === "both").length;
  const topDomains = Object.entries(
    combined.reduce((acc, c) => {
      acc[c.domain] = (acc[c.domain] ?? 0) + 1;
      return acc;
    }, {} as Record<string, number>),
  )
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([d, n]) => `${d}${n}条`)
    .join("、");

  return [
    `铁板/邵子加则法整合完成：共命中 ${combined.length} 条（双系统交叉 ${bothCount} 条），综合置信度 ${(confidence * 100).toFixed(0)}%。`,
    hexagram.summary,
    topDomains ? `主要领域：${topDomains}。` : "",
  ]
    .filter(Boolean)
    .join(" ");
}

// ════════════════════════════════════════════════════════════
//  主入口
// ════════════════════════════════════════════════════════════

/**
 * 铁板/邵子加则法整合排算
 * @param input 出生四柱及辅助参数
 * @returns 联合分析结果
 */
export function calculateTiebanShaoziJiaze(input: TiebanShaoziJiazeInput): TiebanShaoziJiazeResult {
  // 若传入 BaziChart，优先从中提取四柱
  let mergedInput = input;
  if (input.baziChart) {
    mergedInput = inputFromBaziChart(input.baziChart, input);
  }

  const tiebanBirthData = buildTiebanBirthData(mergedInput);
  const shaoziBirthData = buildShaoziBirthData(mergedInput);

  const tieban = calculateTieban(tiebanBirthData);
  const shaozi = calculateShaozi(shaoziBirthData);

  const combinedClauses = mergeClauses(tieban, shaozi);
  const hexagramAgreement = analyzeHexagramAgreement(tieban, shaozi);
  const domainSummary = buildDomainSummary(combinedClauses);
  const confidence = calculateOverallConfidence(combinedClauses, hexagramAgreement, tieban, shaozi);
  const summary = buildSummary(combinedClauses, hexagramAgreement, confidence);

  return {
    tieban,
    shaozi,
    combinedClauses,
    hexagramAgreement,
    domainSummary,
    confidence,
    summary,
  };
}

/**
 * 从八字命盘直接进行铁板/邵子加则法整合
 * @param chart 八字命盘
 * @param options 可选附加参数
 */
export function calculateTiebanShaoziJiazeFromBazi(
  chart: BaziChart,
  options?: TiebanShaoziJiazeOptions,
): TiebanShaoziJiazeResult {
  const input: TiebanShaoziJiazeInput = {
    yearGan: chart.year.gan,
    yearZhi: chart.year.zhi,
    monthGan: chart.month.gan,
    monthZhi: chart.month.zhi,
    dayGan: chart.day.gan,
    dayZhi: chart.day.zhi,
    hourGan: chart.hour.gan,
    hourZhi: chart.hour.zhi,
    baziChart: chart,
    ...options,
  };
  return calculateTiebanShaoziJiaze(input);
}

export default calculateTiebanShaoziJiaze;
