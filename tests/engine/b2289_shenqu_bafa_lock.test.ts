/**
 * B2289 锁：渊海子平《神趣八法》语证实装
 * 语料：docs/gj/txt/yuanhai_ziping.txt @25612+
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessShenQuBaFa } from '../../src/engine/bazi/bazi_shenqu_bafa';

describe('B2289 神趣八法', () => {
  it('r1 类象：甲日支全寅卯辰', () => {
    const ns = assessShenQuBaFa([
      { gan: '甲', zhi: '寅' }, { gan: '乙', zhi: '卯' },
      { gan: '甲', zhi: '辰' }, { gan: '丙', zhi: '子' },
    ]);
    const hit = ns.find((n) => n.fa === '类象');
    expect(hit?.quote).toBe('类象者乃天地一类也');
    expect(hit?.verdict).toContain('夺东方一片秀气');
  });
  it('r2 属象：甲日支寅卯未全', () => {
    const ns = assessShenQuBaFa([
      { gan: '甲', zhi: '寅' }, { gan: '乙', zhi: '卯' },
      { gan: '甲', zhi: '未' }, { gan: '戊', zhi: '子' },
    ]);
    expect(ns.find((n) => n.fa === '属象')?.quote).toBe('属象者乃天干甲乙木地支寅卯未全者是也');
  });
  it('r3 从象：乙日无根支全申酉戌→从金；从火喜旺运', () => {
    const cong = assessShenQuBaFa([
      { gan: '庚', zhi: '申' }, { gan: '丁', zhi: '酉' },
      { gan: '乙', zhi: '酉' }, { gan: '辛', zhi: '戌' },
    ]).find((n) => n.fa === '从象（从金）');
    expect(cong?.verdict).toContain('鬼生旺运皆吉');
    const hu = assessShenQuBaFa([
      { gan: '庚', zhi: '巳' }, { gan: '丁', zhi: '午' },
      { gan: '乙', zhi: '巳' }, { gan: '辛', zhi: '午' },
    ]).find((n) => n.fa === '从象（从火）');
    expect(hu?.quote).toContain('其从火者大旺运吉死绝地凶');
  });
  it('r4 化象：甲日辰月见己→化土；两甲争合破格', () => {
    const hua = assessShenQuBaFa([
      { gan: '戊', zhi: '辰' }, { gan: '己', zhi: '丑' },
      { gan: '庚', zhi: '戌' }, { gan: '甲', zhi: '戌' },
    ]).find((n) => n.fa === '化象（甲己化土）');
    expect(hua?.quote).toContain('谓之甲己化土喜行火运');
    const zheng = assessShenQuBaFa([
      { gan: '甲', zhi: '辰' }, { gan: '己', zhi: '丑' },
      { gan: '庚', zhi: '戌' }, { gan: '甲', zhi: '戌' },
    ]).find((n) => n.fa === '化象（甲己化土）');
    expect(zheng?.verdict).toContain('争合');
  });
  it('r5 照象：丙日巳午未+时卯；壬日申子辰+时金', () => {
    const mh = assessShenQuBaFa([
      { gan: '甲', zhi: '午' }, { gan: '戊', zhi: '未' },
      { gan: '丙', zhi: '巳' }, { gan: '丙', zhi: '卯' },
    ]).find((n) => n.fa === '照象（木火相照）');
    expect(mh?.quote).toBe('照象者如丙日巳午未年月日遇时上一位卯木谓之木火相照甚吉如壬癸日申子辰全属象者遇时上一位金谓之金水相照大吉年干有照者亦吉也');
    const js = assessShenQuBaFa([
      { gan: '壬', zhi: '申' }, { gan: '壬', zhi: '子' },
      { gan: '壬', zhi: '辰' }, { gan: '庚', zhi: '酉' },
    ]).find((n) => n.fa === '照象（金水相照）');
    expect(js?.verdict).toContain('金水相照大吉');
  });
  it('r6 鬼象：秋月甲日支全申酉戌', () => {
    const ns = assessShenQuBaFa([
      { gan: '癸', zhi: '申' }, { gan: '庚', zhi: '酉' },
      { gan: '甲', zhi: '戌' }, { gan: '甲', zhi: '申' },
    ]);
    const hit = ns.find((n) => n.fa === '鬼象');
    expect(hit?.quote).toBe('鬼象者乃秋月生甲乙日地支四位纯金谓之鬼象只要鬼生旺运皆吉怕见至死绝之乡而又身旺则不吉');
    expect(ns.find((n) => n.fa === '从象（从金）')).toBeTruthy();
  });
  it('r7 伏象：寅午戌全+午月+壬日+干无丁+支无亥子', () => {
    const hit = assessShenQuBaFa([
      { gan: '壬', zhi: '寅' }, { gan: '丙', zhi: '午' },
      { gan: '壬', zhi: '午' }, { gan: '庚', zhi: '戌' },
    ]).find((n) => n.fa === '伏象');
    expect(hit?.verdict).toContain('取午中丁火合壬而伏');
  });
  it('r8 诚实不装返象+接线', () => {
    expect(readFileSync('src/engine/bazi/bazi_shenqu_bafa.ts', 'utf-8')).toContain('返象诚实不装');
    const rep = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(rep).toContain('assessShenQuBaFa');
    expect(rep).toContain('神趣八法');
  });
  it('r9 台账 B2289（八百四十四）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2289（八百四十四');
  });
});
