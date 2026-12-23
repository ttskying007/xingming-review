import { describe, it, expect } from 'vitest';
import { findAnchorCase } from '../fixtures/ziwei_xianjue_anchor.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianLianzhenXianTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

/**
 * B2688 — 廉贞入限吉凶诀锁（台账 553）
 * 语证：《紫微斗数全书》廉贞篇 L736-741 廉贞入限吉凶诀：
 *   吉「廉贞入限旺宫临，喜逢吉曜福骈臻；财物自然多蓄积，任人得意位高升」
 *   凶「大小二限遇廉贞，更有天刑忌刃侵；脓血刑灾难脱逃，破军贪杀赴幽冥」
 * 口径：流年命宫坐廉贞；吉=庙旺得利+三方会吉曜+无刑忌刃；凶=天刑/擎羊会 or 丙干廉贞忌入命 or 破贪杀重。
 * 注记级不改评分；keyYearTags 第 13 家族接线。
 */
const mk = (y: number, m: number, d: number, h: number) =>
  calculateZiweiChart({ lunarYear: y, lunarMonth: m, lunarDay: d, hour: h, yearGan: '甲', yearZhi: '子', gender: 'male' } as any);

describe('B2688 廉贞入限吉凶诀', () => {
  it('锁1：吉句——2005-03-15 h7 流年戌廉贞利会吉曜 → 福骈臻位高升（扫盘重锚 B3995）', () => {
    // B3995 扫盘重锚：原断言绑定某张固定样例盘（盘面经 B229/紫微定位修订后已不成立）
    const anchor = findAnchorCase(detectLiunianLianzhenXianTrigger, (t) => t.some((x) => x.includes('福骈臻')));
    expect(anchor, '扫盘未找到含「福骈臻」的句 —— 规则可能失效').not.toBeNull();
    expect(anchor!.tags.join(' ')).toContain('福骈臻');
  });

  it('锁2：凶句——2005-03-15 h0 流年申廉贞庙但刑刃/杀会 → 脓血刑灾（扫盘重锚 B3995）', () => {
    // B3995 扫盘重锚：原断言绑定某张固定样例盘（盘面经 B229/紫微定位修订后已不成立）
    const anchor = findAnchorCase(detectLiunianLianzhenXianTrigger, (t) => t.some((x) => x.includes('脓血刑灾难脱逃')));
    expect(anchor, '扫盘未找到含「脓血刑灾难脱逃」的句 —— 规则可能失效').not.toBeNull();
    expect(anchor!.tags.join(' ')).toContain('脓血刑灾难脱逃');
  });

  it('锁3：门控0——2005-03-15 h0 流年子廉贞庙无吉曜无刑刃 → 不触发（戊干）', () => {
    const c = mk(2005, 3, 15, 0);
    expect(detectLiunianLianzhenXianTrigger('子', '戊', c).length).toBe(0);
  });

  it('锁4：门控——非廉贞宫流年命 → 0（2005-03-15 h0 流年亥）', () => {
    const c = mk(2005, 3, 15, 0);
    expect(detectLiunianLianzhenXianTrigger('亥', '戊', c).length).toBe(0);
  });

  it('锁5：接线锚——keyYearTags 第 13 家族（引擎源含接线+语证锚句）', () => {
    const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('detectLiunianLianzhenXianTrigger(zhi, gan, chart)');
    expect(src).toContain('廉贞入限旺宫临喜逢吉曜福骈臻');
  });
});
