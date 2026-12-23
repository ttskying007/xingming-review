/**
 * B4459 —— **候选点数量没有上限**：大范围请求会把分析时间线性拉长。
 *
 * 实测（2026-11-16 `yin_perf` 真实用户记录，非探针）：
 * ```
 * span 70km ⇒ candidates 1757 / evaluatedPoints 1757 / analysisPerPointMs 27.21
 *          ⇒ analysisMs 47,809ms，端到端 52,328ms（用户真的等了 52 秒）
 * ```
 * 而 20km 场景同口径是 `candidates 88–136 / analysis 1.9–2.6s` ⇒ **候选数是唯一线性项**。
 *
 * 为什么不改评分：`evaluateXuePoint` 对**每个候选**做的工作是必要的；能做的是
 * **减少候选数并把"减少了"说出来**（B4066「范围提示」同族：告诉用户缩小范围可更细）。
 *
 * 抽样口径（确定性、可解释）：
 *   · 种子点（输入中心点 / `evaluatePoint`）**无条件保留** —— B4409 的"范围内最优 < 你问的那块地"
 *     这种自相矛盾正是种子点缺失造成的；
 *   · 其余按原始顺序**等间隔抽稀**（候选本身沿龙脉/网格有序）⇒ 空间分布仍是均匀的，不是"截掉后半段"；
 *   · 已存在的点不重复加入（坐标字符串键）。
 */

/** 默认上限：600 × 27ms ≈ 16s（20km 级常规场景 88–136 个，**不会触发**）。 */
export const DEFAULT_MAX_CANDIDATES = 600;

export interface CapResult<T> {
  kept: T[];
  /** 原始数量（供报告如实说明"抽了多少"） */
  total: number;
  capped: boolean;
}

const keyOf = (c: unknown): string => {
  const a = c as [number, number];
  return Array.isArray(a) ? `${a[0]},${a[1]}` : String(c);
};

/**
 * @param candidates 候选坐标（顺序有意义：沿脉/网格）
 * @param opts.seeds  必须保留的点（中心点 / 评估点）
 * @param opts.max    上限；`<= 0` 视为**关闭**（返回原数组，便于回退与 A/B）
 */
export function capCandidates<T>(
  candidates: T[],
  opts: { seeds?: T[]; max?: number },
): CapResult<T> {
  const total = candidates.length;
  const max = typeof opts.max === 'number' ? opts.max : DEFAULT_MAX_CANDIDATES;
  if (!Number.isFinite(max) || max <= 0 || total <= max) {
    return { kept: candidates, total, capped: false };
  }

  const seen = new Set<string>();
  const kept: T[] = [];
  for (const s of opts.seeds ?? []) {
    const k = keyOf(s);
    if (seen.has(k)) continue;
    seen.add(k);
    kept.push(s);
    if (kept.length >= max) break;
  }

  const slots = max - kept.length;
  if (slots > 0) {
    // 等间隔抽稀：`step = total / slots`，取 floor(i*step)，保证首尾都覆盖到
    const step = total / slots;
    for (let i = 0; i < slots; i++) {
      const idx = Math.min(total - 1, Math.floor(i * step));
      const c = candidates[idx];
      const k = keyOf(c);
      if (seen.has(k)) continue;
      seen.add(k);
      kept.push(c);
    }
    // 抽稀因重复键少收时，从前往后补齐（仍保持确定性）
    for (let i = 0; kept.length < max && i < total; i++) {
      const k = keyOf(candidates[i]);
      if (seen.has(k)) continue;
      seen.add(k);
      kept.push(candidates[i]);
    }
  }

  return { kept, total, capped: true };
}
