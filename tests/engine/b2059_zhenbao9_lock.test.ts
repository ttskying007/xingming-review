/**
 * B2059 锁：真宝赋批九——5 判据实装（土重厚载/木盛土厚/土居坤艮/刃禄透财/财星坐煞）
 * 判据教训：①戊己日+干戊己再现+支土≥2 与 木盛土厚/土居坤艮可共振（r3 例三 rank 共存合法）；②木盛土厚须寅午戌一字；③刃禄透财须刃支禄支俱见+财透；④财星坐煞须日支藏煞（丙日申支）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessZhenbao9 } from '../../src/engine/bazi/bazi_zhenbao_9.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2059 真宝赋批九锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('土重而支神厚载畏元武而喜青龙格局茍逢必膺大贵');
    expect(corpus).toContain('木盛而土厚逢荧顺东方而行坤地柱运顺和定显功名');
    expect(corpus).toContain('土多而居坤艮之上则天道下济而光眀');
    expect(corpus).toContain('刃逢禄马三竒得令透财为公侯一品之贵');
    expect(corpus).toContain('财星变徳而坐煞李靖兼文武全材');
  });
  it('0.2 台账 B2059 条目已登记', () => {
    expect(ledger).toContain('B2059（六百一十四');
  });
  it('1.1 土重厚载（戊己日+干再现+支土≥2）', () => {
    const r1 = assessZhenbao9(
      [
        { gan: '戊', zhi: '辰' },
        { gan: '戊', zhi: '戌' },
        { gan: '戊', zhi: '寅' },
        { gan: '丁', zhi: '丑' },
      ],
      '戊', '寅',
    );
    expect(r1.hits.find((h) => h.rank === '土重厚载')).toBeDefined();
    // 反例：干无戊己再现（岁癸）→ 不命中（dbg2 验证 r2=仅财星坐煞）
    const r1b = assessZhenbao9(
      [
        { gan: '癸', zhi: '丑' },
        { gan: '丁', zhi: '卯' },
        { gan: '戊', zhi: '寅' },
        { gan: '丁', zhi: '酉' },
      ],
      '戊', '卯',
    );
    expect(r1b.hits.find((h) => h.rank === '土重厚载')).toBeUndefined();
  });
  it('1.2 木盛土厚（甲乙干+支土≥2+寅午戌一字）', () => {
    const r2 = assessZhenbao9(
      [
        { gan: '甲', zhi: '辰' },
        { gan: '丁', zhi: '戌' },
        { gan: '戊', zhi: '子' },
        { gan: '癸', zhi: '丑' },
      ],
      '戊', '子',
    );
    expect(r2.hits.find((h) => h.rank === '木盛土厚')).toBeDefined();
  });
  it('1.3 土居坤艮（戊己岁月时干+支土根+月支寅）', () => {
    const r3 = assessZhenbao9(
      [
        { gan: '戊', zhi: '辰' },
        { gan: '甲', zhi: '寅' },
        { gan: '戊', zhi: '子' },
        { gan: '癸', zhi: '丑' },
      ],
      '戊', '寅',
    );
    expect(r3.hits.find((h) => h.rank === '土居坤艮')).toBeDefined();
    const r3b = assessZhenbao9(
      [
        { gan: '戊', zhi: '辰' },
        { gan: '丁', zhi: '卯' },
        { gan: '戊', zhi: '子' },
        { gan: '癸', zhi: '丑' },
      ],
      '戊', '卯',
    );
    expect(r3b.hits.find((h) => h.rank === '土居坤艮')).toBeUndefined();
  });
  it('1.4 刃禄透财（刃支+禄支+财透）', () => {
    const r4 = assessZhenbao9(
      [
        { gan: '戊', zhi: '寅' },
        { gan: '丁', zhi: '卯' },
        { gan: '甲', zhi: '戌' },
        { gan: '庚', zhi: '午' },
      ],
      '甲', '寅',
    );
    expect(r4.hits.find((h) => h.rank === '刃禄透财')).toBeDefined();
    const r4b = assessZhenbao9(
      [
        { gan: '戊', zhi: '寅' },
        { gan: '丁', zhi: '辰' },
        { gan: '甲', zhi: '戌' },
        { gan: '庚', zhi: '午' },
      ],
      '甲', '寅',
    );
    expect(r4b.hits.find((h) => h.rank === '刃禄透财')).toBeUndefined();
  });
  it('1.5 财星坐煞（财透+日支藏煞）', () => {
    const r5 = assessZhenbao9(
      [
        { gan: '辛', zhi: '卯' },
        { gan: '癸', zhi: '巳' },
        { gan: '丙', zhi: '申' },
        { gan: '丁', zhi: '酉' },
      ],
      '丙', '巳',
    );
    expect(r5.hits.find((h) => h.rank === '财星坐煞')).toBeDefined();
    const r5b = assessZhenbao9(
      [
        { gan: '辛', zhi: '卯' },
        { gan: '癸', zhi: '巳' },
        { gan: '丙', zhi: '辰' },
        { gan: '丁', zhi: '酉' },
      ],
      '丙', '巳',
    );
    expect(r5b.hits.find((h) => h.rank === '财星坐煞')).toBeUndefined();
  });
  it('1.6 summary 措辞+接线（真宝赋前缀续用）', () => {
    const r = assessZhenbao9(
      [
        { gan: '戊', zhi: '辰' },
        { gan: '戊', zhi: '戌' },
        { gan: '戊', zhi: '寅' },
        { gan: '丁', zhi: '丑' },
      ],
      '戊', '寅',
    );
    expect(r.summary).toContain('真宝赋批九');
    expect(reportSrc).toContain('assessZhenbao9');
    expect(reportSrc).toContain('B2059 真宝赋批九');
  });
});
