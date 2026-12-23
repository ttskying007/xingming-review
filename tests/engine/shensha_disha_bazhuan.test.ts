/**
 * 批次37 回归：的煞起法按《三命通会·论暗金的煞》先天数四冲 + 八专日补戊戌
 * 文献：docs/古籍原文/三命通会_殆知阁.txt @95922（四仲巳/四孟酉/四季丑）、
 *       @15348（戊戌标「大败八专杖刑截路」）
 */
import { describe, it, expect } from 'vitest';
import { calcShensha, type ShenshaCalcInput } from '../../src/engine/bazi/shensha_calc';

function mkInput(overrides: Partial<ShenshaCalcInput> = {}): ShenshaCalcInput {
  return {
    yearGan: '甲', yearZhi: '子',
    monthGan: '丙', monthZhi: '寅',
    dayGan: '甲', dayZhi: '子',
    hourGan: '甲', hourZhi: '子',
    isFemale: false,
    ...overrides,
  } as ShenshaCalcInput;
}

function names(input: ShenshaCalcInput): string[] {
  const r = calcShensha(input) as { name: string }[];
  return r.map((x) => x.name);
}

describe('的煞（暗金的煞）· 三命通会先天数四冲口径', () => {
  it('四仲年支（子午卯酉）的煞在巳', () => {
    for (const z of ['子', '午', '卯', '酉']) {
      const has = names(mkInput({ yearZhi: z })).includes('的煞');
      // 四柱支=子/寅，日支子：子年→巳(四柱无巳不命中)；但日支同查——子→巳 亦无巳
      // 以年支为卯时四柱也无巳，故全不命中=正确（巳不在盘面）
      expect(has).toBe(false);
    }
  });
  it('四孟/四仲年支命中面受日支叠加——隔离日支后按年支断', () => {
    // 日支用辰（的煞→丑）隔离：年支巳（的煞→酉）四柱无酉 → 不命中
    expect(names(mkInput({ yearZhi: '巳', dayZhi: '辰' })).includes('的煞')).toBe(false);
    // 年支酉（的煞→巳）四柱无巳 → 不命中
    expect(names(mkInput({ yearZhi: '酉', dayZhi: '辰' })).includes('的煞')).toBe(false);
  });
  it('四季年支（辰戌丑未）的煞在丑——日柱丑时命中', () => {
    // 年支辰 → 的煞在丑；日柱癸丑 → 命中
    expect(names(mkInput({ yearZhi: '辰', dayGan: '癸', dayZhi: '丑' })).includes('的煞')).toBe(true);
    // 年支未 → 的煞在丑；日柱辛丑 → 命中
    expect(names(mkInput({ yearZhi: '未', dayGan: '辛', dayZhi: '丑' })).includes('的煞')).toBe(true);
  });
  it('四孟年支的煞在酉——时柱含酉时命中', () => {
    // 年支寅 → 的煞在酉；时柱辛酉 → 命中
    expect(names(mkInput({ yearZhi: '寅', hourGan: '辛', hourZhi: '酉' })).includes('的煞')).toBe(true);
    // 年支亥 → 的煞在酉；日柱乙酉 → 命中
    expect(names(mkInput({ yearZhi: '亥', dayGan: '乙', dayZhi: '酉' })).includes('的煞')).toBe(true);
  });
  it('四仲年支的煞在巳——日柱含巳时命中', () => {
    // 年支子 → 的煞在巳；日柱乙巳 → 命中
    expect(names(mkInput({ yearZhi: '子', dayGan: '乙', dayZhi: '巳' })).includes('的煞')).toBe(true);
    // 年支午 → 的煞在巳；日柱丁巳 → 命中
    expect(names(mkInput({ yearZhi: '午', dayGan: '丁', dayZhi: '巳' })).includes('的煞')).toBe(true);
  });
});

describe('八专日 · 补戊戌（三命通会纳音节戊戌标八专）', () => {
  it('戊戌日命中八专', () => {
    expect(names(mkInput({ dayGan: '戊', dayZhi: '戌' })).includes('八专')).toBe(true);
  });
  it('通行 8 日全命中、非八专日不命中', () => {
    for (const [g, z] of [['甲','寅'],['乙','卯'],['丁','未'],['己','未'],['庚','申'],['辛','酉'],['癸','丑']] as const) {
      expect(names(mkInput({ dayGan: g, dayZhi: z })).includes('八专')).toBe(true);
    }
    expect(names(mkInput({ dayGan: '甲', dayZhi: '子' })).includes('八专')).toBe(false);
  });
});

describe('月空·三命通会三合组取干（批次40 修复）', () => {
  it('寅午戌月→壬：柱天干壬命中', () => {
    // 月支午 → 月空在壬；时柱壬子 → 命中
    expect(names(mkInput({ monthZhi: '午', hourGan: '壬', hourZhi: '子' })).includes('月空')).toBe(true);
  });
  it('亥卯未月→庚、申子辰月→丙、巳酉丑月→甲', () => {
    expect(names(mkInput({ monthZhi: '卯', hourGan: '庚', hourZhi: '子' })).includes('月空')).toBe(true);
    expect(names(mkInput({ monthZhi: '子', hourGan: '丙', hourZhi: '子' })).includes('月空')).toBe(true);
    expect(names(mkInput({ monthZhi: '丑', hourGan: '甲', hourZhi: '子' })).includes('月空')).toBe(true);
  });
  it('对应干不在盘面不命中', () => {
    expect(names(mkInput({ monthZhi: '午' })).includes('月空')).toBe(false);
  });
  it('旧口径「月支+8 取支」不再生效', () => {
    // 午月旧口径+8=寅，柱支寅不应命中（除非干壬）
    expect(names(mkInput({ monthZhi: '午', hourGan: '甲', hourZhi: '寅' })).includes('月空')).toBe(false);
  });
});
