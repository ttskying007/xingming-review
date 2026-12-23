/** B2341 锁：子平举要歌 6 判（bazi_ziping_juyao.ts） */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessZiPingJuYao } from '../../src/engine/bazi/bazi_ziping_juyao.ts';

const P = (s: string) => {
  const [a, b, c, d] = s.split(',');
  return [{ gan: a[0], zhi: a[1] }, { gan: b[0], zhi: b[1] }, { gan: c[0], zhi: c[1] }, { gan: d[0], zhi: d[1] }];
};

describe('B2341 子平举要歌', () => {
  it('露官藏杀：官透杀不透', () => {
    const vs = assessZiPingJuYao(P('辛未,己卯,甲申,辛未'), '甲').map((x) => x.verse);
    expect(vs).toContain('露官藏杀');
    expect(vs).not.toContain('露杀藏官');
  });
  it('露杀藏官：杀透官不透', () => {
    const vs = assessZiPingJuYao(P('庚午,癸卯,甲申,庚午'), '甲').map((x) => x.verse);
    expect(vs).toContain('露杀藏官');
  });
  it('杀官俱露：混杂+财透注记', () => {
    const r = assessZiPingJuYao(P('辛未,庚卯,甲申,己巳'), '甲');
    const v = r.find((x) => x.verse === '杀官俱露');
    expect(v).toBeTruthy();
    expect(v!.verdict).toContain('取财议');
  });
  it('贪合忘官：官星被五合', () => {
    const vs = assessZiPingJuYao(P('丙寅,辛未,甲申,丙寅'), '甲').map((x) => x.verse);
    expect(vs).toContain('贪合忘官');
  });
  it('贪合忘杀：杀星被五合', () => {
    const vs = assessZiPingJuYao(P('乙亥,庚午,甲申,乙丑'), '甲').map((x) => x.verse);
    expect(vs).toContain('贪合忘杀');
  });
  it('年上伤官：年干伤官', () => {
    const vs = assessZiPingJuYao(P('丁卯,癸卯,甲申,辛未'), '甲').map((x) => x.verse);
    expect(vs).toContain('年上伤官');
  });
  it('引语 5 条在语料唯一', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    for (const q of ['露官藏杀方为福，露杀藏官是祸胎', '杀官俱露将何拟，混杂财官取财议', '贪合忘官荣不足，贪合忘杀为己福', '年上伤官最可嫌']) {
      expect(t.split(q).length - 1).toBe(1);
    }
  });
  it('综合报告接线存在', () => {
    const s = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(s).toContain('assessZiPingJuYao(shidiPillars, chart.day.gan)');
    expect(s).toContain('子平举要歌');
  });
});
