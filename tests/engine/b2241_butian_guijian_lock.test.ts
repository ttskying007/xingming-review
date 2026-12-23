/**
 * B2241 锁：步天经富贵篇（L1866-L1881）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessButianGuijian } from '../../src/engine/qizheng/qizheng_butian_jingju';
import type { StarPosition } from '../../src/engine/types';

const sp = (name: string, palace: string): StarPosition => ({
  name, longitude: 0, speed: 0.5, isRetrograde: false,
  palaceIndex: 0, palaceName: palace, mansionName: '危', mansionDegree: 1,
  mansionDegreeIn宿: 1, brightness: '明',
});

describe('B2241 步天经富贵篇', () => {
  it('r1 昼生金临命闲神为祸', () => {
    const ns = assessButianGuijian({ stars: { 金星: sp('金星', '寅') }, mingGongName: '寅', mingDuRuler: '金星', isDaytime: true, yearGan: '甲' });
    expect(ns.some((n) => n.rule === '步天经昼生金曜')).toBe(true);
  });
  it('r2 昼生火临命有用为吉', () => {
    const ns = assessButianGuijian({ stars: { 火星: sp('火星', '寅') }, mingGongName: '寅', mingDuRuler: '金星', isDaytime: true, yearGan: '甲' });
    expect(ns.some((n) => n.rule === '步天经昼生火曜')).toBe(true);
  });
  it('r3 夜生不判昼夜星（B2454 语义化：B2243 四马安命/B2249 通关吉在寅宫必然新增，改断言昼星注记不出现）', () => {
    const ns = assessButianGuijian({ stars: { 金星: sp('金星', '寅') }, mingGongName: '寅', mingDuRuler: '金星', isDaytime: false, yearGan: '甲' });
    expect(ns.some((n) => n.rule === '步天经昼生金曜' || n.rule === '步天经昼生火曜')).toBe(false);
  });
  it('r4 申命土星居巳煞星自伏', () => {
    const ns = assessButianGuijian({ stars: { 土星: sp('土星', '巳') }, mingGongName: '申', mingDuRuler: '金星', isDaytime: false, yearGan: '甲' });
    expect(ns[0].rule).toBe('步天经煞星自伏');
  });
  it('r5 余气星不作仇星判（B2454 语义化：同 r3，断言煞星自伏不出现）', () => {
    const ns = assessButianGuijian({ stars: { 罗睺: sp('罗睺', '午') }, mingGongName: '申', mingDuRuler: '金星', isDaytime: false, yearGan: '甲' });
    expect(ns.some((n) => n.rule === '步天经煞星自伏')).toBe(false);
  });
  it('r6 亥命木主与太阳同宫朝君', () => {
    const ns = assessButianGuijian({ stars: { 木星: sp('木星', '子'), 太阳: sp('太阳', '子') }, mingGongName: '亥', mingDuRuler: '木星', isDaytime: false, yearGan: '甲' });
    expect(ns.some((n) => n.rule === '步天经主星朝君')).toBe(true);
  });
  it('r7 亥命水母依太阴大富（B2454：B2243 四马安命在亥宫新增注记，改断言母依日月存在）', () => {
    const ns = assessButianGuijian({ stars: { 水星: sp('水星', '子'), 太阴: sp('太阴', '子') }, mingGongName: '亥', mingDuRuler: '金星', isDaytime: false, yearGan: '甲' });
    expect(ns.some((n) => n.rule === '步天经母依日月')).toBe(true);
  });
  it('r8 太阴不作母星自指', () => {
    const ns = assessButianGuijian({ stars: { 太阴: sp('太阴', '子') }, mingGongName: '亥', mingDuRuler: '金星', isDaytime: false, yearGan: '甲' });
    expect(ns.some((n) => n.rule === '步天经母依日月')).toBe(false);
  });
  it('r9 甲人金官受火星制蹭蹬', () => {
    const ns = assessButianGuijian({ stars: { 金星: sp('金星', '子'), 火星: sp('火星', '子') }, mingGongName: '申', mingDuRuler: '金星', isDaytime: false, yearGan: '甲' });
    expect(ns[0].rule).toBe('步天经官星受制');
  });
  it('r10 官星无制不判（B2454 语义化：同 r3，断言官星受制不出现）', () => {
    const ns = assessButianGuijian({ stars: { 金星: sp('金星', '子') }, mingGongName: '申', mingDuRuler: '金星', isDaytime: false, yearGan: '甲' });
    expect(ns.some((n) => n.rule === '步天经官星受制')).toBe(false);
  });
  it('r11 午宫命无五行不判', () => {
    expect(assessButianGuijian({ stars: {}, mingGongName: '午', mingDuRuler: '金星', isDaytime: true, yearGan: '甲' })).toHaveLength(0);
  });
});
describe('B2241 存续与落账', () => {
  it('r12 接线存续', () => {
    const p = readFileSync('src/engine/processor_natal.ts', 'utf-8');
    expect(p).toContain('assessButianGuijian');
    expect(p).toContain('qizhengButianGuijianNotes, // B2241');
    expect(readFileSync('src/engine/types.ts', 'utf-8')).toContain('qizhengButianGuijianNotes');
  });
  it('r13 台账 B2241（七百九十六）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2241（七百九十六');
  });
  it('r14 诚实不装登记', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('L1868 行限冲太岁');
    expect(led).toContain('隔角加合天地人盘');
    expect(led).toContain('原文土命例泛化诚实注明');
  });
  it('r15 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2239_butian_yulun_lock.test.ts', 'utf-8')).toContain('B2239');
    expect(readFileSync('tests/engine/b2240_yin3d_live_recheck172_lock.test.ts', 'utf-8')).toContain('B2240');
  });
});
