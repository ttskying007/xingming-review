/**
 * B5195 —— **守卫放错位置 = 没放**：`vi.unstubAllGlobals()` 必须在**取真 fetch 之前**。
 *
 * 现场（B5194 之后复查）：全仓 6 个文件在**模块加载时**执行 `const realFetch = globalThis.fetch;`，
 * 其中 **5 个**只有 `afterEach(() => { … vi.unstubAllGlobals(); })` ——
 * 那对"加载时取全局"**完全无效**（afterEach 跑在用例之后，捕获早就发生了）。
 * ⇒ 它们仍可能抓到同 worker 里别的文件留下的 stub（B5193 在 `b4359` 定位到的根因）。
 *
 * 本锁是**结构判据**：凡"模块级捕获 fetch"，前一行必须是 `vi.unstubAllGlobals();`。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

/** 递归收集 tests/ 下的 .ts */
function walk(dir: string, out: string[] = []): string[] {
  for (const n of fs.readdirSync(dir)) {
    const p = path.join(dir, n);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (n.endsWith('.ts')) out.push(p);
  }
  return out;
}

const CAPTURE = 'const realFetch = globalThis.fetch;';

describe('B5195 取真 fetch 前的守卫顺序', () => {
  it('① 每个模块级捕获的前一行都是 vi.unstubAllGlobals();（行首锚定，避免注释命中）', () => {
    const files = walk('tests');
    const bad: string[] = [];
    for (const f of files) {
      const lines = fs.readFileSync(f, 'utf8').split('\n');
      lines.forEach((l, i) => {
        if (l.trim() !== CAPTURE) return;                 // 只认**整行就是**捕获（注释/字符串不算）
        // 允许行尾注释：判「语句在场」，不判「一字不差」
        const prev = (lines[i - 1] ?? '').split('//')[0].trim();
        if (prev !== 'vi.unstubAllGlobals();') bad.push(f.split(String.fromCharCode(92)).join('/') + ':' + (i + 1) + '（前一行是「' + prev.slice(0, 40) + '」）');
      });
    }
    expect(bad, `这些捕获前没有守卫：\n${bad.join('\n')}`).toEqual([]);
  });

  it('② 覆盖面下限：至少 5 个文件有这种捕获（否则本锁是空转）', () => {
    const hits = walk('tests').filter((f) => fs.readFileSync(f, 'utf8').split('\n').some((l) => l.trim() === CAPTURE));
    expect(hits.length).toBeGreaterThanOrEqual(5);
  });

  it('③ 反证·`afterEach` 里的 unstub 不能替代前面的守卫', () => {
    const f = 'tests/engine/b1412_yin_network_cache.test.ts';
    const lines = fs.readFileSync(f, 'utf8').split('\n');
    const iCap = lines.findIndex((l) => l.trim() === CAPTURE);
    expect(lines[iCap - 1].trim()).toBe('vi.unstubAllGlobals();');
    // 同时 afterEach 里那个仍然在（清理另一侧）
    expect(fs.readFileSync(f, 'utf8')).toContain('vi.unstubAllGlobals();');
  });
});
