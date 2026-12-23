/** B2413 锁：渊海论小儿关煞 2 判追加 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessYuanhaiLunXiaoer } from '../../src/engine/bazi/bazi_yuanhai_lunxiaoer.ts';

const mk = (s: string) => s.split(',').map((x) => ({ gan: x[0], zhi: x[1] }));
const newVerses = (s: string) => assessYuanhaiLunXiaoer(mk(s)).map((n) => n.verse).filter((v) => ['不带刑冲声响亮', '生辰数断岁数'].includes(v));

describe('B2413 论小儿关煞 2 判', () => {
  it('无刑冲+庚杀透 → 声响亮+生辰数(4、9岁)', () => {
    const r = assessYuanhaiLunXiaoer(mk('壬申,壬申,甲辰,庚辰'));
    expect(r.map((n) => n.verse)).toContain('不带刑冲声响亮');
    const ss = r.find((n) => n.verse === '生辰数断岁数');
    expect(ss?.verdict).toContain('4、9岁');
  });
  it('子午冲 → 不触发声响亮，仍触发生辰数', () => {
    expect(newVerses('甲午,庚午,甲子,丙寅')).toEqual(['生辰数断岁数']);
  });
  it('无杀金 → 仅声响亮', () => {
    expect(newVerses('壬寅,壬寅,甲辰,癸未')).toEqual(['不带刑冲声响亮']);
  });
  it('引语唯一性 2/2', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    for (const q of ['声音响亮', '取生辰之数断之']) expect(t.split(q).length - 1).toBe(1);
  });
  it('台账含 B2413 条目', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2413（九百六十八');
  });
});
