/** B5379 —— 全体系规则覆盖度审计把日期写进 tracked 报告（B5378 同族） */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B5379 规则覆盖度报告不写墙钟', () => {
  it('① 脚本生成行不含 new Date()', () => {
    const s = fs.readFileSync('scripts/audit_rules_coverage.ts', 'utf8');
    expect(s).not.toMatch(/生成：\$\{new Date/);
    expect(s).toContain('脚本不写墙钟');
  });

  it('② tracked 报告首段固定文案', () => {
    const md = fs.readFileSync('docs/全体系规则覆盖度审计报告.md', 'utf8');
    expect(md).toContain('> 生成：见本次命令输出（脚本不写墙钟）');
    expect(md).not.toMatch(/> 生成：20\d\d-\d\d-\d\d/);
  });
});
