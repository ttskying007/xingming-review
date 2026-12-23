/** B2353 锁：寸金搜髓歌诀补漏 4 判（bazi_cunjin_sousui3.ts） */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessSousui3 } from '../../src/engine/bazi/bazi_cunjin_sousui3.ts';

const P = (s: string) => {
  const [a, b, c, d] = s.split(',');
  return [{ gan: a[0], zhi: a[1] }, { gan: b[0], zhi: b[1] }, { gan: c[0], zhi: c[1] }, { gan: d[0], zhi: d[1] }];
};
const verses = (r: ReturnType<typeof assessSousui3>) => r.map((x) => x.verse);

describe('B2353 寸金搜髓歌诀补漏', () => {
  it('财星坐四马：申/巳藏财→命中', () => {
    expect(verses(assessSousui3(P('辛未,壬申,甲申,己巳'), '甲'))).toContain('财星坐四马');
  });
  it('官杀重重不带财：辛酉庚子甲子乙酉→命中', () => {
    expect(verses(assessSousui3(P('辛酉,庚子,甲子,乙酉'), '甲'))).toContain('官杀重重不带财');
  });
  it('虚名虚利：日柱甲子→命中；日柱己巳双清单命中', () => {
    expect(verses(assessSousui3(P('庚辰,丙子,甲子,乙亥'), '甲'))).toEqual(['虚名虚利']);
    expect(verses(assessSousui3(P('辛未,丙寅,己巳,丁卯'), '己'))).toEqual(expect.arrayContaining(['虚名虚利', '财官并无有']));
  });
  it('反例：无财马/官杀带财/清单外日柱不中', () => {
    expect(verses(assessSousui3(P('丙寅,丁卯,戊午,己未'), '戊'))).toEqual([]);
    expect(verses(assessSousui3(P('辛酉,庚子,癸卯,乙酉'), '癸'))).toEqual([]);
  });
  it('引语在语料（4 句各 1 处）', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    expect(t.split('若是财星坐四马，妻贤无处不欣欣。').length - 1).toBe(1);
    expect(t.split('官杀重重不带财，妻能内助不和谐；公姑不敬妻无礼，夺却夫权命所排。').length - 1).toBe(1);
    expect(t.split('甲子丙寅与丁卯、己巳壬辰癸巳同，虚名虚利任飘蓬。').length - 1).toBe(1);
    expect(t.split('乙亥庚申并己巳，生下财官并无有；妻宫子女带虚花').length - 1).toBe(1);
  });
  it('综合报告接线存在', () => {
    const s = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(s).toContain('assessSousui3(shidiPillars, chart.day.gan)');
  });
  it('台账含 B2353 审计结论', () => {
    const t = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(t).toContain('B2353（九百零八');
  });
});
