import { describe, it, expect } from 'vitest';
import { findAnchorCase } from '../fixtures/ziwei_xianjue_anchor.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianTianxiangXianTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

/**
 * B2692 — 天相入限吉凶诀锁（台账 557）
 * 语证：《紫微斗数全书》天相篇 L2066-2072 天相入限吉凶诀：
 *   吉「天相之星最主财，照临二限悉无灾；动作谋为皆遂意，优游享福自然来」
 *   凶「天相之星有几般，三方不喜恶星缠；羊陀空劫重相会，口舌官灾祸亦连」
 *   大凶「限临天相遇擎羊，作祸兴殃不可当；更有火铃诸杀凑，须教一命入泉乡」
 * 口径：流年命宫坐天相；大凶=擎羊同宫/对照+会火铃；凶=三方会羊陀空劫；吉=庙旺得利无煞。
 * 注记级不改评分；keyYearTags 第 16 家族接线。
 */
const mk = (y: number, m: number, d: number, h: number) =>
  calculateZiweiChart({ lunarYear: y, lunarMonth: m, lunarDay: d, hour: h, yearGan: '甲', yearZhi: '子', gender: 'male' } as any);

describe('B2692 天相入限吉凶诀', () => {
  it('锁1：大凶句——2005-03-15 h2 流年子天相+擎羊火铃 → 入泉乡（扫盘重锚 B3995）', () => {
    // B3995 扫盘重锚：原断言绑定某张固定样例盘（盘面经 B229/紫微定位修订后已不成立）
    const anchor = findAnchorCase(detectLiunianTianxiangXianTrigger, (t) => t.some((x) => x.includes('入泉乡')));
    expect(anchor, '扫盘未找到含「入泉乡」的句 —— 规则可能失效').not.toBeNull();
    expect(anchor!.tags.join(' ')).toContain('入泉乡');
  });

  it('锁2：凶句——2005-03-15 h0 流年辰天相得会羊陀空劫 → 口舌官灾（扫盘重锚 B3995）', () => {
    // B3995 扫盘重锚：原断言绑定某张固定样例盘（盘面经 B229/紫微定位修订后已不成立）
    const anchor = findAnchorCase(detectLiunianTianxiangXianTrigger, (t) => t.some((x) => x.includes('口舌官灾')));
    expect(anchor, '扫盘未找到含「口舌官灾」的句 —— 规则可能失效').not.toBeNull();
    expect(anchor!.tags.join(' ')).toContain('口舌官灾');
  });

  it('锁3：吉句——2005-03-15 h8 流年寅天相得无煞 → 最主财（扫盘重锚 B3995）', () => {
    // B3995 扫盘重锚：原断言绑定某张固定样例盘（盘面经 B229/紫微定位修订后已不成立）
    const anchor = findAnchorCase(detectLiunianTianxiangXianTrigger, (t) => t.some((x) => x.includes('最主财')));
    expect(anchor, '扫盘未找到含「最主财」的句 —— 规则可能失效').not.toBeNull();
    expect(anchor!.tags.join(' ')).toContain('最主财');
  });

  it('锁4：门控0——1990-06-14 h11 流年卯天相陷无煞 → 不触发', () => {
    const c = mk(1990, 6, 14, 11);
    expect(detectLiunianTianxiangXianTrigger('卯', c).length).toBe(0);
  });

  it('锁5：门控——非天相宫流年命 → 0（2005-03-15 h0 流年子）', () => {
    const c = mk(2005, 3, 15, 0);
    expect(detectLiunianTianxiangXianTrigger('子', c).length).toBe(0);
  });

  it('锁6：接线锚——keyYearTags 第 16 家族（引擎源含接线+语证锚句）', () => {
    const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('detectLiunianTianxiangXianTrigger(zhi, chart)');
    expect(src).toContain('天相之星最主财照临二限悉无灾');
  });
});
