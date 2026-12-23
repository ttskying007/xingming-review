/**
 * B3723 锁：**缓存命中探针必须"每轮 reload"**（第一版做错过，写进锁里防回退）
 *
 * 第一版在同一页面连点两次：`综合评分` 第一次出现后就一直在，
 * `waitForFunction` 第二次会**立刻返回**，测出来的是残留状态（0.97× / 0.15× 两种假结论都出现过）。
 * 正确做法：每轮先 `reload`（IndexedDB 缓存跨刷新保留）+ 断言"点击前页面没有报告"。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const PROBE = () => fs.readFileSync(path.join(process.cwd(), 'scripts', 'probe_b3723_cache_hit_ui.mjs'), 'utf8');

describe('B3723 缓存命中探针', () => {
  it('锁1：每轮先 bootstrap（含 reload），并断言点击前无报告', () => {
    const s = PROBE();
    expect(s).toContain('async function bootstrap()');
    expect(s).toContain("await page.reload({ waitUntil: 'networkidle' })");
    expect(s).toContain('hadReportBeforeClick');
  });

  it('锁2：判据是**相对**倍数（第二次 ≤ 第一次一半），不是绝对毫秒', () => {
    const s = PROBE();
    expect(s).toContain('second.ms * 2 <= first.ms');
    expect(s).not.toMatch(/ms\s*<\s*\d{2,5}\s*\)/);   // 不许出现绝对毫秒阈值
  });

  it('锁3：测量无效时 exit 3（"没验到"不能算通过）', () => {
    expect(PROBE()).toContain('process.exit(3)');
  });
});
