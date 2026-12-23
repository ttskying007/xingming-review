/**
 * B3106（五百零四）卷六续片锁（闻喜不喜/当忧不忧）
 * 语料：docs/gj/txt/sanming_tonghui.txt @189190+（卷六「闻喜不喜」「当忧不忧」两节）。
 * 语料例不可通行干支直译（原例纳音干「巳用甲为官」；B3105 教训：硬编码例先验柱）。
 *   → 机判取通行口径设计探针例（闻喜=财官星临日时，不喜=月令死绝败病+
 *     年月比劫/伤官损克）：
 *   - 闻喜不喜：庚日时干见乙（正财透，闻喜）+月支子（庚金死在子）+
 *     年干庚（比肩夺财）→ 命中。负例：月支申（金临官财不弱）/年干甲（非比劫伤官）。
 *   - 当忧不忧：甲寅年 丙寅月 甲申日 丙寅时——甲日坐申=七煞本气（语料
 *     「甲日生逢申庚」含日坐），春月身旺金囚，丙丁透=火制 → 化煞为权。
 *   - 当忧不忧：甲寅年 丙寅月 甲申日 丙寅时——甲日申=七煞本气支，
 *     春月寅=身旺金绝，丙丁透=火制 → 化煞为权。
 */
import { describe, it, expect } from 'vitest';
import { checkWenXiBuXi, checkDangYouBuYou } from '../../src/engine/bazi/bazi_juan6_zage2.ts';

const P = (gan: string, zhi: string) => ({ gan, zhi });

describe('b3106 卷六续片', () => {
  it('闻喜不喜：庚日时透乙财+月支子金死+年透比肩', () => {
    // 庚戌年 庚子月 庚午日 乙酉时（子=庚金死地）
    const r = checkWenXiBuXi([P('庚', '戌'), P('庚', '子'), P('庚', '午'), P('乙', '酉')]);
    expect(r).not.toBeNull();
    expect(r!.grid).toBe('闻喜不喜');
  });

  it('闻喜不喜：财官非死绝败病月不命中', () => {
    // 庚戌 戊申 庚午 乙酉（月支申=金临官，财不弱）
    const r = checkWenXiBuXi([P('庚', '戌'), P('戊', '申'), P('庚', '午'), P('乙', '酉')]);
    expect(r).toBeNull();
  });
  it('闻喜不喜：无年月比劫损克不命中', () => {
    // 甲戌年（甲=庚之偏财，非比劫/伤官）戊寅月 庚午日 乙酉时
    const r = checkWenXiBuXi([P('甲', '戌'), P('戊', '寅'), P('庚', '午'), P('乙', '酉')]);
    expect(r).toBeNull();
  });

  it('当忧不忧：甲日申煞+春月+丙丁透（化煞为权）', () => {
    const r = checkDangYouBuYou([P('甲', '寅'), P('丙', '寅'), P('甲', '申'), P('丙', '寅')]);
    expect(r).not.toBeNull();
    expect(r!.grid).toBe('当忧不忧');
    expect(r!.verdict).toContain('化煞为权');
  });

  it('当忧不忧：乙日庚透合去（乙庚合）', () => {
    const r = checkDangYouBuYou([P('乙', '卯'), P('己', '卯'), P('乙', '酉'), P('庚', '辰')]);
    expect(r).not.toBeNull();
  });

  it('当忧不忧：非春月不命中', () => {
    const r = checkDangYouBuYou([P('甲', '申'), P('庚', '午'), P('甲', '申'), P('丙', '寅')]);
    expect(r).toBeNull();
  });

  it('当忧不忧：春月无火制无合去不命中', () => {
    const r = checkDangYouBuYou([P('甲', '寅'), P('庚', '辰'), P('甲', '申'), P('甲', '戌')]);
    expect(r).toBeNull();
  });
});
