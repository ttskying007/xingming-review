/**
 * B3023 锁：真亡劫 x149 + 旌旗煞 x150 + 英雄煞 x151（《三命通会》论劫煞亡神段尾 L779/L782）
 *
 * 语料锚（docs/gj/sanming_tonghui.html 剥标签行号）：
 * - L779「有眞亡刼寅午戌人见癸巳癸亥巳酉丑人见丙申丙寅申子辰人见丁亥丁巳亥卯未人见壬寅壬申独者主防」
 *   ——亡神位/劫煞位加特定干（癸丙丁壬）成干支对，四柱任见，独者主凶。
 * - L782「有刼煞相合如甲寅値己亥…壬申値丁巳十位在日上谓之旌旗煞在时上谓之英雄煞主武」
 *   ——年干合干×年支寅（配亥）/申（配巳），日柱=旌旗、时柱=英雄。
 * 同步：库 372→375 / 可算 264→267；calc 头注 B3023 ×3。
 */
import { describe, it, expect } from 'vitest';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib';
import { calcShensha } from '../../src/engine/bazi/shensha_calc';

const ids = SHENSHA_LIB.map((x) => x.id);
const byId = (id: string) => SHENSHA_LIB.find((x) => x.id === id)!;
const mk = (o: Partial<Parameters<typeof calcShensha>[0]>): Parameters<typeof calcShensha>[0] => ({
  yearGan: '甲', yearZhi: '子', monthGan: '丙', monthZhi: '寅',
  dayGan: '庚', dayZhi: '子', hourGan: '壬', hourZhi: '子', ...o,
});
const hit = (input: Parameters<typeof calcShensha>[0], id: string) =>
  calcShensha(input).filter((r) => r.id === id).flatMap((r) => r.trigger);

describe('B3023 真亡劫 x149（L779 四组干支对）', () => {
  it('库条目在位 +3 可算', () => {
    expect(ids).toContain('x149');
    expect(ids).toContain('x150');
    expect(ids).toContain('x151');
    expect(SHENSHA_LIB.length).toBe(376);
    expect(SHENSHA_LIB.filter((e) => e.method !== 'na' && !e.method.startsWith('alias:')).length).toBe(268);
  });
  it('正例：寅午戌人（丙午年）日柱癸巳=真亡命中', () => {
    const t = hit(mk({ yearGan: '丙', yearZhi: '午', dayGan: '癸', dayZhi: '巳' }), 'x149');
    expect(t).toContain('日柱');
  });
  it('正例：申子辰人（甲子年默认基面）时柱丁亥=真亡命中', () => {
    const t = hit(mk({ hourGan: '丁', hourZhi: '亥' }), 'x149');
    expect(t).toContain('时柱');
  });
  it('正例：巳酉丑人（乙酉年）日柱丙寅=真劫命中', () => {
    const t = hit(mk({ yearGan: '乙', yearZhi: '酉', dayGan: '丙', dayZhi: '寅' }), 'x149');
    expect(t).toContain('日柱');
  });
  it('负例：寅午戌人见壬午（干不合）不命中', () => {
    const t = hit(mk({ yearGan: '丙', yearZhi: '午', dayGan: '壬', dayZhi: '午' }), 'x149');
    expect(t).toEqual([]);
  });
  it('负例：默认基面（甲子年 庚子日 壬子时）不命中', () => {
    const t = hit(mk(), 'x149');
    expect(t).toEqual([]);
  });
});

describe('B3023 旌旗煞 x150 / 英雄煞 x151（L782 十位干合）', () => {
  it('正例：甲寅年 日柱己亥=旌旗命中', () => {
    const t = hit(mk({ yearGan: '甲', yearZhi: '寅', dayGan: '己', dayZhi: '亥' }), 'x150');
    expect(t).toContain('日柱');
  });
  it('正例：庚申年 时柱乙巳=英雄命中', () => {
    const t = hit(mk({ yearGan: '庚', yearZhi: '申', hourGan: '乙', hourZhi: '巳' }), 'x151');
    expect(t).toContain('时柱');
  });
  it('负例：甲寅年 日柱己巳（寅年只配亥支）不命中旌旗', () => {
    const t = hit(mk({ yearGan: '甲', yearZhi: '寅', dayGan: '己', dayZhi: '巳' }), 'x150');
    expect(t).toEqual([]);
  });
  it('负例：甲寅年 时柱己亥不命中旌旗（旌旗限日柱）', () => {
    const t = hit(mk({ yearGan: '甲', yearZhi: '寅', hourGan: '己', hourZhi: '亥' }), 'x150');
    expect(t).toEqual([]);
  });
  it('负例：甲子年（非寅申）日柱己亥不命中', () => {
    const t = hit(mk({ dayGan: '己', dayZhi: '亥' }), 'x150');
    expect(t).toEqual([]);
  });
  it('正例：壬寅年 时柱丁亥=英雄命中', () => {
    const t = hit(mk({ yearGan: '壬', yearZhi: '寅', hourGan: '丁', hourZhi: '亥' }), 'x151');
    expect(t).toContain('时柱');
  });
});
