/**
 * B4243 — 报告顶层字段"谁在消费"的**三态判定**（纯函数，供审计脚本与锁共用）
 *
 * ## 为什么需要三态
 * 首版只扫前端目录 ⇒ `report.reality` 被判"无读者"，
 * 而它其实被 `src/engine/cross_system/report_event_aggregator.ts` 消费（B216：现实条件调婚域方向）。
 * 于是"仅引擎消费"被说成"没人消费" —— 与 B4241（工具看不见**生产者**）正好是一对镜像。
 *
 * ## 判据
 * - `read`：**前端**读了（面板/工具/服务层）—— 报告字段的"用户可见性"由它负责；
 * - `engineOnly`：只有 `src/engine` 内部读它 —— **前端用不上，但引擎自己在吃**（不删！）；
 * - `none`：**谁都不读** ⇒ 才是真正的死字段；
 * - `generic`：键名太短/通用（`id`、`name`…），无法用名字判定 ⇒ 交人工。
 *
 * 顺序：前端 > 仅引擎 > 通用 > 无。**"仅引擎"必须排在"无"之前** —— 否则又会被读成死字段。
 */

/** @returns {'read'|'engineOnly'|'generic'|'none'} */
export function verdictOf({ frontReaders = 0, engineReaders = 0, generic = false } = {}) {
  if (frontReaders > 0) return 'read';
  if (engineReaders > 0) return 'engineOnly';
  if (generic) return 'generic';
  return 'none';
}

/**
 * @param {Array<{ key: string, frontReaders: number, engineReaders: number, generic: boolean }>} rows
 */
export function summarizeVerdicts(rows) {
  const withVerdict = rows.map((r) => ({ ...r, verdict: verdictOf(r) }));
  // 注意：必须过滤 `withVerdict`（原始 rows 没有 verdict 字段 —— 首版写错导致计数恒 0，被锁当场抓到）
  const by = (v) => withVerdict.filter((r) => r.verdict === v);
  return {
    total: withVerdict.length,
    read: by('read').length,
    engineOnly: by('engineOnly').map((r) => r.key),
    generic: by('generic').map((r) => r.key),
    none: by('none').map((r) => r.key),
    rows: withVerdict,
  };
}
