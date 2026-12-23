/**
 * B617 守门：天耗/地耗系别勘误（真 bug 第 19/20 例，P2）——年支系无锚废置改月建起例
 *
 * 证据（三源同文，月系定案）：
 * ① 张果星宗天耗歌「正七二八子寅方，三九四十辰午当，五十一申（六十二戌）」+例二表
 *    「天耗：子寅辰午申戌」循环（寅月→子、卯月→寅…六支循环）；「又谓之雷霆杀」；
 * ② 神峰通考·雷霆煞「正七二八子寅方三九四十辰午当五十一申六二戌」同文旁证；
 * ③ 张果星宗地耗歌「正七二八酉亥宫，三九四十丑卯同，五十一月临巳上，六十二月丑未中」
 *    +例二表「地耗：酉亥丑卯巳未」循环双处同文（六十二月从表取未）。
 * 旧口径：地耗=年支+7、天耗=大耗同位(+6)——均无古籍锚且系别错置（年 vs 月），废置。
 */
import { describe, expect, it } from "vitest";
import { calculatePalaceShensha } from "../../src/engine/bazi/bazi_engine.ts";

const DIZHI = "子丑寅卯辰巳午未申酉戌亥".split("");

function pal(yearZhi: string, palaceZhi: string, monthZhi: string): string[] {
  return calculatePalaceShensha(palaceZhi, yearZhi, "子", "甲", "甲", monthZhi, "子");
}

describe("B617 天耗/地耗月系勘误守门", () => {
  it("地耗：寅月酉/卯月亥/辰月丑/巳月卯/午月巳/未月未（六支循环酉亥丑卯巳未）", () => {
    const wants: Array<[string, string]> = [["寅", "酉"], ["卯", "亥"], ["辰", "丑"], ["巳", "卯"], ["午", "巳"], ["未", "未"]];
    for (const [m, want] of wants) {
      expect(pal("子", want, m), `${m}月地耗@${want}`).toContain("地耗");
    }
    // 旧系别（年支+7）定点负断言：子年旧位在未；寅月新位酉，未宫不应有地耗
    expect(pal("子", "未", "寅"), "子年寅月旧位未").not.toContain("地耗");
    // 但未月新位恰在未（循环含未），不与旧系混淆：未月@未 命中属新口径正确行为
  });

  it("地耗循环复现：申月再回酉（正七月同位）", () => {
    expect(pal("子", "酉", "申")).toContain("地耗");
    expect(pal("子", "酉", "寅")).toContain("地耗");
  });

  it("天耗：寅月子/卯月寅/辰月辰/巳月午/午月申/未月戌（六支循环子寅辰午申戌）", () => {
    const wants: Array<[string, string]> = [["寅", "子"], ["卯", "寅"], ["辰", "辰"], ["巳", "午"], ["午", "申"], ["未", "戌"]];
    for (const [m, want] of wants) {
      expect(pal("子", want, m), `${m}月天耗@${want}`).toContain("天耗");
    }
  });

  it("天耗旧位不命中：子年旧大耗同位（未月丑）不再出天耗", () => {
    // 旧口径天耗=年支+6=岁破位；新口径仅月系
    expect(pal("子", "午", "未"), "子年未月岁破位").not.toContain("天耗");
    expect(pal("子", "午", "未"), "岁破位仍有大耗").toContain("大耗");
  });

  it("bazi_engine 源码静态锁：两耗月系映射表在案且旧年支 push 已废置", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync(new URL("../../src/engine/bazi/bazi_engine.ts", import.meta.url), "utf8");
    expect(src).toMatch(/16\. 地耗（月系：寅月起酉顺行六支酉亥丑卯巳未循环）：B617 勘误/);
    expect(src).toMatch(/28\. 天耗（月系：寅月起子顺行六支子寅辰午申戌循环，又名雷霆杀）：B617 勘误/);
    expect(src).not.toMatch(/list\.push\("地耗"\);\s*\n\s*\n\s*\/\/ 17/); // 旧行已替换（宽松负断言：旧 yIdx+7 push 不存在）
    expect(src).not.toMatch(/idx === \(yIdx \+ 7\) % 12\) list\.push\("地耗"\)/);
    expect(src).not.toMatch(/idx === \(yIdx \+ 6\) % 12\) list\.push\("天耗"\)/);
  });
});
