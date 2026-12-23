/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 系统适配器：将铁板/邵子结果转换为统一验证接口
 *
 * 负责从铁板神数和邵子神数的原始结果中提取关键信息，
 * 生成符合 VerificationResult 接口的标准化验证结果。
 */

import type { TiebanResult, TiebanClauseMatch, TaixuanConsistencyCheck } from "../tieban/tieban_engine.ts";
import type { ShaoziResult, ShaoziClauseMatch } from "../shaozi/shaozi_engine.ts";

// ============================================================
// 类型声明
// ============================================================

/** 条文摘要 */
export interface ClauseSummary {
  id: number;              // 条文 ID
  text: string;            // 条文内容
  confidence: number;      // 置信度 (0-1)
  domain: string;          // 所属领域
}

/** 验证输入标准化接口 */
export interface VerificationInput {
  birthData: {               // 出生信息
    year: number;
    month: number;
    day: number;
    hour: number;
    gender: "male" | "female";
  };
  baziChart?: any;           // 八字命盘
  options?: VerificationOptions;  // 验证选项
}

/** 验证选项 */
export interface VerificationOptions {
  focusDomain?: string;      // 重点关注的领域
  minConfidence?: number;    // 最低置信度阈值
}

/** 验证输出标准化接口 */
export interface VerificationResult {
  engineId: string;          // 引擎标识
  engineVersion: string;     // 引擎版本
  domain: string;            // 领域
  score: number;             // 评分 0-100
  verdict: string;           // 结论文本
  confidence: number;        // 置信度 0-1
  evidence: EvidenceItem[];  // 证据列表
  metadata: Record<string, any>;  // 附加元数据
}

/** 证据项 */
export interface EvidenceItem {
  type: string;              // 证据类型（如 "clause", "pattern", "star_position"）
  description: string;       // 证据描述
  weight: number;            // 证据权重
}

// ============================================================
// 铁板适配器
// ============================================================

/**
 * 从铁板结果中提取评分和结论
 */
export function extractTiebanScoreAndVerdict(
  tiebanResult: TiebanResult | undefined,
  domain: string,
): { score: number; verdict: string } {
  if (!tiebanResult || !tiebanResult.clauses || tiebanResult.clauses.length === 0) {
    return { score: 0, verdict: "铁板数据缺失" };
  }

  // 过滤该领域的条文（双语映射：中文domain + 铁板引擎英文domain）
  const KINSHIP_DOMAINS = ['六亲', '父母', '夫妻', '子女', '兄弟', 'father', 'mother', 'spouse', 'children', 'sibling'];
  const relevantClauses = tiebanResult.clauses.filter(
    c => c.domain === domain || (domain === "六亲" && KINSHIP_DOMAINS.some(k => c.domain?.includes(k)))
  );

  if (relevantClauses.length === 0) {
    // 退而求其次：使用所有条文计算平均分
    const avgConf = tiebanResult.clauses.reduce((sum, c) => sum + (c.confidence || 0), 0) / tiebanResult.clauses.length;
    const score = Math.round(avgConf * 100);
    const topClause = tiebanResult.clauses[0]?.clause || "无明显特征";
    return {
      score,
      verdict: `铁板神数：${topClause.slice(0, 30)}…（综合置信度${(avgConf * 100).toFixed(0)}%）`,
    };
  }

  // 计算该领域平均置信度
  const avgConf = relevantClauses.reduce((sum, c) => sum + (c.confidence || 0), 0) / relevantClauses.length;
  const score = Math.round(avgConf * 100);

  // 取最高置信度的条文作为结论
  const topClause = relevantClauses.sort((a, b) => (b.confidence || 0) - (a.confidence || 0))[0];
  const verdict = `铁板神数：${topClause.clause.slice(0, 50)}…（${topClause.domain}，置信度${(avgConf * 100).toFixed(0)}%）`;

  return { score, verdict };
}

/**
 * 提取加则法条文摘要
 */
