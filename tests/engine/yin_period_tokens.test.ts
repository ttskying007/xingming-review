import { describe, it, expect } from 'vitest';
import { producePeriodTokens } from '../../src/engine/fengshui/yin/period_tokens';
import type { YinHouseInput } from '../../src/engine/fengshui/types';

function mkInput(over: Partial<YinHouseInput> = {}): YinHouseInput {
  return {
    lat: 30.0,
    lng: 116.0,
    bbox: [115.99, 29.99, 116.01, 30.01],
    resolution: 30,
    facing: 0,
    ...over,
  } as YinHouseInput;
}

/** 黄金盘对照（沈氏玄空学经典例，人工复核）：
 *  - 八运乾山巽向 = 旺山旺向（山8到坐、向8到向）
 *  - 八运子山午向 = 双星会向（山8向8齐到向宫）
 *  - 七运酉山卯向 = 旺山旺向（五入中寄向山阴阳逆飞）
 *  - 九运壬山丙向 = 双星会向（山9向9齐到离宫）
 */
describe('producePeriodTokens 元运理气 token（下卦盘黄金例）', () => {
  it('九运壬山丙向：yun9_壬_丙 + yund_9_丙_0 当旺 + dual_p9_壬_双星（会向）', () => {
    const res = producePeriodTokens(mkInput(), { sitting: '壬', facing: '丙', isJian: false });
    expect(res.period).toBe(9);
    expect(res.source).toBe('currentYear');
    expect(res.tokens).toContain('yun9_壬_丙');
    expect(res.tokens).toContain('yund_9_丙_0'); // 向星9到丙 → 当旺
    // 双星会向：山9向9齐到离宫；token 用坐山名（GEN_DUALSTAR 生成器约定）
    expect(res.tokens).toContain('dual_p9_壬_双星');
  });

  it('八运乾山巽向（moveInYear=2010）：旺山旺向盘 → yund_8_巽_0 当旺；乾不在 dual 8 山家族不产 dual', () => {
    const res = producePeriodTokens(mkInput({ moveInYear: 2010 }), { sitting: '乾', facing: '巽', isJian: false });
    expect(res.period).toBe(8);
    expect(res.source).toBe('moveInYear');
    expect(res.tokens).toContain('yun8_乾_巽');
    expect(res.tokens).toContain('yund_8_巽_0');
    expect(res.tokens.some(t => t.startsWith('dual_'))).toBe(false); // 家族过滤（诚实缺省）
  });

  it('七运酉山卯向（1990）：旺山旺向 → yund_7_卯_0 当旺', () => {
    const res = producePeriodTokens(mkInput({ moveInYear: 1990 }), { sitting: '酉', facing: '卯', isJian: false });
    expect(res.period).toBe(7);
    expect(res.tokens).toContain('yund_7_卯_0');
  });

  it('九运子山午向：双星会坐但「子」不在 8 山家族 → 诚实缺省不产 dual；yund_9_午_1 退气', () => {
    const res = producePeriodTokens(mkInput(), { sitting: '子', facing: '午', isJian: false });
    expect(res.tokens).toContain('yun9_子_午');
    expect(res.tokens).toContain('yund_9_午_1'); // 向星8（上运）到午 → 退气
    expect(res.tokens.some(t => t.startsWith('dual_'))).toBe(false);
  });

  it('兼向（isJian）诚实缺省：不产理气 token，note 说明', () => {
    const res = producePeriodTokens(mkInput(), { sitting: '子', facing: '午', isJian: true });
    expect(res.period).toBe(9);
    expect(res.tokens.filter(t => t.startsWith('yund_') || t.startsWith('dual_'))).toHaveLength(0);
    expect(res.note).toContain('兼向');
  });

  it('无坐向（luopan null）缺省：仅不产 token，period 仍解算', () => {
    const res = producePeriodTokens(mkInput(), null);
    expect(res.period).toBe(9);
    expect(res.tokens).toHaveLength(0);
  });

  it('1864 前年份诚实拒绝（period=0）', () => {
    const res = producePeriodTokens(mkInput({ moveInYear: 1800 }), { sitting: '子', facing: '午', isJian: false });
    expect(res.period).toBe(0);
    expect(res.source).toBe('unavailable');
    expect(res.tokens).toHaveLength(0);
  });

  it('2044+ 循环区间：2044 → 一运（不走 xuankong off-by-one 缺陷口径）', () => {
    const res = producePeriodTokens(mkInput({ moveInYear: 2044 }), { sitting: '子', facing: '午', isJian: false });
    expect(res.period).toBe(1);
    expect(res.tokens).toContain('yun1_子_午');
  });

  it('非标准坐向组合（壬山艮向）：不产 yun token，但仍排盘产 yund', () => {
    const res = producePeriodTokens(mkInput(), { sitting: '壬', facing: '艮', isJian: false });
    expect(res.tokens.some(t => t.startsWith('yun9_'))).toBe(false);
    expect(res.tokens.some(t => t.startsWith('yund_9_艮_'))).toBe(true);
  });
});
