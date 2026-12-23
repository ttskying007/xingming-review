/**
 * B5098 —— **引擎里的 `console.time/timeEnd` 会在生产控制台无条件刷屏**
 *
 * 现场（`src/engine/ai_verification/time_rectification.ts`，定盘/时辰反推）：
 * ```ts
 * console.time('[perf] 时辰反推总计');
 * console.time('[perf] 条文预加载');  … console.timeEnd('[perf] 条文预加载');
 * console.time('[perf] 基础排盘(年月日)'); … console.timeEnd(…);
 * console.time(`[perf] 时辰排盘[${…}时]`); … console.timeEnd(…);   // 12 时辰各一次
 * console.time('[perf] 多系统联合时辰反推'); … console.timeEnd(…);
 * ```
 * `console.time/timeEnd` **没有级别、没有开关**：用户每点一次定盘，浏览器控制台就多出
 * **6 组 `[perf] …: Nms`**（12 时辰那次循环另算）；若在服务端跑，这些行还会灌进 `prod.log`
 * （B5063 实测 `[perf]` 占一天日志的 42.9%）。
 *
 * 仓内已有 **opt-in** 的 `perfSpan`（`xmsy_perf_log='1'` 才输出，默认零开销）——
 * 想量性能的人打开开关即可，普通用户不该看到这些行。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { perfSpan, resetPerfTraceCache } from '../../src/utils/perf_trace.ts';
import { stripComments } from '../../scripts/lib/comment_strip.mjs';

const walk = (dir: string, out: string[] = []) => {
  for (const n of fs.readdirSync(dir)) {
    const p = path.join(dir, n);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(n)) out.push(p);
  }
  return out;
};

describe('B5098 console.time → perfSpan（opt-in）', () => {
  it('锁1：`src/**` 里不再有 `console.time(` / `console.timeEnd(`（剥注释）', () => {
    const bad: string[] = [];
    for (const f of walk('src')) {
      const src = stripComments(fs.readFileSync(f, 'utf8'));
      if (/console\.time(End)?\s*\(/.test(src)) bad.push(f.split(path.sep).join('/'));
    }
    expect(bad, `仍有：${bad.join(', ')}`).toEqual([]);
  });

  it('锁2（行为·默认静默）：未开开关时 `perfSpan` 一次也不打印', () => {
    resetPerfTraceCache();
    const spy = vi.spyOn(console, 'info').mockImplementation(() => {});
    try {
      const end = perfSpan('rectify', '时辰反推总计');
      const ms = end();
      expect(ms).toBe(0);            // 未开启 ⇒ 零开销（连计时都不做）
      expect(spy).not.toHaveBeenCalled();
    } finally {
      spy.mockRestore();
    }
  });

  it('锁3（行为·开启后有）：`xmsy_perf_log=1` 时按 `[XMSY][perf][scope] label Nms` 输出', () => {
    vi.stubGlobal('localStorage', { getItem: (k: string) => (k === 'xmsy_perf_log' ? '1' : null) });
    resetPerfTraceCache();
    const spy = vi.spyOn(console, 'info').mockImplementation(() => {});
    try {
      const end = perfSpan('rectify', '时辰反推总计');
      end();
      const lines = spy.mock.calls.map((c) => c.map(String).join(' '));
      expect(lines.join('\n')).toContain('[XMSY][perf][rectify]');
      expect(lines.join('\n')).toContain('时辰反推总计');
    } finally {
      spy.mockRestore();
      vi.unstubAllGlobals();
      resetPerfTraceCache();
    }
  });

  it('锁4（接线）：5 组计时都变成 `perfSpan` + 结束调用（防回退到 console.time）', () => {
    const src = stripComments(fs.readFileSync('src/engine/ai_verification/time_rectification.ts', 'utf8'));
    expect(src).toContain("perfSpan('rectify', '时辰反推总计')");
    expect(src).toContain("perfSpan('rectify', '条文预加载')");
    expect(src).toContain("perfSpan('rectify', '基础排盘(年月日)')");
    expect(src).toContain("perfSpan('rectify', `时辰排盘[");
    expect(src).toContain("perfSpan('rectify', '多系统联合时辰反推')");
    // 每组都必须有对应的结束调用
    expect(src).toContain('endTotal();');
    expect(src).toContain('endPreload();');
    expect(src).toContain('endBase();');
    expect(src).toContain('endHour();');
    expect(src).toContain('endMulti();');
    // 反证：旧写法不许复活
    expect(src).not.toMatch(/console\.time(End)?\s*\(/);
  });
});
