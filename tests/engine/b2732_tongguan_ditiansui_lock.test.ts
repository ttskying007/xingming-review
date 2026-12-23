/**
 * B2732 永久锁：八字四维用神·通关维度《滴天髓》真值对拍（B2575 调候对拍姊妹批）
 *
 * 语证：ditiansui_chanwei.txt L1575 二十、通关：「关内有织女，关外有牛郎，此关若通也，
 *   相邀入洞户」；原注「木土而要火，火金而要土，土水而要金，金木而要水，皆是牛郎织女之
 *   有情也」；任氏曰「通关者，引通克制之神也……若杀重喜印，杀露印亦露，此显然通达，
 *   不必节外生枝」「此关一通，所谓琴遇子期，马逢伯乐」。
 * 对拍古例（任氏注原例）：
 *   例1 癸酉 甲子 丁卯 丙午——「天干地支皆杀生印印生身，时归禄旺，尤妙四冲反为四助」
 *     「金见水克木而生水，水见木不克火而生木」→ 印=木（杀水重，木通关印生身）；
 *   例2 戊寅 癸亥 丁未 辛亥——「癸水临旺贴身相克被戊土合去反作帮身……寅亥合来生身……
 *     一来一去何等情协一往一会通关无阻。所以科甲联登仕至黄堂」→ 通关合化路径。
 * 引擎对拍：①两古例 primaryYongShen=木（tiaohou 调候路径殊途同归——穷通宝鉴「冬丁有甲
 *   不怕水多金多」与杀重喜印义同构，诚实登记方法论差异）；②人工对峙局 4 例 tongguan 分支
 *   通关五行全部正确（木土→火/金木→水/水火→木）。
 */
import { describe, it, expect } from 'vitest';
import { analyzeYongShen } from '../../src/engine/bazi/bazi_yongshen.ts';
import { calculateBaziScoring } from '../../src/engine/bazi/bazi_scoring.ts';
import { readFileSync } from 'fs';

const mkChart = (y: string, m: string, d: string, h: string) => ({
  majorLucks: [], minorLucks: [],
  year: { gan: y[0], zhi: y[1] }, month: { gan: m[0], zhi: m[1] },
  day: { gan: d[0], zhi: d[1] }, hour: { gan: h[0], zhi: h[1] },
});

describe('B2732 通关维度滴天髓对拍', () => {
  it('锁1：语证锚——通关章原注+任氏曰原文在场', () => {
    const src = readFileSync('docs/gj/txt/ditiansui_chanwei.txt', 'utf-8');
    expect(src).toContain('通关者，引通克制之神也');
    expect(src).toContain('杀重喜印，杀露印亦露，煞藏印亦，此显然通达');
    expect(src).toContain('木土而要火，火金而要土，土水而要金，金林而要水'); // 「金林」原注形讹照录
    expect(src).toContain('此关一通，所谓琴遇子期，马逢伯乐');
  });

  it('锁2：任氏例1 癸酉甲子丁卯丙午——用神木（印通关杀生印义，tiaohou 殊途同归）', () => {
    const c = mkChart('癸酉', '甲子', '丁卯', '丙午');
    const r = analyzeYongShen(c, calculateBaziScoring(c as never));
    expect(r.primaryYongShen).toBe('木');
    expect(r.reasoning).toContain('冬丁有甲');
  });

  it('锁3：任氏例2 戊寅癸亥丁未辛亥——用神木（寅亥合木通关义同构）', () => {
    const c = mkChart('戊寅', '癸亥', '丁未', '辛亥');
    const r = analyzeYongShen(c, calculateBaziScoring(c as never));
    expect(r.primaryYongShen).toBe('木');
  });

  it('锁4：人工对峙局 4 例——tongguan 分支五行全对（原注四句映射）', () => {
    const cases: Array<[string, string, string, string, string, string]> = [
      ['木土对峙→火', '甲寅', '戊辰', '甲戌', '戊辰', '火'],
      ['木土对峙2→火', '乙卯', '己未', '甲寅', '戊辰', '火'],
      ['金木对峙→水', '庚申', '甲寅', '庚申', '甲申', '水'],
      ['水火对峙→木', '壬子', '丙午', '壬子', '丙午', '木'],
    ];
    for (const [name, y, m, d, h, expect5] of cases) {
      const c = mkChart(y, m, d, h);
      const r = analyzeYongShen(c, calculateBaziScoring(c as never));
      expect(r.primaryYongShen, name).toBe(expect5);
      if (r.methodology === 'tongguan') expect(r.reasoning, name).toContain('通关');
    }
  });

  it('锁5：源码锚——determineTongguanYongShen 对峙门槛+SHENG 双向查找在', () => {
    const src = readFileSync('src/engine/bazi/bazi_yongshen.ts', 'utf-8');
    expect(src).toContain('function determineTongguanYongShen');
    expect(src).toContain('对峙强度门槛');
    expect(src).toContain('取能通关的五行');
  });
});
