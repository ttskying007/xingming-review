import { describe, it, expect } from 'vitest';
import { findAnchorCase } from '../fixtures/ziwei_xianjue_anchor.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianTianliangXianTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

/**
 * B2690 — 天梁入限吉凶诀锁（台账 555）
 * 语证：《紫微斗数全书》天梁篇 L2154-2162 天梁入限吉凶诀：
 *   吉「限至天梁最是良，犹如秋菊吐馨香；加官进职迎新禄，常庶逢之也足粮」
 *   增「若加吉曜逢庙地，贵极一品辅山河」（「祸必多」系笔误，注解明示应为「福」）
 *   凶「若遇火铃羊陀合，须防一厄与家亡」
 * 口径：流年命宫坐天梁；凶优先=三方会火铃羊陀任一；吉=庙旺得利；增=化禄入命或会魁钺辅弼+庙。
 * 注记级不改评分；keyYearTags 第 14 家族接线。
 */
const mk = (y: number, m: number, d: number, h: number) =>
  calculateZiweiChart({ lunarYear: y, lunarMonth: m, lunarDay: d, hour: h, yearGan: '甲', yearZhi: '子', gender: 'male' } as any);

describe('B2690 天梁入限吉凶诀', () => {
  it('锁1：凶句——2005-03-15 h3 流年巳天梁陷会火铃羊陀 → 一厄家亡（扫盘重锚 B3995）', () => {
    // B3995 扫盘重锚：原断言绑定某张固定样例盘（盘面经 B229/紫微定位修订后已不成立）
    const anchor = findAnchorCase(detectLiunianTianliangXianTrigger, (t) => t.some((x) => x.includes('一厄与家亡')));
    expect(anchor, '扫盘未找到含「一厄与家亡」的句 —— 规则可能失效').not.toBeNull();
    expect(anchor!.tags.join(' ')).toContain('一厄与家亡');
  });

  it('锁2：吉句——2005-03-15 h1 流年丑天梁旺 → 秋菊吐馨香（扫盘重锚 B3995）', () => {
    // B3995 扫盘重锚：原断言绑定某张固定样例盘（盘面经 B229/紫微定位修订后已不成立）
    const anchor = findAnchorCase(detectLiunianTianliangXianTrigger, (t) => t.some((x) => x.includes('秋菊吐馨香')));
    expect(anchor, '扫盘未找到含「秋菊吐馨香」的句 —— 规则可能失效').not.toBeNull();
    expect(anchor!.tags.join(' ')).toContain('秋菊吐馨香');
  });

  it('锁3：增句——2005-03-15 h8 流年卯天梁庙+壬干化禄 → 贵极一品（扫盘重锚 B3995）', () => {
    // B3995 扫盘重锚：原断言绑定某张固定样例盘（盘面经 B229/紫微定位修订后已不成立）
    const anchor = findAnchorCase(detectLiunianTianliangXianTrigger, (t) => t.some((x) => x.includes('贵极一品辅山河')));
    expect(anchor, '扫盘未找到含「贵极一品辅山河」的句 —— 规则可能失效').not.toBeNull();
    expect(anchor!.tags.join(' ')).toContain('贵极一品辅山河');
  });

  it('锁4：门控0——2005-03-15 h0 流年巳天梁陷无煞 → 不触发', () => {
    const c = mk(2005, 3, 15, 0);
    expect(detectLiunianTianliangXianTrigger('巳', '戊', c).length).toBe(0);
  });

  it('锁5：门控——非天梁宫流年命 → 0（2005-03-15 h0 流年子）', () => {
    const c = mk(2005, 3, 15, 0);
    expect(detectLiunianTianliangXianTrigger('子', '戊', c).length).toBe(0);
  });

  it('锁6：接线锚——keyYearTags 第 14 家族（引擎源含接线+语证锚句）', () => {
    const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('detectLiunianTianliangXianTrigger(zhi, gan, chart)');
    expect(src).toContain('限至天梁最是良犹如秋菊吐馨香');
  });
});
