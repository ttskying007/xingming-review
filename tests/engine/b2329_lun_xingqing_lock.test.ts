/** B2329 锁：渊海子平·论性情 3 判实装（bazi_lun_xingqing.ts），夹具 + 引语 + 接线 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessLunXingQing } from '../../src/engine/bazi/bazi_lun_xingqing.ts';

const P = (s: string) => {
  const [a, b, c, d] = s.split(',');
  return [{ gan: a[0], zhi: a[1] }, { gan: b[0], zhi: b[1] }, { gan: c[0], zhi: c[1] }, { gan: d[0], zhi: d[1] }];
};
const keys = (s: string, dg: string) => assessLunXingQing(P(s), dg).map((x) => x.key);

describe('B2329 论性情', () => {
  it('太过：甲日帮身 9 → taiGuo', () => {
    expect(keys('甲寅,乙亥,甲子,乙丑', '甲')).toContain('taiGuo');
  });
  it('中和：甲日帮身 4 → zhongHe', () => {
    expect(keys('丙子,甲午,丁卯,庚子', '甲')).toContain('zhongHe');
  });
  it('不及：甲日帮身 1 → buJi', () => {
    expect(keys('丁酉,丙午,甲午,庚午', '甲')).toContain('buJi');
  });
  it('五行主德引语 5 条在渊海子平语料唯一', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    for (const q of ['木曰曲直，味酸，主仁', '火曰炎上，味苦，主礼', '金曰从革，味辛辣也，主义', '水曰润下，味咸，主智', '土曰稼穡勾陈，味甘，主信']) {
      expect(t.split(q).length - 1).toBe(1);
    }
  });
  it('太过/不及引语唯一', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    expect(t.split('太过则折，执物性偏').length - 1).toBe(1);
    expect(t.split('故云：『木盛多仁』').length - 1).toBe(1);
    expect(t.split('日干弱，则退缩怕羞；日干强，则妄诞，执一自傲').length - 1).toBe(1);
  });
  it('综合报告接线存在', () => {
    const s = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(s).toContain("assessLunXingQing(shidiPillars, chart.day.gan)");
    expect(s).toContain('渊海子平·论性情');
  });
});
