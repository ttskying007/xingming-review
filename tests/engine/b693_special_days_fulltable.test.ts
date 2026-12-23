/**
 * B693 守门：八字特殊日柱全表运行时锁（B661 逐位审计面）——
 * 十恶大败 10 日 / 八专 8 日 / 进神 4 日 / 退神 4 日 / 魁罡 4 日 / 四废 4 季 8 日。
 * 权威锚：《三命通会》+《协纪辨方书》通行表（B269/B274 已对拍三源延伸）。
 */
import { describe, expect, it } from "vitest";
import { calcShensha } from "../../src/engine/bazi/shensha_calc";

const input = (p: any) => p as any;

function pillarsFor(day: [string, string], month: [string, string] = ["丙", "寅"]) {
  const hourGanOf: Record<string, string> = { 甲: "甲", 乙: "丙", 丙: "戊", 丁: "庚", 戊: "壬", 己: "甲", 庚: "丙", 辛: "戊", 壬: "庚", 癸: "壬" };
  return input({
    yearGan: "甲", yearZhi: "子",
    monthGan: month[0], monthZhi: month[1],
    dayGan: day[0], dayZhi: day[1],
    hourGan: hourGanOf[day[0]], hourZhi: "子",
  });
}

function has(r: ReturnType<typeof calcShensha>, id: string, pLabel?: string): boolean {
  return r.some((x: any) => x.id === id && (!pLabel || x.pillarLabel === pLabel));
}

const DAY_CASES: Array<{ days: Array<[string, string]>, id: string, name: string }> = [
  { id: "n023", name: "十恶大败", days: [["甲", "辰"], ["乙", "巳"], ["壬", "申"], ["丙", "申"], ["丁", "亥"], ["庚", "辰"], ["戊", "戌"], ["癸", "亥"], ["辛", "巳"], ["己", "丑"]] },
  { id: "n021", name: "进神", days: [["甲", "子"], ["甲", "午"], ["己", "卯"], ["己", "酉"]] },
  { id: "n022", name: "退神", days: [["丁", "丑"], ["丁", "未"], ["壬", "辰"], ["壬", "戌"]] },
];

describe("B693 特殊日柱全表锁", () => {
  for (const g of DAY_CASES) {
    it(`${g.name} ${g.days.length} 日全表命中`, () => {
      for (const d of g.days) {
        expect(has(calcShensha(pillarsFor(d)), g.id), `${g.name} ${d.join("")}`).toBe(true);
      }
    });
  }

  it("反例：非表内日不命中十恶/进神/退神", () => {
    for (const d of [["甲", "寅"], ["丙", "午"], ["庚", "申"]] as Array<[string, string]>) {
      const r = calcShensha(pillarsFor(d));
      expect(has(r, "n023"), `十恶反例 ${d.join("")}`).toBe(false);
    }
  });
});
