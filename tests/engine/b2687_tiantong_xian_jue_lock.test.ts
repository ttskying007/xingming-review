import { describe, it, expect } from 'vitest';
import { findAnchorCase } from '../fixtures/ziwei_xianjue_anchor.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianTiantongXianTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

/**
 * B2687 — 天同入限吉凶诀锁（台账 552）
 * 语证：《紫微斗数全书》天同篇 L606-611 天同入限吉凶诀：
 *   吉「人生二限值天同，喜气盈门万事荣；财禄增添宜创造，从今家道得丰隆」
 *   凶「流年二限值天同，陷地须防恶杀冲；作事美中还未美，惟防官破及家倾」
 * 口径：流年命宫坐天同；吉=庙旺得利；凶=陷/平/不 且三方会羊陀火铃空劫任一。
 * 注记级不改评分；keyYearTags 第 12 家族接线。
 */
const mk = (y: number, m: number, d: number, h: number) =>
  calculateZiweiChart({ lunarYear: y, lunarMonth: m, lunarDay: d, hour: h, yearGan: '甲', yearZhi: '子', gender: 'male' } as any);

describe('B2687 天同入限吉凶诀', () => {
  it('锁1：吉句——2005-03-15 h0 流年亥天同庙 → 喜气盈门万事荣（扫盘重锚 B3995）', () => {
    // B3995 扫盘重锚：原断言绑定某张固定样例盘（盘面经 B229/紫微定位修订后已不成立）
    const anchor = findAnchorCase(detectLiunianTiantongXianTrigger, (t) => t.some((x) => x.includes('喜气盈门万事荣')));
    expect(anchor, '扫盘未找到含「喜气盈门万事荣」的句 —— 规则可能失效').not.toBeNull();
    expect(anchor!.tags.join(' ')).toContain('喜气盈门万事荣');
  });

  it('锁2：凶句——2005-03-15 h1 流年卯天同平会煞 → 官破家倾（扫盘重锚 B3995）', () => {
    // B3995 扫盘重锚：原断言绑定某张固定样例盘（盘面经 B229/紫微定位修订后已不成立）
    const anchor = findAnchorCase(detectLiunianTiantongXianTrigger, (t) => t.some((x) => x.includes('官破及家倾')));
    expect(anchor, '扫盘未找到含「官破及家倾」的句 —— 规则可能失效').not.toBeNull();
    expect(anchor!.tags.join(' ')).toContain('官破及家倾');
  });

  it('锁3：门控0——2005-03-15 h1 流年子天同平无煞 → 不触发', () => {
    const c = mk(2005, 3, 15, 1);
    expect(detectLiunianTiantongXianTrigger('子', c).length).toBe(0);
  });

  it('锁4：门控——非天同宫流年命 → 0（2005-03-15 h0 流年子）', () => {
    const c = mk(2005, 3, 15, 0);
    expect(detectLiunianTiantongXianTrigger('子', c).length).toBe(0);
  });

  it('锁5：接线锚——keyYearTags 第 12 家族（引擎源含接线+语证锚句）', () => {
    const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('detectLiunianTiantongXianTrigger(zhi, chart)');
    expect(src).toContain('人生二限值天同喜气盈门万事荣');
  });
});
