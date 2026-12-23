/**
 * B1301 永久测试：命海全编卷八外格五格实装（日德/玄武当权/天元一气/两干不杂/支辰一字）
 *
 * 语源：《新刻星平總會命海全編》卷八「子平诸格集解诗断」（識典古籍 HY1442
 * chapter 1kobozbi23jms，B1297 落盘）。锁：①条件判定矩阵（命中+不中）
 * ②破格（日支六冲）③ALL_PATTERNS 注册。
 */
import { describe, it, expect } from 'vitest';
import {
  detectBaziPatterns,
  getAllPatternDefinitions,
} from '../../src/engine/bazi/bazi_patterns';
import type { BaziChart, BaziScoring } from '../../src/engine/bazi/bazi_engine';

/** 最小 chart 构造器（仅格局判定所需字段） */
function chart(p: {
  y: string; m: string; d: string; h: string;
}): BaziChart {
  const mk = (gz: string) => ({
    ganzhi: gz, gan: gz[0], zhi: gz[1],
  });
  return {
    year: mk(p.y), month: mk(p.m), day: mk(p.d), hour: mk(p.h),
  } as unknown as BaziChart;
}

const SCORING = { tenGodScores: {} } as unknown as BaziScoring;
const names = (c: BaziChart) => detectBaziPatterns(c, SCORING).map((d) => d.patternName);

describe('B1301 命海卷八外格五格', () => {
  it('五格注册进 ALL_PATTERNS', () => {
    const defs = getAllPatternDefinitions().map((p) => p.name);
    for (const n of ['日德格', '玄武当权格', '天元一气格', '两干不杂格', '支辰一字格']) {
      expect(defs, `${n} 应注册`).toContain(n);
    }
  });

  it('日德格：五日命中 + 非五日不中', () => {
    // 庚辰日，柱支不冲辰
    expect(names(chart({ y: '甲子', m: '丙寅', d: '庚辰', h: '壬午' }))).toContain('日德格');
    // 戊辰日命中
    expect(names(chart({ y: '甲子', m: '丙寅', d: '戊辰', h: '壬子' }))).toContain('日德格');
    // 庚戌日不在五日（戌不在列表）
    expect(names(chart({ y: '甲子', m: '丙寅', d: '庚戌', h: '壬午' }))).not.toContain('日德格');
  });

  it('日德格破格：日支被六冲 → breakReasons 标注+置信度降（B497 体例）', () => {
    const c = chart({ y: '甲戌', m: '丙寅', d: '庚辰', h: '壬午' }); // 年支戌冲日支辰
    const hit = detectBaziPatterns(c, SCORING).find((d) => d.patternName === '日德格')!;
    expect(hit).toBeDefined();
    expect(hit.breakReasons?.join('')).toContain('六冲');
    expect(hit.confidence).toBeLessThan(0.5);
    expect(hit.details).toContain('破格');
  });

  it('玄武当权格：六日命中 + 冲破 + 非壬癸不中', () => {
    expect(names(chart({ y: '甲子', m: '丙寅', d: '壬午', h: '庚子' }))).toContain('玄武当权格');
    expect(names(chart({ y: '甲子', m: '丙寅', d: '癸未', h: '壬子' }))).toContain('玄武当权格');
    // 日支午被年支/时支子冲 → 破格标注
    const broken = detectBaziPatterns(chart({ y: '甲子', m: '丙寅', d: '壬午', h: '庚子' }), SCORING)
      .find((d) => d.patternName === '玄武当权格')!;
    expect(broken).toBeDefined();
    expect(broken.breakReasons?.join('')).toContain('六冲');
    expect(broken.confidence).toBeLessThan(0.5);
    // 非壬癸日
    expect(names(chart({ y: '甲子', m: '丙寅', d: '甲午', h: '庚午' }))).not.toContain('玄武当权格');
  });

  it('玄武当权格：无冲命中例（壬戌日，柱支无子）', () => {
    expect(names(chart({ y: '甲寅', m: '丙寅', d: '壬戌', h: '庚戌' }))).toContain('玄武当权格');
  });

  it('天元一气格：四干一字命中', () => {
    expect(names(chart({ y: '甲子', m: '甲戌', d: '甲寅', h: '甲子' }))).toContain('天元一气格');
    expect(names(chart({ y: '甲子', m: '丙寅', d: '甲寅', h: '甲子' }))).not.toContain('天元一气格');
  });

  it('两干不杂格：四干仅两字命中；一字（天元一气）不算两干', () => {
    expect(names(chart({ y: '甲子', m: '丙寅', d: '甲寅', h: '丙子' }))).toContain('两干不杂格');
    expect(names(chart({ y: '甲子', m: '甲戌', d: '甲寅', h: '甲子' }))).not.toContain('两干不杂格');
    // 三干不中
    expect(names(chart({ y: '甲子', m: '丙寅', d: '戊寅', h: '丙子' }))).not.toContain('两干不杂格');
  });

  it('支辰一字格：四支一字命中；含午戌冲例照常判定（原文未设破格）', () => {
    expect(names(chart({ y: '甲子', m: '丙子', d: '甲子', h: '丙子' }))).toContain('支辰一字格');
    expect(names(chart({ y: '甲子', m: '丙子', d: '甲子', h: '丙寅' }))).not.toContain('支辰一字格');
  });
});
