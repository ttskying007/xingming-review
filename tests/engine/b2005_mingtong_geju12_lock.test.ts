/**
 * B2005 锁：明通赋·格局十二篇批——4 判据实装（六阴朝阳/刑合/壬骑龙背/合官合财）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessMingTongGeJu12 } from '../../src/engine/bazi/bazi_mingtong_geju12.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2005 明通赋格局十二篇批锁', () => {
  it('0.1 语证：格局十二篇引语逐字在语料', () => {
    expect(corpus).toContain('六辛日而无午字得戊子时辛合丙官为贵');
    expect(corpus).toContain('六癸日而无干土得甲寅时寅刑巳格尤竒');
    expect(corpus).toContain('阳水叠逢辰位无冲尅壬骑龙背非常');
    expect(corpus).toContain('合官合财作公卿防休囚尅害之辱');
  });
  it('0.2 台账 B2005 条目已登记', () => {
    expect(ledger).toContain('B2005（五百六十');
  });
  it('1.1 六阴朝阳：注例（戊辰 辛酉 辛丑 戊子）', () => {
    const r = assessMingTongGeJu12(
      [
        { gan: '戊', zhi: '辰' },
        { gan: '辛', zhi: '酉' },
        { gan: '辛', zhi: '丑' },
        { gan: '戊', zhi: '子' },
      ],
      '辛', '酉',
    );
    expect(r.hits.find((h) => h.rank === '六阴朝阳')).toBeDefined();
  });
  it('1.2 刑合：注例（乙未 甲申 癸酉 甲寅）', () => {
    const r = assessMingTongGeJu12(
      [
        { gan: '乙', zhi: '未' },
        { gan: '甲', zhi: '申' },
        { gan: '癸', zhi: '酉' },
        { gan: '甲', zhi: '寅' },
      ],
      '癸', '申',
    );
    expect(r.hits.find((h) => h.rank === '刑合')).toBeDefined();
  });
  it('1.3 壬骑龙背：注例（壬辰 甲辰 壬辰 壬寅）', () => {
    const r = assessMingTongGeJu12(
      [
        { gan: '壬', zhi: '辰' },
        { gan: '甲', zhi: '辰' },
        { gan: '壬', zhi: '辰' },
        { gan: '壬', zhi: '寅' },
      ],
      '壬', '辰',
    );
    expect(r.hits.find((h) => h.rank === '壬骑龙背')).toBeDefined();
  });
  it('1.4 合官/合财：甲日己透合财+乙日庚透合官', () => {
    const r4 = assessMingTongGeJu12(
      [
        { gan: '甲', zhi: '戌' },
        { gan: '己', zhi: '巳' },
        { gan: '甲', zhi: '子' },
        { gan: '庚', zhi: '午' },
      ],
      '甲', '巳',
    );
    expect(r4.hits.find((h) => h.rank === '合财')).toBeDefined();
    const r5 = assessMingTongGeJu12(
      [
        { gan: '庚', zhi: '辰' },
        { gan: '丁', zhi: '丑' },
        { gan: '乙', zhi: '亥' },
        { gan: '戊', zhi: '寅' },
      ],
      '乙', '丑',
    );
    expect(r5.hits.find((h) => h.rank === '合官')).toBeDefined();
  });
  it('1.5 summary 5 条+接线', () => {
    const r = assessMingTongGeJu12(
      [
        { gan: '戊', zhi: '辰' },
        { gan: '辛', zhi: '酉' },
        { gan: '辛', zhi: '丑' },
        { gan: '戊', zhi: '子' },
      ],
      '辛', '酉',
    );
    expect(r.summary!.split('/').length).toBe(5);
    expect(reportSrc).toContain('assessMingTongGeJu12');
    expect(reportSrc).toContain('【三命通会·明通赋·格局十二篇·');
  });
});
