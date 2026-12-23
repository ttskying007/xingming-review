/** B2373 锁：渊海论日贵/日德 4 判 */
import { describe, it, expect } from 'vitest';
import { assessYuanhaiRiGuiDe } from '../../src/engine/bazi/bazi_yuanhai_riguide.ts';
import { readFileSync } from 'node:fs';

type P = { gan: string; zhi: string };
const m = (s: string): P[] => s.split(',').map((x) => ({ gan: x[0], zhi: x[1] }));

describe('B2373 渊海日贵日德', () => {
  it('日贵忌刑冲：丁酉日+卯支', () => {
    const r = assessYuanhaiRiGuiDe(m('辛卯,庚子,丁酉,丙午'), '丁');
    expect(r.map((x) => x.verse)).toContain('日贵忌刑冲');
  });
  it('日贵忌空亡：癸卯日（甲午旬空辰巳）+年支辰', () => {
    const r = assessYuanhaiRiGuiDe(m('甲辰,甲子,癸卯,壬子'), '癸');
    expect(r.map((x) => x.verse)).toContain('日贵忌空亡');
  });
  it('日德忌官财：戊辰日+乙官透', () => {
    const r = assessYuanhaiRiGuiDe(m('乙丑,丙子,戊辰,壬子'), '戊');
    expect(r.map((x) => x.verse)).toContain('日德忌官财');
  });
  it('日德忌魁罡重见：甲寅日+戌支', () => {
    const r = assessYuanhaiRiGuiDe(m('甲戌,丁卯,甲寅,庚午'), '甲');
    expect(r.map((x) => x.verse)).toContain('日德忌魁罡重见');
  });
  it('反例：非日贵日无判', () => {
    expect(assessYuanhaiRiGuiDe(m('辛卯,庚子,甲申,丙午'), '甲').length).toBe(0);
  });
  it('引语唯一性', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    expect(t.split('刑冲太甚，贵人生怒').length - 1).toBe(1);
    expect(t.split('恶官星，憎财旺').length - 1).toBe(1);
  });
  it('接线存在', () => {
    const s = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(s).toContain('assessYuanhaiRiGuiDe');
  });
  it('台账含 B2373 条目', () => {
    const t = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(t).toContain('B2373（九百二十八');
  });
});
