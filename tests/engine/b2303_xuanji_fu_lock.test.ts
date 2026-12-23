/**
 * B2303 锁：渊海子平《玄机赋》批一语证实装
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessXuanjiFu } from '../../src/engine/bazi/bazi_xuanji_fu';

describe('B2303 玄机赋批一', () => {
  it('r1 年冲月令离祖成家', () => {
    const hit = assessXuanjiFu({ wsTotal: 50, dayGan: '甲',
      pillars: [
        { gan: '戊', zhi: '午' }, { gan: '癸', zhi: '子' },
        { gan: '甲', zhi: '辰' }, { gan: '庚', zhi: '午' },
      ] }).find((n) => n.verse === '年冲月令');
    expect(hit?.quote).toBe('年冲月令离祖成家');
  });
  it('r2 日破提冲弦断再续', () => {
    const hit = assessXuanjiFu({ wsTotal: 50, dayGan: '甲',
      pillars: [
        { gan: '戊', zhi: '子' }, { gan: '癸', zhi: '午' },
        { gan: '甲', zhi: '子' }, { gan: '庚', zhi: '午' },
      ] }).find((n) => n.verse === '日破提冲');
    expect(hit?.quote).toBe('日破提冲弦断再续');
  });
  it('r3 时日对冲+日通月令', () => {
    const hit = assessXuanjiFu({ wsTotal: 50, dayGan: '甲',
      pillars: [
        { gan: '戊', zhi: '子' }, { gan: '甲', zhi: '戌' },
        { gan: '甲', zhi: '戌' }, { gan: '庚', zhi: '辰' },
      ] });
    expect(hit.find((n) => n.verse === '时日对冲')?.quote).toBe('时日对冲伤妻剋子');
    expect(hit.find((n) => n.verse === '日通月令')?.quote).toBe('日通月令得祖安身');
  });
  it('r4 身旺无依', () => {
    const hit = assessXuanjiFu({ wsTotal: 65, dayGan: '甲',
      pillars: [
        { gan: '乙', zhi: '卯' }, { gan: '乙', zhi: '卯' },
        { gan: '甲', zhi: '卯' }, { gan: '乙', zhi: '卯' },
      ] }).find((n) => n.verse === '身旺无依');
    expect(hit?.quote).toBe('为人孤剋身旺无依');
  });
  it('r5 比劫伤官', () => {
    const hit = assessXuanjiFu({ wsTotal: 50, dayGan: '甲',
      pillars: [
        { gan: '甲', zhi: '子' }, { gan: '丁', zhi: '卯' },
        { gan: '甲', zhi: '辰' }, { gan: '乙', zhi: '巳' },
      ] }).find((n) => n.verse === '比劫伤官');
    expect(hit?.quote).toBe('男逢比劫伤官剋妻害子');
  });
  it('r6 木遇春长+强木无金', () => {
    const hit = assessXuanjiFu({ wsTotal: 55, dayGan: '甲',
      pillars: [
        { gan: '庚', zhi: '子' }, { gan: '戊', zhi: '寅' },
        { gan: '甲', zhi: '辰' }, { gan: '丁', zhi: '巳' },
      ] });
    expect(hit.find((n) => n.verse === '木遇春长')?.quote).toBe('木遇春长遇庚辛反假为权');
    const hit2 = assessXuanjiFu({ wsTotal: 55, dayGan: '甲',
      pillars: [
        { gan: '戊', zhi: '子' }, { gan: '戊', zhi: '寅' },
        { gan: '甲', zhi: '辰' }, { gan: '丁', zhi: '卯' },
      ] });
    expect(hit2.find((n) => n.verse === '强木无金')?.quote).toBe('强木无金清名难著');
  });
  it('r7 火归夏生+火焰逢波', () => {
    const hit = assessXuanjiFu({ wsTotal: 55, dayGan: '丙',
      pillars: [
        { gan: '壬', zhi: '午' }, { gan: '丁', zhi: '午' },
        { gan: '丙', zhi: '午' }, { gan: '癸', zhi: '巳' },
      ] });
    expect(hit.find((n) => n.verse === '火归夏生')?.quote).toBe('火归夏生见壬癸能为福厚');
    expect(hit.find((n) => n.verse === '火焰逢波')?.quote).toBe('火焰逢波禄位高');
  });
  it('r8 水居亥子+水多得土', () => {
    const hit = assessXuanjiFu({ wsTotal: 55, dayGan: '壬',
      pillars: [
        { gan: '庚', zhi: '子' }, { gan: '辛', zhi: '丑' },
        { gan: '壬', zhi: '子' }, { gan: '壬', zhi: '子' },
      ] });
    expect(hit.find((n) => n.verse === '水居亥子')?.quote).toBe('水居亥子戊己难侵');
    expect(hit.find((n) => n.verse === '水多得土')?.quote).toBe('水多得土财多蓄');
  });
  it('r9 伤官用印/用财+食神叠见', () => {
    const hit = assessXuanjiFu({ wsTotal: 50, dayGan: '甲',
      pillars: [
        { gan: '丁', zhi: '巳' }, { gan: '癸', zhi: '酉' },
        { gan: '甲', zhi: '辰' }, { gan: '壬', zhi: '申' },
      ] });
    expect(hit.find((n) => n.verse === '伤官用印')?.quote).toBe('伤官用印宜去财');
    const hit2 = assessXuanjiFu({ wsTotal: 50, dayGan: '甲',
      pillars: [
        { gan: '丁', zhi: '巳' }, { gan: '己', zhi: '酉' },
        { gan: '甲', zhi: '辰' }, { gan: '戊', zhi: '辰' },
      ] });
    expect(hit2.find((n) => n.verse === '伤官用财')?.quote).toBe('伤官用财宜去印');
    const hit3 = assessXuanjiFu({ wsTotal: 50, dayGan: '甲',
      pillars: [
        { gan: '丙', zhi: '巳' }, { gan: '辛', zhi: '酉' },
        { gan: '甲', zhi: '辰' }, { gan: '丙', zhi: '巳' },
      ] });
    expect(hit3.find((n) => n.verse === '食神叠见')?.quote).toBe('食神叠见须忌官乡');
  });
  it('r10 顽金无火+重犯官星+接线+台账', () => {
    const hit = assessXuanjiFu({ wsTotal: 50, dayGan: '庚',
      pillars: [
        { gan: '辛', zhi: '酉' }, { gan: '戊', zhi: '申' },
        { gan: '庚', zhi: '辰' }, { gan: '己', zhi: '酉' },
      ] }).find((n) => n.verse === '顽金无火');
    expect(hit?.quote).toBe('顽金无火大用不成');
    const hit2 = assessXuanjiFu({ wsTotal: 45, dayGan: '甲',
      pillars: [
        { gan: '辛', zhi: '酉' }, { gan: '辛', zhi: '酉' },
        { gan: '甲', zhi: '辰' }, { gan: '丙', zhi: '寅' },
      ] }).find((n) => n.verse === '重犯官星');
    expect(hit2?.quote).toBe('重犯官星只宜制伏');
    const rep = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(rep).toContain('assessXuanjiFu');
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2303（八百五十八');
  });
});
