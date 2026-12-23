/** B5545 —— oracle 对拍说明：契约/许可/knownDifference/边界必须可查 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const doc = fs.readFileSync('docs/oracle对拍说明_20261205.md', 'utf8');

describe('B5545 oracle 对拍说明', () => {
  it('① 三套命令与 case 契约都在', () => {
    for (const k of ['audit:oracle-ziwei', 'audit:oracle-yang', 'audit:oracle-zeri', 'audit:oracle-ziwei-geometry']) {
      expect(doc).toContain(k);
    }
    expect(doc).toContain('input.solar');
    expect(doc).toContain('hourScores');
    expect(doc).toContain('overallScore');
  });
  it('② 结果语义与边界写清', () => {
    for (const k of ['match', 'oracle_missing', 'caliber_mismatch', 'implementation_diff', 'knownDifferences', 'staleRepresentatives']) {
      expect(doc).toContain(k);
    }
    expect(doc).toContain('用本仓结果生成 expect 只能验证比较器');
    expect(doc).toContain('NC 不得进入商用产物');
  });
  it('③ 外部 case 必须带 attribution', () => {
    const cases = JSON.parse(fs.readFileSync('tests/fixtures/oracle_ziwei/cases.json', 'utf8'));
    for (const c of cases) {
      expect(String(c.attribution ?? ''), `${c.id} 缺 attribution`).toMatch(/MIT|PD|CC BY/);
    }
  });
});
