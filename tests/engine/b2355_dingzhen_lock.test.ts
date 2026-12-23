/** B2355 锁：详解定真论 3 判（bazi_dingzhen_lun.ts） */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessDingzhen } from '../../src/engine/bazi/bazi_dingzhen_lun.ts';

const P = (s: string) => {
  const [a, b, c, d] = s.split(',');
  return [{ gan: a[0], zhi: a[1] }, { gan: b[0], zhi: b[1] }, { gan: c[0], zhi: c[1] }, { gan: d[0], zhi: d[1] }];
};
const verses = (r: ReturnType<typeof assessDingzhen>) => r.map((x) => x.verse);

describe('B2355 详解定真论', () => {
  it('兄弟克重：乙日甲透+庚辛透→命中', () => {
    expect(verses(assessDingzhen(P('庚辰,甲申,乙卯,辛巳'), '乙'))).toContain('兄弟克重');
  });
  it('火命金水月：丙日亥月→命中（辰戌冲叠加为六冲表合法）', () => {
    const r = assessDingzhen(P('壬辰,丁亥,丙戌,戊子'), '丙');
    expect(verses(r)).toContain('火命金水月');
    expect(verses(r)).toContain('日坐冲刑剋杀');
  });
  it('日坐冲刑剋杀：日支子年支午六冲→命中', () => {
    expect(verses(assessDingzhen(P('庚午,戊子,甲子,癸酉'), '甲'))).toEqual(['日坐冲刑剋杀']);
  });
  it('反例：无比劫/非金水月/无冲无杀→空盘', () => {
    expect(verses(assessDingzhen(P('丙寅,庚辰,戊午,壬戌'), '戊'))).toEqual([]);
  });
  it('引语在语料（3 句各 1 处）', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    expect(t.split('如乙以甲为兄，忌庚重也；甲以乙为弟，畏辛多也。').length - 1).toBe(1);
    expect(t.split('如火命生酉戌亥子月，言兄弟不得力之断。').length - 1).toBe(1);
    expect(t.split('如在冲刑剋杀之地，言剋妻妾之断。').length - 1).toBe(1);
  });
  it('综合报告接线存在', () => {
    const s = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(s).toContain('assessDingzhen(shidiPillars, chart.day.gan)');
  });
  it('台账含 B2355 审计结论', () => {
    const t = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(t).toContain('B2355（九百一十');
  });
});
