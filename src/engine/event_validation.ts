/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * B5679（复审 §04 / §10 校验模板）—— **事件字段的可核对回测指标**（纯函数，无 IO）。
 *
 * 背景：仓库里 `overallAccuracy/explanationScore` 是"规则解释度"，不是预测准确率；
 * 复审要求"TP/FP/FN、精确率/召回、Brier、基线比较"必须有独立留验样本才能报。
 * 本模块不产生预测、不展示"命中率"，只把**已采集的标签 + 已冻结的预测**算成指标；
 * 没有概率/没有样本时返回 null 并写明原因，禁止用解释分冒充。
 */

export interface ValidationLabel {
  personId: string;
  /** 事件年份（窗口的锚点） */
  year: number;
  /** 事件窗口 [起,止]（含端点；缺省 = [year, year]） */
  window?: [number, number];
  /** 领域（marriage/child/health/career/wealth/...，与预测侧同名字符串） */
  category: string;
  /** 该事件是否**实际发生**（否定事件 = false；未知/计划不参与） */
  occurred: boolean;
  /**
   * 采集状态：occurred（默认）/ planned（计划中）/ negated（明确未发生）/
   * unknown（无法确认，不参与分母）。
   */
  status?: 'occurred' | 'planned' | 'negated' | 'unknown';
}

export interface ValidationPrediction {
  personId: string;
  /** 预测年份（窗口锚点） */
  year: number;
  /** 预测窗口 [起,止]（缺省 = [year, year]） */
  window?: [number, number];
  category: string;
  /** 概率 0..1（只有模型**先输出概率**时才可给；否则 Brier/可靠性为 null） */
  probability?: number;
}

export interface EventValidationMetrics {
  labels: number;
  evaluable: number;
  excluded: { planned: number; negatedAsNegative: number; unknown: number };
  tp: number;
  fp: number;
  fn: number;
  tn: number;
  precision: number | null;
  recall: number | null;
  /** 无概率的标签数（Brier/可靠性分母只算有概率的） */
  probabilityKnown: number;
  brier: number | null;
  reliability: Array<{ bin: string; n: number; meanPredicted: number; observedRate: number }>;
  unscoredPredictions: number;
  notes: string[];
}

const winOf = (x: { year: number; window?: [number, number] }): [number, number] => {
  const w = x.window;
  if (Array.isArray(w) && Number.isFinite(w[0]) && Number.isFinite(w[1]) && w[1] >= w[0]) return [w[0], w[1]];
  return [x.year, x.year];
};

const overlaps = (a: [number, number], b: [number, number]): boolean => a[0] <= b[1] && b[0] <= a[1];

/**
 * 计算指标。口径：
 * - `status='planned'|'unknown'` 不进分母；`negated` 视为**未发生的负样本**（occurred 应为 false，
 *   若调用方给 occurred=true 则按状态纠正为 false，并写 note）；
 * - 预测与标签按 `personId + category + 窗口相交` 匹配；**一条标签最多匹配一条预测**（按年份最近）；
 * - 与任何标签窗口都不相交的预测记 `unscoredPredictions`（没有可判定的标签，不算 FP）；
 * - `precision/recall` 仅在分母>0 时给出；Brier/可靠性只对有概率的样本计算。
 */
export function validateEvents(
  labels: ValidationLabel[],
  predictions: ValidationPrediction[],
): EventValidationMetrics {
  const notes: string[] = [];
  const excluded = { planned: 0, negatedAsNegative: 0, unknown: 0 };
  const usable: Array<{ l: ValidationLabel; w: [number, number]; occurred: boolean; negated: boolean }> = [];
  for (const l of labels) {
    const st = l.status ?? 'occurred';
    if (st === 'planned') { excluded.planned += 1; continue; }
    if (st === 'unknown') { excluded.unknown += 1; continue; }
    let occurred = l.occurred === true;
    if (st === 'negated') {
      excluded.negatedAsNegative += 1;
      if (occurred) { occurred = false; notes.push(`否定事件 ${l.personId}/${l.year}/${l.category} 的 occurred=true 已按 negated 纠正`); }
    }
    usable.push({ l, w: winOf(l), occurred, negated: st === 'negated' });
  }

  const preds = predictions
    .map((p) => ({ p, w: winOf(p) }))
    .filter(({ p }) => !!p.personId && !!p.category && Number.isFinite(p.year));
  const usedPred = new Set<number>();
  let tp = 0, fp = 0, fn = 0, tn = 0, probabilityKnown = 0;
  const brierPairs: Array<{ prob: number; occurred: boolean }> = [];

  for (const u of usable) {
    let match = -1;
    let bestDist = Infinity;
    for (let i = 0; i < preds.length; i += 1) {
      if (usedPred.has(i)) continue;
      const c = preds[i];
      if (c.p.personId !== u.l.personId || c.p.category !== u.l.category) continue;
      if (!overlaps(c.w, u.w)) continue;
      const d = Math.abs(c.p.year - u.l.year);
      if (d < bestDist) { bestDist = d; match = i; }
    }
    if (match >= 0) usedPred.add(match);
    if (u.occurred && match >= 0) tp += 1;
    else if (u.occurred && match < 0) fn += 1;
    else if (!u.occurred && match >= 0) fp += 1;
    else tn += 1;
    const prob = match >= 0 ? preds[match].p.probability : undefined;
    if (typeof prob === 'number' && Number.isFinite(prob) && prob >= 0 && prob <= 1) {
      probabilityKnown += 1;
      brierPairs.push({ prob, occurred: u.occurred });
    }
  }
  const unscoredPredictions = preds.filter((_, i) => !usedPred.has(i)).length;

  const precision = tp + fp > 0 ? Number((tp / (tp + fp)).toFixed(4)) : null;
  const recall = tp + fn > 0 ? Number((tp / (tp + fn)).toFixed(4)) : null;

  let brier: number | null = null;
  let reliability: EventValidationMetrics['reliability'] = [];
  if (brierPairs.length > 0) {
    brier = Number((brierPairs.reduce((s, x) => s + (x.prob - (x.occurred ? 1 : 0)) ** 2, 0) / brierPairs.length).toFixed(4));
    const binned = new Map<number, { n: number; sum: number; obs: number }>();
    for (const x of brierPairs) {
      const b = Math.min(9, Math.floor(x.prob * 10));
      const cur = binned.get(b) ?? { n: 0, sum: 0, obs: 0 };
      cur.n += 1; cur.sum += x.prob; cur.obs += x.occurred ? 1 : 0;
      binned.set(b, cur);
    }
    reliability = [...binned.entries()].sort((a, b) => a[0] - b[0]).map(([b, v]) => ({
      bin: `${(b / 10).toFixed(1)}–${((b + 1) / 10).toFixed(1)}`,
      n: v.n,
      meanPredicted: Number((v.sum / v.n).toFixed(3)),
      observedRate: Number((v.obs / v.n).toFixed(3)),
    }));
  } else {
    notes.push('没有任何预测带 probability ⇒ Brier/可靠性为 null（不得用解释分代替）');
  }
  if (usable.length === 0) notes.push('没有可评估标签（planned/unknown 已排除）⇒ 不报指标');
  if (unscoredPredictions > 0) notes.push(`${unscoredPredictions} 条预测没有可判定标签窗口（不计入 FP）`);

  return {
    labels: labels.length,
    evaluable: usable.length,
    excluded,
    tp, fp, fn, tn,
    precision, recall,
    probabilityKnown,
    brier,
    reliability,
    unscoredPredictions,
    notes,
  };
}
