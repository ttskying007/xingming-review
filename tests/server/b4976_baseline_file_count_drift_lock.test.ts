import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { TEST_DIRS } from '../../scripts/lib/test_dirs.mjs';

/**
 * B4976 —— **§十 基线的"文件数"会随每批新增锁增长，必须与实测比对**
 *
 * 现场：B4973 把 §十 改成 `3,814 文件`；两批之后（B4972/B4974/B4975 各加了锁）实测已是 **3,822**。
 * **硬写死一个数字必然腐化**（本仓已作废 5 次：3,172 → 19,154 → 20,340 → 22,558 → 22,805）。
 *
 * 判据分两层：
 * - **静态可算的部分（文件数）⇒ 拿 walker 实测值与表里的数字比，偏差 >2% 就红**；
 * - **静态算不出的部分（用例数）⇒ 只断言"存在"，不锁具体值**（跑一次才知道，硬锁必腐）。
 */

describe('B4976 §十 文件数与实测不漂移', () => {
  const A = 'AGENTS.md';

  /**
   * B5123 —— **锁自己锁到了旧表**。
   *
   * 原实现从 `'B4961 四片实测'` 开始切——那是 **B4961 的作废表**（在那个日期之后，
   * §十 已经刷新过 10 多次）。于是它一直在拿"旧表的数字"和"现在的 walker"比，
   * 只是因为旧数字恰好落在 ±2% 内才一直绿；B5122 一涨就越线（3822 vs 3901 = 2.03%）。
   *
   * 现在锚定**当前表**：从 `**最新（` 开始，到该表结束（`**跑整片的时机**` 或下一个 `**最新（`）。
   */
  function tableBlock(): string {
    const s = fs.readFileSync(A, 'utf8');
    const i = s.indexOf('**最新（');
    expect(i, 'AGENTS §十 里找不到「**最新（…」标记的当前基线表').toBeGreaterThan(0);
    const stopA = s.indexOf('**跑整片的时机**', i);
    const stopB = s.indexOf('**最新（', i + 1);
    const candidates = [stopA, stopB].filter((x) => x > i);
    const j = candidates.length ? Math.min(...candidates) : s.length;
    return s.slice(i, j);
  }

  function walkCount(dir: string): number {
    let n = 0;
    const stack = [`tests/${dir}`];
    while (stack.length) {
      const p = stack.pop()!;
      for (const e of fs.readdirSync(p, { withFileTypes: true })) {
        const q = `${p}/${e.name}`;
        if (e.isDirectory()) stack.push(q);
        else if (/\.test\.tsx?$/.test(e.name)) n += 1;
      }
    }
    return n;
  }

  it('① 表里的"合计 N 文件"与 walker 实测偏差 ≤2%', () => {
    const block = tableBlock();
    const m = block.match(/合计 ≈ ([\d,]+) 文件/);
    expect(m, '表里没有"合计 ≈ N 文件"').toBeTruthy();
    const stated = Number(m![1].replace(/,/g, ''));
    const actual = TEST_DIRS.reduce((a, d) => a + walkCount(d), 0);
    const drift = Math.abs(stated - actual) / actual;
    expect(drift, `表里 ${stated} vs 实测 ${actual}（偏差 ${(drift * 100).toFixed(1)}% > 2%）`).toBeLessThanOrEqual(0.02);
  });

  it('② 表里**注明**"以 audit:test-dirs 实时输出为准"（数字会涨，纪律指到命令）', () => {
    expect(tableBlock()).toContain('以 `npm run audit:test-dirs` 的实时输出为准');
  });

  it('③ **反证**：故意把表里的数字改成 3000 ⇒ ① 的判据会红（不是恒真）', () => {
    const block = tableBlock();
    const actual = TEST_DIRS.reduce((a, d) => a + walkCount(d), 0);
    const fake = 3000;
    const drift = Math.abs(fake - actual) / actual;
    expect(drift).toBeGreaterThan(0.02);
  });

  it('④ 用例数只断言"存在"，不锁具体值（跑一次才知道，硬锁必腐）', () => {
    expect(tableBlock()).toMatch(/合计 ≈ [\d,]+ 文件 \/ ≈ [\d,]+ 用例/);
  });
});
