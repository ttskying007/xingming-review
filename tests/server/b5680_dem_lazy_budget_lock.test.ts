/**
 * B5680（复审 PERF-01）—— dem_proxy 的预算必须是**惰性**的：
 * 预算耗尽时不再构造请求（旧 `bounded(getImageCached(...))` 已发出去才等）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const SRC = readFileSync('server/routes/dem_proxy.ts', 'utf8');

describe('B5680 · dem_proxy 惰性预算', () => {
  it('使用 withDeadlineFactory，且包裹工厂而非已构造 Promise', () => {
    expect(SRC).toContain('withDeadlineFactory');
    expect(SRC).toContain('boundedLazy(() => getImageCached(');
    expect(SRC).toContain('boundedLazy(() => getTiffObjectCached(');
  });

  it('反证：旧的 `bounded(getImageCached(` 形式必须消失（注释里的历史说明不算）', () => {
    // 只去掉注释行：本文件 doc 注释里保留旧写法作反例说明
    const code = SRC.split('\n').filter((l) => {
      const t = l.trim();
      return !(t.startsWith('*') || t.startsWith('/*') || t.startsWith('//'));
    }).join('\n');
    expect(code).not.toMatch(/bounded\(\s*getImageCached\(/);
    expect(code).not.toMatch(/bounded\(\s*getTiffObjectCached\(/);
  });

  it('预算来源仍是请求剩余时间（不是常量）', () => {
    expect(SRC).toContain('deadlineLeft()');
    expect(SRC).toContain('requestDeadline - Date.now()');
  });
});
