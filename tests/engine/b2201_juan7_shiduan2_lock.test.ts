/**
 * B2201 锁：命海卷七伤官不忌比/羊刃格诗补装
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessShangguanBibi, assessYangrenShi, assessJuan7Shiduan } from '../../src/engine/bazi/bazi_minghai_juan7_shiduan.ts';

const CH = { dayGan: '甲', monthZhi: '午', yearGan: '甲', monthGan: '丁', hourGan: '丙', yearZhi: '子', dayZhi: '辰', hourZhi: '寅' };

describe('B2201 卷七伤官/羊刃诗', () => {
  it('1.1 伤官格+透比肩', () => {
    expect(assessShangguanBibi(CH)?.detail).toContain('透比肩甲');
  });
  it('1.2 七煞无根附加句', () => {
    const r = assessShangguanBibi({ ...CH, dayGan: '壬', monthZhi: '卯', yearGan: '戊', monthGan: '癸', hourGan: '辛', yearZhi: '子', dayZhi: '亥', hourZhi: '酉' });
    expect(r?.detail).toContain('無根理亦同');
  });
  it('1.3 七煞有根不附加', () => {
    const r = assessShangguanBibi({ ...CH, dayGan: '壬', monthZhi: '卯', yearGan: '戊', monthGan: '癸', hourGan: '辛', yearZhi: '戌', dayZhi: '亥', hourZhi: '酉' });
    expect(r?.detail).not.toContain('無根理亦同');
  });
  it('1.4 非伤官月令 null', () => {
    expect(assessShangguanBibi({ ...CH, monthZhi: '寅' })).toBeNull();
  });
  it('1.5 羊刃时支+岁月重遇+透劫财', () => {
    const r = assessYangrenShi({ dayGan: '甲', yearZhi: '卯', monthZhi: '子', dayZhi: '辰', hourZhi: '卯', yearGan: '乙', monthGan: '丙', hourGan: '丙' });
    expect(r?.detail).toContain('岁月重遇刃');
    expect(r?.detail).toContain('透劫财乙');
  });
  it('1.6 非刃时支 null', () => {
    expect(assessYangrenShi({ dayGan: '甲', yearZhi: '子', monthZhi: '子', dayZhi: '辰', hourZhi: '午', yearGan: '乙', monthGan: '丙', hourGan: '丙' })).toBeNull();
  });
  it('1.7 原四组函数不受影响（金神/魁罡仍命中）', () => {
    const r = assessJuan7Shiduan({ dayGan: '庚', dayZhi: '戌', monthZhi: '寅', hourGZ: '癸酉', yearGan: '甲', monthGan: '丙', hourGan: '癸' });
    expect(r.length).toBe(2);
  });
  it('2.1 接线+台账落账', () => {
    expect(readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8')).toContain('assessShangguanBibi');
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2201（七百五十六');
  });
});
