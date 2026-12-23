/**
 * B606 守门：多层飞星流月干公历冒充农历残留修复（B589 同类，真 bug 第 13 例）
 *
 * 背景：ziwei_runner 多层飞星四化节（modeConfig.sihuaLayers>1）原用
 * `now.getMonth()+1` 取流月干（getLiuyueGan 五虎遁），错月即错干 → 多层飞星
 * 四化整层错位。B606 改与第 11 节同源：solarToLunarAccurate + 闰月裸月编码
 * （闰后 15 天归下月，B588 分野）。
 */
import { describe, expect, it } from "vitest";
import { getLiuyueGan } from "../../src/engine/ziwei/ziwei_transit.ts";

describe("B606 多层飞星流月干修复守门", () => {
  it("五虎遁锚：甲己之年丙作首、乙庚之岁戊为头", () => {
    expect(getLiuyueGan("甲", 1)).toBe("丙"); // 甲年正月
    expect(getLiuyueGan("甲", 6)).toBe("辛"); // 甲年六月
    expect(getLiuyueGan("己", 1)).toBe("丙");
    expect(getLiuyueGan("乙", 1)).toBe("戊");
    expect(getLiuyueGan("庚", 1)).toBe("戊");
    expect(getLiuyueGan("戊", 1)).toBe("甲"); // 戊癸之年甲作首
  });

  it("runner 源码静态扫描：流月干不得再取公历月份", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync(new URL("../../src/engine/runners/ziwei_runner.ts", import.meta.url), "utf8");
    expect(src).not.toMatch(/const lunarMonth = now\.getMonth\(\)/);
  });
});
