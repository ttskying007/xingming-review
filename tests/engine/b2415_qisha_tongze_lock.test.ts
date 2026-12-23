/** B2415 锁：渊海弃命从杀论通则 3 判 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessYuanhaiQiShaTongze } from '../../src/engine/bazi/bazi_yuanhai_qisha.ts';

const mk = (s: string) => s.split(',').map((x) => ({ gan: x[0], zhi: x[1] }));

describe('B2415 弃命从杀论通则 3 判', () => {
  it('从财+杀透 → 从财忌杀', () => {
    expect(assessYuanhaiQiShaTongze(mk('甲戌,己未,甲辰,庚辰')).map((n) => n.verse)).toEqual(['从财忌杀']);
  });
  it('从杀+财透 → 从杀喜财', () => {
    expect(assessYuanhaiQiShaTongze(mk('甲申,乙酉,甲申,己酉')).map((n) => n.verse)).toEqual(['从杀喜财']);
  });
  it('从财条件+根气 → 从财逢根气', () => {
    expect(assessYuanhaiQiShaTongze(mk('甲寅,己未,甲辰,庚辰')).map((n) => n.verse)).toEqual(['从财逢根气']);
  });
  it('引语唯一性 3/3', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    for (const q of ['从财忌杀', '从杀喜财', '命逢根气']) expect(t.split(q).length - 1).toBe(1);
  });
  it('接线 comprehensive_report 存在', () => {
    const t = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(t).toContain('assessYuanhaiQiShaTongze');
  });
  it('台账含 B2415 条目', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2415（九百七十');
  });
});
