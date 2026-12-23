/**
 * B3071 锁：造化论批二 6 判+人鉴论批二 3 判
 * 断言：①段锚语证在位②9 判正反例③防误触（零条件不触发）④接线锚。
 * 测试例逐判设计防同批误触（B3059/B3070 坑）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { assessZaohua2 } from '../../src/engine/bazi/bazi_zaohua_2.ts';

const corpus = readFileSync(resolve(__dirname, '../../docs/古籍原文/三命通会_殆知阁.txt'), 'utf-8');

const P = (g: string, z: string) => ({ gan: g, zhi: z });
const ranks = (r: ReturnType<typeof assessZaohua2>) => r.hits.map((h) => h.rank);

describe('B3071 造化论批二+人鉴论批二', () => {
  it('语料段锚在位（现行简体混排语证）', () => {
    expect(corpus).toContain('羊刃临于五鬼定须重犯徒流勾绞叠于三刑应是频遭编配');
    expect(corpus).toContain('时值空虚其子纵有不肖绝宫为鼓盆之煞胎宫为白虎之神');
    expect(corpus).toContain('官在禄乡伊尹负阿衡之位');
    expect(corpus).toContain('夹官夹贵日时值而峻宇雕梁');
    expect(corpus).toContain('妻位犯煞伤鸾之孤而鹄之寡');
    expect(corpus).toContain('咸池更会日宫縁妻致富');
  });

  it('①马头带剑：驿马坐金干（申子辰组马寅；庚寅柱）', () => {
    const r = assessZaohua2([P('壬', '申'), P('戊', '申'), P('庚', '寅'), P('壬', '午')], '壬');
    expect(ranks(r)).toContain('马头带剑');
    // 反例：驿马在柱但干非金
    const r2 = assessZaohua2([P('壬', '申'), P('戊', '申'), P('甲', '申'), P('甲', '寅')], '壬');
    expect(ranks(r2)).not.toContain('马头带剑');
  });

  it('②勾绞编配：勾绞支（年支±3）+三刑对组', () => {
    // 年支子→勾卯绞酉；柱含寅巳三刑对+卯（勾）
    const r = assessZaohua2([P('甲', '子'), P('丁', '卯'), P('甲', '寅'), P('己', '巳')], '甲');
    expect(ranks(r)).toContain('勾绞编配');
    // 反例：三刑在柱无勾绞支
    const r2 = assessZaohua2([P('甲', '戌'), P('丙', '寅'), P('甲', '寅'), P('己', '巳')], '甲');
    expect(ranks(r2)).not.toContain('勾绞编配');
  });

  it('③咸池日宫：咸池支==日支（寅午戌组咸池卯）', () => {
    const r = assessZaohua2([P('甲', '午'), P('丁', '卯'), P('丁', '卯'), P('庚', '午')], '甲');
    expect(ranks(r)).toContain('咸池日宫');
    // 反例：咸池在柱但落年支非日支
    const r2 = assessZaohua2([P('丁', '卯'), P('丙', '寅'), P('甲', '寅'), P('庚', '午')], '甲');
    expect(ranks(r2)).not.toContain('咸池日宫');
  });

  it('④鼓盆之煞：日支==日干绝位（壬日绝巳）', () => {
    const r = assessZaohua2([P('壬', '子'), P('庚', '戌'), P('壬', '申'), P('辛', '丑')], '壬');
    // 壬日绝=巳；改用正确例：日柱壬子→子非绝。直接构造日支巳：
    const r2 = assessZaohua2([P('壬', '子'), P('庚', '戌'), P('癸', '巳'), P('辛', '丑')], '壬');
    expect(ranks(r2)).toContain('鼓盆之煞');
    expect(ranks(r)).not.toContain('鼓盆之煞');
  });

  it('⑤胎宫白虎：日干胎位落日/时支（甲日胎酉）', () => {
    const r = assessZaohua2([P('甲', '戌'), P('丁', '卯'), P('丁', '卯'), P('己', '酉')], '甲');
    expect(ranks(r)).toContain('胎宫白虎');
  });

  it('⑥嗣续空虚：空亡临时支', () => {
    // 甲子日旬空戌亥：时柱乙亥
    const r = assessZaohua2([P('甲', '子'), P('丁', '卯'), P('甲', '子'), P('乙', '亥')], '甲');
    expect(ranks(r)).toContain('嗣续空虚');
  });

  it('⑦官在禄乡：正官自坐禄位（甲日辛官坐酉禄）', () => {
    const r = assessZaohua2([P('甲', '子'), P('丁', '卯'), P('甲', '辰'), P('辛', '酉')], '甲');
    expect(ranks(r)).toContain('官在禄乡'); // 酉=甲胎位+辰酉害同柱并触为设计内（语证两判同段并存）
    // 反例：七杀坐禄（庚坐申）非正官
    const r2 = assessZaohua2([P('甲', '子'), P('丁', '卯'), P('甲', '辰'), P('庚', '申')], '甲');
    expect(ranks(r2)).not.toContain('官在禄乡');
  });

  it('⑧夹官夹贵：日时夹官位/天乙（甲日官金→夹酉戌/丑未贵）', () => {
    // 日支未、时支酉：夹申（金=甲之官）
    const r = assessZaohua2([P('甲', '戌'), P('丁', '卯'), P('甲', '子'), P('癸', '酉')], '甲');
    // 日支子、时支戌：夹亥（非官非贵）→须真夹例：日支申时支戌夹酉=官
    const r3 = assessZaohua2([P('甲', '戌'), P('丁', '卯'), P('庚', '申'), P('甲', '戌')], '甲');
    expect(ranks(r3)).toContain('夹官夹贵');
    expect(ranks(r)).not.toContain('夹官夹贵');
  });

  it('⑨妻位犯煞：日支=本命羊刃或六害对（甲刃卯）', () => {
    // 正例1：乙卯日（日支=甲刃卯；寅丑无害对卯辰）
    const r3 = assessZaohua2([P('甲', '子'), P('丙', '寅'), P('乙', '卯'), P('己', '丑')], '甲');
    expect(ranks(r3)).toContain('妻位犯煞');
    // 正例2：日支辰（卯辰害对，卯在年支）
    const r4 = assessZaohua2([P('甲', '子'), P('丁', '卯'), P('戊', '辰'), P('庚', '午')], '甲');
    expect(ranks(r4)).toContain('妻位犯煞');
    // 反例：日支非刃非害（寅）
    const r2 = assessZaohua2([P('甲', '戌'), P('丁', '卯'), P('甲', '寅'), P('庚', '午')], '甲');
    expect(ranks(r2)).not.toContain('妻位犯煞');
  });

  it('接线锚+防误触零触发', () => {
    const src = readFileSync(resolve(__dirname, '../../src/engine/bazi/bazi_comprehensive_report.ts'), 'utf-8');
    expect(src).toContain("import { assessZaohua2 } from './bazi_zaohua_2.ts'");
    expect(src).toContain('【三命通会·${zh2.seg}·${zh2.rank}】');
    // 零触发例：无驿马金干/无勾绞三刑/无咸池日支/非绝胎/无空亡时/无官坐禄/无夹/非刃害
    const r = assessZaohua2([P('甲', '戌'), P('丁', '卯'), P('甲', '寅'), P('丙', '寅')], '甲');
    expect(r.hits.length).toBe(0);
  });
});
