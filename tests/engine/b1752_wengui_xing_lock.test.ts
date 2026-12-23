/**
 * B1752 文星贵+天印贵锁测试（《三命通会》卷三 论太极贵 L586-587）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { WENXING_GUI, TIANYIN_GUI, assessWengui } from '../../src/engine/bazi/bazi_wengui_xing.ts';

describe('B1752 文星贵+天印贵', () => {
  it('表完备：文星/天印各十干全覆盖', () => {
    const gans = ['甲','乙','丙','丁','戊','己','庚','辛','壬','癸'];
    for (const g of gans) {
      expect(WENXING_GUI[g], `文星${g}`).toBeTruthy();
      expect(TIANYIN_GUI[g], `天印${g}`).toBeTruthy();
    }
  });

  it('原例锚：甲日见午 → 文星贵；庚年见午 → 天印贵', () => {
    const r = assessWengui('甲', '庚', [
      { gan: '庚', zhi: '午' }, { gan: '丁', zhi: '丑' },
      { gan: '甲', zhi: '子' }, { gan: '戊', zhi: '辰' },
    ]);
    expect(r.wenxing).toBe('午');
    expect(r.tianyin).toBe('午');
    expect(r.detail).toContain('文星贵');
    expect(r.detail).toContain('天印贵');
  });

  it('OCR 校正登记锁：「癸游」通行本癸卯脱字说明在案', () => {
    const mod = readFileSync('src/engine/bazi/bazi_wengui_xing.ts', 'utf-8');
    expect(mod).toContain('癸游');
    expect(mod).toContain('OCR 脱字校正登记');
  });

  it('负例：日年支均不命中文星/天印 → detail 空', () => {
    const r = assessWengui('壬', '辛', [
      { gan: '辛', zhi: '卯' }, { gan: '丁', zhi: '丑' },
      { gan: '壬', zhi: '子' }, { gan: '戊', zhi: '申' },
    ]);
    // 壬文星=寅（无）；辛天印=巳（无）→ 空
    expect(r.detail).toBe('');
  });

  it('诚实登记锁：太极本义/文昌贵/文誉贵/魁星科名 未混装', () => {
    const mod = readFileSync('src/engine/bazi/bazi_wengui_xing.ts', 'utf-8');
    for (const kw of ['taiji', '文昌贵', '文誉贵', '魁星科名']) {
      expect(mod).toContain(kw);
    }
  });

  it('接线锁：comprehensive_report 注入 B1752', () => {
    const src = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(src).toContain("from './bazi_wengui_xing.ts'");
    expect(src).toContain('assessWengui(');
    expect(src).toContain('B1752');
  });
});
