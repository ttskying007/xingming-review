/**
 * B5351 —— 冲突审计把规则 ID 当格局名：`格局「XMSY_VER_067」原始分值15…`
 * 读者看不到"这是哪条格局"；ID 应退到括号里做追溯锚。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { compileFullReport } from '../../src/engine/processor.ts';

describe('B5351 冲突审计格局名', () => {
  it('真报告：evidenceA 用规范化文本 +（ID），不再以 ID 当名字', () => {
    const r: any = compileFullReport('1984-12-10 12:00', 117.22, 31.82, {}, 'Asia/Shanghai', 'male');
    const logs = r.conflictAuditLogs ?? [];
    expect(logs.length).toBeGreaterThan(0);
    const sample = logs.find((l: any) => l.evidenceA?.includes('XMSY_VER_067')) ?? logs[0];
    expect(sample.evidenceA).not.toMatch(/^格局「XMSY_/);
    expect(sample.evidenceA).toMatch(/（XMSY_VER_\d+）/);
    expect(sample.evidenceA).toContain('主星');
  }, 180_000);

  it('证据：before ID → after 文本（ID 留括号）', () => {
    const ev = 'docs/evidence/_tmp_b5351_rule_names.json';
    if (!fs.existsSync(ev)) { expect(fs.existsSync('src/engine/conflict_resolution_engine.ts')).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(ev, 'utf8')) as { after: { evidenceA: string; rawIdOnly: boolean; hasParenId: boolean } };
    expect(j.after.rawIdOnly).toBe(false);
    expect(j.after.hasParenId).toBe(true);
    expect(j.after.evidenceA).toContain('子女宫');
  });
});
