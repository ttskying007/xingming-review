/** B2337 锁：渊海子平·宝法一二三诀映射实装（bazi_baofa_1.ts） */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessBaofa } from '../../src/engine/bazi/bazi_baofa_1.ts';

const P = (s: string) => {
  const [a, b, c, d] = s.split(',');
  return [{ gan: a[0], zhi: a[1] }, { gan: b[0], zhi: b[1] }, { gan: c[0], zhi: c[1] }, { gan: d[0], zhi: d[1] }];
};

describe('B2337 宝法三诀映射', () => {
  it('官透+财藏 → fengGuanKanCai（verdict 含「藏支」）', () => {
    const r = assessBaofa(P('辛未,丁卯,甲申,辛未'), '甲');
    const g = r.find((x) => x.key === 'fengGuanKanCai');
    expect(g).toBeTruthy();
    expect(g!.verdict).toContain('藏支');
  });
  it('杀透+印透 → fengShaKanYin + fengYinKanGuan', () => {
    const ks = assessBaofa(P('庚午,癸卯,甲申,丁卯'), '甲').map((x) => x.key);
    expect(ks).toContain('fengShaKanYin');
    expect(ks).toContain('fengYinKanGuan');
    expect(ks).not.toContain('fengGuanKanCai');
  });
  it('官透+财透 → fengGuanKanCai（verdict 含「透干」）', () => {
    const r = assessBaofa(P('辛巳,己卯,甲申,辛未'), '甲');
    expect(r[0]!.verdict).toContain('透干');
  });
  it('引语在渊海子平语料唯一', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    for (const q of ['逢官看财，逢杀看印，逢印看官', '月令通官，柱中遇财，财生官妙矣', '乃财生杀旺，当作贫贱之格']) {
      expect(t.split(q).length - 1).toBe(1);
    }
  });
  it('综合报告接线存在', () => {
    const s = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(s).toContain('assessBaofa(shidiPillars, chart.day.gan)');
    expect(s).toContain('渊海子平·宝法');
  });
});
