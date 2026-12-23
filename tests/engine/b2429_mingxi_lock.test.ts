/** B2429 锁：渊海论命细法 1 判 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessMingXiFa } from '../../src/engine/bazi/bazi_mingxi_fa.ts';

const mk = (s: string) => s.split(',').map((x) => ({ gan: x[0], zhi: x[1] }));
const verses = (s: string) => assessMingXiFa(mk(s)).map((n) => n.verse);

describe('B2429 论命细法', () => {
  it('多透妻财：戊日财水三透', () => { expect(verses('壬戌,癸亥,戊辰,壬子')).toEqual(['多透妻财']); });
  it('反例：无财透', () => { expect(verses('甲寅,丙寅,甲子,乙丑')).toEqual([]); });
  it('引语唯一性', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    expect(t.split('多透妻财须怕妇').length - 1).toBe(1);
  });
  it('接线 comprehensive_report 存在', () => {
    expect(readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8')).toContain('assessMingXiFa');
  });
  it('台账含 B2429 条目', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2429（九百八十四');
  });
});
