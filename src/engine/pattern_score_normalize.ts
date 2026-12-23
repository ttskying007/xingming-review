/**
 * B4489 —— 七政四余的格局分是**定点数（×100）**，混进 0–100 的加权平均后整体饱和：
 * `patternReport.overallScore` 在 6 个生辰上**恒为 98 / 上等命格**（含"下格 28 / 上格 14 / 破格 7"的盘）。
 *
 * 现场（1962-03-18，实测 activePatterns 的 score 分布）：
 * ```
 * 上格 n=14 avg=659.1  min=70   max=8000
 * 中格 n=16 avg=3754.9 min=65   max=8460
 * 下格 n=28 avg=5338.6 min=40   max=9000     ← 下格也在 8000+
 * 特殊 n=3  avg=80.0   min=70   max=100
 * ```
 * 抽样（全部是七政四余下格）：`8000`「罗计蚀薄于日月」、`7485`「水火同宫相激」、`8500`「财帛主星受克」…
 * ⇒ 它们是 **两位小数的定点表示**（8500 = 85.00、7485 = 74.85），与其它体系的 0–100 混在一起平均后，
 * 总和被放大两个数量级，最后 `Math.min(98, …)` 把**所有盘**都压到 98 —— 于是"综合格局"这个结论**零信息量**。
 *
 * 处置（本模块只做"单位归一"，不改任何格局定义/权重）：
 *  · `score > 100` 且 `≤ 10000` ⇒ 视为 ×100 定点 ⇒ `/100`；
 *  · 归一后仍越界 ⇒ 夹到 `[0,100]`；
 *  · 计数 `scaled`（有多少条走过定点换算）随报告透出，便于以后核对。
 */

export interface NormalizedPatternScore {
  score: number;
  /** true = 该条分值走过"定点 ×100 → 实际分"的换算 */
  scaled: boolean;
}

/** 定点分上限：超过 10000（=100.00）视为脏数据，按 100 处理 */
export const FIXED_POINT_MAX = 10000;

export function normalizePatternScore(raw: unknown): NormalizedPatternScore {
  const s = typeof raw === 'number' && Number.isFinite(raw) ? raw : 0;
  if (s > 100 && s <= FIXED_POINT_MAX) {
    return { score: Math.max(0, Math.min(100, s / 100)), scaled: true };
  }
  return { score: Math.max(0, Math.min(100, s)), scaled: false };
}

/** 批量归一 + 统计（`scaledCount` 会写进 patternReport 供核对） */
export function normalizePatternScores<T extends { score: number }>(
  patterns: readonly T[] | null | undefined,
): { scores: number[]; scaledCount: number; clampedCount: number } {
  const list = patterns ?? [];
  const scores: number[] = [];
  let scaledCount = 0;
  let clampedCount = 0;
  for (const p of list) {
    const { score, scaled } = normalizePatternScore(p?.score);
    if (scaled) scaledCount += 1;
    else if (typeof p?.score === 'number' && (p.score < 0 || p.score > 100)) clampedCount += 1;
    scores.push(score);
  }
  return { scores, scaledCount, clampedCount };
}
