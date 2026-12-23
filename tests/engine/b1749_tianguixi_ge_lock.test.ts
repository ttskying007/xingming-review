/**
 * B1749 天乙贵人细分格锁测试（《三命通会》卷三 论天乙贵人 L559-560）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { assessTianguixi } from '../../src/engine/bazi/bazi_tianguixi_ge.ts';

describe('B1749 天乙贵人细分格', () => {
  it('原例锚：甲日日时带甲/戊/庚一字 → 干夹贵神主显异', () => {
    const hits = assessTianguixi('甲', [
      { gan: '壬', zhi: '申' }, { gan: '丁', zhi: '丑' },
      { gan: '甲', zhi: '子' }, { gan: '戊', zhi: '辰' },
    ]);
    const g = hits.find(h => h.ge === '干夹贵神');
    expect(g).toBeDefined();
    expect(g!.detail).toContain('显异');
  });

  it('负例：甲日日时无甲戊庚 → 不命中；乙日 → 不命中', () => {
    expect(assessTianguixi('甲', [
      { gan: '壬', zhi: '申' }, { gan: '丁', zhi: '丑' },
      { gan: '丙', zhi: '子' }, { gan: '辛', zhi: '卯' },
    ]).some(h => h.ge === '干夹贵神')).toBe(false);
    expect(assessTianguixi('乙', [
      { gan: '壬', zhi: '申' }, { gan: '丁', zhi: '丑' },
      { gan: '甲', zhi: '子' }, { gan: '戊', zhi: '辰' },
    ]).some(h => h.ge === '干夹贵神')).toBe(false);
  });

  it('夹贵逢六合：癸日见辰+癸酉 → 大富贵；丙日见戌+丁卯 → 大富贵', () => {
    const r = assessTianguixi('癸', [
      { gan: '壬', zhi: '戌' }, { gan: '癸', zhi: '酉' },
      { gan: '癸', zhi: '未' }, { gan: '壬', zhi: '辰' },
    ]);
    expect(r.some(h => h.ge === '夹贵逢六合' && h.detail.includes('大富贵'))).toBe(true);
    const c = assessTianguixi('丙', [
      { gan: '庚', zhi: '寅' }, { gan: '丁', zhi: '卯' },
      { gan: '丙', zhi: '戌' }, { gan: '戊', zhi: '子' },
    ]);
    expect(c.some(h => h.ge === '夹贵逢六合')).toBe(true);
  });

  it('夹贵负例：癸日见辰无癸酉柱 → 不命中', () => {
    expect(assessTianguixi('癸', [
      { gan: '壬', zhi: '戌' }, { gan: '辛', zhi: '酉' },
      { gan: '癸', zhi: '未' }, { gan: '壬', zhi: '辰' },
    ]).some(h => h.ge === '夹贵逢六合')).toBe(false);
  });

  it('诚实登记锁：天乙扶身/活禄贵人/福星贵人/贵合贵食 未实装', () => {
    const mod = readFileSync('src/engine/bazi/bazi_tianguixi_ge.ts', 'utf-8');
    for (const kw of ['天乙扶身', '活禄贵人', '福星贵人', '贵合贵食', '干将支帅']) {
      expect(mod).toContain(kw);
    }
  });

  it('接线锁：comprehensive_report 注入 B1749', () => {
    const src = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(src).toContain("from './bazi_tianguixi_ge.ts'");
    expect(src).toContain('assessTianguixi(');
    expect(src).toContain('B1749');
  });
});
