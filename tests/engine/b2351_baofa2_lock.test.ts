/** B2351 锁：宝法二杀藏官露判（bazi_baofa_2.ts）+ 群兴论/宝法审计落账 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessBaofa2 } from '../../src/engine/bazi/bazi_baofa_2.ts';

const P = (s: string) => {
  const [a, b, c, d] = s.split(',');
  return [{ gan: a[0], zhi: a[1] }, { gan: b[0], zhi: b[1] }, { gan: c[0], zhi: c[1] }, { gan: d[0], zhi: d[1] }];
};

describe('B2351 杀藏官露判', () => {
  it('正官透+杀藏不透+无伤官透→命中', () => {
    const r = assessBaofa2(P('辛未,壬申,甲申,己巳'), '甲');
    expect(r).toHaveLength(1);
    expect(r[0].verse).toBe('杀藏官露');
  });
  it('反例：杀透不中', () => {
    expect(assessBaofa2(P('辛未,庚申,甲子,己巳'), '甲')).toEqual([]);
  });
  it('反例：支无杀藏不中', () => {
    expect(assessBaofa2(P('辛未,壬辰,甲子,己卯'), '甲')).toEqual([]);
  });
  it('反例：伤官透不中', () => {
    expect(assessBaofa2(P('辛未,丁卯,甲申,己巳'), '甲')).toEqual([]);
  });
  it('引语在语料', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    expect(t.split('杀藏官露，恶隐善扬；人生遇此，名振乡邦。').length - 1).toBe(1);
  });
  it('综合报告接线存在', () => {
    const s = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(s).toContain('assessBaofa2(shidiPillars, chart.day.gan)');
  });
  it('台账含 B2351 审计结论（群兴论运依赖不装+宝法主体已装）', () => {
    const t = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(t).toContain('B2351（九百零六');
    expect(t).toContain('《群兴论》@27530 六节');
  });
});
