/** B2339 锁：寸金搜髓论后半补充 4 判（bazi_cunjin_sousui2.ts） */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessCunjinSousui2 } from '../../src/engine/bazi/bazi_cunjin_sousui2.ts';

const P = (s: string) => {
  const [a, b, c, d] = s.split(',');
  return [{ gan: a[0], zhi: a[1] }, { gan: b[0], zhi: b[1] }, { gan: c[0], zhi: c[1] }, { gan: d[0], zhi: d[1] }];
};

describe('B2339 寸金搜髓论后半补充', () => {
  it('三丘重见：辰戌丑未重见≥3 次 2 类', () => {
    const vs = assessCunjinSousui2({ dayGan: '戊', pillars: P('甲辰,乙戌,戊丑,癸亥') }).map((x) => x.verse);
    expect(vs).toContain('三丘重见');
  });
  it('四马交驰：四支寅申巳亥全', () => {
    const vs = assessCunjinSousui2({ dayGan: '甲', pillars: P('丙寅,庚申,甲申,乙亥') }).map((x) => x.verse);
    expect(vs).toContain('四马交驰');
  });
  it('比劫伤官旺：比劫≥3 且伤官≥2（甲戌支藏丁）', () => {
    const vs = assessCunjinSousui2({ dayGan: '甲', pillars: P('甲寅,乙亥,甲子,丁卯') }).map((x) => x.verse);
    expect(vs).not.toContain('比劫伤官旺');
    const vs2 = assessCunjinSousui2({ dayGan: '甲', pillars: P('甲寅,乙亥,甲戌,丁卯') }).map((x) => x.verse);
    expect(vs2).toContain('比劫伤官旺');
  });
  it('官星时旺：时支藏正官', () => {
    const vs = assessCunjinSousui2({ dayGan: '甲', pillars: P('丙寅,庚申,甲子,癸酉') }).map((x) => x.verse);
    expect(vs).toContain('官星时旺');
  });
  it('引语 4 条在语料唯一', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    for (const q of ['三丘五行，辰戌丑未；若是重见，骨肉刑悲', '八字四马总交驰，身荣劳碌任东西', '比劫伤官旺，伤妻更损儿', '官星若也逢生旺，更得长生旺在时']) {
      expect(t.split(q).length - 1).toBe(1);
    }
  });
  it('综合报告接线存在', () => {
    const s = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(s).toContain('assessCunjinSousui2({ dayGan: chart.day.gan, pillars: shidiPillars })');
    expect(s).toContain('寸金搜髓论');
  });
});
