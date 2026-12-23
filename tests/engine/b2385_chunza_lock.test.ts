/** B2385 锁：神峰通考·纯杂有制（制伏型去留）3 判 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessShenfengChunZa } from '../../src/engine/bazi/bazi_shenfeng_chunza.ts';

const mk = (s: string) => s.split(',').map((x) => ({ gan: x[0], zhi: x[1] }));

describe('B2385 神峰纯杂有制 3 判', () => {
  it('纯杀有制：杀透+官不透+食神透', () => {
    const r = assessShenfengChunZa(mk('庚辰,戊子,甲寅,丙寅'));
    expect(r.map((n) => n.verse)).toContain('纯杀有制');
    expect(r.find((n) => n.verse === '纯杀有制')!.verdict).toContain('定居一品之尊');
  });
  it('杀杂官伤官去官：官杀同透+伤官透', () => {
    expect(assessShenfengChunZa(mk('辛未,庚午,甲戌,丁卯')).map((n) => n.verse)).toContain('杀杂官伤官去官');
  });
  it('官杂杀食神去杀：官杀同透+食神透无伤官', () => {
    expect(assessShenfengChunZa(mk('辛未,庚午,甲辰,丙寅')).map((n) => n.verse)).toContain('官杂杀食神去杀');
  });
  it('反例：杀透无食神不判', () => {
    expect(assessShenfengChunZa(mk('庚辰,戊子,甲寅,甲戌'))).toEqual([]);
  });
  it('反例：官杀同透食伤俱无不判', () => {
    expect(assessShenfengChunZa(mk('辛未,庚午,甲辰,甲戌'))).toEqual([]);
  });
  it('接线存在', () => {
    const t = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(t).toContain('assessShenfengChunZa');
    expect(t).toContain('B2385');
  });
  it('台账含 B2385 条目', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2385（九百四十');
  });
});
