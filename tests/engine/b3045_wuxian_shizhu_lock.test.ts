/**
 * B3045 巫咸撮要第四切片锁（时柱句群 L370220+）
 * ① 触发：日禄归时不遇财印/时上偏财主妻灾/时上羊刃/偏官时上无情/六甲庚辛重/六丙居亥子无制；
 * ② verbatim 语证锚（OCR 变体：嵗=岁/綉=绣）；
 * ③ 对拍定谳：金神带煞 B2053/六乙鼠贵 B2047/正官逢合 readings 同象锚。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { assessWuXianCuoyao } from '../../src/engine/bazi/bazi_wuxian_cuoyao.ts';

const ROOT = resolve(__dirname, '../..');
const TONGHUI = readFileSync(resolve(ROOT, 'docs/gj/txt/sanming_tonghui.txt'), 'utf-8');
const MODULE = readFileSync(resolve(ROOT, 'src/engine/bazi/bazi_wuxian_cuoyao.ts'), 'utf-8');

const P = (gan: string, zhi: string) => ({ gan, zhi });

describe('b3045 巫咸撮要第四切片（时柱句群）', () => {
  it('①日禄归时：甲日寅时+干无财（土）印（水）→触发；有财→不触发', () => {
    const hit = assessWuXianCuoyao([P('甲', '戌'), P('丙', '子'), P('甲', '戌'), P('甲', '寅')], '甲')
      .find((h) => h.grid === '日禄归时');
    expect(hit).toBeTruthy();
    expect(hit!.quote).toBe('日禄归时不遇财印亦难发');
    const no = assessWuXianCuoyao([P('甲', '戌'), P('丙', '子'), P('甲', '戌'), P('己', '寅')], '甲')
      .find((h) => h.grid === '日禄归时');
    expect(no).toBeUndefined();
  });

  it('②时上偏财：乙日己时（偏财我克同性）→触发', () => {
    const hit = assessWuXianCuoyao([P('庚', '辰'), P('丁', '丑'), P('乙', '卯'), P('己', '卯')], '乙')
      .find((h) => h.grid === '时上偏财');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('主妻灾');
  });

  it('③时上羊刃：丙日午时→触发', () => {
    const hit = assessWuXianCuoyao([P('甲', '戌'), P('庚', '午'), P('丙', '申'), P('甲', '午')], '丙')
      .find((h) => h.grid === '时上羊刃');
    expect(hit).toBeTruthy();
    expect(hit!.quote).toBe('时上羊刃嵗遇偏正之财生凶祸');
  });

  it('④偏官无情：乙日辛时+柱无食神（阴火）→触发；有食神→不触发', () => {
    const hit = assessWuXianCuoyao([P('庚', '辰'), P('己', '丑'), P('乙', '卯'), P('辛', '巳')], '乙')
      .find((h) => h.grid === '偏官无情');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('无食神制化');
    const no = assessWuXianCuoyao([P('庚', '辰'), P('丁', '丑'), P('乙', '卯'), P('辛', '巳')], '乙')
      .find((h) => h.grid === '偏官无情');
    expect(no).toBeUndefined();
  });

  it('⑤六甲庚辛：甲日庚辛干≥2→触发；1 干→不触发', () => {
    const hit = assessWuXianCuoyao([P('辛', '未'), P('庚', '午'), P('甲', '戌'), P('癸', '酉')], '甲')
      .find((h) => h.grid === '六甲庚辛');
    expect(hit).toBeTruthy();
    expect(hit!.quote).toBe('六甲日遇庚辛若重多必主灾厄');
    const no = assessWuXianCuoyao([P('辛', '未'), P('丁', '卯'), P('甲', '戌'), P('癸', '酉')], '甲')
      .find((h) => h.grid === '六甲庚辛');
    expect(no).toBeUndefined();
  });

  it('⑥六丙居亥子：丙日亥子支≥2+干无木土→触发；有印→不触发', () => {
    const hit = assessWuXianCuoyao([P('庚', '子'), P('壬', '子'), P('丙', '申'), P('庚', '寅')], '丙')
      .find((h) => h.grid === '六丙居亥子');
    expect(hit).toBeTruthy();
    expect(hit!.quote).toBe('六丙身居亥子无制伏定是贫儒');
    const no = assessWuXianCuoyao([P('甲', '子'), P('壬', '子'), P('丙', '申'), P('庚', '寅')], '丙')
      .find((h) => h.grid === '六丙居亥子');
    expect(no).toBeUndefined();
  });

  it('⑦verbatim 语证+对拍定谳登记锚', () => {
    expect(TONGHUI.includes('时上偏财运至兄弟之位主妻灾时上羊刃嵗遇偏正之财生凶祸正官月上旺富贵双全偏官时上逢无情有祸')).toBe(true);
    expect(TONGHUI.includes('六甲日遇庚辛若重多必主灾厄六丙身居亥子无制伏定是贫儒')).toBe(true);
    expect(TONGHUI.includes('日禄归时不遇财印亦难发')).toBe(true);
    expect(MODULE).toContain('B2053 同象');
    expect(MODULE).toContain('B2047 同象');
    expect(MODULE).toContain('B3045');
  });
});
