/**
 * 条文驱动规则引擎 (Passage Rule Engine)
 *
 * 核心职责：
 * 1. 从古籍条文库中筛选含 rule 字段的条文
 * 2. 根据分析上下文判断条文规则是否触发
 * 3. 计算评分调整并生成证据链
 * 4. 安全约束：单条 ±10, 同维度累计 ±20, 总分 0-100
 *
 * 架构位置：src/engine/fengshui/passage_rule_engine.ts
 */

import type { FengshuiPassage, PassageRule, PassageCondition } from './passages/types';
// 阶段2 W4：经供给适配层取条文（支持 W5 鉴权下发/测试注入，默认同步全量）
import { getAllPassages } from './passages/passage_provider';
import { expandFeatureContext } from './feature_registry';

// ═══════════════════════════════════════
// 接口定义
// ═══════════════════════════════════════

/** 条文规则执行上下文 */
export interface PassageRuleContext {
  type: 'yin' | 'yang';
  // ── 阴宅上下文 ──
  scores?: { dragon: number; sand: number; water: number; xue: number; facing: number };
  terrainFeatures?: string[];      // 如 ['mountain', 'river_nearby', 'wind_exposed']
  sittingMountain?: string;        // 坐山（二十四山名）
  facingDirection?: string;        // 朝向（二十四山名）
  dragonScore?: number;            // 龙脉分数（快速访问）
  waterScore?: number;             // 水法分数
  /** 阶段五死规则接通：明堂区平均坡度（度），倾斜类 token 派生用；缺省不派生 */
  mingTangSlopeAvg?: number;
  // ── 阳宅上下文 ──
  sitting?: string;                // 坐山
  facing?: string;                 // 朝向
  businessType?: string;           // 商业类型
  schools?: string[];              // 参与分析的流派列表
  yangFeatures?: string[];         // 阳宅特征 ['door_facing_road', 'back_wall_solid' ...]
}

/** 条文规则触发产出的证据节点 */
export interface PassageEvidence {
  passageId: string;
  passageText: string;             // 条文原文（截断60字）
  source: string;                  // 古籍名
  chapter?: string;
  dimension: string;               // 影响的维度
  scoreDelta: number;              // 最终评分贡献（已乘置信度系数）
  rawScoreDelta: number;           // B1555：钳位前原始 effect.scoreDelta（cap 同分 tie-break 保序用，不参与评分）
  confidence: number;              // 最终置信度
  reasoning: string;               // 人类可读的推理说明
  sourceVerification: string;      // 来源验证等级
  /**
   * B4866 —— **本场景下这条 delta 是否真的计入评分**。
   *
   * 消费矩阵两侧互补：阴宅吃五维（dragon/sand/water/xue/facing），阳宅只吃 overall。
   * 面板（B4864/B4865）已按此显示"分数/引据"，但**导出侧（PDF/报告）不 import 引擎**，
   * 只能读字段 ⇒ 引擎在这里算好、三面共用（B4521 三面齐 + b3006 导出零引擎 import）。
   */
  scored: boolean;
}

// ═══════════════════════════════════════
// 常量
// ═══════════════════════════════════════

/** 来源验证等级 → 置信度乘数 */
const VERIFICATION_MULTIPLIER: Record<string, number> = {
  verified_original: 1.0,
  paraphrased: 0.8,
  inferred: 0.6,
  modern_composition: 0.4,
};

/** 单条规则评分上限 */
const MAX_SINGLE_DELTA = 10;

/** 同维度累计评分上限 */
const MAX_DIMENSION_DELTA = 20;

// ═══════════════════════════════════════
// 核心执行逻辑
// ═══════════════════════════════════════

/**
 * 执行所有条文规则，返回触发的证据链
 */
export function executePassageRules(ctx: PassageRuleContext): PassageEvidence[] {
  const evidences: PassageEvidence[] = [];

  // 0. 特征扩展：派生缺失 token + 中文关键词桥（接通 feature_match/keyword_present）
  ctx = expandFeatureContext(ctx);

  // 1. 筛选含规则且适用当前场景的条文（经适配层，注入源优先）
  const applicablePassages = getAllPassages().filter(
    p => p.rule && p.rule.applicableTo.includes(ctx.type)
  );

  // 2. 逐条评估
  for (const passage of applicablePassages) {
    const rule = passage.rule!;
    const matched = evaluateCondition(rule.condition, ctx);

    if (matched) {
      const evidence = buildEvidence(passage, rule, ctx);
      if (evidence) {
        evidences.push(evidence);
      }
    }
  }

  // 3. 按维度聚合并应用累计上限
  return applyDimensionCap(evidences);
}

/**
 * 将证据链中的评分调整应用到五维分数上
 * 返回调整后的分数对象和净调整量
 */
