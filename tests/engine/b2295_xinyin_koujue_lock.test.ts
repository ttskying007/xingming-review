/**
 * B2295 锁：渊海子平《心印口诀》语证实装
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessXinyinKoujue } from '../../src/engine/bazi/bazi_xinyin_koujue';

describe('B2295 心印口诀', () => {
  it('r1 双顶（双丙）', () => {
    const hit = assessXinyinKoujue({ wsTotal: 60, dayGan: '甲',
      pillars: [
        { gan: '丙', zhi: '寅' }, { gan: '丙', zhi: '午' },
        { gan: '甲', zhi: '辰' }, { gan: '庚', zhi: '午' },
      ] }).find((n) => n.verse === '双顶');
    expect(hit?.quote).toBe('只可言八字有双丙丁者是也');
  });
  it('r2 麻面疤痕（木多剋土）', () => {
    const hit = assessXinyinKoujue({ wsTotal: 70, dayGan: '甲',
      pillars: [
        { gan: '甲', zhi: '寅' }, { gan: '乙', zhi: '卯' },
        { gan: '甲', zhi: '辰' }, { gan: '戊', zhi: '辰' },
      ] }).find((n) => n.verse === '麻面疤痕');
    expect(hit?.quote).toBe('是戊己被甲乙剋之不然面主有疤痕');
  });
  it('r3 印多母众', () => {
    const hit = assessXinyinKoujue({ wsTotal: 40, dayGan: '甲',
      pillars: [
        { gan: '癸', zhi: '亥' }, { gan: '壬', zhi: '子' },
        { gan: '甲', zhi: '卯' }, { gan: '癸', zhi: '亥' },
      ] }).find((n) => n.verse === '印多母众');
    expect(hit?.quote).toBe('印綬多母众或食众乳或寄养外人家');
  });
  it('r4 火入水乡血疾', () => {
    const hit = assessXinyinKoujue({ wsTotal: 40, dayGan: '丙',
      pillars: [
        { gan: '壬', zhi: '子' }, { gan: '癸', zhi: '亥' },
        { gan: '丙', zhi: '子' }, { gan: '庚', zhi: '亥' },
      ] }).find((n) => n.verse === '火入水乡');
    expect(hit?.quote).toBe('火入水乡主血疾');
  });
  it('r5 壬癸引归寅卯 + 水盛多智', () => {
    const ns = assessXinyinKoujue({ wsTotal: 65, dayGan: '壬',
      pillars: [
        { gan: '壬', zhi: '子' }, { gan: '癸', zhi: '亥' },
        { gan: '壬', zhi: '寅' }, { gan: '壬', zhi: '卯' },
      ] });
    expect(ns.find((n) => n.verse === '水归寅卯')?.quote).toBe('壬癸引归寅卯主阳不兴');
    expect(ns.find((n) => n.verse === '水盛多智')?.quote).toBe('壬癸之水盛者聪明多智');
  });
  it('r6 四长生聪明妻（日支申）', () => {
    const hit = assessXinyinKoujue({ wsTotal: 60, dayGan: '甲',
      pillars: [
        { gan: '己', zhi: '巳' }, { gan: '戊', zhi: '辰' },
        { gan: '甲', zhi: '申' }, { gan: '庚', zhi: '午' },
      ] }).find((n) => n.verse === '四长生妻');
    expect(hit?.quote).toBe('寅申巳亥乃四长生必得聪明妻');
  });
  it('r7 妻星败地（语料自例：酉年咸池午，癸日财坐午）', () => {
    const hit = assessXinyinKoujue({ wsTotal: 50, dayGan: '癸',
      pillars: [
        { gan: '己', zhi: '酉' }, { gan: '庚', zhi: '午' },
        { gan: '癸', zhi: '酉' }, { gan: '丁', zhi: '丑' },
      ] }).find((n) => n.verse === '妻星败地');
    expect(hit?.quote).toBe('妻星入败地主妻不正');
  });
  it('r8 时上见财', () => {
    const hit = assessXinyinKoujue({ wsTotal: 60, dayGan: '甲',
      pillars: [
        { gan: '己', zhi: '巳' }, { gan: '戊', zhi: '辰' },
        { gan: '甲', zhi: '寅' }, { gan: '己', zhi: '巳' },
      ] }).find((n) => n.verse === '时上见财');
    expect(hit?.quote).toBe('时上见财者必须入舍');
  });
  it('r9 因妻发官（日支藏官无冲）/因妻致祸（藏杀无制）', () => {
    const fa = assessXinyinKoujue({ wsTotal: 60, dayGan: '甲',
      pillars: [
        { gan: '辛', zhi: '未' }, { gan: '己', zhi: '巳' },
        { gan: '甲', zhi: '酉' }, { gan: '癸', zhi: '酉' },
      ] }).find((n) => n.verse === '因妻发官');
    expect(fa?.quote).toBe('支中有官无刑破者因妻发官');
    const huo = assessXinyinKoujue({ wsTotal: 70, dayGan: '甲',
      pillars: [
        { gan: '庚', zhi: '申' }, { gan: '戊', zhi: '子' },
        { gan: '甲', zhi: '申' }, { gan: '庚', zhi: '申' },
      ] }).find((n) => n.verse === '因妻致祸');
    expect(huo?.quote).toBe('支中有杀无制因妻致祸');
  });
  it('r10 接线+诚实不装注记', () => {
    const eng = readFileSync('src/engine/bazi/bazi_xinyin_koujue.ts', 'utf-8');
    expect(eng).toContain('诚实不装（大运/流年依赖）');
    const rep = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(rep).toContain('assessXinyinKoujue');
    expect(rep).toContain('心印口诀');
  });
  it('r11 台账 B2295（八百五十）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2295（八百五十');
  });
});
