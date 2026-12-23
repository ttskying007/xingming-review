/** B2361 锁：杂论口诀余段 2 判（时杀喜冲/重犯财官） */
import { describe, it, expect } from 'vitest';
import { assessZaKouJue3 } from '../../src/engine/bazi/bazi_zalun_koujue3.ts';
import { readFileSync } from 'node:fs';

type P = { gan: string; zhi: string };
const m = (s: string): P[] => s.split(',').map((x) => ({ gan: x[0], zhi: x[1] }));

describe('B2361 杂论口诀余段', () => {
  it('①时杀喜冲：甲日子日戊申时（申藏庚七杀+申冲年支寅）', () => {
    const r = assessZaKouJue3(m('庚寅,丁亥,甲子,戊申'), '甲');
    expect(r.map((x) => x.verse)).toContain('时杀喜冲');
  });
  it('①反例：时支无杀（戊子时）不中', () => {
    const r = assessZaKouJue3(m('庚寅,丁亥,甲子,戊子'), '甲');
    expect(r.map((x) => x.verse)).not.toContain('时杀喜冲');
  });
  it('②重犯财官：官杀透+财≥2（同上盘：庚七杀透+财3）', () => {
    const r = assessZaKouJue3(m('庚寅,丁亥,甲子,戊申'), '甲');
    expect(r.map((x) => x.verse)).toContain('重犯财官');
  });
  it('②反例：财不足不中（甲日财仅年支寅藏戊 1 处）', () => {
    const r = assessZaKouJue3(m('庚寅,丁亥,甲子,丙子'), '甲');
    expect(r.map((x) => x.verse)).not.toContain('重犯财官');
  });
  it('引语唯一性（语料预检 1 处）', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    expect(t.split('时杀喜冲，喜刃无制').length - 1).toBe(1);
    expect(t.split('重犯财官者，贵').length - 1).toBe(1);
  });
  it('接线存在（comprehensive_report）', () => {
    const s = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(s).toContain('assessZaKouJue3');
  });
  it('台账含 B2361 条目', () => {
    const t = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(t).toContain('B2361（九百一十六');
  });
});
