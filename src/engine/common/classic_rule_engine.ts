/**
 * 通用古籍条文规则引擎（W5.2）
 *
 * 为 classics 八系统（紫微/奇门/六爻/择日/果老/合婚/姓名/皇极）提供统一的
 * 条文触发评估：分析引擎产出特征标签 → 匹配条文 triggers/keywords →
 * 生成"古籍依据"证据链（含限幅评分贡献）。
 *
 * 安全约束与风水 passage_rule_engine 一致：
 * - 单条评分贡献 ±10 上限
 * - 同维度累计 ±20 上限
 * - 来源验证等级 → 置信度乘数（verified 1.0 / paraphrased 0.8 / inferred 0.6 / modern 0.4）
 */

import type { ClassicPassage, SourceVerification } from './classic_passage';

/** 触发后的证据节点（供面板"古籍依据"折叠区展示） */
export interface ClassicEvidence {
  passageId: string;
  passageText: string;      // 条文原文（截断80字）
  source: string;           // 古籍名
  chapter?: string;
  dimension: string;        // 影响维度
  scoreDelta: number;       // 最终评分贡献（已乘置信度，0 表示纯引文不计分）
  confidence: number;       // 最终置信度
  reasoning: string;        // 触发原因（人读）
  sourceVerification: SourceVerification;
}

const VERIFICATION_MULTIPLIER: Record<SourceVerification, number> = {
  verified_original: 1.0,
  paraphrased: 0.8,
  inferred: 0.6,
  modern_composition: 0.4,
  ocr_imported: 0.5, // OCR 批量导入待人工校勘：低置信，且录入时不得携带内联 rule（不参与评分）
};

const MAX_SINGLE_DELTA = 10;
const MAX_DIMENSION_DELTA = 20;

/**
 * 用特征标签集评估条文库，返回触发的证据链。
 *
 * @param passages 条文库（含 rule 者参与评分；无 rule 者按 keywords 命中作纯引文，scoreDelta=0）
 * @param features 分析引擎产出的特征标签（如 ['禄存', '天马', '命宫强']）
 * @param opts.maxCitations 纯引文条数上限（默认 6）
 */
export function evaluateClassicRules(
  passages: ClassicPassage[],
  features: string[],
  opts: { maxCitations?: number } = {},
): ClassicEvidence[] {
  const maxCitations = opts.maxCitations ?? 6;
  const scored: ClassicEvidence[] = [];
  // B1380：纯引文改两遍法——先全量收集候选（含命中关键词列表），
  // 循环后按命中关键词数降序取 top maxCitations（稳定排序，同分保原序）。
  // 旧 FIFO 在大特征池（如紫微赋文关键词以星曜名为主）下会被前段
  // 高频星条文占满，长尾赋文永不召回（六命例扫描 317 条仅并集 9 条）。
  const citationCandidates: { p: ClassicPassage; hits: string[]; mult: number }[] = [];

  for (const p of passages) {
    if (p.rule) {
      // 规则条文：triggers 任一命中特征即触发；exact 为 true 时仅接受完全相等（B447）
      const hit = p.rule.exact
        ? p.rule.triggers.find(t => features.some(f => f === t))
        : p.rule.triggers.find(t => features.some(f => f === t || f.includes(t) || t.includes(f)));
      if (!hit) continue;
      const mult = VERIFICATION_MULTIPLIER[p.sourceVerification] ?? 0.5;
      const confidence = Math.min(1, p.rule.confidence * mult);
      let delta = p.rule.scoreDelta * confidence;
      delta = Math.max(-MAX_SINGLE_DELTA, Math.min(MAX_SINGLE_DELTA, delta));
      delta = Math.round(delta * 10) / 10;
      scored.push(buildEvidence(p, p.rule.dimension, delta, confidence, `命中特征「${hit}」，${p.rule.aspect}`));
    } else {
      // 纯引文条文：keywords 任一命中即候选（不计分）
      const hits = (p.keywords ?? []).filter(k => features.some(f => f === k || f.includes(k) || k.includes(f)));
      if (!hits.length) continue;
      const mult = VERIFICATION_MULTIPLIER[p.sourceVerification] ?? 0.5;
      citationCandidates.push({ p, hits, mult });
    }
  }
  citationCandidates.sort((a, b) => b.hits.length - a.hits.length);
  const citations: ClassicEvidence[] = [];
  for (const c of citationCandidates.slice(0, maxCitations)) {
    citations.push(buildEvidence(c.p, 'citation', 0, c.mult, `命中关键词「${c.hits[0]}」，条文义理相关`));
  }

  return [...applyDimensionCap(scored), ...citations];
}

/** 证据链净评分调整（已限幅后逐维求和，供引擎接入总分） */
export function sumClassicAdjustment(evidences: ClassicEvidence[]): number {
  return Math.round(evidences.reduce((s, ev) => s + ev.scoreDelta, 0) * 10) / 10;
}

function buildEvidence(
  p: ClassicPassage,
  dimension: string,
  scoreDelta: number,
  confidence: number,
  why: string,
): ClassicEvidence {
  const text = p.text.length > 80 ? p.text.substring(0, 77) + '...' : p.text;
  const bookRef = p.chapter ? `《${p.source}·${p.chapter}》` : `《${p.source}》`;
  const scorePart = scoreDelta !== 0
    ? `，${scoreDelta > 0 ? '加' : '扣'}${Math.abs(scoreDelta)}分`
    : '';
  return {
    passageId: p.id,
    passageText: text,
    source: p.source,
    chapter: p.chapter,
    dimension,
    scoreDelta,
    confidence,
    reasoning: `依据${bookRef}：${why}${scorePart}`,
    sourceVerification: p.sourceVerification,
  };
}

/** 同维度累计 ±20 限幅（保留影响最大者优先） */
function applyDimensionCap(evidences: ClassicEvidence[]): ClassicEvidence[] {
  const byDim = new Map<string, ClassicEvidence[]>();
  for (const ev of evidences) {
    const list = byDim.get(ev.dimension) ?? [];
    list.push(ev);
    byDim.set(ev.dimension, list);
  }
  const result: ClassicEvidence[] = [];
  for (const [, list] of byDim) {
    list.sort((a, b) => Math.abs(b.scoreDelta) - Math.abs(a.scoreDelta));
    let cum = 0;
    for (const ev of list) {
      const next = cum + ev.scoreDelta;
      if (Math.abs(next) > MAX_DIMENSION_DELTA) {
        const remaining = (ev.scoreDelta > 0 ? 1 : -1) * Math.max(0, MAX_DIMENSION_DELTA - Math.abs(cum));
        if (remaining !== 0) result.push({ ...ev, scoreDelta: remaining });
        break;
      }
      cum = next;
      result.push(ev);
    }
  }
  return result;
}
