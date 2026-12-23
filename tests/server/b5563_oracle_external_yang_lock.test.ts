/** B5563 —— 首个阳宅外部金标准（fengshui.skill 八宅游年，MIT） */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const DIR = 'tests/fixtures/oracle_yang';
const run = (dir: string) => execFileSync(process.execPath, ['scripts/oracle/compare_yang.mjs', '--dir', dir, '--json'], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });

describe('B5563 阳宅外部金标准', () => {
  it('① 坐酉向卯 / 1988-05-01 男：宅卦/命卦/游年八星全一致', () => {
    const j = JSON.parse(run(DIR));
    expect(j.summary.match).toBe(8);
    expect(j.results.every((r: any) => r.diffs.length === 0)).toBe(true);
  });
  it('② 改错一颗游年星 → implementation_diff', () => {
    const src = JSON.parse(fs.readFileSync(path.join(DIR, 'cases.json'), 'utf8'));
    src[0].expect.schools.bazhai['chart.stars']['西北'] = '天医';
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'yangcase-'));
    try {
      fs.writeFileSync(path.join(tmp, 'cases.json'), JSON.stringify(src));
      const j = JSON.parse(run(tmp));
      expect(j.summary.implementation_diff).toBe(1);
      expect(j.results[0].diffs[0].field).toBe('schools.bazhai.chart.stars');
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  });
});