export function applyPassageEvidenceToScores(
  scores: { dragon: number; sand: number; water: number; xue: number; facing: number },
  evidences: PassageEvidence[],
): { adjustedScores: typeof scores; netAdjustment: number } {
  const adjustedScores = { ...scores };
  let netAdjustment = 0;

  for (const ev of evidences) {
    const dim = ev.dimension as keyof typeof adjustedScores;
    if (dim in adjustedScores) {
      adjustedScores[dim] = Math.max(0, Math.min(100, adjustedScores[dim] + ev.scoreDelta));
      netAdjustment += ev.scoreDelta;
    }
  }

  return { adjustedScores, netAdjustment };
}

/**
 * B4865 —— **"某维度在某场景是否真的计分"的唯一真源**。
 *
 * 完整消费矩阵（两侧互补，**每条 dimension 只在一半场景生效**）：
 * | dimension | 阴宅 | 阳宅 |
 * |---|---|---|
 * | dragon / sand / water / xue / facing | ✅ 逐维（`applyPassageEvidenceToScores`） | ❌ |
 * | overall | ❌（不在五维里，被 `in` 判断跳过） | ✅（`calculateYangAdjustment` 只累加它） |
 *
 * 面板据此决定"显示分数"还是"显示引据"——**不要在 JSX 里各写一份判断**
 * （B3870/R：同一不变量只许一份数字；B4864 先在阳宅面板硬编码过一次，本批收敛到这里）。
 */
export const CONSUMED_YIN_DIMENSIONS = ['dragon', 'sand', 'water', 'xue', 'facing'] as const;
export const CONSUMED_YANG_DIMENSIONS = ['overall'] as const;

export function isDimensionScored(dimension: string, scene: 'yin' | 'yang'): boolean {
  return scene === 'yin'
    ? (CONSUMED_YIN_DIMENSIONS as readonly string[]).includes(dimension)
    : (CONSUMED_YANG_DIMENSIONS as readonly string[]).includes(dimension);
}

/**
 * 计算阳宅场景下条文对总分的净调整
 */
export function calculateYangAdjustment(evidences: PassageEvidence[]): number {
  let adjustment = 0;
  for (const ev of evidences) {
    if (ev.dimension === 'overall') {
      adjustment += ev.scoreDelta;
    }
  }
  return Math.max(-MAX_DIMENSION_DELTA, Math.min(MAX_DIMENSION_DELTA, adjustment));
}

// ═══════════════════════════════════════
// 条件评估器
// ═══════════════════════════════════════

/**
 * 评估条文规则条件是否在当前上下文中成立
 *（R5 数据管理面板"实时预演"复用，故导出；引擎内部行为不变）
 */
export function evaluateCondition(condition: PassageCondition, ctx: PassageRuleContext): boolean {
  switch (condition.type) {
    case 'always':
      return true;

    case 'keyword_present':
      return evaluateKeywordPresent(condition.keywords, ctx);

    case 'score_range':
      return evaluateScoreRange(condition.dimension, condition.min, condition.max, ctx);

    case 'feature_match':
      return evaluateFeatureMatch(condition.features, ctx);

    case 'direction_match':
      return evaluateDirectionMatch(condition.directions, ctx);

    case 'negation':
      return !evaluateCondition(condition.condition, ctx);

    default:
      return false;
  }
}

/** keyword_present: 分析上下文的特征列表中含有指定关键词 */
function evaluateKeywordPresent(keywords: string[], ctx: PassageRuleContext): boolean {
  const allFeatures = [
    ...(ctx.terrainFeatures || []),
    ...(ctx.yangFeatures || []),
    ...(ctx.schools || []),
  ];
  // 任一关键词出现在特征中即匹配
  return keywords.some(kw =>
    allFeatures.some(f => f.includes(kw) || kw.includes(f))
  );
}

/** score_range: 指定维度的分数在给定范围内 */
function evaluateScoreRange(
  dimension: string,
  min: number | undefined,
  max: number | undefined,
  ctx: PassageRuleContext,
): boolean {
  if (!ctx.scores) return false;
  const score = ctx.scores[dimension as keyof typeof ctx.scores];
  if (score === undefined) return false;
  if (min !== undefined && score < min) return false;
  if (max !== undefined && score > max) return false;
  return true;
}

/** feature_match: 地形/环境特征列表中包含所有指定特征 */
function evaluateFeatureMatch(features: string[], ctx: PassageRuleContext): boolean {
  const allFeatures = [
    ...(ctx.terrainFeatures || []),
    ...(ctx.yangFeatures || []),
  ];
  // 所有指定特征都必须匹配
  return features.every(f =>
    allFeatures.some(af => af === f || af.includes(f))
  );
}

/** direction_match: 朝向/坐山匹配 */
function evaluateDirectionMatch(directions: string[], ctx: PassageRuleContext): boolean {
  const currentDirections = [
    ctx.sittingMountain,
    ctx.facingDirection,
    ctx.sitting,
    ctx.facing,
  ].filter(Boolean) as string[];

  return directions.some(d => currentDirections.includes(d));
}

// ═══════════════════════════════════════
// 证据构建
// ═══════════════════════════════════════

/**
 * 构建单条证据记录
 */
