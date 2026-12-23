/**
 * B2735 永久锁：病药维度升入 analyzeYongShenDims 第五维（「四维用神」→「五维用神」补全）
 *
 * 语证：ditiansui_chanwei.txt L1505 十八、中和章原注引子平要法：「中而且和，子平之要法也：
 *   有病方为贵，无伤不是奇」；「格中如去病，财禄两相宜，则又中和矣」；任氏曰「有病者显
 *   而易取，无病者隐而难推」。
 * 口径：determineBingYaoYongShen（病=最旺五行；身旺药官杀/印/比劫，身弱药印/制食伤）此前
 *   仅在 analyzeYongShen 主流程做 secondary/rescue 辅参考——B2735 升入 dims 独立成列
 *   （key:'bingyao'，weight 0.6，不适用时 yongShen=[] + desc 诚实标注）。
 * 纯增量：病药维 yongShen/jiShen 只新增 dim，不改既有四维与主流程评分。
 */
import { describe, it, expect } from 'vitest';
import { analyzeYongShenDims } from '../../src/engine/bazi/bazi_yongshen.ts';
import { calculateBaziScoring } from '../../src/engine/bazi/bazi_scoring.ts';
import { readFileSync } from 'fs';

const mkChart = (y: string, m: string, d: string, h: string) => ({
  majorLucks: [], minorLucks: [],
  year: { gan: y[0], zhi: y[1] }, month: { gan: m[0], zhi: m[1] },
  day: { gan: d[0], zhi: d[1] }, hour: { gan: h[0], zhi: h[1] },
});

describe('B2735 病药维度入列', () => {
  it('锁1：语证锚——中和章病药要法原文在场', () => {
    const src = readFileSync('docs/gj/txt/ditiansui_chanwei.txt', 'utf-8');
    expect(src).toContain('有病方为贵');
    expect(src).toContain('无伤不是奇');
    expect(src).toContain('有病者显而易取，无病者隐而难推');
  });

  it('锁2：dims 五维齐全——[tiaohou, geju, tongguan, bingyao, fuyi] 顺序固定', () => {
    const c = mkChart('甲寅', '丙寅', '甲辰', '乙丑');
    const dims = analyzeYongShenDims(c as never, calculateBaziScoring(c as never));
    expect(dims.map((d) => d.key)).toEqual(['tiaohou', 'geju', 'tongguan', 'bingyao', 'fuyi']);
  });

  it('锁3：旺局病药维可达且五行正确（木病金药/金病火药/火病水药）', () => {
    const cases: Array<[string, string, string, string, string, string]> = [
      ['木旺金药', '甲寅', '丙寅', '甲辰', '乙丑', '金'],
      ['金旺火药', '庚申', '庚申', '庚申', '丙子', '火'],
      ['火旺水药', '丙午', '庚寅', '甲申', '庚午', '水'],
    ];
    for (const [name, y, m, d, h, yao] of cases) {
      const c = mkChart(y, m, d, h);
      const dims = analyzeYongShenDims(c as never, calculateBaziScoring(c as never));
      const by = dims.find((x) => x.key === 'bingyao')!;
      expect(by.yongShen, name).toContain(yao);
      expect(by.desc, name).toContain('病');
    }
  });

  it('锁4：中和局病药维诚实标注不适用（B2732 例1 调候局——yongShen 空+desc 无病）', () => {
    const c = mkChart('癸酉', '甲子', '丁卯', '丙午');
    const dims = analyzeYongShenDims(c as never, calculateBaziScoring(c as never));
    const by = dims.find((x) => x.key === 'bingyao')!;
    expect(by.yongShen).toEqual([]);
    expect(by.desc).toContain('无明显病处');
  });

  it('锁5：源码锚——buildBingyaoDim+YongShenDimKey 扩展在', () => {
    const src = readFileSync('src/engine/bazi/bazi_yongshen.ts', 'utf-8');
    expect(src).toContain("function buildBingyaoDim");
    expect(src).toContain("'tiaohou' | 'geju' | 'tongguan' | 'bingyao' | 'fuyi'");
    expect(src).toContain('buildBingyaoDim(chart, scoring)');
  });
});
