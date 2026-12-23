/**
 * B1981 锁：明通赋·得局朝元批——4 判据实装（东海徐子平撰易水万育吾解第三段）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessMingTongChaoYuan } from '../../src/engine/bazi/bazi_mingtong_chaoyuan.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B1981 明通赋得局朝元批锁', () => {
  it('0.1 语证：朝元引语逐字在语料', () => {
    expect(corpus).toContain('是故得局朝元非富则贵犯垣破局非天则贫');
    expect(corpus).toContain('得失均兼进退仍复');
    expect(corpus).toContain('如甲朝垣于寅忌申冲破若有二寅一申二甲一庚亦无害');
  });

  it('0.2 台账 B1981 条目已登记', () => {
    expect(ledger).toContain('B1981（五百三十六');
  });

  it('1.1 得局+朝元：甲木亥卯未全+卯同气（庚戌 丁亥 乙卯 辛未）', () => {
    const r = assessMingTongChaoYuan(
      [
        { gan: '庚', zhi: '戌' },
        { gan: '丁', zhi: '亥' },
        { gan: '乙', zhi: '卯' },
        { gan: '辛', zhi: '未' },
      ],
      '甲', '亥',
    );
    expect(r.hits.find((h) => h.rank === '得局')).toBeDefined();
    expect(r.hits.find((h) => h.rank === '朝元')).toBeDefined();
  });

  it('1.2 犯垣：癸日子被午冲（壬午 丙子 甲申 庚午）', () => {
    const r = assessMingTongChaoYuan(
      [
        { gan: '壬', zhi: '午' },
        { gan: '丙', zhi: '子' },
        { gan: '甲', zhi: '申' },
        { gan: '庚', zhi: '午' },
      ],
      '癸', '子',
    );
    expect(r.hits.find((h) => h.rank === '犯垣')).toBeDefined();
  });

  it('1.3 得失均兼：水局全+寅冲申（甲寅 壬子 壬辰 庚申）', () => {
    const r = assessMingTongChaoYuan(
      [
        { gan: '甲', zhi: '寅' },
        { gan: '壬', zhi: '子' },
        { gan: '壬', zhi: '辰' },
        { gan: '庚', zhi: '申' },
      ],
      '壬', '子',
    );
    expect(r.hits.find((h) => h.rank === '得失均兼')).toBeDefined();
  });

  it('1.4 summary 4 条+接线', () => {
    const r = assessMingTongChaoYuan(
      [
        { gan: '庚', zhi: '戌' },
        { gan: '丁', zhi: '亥' },
        { gan: '乙', zhi: '卯' },
        { gan: '辛', zhi: '未' },
      ],
      '甲', '亥',
    );
    expect(r.summary!.split('/').length).toBe(5);
    expect(reportSrc).toContain('assessMingTongChaoYuan');
    expect(reportSrc).toContain('【三命通会·明通赋·朝元篇·');
  });
});
