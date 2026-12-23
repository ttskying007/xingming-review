/** B2345 锁：继善篇续编 5 判（bazi_jishan_pian6.ts） */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessJishanPian6 } from '../../src/engine/bazi/bazi_jishan_pian6.ts';

const P = (s: string) => {
  const [a, b, c, d] = s.split(',');
  return [{ gan: a[0], zhi: a[1] }, { gan: b[0], zhi: b[1] }, { gan: c[0], zhi: c[1] }, { gan: d[0], zhi: d[1] }];
};

describe('B2345 继善篇续编', () => {
  it('禄马同乡：壬日日/时支午', () => {
    const vs = assessJishanPian6(P('甲辰,丙子,壬申,丙午'), '壬').map((x) => x.verse);
    expect(vs).toContain('禄马同乡');
  });
  it('财官双美：癸日日/时支巳', () => {
    const vs = assessJishanPian6(P('甲寅,丁卯,癸卯,丁巳'), '癸').map((x) => x.verse);
    expect(vs).toContain('财官双美');
  });
  it('假杀为权：帮身≥3+杀透1', () => {
    const vs = assessJishanPian6(P('丙寅,庚辰,庚申,辛巳'), '庚').map((x) => x.verse);
    expect(vs).toContain('假杀为权');
  });
  it('乙妹妻庚：甲日庚乙齐透', () => {
    const vs = assessJishanPian6(P('乙亥,庚午,甲申,乙丑'), '甲').map((x) => x.verse);
    expect(vs).toContain('乙妹妻庚');
  });
  it('五行救应：丙日壬杀透+戊救透', () => {
    const vs = assessJishanPian6(P('丁卯,壬子,丙午,戊戌'), '丙').map((x) => x.verse);
    expect(vs).toContain('五行救应');
  });
  it('引语 6 条在语料唯一', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    for (const q of ['六壬生临午位，号曰『禄马同乡』', '癸日生向巳宫，乃是『财官双美』', '身强杀浅，假杀为权', '以杀化权，定显寒门贵客', '甲以乙妹妻庚，凶为吉兆', '庚辛来伤甲乙，丙丁先见无危']) {
      expect(t.split(q).length - 1).toBe(1);
    }
  });
  it('综合报告接线存在', () => {
    const s = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(s).toContain('assessJishanPian6(shidiPillars, chart.day.gan)');
  });
});
