/** B2393 锁：渊海论魁罡 2 判 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessYuanhaiKuiGang } from '../../src/engine/bazi/bazi_yuanhai_kuigang.ts';

const mk = (s: string) => s.split(',').map((x) => ({ gan: x[0], zhi: x[1] }));
const verses = (s: string) => assessYuanhaiKuiGang(mk(s)).map((n) => n.verse);

describe('B2393 渊海论魁罡 2 判', () => {
  it('魁罡见财官：庚戌日+丙官透', () => {
    expect(verses('丙子,丁亥,庚戌,己卯')).toEqual(['魁罡见财官']);
  });
  it('魁罡重见：庚辰日+辰支重见无财官', () => {
    expect(verses('壬申,己酉,庚辰,戊辰')).toEqual(['魁罡重见']);
  });
  it('两判同出：壬辰日+财透+辰支重见', () => {
    expect(verses('丙午,己亥,壬辰,壬辰')).toEqual(['魁罡见财官', '魁罡重见']);
  });
  it('反例：非魁罡日', () => {
    expect(verses('丙子,丁亥,甲辰,己卯')).toEqual([]);
  });
  it('反例：魁罡日无财官无重见', () => {
    expect(verses('壬申,辛亥,壬辰,壬子')).toEqual([]);
  });
  it('引语唯一性 2/2（预检=1）', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    for (const q of ['祸患立至', '日位加临']) {
      expect(t.split(q).length - 1).toBe(1);
    }
  });
  it('接线存在', () => {
    const t = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(t).toContain('assessYuanhaiKuiGang');
    expect(t).toContain('B2393');
  });
  it('台账含 B2393 条目', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2393（九百四十八');
  });
});
