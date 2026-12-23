/** B5536 —— 择日简化 oracle：建除/黄道，三态 + 缺目录 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { getJianxing } from '../../src/engine/date_selection/donggong';
import { getDayHuangDao, getHourHuangDao } from '../../src/engine/date_selection/huangdao';
import { scoreHour } from '../../src/engine/date_selection/event_hours';

const INPUT = { monthBranch: '寅', dayBranch: '子', month: 1 };
const run = (dir: string, extra: string[] = []) =>
  execFileSync(process.execPath, ['scripts/oracle/compare_zeri.mjs', '--dir', dir, '--json', ...extra], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });

describe('B5536 择日 oracle', () => {
  it('① 本仓结果 → match', () => {
    const h = getDayHuangDao(1, '子');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zerioracle-'));
    try {
      fs.writeFileSync(path.join(dir, 'cases.json'), JSON.stringify([{
        id: 'c1', input: INPUT,
        expect: {
          jianxing: getJianxing('寅', '子'), huangdaoName: h.name, huangdaoYellow: h.isYellow,
          hours: getHourHuangDao('子').map((x) => ({ hour: x.hour, name: x.name, isYellow: x.isYellow })),
          hourScores: [{ branch: '子', score: scoreHour('甲', '子', '开业').score }],
        },
      }]));
      const j = JSON.parse(run(dir));
      expect(j.summary.match).toBe(1);
      expect(j.results[0].diffs).toEqual([]);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });
  it('② 不一致/缺字段 → diff/missing', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zerioracle-'));
    try {
      fs.writeFileSync(path.join(dir, 'cases.json'), JSON.stringify([
        { id: 'diff', input: INPUT, expect: { jianxing: '故意错' } },
        { id: 'miss', input: INPUT, expect: {} },
      ]));
      const j = JSON.parse(run(dir));
      expect(j.summary.implementation_diff).toBe(1);
      expect(j.summary.oracle_missing).toBe(1);
      expect(j.results.find((r: any) => r.id === 'diff').diffs[0].field).toBe('jianxing');
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });
  it('②c 时辰评分不一致 → diff', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zerioracle-'));
    try {
      fs.writeFileSync(path.join(dir, 'cases.json'), JSON.stringify([
        { id: 's', input: { ...INPUT, dayStem: '甲', eventLabel: '开业' }, expect: { hourScores: [{ branch: '子', score: 9999 }] } },
      ]));
      const j = JSON.parse(run(dir));
      expect(j.summary.implementation_diff).toBe(1);
      expect(j.results[0].diffs[0].field).toBe('hourScores.子.score');
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });

  it('②b 时辰黄道不一致 → diff', () => {
    const hours = getHourHuangDao('子').map((x) => ({ hour: x.hour, name: x.name, isYellow: x.isYellow }));
    hours[0].name = '故意错';
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zerioracle-'));
    try {
      fs.writeFileSync(path.join(dir, 'cases.json'), JSON.stringify([
        { id: 'h', input: INPUT, expect: { hours } },
      ]));
      const j = JSON.parse(run(dir));
      expect(j.summary.implementation_diff).toBe(1);
      expect(j.results[0].diffs[0].field).toBe('hours.子.name');
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });
  it('③ 缺 --dir 退出 2', () => {
    let code = 0;
    try { execFileSync(process.execPath, ['scripts/oracle/compare_zeri.mjs'], { stdio: 'pipe' }); }
    catch (e: any) { code = e.status; }
    expect(code).toBe(2);
  });
});
