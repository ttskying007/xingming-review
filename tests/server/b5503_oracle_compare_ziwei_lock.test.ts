/** B5503 —— 紫微对拍 oracle：只读、分类、缺目录退出 2 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';

const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const input = { lunarYear: 1990, lunarMonth: 1, lunarDay: 1, hour: 0, yearGan: '庚', yearZhi: '午', gender: 'male' as const };

const run = (dir: string, extra: string[] = []) =>
  execFileSync(process.execPath, ['scripts/oracle/compare_ziwei.mjs', '--dir', dir, '--json', ...extra], { encoding: 'utf8' });

describe('B5503 紫微对拍 oracle', () => {
  it('① 全字段一致 → match', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zworacle-'));
    try {
      const chart = calculateZiweiChart(input);
      const branch = ZHI[chart.mingGong];
      const cases = [{
        id: 'c1',
        input,
        expect: {
          mingGong: branch,
          sihua: chart.sihua,
          mainStars: { [branch]: chart.palaces[chart.mingGong].mainStars },
        },
      }];
      fs.writeFileSync(path.join(dir, 'cases.json'), JSON.stringify(cases));
      const j = JSON.parse(run(dir));
      expect(j.cases).toBe(1);
      expect(j.summary.match).toBe(1);
      expect(j.results[0].diffs).toEqual([]);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });

  it('② 同口径结果不同 → implementation_diff；缺字段 → oracle_missing', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zworacle-'));
    try {
      const chart = calculateZiweiChart(input);
      const base = {
        id: 'c1', input,
        expect: { mingGong: ZHI[chart.mingGong], sihua: { ...chart.sihua } },
      };
      fs.writeFileSync(path.join(dir, 'cases.json'), JSON.stringify([
        { ...base, id: 'diff', expect: { ...base.expect, sihua: { ...chart.sihua, lu: '故意错' } } },
        { id: 'miss', input, expect: { sihua: chart.sihua } },
      ]));
      const j = JSON.parse(run(dir));
      expect(j.summary.implementation_diff).toBe(1);
      expect(j.summary.oracle_missing).toBe(1);
      expect(j.results.find((r: any) => r.id === 'diff').diffs[0].field).toBe('sihua.lu');
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });

  it('③ 缺 --dir 退出 2（不静默成功）', () => {
    let code = 0;
    try { execFileSync(process.execPath, ['scripts/oracle/compare_ziwei.mjs'], { stdio: 'pipe' }); }
    catch (e: any) { code = e.status; }
    expect(code).toBe(2);
  });
});
