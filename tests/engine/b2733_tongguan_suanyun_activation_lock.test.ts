/**
 * B2733 永久锁：岁运通关引动注记（B2732 差距②闭环——《滴天髓》通关章任氏「岁运逢印向而通之」实装）
 *
 * 语证：ditiansui_chanwei.txt L1575 任氏曰：「倘原局无印，必须岁运逢印，向而通之，
 *   或暗会明合而通之，局内有印，被财星损坏……得岁运相逢尤佳」「此关一通，所谓琴遇子期，
 *   马逢伯乐，求名者青钱万选」。
 * 口径：analyzeYongShenYearly 内 determineTongguanYongShen（本命对峙成立）→ 大运/流年
 *   干支任一五行=通关之神 → tongguanActivation={dayunHit,liunianHit,note}+overallDesc 附
 *   【通关引动】。纯注记不改评分（B2626 政策）。
 */
import { describe, it, expect } from 'vitest';
import { analyzeYongShenYearly } from '../../src/engine/bazi/bazi_yongshen.ts';
import { calculateBaziScoring } from '../../src/engine/bazi/bazi_scoring.ts';
import { readFileSync } from 'fs';

// 木土对峙局（B2732 锁4 例A 同构：甲寅 戊辰 甲戌 戊辰→tongguan=火），大运丙午（火）
const mkChart = () => ({
  majorLucks: [{ age: 1, startYear: 1985, ganzhi: '丙午' }], minorLucks: [],
  year: { gan: '甲', zhi: '寅' }, month: { gan: '戊', zhi: '辰' },
  day: { gan: '甲', zhi: '戌' }, hour: { gan: '戊', zhi: '辰' },
});

describe('B2733 岁运通关引动', () => {
  it('锁1：语证锚——任氏岁运通关原文在场', () => {
    const src = readFileSync('docs/gj/txt/ditiansui_chanwei.txt', 'utf-8');
    expect(src).toContain('必须岁运逢印，向而通之');
    expect(src).toContain('得岁运相逢尤佳');
  });

  it('锁2：对峙局+火运火年——双命中引动（dayun+liunian）', () => {
    const r = analyzeYongShenYearly(mkChart() as never, calculateBaziScoring(mkChart() as never), 1986);
    expect(r, '1986 演算应非 null').toBeTruthy();
    expect(r!.tongguanActivation, '通关引动应在场').toBeTruthy();
    expect(r!.tongguanActivation!.tongguanElement).toBe('火');
    expect(r!.tongguanActivation!.dayunHit).toBe(true);
    expect(r!.tongguanActivation!.liunianHit).toBe(true);
    expect(r!.tongguanActivation!.note).toContain('向而通之');
    expect(r!.tongguanActivation!.note).toContain('得岁运相逢尤佳');
  });

  it('锁3：overallDesc 附【通关引动】标记', () => {
    const c = mkChart();
    const r = analyzeYongShenYearly(c as never, calculateBaziScoring(c as never), 1986);
    expect(r!.overallDesc).toContain('【通关引动】');
  });

  it('锁4：非对峙局（B2732 例1 调候局）——不引动（tongguan 不适用）', () => {
    const c = { majorLucks: [{ age: 1, startYear: 1994, ganzhi: '甲子' }], minorLucks: [],
      year: { gan: '癸', zhi: '酉' }, month: { gan: '甲', zhi: '子' }, day: { gan: '丁', zhi: '卯' }, hour: { gan: '丙', zhi: '午' } };
    const r = analyzeYongShenYearly(c as never, calculateBaziScoring(c as never), 1996);
    expect(r?.tongguanActivation ?? undefined).toBeUndefined();
  });

  it('锁5：源码锚+纯注记不改评分——B2733 块与评分链无交集', () => {
    const src = readFileSync('src/engine/bazi/bazi_yongshen.ts', 'utf-8');
    expect(src).toContain('B2733 岁运通关引动注记');
    expect(src).toContain('tongguanActivation');
    // 注记块只改 overallDesc 文本拼接与新字段，不写 overall/xiDims/jiDims/dims——锚定代码顺序
    const actIdx = src.indexOf('B2733 岁运通关引动注记');
    const retIdx = src.indexOf("tenGod, shenshaActive, tongguanActivation }");
    expect(actIdx).toBeGreaterThan(0);
    expect(retIdx).toBeGreaterThan(actIdx);
  });
});
