/**
 * B2299 锁：渊海子平《妖祥赋》语证实装
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessYaoxiangFu } from '../../src/engine/bazi/bazi_yaoxiang_fu';

describe('B2299 妖祥赋', () => {
  it('r1 魁罡忌官杀（庚辰日官现）', () => {
    const hit = assessYaoxiangFu({ wsTotal: 60, dayGan: '庚',
      pillars: [
        { gan: '丁', zhi: '亥' }, { gan: '戊', zhi: '子' },
        { gan: '庚', zhi: '辰' }, { gan: '丁', zhi: '丑' },
      ] }).find((n) => n.verse === '魁罡忌官杀');
    expect(hit?.quote).toBe('辰戌魁罡忌官星怕逢七杀');
  });
  it('r2 时上偏官有制伏', () => {
    const hit = assessYaoxiangFu({ wsTotal: 60, dayGan: '甲',
      pillars: [
        { gan: '己', zhi: '巳' }, { gan: '丙', zhi: '寅' },
        { gan: '甲', zhi: '午' }, { gan: '庚', zhi: '午' },
      ] }).find((n) => n.verse === '时上偏官');
    expect(hit?.quote).toBe('时上偏官要制伏弱身强官');
  });
  it('r3 甲见己时', () => {
    const hit = assessYaoxiangFu({ wsTotal: 60, dayGan: '甲',
      pillars: [
        { gan: '丙', zhi: '子' }, { gan: '乙', zhi: '亥' },
        { gan: '甲', zhi: '辰' }, { gan: '己', zhi: '巳' },
      ] }).find((n) => n.verse === '甲见己时');
    expect(hit?.quote).toBe('甲见己时偏财运喜财乡');
  });
  it('r4 乙逢申位忌刑冲（申寅冲现）', () => {
    const hit = assessYaoxiangFu({ wsTotal: 55, dayGan: '乙',
      pillars: [
        { gan: '甲', zhi: '寅' }, { gan: '丙', zhi: '戌' },
        { gan: '乙', zhi: '卯' }, { gan: '戊', zhi: '申' },
      ] }).find((n) => n.verse === '乙逢申位');
    expect(hit?.quote).toBe('乙逢申位忌见刑冲');
  });
  it('r5 贪合忘杀身旺时福（乙杀与庚合）', () => {
    const hit = assessYaoxiangFu({ wsTotal: 60, dayGan: '丙',
      pillars: [
        { gan: '壬', zhi: '子' }, { gan: '丁', zhi: '亥' },
        { gan: '丙', zhi: '午' }, { gan: '甲', zhi: '午' },
      ] }).find((n) => n.verse === '贪合忘杀');
    expect(hit?.quote).toBe('贪合忘杀身旺时福');
  });
  it('r6 官藏杀见有制辉煌', () => {
    const hit = assessYaoxiangFu({ wsTotal: 55, dayGan: '甲',
      pillars: [
        { gan: '庚', zhi: '申' }, { gan: '丙', zhi: '子' },
        { gan: '甲', zhi: '酉' }, { gan: '丁', zhi: '卯' },
      ] }).find((n) => n.verse === '官藏杀见');
    expect(hit?.quote).toBe('官藏杀见有制伏亦自辉煌');
  });
  it('r7 官见杀藏身弱波渣', () => {
    const hit = assessYaoxiangFu({ wsTotal: 40, dayGan: '甲',
      pillars: [
        { gan: '辛', zhi: '未' }, { gan: '癸', zhi: '酉' },
        { gan: '甲', zhi: '申' }, { gan: '癸', zhi: '酉' },
      ] }).find((n) => n.verse === '官见杀藏');
    expect(hit?.quote).toBe('官见杀藏身弱后终见波渣');
  });
  it('r8 后杀剋年父母早丧（年乙被庚杀克）', () => {
    const hit = assessYaoxiangFu({ wsTotal: 55, dayGan: '丙',
      pillars: [
        { gan: '乙', zhi: '酉' }, { gan: '戊', zhi: '子' },
        { gan: '丙', zhi: '午' }, { gan: '辛', zhi: '卯' },
      ] }).find((n) => n.verse === '后杀剋年');
    expect(hit?.quote).toBe('后杀剋年父母早丧');
  });
  it('r9 马入妻宫（巳年日支亥）', () => {
    const hit = assessYaoxiangFu({ wsTotal: 60, dayGan: '丁',
      pillars: [
        { gan: '丁', zhi: '巳' }, { gan: '丙', zhi: '午' },
        { gan: '丁', zhi: '亥' }, { gan: '庚', zhi: '子' },
      ] }).find((n) => n.verse === '马入妻宫');
    expect(hit?.quote).toBe('马入妻宫必得能家之妇');
  });
  it('r10 接线+去重注记+台账', () => {
    const eng = readFileSync('src/engine/bazi/bazi_yaoxiang_fu.ts', 'utf-8');
    expect(eng).toContain('诚实不装（大运/流年依赖）');
    const rep = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(rep).toContain('assessYaoxiangFu');
    expect(rep).toContain('妖祥赋');
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2299（八百五十四');
  });
});
