/** B2375 锁：渊海论官杀混杂 2 判 */
import { describe, it, expect } from 'vitest';
import { assessYuanhaiHunZa } from '../../src/engine/bazi/bazi_yuanhai_hunza.ts';
import { readFileSync } from 'node:fs';

type P = { gan: string; zhi: string };
const m = (s: string): P[] => s.split(',').map((x) => ({ gan: x[0], zhi: x[1] }));

describe('B2375 渊海官杀混杂', () => {
  it('官星纯一：甲日辛官透+酉禄支+无庚', () => {
    const r = assessYuanhaiHunZa(m('辛卯,丁酉,甲子,甲子'), '甲');
    expect(r.map((x) => x.verse)).toContain('官星纯一');
  });
  it('官杀混杂：甲日辛官透+庚杀透', () => {
    const r = assessYuanhaiHunZa(m('辛酉,丁卯,甲申,庚午'), '甲');
    expect(r.map((x) => x.verse)).toContain('官杀混杂');
  });
  it('官杀混杂：杀禄支现即混杂（原文「或庚申」口径）', () => {
    const r = assessYuanhaiHunZa(m('辛卯,丁酉,甲申,丙子'), '甲');
    expect(r.map((x) => x.verse)).toContain('官杀混杂');
  });
  it('官星纯一：官透+官禄支+杀干杀禄支俱不见', () => {
    const r = assessYuanhaiHunZa(m('辛卯,丁酉,甲子,丙子'), '甲');
    expect(r.map((x) => x.verse)).toContain('官星纯一');
  });
  it('官杀混杂：杀不透但杀禄支现（甲日庚禄申+无辛透）', () => {
    const r = assessYuanhaiHunZa(m('辛卯,庚申,甲子,丙子'), '甲');
    expect(r.map((x) => x.verse)).toContain('官杀混杂');
  });
  it('反例：无官透不判', () => {
    expect(assessYuanhaiHunZa(m('甲子,丁卯,甲申,丙子'), '甲').length).toBe(0);
  });
  it('引语唯一性', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    expect(t.split('官星要纯，不要杂').length - 1).toBe(1);
    expect(t.split('则混杂为杀，以伤其身').length - 1).toBe(1);
  });
  it('接线存在', () => {
    const s = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(s).toContain('assessYuanhaiHunZa');
  });
  it('台账含 B2375 条目', () => {
    const t = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(t).toContain('B2375（九百三十');
  });
});
