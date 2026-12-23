/**
 * B2283 锁：星平会海卷五·诸吉星类（节度/文星/天厨贵人）
 * 语料：docs/gj/txt/xingping_huihai_j5_jixing_qili.txt
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessJixingGuiren } from '../../src/engine/bazi/bazi_jixing_guiren';

describe('B2283 诸吉星类贵人', () => {
  it('r1 节度贵人：甲见巳', () => {
    const ns = assessJixingGuiren([
      { gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' },
      { gan: '戊', zhi: '巳' }, { gan: '庚', zhi: '午' },
    ], '甲');
    const hit = ns.find((n) => n.sha === '节度贵人');
    expect(hit?.quote).toBe('甲丙戊人入巳乡乙己丁壬在未当庚及壬人逢亥是癸辛遇丑最为良');
  });
  it('r2 文星贵人：丁见丑', () => {
    const ns = assessJixingGuiren([
      { gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' },
      { gan: '戊', zhi: '辰' }, { gan: '庚', zhi: '丑' },
    ], '丁');
    const hit = ns.find((n) => n.sha === '文星贵人');
    expect(hit?.quote).toBe('主文学聪明');
  });
  it('r3 天厨贵人：壬见寅', () => {
    const ns = assessJixingGuiren([
      { gan: '甲', zhi: '子' }, { gan: '壬', zhi: '寅' },
      { gan: '戊', zhi: '辰' }, { gan: '庚', zhi: '午' },
    ], '壬');
    const hit = ns.find((n) => n.sha === '天厨贵人');
    expect(hit?.quote).toBe('此是天厨注天禄令人福慧两优游此主食禄之责乃登科进禄遇之大吉');
  });
  it('r4 不命中：甲不见巳无注', () => {
    const ns = assessJixingGuiren([
      { gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' },
      { gan: '戊', zhi: '辰' }, { gan: '庚', zhi: '午' },
    ], '甲');
    expect(ns).toHaveLength(0);
  });
  it('r5 接线+前批引擎存续', () => {
    const rep = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(rep).toContain('assessJixingGuiren');
    expect(readFileSync('src/engine/bazi/bazi_xiongxing_huihai.ts', 'utf-8')).toContain('assessXiongXingHuihai');
  });
  it('r6 台账 B2283（八百三十八）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2283（八百三十八');
  });
});
