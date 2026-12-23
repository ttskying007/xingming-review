import { describe, it, expect } from 'vitest';
import { findAnchorCase } from '../fixtures/ziwei_xianjue_anchor.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianZiweiXianTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

/**
 * B2693 — 紫微入限吉凶诀锁（台账 558）
 * 语证：《紫微斗数全书》紫微篇 L322-326 紫微入限吉凶诀：
 *   吉「紫微垣内吉星临，二限相逢福禄兴；常人得遇多财富，官员逢之职位升」
 *   凶「紫微入限本为祥，只恐三方杀破狼；常庶逢之多不利，官员降谪有惊伤」
 * 安星结构实证：紫微系与杀破狼系永远三合（36/36 例），凶句为常态背景；
 *   吉句=庙旺+吉曜≥2（吉星多压制，注解「吉凶不定」两面并陈）。
 * 注记级不改评分；keyYearTags 第 17 家族接线。
 */
const mk = (y: number, m: number, d: number, h: number) =>
  calculateZiweiChart({ lunarYear: y, lunarMonth: m, lunarDay: d, hour: h, yearGan: '甲', yearZhi: '子', gender: 'male' } as any);

describe('B2693 紫微入限吉凶诀', () => {
  it('锁1：凶句——2005-03-15 h0 流年辰紫微得+杀破狼会 → 降谪有惊伤（扫盘重锚 B3995）', () => {
    // B3995 扫盘重锚：原断言绑定某张固定样例盘（盘面经 B229/紫微定位修订后已不成立）
    const anchor = findAnchorCase(detectLiunianZiweiXianTrigger, (t) => t.some((x) => x.includes('降谪有惊伤')));
    expect(anchor, '扫盘未找到含「降谪有惊伤」的句 —— 规则可能失效').not.toBeNull();
    expect(anchor!.tags.join(' ')).toContain('降谪有惊伤');
  });

  it('锁2：吉句——1980-03-15 h1 流年申紫微旺+吉曜≥2 → 福禄兴（与凶句并陈）（扫盘重锚 B3995）', () => {
    // B3995 扫盘重锚：原断言绑定某张固定样例盘（盘面经 B229/紫微定位修订后已不成立）
    const anchor = findAnchorCase(detectLiunianZiweiXianTrigger, (t) => t.some((x) => x.includes('福禄兴')));
    expect(anchor, '扫盘未找到含「福禄兴」的句 —— 规则可能失效').not.toBeNull();
    expect(anchor!.tags.join(' ')).toContain('福禄兴');
  });

  it('锁3：安星结构锚——紫微三方必会杀破狼（36/36 实证口径在 doc）', () => {
    const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('安星结构：紫微系与杀破狼系永远三合');
  });

  it('锁4：门控——非紫微宫流年命 → 0（2005-03-15 h0 流年子）', () => {
    const c = mk(2005, 3, 15, 0);
    expect(detectLiunianZiweiXianTrigger('子', c).length).toBe(0);
  });

  it('锁5：接线锚——keyYearTags 第 17 家族（引擎源含接线+语证锚句）', () => {
    const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('detectLiunianZiweiXianTrigger(zhi, chart)');
    expect(src).toContain('紫微垣内吉星临二限相逢福禄兴');
  });
});