export function extractJiazeClauses(tiebanResult: TiebanResult | undefined): ClauseSummary[] {
  if (!tiebanResult || !tiebanResult.clauses || tiebanResult.clauses.length === 0) return [];

  // 铁板加则法条文取自 clauses（已包含加则法命中）
  return tiebanResult.clauses.map((c, idx) => ({
    id: c.id || idx + 1,
    text: c.clause || "",
    confidence: c.confidence || 0,
    domain: c.domain || "未知",
  }));
}

/**
 * 计算六亲置信度
 */
export function extractKinshipConfidence(tiebanResult: TiebanResult | undefined): number {
  if (!tiebanResult || !tiebanResult.clauses) return 0;

  // 双语映射：中文domain + 铁板引擎英文domain
  const KINSHIP_DOMAINS = ['六亲', '父母', '夫妻', '子女', '兄弟', 'father', 'mother', 'spouse', 'children', 'sibling'];
  const kinshipClauses = tiebanResult.clauses.filter(
    c => KINSHIP_DOMAINS.some(k => c.domain?.includes(k))
  );

  if (kinshipClauses.length === 0) return 0;

  return kinshipClauses.reduce((sum, c) => sum + (c.confidence || 0), 0) / kinshipClauses.length;
}

/**
 * 将铁板结果适配为统一验证接口
 */
export function adaptTiebanToVerification(
  tiebanResult: TiebanResult | undefined,
  domain: string,
  input: VerificationInput,
  taixuanCheck?: TaixuanConsistencyCheck,
): VerificationResult {
  const { score, verdict } = extractTiebanScoreAndVerdict(tiebanResult, domain);
  const jiazeClauses = extractJiazeClauses(tiebanResult);
  const kinshipConfidence = extractKinshipConfidence(tiebanResult);

  // 构建证据列表
  const evidence: EvidenceItem[] = [];
  
  // 添加条文证据
  for (const clause of jiazeClauses.slice(0, 5)) {  // 只取前5条
    evidence.push({
      type: "clause",
      description: clause.text,
      weight: clause.confidence,
    });
  }

  // 添加先天卦象证据
  const xiantianGua = tiebanResult?.xiantianGua || "";
  if (xiantianGua) {
    evidence.push({
      type: "gua",
      description: `先天卦象：${xiantianGua}`,
      weight: 0.6,
    });
  }

  // 添加太玄数一致性证据（如有）
  if (taixuanCheck) {
    evidence.push({
      type: "taixuan_consistency",
      description: taixuanCheck.note,
      weight: taixuanCheck.consistent ? 0.8 : 0.2,
    });
  }

  return {
    engineId: "tieban",
    engineVersion: "2.0.0",
    domain,
    score,
    verdict,
    confidence: Math.min(1, score / 100),
    evidence,
    metadata: {
      jiazeClauseCount: jiazeClauses.length,
      kinshipConfidence,
      xiantianGua,
      totalClauses: tiebanResult?.clauses?.length || 0,
      taixuanConsistency: taixuanCheck ?? null,
    },
  };
}

// ============================================================
// 邵子适配器
// ============================================================

/**
 * 从邵子结果中提取评分和结论
 */
export function extractShaoziScoreAndVerdict(
  shaoziResult: ShaoziResult | undefined,
  domain: string,
): { score: number; verdict: string } {
  if (!shaoziResult || !shaoziResult.clauses || shaoziResult.clauses.length === 0) {
    return { score: 0, verdict: "邵子数据缺失" };
  }

  // 过滤该领域的条文
  const domainKeywords: Record<string, string[]> = {
    "财运": ["财", "富", "禄"],
    "婚姻": ["婚", "妻", "夫", "缘"],
    "事业": ["官", "职", "业"],
    "健康": ["疾", "病", "寿"],
    "六亲": ["父", "母", "子", "兄", "弟"],
  };

  const keywords = domainKeywords[domain] || [];
  const relevantClauses = shaoziResult.clauses.filter(
    c => keywords.some(kw => c.clause.includes(kw))
  );

  if (relevantClauses.length === 0) {
    // 退而求其次：使用 factSum 和 score 作为估分依据
    const baseScore = shaoziResult.score || 50;
    const topClause = shaoziResult.clauses[0]?.clause || "无明显特征";
    return {
      score: baseScore,
      verdict: `邵子神数：${topClause.slice(0, 30)}…（基础评分${baseScore}）`,
    };
  }

  // 计算命中条文数量（邵子无 confidence 字段，用命中数估算）
  const hitCount = relevantClauses.length;
  // 邵子没有 confidence，用命中率和 factSum 推算
  const hitRate = hitCount / shaoziResult.clauses.length;
  const score = Math.min(100, Math.round(hitRate * 70 + shaoziResult.score * 0.3));

  // 取命中条文作为结论
  const topClause = relevantClauses[0];
  const verdict = `邵子神数：${topClause.clause.slice(0, 50)}…（命中${hitCount}条）`;

  return { score, verdict };
}

