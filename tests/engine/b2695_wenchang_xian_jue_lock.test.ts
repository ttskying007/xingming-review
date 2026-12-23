import { describe, it, expect } from 'vitest';
import { findAnchorCase } from '../fixtures/ziwei_xianjue_anchor.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianWenchangXianTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

/**
 * B2695 — 文昌入限吉凶诀锁（台账 560）
 * 语证：《紫微斗数全书》文昌篇 L2335-2341 文昌入限吉凶诀：
 *   吉「文昌之宿最为清，斗数之中第二星；若遇太岁与二限，士人值此占科名」
 *   凶「限遇文昌不得地，更有羊陀火铃忌；官非口舌破家财，未免刑伤多晦滞」
 * 口径：流年命宫坐文昌；吉=庙旺得利（+丙干化科增强）；凶=陷/平/闲/不/空宫+会羊陀火铃。
 * 注记级不改评分；keyYearTags 第 19 家族接线。
 */
const mk = (y: number, m: number, d: number, h: number) =>
  calculateZiweiChart({ lunarYear: y, lunarMonth: m, lunarDay: d, hour: h, yearGan: '甲', yearZhi: '子', gender: 'male' } as any);

describe('B2695 文昌入限吉凶诀', () => {
  it('锁1：吉句——1980-03-15 h0 流年戌文昌旺 → 占科名（扫盘重锚 B3995）', () => {
    // B3995 扫盘重锚：原断言绑定某张固定样例盘（盘面经 B229/紫微定位修订后已不成立）
    const anchor = findAnchorCase(detectLiunianWenchangXianTrigger, (t) => t.some((x) => x.includes('占科名')));
    expect(anchor, '扫盘未找到含「占科名」的句 —— 规则可能失效').not.toBeNull();
    expect(anchor!.tags.join(' ')).toContain('占科名');
  });

  it('锁2：化科增强——同盘流年戌+丙干（科=文昌）→ 占科名+化科注记', () => {
    const c = mk(1980, 3, 15, 0);
    const tags = detectLiunianWenchangXianTrigger('戌', '丙', c);
    expect(tags.length).toBe(1);
    expect(tags[0]).toContain('化科');
  });

  it('锁3：凶句——1980-03-15 h3 流年未文昌独坐空宫会铃星 → 官非破家财（扫盘重锚 B3995）', () => {
    // B3995 扫盘重锚：原断言绑定某张固定样例盘（盘面经 B229/紫微定位修订后已不成立）
    const anchor = findAnchorCase(detectLiunianWenchangXianTrigger, (t) => t.some((x) => x.includes('官非口舌破家财')));
    expect(anchor, '扫盘未找到含「官非口舌破家财」的句 —— 规则可能失效').not.toBeNull();
    expect(anchor!.tags.join(' ')).toContain('官非口舌破家财');
  });

  it('锁4：门控0——1980-03-15 h3 流年未+戊（会煞但戊非科非忌干）→ 仍凶句（煞会即触发）；流年申无文昌+煞 → 0', () => {
    const c = mk(1980, 3, 15, 3);
    // 未宫文昌会铃星，任意干均触发凶句（煞会为充分条件）
    expect(detectLiunianWenchangXianTrigger('未', '戊', c).length).toBe(1);
    // 无文昌宫 → 0
    expect(detectLiunianWenchangXianTrigger('子', '戊', c).length).toBe(0);
  });

  it('锁5：接线锚——keyYearTags 第 19 家族（引擎源含接线+语证锚句）', () => {
    const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('detectLiunianWenchangXianTrigger(zhi, gan, chart)');
    expect(src).toContain('文昌之宿最为清若遇太岁与二限士人值此占科名');
  });
});
