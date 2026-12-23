/**
 * B4481 —— **日志证据的"历史丢失"必须登记，否则锁会静默失效**
 *
 * 现场（2026-11-16 全量 `tests/server`）：6 个历史日志窗锁（b3103/b3108/b3114/b3123/b3132/b3189）全红，
 * 查证发现 `user_activity-20261017.jsonl` **既无明文也无归档**（归档止于 10-16，明文从 10-18 起），
 * 即这份证据在早期保留策略里丢了。它们原本用裸 `readFileSync` 读明文路径 ⇒ 证据一没就红，
 * 而红的样子和"真的发现缺陷"一样。
 *
 * 两条口径：
 *  1. **读取一律走 `log_archive_reader`**（明文优先、自动 gunzip）——B3487 早已定下，这几个老锁没跟上；
 *  2. **证据确实不存在时**：锁显式跳过 + 在本表**登记**（窗口名 / 发现日期 / 原因）。
 *     这样"某个窗又不见了"会让 `b4481` 变红，而不是悄悄地少掉覆盖。
 */

export interface ExpiredEvidence {
  /** 发现该证据缺失的日期（ISO） */
  foundAt: string;
  /** 原因（必须写清是"历史丢失"还是"保留策略归档"） */
  reason: string;
}

/**
 * 已核实**永久缺失**的日志证据。新增条目前必须先确认：
 * ①明文与 `log-archive/*.gz` 都不存在；②无法从其它归档/备份恢复。
 */
export const LOG_EVIDENCE_EXPIRED: Record<string, ExpiredEvidence> = {
  'user_activity-20261017.jsonl': {
    foundAt: '2026-11-16',
    reason: '历史丢失：归档止于 2026-10-16、明文自 2026-10-18 起，独缺 10-17（无备份可恢复）；相关 6 个窗锁改为"有则断言、无则跳过"',
  },
};

export type EvidenceState = 'available' | 'registered-missing' | 'unregistered-missing';

/** 纯函数：某证据属于三态中的哪一种（供锁直接驱动，避免判据散落） */
export function classifyEvidence(
  name: string,
  exists: boolean,
  registry: Record<string, ExpiredEvidence> = LOG_EVIDENCE_EXPIRED,
): EvidenceState {
  if (exists) return 'available';
  return registry[name] ? 'registered-missing' : 'unregistered-missing';
}
