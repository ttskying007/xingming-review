/**
 * B2301 锁：渊海子平《络绎赋》批三语证实装
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessLuoyiFu3 } from '../../src/engine/bazi/bazi_luoyi_fu3';

describe('B2301 络绎赋批三', () => {
  it('r1 食神暗见（藏支不透）', () => {
    const hit = assessLuoyiFu3({ wsTotal: 55, dayGan: '甲',
      pillars: [
        { gan: '己', zhi: '巳' }, { gan: '丁', zhi: '丑' },
        { gan: '甲', zhi: '戌' }, { gan: '辛', zhi: '未' },
      ] }).find((n) => n.verse === '食神暗见');
    expect(hit?.quote).toBe('食神暗见人物丰肥');
  });
  it('r2 梟印重生（偏印≥3）', () => {
    const hit = assessLuoyiFu3({ wsTotal: 50, dayGan: '甲',
      pillars: [
        { gan: '壬', zhi: '申' }, { gan: '壬', zhi: '申' },
        { gan: '甲', zhi: '子' }, { gan: '壬', zhi: '申' },
      ] }).find((n) => n.verse === '梟印重生');
    expect(hit?.quote).toBe('梟印重生祖财漂荡');
  });
  it('r3 财官月旺（月支藏财官）', () => {
    const hit = assessLuoyiFu3({ wsTotal: 55, dayGan: '甲',
      pillars: [
        { gan: '己', zhi: '酉' }, { gan: '乙', zhi: '丑' },
        { gan: '甲', zhi: '戌' }, { gan: '庚', zhi: '午' },
      ] }).find((n) => n.verse === '财官月旺');
    expect(hit?.quote).toBe('财官月旺得父貲财');
  });
  it('r4 凶杀合年（庚杀合乙年）', () => {
    const hit = assessLuoyiFu3({ wsTotal: 50, dayGan: '甲',
      pillars: [
        { gan: '乙', zhi: '酉' }, { gan: '丙', zhi: '子' },
        { gan: '甲', zhi: '辰' }, { gan: '庚', zhi: '午' },
      ] }).find((n) => n.verse === '凶杀合年');
    expect(hit?.quote).toBe('凶杀合年防自刃');
  });
  it('r5 独杀冲破', () => {
    const hit = assessLuoyiFu3({ wsTotal: 55, dayGan: '甲',
      pillars: [
        { gan: '辛', zhi: '卯' }, { gan: '丁', zhi: '卯' },
        { gan: '甲', zhi: '申' }, { gan: '癸', zhi: '酉' },
      ] }).find((n) => n.verse === '独杀冲破');
    expect(hit?.quote).toBe('独杀冲破废閒人');
  });
  it('r6 诸杀逢刑', () => {
    const hit = assessLuoyiFu3({ wsTotal: 50, dayGan: '甲',
      pillars: [
        { gan: '庚', zhi: '申' }, { gan: '壬', zhi: '申' },
        { gan: '甲', zhi: '寅' }, { gan: '戊', zhi: '巳' },
      ] }).find((n) => n.verse === '诸杀逢刑');
    expect(hit?.quote).toBe('诸杀逢刑凶狠辈');
  });
  it('r7 财生杀党', () => {
    const hit = assessLuoyiFu3({ wsTotal: 45, dayGan: '甲',
      pillars: [
        { gan: '己', zhi: '酉' }, { gan: '庚', zhi: '申' },
        { gan: '甲', zhi: '辰' }, { gan: '庚', zhi: '午' },
      ] }).find((n) => n.verse === '财生杀党');
    expect(hit?.quote).toBe('财生杀党夭折童年');
  });
  it('r8 财旺身衰', () => {
    const hit = assessLuoyiFu3({ wsTotal: 40, dayGan: '甲',
      pillars: [
        { gan: '己', zhi: '丑' }, { gan: '戊', zhi: '辰' },
        { gan: '甲', zhi: '戌' }, { gan: '己', zhi: '未' },
      ] }).find((n) => n.verse === '财旺身衰');
    expect(hit?.quote).toBe('财旺身衰因财丧命');
  });
  it('r9 纯阳/纯阴', () => {
    const yang = assessLuoyiFu3({ wsTotal: 50, dayGan: '丙',
      pillars: [
        { gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' },
        { gan: '丙', zhi: '申' }, { gan: '庚', zhi: '午' },
      ] }).find((n) => n.verse === '纯阳');
    expect(yang?.quote).toBe('纯阳则男必孤寒');
    const yin = assessLuoyiFu3({ wsTotal: 50, dayGan: '乙',
      pillars: [
        { gan: '乙', zhi: '丑' }, { gan: '丁', zhi: '卯' },
        { gan: '乙', zhi: '未' }, { gan: '辛', zhi: '酉' },
      ] }).find((n) => n.verse === '纯阴');
    expect(yin?.quote).toBe('纯阴则女当寡困');
  });
  it('r10 接线+去重注记+台账', () => {
    const eng = readFileSync('src/engine/bazi/bazi_luoyi_fu3.ts', 'utf-8');
    expect(eng).toContain('诚实不装（运/流年依赖）');
    const rep = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(rep).toContain('assessLuoyiFu3');
    expect(rep).toContain('络绎赋');
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2301（八百五十六');
  });
});
