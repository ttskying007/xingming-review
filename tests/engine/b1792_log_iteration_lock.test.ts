/**
 * B1792 日志迭代批锁（⑥）：0924-0926 增量复核——moduleLabels 404=白名单键
 * 未配置（B1615 设计内 + 前端回退），非缺陷；content 白名单在位。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';

describe('B1792 日志迭代锁', () => {
  it('锁1 content 白名单含 moduleLabels（B1574 链健康）+ 未配置 404 短缓存（B1615）', () => {
    const src = readFileSync('server/routes/content.ts', 'utf-8');
    expect(src).toContain("'moduleLabels'");
    expect(src).toContain('max-age=300');
  });
  it('锁2 日志报告落盘', () => {
    expect(readFileSync('docs/运行日志分析报告_B1792_20261009.md', 'utf-8')).toContain('无新缺陷');
  });
});
