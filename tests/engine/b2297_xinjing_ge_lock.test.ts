/**
 * B2297 锁：渊海子平《心镜歌》语证实装
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessXinjingGe } from '../../src/engine/bazi/bazi_xinjing_ge';

describe('B2297 心镜歌', () => {
  it('r1 禄马清贵（甲日时支寅禄）', () => {
    const hit = assessXinjingGe({ wsTotal: 60, dayGan: '甲',
      pillars: [
        { gan: '己', zhi: '巳' }, { gan: '丙', zhi: '子' },
        { gan: '甲', zhi: '辰' }, { gan: '庚', zhi: '寅' },
      ] }).find((n) => n.verse === '禄马清贵');
    expect(hit?.quote).toBe('时日若逢禄马位为官必清贵');
  });
  it('r2 阳刃见杀大贵（甲刃卯）', () => {
    const hit = assessXinjingGe({ wsTotal: 70, dayGan: '甲',
      pillars: [
        { gan: '乙', zhi: '卯' }, { gan: '乙', zhi: '卯' },
        { gan: '甲', zhi: '申' }, { gan: '庚', zhi: '午' },
      ] }).find((n) => n.verse === '阳刃见杀');
    expect(hit?.quote).toBe('阳刃重重又见杀大贵登科甲');
  });
  it('r3 三奇连禄马（乙丙丁+甲日寅禄）', () => {
    const hit = assessXinjingGe({ wsTotal: 65, dayGan: '甲',
      pillars: [
        { gan: '乙', zhi: '丑' }, { gan: '丙', zhi: '子' },
        { gan: '甲', zhi: '辰' }, { gan: '丁', zhi: '寅' },
      ] }).find((n) => n.verse === '三奇连禄马');
    expect(hit?.quote).toBe('若逢三奇连禄马名誉满天下');
  });
  it('r4 日坐食支合干（甲日支巳藏丙食神+甲己合）', () => {
    const hit = assessXinjingGe({ wsTotal: 60, dayGan: '甲',
      pillars: [
        { gan: '己', zhi: '巳' }, { gan: '戊', zhi: '辰' },
        { gan: '甲', zhi: '巳' }, { gan: '己', zhi: '酉' },
      ] }).find((n) => n.verse === '日坐食合干');
    expect(hit?.quote).toBe('日坐食支又合干九卿三公看');
  });
  it('r5 食神旺有权', () => {
    const hit = assessXinjingGe({ wsTotal: 65, dayGan: '甲',
      pillars: [
        { gan: '丙', zhi: '巳' }, { gan: '丙', zhi: '寅' },
        { gan: '甲', zhi: '午' }, { gan: '丙', zhi: '寅' },
      ] }).find((n) => n.verse === '食神旺有权');
    expect(hit?.quote).toBe('欲知人命主有权食神旺必全');
  });
  it('r6 冲刃杀伤法场', () => {
    const hit = assessXinjingGe({ wsTotal: 70, dayGan: '甲',
      pillars: [
        { gan: '乙', zhi: '卯' }, { gan: '庚', zhi: '子' },
        { gan: '甲', zhi: '申' }, { gan: '庚', zhi: '午' },
      ] }).find((n) => n.verse === '冲刃杀伤');
    expect(hit?.quote).toBe('相冲阳刃再杀伤必主上法场');
  });
  it('r7 纯官无财反主无官贵', () => {
    const hit = assessXinjingGe({ wsTotal: 50, dayGan: '甲',
      pillars: [
        { gan: '辛', zhi: '酉' }, { gan: '辛', zhi: '子' },
        { gan: '甲', zhi: '卯' }, { gan: '辛', zhi: '酉' },
      ] }).find((n) => n.verse === '纯官无财');
    expect(hit?.quote).toBe('日月纯官无财位反主无官贵');
  });
  it('r8 月时刑冲根基空（子午冲+子卯刑）', () => {
    const hit = assessXinjingGe({ wsTotal: 60, dayGan: '甲',
      pillars: [
        { gan: '己', zhi: '巳' }, { gan: '丙', zhi: '子' },
        { gan: '甲', zhi: '辰' }, { gan: '庚', zhi: '午' },
      ] }).find((n) => n.verse === '月时刑冲');
    expect(hit?.quote).toBe('月若逢时与刑冲根基定一空');
  });
  it('r9 天月二德救解（未月甲天德）', () => {
    const hit = assessXinjingGe({ wsTotal: 60, dayGan: '庚',
      pillars: [
        { gan: '甲', zhi: '未' }, { gan: '辛', zhi: '未' },
        { gan: '庚', zhi: '辰' }, { gan: '甲', zhi: '申' },
      ] }).find((n) => n.verse === '天月二德');
    expect(hit?.quote).toBe('天月二德为救解百灾不为害');
  });
  it('r10 接线+诚实不装注记', () => {
    const eng = readFileSync('src/engine/bazi/bazi_xinjing_ge.ts', 'utf-8');
    expect(eng).toContain('诚实不装（大运/流年依赖）');
    const rep = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(rep).toContain('assessXinjingGe');
    expect(rep).toContain('心镜歌');
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2297（八百五十二');
  });
});
