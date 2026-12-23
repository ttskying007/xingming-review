/**
 * B2271 锁：妙选格库最小接线（matchMiaoxuanGeju 9 格）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { matchMiaoxuanGeju, getMiaoxuanGeju } from '../../src/engine/bazi/bazi_miaoxuan_geju';

describe('B2271 matchMiaoxuanGeju', () => {
  it('1.1 官禄会官星：丁+壬午', () => {
    const hits = matchMiaoxuanGeju(['丁卯', '壬子', '甲申', '壬午']);
    expect(hits.map((h) => h.name)).toContain('官禄会官星');
  });
  it('1.2 贵人在玉堂：癸+癸卯', () => {
    const hits = matchMiaoxuanGeju(['癸丑', '甲子', '丙寅', '癸卯']);
    expect(hits.map((h) => h.name)).toContain('贵人在玉堂');
  });
  it('1.3 文星入词馆+人立画桥多命中', () => {
    const hits1 = matchMiaoxuanGeju(['乙卯', '丁巳', '壬申', '乙亥']);
    expect(hits1.map((h) => h.name)).toContain('文星入词馆');
    const hits2 = matchMiaoxuanGeju(['己亥', '壬寅', '丙午', '丁巳']);
    expect(hits2.map((h) => h.name)).toContain('人立画桥');
  });
  it('1.4 三奇逢戊辰 negative', () => {
    const hits = matchMiaoxuanGeju(['乙卯', '丙子', '戊辰', '丁巳']);
    const h = hits.find((x) => x.name === '三奇逢戊辰');
    expect(h).toBeTruthy();
    expect(h!.negative).toBe(true);
  });
  it('1.5 三刑逢木墓带未判注记', () => {
    const hits = matchMiaoxuanGeju(['甲辰', '丙戌', '戊丑', '庚未']);
    const h = hits.find((x) => x.name === '三刑逢木墓');
    expect(h).toBeTruthy();
    expect(h!.note).toContain('未判');
  });
  it('1.6 一声平地：乙卯年+巳月+己亥', () => {
    const hits = matchMiaoxuanGeju(['乙卯', '辛巳', '壬申', '己亥'], '巳');
    expect(hits.map((h) => h.name)).toContain('一声平地');
  });
  it('1.7 纳音格已参与（B2454：B2273 扩纳音格六条后边界前移——甲寅大溪水+寅午戌全，命中「水人火局」属正确行为；「魁星入垣」仍不命中）', () => {
    const hits = matchMiaoxuanGeju(['甲寅', '丙子', '戊戌', '庚午']);
    expect(hits.map((h) => h.name)).toContain('水人火局'); // B2273 后纳音判据可执行：年纳音水+三合火局全
    expect(hits.map((h) => h.name)).not.toContain('魁星入垣'); // 柱对判据仍不命中（无甲辰/甲戌对）
  });
  it('1.8 接线存在（comprehensive report import+push）', () => {
    const rep = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(rep).toContain("matchMiaoxuanGeju } from './bazi_miaoxuan_geju.ts'");
    expect(rep).toContain('【兰台妙选·${m.name}格】');
  });
  it('1.9 台账 B2271（八百二十六）落账+前批存续', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2271（八百二十六');
    expect(getMiaoxuanGeju('贵人在玉堂')).not.toBeNull();
  });
});
