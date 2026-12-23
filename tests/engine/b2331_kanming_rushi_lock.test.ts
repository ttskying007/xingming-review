/** B2331 锁：渊海子平·看命入式 4 判实装（bazi_kanming_rushi.ts）+ B2329 帮身口径日柱修复复验 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessKanMingRuShi } from '../../src/engine/bazi/bazi_kanming_rushi.ts';
import { assessLunXingQing } from '../../src/engine/bazi/bazi_lun_xingqing.ts';

const P = (s: string) => {
  const [a, b, c, d] = s.split(',');
  return [{ gan: a[0], zhi: a[1] }, { gan: b[0], zhi: b[1] }, { gan: c[0], zhi: c[1] }, { gan: d[0], zhi: d[1] }];
};
const keys = (fn: (p: ReturnType<typeof P>, g: string) => { key: string }[], s: string, dg: string) => fn(P(s), dg).map((x) => x.key);

describe('B2331 看命入式', () => {
  it('宫位总纲恒出', () => {
    expect(keys(assessKanMingRuShi, '庚午,丁卯,甲申,戊戌', '甲')).toContain('rushiGangWei');
  });
  it('身衰财旺：财官透年时+帮 2 → shenShuaiCaiWang', () => {
    expect(keys(assessKanMingRuShi, '庚午,丁卯,甲申,戊戌', '甲')).toContain('shenShuaiCaiWang');
  });
  it('身旺财多：财官透年时+帮多 → shenWangCaiYi', () => {
    expect(keys(assessKanMingRuShi, '己卯,甲戌,甲子,己巳', '甲')).toContain('shenWangCaiYi');
  });
  it('无财官次看印綬：印透 → yinShouTi', () => {
    expect(keys(assessKanMingRuShi, '癸卯,甲寅,甲辰,甲子', '甲')).toContain('yinShouTi');
  });
  it('入式引语 4 条在渊海子平语料唯一', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    for (const q of ['取年为根，为上祖财产，知世运之盛衰', '身衰财旺，但多反破财伤妻', '身旺财多财亦旺，财多称意', '若无财官，次看印綬得何局式']) {
      expect(t.split(q).length - 1).toBe(1);
    }
  });
  it('B2329 帮身口径日柱修复复验：甲日日干不再误计（tai 帮 8 非 9）', () => {
    const r = assessLunXingQing(P('甲寅,乙亥,甲子,乙丑'), '甲');
    expect(r[0].key).toBe('taiGuo');
    expect(r[0].verdict).toContain('帮身 8');
  });
  it('综合报告接线存在', () => {
    const s = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(s).toContain("assessKanMingRuShi(shidiPillars, chart.day.gan)");
    expect(s).toContain('渊海子平·看命入式');
  });
});
