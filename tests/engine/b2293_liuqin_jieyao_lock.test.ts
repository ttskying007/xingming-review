/**
 * B2293 锁：渊海子平《六亲捷要歌》+论六亲语证实装
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessLiuqinJieyao } from '../../src/engine/bazi/bazi_liuqin_jieyao';

describe('B2293 六亲捷要歌', () => {
  it('r1 比肩重叠损严亲+比劫夺财', () => {
    const ns = assessLiuqinJieyao({ wsTotal: 70, dayGan: '甲',
      pillars: [
        { gan: '甲', zhi: '寅' }, { gan: '甲', zhi: '卯' },
        { gan: '甲', zhi: '寅' }, { gan: '乙', zhi: '卯' },
      ] });
    expect(ns.find((n) => n.verse === '比肩重叠')?.quote).toBe('分禄须伤主馈人比肩重叠损严亲');
    expect(ns.find((n) => n.verse === '比劫夺财')?.quote).toBe('甲乙寅卯既多则兄弟姊妹夺财不和争斗是非');
  });
  it('r2 偏财被劫剋父（比劫多+偏财少）', () => {
    const hit = assessLiuqinJieyao({ wsTotal: 70, dayGan: '甲',
      pillars: [
        { gan: '甲', zhi: '子' }, { gan: '甲', zhi: '亥' },
        { gan: '甲', zhi: '卯' }, { gan: '乙', zhi: '丑' },
      ] }).find((n) => n.verse === '偏财被劫');
    expect(hit?.quote).toBe('或临死绝冲刑之地主剋父也不然主离异不睦或疾病残伤');
  });
  it('r3 财多剋印剋母', () => {
    const hit = assessLiuqinJieyao({ wsTotal: 30, dayGan: '甲',
      pillars: [
        { gan: '己', zhi: '未' }, { gan: '戊', zhi: '辰' },
        { gan: '甲', zhi: '戌' }, { gan: '己', zhi: '巳' },
      ] }).find((n) => n.verse === '财多剋印');
    expect(hit?.quote).toBe('遇己丑未主剋母');
  });
  it('r4 印旺母寿', () => {
    const hit = assessLiuqinJieyao({ wsTotal: 40, dayGan: '甲',
      pillars: [
        { gan: '癸', zhi: '亥' }, { gan: '壬', zhi: '子' },
        { gan: '甲', zhi: '卯' }, { gan: '癸', zhi: '亥' },
      ] }).find((n) => n.verse === '印旺母寿');
    expect(hit?.quote).toBe('如印长生主母慈淑寿长益和子母');
  });
  it('r5 坐下财官妻内助（寅藏戊偏财）', () => {
    const hit = assessLiuqinJieyao({ wsTotal: 60, dayGan: '甲',
      pillars: [
        { gan: '己', zhi: '巳' }, { gan: '丙', zhi: '寅' },
        { gan: '甲', zhi: '辰' }, { gan: '庚', zhi: '午' },
      ] }).find((n) => n.verse === '坐下财官');
    expect(hit?.quote).toBe('日下月下坐财官主妻多内助更得妻财');
  });
  it('r6 财多身弱妻反胜夫 + 官杀重见', () => {
    const ns = assessLiuqinJieyao({ wsTotal: 30, dayGan: '甲',
      pillars: [
        { gan: '辛', zhi: '酉' }, { gan: '戊', zhi: '申' },
        { gan: '甲', zhi: '戌' }, { gan: '庚', zhi: '午' },
      ] });
    expect(ns.find((n) => n.verse === '财多身弱')?.quote).toBe('财多身弱妻反胜夫');
    expect(ns.find((n) => n.verse === '官杀重见')?.quote).toBe('官杀重见妻招干蛊可畏');
  });
  it('r7 日坐空亡难为妻妾（年庚午旬空戌亥落日支戌）', () => {
    const hit = assessLiuqinJieyao({ wsTotal: 55, dayGan: '甲',
      pillars: [
        { gan: '庚', zhi: '午' }, { gan: '戊', zhi: '寅' },
        { gan: '甲', zhi: '戌' }, { gan: '庚', zhi: '午' },
      ] }).find((n) => n.verse === '日坐空亡');
    expect(hit?.quote).toBe('日坐空亡难为妻妾');
  });
  it('r8 食神有寿/伤官乘旺互斥方向', () => {
    const shou = assessLiuqinJieyao({ wsTotal: 55, dayGan: '甲',
      pillars: [
        { gan: '丙', zhi: '寅' }, { gan: '丁', zhi: '卯' },
        { gan: '甲', zhi: '午' }, { gan: '丙', zhi: '寅' },
      ] }).find((n) => n.verse === '食神有寿');
    expect(shou?.quote).toBe('食神有寿妻多子');
    const jue = assessLiuqinJieyao({ wsTotal: 55, dayGan: '甲',
      pillars: [
        { gan: '丁', zhi: '卯' }, { gan: '丁', zhi: '卯' },
        { gan: '甲', zhi: '午' }, { gan: '丁', zhi: '卯' },
      ] }).find((n) => n.verse === '伤官乘旺');
    expect(jue?.quote).toBe('乘旺伤官嗣必绝');
  });
  it('r9 接线+频次口径+引语抽样', () => {
    const eng = readFileSync('src/engine/bazi/bazi_liuqin_jieyao.ts', 'utf-8');
    expect(eng).toContain('频次口径');
    expect(eng).toContain('诚实不装：夫妇相刑值退神');
    const rep = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(rep).toContain('assessLiuqinJieyao');
    expect(rep).toContain('六亲论');
  });
  it('r10 台账 B2293（八百四十八）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2293（八百四十八');
  });
});
