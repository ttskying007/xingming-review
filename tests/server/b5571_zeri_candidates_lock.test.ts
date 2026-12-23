/** B5571 —— 择日候选日集合对拍模式（契约用例，非外部金标准） */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const DIR = 'tests/fixtures/oracle_zeri';
const run = (dir: string) => JSON.parse(execFileSync(process.execPath, ['scripts/oracle/compare_zeri.mjs', '--dir', dir, '--json'], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 }));

describe('B5571 择日候选集合', () => {
  it('① 固定上下文 15 个候选日 → match', () => {
    const j = run(DIR);
    expect(j.summary.match).toBe(1);
    expect(j.results[0].diffs).toEqual([]);
  });
  it('② 改一个日期 → implementation_diff（集合比较能红）', () => {
    const src = JSON.parse(fs.readFileSync(path.join(DIR, 'cases.json'), 'utf8'));
    src[0].expect.candidateDates[0] = '2026-11-30';
    src[0].expect.candidateDates = src[0].expect.candidateDates.filter((d: string, i: number) => i > 0);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'zericase-'));
    try {
      fs.writeFileSync(path.join(tmp, 'cases.json'), JSON.stringify(src));
      const j = run(tmp);
      expect(j.summary.implementation_diff).toBe(1);
      expect(j.results[0].diffs[0].field).toBe('candidateDates');
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  });
});
