/**
 * B1787 回头破碎+双辰煞实装锁——《三命通会》咸池专论段：
 * 「酉命人见寅申己亥日时，丑命人见辰戌丑未日时谓之回头破碎」；
 * 「双辰者干支两位是也，如癸亥癸亥丙申丙申谓之亡刼双辰煞」。
 */
import { describe, it, expect } from 'vitest';
import { assessHuitouPohsui, assessShuangChenSha } from '../../src/engine/bazi/bazi_huitou_shuangchen.ts';
import { readFileSync } from 'fs';

describe('B1787 回头破碎+双辰煞', () => {
  it('锁1 回头破碎正例：酉命日时见申/亥', () => {
    const r = assessHuitouPohsui('酉', '申', '亥');
    expect(r.hit).toBe(true);
    expect(r.hitZhis).toEqual(['申', '亥']);
    expect(r.detail).toContain('回头破碎');
  });

  it('锁2 回头破碎反例：子命不判 / 酉命日时无原注支不判', () => {
    expect(assessHuitouPohsui('子', '申', '亥').hit).toBe(false);
    expect(assessHuitouPohsui('酉', '子', '卯').hit).toBe(false);
  });

  it('锁6 B3029 勘误补巳：酉命日见巳命中（同书破碎朝元段四孟互文）', () => {
    const r = assessHuitouPohsui('酉', '巳', '卯');
    expect(r.hit).toBe(true);
    expect(r.hitZhis).toEqual(['巳']);
    // 丑命四库不变
    expect(assessHuitouPohsui('丑', '巳', '卯').hit).toBe(false);
    expect(assessHuitouPohsui('丑', '未', '辰').hitZhis).toEqual(['未', '辰']);
  });

  it('锁3 双辰煞正例：癸亥癸亥丙申丙申（原注例）命中', () => {
    const r = assessShuangChenSha([
      { gan: '癸', zhi: '亥' }, { gan: '癸', zhi: '亥' },
      { gan: '丙', zhi: '申' }, { gan: '丙', zhi: '申' },
    ]);
    expect(r.hit).toBe(true);
    expect(r.pairs).toEqual(['癸亥', '丙申']);
  });

  it('锁4 双辰煞反例：单对重复不判（语料不足以定单对）', () => {
    expect(assessShuangChenSha([
      { gan: '癸', zhi: '亥' }, { gan: '癸', zhi: '亥' },
      { gan: '甲', zhi: '子' }, { gan: '乙', zhi: '丑' },
    ]).hit).toBe(false);
  });

  it('锁5 src 级接线锁：comprehensive_report 调用并推入 huaqiNotes', () => {
    const src = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(src).toContain("from './bazi_huitou_shuangchen.ts'");
    expect(src).toContain('assessHuitouPohsui(chart.year.zhi');
    expect(src).toContain('assessShuangChenSha(maPillars');
  });
});
