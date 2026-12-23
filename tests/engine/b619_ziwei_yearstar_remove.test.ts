/**
 * B619 守门：年系「紫微」无锚废置（B243 先例）——+10 与吊客/天狗撞位、全库无锚、无消费端。
 * 同时锁披麻登记：三口径分裂（bazi_engine 宫位级 +9 / shensha_calc 柱级 +2 / 审计记通行 -3），
 * 文献全文无载（三命通会 0 命中），维持 developer_note 待取证统一。
 */
import { describe, expect, it } from "vitest";
import { calculatePalaceShensha } from "../../src/engine/bazi/bazi_engine.ts";

const DIZHI = "子丑寅卯辰巳午未申酉戌亥".split("");

describe("B619 年系紫微废置守门", () => {
  it("12 年支全扫：驾前十一（+10）宫不再产出紫微；吊客天狗保留", () => {
    for (const y of DIZHI) {
      const yIdx = DIZHI.indexOf(y);
      const p = calculatePalaceShensha(DIZHI[(yIdx + 10) % 12], y, "子", "甲", "甲", "寅", "子");
      expect(p, `${y}年+10紫微`).not.toContain("紫微");
      expect(p, `${y}年吊客保留`).toContain("吊客");
      expect(p, `${y}年天狗保留`).toContain("天狗");
    }
  });

  it("144 组合全扫负断言：紫微任何年×宫组合不再产出", () => {
    for (const y of DIZHI) for (const p of DIZHI) {
      expect(calculatePalaceShensha(p, y, "子", "甲", "甲", "寅", "子"), `${y}${p}`).not.toContain("紫微");
    }
  });

  it("bazi_engine 源码静态锁：紫微 push 已废置且注记在案", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync(new URL("../../src/engine/bazi/bazi_engine.ts", import.meta.url), "utf8");
    expect(src).not.toMatch(/list\.push\("紫微"\)/);
    expect(src).toMatch(/56\. 紫微：B619 无锚废置（B243 先例）/);
  });
});
