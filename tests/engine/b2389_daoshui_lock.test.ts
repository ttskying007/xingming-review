/** B2389 锁：渊海论倒食补判（杀食制被枭破） */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessYuanhaiDaoShui } from '../../src/engine/bazi/bazi_yuanhai_daoshui.ts';

const mk = (s: string) => s.split(',').map((x) => ({ gan: x[0], zhi: x[1] }));
const verses = (s: string) => assessYuanhaiDaoShui(mk(s)).map((n) => n.verse);

describe('B2389 渊海论倒食补判', () => {
  it('杀食制被枭破：杀透+食透+枭透', () => {
    expect(verses('壬申,丙寅,甲戌,庚午')).toEqual(['杀食制被枭破']);
  });
  it('反例：无枭不判', () => {
    expect(verses('戊辰,丙寅,甲戌,庚午')).toEqual([]);
  });
  it('反例：无杀不判', () => {
    expect(verses('壬申,丙寅,甲辰,戊辰')).toEqual([]);
  });
  it('引语唯一性（怕见水=1 预检）', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    expect(t.split('怕见水').length - 1).toBe(1);
  });
  it('接线存在', () => {
    const t = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(t).toContain('assessYuanhaiDaoShui');
    expect(t).toContain('B2389');
  });
  it('台账含 B2389 条目', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2389（九百四十四');
  });
});
