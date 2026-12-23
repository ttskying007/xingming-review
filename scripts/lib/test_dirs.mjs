/**
 * B4972 —— **"全量回归"的目录清单必须是一份可枚举的真源**
 *
 * 由来（B4971）：我连续三批宣称"四片全量"（engine 三片 + server + comp+utils），
 * **漏了 `tests/batch_ming`** —— 而它在 `vitest.config.ts` 的 `include`（`tests/**`）里。
 * 这不是第一次（B4883 记过），是**第 2 次**。
 *
 * 根因是**命名**："四片"让人以为"跑四片 = 跑全仓"，而实际有 **5 个含测试的目录**。
 *
 * 判据：`tests/` 下**每个目录**要么在 `TEST_DIRS` 里（含测试、必须跑），
 * 要么在 `EXEMPT` 里（**必须写理由**）。新增目录不登记 ⇒ 闸门红。
 */

/** 含测试的目录（"全量"= 这些目录全部跑过） */
export const TEST_DIRS = Object.freeze([
  'engine',
  'server',
  'components',
  'utils',
  'batch_ming',
]);

/**
 * 不含测试的目录（必须写清"为什么不用跑"）。
 * 白名单要能被复核 —— 空理由/含糊理由不算。
 */
export const EXEMPT = Object.freeze({
  fixtures: '共享夹具（`b4219_tomb_score_baseline.json` 等），不含 `*.test.ts(x)`',
});

/**
 * @param {string[]} dirs `tests/` 下的子目录名
 * @param {Record<string, number>} counts 各目录的测试文件数
 * @returns {{untracked: string[], badExempt: string[], emptyTracked: string[], totalFiles: number}}
 */
export function auditTestDirs(dirs, counts) {
  const tracked = new Set(TEST_DIRS);
  const exempt = new Set(Object.keys(EXEMPT));
  const untracked = dirs.filter((d) => !tracked.has(d) && !exempt.has(d));
  const badExempt = Object.entries(EXEMPT)
    .filter(([, reason]) => !reason || reason.trim().length < 10)
    .map(([d]) => d);
  const emptyTracked = TEST_DIRS.filter((d) => dirs.includes(d) && (counts[d] ?? 0) === 0);
  const totalFiles = TEST_DIRS.reduce((a, d) => a + (counts[d] ?? 0), 0);
  return { untracked, badExempt, emptyTracked, totalFiles };
}
