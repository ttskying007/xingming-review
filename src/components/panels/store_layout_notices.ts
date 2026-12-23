/**
 * B4776 —— 门店布局：**推定输入**与**降级子块**必须上屏（此前引擎产出、面板零读者）。
 *
 * 现场（2026-11-20 审计 `grep`）：`shop_layout_engine.ts` 产出
 * `inputProvenance` / `inputProvenanceNote`（B4075/B4082）与 `degradedSections`（B4090/B4092），
 * 而整个 `src/components/` 里**没有任何消费者** —— 正是"算而不显"那一类（B4071/B4073 同族）。
 *
 * 为什么这两条特别重要：
 * - `inputProvenanceNote`：`input.businessType ?? '零售'` 决定**招牌五行配色 / 门面材质 / 单双开**，
 *   这些都是用户会照着去装修的**可执行建议**（B4076 的"最贵一档"）；缺行业时按"零售"算出的一整套
 *   配色看着像量身定制。
 * - `degradedSections`：`frontDesign` / `siteExtended` 在 `try/catch` 里，catch 只有 `console.warn`
 *   ⇒ 对应块**静默消失**，用户以为"本店不需要门面方案"。
 *
 * 纯函数（便于逐条断言），面板只负责"插在哪"。
 */

export interface StoreLayoutNoticesInput {
  inputProvenanceNote?: unknown;
  degradedSections?: unknown;
}

export interface StoreLayoutNotices {
  /** 推定输入说明（无推定时为 undefined —— 不渲染空条） */
  provenance?: string;
  /** 每个降级子块一行「区块（原因）」 */
  degraded: string[];
}

const asText = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

export function describeStoreNotices(design: StoreLayoutNoticesInput | null | undefined): StoreLayoutNotices {
  if (!design || typeof design !== 'object') return { degraded: [] };
  const provenance = asText(design.inputProvenanceNote) || undefined;
  const list = Array.isArray(design.degradedSections) ? design.degradedSections : [];
  const degraded: string[] = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const section = asText((item as { section?: unknown }).section);
    const reason = asText((item as { reason?: unknown }).reason);
    if (!section) continue;
    degraded.push(reason ? `${section}（${reason}）` : section);
  }
  return { provenance, degraded };
}
