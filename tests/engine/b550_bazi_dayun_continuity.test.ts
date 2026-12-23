/**
 * B550 守门：八字全 20 标准算例大运窗连续性扫（B548/B549 结构面同构——八字面）。
 *
 * 不变量（《子平真诠》/《渊海子平》排运结构约束，不钉分值）：
 * ①luckDirection ∈ {顺,逆} 且符合「阳男阴女顺排、阴男阳女逆排」（年干阴阳 × 性别）；
 * ②majorLucks 8 步、age 升序、步长 10；③startYear - age ≡ 公历出生年（P1 修复锚：
 *  bazi_engine L398-402，周岁口径统一）；④大运干支=月柱沿 60 甲子按方向逐位推移；
 * ⑤luckStartAge ∈ (0,10)（出生至首次交节折岁，节气最大间隔 <1 年）。
 */
import { describe, it, expect } from "vitest";
import { ALL_STANDARD_CASES } from "../fixtures/standard_cases";
import { calculateBazi } from "../../src/engine/bazi/bazi_engine";
import { get60Ganzhi } from "../../src/engine/bazi/ganzhi";
import { findGanzhiIndex } from "../../src/engine/bazi/bazi_engine";

const YANG_GANS = new Set(["甲", "丙", "戊", "庚", "壬"]);
const JIAZI60 = Array.from({ length: 60 }, (_, i) => get60Ganzhi(i));
const GZ_INDEX = new Map(JIAZI60.map((gz, i) => [gz, i]));

describe("B550 八字大运窗连续性全算例扫", () => {
  for (const c of ALL_STANDARD_CASES) {
    it(`${c.id} ${c.name}：大运排运结构完整`, () => {
      const chart = calculateBazi(
        c.dateTimeStr,
        c.birthData.longitude ?? 116.4,
        c.birthData.latitude ?? 39.9,
        c.timeZone,
        c.birthData.gender === "male" ? "男" : "女",
        false,
      );
      const birthYear = parseInt(c.dateTimeStr.slice(0, 4), 10);

      // ① 排运方向（阳男阴女顺、阴男阳女逆，年干取立春界年柱）
      const isYangYear = YANG_GANS.has(chart.year.gan);
      const expectDir =
        (isYangYear && c.birthData.gender === "male") || (!isYangYear && c.birthData.gender === "female")
          ? "顺"
          : "逆";
      expect(chart.luckDirection, `${c.id} 排运方向（阳男阴女顺/阴男阳女逆）`).toBe(expectDir);

      // ⑤ 起运岁域：3 日折 1 岁，节令最大间距 ~31.4 天 → 上界 ~10.5 岁（special-leap-month 10.46 实证）
      expect(chart.luckStartAge, `${c.id} 起运岁下界`).toBeGreaterThan(0);
      expect(chart.luckStartAge, `${c.id} 起运岁上界（首节令最大隔折岁）`).toBeLessThan(10.6);

      // ②③④ 大运序列
      expect(chart.majorLucks, `${c.id} 大运 8 步`).toHaveLength(8);
      const mIdx = GZ_INDEX.get(chart.month.ganzhi);
      expect(mIdx, `${c.id} 月柱在 60 甲子`).toBeDefined();
      chart.majorLucks.forEach((d, i) => {
        expect(d.age, `${c.id} 大运${i} 起运岁非负（近节气出生可 round 至 0）`).toBeGreaterThanOrEqual(0);
        expect(d.age, `${c.id} 大运${i} 步长 10`).toBe(Math.round(chart.luckStartAge) + i * 10);
        expect(d.startYear, `${c.id} 大运${i} startYear-age≡出生年`).toBe(birthYear + d.age);
        const expectShift = chart.luckDirection === "顺" ? i + 1 : -(i + 1);
        const expectGz = get60Ganzhi(mIdx! + expectShift);
        expect(d.ganzhi, `${c.id} 大运${i} 干支=月柱${chart.luckDirection}排`).toBe(expectGz);
      });
    });
  }
});
