/** B5564 —— 玄空入口忽略入住日期 moveInDate（2018 应 8 运，旧实现恒 9 运） */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { analyzeYangHouse } from '../../src/engine/fengshui/yang/index';

describe('B5564 玄空入住日期', () => {
  it('① moveInDate=2018-09-01 → 8 运（不再默认 2024 九运）', () => {
    const r: any = analyzeYangHouse({ sitting: '子', facing: '午', moveInDate: '2018-09-01', ownerBirthYear: 1990, gender: 'male' } as any);
    const x = r.results.find((y: any) => y.school === 'xuankong');
    expect(x?.details?.chart?.period).toBe(8);
    expect(x?.details?.moveInYear).toBe(2018);
  });
  it('② 外部金标准 2 例（八宅 + 8运飞星）全 match', () => {
    const out = execFileSync(process.execPath, ['scripts/oracle/compare_yang.mjs', '--dir', 'tests/fixtures/oracle_yang', '--json'], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
    const j = JSON.parse(out);
    expect(j.summary.match).toBe(8);
    expect(j.results.every((x: any) => x.diffs.length === 0)).toBe(true);
  });
});
