/** B2325 锁：渊海子平·论劫财 3 判实装（bazi_lun_jiecai.ts），夹具 + 引语唯一性 + 接线 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessLunJieCai } from '../../src/engine/bazi/bazi_lun_jiecai.ts';

const P = (s: string) => {
  const [a, b, c, d] = s.split(',');
  return [{ gan: a[0], zhi: a[1] }, { gan: b[0], zhi: b[1] }, { gan: c[0], zhi: c[1] }, { gan: d[0], zhi: d[1] }];
};
const keys = (s: string, dg: string) => assessLunJieCai(P(s), dg).map((x) => x.key);

describe('B2325 论劫财', () => {
  it('五阳见五阴：甲日透乙 → baiCai', () => {
    expect(keys('甲寅,乙亥,甲辰,丙寅', '甲')).toContain('baiCai');
  });
  it('五阴见五阳：乙日透甲 → jieCai', () => {
    expect(keys('乙亥,甲戌,乙卯,丁丑', '乙')).toContain('jieCai');
  });
  it('劫财夺财：甲日透乙+己财 → duoCai', () => {
    const k = keys('庚戌,乙亥,甲辰,己巳', '甲');
    expect(k).toContain('duoCai');
    expect(k).toContain('baiCai');
  });
  it('负例：丙日无丁 → 空判', () => {
    expect(keys('丙子,庚寅,丙午,戊子', '丙')).toEqual([]);
  });
  it('引语 6 条在渊海子平语料全唯一', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    const quotes = [
      '亦名『逆刃』，如乙见甲为劫财',
      '五阳见五阴为败财，主剋妻害子',
      '五阴见五阳为劫财，主破耗、防小人，不剋妻',
      '乙以戊己为财，甲见夺己坏戊',
      '丁以庚辛为财，丙能夺辛破庚',
      '男命见劫财多剋妻，女命见伤官多剋夫',
    ];
    for (const q of quotes) expect(t.split(q).length - 1).toBe(1);
  });
  it('综合报告接线存在', () => {
    const s = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(s).toContain("assessLunJieCai(shidiPillars, chart.day.gan)");
    expect(s).toContain('渊海子平·论劫财');
  });
});
