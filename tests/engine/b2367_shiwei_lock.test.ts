/** B2367 锁：论食神位置关系 2 判（食杀隔位/食神近杀） */
import { describe, it, expect } from 'vitest';
import { assessShiShenWeiZhi } from '../../src/engine/bazi/bazi_shishen_weizhi.ts';
import { readFileSync } from 'node:fs';

type P = { gan: string; zhi: string };
const m = (s: string): P[] => s.split(',').map((x) => ({ gan: x[0], zhi: x[1] }));

describe('B2367 论食神位置关系', () => {
  it('隔位正例：甲日丙（食神，年干）+庚（七杀，时干）差3→食杀隔位', () => {
    const r = assessShiShenWeiZhi(m('丙戌,辛卯,甲子,庚午'), '甲');
    expect(r.map((x) => x.verse)).toContain('食杀隔位');
  });
  it('近杀正例：甲日庚（七杀，年干）+丙（食神，月干）差1→食神近杀', () => {
    const r = assessShiShenWeiZhi(m('庚戌,丙寅,甲子,戊辰'), '甲');
    expect(r.map((x) => x.verse)).toContain('食神近杀');
  });
  it('互斥：近杀命中时无食杀隔位', () => {
    const r = assessShiShenWeiZhi(m('庚戌,丙寅,甲子,戊辰'), '甲');
    expect(r.map((x) => x.verse)).not.toContain('食杀隔位');
  });
  it('反例：无食神或无七杀不判', () => {
    expect(assessShiShenWeiZhi(m('壬戌,丁卯,甲子,戊辰'), '甲').length).toBe(0);
    expect(assessShiShenWeiZhi(m('壬戌,丙寅,甲子,戊辰'), '甲').length).toBe(0);
  });
  it('引语唯一性（语料预检各 1 处）', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    expect(t.split('食神近杀却为殃').length - 1).toBe(1);
    expect(t.split('食神居先杀居后').length - 1).toBe(1);
  });
  it('接线存在（comprehensive_report）', () => {
    const s = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(s).toContain('assessShiShenWeiZhi');
  });
  it('台账含 B2367 条目', () => {
    const t = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(t).toContain('B2367（九百二十二');
  });
});
