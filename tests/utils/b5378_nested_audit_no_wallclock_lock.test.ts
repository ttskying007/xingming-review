/**
 * B5378 —— 嵌套字段审计脚本把「运行当天」写进 tracked 文档标题：
 * 每跑一次 `audit_nested_field_consumption`（preflight/测试都会跑）就多一个脏文件。
 * B5311 已在 zeroish 审计修过同款；本批修这一个。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B5378 嵌套字段审计不写墙钟', () => {
  it('① 脚本标题不含 new Date() 日期，且写明刻意不写', () => {
    const s = fs.readFileSync('scripts/audit_nested_field_consumption.mjs', 'utf8');
    expect(s).toContain('`# 嵌套字段读者审计`');
    expect(s).toContain('刻意不写墙钟');
    expect(s).not.toMatch(/# 嵌套字段读者审计（\$\{new Date/);
  });

  it('② tracked 文档标题是固定文案（无 2026-xx-xx 日期）', () => {
    const md = fs.readFileSync('docs/嵌套字段读者审计_20261117.md', 'utf8');
    expect(md.split(/\r?\n/)[0]).toBe('# 嵌套字段读者审计');
    expect(md).toContain('刻意不写墙钟');
  });
});
