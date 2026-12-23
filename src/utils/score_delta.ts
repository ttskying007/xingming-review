/**
 * B5628 —— **条文加减分的显示口径（单一真源）**。
 *
 * 现场：`passageScoreAdjustment` 曾被浮点残差污染（`+3.552713678800501e-15`），
 * B5606 只在**导出**里做了防御性格式化（私有 `formatDelta`），于是：
 * - 面板 `YangResultsPanel` / `YinResultsPanel` 仍写 `{adj > 0 ? '+' : ''}{adj.toFixed(1)}分`
 *   ⇒ 残差被显示成 **「+0.0分」**（一个不存在的调整）；
 * - 导出与面板两套口径，改一处另一处不动（B5622 同型）。
 *
 * 现在统一：|x| < 0.05 视为 0（返回空串，调用方**不渲染**该徽标），
 * 其余按 **0.1 取整**并带符号（`+1.7` / `-2`）。
 */
export function formatScoreDelta(v: unknown): string {
  const n = Number(v);
  if (!Number.isFinite(n)) return '';
  if (Math.abs(n) < 0.05) return '';
  const rounded = Math.round(n * 10) / 10;
  return `${rounded > 0 ? '+' : ''}${rounded}`;
}

/** 是否值得上屏（供 JSX 条件判断，避免各写一遍 `!== 0`） */
export function hasScoreDelta(v: unknown): boolean {
  return formatScoreDelta(v) !== '';
}

/**
 * B5629 —— **分数构成里的逐项调整**：面板此前直接 `{a.points}` 原样打印，
 * 于是 `points: 0` 显示成 `+0`、浮点残差显示成 `+1.5527e-15`
 * （导出侧 B5596 早已 `.filter(a => a.points !== 0)`，两条路径又分叉）。
 *
 * 这里统一：**|x| < 0.05 的项直接丢弃**（它不构成"调整"），其余按 0.1 取整带符号。
 *
 * @param adjustments 引擎给 `scoreExplanation.adjustments`（`{kind, points}`）
 * @returns 可直接渲染的 `{kind, text, positive}`（空数组 ⇒ 不渲染这一段）
 */
export function formatAdjustments(
  adjustments: ReadonlyArray<{ kind?: string; points?: unknown }> | null | undefined,
): Array<{ kind: string; text: string; positive: boolean }> {
  const out: Array<{ kind: string; text: string; positive: boolean }> = [];
  for (const a of adjustments ?? []) {
    const text = formatScoreDelta(a?.points);
    if (!text) continue;   // 0 / 残差：不是调整
    out.push({ kind: String(a?.kind ?? '调整'), text, positive: Number(a?.points) > 0 });
  }
  return out;
}
