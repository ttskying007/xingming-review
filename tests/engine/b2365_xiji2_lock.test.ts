/** B2365 锁：喜忌篇续批 1 判（背禄喜财） */
import { describe, it, expect } from 'vitest';
import { assessXijiPian2 } from '../../src/engine/bazi/bazi_xiji_pian2.ts';
import { readFileSync } from 'node:fs';

type P = { gan: string; zhi: string };
const m = (s: string): P[] => s.split(',').map((x) => ({ gan: x[0], zhi: x[1] }));

describe('B2365 喜忌篇续批', () => {
  it('正例：甲日丙寅月（丙食神透）+戊辰时（辰藏戊偏财+戊透）', () => {
    const r = assessXijiPian2(m('庚戌,丙寅,甲子,戊辰'), '甲');
    expect(r.map((x) => x.verse)).toContain('背禄喜财');
  });
  it('反例：食神透而支干全无财（甲日辛亥丁卯丙子）', () => {
    const r = assessXijiPian2(m('辛亥,丁卯,甲子,丙子'), '甲');
    expect(r.map((x) => x.verse)).not.toContain('背禄喜财');
  });
  it('反例：财见而食神不透（甲日戊辰时无丙）', () => {
    const r = assessXijiPian2(m('庚戌,丁卯,甲子,戊辰'), '甲');
    expect(r.map((x) => x.verse)).not.toContain('背禄喜财');
  });
  it('引语唯一性（语料预检 1 处）', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    expect(t.split('十干背禄，岁时喜见财星').length - 1).toBe(1);
  });
  it('接线存在（comprehensive_report）', () => {
    const s = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(s).toContain('assessXijiPian2');
  });
  it('台账含 B2365 条目', () => {
    const t = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(t).toContain('B2365（九百二十');
  });
});
