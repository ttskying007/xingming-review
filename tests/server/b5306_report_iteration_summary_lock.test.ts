/**
 * B5306 —— 报告体系迭代总结（B5275–B5305）必须与当前基线/待裁定一致
 *
 * 这段 31 批没有交接文档：新会话只能从 1.7 万行台账里捞。本锁保证总结页里的
 * **基线数字 / 两个待裁定入口 / 关键判据命令** 不腐化（改了基线就改这里）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const DOC = 'docs/报告体系迭代总结_20261130.md';
const LEDGER = 'docs/问题发现台账.md';

describe('B5306 报告迭代总结', () => {
  it('① 总结页存在且覆盖 B5275–B5316 的关键结论', () => {
    const s = fs.readFileSync(DOC, 'utf8');
    for (const k of [
      'B5275–B5316',
      '大定数从未接进百年批算/交叉验证',
      '八门/八神',
      '神煞章恒「未生成」',
      '目录顺序与正文不一致',
      '报告模式打印白纸浅字',
      'preflight（--skip-build）',
      '18,334',
      '992',
      '3,399',
      '657',
    ]) expect(s, k).toContain(k);
  });

  it('② 两个待裁定入口都在（页数承诺 / 事件应期是否默认进导出）', () => {
    const s = fs.readFileSync(DOC, 'utf8');
    expect(s).toContain('docs/待裁定_报告页数承诺_20261129.md');
    expect(s).toContain('ml_events');
    expect(fs.existsSync('docs/待裁定_报告页数承诺_20261129.md')).toBe(true);
  });

  it('③ 台账有 B5306 条目指向本页（不是孤儿）', () => {
    const l = fs.readFileSync(LEDGER, 'utf8');
    expect(l).toContain('报告体系迭代总结_20261130.md');
  });
});
