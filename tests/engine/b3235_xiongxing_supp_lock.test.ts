/**
 * B3235 锁：星平会海卷五凶星篇补二（地丧星/水消瓦解）+ 余域登记锚
 * 语料：docs/gj/txt/xingping_huihai_j5_xiongxing.txt
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessXiongXingHuihai } from '../../src/engine/bazi/bazi_xiongxing_huihai';

describe('B3235 凶星篇补二', () => {
  it('r1 地丧星：子生人前第三位在寅，柱见主难为妻', () => {
    const ns = assessXiongXingHuihai([
      { gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' },
      { gan: '戊', zhi: '辰' }, { gan: '庚', zhi: '午' },
    ]);
    const hit = ns.find((n) => n.sha === '地丧星');
    expect(hit).toBeTruthy();
    expect(hit?.verdict).toContain('子生人前第三位在寅');
    expect(hit?.verdict).toContain('难为妻');
    expect(hit?.negative).toBe(true);
  });
  it('r2 地丧星负例：丑年柱无卯', () => {
    const ns = assessXiongXingHuihai([
      { gan: '乙', zhi: '丑' }, { gan: '戊', zhi: '辰' },
      { gan: '庚', zhi: '午' }, { gan: '壬', zhi: '申' },
    ]);
    expect(ns.find((n) => n.sha === '地丧星')).toBeUndefined();
  });
  it('r3 水消瓦解：寅月查丑，柱见主破祖', () => {
    const ns = assessXiongXingHuihai([
      { gan: '甲', zhi: '戌' }, { gan: '戊', zhi: '寅' },
      { gan: '辛', zhi: '丑' }, { gan: '甲', zhi: '午' },
    ]);
    const hit = ns.find((n) => n.sha === '水消瓦解');
    expect(hit).toBeTruthy();
    expect(hit?.verdict).toContain('月支寅查破祖支在丑');
    expect(hit?.verdict).toContain('破祖');
    expect(hit?.negative).toBe(true);
  });
  it('r4 水消瓦解负例：寅月柱无丑', () => {
    const ns = assessXiongXingHuihai([
      { gan: '甲', zhi: '戌' }, { gan: '戊', zhi: '寅' },
      { gan: '庚', zhi: '申' }, { gan: '甲', zhi: '午' },
    ]);
    expect(ns.find((n) => n.sha === '水消瓦解')).toBeUndefined();
  });
  it('r5 语证锚（OCR 错讹照录：已/玻）', () => {
    const corpus = readFileSync('docs/gj/txt/xingping_huihai_j5_xiongxing.txt', 'utf-8');
    expect(corpus).toContain('正已二鼠三牛是');
    expect(corpus).toContain('主玻祖');
    expect(corpus).toContain('主难为妻');
  });
  it('r6 模块登记锚（余域诚实不装清单）', () => {
    const src = readFileSync('src/engine/bazi/bazi_xiongxing_huihai.ts', 'utf-8');
    expect(src).toContain('B3235');
    expect(src).toContain('八煞星/追魂星');
    expect(src).toContain('破家子');
  });
  it('r7 接线存续+台账 B3235（六百三十）', () => {
    expect(readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8')).toContain('assessXiongXingHuihai');
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B3235（六百三十');
  });
});
