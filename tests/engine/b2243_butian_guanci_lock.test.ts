/**
 * B2243 锁：步天经官财/向贵/破库/淫星坐马/四马安命（L1882-L1897）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessButianGuijian } from '../../src/engine/qizheng/qizheng_butian_jingju';
import type { StarPosition } from '../../src/engine/types';

const sp = (name: string, palace: string): StarPosition => ({
  name, longitude: 0, speed: 0.5, isRetrograde: false, palaceIndex: 0,
  palaceName: palace, mansionName: '危', mansionDegree: 1, mansionDegreeIn宿: 1, brightness: '明',
});
const R = '金星';
const guancai = (opts: Record<string, unknown>) =>
  assessButianGuijian({ stars: {}, mingGongName: '申', mingDuRuler: R, isDaytime: false, yearGan: '甲', ...opts } as never)
    .filter((n) => ['步天经官清要', '步天经财压官', '步天经财官两全'].includes(n.rule)).map((n) => n.rule);

describe('B2241 回归（富贵篇前 6 条不回退）', () => {
  it('昼生金曜/煞星自伏/朝君/母依/官星受制存续', () => {
    expect(assessButianGuijian({ stars: { 金星: sp('金星', '寅') }, mingGongName: '寅', mingDuRuler: R, isDaytime: true, yearGan: '甲' }).some((n) => n.rule === '步天经昼生金曜')).toBe(true);
    expect(assessButianGuijian({ stars: { 土星: sp('土星', '巳') }, mingGongName: '申', mingDuRuler: R, isDaytime: false, yearGan: '甲' }).some((n) => n.rule === '步天经煞星自伏')).toBe(true);
    expect(assessButianGuijian({ stars: { 金星: sp('金星', '子'), 火星: sp('火星', '子') }, mingGongName: '申', mingDuRuler: R, isDaytime: false, yearGan: '甲' }).some((n) => n.rule === '步天经官星受制')).toBe(true);
  });
});

describe('B2243 步天经官财两全/向贵/破库/淫星坐马/四马（L1882-L1897）', () => {
  it('r3 甲命官金财土俱现→两全', () => expect(guancai({ stars: { 金星: sp('金星', '子'), 土星: sp('土星', '丑') } as never })).toEqual(['步天经财官两全']));
  it('r4 财星缺→不判', () => expect(guancai({ stars: { 金星: sp('金星', '子') } as never })).toEqual([]));
  it('r5 甲人金星居丑天乙贵人→向贵', () => {
    expect(assessButianGuijian({ stars: { 金星: sp('金星', '丑') }, mingGongName: '申', mingDuRuler: R, isDaytime: false, yearGan: '甲' }).some((n) => n.rule === '步天经命主向贵')).toBe(true);
  });
  it('r6 甲人金星居卯非贵人→不判', () => {
    expect(assessButianGuijian({ stars: { 金星: sp('金星', '卯') }, mingGongName: '申', mingDuRuler: R, isDaytime: false, yearGan: '甲' }).some((n) => n.rule === '步天经命主向贵')).toBe(false);
  });
  it('r7 水命土星居辰库→破库', () => {
    expect(assessButianGuijian({ stars: { 土星: sp('土星', '辰') }, mingGongName: '亥', mingDuRuler: '水星', isDaytime: false, yearGan: '甲' }).some((n) => n.rule === '步天经凶神破库')).toBe(true);
  });
  it('r8 申年金星居寅驿马→淫星坐马', () => {
    expect(assessButianGuijian({ stars: { 金星: sp('金星', '寅') }, mingGongName: '酉', mingDuRuler: R, isDaytime: false, yearGan: '甲', yearZhi: '申' }).some((n) => n.rule === '步天经淫星坐马')).toBe(true);
  });
  it('r9 无yearZhi→坐马不判', () => {
    expect(assessButianGuijian({ stars: { 金星: sp('金星', '寅') }, mingGongName: '酉', mingDuRuler: R, isDaytime: false, yearGan: '甲' }).some((n) => n.rule === '步天经淫星坐马')).toBe(false);
  });
  it('r10 寅命→四马安命；丑命不判', () => {
    const f = (g: string) => assessButianGuijian({ stars: {}, mingGongName: g, mingDuRuler: R, isDaytime: false, yearGan: '甲' }).some((n) => n.rule === '步天经四马安命');
    expect(f('寅')).toBe(true); expect(f('丑')).toBe(false);
  });
  it('r11 引语异体对齐（堦/勲/飏）', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_butian_jingju.ts', 'utf-8');
    expect(d).toContain('职在堦墀'); expect(d).toContain('破驾勲'); expect(d).toContain('飏心风');
  });
});

describe('B2243 存续与落账', () => {
  it('r12 接线 yearZhi 存续', () => {
    expect(readFileSync('src/engine/processor_natal.ts', 'utf-8')).toContain('yearZhi: bazi.year.zhi');
    expect(readFileSync('src/engine/types.ts', 'utf-8')).toContain('qizhengButianGuijianNotes');
  });
  it('r13 台账 B2243（七百九十八）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2243（七百九十八');
  });
  it('r14 诚实不装登记', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('官财五行恒相生');
    expect(led).toContain('飞星破驾与十一断例⑭同域');
    expect(led).toContain('性别参数');
  });
  it('r15 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2241_butian_guijian_lock.test.ts', 'utf-8')).toContain('B2241');
    expect(readFileSync('tests/engine/b2242_yin3d_live_recheck173_lock.test.ts', 'utf-8')).toContain('B2242');
  });
});
