/** B2482 锁：第611篇丁-辛段覆盖度审计收尾（看命捷法全篇闭合）
 *
 * 逐段三态结论：
 *   丁段（身命皆吉+好限→发旺）= 语义已实现（限运框架 bazi 大运流年 + ziwei 四层
 *   流年在案；「身命吉+限好」为断语层复合判断，无独立触发条件可提取——非缺陷）
 *   戊段（根源坚固纵杀凑凶中有救）= 已实现（PatternRescue 救应机制 ziwei_patterns
 *   RESCUE_RULES；命无正曜下格在库）
 *   己段（命无吉曜横发横败）= 语义已实现（下格逻辑「命无正曜」+限运退气）
 *   庚段（大小二限逢煞决死）= 诚实不实装——韫龄原注明言「本人不喜论生死之说」
 *   且倒限法未建；B1776 死亡红线（卒年禁输出）反向约束，绝不可实装生死决
 *   辛段（女命宫强煞会断语）= 已实现——女命格库 20+ 格（机月同梁女命/贞烈贤淑格/
 *   旺夫益子格/女命桃花犯主等）覆盖核心语义
 * 本锁固化：第611篇 甲乙丙=6 格实装 + 丁戊己辛=语义已被现有机制覆盖 + 庚=诚实不实装。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { ZIWEI_PATTERNS } from '../../src/engine/ziwei/ziwei_patterns';

const SRC = 'src/engine/ziwei/ziwei_patterns.ts';

describe('B2482 第611篇丁-辛段覆盖度锁', () => {
  it('锁1 看命捷法恰 6 格（甲乙丙段实装面闭合，庚段无生死格混入）', () => {
    const jieFa = ZIWEI_PATTERNS.filter((p) => p.source.includes('看命捷法')).map((p) => p.name);
    expect(jieFa.sort()).toEqual([
      '纳音主星得地', '纳音主星刑忌', '命主得地', '帝相得地', '太阳得度', '太阴庙旺',
    ].sort());
    expect(jieFa.some((n) => /死|亡|寿/.test(n))).toBe(false);
  });

  it('锁2 救应机制在案（戊段「凶中有救」语义）+ 下格「命无正曜」在库（己段语义）', () => {
    const src = readFileSync(SRC, 'utf-8');
    expect(src).toContain('RESCUE_RULES');
    expect(ZIWEI_PATTERNS.some((p) => p.name === '命无正曜' && p.level === 'inferior')).toBe(true);
  });

  it('锁3 女命格库 ≥15（辛段「财田夫子吉曜吉断」语义覆盖面）', () => {
    const nv = ZIWEI_PATTERNS.filter((p) => p.name.includes('女命') || p.name.includes('贞烈') || p.name.includes('旺夫'));
    expect(nv.length).toBeGreaterThanOrEqual(15);
  });
});
