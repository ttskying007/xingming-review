/**
 * B1753 学堂会食+官星学堂+真魁星锁测试（《三命通会》卷三 论学堂词馆 L591-597）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import {
  XUETANG_HUISHI, GUANXING_XUETANG, ZHEN_KUIXING, assessXuetangVariants,
} from '../../src/engine/bazi/bazi_xuetang_variants.ts';

describe('B1753 学堂词馆变体', () => {
  it('原例锚：甲日见丙寅 → 学堂会食；乙日见丁巳', () => {
    const r = assessXuetangVariants('甲', [
      { gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' },
      { gan: '丁', zhi: '卯' }, { gan: '庚', zhi: '午' },
    ]);
    expect(r.huishi).toBe('丙寅');
    expect(r.detail).toContain('学堂会食');
    const r2 = assessXuetangVariants('乙', [
      { gan: '甲', zhi: '子' }, { gan: '丁', zhi: '巳' },
      { gan: '丁', zhi: '卯' }, { gan: '庚', zhi: '午' },
    ]);
    expect(r2.huishi).toBe('丁巳');
  });

  it('派系分歧诚实锁：己日不装（辛长生分歧）', () => {
    const r = assessXuetangVariants('己', [
      { gan: '己', zhi: '丑' }, { gan: '辛', zhi: '子' },
      { gan: '丙', zhi: '寅' }, { gan: '庚', zhi: '午' },
    ]);
    expect(r.huishi).toBe('');
  });

  it('官星学堂锚：戊日见甲申 → 登科甲；庚日见丁巳', () => {
    const r = assessXuetangVariants('戊', [
      { gan: '戊', zhi: '子' }, { gan: '甲', zhi: '申' },
      { gan: '丁', zhi: '卯' }, { gan: '庚', zhi: '午' },
    ]);
    expect(r.guanxing).toBe('甲申');
    expect(r.detail).toContain('官星学堂');
    const r2 = assessXuetangVariants('庚', [
      { gan: '庚', zhi: '子' }, { gan: '丁', zhi: '巳' },
      { gan: '丁', zhi: '卯' }, { gan: '庚', zhi: '午' },
    ]);
    expect(r2.guanxing).toBe('丁巳');
  });

  it('真魁星锚：日柱庚戌 → 命中；负例柱无四位 → 空', () => {
    const r = assessXuetangVariants('甲', [
      { gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' },
      { gan: '庚', zhi: '戌' }, { gan: '丁', zhi: '卯' },
    ]);
    expect(r.kuixing).toBe('庚戌');
    const miss = assessXuetangVariants('甲', [
      { gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' },
      { gan: '庚', zhi: '申' }, { gan: '丁', zhi: '卯' },
    ]);
    expect(miss.kuixing).toBe('');
  });

  it('诚实登记锁：学堂正位 B268/会贵/子平异法/魁星一旬/壬癸官星缺 均在案', () => {
    const mod = readFileSync('src/engine/bazi/bazi_xuetang_variants.ts', 'utf-8');
    for (const kw of ['B268', '学堂会贵', '子平学堂异法', '魁星一旬十二位', '壬癸组原文缺失', '派系分歧']) {
      expect(mod).toContain(kw);
    }
  });

  it('接线锁：comprehensive_report 注入 B1753', () => {
    const src = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(src).toContain("from './bazi_xuetang_variants.ts'");
    expect(src).toContain('assessXuetangVariants(');
    expect(src).toContain('B1753');
  });
});
