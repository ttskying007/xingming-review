/** B2435 锁：渊海身弱论补装 2 判 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessShenruoBu } from '../../src/engine/bazi/bazi_shenruo_bu.ts';

const mk = (s: string) => s.split(',').map((x) => ({ gan: x[0], zhi: x[1] }));
const verses = (s: string) => assessShenruoBu(mk(s)).map((n) => n.verse);

describe('B2435 身弱论补装', () => {
  it('辛日卯月→辛金身弱卯提', () => { expect(verses('甲子,丁卯,辛巳,戊子')).toEqual(['辛金身弱卯提']); });
  it('癸酉无根透财→癸酉从财', () => { expect(verses('丁巳,丙辰,癸酉,丙辰')).toEqual(['癸酉从财']); });
  it('癸酉有亥根不判', () => { expect(verses('丁巳,丙辰,癸酉,癸亥')).toEqual([]); });
  it('辛日非卯月不判', () => { expect(verses('甲子,丁丑,庚巳,戊子')).toEqual([]); });
  it('引语唯一性 2/2', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    for (const q of ['辛金身弱，卯提入格', '癸酉主衰，见财成格']) {
      expect(t.split(q).length - 1).toBe(1);
    }
  });
  it('接线 comprehensive_report 存在', () => {
    expect(readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8')).toContain('assessShenruoBu');
  });
  it('台账含 B2435 条目', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2435（九百九十');
  });
});
