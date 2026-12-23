/**
 * B4571 —— 导出侧的**截断提示**（纯函数）
 *
 * 由来：`pdf_export` / `report_section_content` 里大量 `slice(0, N)`（神煞 5、大限 6、小限 12、
 * 格局 12、星曜力量 11、条文 15、皇极流年 10、择日候选 6/8…）。**截断本身可以接受，但必须可见**
 * （B4503 的同一口径）：用户在 PDF 里看到"大限详批（前 6 段）"时，若不知道总共 12 段，
 * 会以为只有 6 段，属"展示不全且无提示"。
 *
 * 用法：`showList(title, total, shown)` → 返回标题后缀；无截断时返回空串。
 */
export function truncNote(total: number, shown: number): string {
  if (!Number.isFinite(total) || !Number.isFinite(shown)) return '';
  if (total <= shown) return '';
  return `（共 ${total}，列前 ${shown}）`;
}

/** 取前 N 项并给出截断提示：`{ list, note }`。`note` 空串表示未截断。 */
export function takeWithNote<T>(items: readonly T[] | undefined | null, n: number): { list: T[]; note: string } {
  const arr = Array.isArray(items) ? items : [];
  const list = arr.slice(0, Math.max(0, n));
  return { list, note: truncNote(arr.length, list.length) };
}

/**
 * B4747 —— **行内预览的截断提示**：`takeWithNote` 用于列表块，而导出里大量是"a；b；c"这种
 * 行内拼接预览（`(x ?? []).slice(0, 3).join('；')`），它们同样会静默丢内容（B4746 实测丢 6 条建议）。
 *
 * 返回 `"前 N 项（共 M）"`；未截断时只返回拼接结果。
 * 空列表返回空串（由调用方决定显示 "—" 还是省略）。
 */
export function joinWithNote(
  items: readonly unknown[] | undefined | null,
  n: number,
  sep = '；',
  mapper?: (v: unknown, i: number) => string,
): string {
  const arr = Array.isArray(items) ? items : [];
  const cap = Math.max(0, Math.floor(n));
  const shown = arr.slice(0, cap).map((v, i) => (mapper ? mapper(v, i) : String(v ?? '')));
  const text = shown.join(sep);
  if (arr.length <= cap) return text;
  return text ? `${text}（共 ${arr.length}，列前 ${cap}）` : `（共 ${arr.length}，列前 0）`;
}

/**
 * B5596 —— **导出默认全量**（用户要求："导出 PDF/WORD 要完整，所有内容都要导出"）。
 *
 * 这里的 500 不是"想要截断"，而是**病态数据的安全上限**：正常报告最大枚举量
 * （100 虚岁神煞 / 214 条条文 / 83 条外煞 / 105 条建议）都远小于它 ⇒ 实际全量输出；
 * 一旦真的超过，`truncNote` 会如实写「共 N，列前 500」。
 */
export const EXPORT_FULL_CAP = 500;
