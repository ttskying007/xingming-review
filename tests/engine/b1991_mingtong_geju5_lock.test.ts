/**
 * B1991 锁：明通赋·格局五篇批——4 判据实装（东海徐子平撰易水万育吾解第八段）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessMingTongGeJu5 } from '../../src/engine/bazi/bazi_mingtong_geju5.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B1991 明通赋格局五篇批锁', () => {
  it('0.1 语证：格局五篇引语逐字在语料', () => {
    expect(corpus).toContain('胎生元命无财星为赤子承恩之宠');
    expect(corpus).toContain('岁运冲开合去官清名显犹嫌过制最忌争强');
    expect(corpus).toContain('天元无气却宜中下兴隆');
    expect(corpus).toContain('年本偏官须忌始终尅害');
  });
  it('0.2 台账 B1991 条目已登记', () => {
    expect(ledger).toContain('B1991（五百四十六');
  });
  it('1.1 胞胎格：乙酉日自坐绝地+无财星（癸未 乙酉 乙酉 甲申）', () => {
    const r = assessMingTongGeJu5(
      [
        { gan: '癸', zhi: '未' },
        { gan: '乙', zhi: '酉' },
        { gan: '乙', zhi: '酉' },
        { gan: '甲', zhi: '申' },
      ],
      '乙', '酉',
    );
    expect(r.hits.find((h) => h.rank === '胞胎格')).toBeDefined();
  });
  it('1.2 官煞混杂有制：庚日午月丁正官+丙七煞+丁被壬合（壬申 丁午 庚辰 丙子）', () => {
    const r = assessMingTongGeJu5(
      [
        { gan: '壬', zhi: '申' },
        { gan: '丁', zhi: '午' },
        { gan: '庚', zhi: '辰' },
        { gan: '丙', zhi: '子' },
      ],
      '庚', '午',
    );
    expect(r.hits.find((h) => h.rank === '官煞混杂有制')).toBeDefined();
  });
  it('1.3 天元无气印扶：甲日申月失令+亥子水印≥2（癸亥 壬申 甲子 乙亥）', () => {
    const r = assessMingTongGeJu5(
      [
        { gan: '癸', zhi: '亥' },
        { gan: '壬', zhi: '申' },
        { gan: '甲', zhi: '子' },
        { gan: '乙', zhi: '亥' },
      ],
      '甲', '申',
    );
    expect(r.hits.find((h) => h.rank === '天元无气印扶')).toBeDefined();
  });
  it('1.4 年本偏官：甲年庚七煞+印食制化（庚申 癸未 甲子 丙子）', () => {
    const r = assessMingTongGeJu5(
      [
        { gan: '庚', zhi: '申' },
        { gan: '癸', zhi: '未' },
        { gan: '甲', zhi: '子' },
        { gan: '丙', zhi: '子' },
      ],
      '甲', '未',
    );
    expect(r.hits.find((h) => h.rank === '年本偏官')).toBeDefined();
  });
  it('1.5 summary 4 条+接线', () => {
    const r = assessMingTongGeJu5(
      [
        { gan: '癸', zhi: '未' },
        { gan: '乙', zhi: '酉' },
        { gan: '乙', zhi: '酉' },
        { gan: '甲', zhi: '申' },
      ],
      '乙', '酉',
    );
    expect(r.summary!.split('/').length).toBe(4);
    expect(reportSrc).toContain('assessMingTongGeJu5');
    expect(reportSrc).toContain('【三命通会·明通赋·格局五篇·');
  });
});
