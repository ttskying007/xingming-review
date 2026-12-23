/**
 * B2273 锁：妙选匹配器纳音格扩展（6 条）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { matchMiaoxuanGeju } from '../../src/engine/bazi/bazi_miaoxuan_geju';

describe('B2273 纳音格匹配', () => {
  it('2.1 魁星入垣：辛亥年得乙丑', () => {
    const hits = matchMiaoxuanGeju(['辛亥', '庚子', '丁卯', '乙丑']);
    expect(hits.map((h) => h.name)).toContain('魁星入垣');
  });
  it('2.2 水人火局：年纳音水+寅午戌全', () => {
    // 丙子纳音涧下水
    const hits = matchMiaoxuanGeju(['丙子', '甲午', '戊戌', '庚寅']);
    expect(hits.map((h) => h.name)).toContain('水人火局');
  });
  it('2.3 桂影横波：辛卯+丙午+酉月', () => {
    const hits = matchMiaoxuanGeju(['辛卯', '丁酉', '丙午', '戊子'], '酉');
    expect(hits.map((h) => h.name)).toContain('桂影横波');
  });
  it('2.4 风生粉籁：己巳+庚寅+午月', () => {
    const hits = matchMiaoxuanGeju(['己巳', '庚午', '甲申', '庚寅'], '午');
    expect(hits.map((h) => h.name)).toContain('风生粉籁');
  });
  it('2.5 水结池塘 negative+夜生未判注记', () => {
    const hits = matchMiaoxuanGeju(['丙午', '庚子', '甲申', '辛未'], '子');
    const h = hits.find((x) => x.name === '水结池塘');
    expect(h).toBeTruthy();
    expect(h!.negative).toBe(true);
    expect(h!.note).toContain('未判');
  });
  it('2.6 干支格不回退（B2271 存续）', () => {
    const hits = matchMiaoxuanGeju(['癸丑', '甲子', '丙寅', '癸卯']);
    expect(hits.map((h) => h.name)).toContain('贵人在玉堂');
  });
  it('2.7 台账 B2273（八百二十八）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2273（八百二十八');
  });
  it('2.8 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2272_yin3d_live_recheck188_lock.test.ts', 'utf-8')).toContain('B2272');
  });
});
