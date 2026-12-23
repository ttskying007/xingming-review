/** B2343 锁：喜忌篇非外格 4 判（bazi_xiji_pian.ts） */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessXijiPianNotes } from '../../src/engine/bazi/bazi_xiji_pian.ts'; // B3930 改名

const P = (s: string) => {
  const [a, b, c, d] = s.split(',');
  return [{ gan: a[0], zhi: a[1] }, { gan: b[0], zhi: b[1] }, { gan: c[0], zhi: c[1] }, { gan: d[0], zhi: d[1] }];
};

describe('B2343 喜忌篇非外格', () => {
  it('建禄会杀：月支建禄+杀透', () => {
    const vs = assessXijiPianNotes(P('庚午,丙寅,甲申,癸酉'), '甲').map((x) => x.verse);
    expect(vs).toContain('建禄会杀');
  });
  it('印生忌财：月支藏正印+岁财透', () => {
    const vs = assessXijiPianNotes(P('己巳,丙子,甲申,庚午'), '甲').map((x) => x.verse);
    expect(vs).toContain('印生忌财');
  });
  it('时逢阳刃：时支刃+劫财透（月支避开建禄）', () => {
    const vs = assessXijiPianNotes(P('庚午,丙子,甲申,乙卯'), '甲').map((x) => x.verse);
    expect(vs).toContain('时逢阳刃');
    expect(vs).not.toContain('建禄会杀');
  });
  it('官旺身弱：官杀≥4 帮身≤2', () => {
    const vs = assessXijiPianNotes(P('庚午,辛巳,甲戌,癸酉'), '甲').map((x) => x.verse);
    expect(vs).toContain('官旺身弱');
  });
  it('引语 4 条在语料唯一', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    for (const q of ['月令虽逢建禄，切忌会杀为凶', '印綬生月，岁时忌见财星', '劫财阳刃，切忌时逢', '柱中官星太旺，天元羸弱之名']) {
      expect(t.split(q).length - 1).toBe(1);
    }
  });
  it('综合报告接线存在', () => {
    const s = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(s).toContain('assessXijiPianNotes(shidiPillars, chart.day.gan)');
    expect(s).toContain('喜忌篇');
  });
});
