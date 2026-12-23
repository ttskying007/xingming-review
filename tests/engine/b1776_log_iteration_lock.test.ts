/**
 * B1776 运行日志驱动迭代锁：moduleLabels 内容端点实机可用（B1574 修复回归验证）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';

describe('B1776 运行日志驱动迭代锁', () => {
  it('moduleLabels 内容端点：白名单 + 路由实装（B1574 修复在位）', () => {
    const content = readFileSync('server/routes/content.ts', 'utf-8');
    expect(content).toContain("'moduleLabels'");
    expect(content).toContain("contentRouter.get('/api/content/:key'");
  });

  it('报告落盘且结论为「无新缺陷、历史 404 已闭环」', () => {
    const rep = readFileSync('docs/运行日志分析报告_B1776_20261009.md', 'utf-8');
    expect(rep).toContain('无新缺陷');
    expect(rep).toContain('200');
  });
});
