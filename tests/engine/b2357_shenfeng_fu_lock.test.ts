/** B2357 锁：神峰通考·赋篇 4 判（bazi_shenfeng_fu.ts） */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessShenfengFu } from '../../src/engine/bazi/bazi_shenfeng_fu.ts';

const P = (s: string) => {
  const [a, b, c, d] = s.split(',');
  return [{ gan: a[0], zhi: a[1] }, { gan: b[0], zhi: b[1] }, { gan: c[0], zhi: c[1] }, { gan: d[0], zhi: d[1] }];
};
const verses = (r: ReturnType<typeof assessShenfengFu>) => r.map((x) => x.verse);

describe('B2357 神峰通考赋篇', () => {
  it('禄得天时：丙日癸官透时+癸禄子见日支（都御史造）', () => {
    expect(verses(assessShenfengFu(P('癸未,乙卯,丙子,癸巳'), '丙'))).toContain('禄得天时');
  });
  it('杀重无制：壬日官杀6帮身2印食不透', () => {
    expect(verses(assessShenfengFu(P('戊戌,己未,壬寅,己酉'), '壬'))).toEqual(['杀重无制']);
  });
  it('身柔杀重印透：壬日印透庚帮身3（简化≤3口径）', () => {
    expect(verses(assessShenfengFu(P('戊戌,己未,壬寅,庚戌'), '壬'))).toEqual(['身柔杀重印透']);
  });
  it('土厚埋金：辛日戊己透2支藏土4', () => {
    expect(verses(assessShenfengFu(P('戊戌,己未,辛未,戊戌'), '辛'))).toContain('土厚埋金');
  });
  it('反例：甲日寅月帮身旺无判命中', () => {
    expect(verses(assessShenfengFu(P('庚寅,戊寅,甲申,丙寅'), '甲'))).toEqual([]);
  });
  it('日干跳过口径：壬日干不计比肩（B2323 口径复验）', () => {
    // b 夹具若日干误计比肩则 bang=3>2 不会中杀重无制——断言即隐含验证
    expect(verses(assessShenfengFu(P('戊戌,己未,壬寅,己酉'), '壬'))).toContain('杀重无制');
  });
  it('引语在语料（4 句各 1 处）', () => {
    const t = readFileSync('docs/gj/txt/shenfeng_tongkao.txt', 'utf-8');
    expect(t.split('禄得天时，奇花生于金带').length - 1).toBe(1);
    expect(t.split('杀星重而行杀旺运，早赴幽冥之客').length - 1).toBe(1);
    expect(t.split('身太柔杀太重，声名遍野').length - 1).toBe(1);
    expect(t.split('重重土厚去埋金，官杀那堪泄气深').length - 1).toBe(1);
  });
  it('综合报告接线存在', () => {
    const s = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(s).toContain('assessShenfengFu(shidiPillars, chart.day.gan)');
  });
  it('台账含 B2357 审计结论', () => {
    const t = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(t).toContain('B2357（九百一十二');
  });
});
