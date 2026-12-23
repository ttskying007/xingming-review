/**
 * B5134 —— **分片跑法的 key 清单**（单一真源，供「哪一片最久没跑」的体检复用）
 *
 * 由来（B5133）：`components + utils` 自 B5124 后一直没跑，**一跑就抓到证据过期**。
 * 说明"门禁的盲区正在很久没跑的片里"。而 `_test_logs/summary.json` 每次分片跑都**整体覆盖**，
 * 只留最后一次那一片 ⇒ **哪一片多久没跑、哪一片从来没跑，都看不见**。
 *
 * 本模块只放**key 清单**（不含命令行），让 `test_segmented.mjs`（写入方）与
 * `report_test_freshness.mjs`（体检方）共用，避免两处各写一份又慢慢漂开。
 *
 * **B5136**：补上 `batch_ming`（批命子项目 51 文件 / 262 用例）。
 * 它是 `vitest.config.ts` 的 `include` 覆盖范围（`tests/**`）之一 —— B4883 已经为"四片口径"
 * 修过同一个盲点（少算了它），而 `test_segmented.mjs` 的 SEGMENTS **一直没它** ⇒
 * 分片跑法「全绿」其实**从来没覆盖批命**。
 */

/** 分片 key（与 `scripts/test_segmented.mjs` 的 SEGMENTS 必须一一对应） */
export const TEST_SEGMENT_KEYS = [
  'components',
  'server-utils',
  'engine-1',
  'engine-2',
  'engine-3',
  'batch_ming',
  'src',
];

/**
 * B5134 —— **按 key 合并分片汇总**（纯函数，供写入方与锁共用）
 *
 * @param {Array<{key:string}>} prev 上一次的 segments
 * @param {Array<{key:string}>} ran 本轮实跑的条目
 * @param {string} at 本轮时间戳（ISO）
 * @returns {{segments:Array<any>, ranThisTime:string[]}}
 */
export function mergeSegmentSummary(prev, ran, at) {
  const merged = new Map();
  for (const p of prev ?? []) if (p && p.key) merged.set(p.key, p);
  for (const r of ran ?? []) if (r && r.key) merged.set(r.key, { ...r, at });
  return {
    segments: [...merged.values()].sort((a, b) => String(a.key).localeCompare(String(b.key))),
    ranThisTime: (ran ?? []).map((r) => r.key),
  };
}

/**
 * **体检**：哪些片从未跑过 / 哪片最旧（只报事实，不做时间型门禁 —— B5065 的教训）。
 */
export function inspectSegmentFreshness(segments, allKeys = TEST_SEGMENT_KEYS) {
  const byKey = new Map((segments ?? []).filter((s) => s && s.key).map((s) => [s.key, s]));
  const missing = allKeys.filter((k) => !byKey.has(k));
  const listed = allKeys
    .filter((k) => byKey.has(k))
    .map((k) => ({ key: k, at: String(byKey.get(k).at ?? ''), total: byKey.get(k).total ?? 0 }))
    .sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
  return { missing, oldest: listed[0] ?? null, listed };
}
