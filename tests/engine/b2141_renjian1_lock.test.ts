/**
 * B2141 锁：人鉴论批一（5 判据）
 * 判据：杀印相生/比肩重遇/印绶叠逢/劫财透年时/时支刑冲；引语逐字+正反例+接线。
 * 教训落锁：otherGans 按索引排除日柱（按值会滤掉所有同字干）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessRenjian1 } from '../../src/engine/bazi/bazi_renjian_1.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2141 人鉴论批一锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('煞印重旺而早入科名');
    expect(corpus).toContain('比肩重遇宜嗟范子之贫');
    expect(corpus).toContain('印绶叠逢可比老彭之夀');
    expect(corpus).toContain('劫财夺马歳时逢而蓬门瓮牖');
    expect(corpus).toContain('生时若遇刑冲一生屡空');
    expect(corpus).toContain('元妙论【一名碧渊赋一名千里马】');
  });
  it('0.2 台账 B2141 条目已登记', () => {
    expect(ledger).toContain('B2141（六百九十六');
  });
  it('1.1 杀印相生+比肩重遇（正例，三甲用例锁索引排除教训）', () => {
    const r1 = assessRenjian1([{ gan: '庚', zhi: '午' }, { gan: '壬', zhi: '申' }, { gan: '甲', zhi: '子' }, { gan: '戊', zhi: '辰' }], '甲');
    expect(r1.hits.map((h) => h.rank)).toEqual(['杀印相生']);
    const r2 = assessRenjian1([{ gan: '甲', zhi: '戌' }, { gan: '甲', zhi: '子' }, { gan: '甲', zhi: '午' }, { gan: '己', zhi: '巳' }], '甲');
    expect(r2.hits.map((h) => h.rank)).toEqual(['比肩重遇']);
  });
  it('1.2 印绶叠逢+劫财透年时（正例）', () => {
    const r3 = assessRenjian1([{ gan: '壬', zhi: '申' }, { gan: '癸', zhi: '酉' }, { gan: '甲', zhi: '子' }, { gan: '戊', zhi: '辰' }], '甲');
    expect(r3.hits.map((h) => h.rank)).toEqual(['印绶叠逢']);
    const r4 = assessRenjian1([{ gan: '乙', zhi: '亥' }, { gan: '壬', zhi: '申' }, { gan: '甲', zhi: '子' }, { gan: '乙', zhi: '丑' }], '甲');
    expect(r4.hits.map((h) => h.rank)).toEqual(['劫财透年时']);
  });
  it('1.3 时支刑冲+反例+summary', () => {
    const r5 = assessRenjian1([{ gan: '庚', zhi: '午' }, { gan: '戊', zhi: '辰' }, { gan: '甲', zhi: '子' }, { gan: '庚', zhi: '午' }], '甲');
    expect(r5.hits.map((h) => h.rank)).toEqual(['时支刑冲']);
    const r0 = assessRenjian1([{ gan: '庚', zhi: '申' }, { gan: '戊', zhi: '戌' }, { gan: '甲', zhi: '午' }, { gan: '辛', zhi: '酉' }], '甲');
    expect(r0.hits).toHaveLength(0);
    expect(r5.summary).toContain('人鉴论批一');
  });
  it('1.4 接线', () => {
    expect(reportSrc).toContain('assessRenjian1');
    expect(reportSrc).toContain('B2141 人鉴论批一');
  });
});
