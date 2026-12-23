/** B2347 锁：渊海子平杂论口诀 8 判（bazi_zalun_koujue.ts） */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessZalunKoujue } from '../../src/engine/bazi/bazi_zalun_koujue.ts';

const P = (s: string) => {
  const [a, b, c, d] = s.split(',');
  return [{ gan: a[0], zhi: a[1] }, { gan: b[0], zhi: b[1] }, { gan: c[0], zhi: c[1] }, { gan: d[0], zhi: d[1] }];
};
const vs = (s: string, dg: string) => assessZalunKoujue(P(s), dg).map((x) => x.verse);

describe('B2347 杂论口诀 8 判', () => {
  it('伤官三位', () => {
    const r = vs('甲辰,丁卯,甲申,丁卯', '甲');
    expect(r).toContain('月上伤官');
    expect(r).toContain('时上伤官');
  });
  it('明杀合去', () => {
    expect(vs('乙亥,庚午,甲申,乙丑', '甲')).toContain('明杀合去');
  });
  it('杂官无财印', () => {
    expect(vs('庚午,辛巳,甲申,丁卯', '甲')).toContain('杂官无财印');
  });
  it('劫刃多', () => {
    expect(vs('乙亥,丁卯,甲子,乙丑', '甲')).toContain('劫刃多');
  });
  it('杀枭重', () => {
    expect(vs('壬申,庚午,甲戌,丁卯', '甲')).toContain('杀枭重');
  });
  it('辰多好斗', () => {
    expect(vs('甲辰,戊辰,甲申,丁卯', '甲')).toContain('辰多好斗');
  });
  it('岁月富贵', () => {
    expect(vs('辛未,己巳,甲申,戊辰', '甲')).toContain('岁月富贵');
  });
  it('日时伤劫', () => {
    expect(vs('庚午,丙子,甲午,丁卯', '甲')).toContain('日时伤劫');
  });
  it('引语 14 条在语料唯一', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    for (const q of ['月上伤官，父母不完', '日上伤官，难为妻妾', '时上伤官，子孙无传', '官杀混杂，有财者吉；无财印者凶', '柱有劫财比刃多者，刑父伤妻，不聚财也', '七杀梟重，走遍他乡之客', '辰多好斗', '戌多好讼', '岁月财官印綬，生于富贵之家', '岁月伤官劫财，生于贫贱之家', '日下时中有财官，先贫后富', '日时伤官劫财，先富后贫', '明杀合去，五行和气春风', '暗杀合来，刑伤害己']) {
      expect(t.split(q).length - 1).toBe(1);
    }
  });
  it('综合报告接线存在', () => {
    const s = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(s).toContain('assessZalunKoujue(shidiPillars, chart.day.gan)');
  });
});
