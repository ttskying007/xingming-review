/** B5573 —— 八宅命卦按立春计年（1990-01-20 女命应为 1989 巽，旧实现 1990 艮） */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { analyzeYangHouse } from '../../src/engine/fengshui/yang/index';

const mingGua = (o: any) => {
  const r: any = analyzeYangHouse({ sitting: '子', facing: '午', ...o } as any);
  return r.results.find((x: any) => x.school === 'bazhai')?.details?.mingGua;
};

describe('B5573 命卦立春边界', () => {
  it('① 1990-01-20 女 → 巽（按 1989）', () => {
    expect(mingGua({ ownerBirthYear: 1990, ownerBirthMonth: 1, ownerBirthDay: 20, gender: 'female' })).toBe('巽');
  });
  it('② 1990-06-01 女 → 艮；仅年份 1986 男 → 坤', () => {
    expect(mingGua({ ownerBirthYear: 1990, ownerBirthMonth: 6, ownerBirthDay: 1, gender: 'female' })).toBe('艮');
    expect(mingGua({ ownerBirthYear: 1986, gender: 'male' })).toBe('坤');
  });
  it('③ 外部 8 例（八宅/飞星/命卦）全 match', () => {
    const out = execFileSync(process.execPath, ['scripts/oracle/compare_yang.mjs', '--dir', 'tests/fixtures/oracle_yang', '--json'], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
    const j = JSON.parse(out);
    expect(j.cases).toBe(8);
    expect(j.summary.match).toBe(8);
  });
});