/**
 * 提取三命条文摘要
 */
export function extractSanMingClauses(shaoziResult: ShaoziResult | undefined): ClauseSummary[] {
  if (!shaoziResult || !shaoziResult.clauses) return [];

  return shaoziResult.clauses.slice(0, 10).map((c, idx) => ({
    id: c.id || idx + 1,
    text: c.clause || "",
    confidence: 0.5,  // 邵子条文无 confidence 字段，给默认值
    domain: c.category + (c.subcategory ? `·${c.subcategory}` : ""),
  }));
}

/**
 * 提取元会运世数据
 */
export function extractYuanHuiYunShi(shaoziResult: ShaoziResult | undefined): { yuan: number; hui: number } {
  if (!shaoziResult?.yuanHuiYunShi) return { yuan: 0, hui: 0 };

  return {
    yuan: shaoziResult.yuanHuiYunShi.yuan || 0,
    hui: shaoziResult.yuanHuiYunShi.hui || 0,
  };
}

/**
 * 提取先天卦
 */
export function extractXiantianMingGua(shaoziResult: ShaoziResult | undefined): { upper: string; lower: string } {
  if (!shaoziResult?.xiantianMingGua) return { upper: "未知", lower: "未知" };

  return {
    upper: shaoziResult.xiantianMingGua.upper || "未知",
    lower: shaoziResult.xiantianMingGua.lower || "未知",
  };
}

/**
 * 将邵子结果适配为统一验证接口
 */
export function adaptShaoziToVerification(
  shaoziResult: ShaoziResult | undefined,
  domain: string,
  input: VerificationInput,
): VerificationResult {
  const { score, verdict } = extractShaoziScoreAndVerdict(shaoziResult, domain);
  const sanMingClauses = extractSanMingClauses(shaoziResult);
  const yuanHuiYunShi = extractYuanHuiYunShi(shaoziResult);
  const xiantianMingGua = extractXiantianMingGua(shaoziResult);

  // 构建证据列表
  const evidence: EvidenceItem[] = [];

  // 添加条文证据
  for (const clause of sanMingClauses.slice(0, 5)) {
    evidence.push({
      type: "clause",
      description: clause.text,
      weight: clause.confidence,
    });
  }

  // 添加先天卦证据
  if (xiantianMingGua.upper !== "未知" || xiantianMingGua.lower !== "未知") {
    evidence.push({
      type: "gua",
      description: `先天卦：上${xiantianMingGua.upper}下${xiantianMingGua.lower}`,
      weight: 0.5,
    });
  }

  // 添加元会运世证据
  if (yuanHuiYunShi.yuan > 0 || yuanHuiYunShi.hui > 0) {
    evidence.push({
      type: "yuanhuiyunshi",
      description: `元会运世：元${yuanHuiYunShi.yuan}，会${yuanHuiYunShi.hui}`,
      weight: 0.4,
    });
  }

  return {
    engineId: "shaozi",
    engineVersion: "2.0.0",
    domain,
    score,
    verdict,
    confidence: Math.min(1, score / 100),
    evidence,
    metadata: {
      sanMingClauseCount: sanMingClauses.length,
      yuanHuiYunShi,
      xiantianMingGua,
      totalClauses: shaoziResult?.clauses?.length || 0,
    },
  };
}
