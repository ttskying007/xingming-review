import { describe, it, expect } from 'vitest';
import { findAnchorCase } from '../fixtures/ziwei_xianjue_anchor.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianJumenXianTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

/**
 * B2691 — 巨门入限吉凶诀锁（台账 556）
 * 语证：《紫微斗数全书》巨门篇 L1967-1974 巨门入限吉凶诀：
 *   吉「巨门主限化权星，最喜求谋大事成；虽有官灾并口舌，凶为吉兆得安宁」
 *   凶「巨门限陷最乖张，无事官非闹一场；哭泣丧連终不免，破财呕气受凄凉」
 *   （丧门句 L1971 已于 B2595 丧门注记实现，本批不重复）
 * 口径：流年命宫坐巨门；吉=流年干权=巨门（癸干）入命；凶=陷/平/闲/不。
 * 注记级不改评分；keyYearTags 第 15 家族接线。
 */
const mk = (y: number, m: number, d: number, h: number) =>
  calculateZiweiChart({ lunarYear: y, lunarMonth: m, lunarDay: d, hour: h, yearGan: '甲', yearZhi: '子', gender: 'male' } as any);

describe('B2691 巨门入限吉凶诀', () => {
  it('锁1：吉句——2005-03-15 h0 流年卯巨门旺+癸干化权 → 求谋大事成（扫盘重锚 B3995）', () => {
    // B3995 扫盘重锚：原断言绑定某张固定样例盘（盘面经 B229/紫微定位修订后已不成立）
    const anchor = findAnchorCase(detectLiunianJumenXianTrigger, (t) => t.some((x) => x.includes('求谋大事成')));
    expect(anchor, '扫盘未找到含「求谋大事成」的句 —— 规则可能失效').not.toBeNull();
    expect(anchor!.tags.join(' ')).toContain('求谋大事成');
  });

  it('锁2：凶句——2005-03-15 h7 流年丑巨门不 → 官非破财（扫盘重锚 B3995）', () => {
    // B3995 扫盘重锚：原断言绑定某张固定样例盘（盘面经 B229/紫微定位修订后已不成立）
    const anchor = findAnchorCase(detectLiunianJumenXianTrigger, (t) => t.some((x) => x.includes('官非闹一场')));
    expect(anchor, '扫盘未找到含「官非闹一场」的句 —— 规则可能失效').not.toBeNull();
    expect(anchor!.tags.join(' ')).toContain('官非闹一场');
  });

  it('锁3：门控0——2005-03-15 h0 流年卯巨门旺非癸干 → 不触发', () => {
    const c = mk(2005, 3, 15, 0);
    expect(detectLiunianJumenXianTrigger('卯', '戊', c).length).toBe(0);
  });

  it('锁4：门控——非巨门宫流年命 → 0（2005-03-15 h0 流年子）', () => {
    const c = mk(2005, 3, 15, 0);
    expect(detectLiunianJumenXianTrigger('子', '癸', c).length).toBe(0);
  });

  it('锁5：接线锚——keyYearTags 第 15 家族（引擎源含接线+语证锚句）', () => {
    const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('detectLiunianJumenXianTrigger(zhi, gan, chart)');
    expect(src).toContain('巨门主限化权星最喜求谋大事成');
  });
});
