/** B2407 锁：渊海论小儿 4 判 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessYuanhaiLunXiaoer } from '../../src/engine/bazi/bazi_yuanhai_lunxiaoer.ts';

const mk = (s: string) => s.split(',').map((x) => ({ gan: x[0], zhi: x[1] }));
const verses = (s: string) => assessYuanhaiLunXiaoer(mk(s)).map((n) => n.verse);
const b2407 = ['财多螟蛉', '身旺印生', '官杀刃伤太旺', '有关无煞', '常病可养', '有关有煞'];
const verses07 = (s: string) => verses(s).filter((v) => b2407.includes(v)); // B2413 追加判过滤，仅锁 B2407 域

describe('B2407 渊海论小儿 4 判', () => {
  it('财多螟蛉+日干弱财官多有关有煞', () => {
    expect(verses07('戊辰,己巳,甲子,戊辰')).toEqual(['财多螟蛉', '有关有煞']);
  });
  it('身旺印生易养', () => {
    expect(verses07('壬申,甲子,甲子,甲子')).toEqual(['身旺印生']);
  });
  it('官杀刃伤太旺+有关有煞', () => {
    expect(verses07('庚午,辛巳,甲子,丁卯')).toEqual(['官杀刃伤太旺', '有关有煞']);
  });
  it('日主强财官旺有关无煞', () => {
    expect(verses07('庚申,甲子,甲子,辛未')).toEqual(['有关无煞']);
  });
  it('日干弱财官少常病可养', () => {
    expect(verses07('乙丑,丁巳,甲子,丙寅')).toEqual(['常病可养']);
  });
  it('引语唯一性 6/6', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    for (const q of ['庶出螟蛉', '易生灾少', '身弱则难养', '有关无煞', '常病可养', '有关有煞']) {
      expect(t.split(q).length - 1).toBe(1);
    }
  });
  it('接线存在', () => {
    const t = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(t).toContain('assessYuanhaiLunXiaoer');
    expect(t).toContain('B2407');
  });
  it('台账含 B2407 条目', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2407（九百六十二');
  });
});
