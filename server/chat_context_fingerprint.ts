/**
 * B5143 —— **对话上下文指纹漏了最关键的一位：「有没有盘」**
 *
 * 由来（真实日志实测）：`server/data/chat_log-*.jsonl` 共 179 条，`contextFingerprint` **只有 2 个取值**
 * （`e4a698afa583d3c6…`×178 / 空×1），而这 178 条里 **47 条回复写着"目前没有您的具体命盘数据"**。
 * 也就是说：**同一指纹底下混着"有盘作答"和"无盘作答"两种对话**，事后按指纹根本分不开 ——
 * 我这次做归因时就被它挡住了（只能靠回复文本正则反推）。
 *
 * 根因：原实现只哈希 `birthDate|gender|knownEvents|auditMode`，
 * 而 `analysisResult` **存不存在**完全没进哈希；两处取值都回退到 `r?.inputData?.birthDateTime`，
 * 于是"没有盘、只有 birthInfo"和"有盘"算出来是同一个值。
 *
 * 处置：
 * 1. 指纹加入 `hasReport` 判别位（有盘/无盘必不同）；
 * 2. 有盘时再加一个**廉价内容标记**（顶层键数），避免"同一生辰、盘结构变了"仍然同指纹；
 * 3. 同时把 `hasReport` 作为**独立字段**写进 chat_log（查询/统计不必再从指纹反推）。
 *
 * 说明：指纹值会变（日志用途，无兼容包袱）。不存全量 context（防 PII 冗余）这条原则不变。
 */
import { createHash } from 'node:crypto';

export interface ChatContextLike {
  analysisResult?: unknown;
  birthInfo?: { birthDate?: string; gender?: string } | null;
  knownEvents?: unknown;
  auditMode?: boolean;
  auditTarget?: string;
}

/** 报告是否存在（这条对话是不是"带盘"的）—— 也是 chat_log 的独立字段。 */
export function chatHasReport(ctx: ChatContextLike | null | undefined): boolean {
  const r = ctx?.analysisResult;
  if (!r || typeof r !== 'object') return false;
  return Object.keys(r as Record<string, unknown>).length > 0;
}

export function buildChatContextFingerprint(ctx: ChatContextLike | null | undefined): string | undefined {
  try {
    const r = (ctx?.analysisResult ?? null) as Record<string, unknown> | null;
    const hasReport = chatHasReport(ctx);
    const parts = [
      String(ctx?.birthInfo?.birthDate ?? (r?.inputData as { birthDateTime?: string } | undefined)?.birthDateTime ?? ''),
      String(ctx?.birthInfo?.gender ?? (r?.inputData as { gender?: string } | undefined)?.gender ?? ''),
      JSON.stringify(ctx?.knownEvents ?? []),
      ctx?.auditMode ? `audit:${ctx?.auditTarget ?? 'general'}` : 'general',
      /**
       * **判别位**：`noReport` / `report:<顶层键数>`。
       * 只放键数（不放内容）—— 既区分了"盘结构变了"，又不把 PII 冗余塞进指纹。
       */
      hasReport ? `report:${Object.keys(r ?? {}).length}` : 'noReport',
    ];
    return createHash('sha1').update(parts.join('|')).digest('hex');
  } catch {
    return undefined;
  }
}
