/**
 * B4750 —— **"标注不清楚"的量化与压制**（纯函数，便于单测）
 *
 * 由来：2D 真机探针实测（秦始皇陵 z14）**81 个有语义标签、826 对重叠**
 * （`来水×来水口`、`来水×🛣 孙马路` …）—— 用户说的"标注不清楚"就是这个。
 *
 * 判据：**按优先级贪心保留、与已保留矩形相交则隐藏**。
 * 只隐藏（`opacity:0`），不删除对象：`map.eachLayer` 计数与拾取行为不变，
 * 且缩放后可以恢复（每次重算前先复位）。
 */
export interface LabelBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface LabelCandidate extends LabelBox {
  /** 越大越优先（穴位/寻龙 > 水法 > 道路 > 标注） */
  priority: number;
  /** 稳定标识（调试用；不参与判定） */
  key?: string;
}

const intersects = (a: LabelBox, b: LabelBox, pad = 2): boolean =>
  Math.min(a.right, b.right) - Math.max(a.left, b.left) > pad
  && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > pad;

/** 返回**应被隐藏**的候选下标（下标对应入参数组顺序） */
export function pickSuppressedLabels(candidates: readonly LabelCandidate[], pad = 2): number[] {
  const order = candidates
    .map((c, i) => ({ c, i }))
    .sort((x, y) => (y.c.priority - x.c.priority) || (x.i - y.i));
  const kept: LabelBox[] = [];
  const hidden: number[] = [];
  for (const { c, i } of order) {
    if (kept.some((k) => intersects(k, c, pad))) hidden.push(i);
    else kept.push(c);
  }
  return hidden.sort((a, b) => a - b);
}
