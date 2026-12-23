/**
 * B5242 —— **「最低项为什么」不许拿"不计分因子"当原因**
 *
 * 现场：B5240 给 5 条恒 0 因子标了 `scoring: false`（龙脉长度/节数/不足方位警告/理想朝向/水系检测）。
 * 但 `pickLowestReason` 的规则 2 取的是「贡献 ≤ 0」—— `contribution: 0` **天然满足**，
 * 于是面板会渲染：
 *   「最低项 龙（62 分）为什么 · 龙脉长度（参考，不计分）：3.21km —— 仅作参考、未纳入评分」
 * 既误导（低分原因 ≠ 不参与评分的那一项）又自相矛盾。
 */
import { describe, it, expect } from 'vitest';
import { pickLowestReason } from '../../src/components/panels/yin/yin_lowest_reason';

const bd = (factors: any[], total = 60) => ({ dragon: { totalScore: total, factors } });

describe('B5242 剔除不计分因子', () => {
  it('① 不计分因子（contribution 0）不会被选为原因', () => {
    const r = pickLowestReason({
      dimensions: { dragon: 60, sand: 80, water: 80, xue: 80, facing: 80 },
      breakdowns: bd([
        { name: '穴位距龙脉距离', measurement: '30米', contribution: 12 },
        { name: '龙脉长度（参考，不计分）', measurement: '3.21km', contribution: 0, scoring: false },
        { name: '龙脉节数（参考，不计分）', measurement: '18个节点', contribution: 0, scoring: false },
      ]),
    });
    expect(r).toBeTruthy();
    expect(r!.factors.map((f) => f.name)).toEqual(['穴位距龙脉距离']);
    expect(r!.factors.some((f) => f.scoring === false)).toBe(false);
  });

  it('② 全是计分因子时行为不变（≤0 优先，最多 2 条）', () => {
    const r = pickLowestReason({
      dimensions: { water: 40, dragon: 80, sand: 80, xue: 80, facing: 80 },
      breakdowns: {
        water: {
          factors: [
            { name: '穿心煞', contribution: -20 },
            { name: '水路煞', contribution: -5 },
            { name: '环抱水', contribution: 8 },
          ],
        },
      } as any,
    });
    expect(r!.factors.map((f) => f.name)).toEqual(['穿心煞', '水路煞']);
  });

  it('③ 反证：只剔 scoring===false，未标标记的 0 仍然可以当原因（老口径不被顺带改掉）', () => {
    const r = pickLowestReason({
      dimensions: { sand: 50, dragon: 80, water: 80, xue: 80, facing: 80 },
      breakdowns: {
        sand: { factors: [{ name: '砂体朝向', contribution: 0 }, { name: '四象完整性加分', contribution: 3 }] },
      } as any,
    });
    expect(r!.factors.map((f) => f.name)).toEqual(['砂体朝向']);
  });

  it('④ 源码：过滤发生在"≤ 0"之前（顺序反了等于没修）', () => {
    const src = require('node:fs').readFileSync('src/components/panels/yin/yin_lowest_reason.ts', 'utf8');
    const iScoring = src.indexOf('f.scoring !== false');
    const iContrib = src.indexOf('(f.contribution ?? 0) <= 0');
    expect(iScoring).toBeGreaterThan(0);
    expect(iScoring).toBeLessThan(iContrib);
  });
});
