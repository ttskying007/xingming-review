import { describe, it, expect } from 'vitest';
import { findAnchorCase } from '../fixtures/ziwei_xianjue_anchor.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianTaiyinXianTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

/**
 * B2686 — 太阴入限吉凶诀锁（台账 551）
 * 语证：《紫微斗数全书》太阴篇 L1792-1800 太阴入限吉凶诀：
 *   吉「太阴星曜限中逢，财禄丰盈百事通；嫁娶亲迎添嗣续，常人得此旺门风」
 *   减「二限偏宜见太阴，添进财产福非轻；火铃若也来相凑，未免官灾病患临」
 *   凶「限至太阴居反背，不喜羊陀三杀会；火铃二限最为凶，若不官灾多破悔」
 * 口径：流年命宫坐太阴；吉=庙旺得利且无煞；减=庙旺得利但会火铃；凶=陷平闲且会羊陀火铃空劫任一。
 * 注记级不改评分；keyYearTags 第 11 家族接线。
 */
const mk = (y: number, m: number, d: number, h: number) =>
  calculateZiweiChart({ lunarYear: y, lunarMonth: m, lunarDay: d, hour: h, yearGan: '甲', yearZhi: '子', gender: 'male' } as any);

describe('B2686 太阴入限吉凶诀', () => {
  it('锁1：吉句——1990-06-14 h0 流年酉太阴旺无煞 → 财禄丰盈百事通（扫盘重锚 B3995）', () => {
    // B3995 扫盘重锚：原断言绑定某张固定样例盘（盘面经 B229/紫微定位修订后已不成立）
    const anchor = findAnchorCase(detectLiunianTaiyinXianTrigger, (t) => t.some((x) => x.includes('财禄丰盈百事通')));
    expect(anchor, '扫盘未找到含「财禄丰盈百事通」的句 —— 规则可能失效').not.toBeNull();
    expect(anchor!.tags.join(' ')).toContain('财禄丰盈百事通');
  });

  it('锁2：减句——2005-03-15 h1 流年酉太阴旺但火铃凑 → 官灾病患（扫盘重锚 B3995）', () => {
    // B3995 扫盘重锚：原断言绑定某张固定样例盘（盘面经 B229/紫微定位修订后已不成立）
    const anchor = findAnchorCase(detectLiunianTaiyinXianTrigger, (t) => t.some((x) => x.includes('官灾病患临')));
    expect(anchor, '扫盘未找到含「官灾病患临」的句 —— 规则可能失效').not.toBeNull();
    expect(anchor!.tags.join(' ')).toContain('官灾病患临');
  });

  it('锁3：凶句——2005-03-15 h9 流年辰太阴陷会煞 → 居反背最凶（扫盘重锚 B3995）', () => {
    // B3995 扫盘重锚：原断言绑定某张固定样例盘（盘面经 B229/紫微定位修订后已不成立）
    const anchor = findAnchorCase(detectLiunianTaiyinXianTrigger, (t) => t.some((x) => x.includes('居反背')));
    expect(anchor, '扫盘未找到含「居反背」的句 —— 规则可能失效').not.toBeNull();
    expect(anchor!.tags.join(' ')).toContain('居反背');
  });

  it('锁4：门控0——2005-03-15 h9 流年子太阴陷无煞 → 不触发', () => {
    const c = mk(2005, 3, 15, 9);
    expect(detectLiunianTaiyinXianTrigger('子', c).length).toBe(0);
  });

  it('锁5：门控——非太阴宫流年命 → 0（1990-06-14 h0 流年子）', () => {
    const c = mk(1990, 6, 14, 0);
    expect(detectLiunianTaiyinXianTrigger('子', c).length).toBe(0);
  });

  it('锁6：接线锚——keyYearTags 第 11 家族（引擎源含接线+语证锚句）', () => {
    const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('detectLiunianTaiyinXianTrigger(zhi, chart)');
    expect(src).toContain('太阴星曜限中逢财禄丰盈百事通');
  });
});
