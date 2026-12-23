/** B2335 锁：渊海子平·群兴论静态二判实装（bazi_qunxing_lun.ts） */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessQunXing } from '../../src/engine/bazi/bazi_qunxing_lun.ts';

const P = (s: string) => {
  const [a, b, c, d] = s.split(',');
  return [{ gan: a[0], zhi: a[1] }, { gan: b[0], zhi: b[1] }, { gan: c[0], zhi: c[1] }, { gan: d[0], zhi: d[1] }];
};

describe('B2335 群兴论静态二判', () => {
  it('当兴：身旺+财官印透+无冲 → dangXing', () => {
    const ks = assessQunXing(P('甲寅,己巳,甲子,癸酉'), '甲').map((x) => x.key);
    expect(ks).toContain('dangXing');
    expect(ks).not.toContain('zhongXingJing');
  });
  it('中兴静态：刃比≥4 且财官透≤1 → zhongXingJing（诚实注记待运）', () => {
    const r = assessQunXing(P('甲寅,乙亥,甲子,乙丑'), '甲');
    const zx = r.find((x) => x.key === 'zhongXingJing');
    expect(zx).toBeTruthy();
    expect(zx!.verdict).toContain('待');
  });
  it('引语 3 条在渊海子平语料唯一', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    for (const q of ['是谓源清流洁', '阳刃比肩，俱各争旺，惟有财官格神等物，虚浮轻少', '身主专旺']) {
      expect(t.split(q).length - 1).toBe(1);
    }
  });
  it('综合报告接线存在', () => {
    const s = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(s).toContain('assessQunXing(shidiPillars, chart.day.gan)');
    expect(s).toContain('渊海子平·群兴论');
  });
});
