/**
 * B4575 —— 面板侧"长断语列表"的**可见性**（纯函数）
 *
 * 现场：紫微「古籍断语（骨髓赋）」真实盘 **179 条**，面板只渲染前 8 条，
 * 只留一行灰色小字「…共 179 条断语」—— 用户看得到数字，却**拿不到内容**（导出侧同样只列前 N）。
 * 处置：折叠态给"共 N 条，已列前 8"＋「展开全部」；展开态给全量＋「收起」。
 */
export interface VisibleList<T> {
  list: T[];
  /** 折叠态且确实被截断时为 true（面板据此显示「展开全部」按钮） */
  canExpand: boolean;
  /** 人类可读的一行说明（未截断时为空串） */
  note: string;
}

export function visibleReadings<T>(items: readonly T[] | undefined | null, expanded: boolean, cap = 8): VisibleList<T> {
  const arr = Array.isArray(items) ? items : [];
  const truncated = arr.length > cap;
  if (!truncated) return { list: [...arr], canExpand: false, note: '' };
  if (expanded) return { list: [...arr], canExpand: true, note: `已展开全部 ${arr.length} 条` };
  return { list: arr.slice(0, cap), canExpand: true, note: `共 ${arr.length} 条，已列前 ${cap}` };
}