function buildEvidence(
  passage: FengshuiPassage,
  rule: PassageRule,
  ctx: PassageRuleContext,
): PassageEvidence | null {
  // 置信度 = 规则基础置信度 × 来源验证乘数
  const verificationMult = VERIFICATION_MULTIPLIER[passage.sourceVerification] ?? 0.5;
  const confidence = Math.min(1, rule.effect.confidence * verificationMult);

  // 评分 = 基础 scoreDelta × 置信度（保留方向性）
  let scoreDelta = rule.effect.scoreDelta * confidence;

  // 应用单条上限
  scoreDelta = Math.max(-MAX_SINGLE_DELTA, Math.min(MAX_SINGLE_DELTA, scoreDelta));

  // 四舍五入到一位小数
  scoreDelta = Math.round(scoreDelta * 10) / 10;

  // 零分规则：若附带建议文案则产出纯推荐型证据（不影响分数但在UI展示），否则丢弃
  if (scoreDelta === 0 && !rule.effect.recommendation) return null;

  // 截断原文
  const passageText = passage.text.length > 60
    ? passage.text.substring(0, 57) + '...'
    : passage.text;

  // 生成推理说明
  const reasoning = buildReasoning(passage, rule, ctx, scoreDelta);

  return {
    passageId: passage.id,
    passageText,
    source: passage.source,
    chapter: passage.chapter,
    dimension: rule.dimension,
    scoreDelta,
    rawScoreDelta: rule.effect.scoreDelta,
    confidence,
    reasoning,
    sourceVerification: passage.sourceVerification,
    scored: isDimensionScored(rule.dimension, ctx.type),
  };
}

/**
 * 生成人类可读的推理链文字
 */
function buildReasoning(
  passage: FengshuiPassage,
  rule: PassageRule,
  _ctx: PassageRuleContext,
  scoreDelta: number,
): string {
  const bookRef = passage.chapter
    ? `《${passage.source}·${passage.chapter}》`
    : `《${passage.source}》`;

  // 零分规则：纯建议型证据，不计分
  if (scoreDelta === 0) {
    const advice = rule.effect.recommendation || rule.effect.aspect;
    return `依据${bookRef}“${passage.text.substring(0, 20)}…”，${advice}（建议型，不计分）`;
  }

  const direction = scoreDelta > 0 ? '加' : '扣';
  const absScore = Math.abs(scoreDelta);
  const dimLabel = DIMENSION_LABELS[rule.dimension] || rule.dimension;

  return `依据${bookRef}"${passage.text.substring(0, 20)}…"，${rule.effect.aspect}，${direction}${dimLabel}${absScore}分`;
}

const DIMENSION_LABELS: Record<string, string> = {
  dragon: '龙脉',
  sand: '砂手',
  water: '水法',
  xue: '穴场',
  facing: '朝向',
  overall: '综合',
};

// ═══════════════════════════════════════
// 安全约束：同维度累计上限
// ═══════════════════════════════════════

/**
 * 对同维度的证据按累计上限裁剪
 */
function applyDimensionCap(evidences: PassageEvidence[]): PassageEvidence[] {
  const byDimension = new Map<string, PassageEvidence[]>();

  for (const ev of evidences) {
    const list = byDimension.get(ev.dimension) || [];
    list.push(ev);
    byDimension.set(ev.dimension, list);
  }

  const result: PassageEvidence[] = [];

  for (const [_dim, dimEvidences] of byDimension) {
    // B445：0-delta 建议型证据（recommendation-only）不占评分累计额度，
    // 豁免上限裁剪——修复富地形场景下评分条文填满 ±20 上限后 break
    // 把排在尾部的建议证据整体饿死的问题；评分行为零变化。
    const adviceEvidences = dimEvidences.filter(ev => ev.scoreDelta === 0);
    const scoringEvidences = dimEvidences.filter(ev => ev.scoreDelta !== 0);

    // 按绝对分数降序排列（保留影响最大的）；B1555：同分时按原始 |rawScoreDelta| 降序 tie-break——
    // 钳位后大量条文同为 ±3 分，若纯按库序先到先得会导致后位条文族（如 YANGHOUSEA）整体饿死；
    // tie-break 恢复钳位前的相对优先级，保证「钳位只改幅度不改触发集合」。
    scoringEvidences.sort((a, b) =>
      (Math.abs(b.scoreDelta) - Math.abs(a.scoreDelta)) ||
      (Math.abs((b.rawScoreDelta ?? 0)) - Math.abs((a.rawScoreDelta ?? 0)))
    );

    let cumulative = 0;
    for (const ev of scoringEvidences) {
      const newCum = cumulative + ev.scoreDelta;
      if (Math.abs(newCum) > MAX_DIMENSION_DELTA) {
        // 裁剪：只取到上限
        const remaining = (ev.scoreDelta > 0 ? 1 : -1) *
          Math.max(0, MAX_DIMENSION_DELTA - Math.abs(cumulative));
        if (remaining !== 0) {
          result.push({ ...ev, scoreDelta: remaining });
        }
        break;
      }
      cumulative = newCum;
      result.push(ev);
    }

    // 建议型证据始终保留（不影响分数，仅 UI 展示）
    for (const ev of adviceEvidences) result.push(ev);
  }

  return result;
}
