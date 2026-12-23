/**
 * B2187 锁：晦气煞·干支双合（命海全编卷五语证）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { analyzeTaisui } from '../../src/engine/bazi/bazi_taisui.ts';

describe('B2187 晦气煞干支双合', () => {
  it('1.1 甲子日+己丑流年→双合命中(-16)', () => {
    const r = analyzeTaisui({ gan: '甲', zhi: '子' } as any, '己丑', '丙寅');
    const n = r.rules.find((x) => x.name.includes('晦气煞'))!;
    expect(n.severity).toBe(-16);
    expect(n.effect).toBe('凶');
  });
  it('1.2 甲子日+己巳流年（干合无支合）→不触发双合', () => {
    const r = analyzeTaisui({ gan: '甲', zhi: '子' } as any, '己巳', '丙寅');
    expect(r.rules.find((x) => x.name.includes('干支双合'))).toBeUndefined();
    expect(r.rules.find((x) => x.name === '晦气合')).toBeDefined(); // 干合仍在
  });
  it('1.3 丙寅日+辛亥流年→双合命中', () => {
    const r = analyzeTaisui({ gan: '丙', zhi: '寅' } as any, '辛亥', '壬子');
    expect(r.rules.find((x) => x.name.includes('干支双合'))).toBeDefined();
  });
  it('1.4 干净盘零命中', () => {
    const r = analyzeTaisui({ gan: '戊', zhi: '午' } as any, '庚申', '甲寅');
    expect(r.rules.find((x) => x.name.includes('晦气'))).toBeUndefined();
  });
  it('1.5 引语与语源存续', () => {
    expect(readFileSync('src/engine/bazi/bazi_taisui.ts', 'utf-8')).toContain('名为晦气煞也，亦主破财凶');
    expect(readFileSync('src/engine/bazi/bazi_taisui.ts', 'utf-8')).toContain('ruleHuiQiShuanghe');
  });
  it('2.1 台账 B2187（七百四十二）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2187（七百四十二');
  });
});
