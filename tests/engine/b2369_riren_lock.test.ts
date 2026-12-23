/** B2369 锁：渊海论日刃 2 判（日刃三柱/怕冲阳刃） */
import { describe, it, expect } from 'vitest';
import { assessYuanhaiRiRen } from '../../src/engine/bazi/bazi_yuanhai_riren.ts';
import { readFileSync } from 'node:fs';

type P = { gan: string; zhi: string };
const m = (s: string): P[] => s.split(',').map((x) => ({ gan: x[0], zhi: x[1] }));

describe('B2369 渊海论日刃', () => {
  it('日刃成立：戊午日柱（无冲）', () => {
    const r = assessYuanhaiRiRen(m('甲寅,丁卯,戊午,辛酉'), '戊');
    const hit = r.find((x) => x.verse === '日刃成立');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('贵命');
  });
  it('日刃+冲：戊午日柱+子支→凶注', () => {
    const r = assessYuanhaiRiRen(m('甲子,丁卯,戊午,辛酉'), '戊');
    const hit = r.find((x) => x.verse === '日刃成立');
    expect(hit!.verdict).toContain('奇祸');
  });
  it('怕冲阳刃：庚日刃酉+卯支', () => {
    const r = assessYuanhaiRiRen(m('辛卯,丁酉,庚申,丙戌'), '庚');
    expect(r.map((x) => x.verse)).toContain('怕冲阳刃');
  });
  it('反例：阴干无刃（己日）不判', () => {
    expect(assessYuanhaiRiRen(m('甲子,丁卯,己卯,辛酉'), '己').length).toBe(0);
  });
  it('反例：刃支不同现仅冲支不判冲刃', () => {
    expect(assessYuanhaiRiRen(m('甲戌,丁丑,甲申,辛酉'), '甲').length).toBe(0);
  });
  it('引语唯一性（各 1 处）', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    expect(t.split('日刃与阳刃同').length - 1).toBe(1);
    expect(t.split('怕冲阳刃').length - 1).toBe(1);
  });
  it('接线存在（comprehensive_report）', () => {
    const s = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(s).toContain('assessYuanhaiRiRen');
  });
  it('台账含 B2369 条目', () => {
    const t = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(t).toContain('B2369（九百二十四');
  });
});
