/**
 * B4470 —— vitest 汇总解析：**"带 skipped"的写法被漏掉 ⇒ tests=0/0**
 *
 * 现场（2026-11-16 本轮全量回归，`npm run test:seg:engine1/3`）：
 * ```
 * Tests 5976 passed | 4 skipped (5980)      ⇒ 旧解析 tests=0/0（rc=0，看起来"全绿 0 个用例"）
 * Tests 1 failed | 6074 passed | 3 skipped (6078) ⇒ 同样 0/0（而这条其实有失败）
 * ```
 * 旧正则只认 `X failed | Y passed (Z)` 与 `Y passed (Z)`。解析不到时**静默返回 0**，
 * 于是汇总里出现"ALL GREEN / 0 个用例"这种自相矛盾的读数（B4228「读数为 0 被当成没问题」同族）。
 *
 * 处置：解析抽到 `scripts/lib/vitest_summary.mjs` 的 `parseVitestTotals()`，并给出 `parsed` 标志；
 * `test_segmented.mjs` 在 `parsed=false` 时打印警告（读数不可用 ≠ 0 个用例）。
 *
 * 判据：①三种真实写法都解析对（含 total 的括号数）；②解析不到 ⇒ `parsed:false`（而不是静默 0）；
 * ③`skipped` 要单独计数；④脚本确实用了它，且"未解析"时有警告（反证：不许再回到静默 0）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { parseVitestTotals } from '../../scripts/lib/vitest_summary.mjs';

const SEG = fs.readFileSync('scripts/test_segmented.mjs', 'utf8');

describe('B4470 vitest 汇总解析', () => {
  it('① 三种真实写法都解析对', () => {
    const a = parseVitestTotals(' Test Files 916 passed | 3 skipped (919)\n      Tests 5976 passed | 4 skipped (5980)\n');
    expect(a).toMatchObject({ failed: 0, passed: 5976, skipped: 4, total: 5980, parsed: true });
    const b = parseVitestTotals('      Tests 1 failed | 6074 passed | 3 skipped (6078)\n');
    expect(b).toMatchObject({ failed: 1, passed: 6074, skipped: 3, total: 6078, parsed: true });
    const c = parseVitestTotals('      Tests 5844 passed (5844)\n');
    expect(c).toMatchObject({ failed: 0, passed: 5844, skipped: 0, total: 5844, parsed: true });
  });

  it('② 解析不到 ⇒ parsed:false（不是静默 0）', () => {
    for (const out of ['', 'no summary here', 'Test Files 1 failed (1)']) {
      const r = parseVitestTotals(out);
      expect(r.parsed, out).toBe(false);
      expect(r.total, out).toBe(0);
    }
  });

  it('③ skipped 单独计数，total 优先取括号里的数', () => {
    const r = parseVitestTotals('Tests 10 passed | 2 skipped (12)');
    expect(r.skipped).toBe(2);
    expect(r.total).toBe(12);
  });

  it('④ 脚本用同一真源，且"未解析"必须警告（反证：不许静默 0）', () => {
    expect(SEG).toContain("import { parseVitestTotals } from './lib/vitest_summary.mjs';");
    expect(SEG).toContain('parseVitestTotals(out)');
    expect(SEG).toContain('if (!totals.parsed)');
    expect(SEG).toMatch(/读数不可用/);
    // 反证：旧的内联正则不许复活（那就是"两套解析"的开端）
    expect(SEG).not.toContain('Tests\\s+(\\d+)\\s+failed\\s+\\|');
  });
});
