/**
 * B1785 倒插桃花实装锁——《三命通会》咸池专论：
 * 「卯人见寅午戌月日时，酉人见申子辰月日时反朝于年谓之倒插桃花」。
 * 判据：月日时三支均属同一三合局（groupKey 单源）且该局咸池（SANHE_TABLE.taohua 单源）== 年支。
 */
import { describe, it, expect } from 'vitest';
import { assessDaochaTaohua } from '../../src/engine/bazi/bazi_daocha_taohua.ts';
import { readFileSync } from 'fs';

describe('B1785 倒插桃花', () => {
  it('锁1 正例：卯人见寅午戌月日时（原注例）命中', () => {
    const r = assessDaochaTaohua('卯', '寅', '午', '戌');
    expect(r.hit).toBe(true);
    expect(r.reversedJu).toBe('寅午戌');
    expect(r.detail).toContain('反朝');
  });

  it('锁2 正例：酉人见申子辰月日时（原注例）命中', () => {
    expect(assessDaochaTaohua('酉', '申', '子', '辰').hit).toBe(true);
  });

  it('锁3 反例：月日时不同局 / 局咸池非年支 → 不命中', () => {
    expect(assessDaochaTaohua('卯', '寅', '午', '申').hit).toBe(false); // 时支离局
    expect(assessDaochaTaohua('子', '寅', '午', '戌').hit).toBe(false); // 火局咸池=卯≠子
  });

  it('锁4 src 级接线锁：bazi_comprehensive_report 调用并推入 huaqiNotes', () => {
    const src = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(src).toContain("import { assessDaochaTaohua } from './bazi_daocha_taohua.ts'");
    expect(src).toContain('assessDaochaTaohua(chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi)');
    expect(src).toContain('if (dct.detail) huaqiNotes.push(dct.detail)');
  });
});
