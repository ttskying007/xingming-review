/**
 * B1070 永久测试：七政流年 × 紫微流年 **跨引擎干支口径对拍**
 *
 * 口径谱系（审计结论）：
 * ① 聚合层（整年，无参照日）：七政 getYearGanZhi（B514 公历年整）≡
 *    紫微 resolveLiunianGanZhi(year)（无 ref 不回退）——两引擎须逐字相等；
 * ② 参照日层（立春界）：紫微 adjusted 回退年 yearNum 的干支 ≡ 七政
 *    ganzhiOfYear(yearNum)（同一年号两引擎同干支）；
 * ③ 大限锚层：七政 B514 虚岁一 = 出生年柱——anchor 索引 + 0 即 anchor 自身，
 *    且按虚岁推进 y 年 = anchor 年柱后推 y-1 位 ≡ 七政聚合层同虚岁干支
 *    （出生年柱锚定使两者对立春前出生者一致）；
 * ④ 太岁支：七政流年太岁支 getYearGanZhi(year).zhi 与 ①同源（b1015 干支
 *    单源），此处跨引擎复证。
 */
import { describe, it, expect } from 'vitest';
import { ganzhiOfYear } from '../../src/engine/qizheng/qizheng_liunian_engine.ts';
import { resolveLiunianGanZhi } from '../../src/engine/ziwei/ziwei_yearly_strength.ts';
import { get60Ganzhi, findGanzhiIndex } from '../../src/engine/bazi/ganzhi.ts';

describe('B1070 七政×紫微流年干支跨引擎对拍', () => {
  it('① 聚合层：1900-2100 逐字相等（公历年整口径跨引擎一致）', () => {
    for (let y = 1900; y <= 2100; y++) {
      const qz = ganzhiOfYear(y);
      const zw = resolveLiunianGanZhi(y);
      expect(zw.adjusted, `y=${y} 无 ref 不应回退`).toBe(false);
      expect(zw.ganZhi, `y=${y}`).toBe(qz);
    }
  });

  it('② 参照日层：紫微立春回退年号 ≡ 七政同号干支（抽查 24 年）', () => {
    for (let y = 2000; y <= 2023; y++) {
      const zw = resolveLiunianGanZhi(y, 1, 15); // 1 月必回退（B487 已证）
      expect(zw.adjusted, `y=${y}`).toBe(true);
      // 回退后年号 y-1：紫微结果须与七政聚合层同号干支一致
      expect(zw.ganZhi, `y=${y} 回退至 ${y - 1}`).toBe(ganzhiOfYear(y - 1));
    }
  });

  it('③ 大限锚层：虚岁一 = 出生年柱；按虚岁推进与聚合层逐年同支', () => {
    // 以 1984 甲子为锚：虚岁 y → get60Ganzhi(anchorIdx + age - 1)
    const anchor = '甲子';
    const idx = findGanzhiIndex(anchor);
    expect(get60Ganzhi(idx)).toBe(anchor); // 虚岁一 = 出生年柱
    for (let age = 1; age <= 60; age++) {
      const qzLimit = get60Ganzhi((idx + age - 1) % 60);
      // B514 锚定式下，出生年柱锚 = 公历年整口径出生年（1984）逐虚岁推进
      expect(qzLimit).toBe(ganzhiOfYear(1984 + age - 1));
    }
  });

  it('④ 太岁支同源复证：聚合层干支之支即流年太岁支（抽查地支轮转）', () => {
    const branches = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
    for (let y = 2020; y <= 2031; y++) {
      const gz = ganzhiOfYear(y);
      expect(gz.endsWith(branches[(y - 4) % 12])).toBe(true);
    }
  });
});
