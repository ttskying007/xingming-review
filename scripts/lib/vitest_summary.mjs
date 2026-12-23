/**
 * B4470 —— vitest 汇总行的解析（从 `test_segmented.mjs` 抽出来，可被单测直接驱动）
 *
 * 现场（2026-11-16 本轮全量回归）：engine-1 输出
 * `Tests 5976 passed | 4 skipped (5980)`、engine-3 输出 `Tests 1 failed | 6074 passed | 3 skipped (6078)`，
 * 而旧正则只认 `X failed | Y passed (Z)` 与 `Y passed (Z)` ⇒ **两条都被解析成 `tests=0/0`**。
 * `rc` 仍是对的，于是汇总里出现「ALL GREEN / 0 个用例」这种自相矛盾的读数 ——
 * 典型的"读数为 0 被当成没问题"（B4228/B4250 同族）。
 *
 * 判据：三种真实写法都要解析对；解析不到时必须给出 `parsed:false`（调用方据此打印警告，而不是静默 0）。
 */

/**
 * @typedef {{
 *   failed: number, passed: number, skipped: number, total: number, parsed: boolean
 * }} VitestTotals
 */

/** @param {string} out @returns {VitestTotals} */
export function parseVitestTotals(out) {
  const text = String(out ?? '');
  const line = (text.match(/^\s*Tests\s+.*$/m) ?? [''])[0];
  const num = (re) => {
    const m = re.exec(line);
    return m ? Number(m[1]) : 0;
  };
  const failed = num(/(\d+)\s+failed/);
  const passed = num(/(\d+)\s+passed/);
  const skipped = num(/(\d+)\s+skipped/);
  const paren = num(/\((\d+)\)\s*$/);
  const parsed = line.trim().length > 0 && (passed + failed + skipped > 0);
  return {
    failed,
    passed,
    skipped,
    total: paren || (passed + failed + skipped),
    parsed,
  };
}
