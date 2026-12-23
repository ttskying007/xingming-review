/**
 * B4798 —— 门店面板「相关古籍条文」按钮的**计数文案**（纯函数）。
 *
 * 现场：按钮写 `({relatedPassages.length} 条)`，而该数组是 `matched.slice(0, 10)` 的结果 ⇒
 * 命中 50 条也只写「10 条」，用户会以为"相关资料就这么多"（B4790「标题带总数 ≠ 截断可见」同族）。
 *
 * 三态（**不显示 0**）：
 * - `total === null`（还没算 / 条文库未加载）⇒ 只写条数，不写"共 N"（不臆断"就这么多"）
 * - `total <= count` ⇒ 未截断，只写条数
 * - `total > count` ⇒ `10 条 · 共 50 条，列前 10 条`
 */
export function passageCountLabel(count: number, total: number | null | undefined): string {
  const c = Number.isFinite(count) && count >= 0 ? Math.floor(count) : 0;
  if (total === null || total === undefined || !Number.isFinite(total)) return `${c} 条`;
  const t = Math.floor(total as number);
  if (t <= c) return `${c} 条`;
  return `${c} 条 · 共 ${t} 条，列前 ${c} 条`;
}
