/**
 * B1967 锁：憎爱赋·通滞篇第 6 批（收尾批）——4 判据实装（flat @401018 段）
 * 语证：「值生旺者未必无凶有情者通无情者滞有令者吉有冲者凶」
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessZengAiTongzhi } from '../../src/engine/bazi/bazi_zengai_tongzhi.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B1967 憎爱赋通滞篇锁', () => {
  it('0.1 语证：通滞篇引语逐字在语料', () => {
    expect(corpus).toContain('有情者通无情者滞有令者吉有冲者凶');
  });

  it('0.2 台账 B1967 条目已登记', () => {
    expect(ledger).toContain('B1967（五百二十二');
  });

  it('1.1 有情者通：甲日午月我生秀气（戊辰 庚午 甲申 辛未）', () => {
    const r = assessZengAiTongzhi(
      [
        { gan: '戊', zhi: '辰' },
        { gan: '庚', zhi: '午' },
        { gan: '甲', zhi: '申' },
        { gan: '辛', zhi: '未' },
      ],
      '甲', '午',
    );
    expect(r.hits.find((h) => h.rank === '有情者通')).toBeDefined();
  });

  it('1.2 无情者滞：乙日申月克我无印化无食制（己卯 甲申 乙酉 辛巳）', () => {
    const r = assessZengAiTongzhi(
      [
        { gan: '己', zhi: '卯' },
        { gan: '甲', zhi: '申' },
        { gan: '乙', zhi: '酉' },
        { gan: '辛', zhi: '巳' },
      ],
      '乙', '申',
    );
    expect(r.hits.find((h) => h.rank === '无情者滞')).toBeDefined();
  });

  it('1.3 有令者吉：甲日卯月得令（辛卯 丁卯 甲戌 丁卯）', () => {
    const r = assessZengAiTongzhi(
      [
        { gan: '辛', zhi: '卯' },
        { gan: '丁', zhi: '卯' },
        { gan: '甲', zhi: '戌' },
        { gan: '丁', zhi: '卯' },
      ],
      '甲', '卯',
    );
    expect(r.hits.find((h) => h.rank === '有令者吉')).toBeDefined();
  });

  it('1.4 有冲者凶：月支午冲年支子（戊子 庚午 甲申 辛未）', () => {
    const r = assessZengAiTongzhi(
      [
        { gan: '戊', zhi: '子' },
        { gan: '庚', zhi: '午' },
        { gan: '甲', zhi: '申' },
        { gan: '辛', zhi: '未' },
      ],
      '甲', '午',
    );
    const h = r.hits.find((x) => x.rank === '有冲者凶');
    expect(h).toBeDefined();
    expect(h!.verdict).toContain('年');
  });

  it('1.5 summary 4 条+接线', () => {
    const r = assessZengAiTongzhi(
      [
        { gan: '戊', zhi: '辰' },
        { gan: '庚', zhi: '午' },
        { gan: '甲', zhi: '申' },
        { gan: '辛', zhi: '未' },
      ],
      '甲', '午',
    );
    expect(r.summary!.split('/').length).toBe(4);
    expect(reportSrc).toContain('assessZengAiTongzhi');
    expect(reportSrc).toContain('【三命通会·憎爱赋·通滞篇·');
  });
});
