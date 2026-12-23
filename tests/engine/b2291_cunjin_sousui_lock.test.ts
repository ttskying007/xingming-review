/**
 * B2291 锁：渊海子平《寸金搜髓论》语证实装
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessCunjinSousui } from '../../src/engine/bazi/bazi_cunjin_sousui';

const mk = (ws: number) => ({
  wsTotal: ws, dayGan: '甲', yueZhi: '寅',
  pillars: [
    { gan: '庚', zhi: '申' }, { gan: '己', zhi: '丑' },
    { gan: '甲', zhi: '辰' }, { gan: '戊', zhi: '辰' },
  ],
});

describe('B2291 寸金搜髓论', () => {
  it('r1 身旺+财官有气→富贵', () => {
    const hit = assessCunjinSousui(mk(70)).find((n) => n.verse === '身旺财官');
    expect(hit?.quote).toBe('四柱专论其财官身旺财官多富贵');
  });
  it('r2 身旺+财官损→朝求暮讨+喜财官运', () => {
    const ns = assessCunjinSousui({
      wsTotal: 70, dayGan: '甲', yueZhi: '寅',
      pillars: [
        { gan: '甲', zhi: '寅' }, { gan: '甲', zhi: '卯' },
        { gan: '甲', zhi: '寅' }, { gan: '乙', zhi: '卯' },
      ],
    });
    expect(ns.find((n) => n.verse === '身旺财官损')?.quote).toBe('若还身旺财官损只是朝求暮讨儿');
    expect(ns.find((n) => n.verse === '身旺财官弱喜财官运')?.quote).toBe('日主旺而财官弱运入财官名利驰');
  });
  it('r3 财官旺+身弱→运行身旺最奇', () => {
    const hit = assessCunjinSousui({
      wsTotal: 30, dayGan: '甲', yueZhi: '酉',
      pillars: [
        { gan: '辛', zhi: '酉' }, { gan: '己', zhi: '酉' },
        { gan: '甲', zhi: '戌' }, { gan: '己', zhi: '巳' },
      ],
    }).find((n) => n.verse === '财官旺日主弱');
    expect(hit?.quote).toBe('财官旺而日主弱运行身旺最为奇');
  });
  it('r4 日坐财官（辰藏戊乙癸——乙为劫财/戊偏财）', () => {
    const hit = assessCunjinSousui(mk(70)).find((n) => n.verse === '日坐财官');
    expect(hit?.quote).toBe('日主坐下有财官月令相逢贵不难');
  });
  it('r5 官露财藏', () => {
    const hit = assessCunjinSousui({
      wsTotal: 60, dayGan: '甲', yueZhi: '酉',
      pillars: [
        { gan: '辛', zhi: '丑' }, { gan: '癸', zhi: '酉' },
        { gan: '甲', zhi: '辰' }, { gan: '丙', zhi: '子' },
      ],
    }).find((n) => n.verse === '官露财藏');
    expect(hit?.verdict).toContain('恶隐善扬');
  });
  it('r6 官杀重身强+食伤制伏', () => {
    const hit = assessCunjinSousui({
      wsTotal: 70, dayGan: '甲', yueZhi: '酉',
      pillars: [
        { gan: '庚', zhi: '申' }, { gan: '辛', zhi: '酉' },
        { gan: '甲', zhi: '戌' }, { gan: '丙', zhi: '午' },
      ],
    }).find((n) => n.verse === '官杀重身强有制');
    expect(hit?.quote).toBe('官杀太重身更强一逢制伏作贤良');
  });
  it('r7 九夏水济 / 三冬火扶', () => {
    const xia = assessCunjinSousui({
      wsTotal: 60, dayGan: '戊', yueZhi: '午',
      pillars: [
        { gan: '丙', zhi: '午' }, { gan: '己', zhi: '未' },
        { gan: '戊', zhi: '戌' }, { gan: '壬', zhi: '子' },
      ],
    }).find((n) => n.verse === '九夏水济');
    expect(xia?.quote).toBe('身居九夏火土多相逢水济贵中和水火元来要既济管教名利振山河');
    const dong = assessCunjinSousui({
      wsTotal: 40, dayGan: '庚', yueZhi: '子',
      pillars: [
        { gan: '壬', zhi: '子' }, { gan: '壬', zhi: '亥' },
        { gan: '庚', zhi: '辰' }, { gan: '丁', zhi: '丑' },
      ],
    }).find((n) => n.verse === '三冬火扶');
    expect(dong?.quote).toBe('生居三冬水冷金寒得火相扶莫作等閒');
  });
  it('r8 接线+频次口径诚实标注', () => {
    const eng = readFileSync('src/engine/bazi/bazi_cunjin_sousui.ts', 'utf-8');
    expect(eng).toContain('频次口径');
    const rep = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(rep).toContain('assessCunjinSousui');
    expect(rep).toContain('寸金搜髓');
  });
  it('r9 台账 B2291（八百四十六）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2291（八百四十六');
  });
});
