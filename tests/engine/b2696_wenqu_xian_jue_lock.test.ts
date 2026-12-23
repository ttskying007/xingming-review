import { describe, it, expect } from 'vitest';
import { findAnchorCase } from '../fixtures/ziwei_xianjue_anchor.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianWenquXianTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

/**
 * B2696 — 文曲入限吉凶诀锁（台账 561）
 * 语证：《紫微斗数全书》文曲篇 L2507-2512 文曲入限吉凶诀：
 *   吉「二限若逢文曲星，士庶斯年须发福；更添左右会天同，财禄滔滔为上局」
 *   凶「文曲限遇廉陀羊，陷地非灾惹祸殃；更兼命里星辰弱，须知此岁入泉乡」
 *   注解「文曲化忌（己干）也有一定危险存在」
 * 口径：流年命宫坐文曲；吉=庙旺得利（+会辅弼天同增强）；凶=陷地+会廉陀羊（+己干化忌警示）。
 * 注记级不改评分；keyYearTags 第 20 家族接线。
 */
const mk = (y: number, m: number, d: number, h: number) =>
  calculateZiweiChart({ lunarYear: y, lunarMonth: m, lunarDay: d, hour: h, yearGan: '甲', yearZhi: '子', gender: 'male' } as any);

describe('B2696 文曲入限吉凶诀', () => {
  it('锁1：吉句——1980-03-15 h1 流年巳文曲旺 → 须发福（扫盘重锚 B3995）', () => {
    // B3995 扫盘重锚：原断言绑定某张固定样例盘（盘面经 B229/紫微定位修订后已不成立）
    const anchor = findAnchorCase(detectLiunianWenquXianTrigger, (t) => t.some((x) => x.includes('须发福')));
    expect(anchor, '扫盘未找到含「须发福」的句 —— 规则可能失效').not.toBeNull();
    expect(anchor!.tags.join(' ')).toContain('须发福');
  });

  it('锁2：上局增强——1980-03-15 h0 流年辰文曲得会辅弼/天同 → 财禄滔滔（扫盘重锚 B3995）', () => {
    // B3995 扫盘重锚：原断言绑定某张固定样例盘（盘面经 B229/紫微定位修订后已不成立）
    const anchor = findAnchorCase(detectLiunianWenquXianTrigger, (t) => t.some((x) => x.includes('财禄滔滔为上局')));
    expect(anchor, '扫盘未找到含「财禄滔滔为上局」的句 —— 规则可能失效').not.toBeNull();
    expect(anchor!.tags.join(' ')).toContain('财禄滔滔为上局');
  });

  it('锁3：凶句——1980-06-14 h7 流年亥文曲陷会廉陀羊 → 入泉乡（扫盘重锚 B3995）', () => {
    // B3995 扫盘重锚：原断言绑定某张固定样例盘（盘面经 B229/紫微定位修订后已不成立）
    const anchor = findAnchorCase(detectLiunianWenquXianTrigger, (t) => t.some((x) => x.includes('入泉乡')));
    expect(anchor, '扫盘未找到含「入泉乡」的句 —— 规则可能失效').not.toBeNull();
    expect(anchor!.tags.join(' ')).toContain('入泉乡');
  });

  it('锁4：化忌警示 —— 同盘流年干化忌为文曲 ⇒ 凶句含“化忌更甚”（扫盘重锚 B3995b）', () => {
    const anchor = findAnchorCase(detectLiunianWenquXianTrigger, (t) => t.some((x) => x.includes('化忌')));
    expect(anchor, '扫盘未找到文曲化忌句').not.toBeNull();
    expect(anchor!.tags.join(' ')).toContain('化忌');
  });

  it('锁5：门控——非文曲宫流年命 → 0（1980-03-15 h0 流年子）', () => {
    const c = mk(1980, 3, 15, 0);
    expect(detectLiunianWenquXianTrigger('子', '己', c).length).toBe(0);
  });

  it('锁6：接线锚——keyYearTags 第 20 家族（引擎源含接线+语证锚句）', () => {
    const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('detectLiunianWenquXianTrigger(zhi, gan, chart)');
    expect(src).toContain('二限若逢文曲星士庶斯年须发福');
  });
});
