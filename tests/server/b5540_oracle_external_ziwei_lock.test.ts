/** B5540 —— 首个真实外部对拍 case（ziwei-doushu MIT 金标准 1988-10-08 未时） */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const DIR = 'tests/fixtures/oracle_ziwei';
const run = (dir: string) =>
  execFileSync(process.execPath, ['scripts/oracle/compare_ziwei.mjs', '--dir', dir, '--json'], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });

describe('B5540 外部紫微金标准', () => {
  it('① 公历 1988-10-08 未时 → 本仓与外部一致（match）', () => {
    const j = JSON.parse(run(DIR));
    expect(j.summary.match).toBe(3);
    expect(j.results.every((r: any) => r.diffs.length === 0)).toBe(true);
    // 已登记的口径差异：外部「岁破」vs 本仓「大耗」（同宫），本 case 不断言
    const cases = JSON.parse(fs.readFileSync(path.join(DIR, 'cases.json'), 'utf8'));
    expect(cases[2].knownDifference).toContain('岁破');
  });
  it('② 把贪狼改到非父母宫 → implementation_diff', () => {
    const src = JSON.parse(fs.readFileSync(path.join(DIR, 'cases.json'), 'utf8'));
    src[0].expect.starPalaces['贪狼'] = '命宫';
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ziweicase-'));
    try {
      fs.writeFileSync(path.join(tmp, 'cases.json'), JSON.stringify(src));
      const j = JSON.parse(run(tmp));
      expect(j.summary.implementation_diff).toBe(1);
      expect(j.results[0].diffs[0].field).toBe('starPalaces.贪狼');
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  });
});
