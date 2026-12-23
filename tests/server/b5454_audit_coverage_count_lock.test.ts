/**
 * B5454 —— 交接文档「审计覆盖面」的 walker 文件数停在 4,040（实测 4,115）
 *
 * 该表是接手者判断“还有哪些面没查”的入口；文件数落后会让分母偏小。
 * 本锁实时跑 audit_test_dir_coverage，要求文档数字与实测一致。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

describe('B5454 审计覆盖面 walker 数', () => {
  it('① 文档 walker 文件数与实时全量相差 ≤1%', () => {
    const out = execFileSync(process.execPath, ['scripts/audit_test_dir_coverage.mjs', '--gate'], { encoding: 'utf8' });
    const m = /全量\s*=\s*([\d,]+)\s*个测试文件/.exec(out);
    expect(m).toBeTruthy();
    const actualNum = Number(m![1].replace(/,/g, ''));
    const doc = fs.readFileSync('docs/审计覆盖面_20261126.md', 'utf8');
    const dm = /walker \*\*([\d,]+) 文件\*\*/.exec(doc);
    expect(dm).toBeTruthy();
    const docNum = Number(dm![1].replace(/,/g, ''));
    // B5457：逐字相等会让每加一个测试文件就红；1% 容差仍能抓住 B5454 的 1.9% 漂移。
    expect(Math.abs(docNum - actualNum) / actualNum).toBeLessThanOrEqual(0.01);
  });
});
