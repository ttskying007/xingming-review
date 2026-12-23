/** B5533 —— 阳宅对拍 oracle：只读、分类、缺目录退出 2 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { analyzeYangHouse } from '../../src/engine/fengshui/yang/index';

const INPUT = { sitting: 180, facing: 0 } as any;
const run = (dir: string, extra: string[] = []) =>
  execFileSync(process.execPath, ['scripts/oracle/compare_yang.mjs', '--dir', dir, '--json', ...extra], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });

describe('B5533 阳宅对拍 oracle', () => {
  it('① 全字段一致 → match', () => {
    const report = analyzeYangHouse(INPUT);
    const bazhai = report.results.find((r) => r.school === 'bazhai')!;
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yangoracle-'));
    try {
      fs.writeFileSync(path.join(dir, 'cases.json'), JSON.stringify([{
        id: 'c1', input: INPUT,
        expect: { overallScore: report.overallScore, schools: { bazhai: { mingGua: bazhai.details.mingGua } } },
      }]));
      const j = JSON.parse(run(dir));
      expect(j.summary.match).toBe(1);
      expect(j.results[0].diffs).toEqual([]);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });
  it('② 值不同 → implementation_diff；缺字段 → oracle_missing', () => {
    const report = analyzeYangHouse(INPUT);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yangoracle-'));
    try {
      fs.writeFileSync(path.join(dir, 'cases.json'), JSON.stringify([
        { id: 'diff', input: INPUT, expect: { overallScore: report.overallScore, schools: { bazhai: { mingGua: '故意错' } } } },
        { id: 'miss', input: INPUT, expect: {} },
      ]));
      const j = JSON.parse(run(dir));
      expect(j.summary.implementation_diff).toBe(1);
      expect(j.summary.oracle_missing).toBe(1);
      expect(j.results.find((r: any) => r.id === 'diff').diffs[0].field).toBe('schools.bazhai.mingGua');
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });
  it('③ 缺 --dir 退出 2', () => {
    let code = 0;
    try { execFileSync(process.execPath, ['scripts/oracle/compare_yang.mjs'], { stdio: 'pipe' }); }
    catch (e: any) { code = e.status; }
    expect(code).toBe(2);
  });
});
