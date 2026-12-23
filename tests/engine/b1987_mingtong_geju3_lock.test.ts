/**
 * B1987 锁：明通赋·格局三篇批——6 判据实装（东海徐子平撰易水万育吾解第六段）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessMingTongGeJu3 } from '../../src/engine/bazi/bazi_mingtong_geju3.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B1987 明通赋格局三篇批锁', () => {
  it('0.1 语证：格局三篇引语逐字在语料', () => {
    expect(corpus).toContain('日刃月刃及时刃逢官煞荣神功名葢世');
    expect(corpus).toContain('运元生发三财命强豹变');
    expect(corpus).toContain('年见正禄正印正财无破必承祖荫传芳');
    expect(corpus).toContain('日坐真宫真贵真印有成号曰福神治世');
    expect(corpus).toContain('月内偏财而无败无煞富出人间');
  });

  it('0.2 台账 B1987 条目已登记', () => {
    expect(ledger).toContain('B1987（五百四十二');
  });

  it('1.1 三刃格：戊日子月子刃? 用命例壬申壬子戊午乙卯（日刃+乙正官+无覊绊）', () => {
    const r = assessMingTongGeJu3(
      [
        { gan: '壬', zhi: '申' },
        { gan: '壬', zhi: '子' },
        { gan: '戊', zhi: '午' },
        { gan: '乙', zhi: '卯' },
      ],
      '戊', '子',
    );
    expect(r.hits.find((h) => h.rank === '三刃格')).toBeDefined();
  });

  it('1.2 月令专制七煞：甲日申月庚煞+寅通根+印食制化（癸申 壬申 甲寅 丙子）', () => {
    const r = assessMingTongGeJu3(
      [
        { gan: '癸', zhi: '申' },
        { gan: '壬', zhi: '申' },
        { gan: '甲', zhi: '寅' },
        { gan: '丙', zhi: '子' },
      ],
      '甲', '申',
    );
    expect(r.hits.find((h) => h.rank === '月令专制七煞')).toBeDefined();
  });

  it('1.3 运元生发三财：甲日巳月丙食神+己戊财透+寅通根（丁卯 己巳 甲寅 戊辰）', () => {
    const r = assessMingTongGeJu3(
      [
        { gan: '丁', zhi: '卯' },
        { gan: '己', zhi: '巳' },
        { gan: '甲', zhi: '寅' },
        { gan: '戊', zhi: '辰' },
      ],
      '甲', '巳',
    );
    expect(r.hits.find((h) => h.rank === '运元生发三财')).toBeDefined();
  });

  it('1.4 年见正禄：甲年干比肩+年支子无冲刑（甲子 癸酉 甲寅 丙子）', () => {
    const r = assessMingTongGeJu3(
      [
        { gan: '甲', zhi: '子' },
        { gan: '癸', zhi: '酉' },
        { gan: '甲', zhi: '寅' },
        { gan: '丙', zhi: '子' },
      ],
      '甲', '酉',
    );
    expect(r.hits.find((h) => h.rank === '年见正禄印财')).toBeDefined();
  });

  it('1.5 日坐真贵：癸巳日+无冲（戊午 壬戌 癸巳 丁巳）', () => {
    const r = assessMingTongGeJu3(
      [
        { gan: '戊', zhi: '午' },
        { gan: '壬', zhi: '戌' },
        { gan: '癸', zhi: '巳' },
        { gan: '丁', zhi: '巳' },
      ],
      '癸', '戌',
    );
    expect(r.hits.find((h) => h.rank === '日坐真贵')).toBeDefined();
  });

  it('1.6 月内偏财：甲日辰月戊偏财+无比劫七煞（丁卯 戊辰 甲子 丙寅）', () => {
    const r = assessMingTongGeJu3(
      [
        { gan: '丁', zhi: '卯' },
        { gan: '戊', zhi: '辰' },
        { gan: '甲', zhi: '子' },
        { gan: '丙', zhi: '寅' },
      ],
      '甲', '辰',
    );
    expect(r.hits.find((h) => h.rank === '月内偏财')).toBeDefined();
  });

  it('1.7 summary 6 条+接线', () => {
    const r = assessMingTongGeJu3(
      [
        { gan: '壬', zhi: '申' },
        { gan: '壬', zhi: '子' },
        { gan: '戊', zhi: '午' },
        { gan: '乙', zhi: '卯' },
      ],
      '戊', '子',
    );
    expect(r.summary!.split('/').length).toBe(6);
    expect(reportSrc).toContain('assessMingTongGeJu3');
    expect(reportSrc).toContain('【三命通会·明通赋·格局三篇·');
  });
});
