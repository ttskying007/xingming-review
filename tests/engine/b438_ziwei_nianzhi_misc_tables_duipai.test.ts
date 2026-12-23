/**
 * B438 年支系杂曜表全守门（破碎/孤辰/寡宿/蜚廉 + 年干系天厨/天福）
 *
 * 通行口径锚：
 * - 破碎：「子午卯酉年破碎在巳，辰戌丑未年在丑，寅申巳亥年在酉」（通行神煞诀）
 * - 孤辰/寡宿：三合诀（亥子丑→孤辰寅/寡宿戌，寅卯辰→巳/丑，巳午未→申/辰，申酉戌→亥/未）
 * - 蜚廉（年支系）：年支+8（子申丑酉寅戌卯亥辰子巳丑午寅未卯申辰酉巳戌午未亥）
 * - 天厨（iztro 通行）：甲巳乙午丙子丁巳戊午己申庚寅辛午壬酉癸亥
 * - 天福（iztro 通行）：甲酉乙申丙子丁亥戊卯己寅庚午辛巳壬戌癸酉
 * 【语料注】《全书》维基文库本无安孤辰寡宿/破碎/蜚廉专诀（蜚廉另见博士十二神
 * 序 L701，年支系蜚廉为通行杂曜独立口径，两系并存），本测试锁通行/iztro 口径防回归。
 */
import { describe, it, expect } from 'vitest';
import {
  POSUI_TABLE, GUSU_TABLE, GUCHEN_TABLE, FEILIAN_TABLE,
  TIANCHU_TABLE, TIANFU_MISC_TABLE,
} from '../../src/engine/ziwei/ziwei_misc_stars';

const DZ = '子丑寅卯辰巳午未申酉戌亥';
const GANS = '甲乙丙丁戊己庚辛壬癸';

describe('B438 年支系杂曜表守门', () => {
  it('破碎表：子午卯酉→巳、寅申巳亥→酉、辰戌丑未→丑', () => {
    const expectJu: Record<number, number> = {};
    for (let i = 0; i < 12; i++) {
      expectJu[i] = [0, 3, 6, 9].includes(i) ? 5      // 子午卯酉→巳
        : [2, 5, 8, 11].includes(i) ? 9               // 寅申巳亥→酉
        : 1;                                          // 辰戌丑未→丑
    }
    for (let i = 0; i < 12; i++) {
      expect(POSUI_TABLE[i], `破碎@${DZ[i]}`).toBe(expectJu[i]);
    }
  });

  it('孤辰/寡宿表：三合诀全合（B580 错位修正：原断言把「亥子丑→寅」组错置为「子丑寅→寅」，寅巳申亥四年在自身宫；经典律+iztro getGuGuaIndex 佐证，七政/八字侧均正确律）', () => {
    const guchen = [2, 2, 5, 5, 5, 8, 8, 8, 11, 11, 11, 2];   // 寅巳申亥（子丑→寅、寅卯辰→巳、巳午未→申、申酉戌→亥、亥→寅）
    const gusuo = [10, 10, 1, 1, 1, 4, 4, 4, 7, 7, 7, 10];    // 戌丑辰未（同组序，亥→戌）
    for (let i = 0; i < 12; i++) {
      expect(GUCHEN_TABLE[i], `孤辰@${DZ[i]}`).toBe(guchen[i]);
      expect(GUSU_TABLE[i], `寡宿@${DZ[i]}`).toBe(gusuo[i]);
    }
  });

  it('蜚廉（年支系）：年支 +8 恒等式', () => {
    expect(FEILIAN_TABLE.length).toBe(12);
    for (let i = 0; i < 12; i++) {
      expect(FEILIAN_TABLE[i], `蜚廉@${DZ[i]}`).toBe((i + 8) % 12);
    }
  });
});

describe('B438 年干系杂曜表守门（iztro 通行锚）', () => {
  it('天厨表：甲巳乙午丙子丁巳戊午己申庚寅辛午壬酉癸亥', () => {
    const exp = [5, 6, 0, 5, 6, 8, 2, 6, 9, 11];
    for (let g = 0; g < 10; g++) {
      expect(TIANCHU_TABLE[GANS[g]], `天厨@${GANS[g]}`).toBe(exp[g]);
    }
  });

  it('天福表：甲酉乙申丙子丁亥戊卯己寅庚午辛巳壬戌癸酉', () => {
    const exp = [9, 8, 0, 11, 3, 2, 6, 5, 10, 9];
    for (let g = 0; g < 10; g++) {
      expect(TIANFU_MISC_TABLE[GANS[g]], `天福@${GANS[g]}`).toBe(exp[g]);
    }
  });
});
