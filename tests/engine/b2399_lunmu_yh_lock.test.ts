/** B2399 锁：渊海论母 3 判（增量于 B2381/B2397） */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessYuanhaiLunMu } from '../../src/engine/bazi/bazi_yuanhai_lunmu.ts';

const mk = (s: string) => s.split(',').map((x) => ({ gan: x[0], zhi: x[1] }));
const verses = (s: string) => assessYuanhaiLunMu(mk(s)).map((n) => n.verse);

describe('B2399 渊海论母 3 判', () => {
  it('母嫁二夫：甲日癸印透+克印土计2（己丑）', () => {
    expect(verses('己丑,丁卯,甲子,癸酉')).toEqual(['克印见多母嫁二夫']);
  });
  it('印长生姜淑寿长：甲日壬印透+支申（水长生）', () => {
    expect(verses('壬申,丁卯,甲子,庚午')).toEqual(['印长生姜淑寿长']);
  });
  it('印临绝墓不贤：丙日乙印透+未支（木绝墓）+克印土仅1', () => {
    expect(verses('乙未,辛巳,丙寅,庚寅')).toEqual(['印临绝墓不贤']);
  });
  it('反例：印仅支藏+克印计1+无长生绝墓 → []', () => {
    expect(verses('戊寅,丙子,庚辰,丁丑')).toEqual([]);
  });
  it('两判同出：庚日土印+克印木3（①）+戌支（③）', () => {
    expect(verses('甲戌,乙亥,庚子,戊寅')).toEqual(['克印见多母嫁二夫', '印临绝墓不贤']);
  });
  it('引语唯一性 3/3（预检=1）', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    for (const q of ['主母嫁二夫', '母慈淑寿长', '主母不贤']) {
      expect(t.split(q).length - 1).toBe(1);
    }
  });
  it('接线存在', () => {
    const t = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(t).toContain('assessYuanhaiLunMu');
    expect(t).toContain('B2399');
  });
  it('台账含 B2399 条目', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2399（九百五十四');
  });
});
