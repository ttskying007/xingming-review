/**
 * B1754 贵人夹印+文章印锁测试（《三命通会》卷三 论正印 L601-603）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { BENJIA_YIN, JIA_GUI_PAIR, WENZHANG_YIN, assessZhengyinVariants } from '../../src/engine/bazi/bazi_zhengyin_variants.ts';

describe('B1754 正印变体', () => {
  it('表完备：本家印四行/夹贵对二/文章印十组', () => {
    expect(BENJIA_YIN).toEqual({ 金: '乙丑', 木: '癸未', 火: '甲戌', 水: '壬辰' });
    expect(JIA_GUI_PAIR['戌']).toEqual(['酉', '亥']);
    expect(JIA_GUI_PAIR['辰']).toEqual(['卯', '巳']);
    expect(Object.keys(WENZHANG_YIN).length).toBe(10);
  });

  it('原例锚：火命（丙寅年纳音炉中火）柱见甲戌+酉+亥 → 贵人夹印', () => {
    const r = assessZhengyinVariants('丙寅', [
      { gan: '丁', zhi: '亥' }, { gan: '己', zhi: '酉' },
      { gan: '甲', zhi: '戌' }, { gan: '庚', zhi: '午' },
    ]);
    expect(r.jiayin).toBe('夹');
    expect(r.detail).toContain('贵人夹印');
  });

  it('负例：火命见甲戌但缺夹支 → 不命中', () => {
    const r = assessZhengyinVariants('丙寅', [
      { gan: '丁', zhi: '卯' }, { gan: '己', zhi: '未' },
      { gan: '甲', zhi: '戌' }, { gan: '庚', zhi: '午' },
    ]);
    expect(r.jiayin).toBe('');
  });

  it('文章印锚：戊寅年见癸未 → 文章印；负例同柱缺印 → 空', () => {
    const r = assessZhengyinVariants('戊寅', [
      { gan: '癸', zhi: '未' }, { gan: '甲', zhi: '子' },
      { gan: '丁', zhi: '卯' }, { gan: '庚', zhi: '午' },
    ]);
    expect(r.wenzhang).toBe('文');
    expect(r.detail).toContain('文章印');
    const miss = assessZhengyinVariants('戊寅', [
      { gan: '癸', zhi: '丑' }, { gan: '甲', zhi: '子' },
      { gan: '丁', zhi: '卯' }, { gan: '庚', zhi: '午' },
    ]);
    expect(miss.wenzhang).toBe('');
  });

  it('诚实登记锁：本家正印/华盖印/凤凰衔印/福聚印/祸聚印/临空印/自刑印 未实装', () => {
    const mod = readFileSync('src/engine/bazi/bazi_zhengyin_variants.ts', 'utf-8');
    for (const kw of ['本家正印', '华盖印', '凤凰衔印', '福聚印', '祸聚印', '临空印', '自刑印']) {
      expect(mod).toContain(kw);
    }
  });

  it('接线锁：comprehensive_report 注入 B1754', () => {
    const src = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(src).toContain("from './bazi_zhengyin_variants.ts'");
    expect(src).toContain('assessZhengyinVariants(');
    expect(src).toContain('B1754');
  });
});
