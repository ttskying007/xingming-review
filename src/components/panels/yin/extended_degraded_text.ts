/**
 * B4142 — 「扩展分析降级」提示的**纯格式化函数**（B4063 的先例：逻辑抽出来测，位置用源码锁保证）。
 *
 * 背景：B4091 让阴宅扩展分析的六个子分析各自登记 `{section, reason}`；
 * B4139 在面板加了一行提示，但面板本身没有 render 测试基础设施（依赖大量 props/store），
 * 所以「降级时到底显示什么」此前**只测了 null 路径**（正常地块不渲染）。
 *
 * 本函数把渲染逻辑抽出：`null/空数组 ⇒ null`；否则拼成一行。
 */
export interface ExtendedDegradedItem {
  section?: string;
  reason?: string;
}

/** reason 截断长度（与面板一致；B4091 端已截 120，这里再截 40 防长文案撑破布局） */
export const EXTENDED_DEGRADED_REASON_MAX = 40;

/**
 * @returns 提示文案；无降级时返回 `null`（调用方据此决定是否渲染）
 */
export function formatExtendedDegraded(input: unknown): string | null {
  if (!Array.isArray(input) || input.length === 0) return null;
  const parts = (input as ExtendedDegradedItem[]).map((d) => {
    const section = d?.section || '未知';
    const reason = String(d?.reason ?? '').slice(0, EXTENDED_DEGRADED_REASON_MAX);
    return reason ? `${section}（${reason}）` : section;
  });
  return `扩展分析降级：${parts.join('；')}`;
}
