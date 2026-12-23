/** B2333 锁：渊海子平·杂论口诀排比四句实装（bazi_zakou_jue.ts） */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessZaKouJue } from '../../src/engine/bazi/bazi_zakou_jue.ts';

const P = (s: string) => {
  const [a, b, c, d] = s.split(',');
  return [{ gan: a[0], zhi: a[1] }, { gan: b[0], zhi: b[1] }, { gan: c[0], zhi: c[1] }, { gan: d[0], zhi: d[1] }];
};

describe('B2333 杂论口诀排比四句', () => {
  it('官杀+财+食伤透 → keWoGui/woKeFu/woShengBi（无印不触发 shengWoYin）', () => {
    const ks = assessZaKouJue(P('庚午,己卯,甲申,丁卯'), '甲').map((x) => x.key);
    expect(ks).toContain('keWoGui');
    expect(ks).toContain('woKeFu');
    expect(ks).toContain('woShengBi');
    expect(ks).not.toContain('shengWoYin');
  });
  it('印透 → shengWoYin 命中', () => {
    const ks = assessZaKouJue(P('庚午,癸卯,甲申,丁卯'), '甲').map((x) => x.key);
    expect(ks).toContain('shengWoYin');
    expect(ks).not.toContain('woKeFu');
  });
  it('比劫透干（无财官印食伤）→ 四判全不触发', () => {
    expect(assessZaKouJue(P('甲寅,乙亥,甲子,乙丑'), '甲')).toEqual([]);
  });
  it('引语 4 条在渊海子平语料唯一', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    for (const q of ['彼剋我（官杀）兮贵', '我剋彼（财）兮富', '彼生我（印）兮以仗母力，长我精神', '我生彼（食伤）兮，常怀逼迫']) {
      expect(t.split(q).length - 1).toBe(1);
    }
  });
  it('综合报告接线存在', () => {
    const s = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(s).toContain('assessZaKouJue(shidiPillars, chart.day.gan)');
    expect(s).toContain('渊海子平·杂论口诀');
  });
});
