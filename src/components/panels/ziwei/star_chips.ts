/**
 * B4799 —— 紫微面板的星曜 chip **静默只显示前 N 个**（`palace.shaStars.slice(0, 1)` 只显示 1 颗煞星）。
 *
 * 现场：本命盘十二宫每宫最多显示 **1 颗煞星**（`slice(0, 1)`），小限只显示 **3 辅 / 2 煞**，
 * 超出部分**没有任何提示** —— 用户看到「擎羊」就以为该宫只有擎羊，而实际可能还有陀羅/火星
 * （B4587「面板必须能翻到全部」/ B4577「+N 徽标」同族）。
 *
 * 处置：抽 `starChips(list, cap)` —— 返回 `{shown, rest, hasMore, title}`，
 * 面板渲染 `shown` + `rest.length > 0` 时显示 `+N`（`title` 给全量名字，鼠标悬停可查）。
 * **cap 只是"默认显示几个"，不是"一共有几个"**：`rest` 必须被看见。
 */
export interface StarChips {
  /** 去空后的全量（用于 title 与计数） */
  all: string[];
  /** 实际渲染的部分 */
  shown: string[];
  /** 被折叠的部分（非空 ⇒ 必须显示 +N） */
  rest: string[];
  hasMore: boolean;
  /** 全量以「、」连接，给 `title` 用 */
  title: string;
}

export function starChips(list: readonly (string | null | undefined)[] | null | undefined, cap: number): StarChips {
  const all = Array.isArray(list)
    ? list.filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
    : [];
  const limit = Number.isFinite(cap) && cap > 0 ? Math.floor(cap) : 0;
  const shown = all.slice(0, limit);
  const rest = all.slice(shown.length);
  return { all, shown, rest, hasMore: rest.length > 0, title: all.join('、') };
}
