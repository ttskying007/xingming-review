import { describe, it, expect } from 'vitest';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianZuoyouXianTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

/**
 * B2697 — 左辅右弼入限吉凶诀锁（台账 562）
 * 语证：《紫微斗数全书》左辅篇 L2582-2589 / 右弼篇 L2609-2616：
 *   左辅吉「左辅限行福气深，常人富足累千金」/凶「不宜杀凑主悲哀；火铃空劫来相凑，财破人亡事事哀」
 *   右弼吉「右弼入限最为荣，人财兴旺必多能」/凶「右弼主限遇凶星，扫尽家资百不成…家破主伶仃」
 *   注解「左辅右弼是对星，同宫在丑力量最大」（同宫/对照加注记）
 * 口径：流年命宫坐左辅/右弼；吉=三方无火铃空劫；凶=会任一。
 * 注记级不改评分；keyYearTags 第 21 家族接线。
 */
const mk = (y: number, m: number, d: number, h: number) =>
  calculateZiweiChart({ lunarYear: y, lunarMonth: m, lunarDay: d, hour: h, yearGan: '甲', yearZhi: '子', gender: 'male' } as any);

describe('B2697 左辅右弼入限吉凶诀', () => {
  it('锁1：左辅吉——1980-03-15 h6 流年午左辅 → 福气深', () => {
    const c = mk(1980, 3, 15, 6);
    const tags = detectLiunianZuoyouXianTrigger('午', c);
    expect(tags.length).toBe(1);
    expect(tags[0]).toContain('福气深');
    expect(tags[0]).toContain('左辅篇');
  });

  it('锁2：左辅凶——1980-03-15 h0 流年午左辅会火铃空劫 → 悲哀', () => {
    const c = mk(1980, 3, 15, 0);
    const tags = detectLiunianZuoyouXianTrigger('午', c);
    expect(tags.length).toBe(1);
    expect(tags[0]).toContain('悲哀');
  });

  it('锁3：右弼吉——1980-03-15 h8 流年申右弼 → 最为荣', () => {
    const c = mk(1980, 3, 15, 8);
    const tags = detectLiunianZuoyouXianTrigger('申', c);
    expect(tags.length).toBe(1);
    expect(tags[0]).toContain('最为荣');
  });

  it('锁4：右弼凶——1980-03-15 h0 流年申右弼会凶星 → 伶仃', () => {
    const c = mk(1980, 3, 15, 0);
    const tags = detectLiunianZuoyouXianTrigger('申', c);
    expect(tags.length).toBe(1);
    expect(tags[0]).toContain('伶仃');
  });

  it('锁5：门控——非辅弼宫流年命 → 0（1980-03-15 h0 流年子）', () => {
    const c = mk(1980, 3, 15, 0);
    expect(detectLiunianZuoyouXianTrigger('子', c).length).toBe(0);
  });

  it('锁6：接线锚——keyYearTags 第 21 家族（引擎源含接线+语证锚句）', () => {
    const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('detectLiunianZuoyouXianTrigger(zhi, chart)');
    expect(src).toContain('左辅限行福气深常人富足累千金');
  });
});
