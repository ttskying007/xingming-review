/** B5568 —— 阳宅外部金标准扩到 4 例（八宅 + 8运/9运兼向/艮坤飞星） */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';

const out = execFileSync(process.execPath, ['scripts/oracle/compare_yang.mjs', '--dir', 'tests/fixtures/oracle_yang', '--json'], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
const j = JSON.parse(out);

describe('B5568 阳宅飞星外部例', () => {
  it('① 4 例全部 match', () => {
    expect(j.cases).toBe(8);
    expect(j.summary.match).toBe(8);
    expect(j.results.every((r: any) => r.diffs.length === 0 && r.missing.length === 0)).toBe(true);
  });
  it('② 兼向 7°（9运）与艮坤（8运）都在', () => {
    const ids = j.results.map((r: any) => r.id);
    expect(ids).toContain('fengshui-skill-golden-feixing-9jian');
    expect(ids).toContain('fengshui-skill-golden-feixing-genkun');
  });
});
