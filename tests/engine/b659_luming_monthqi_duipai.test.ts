/**
 * B659 守门：禄命法月令节气月对齐锁——真 bug 26（公历月号季节硬映射错位）
 *
 * B606 月建约定（repo 全择日线）：公历 1 月=丑月、2 月=寅月…12 月=子月。
 * luming 原 monthWuxing 按自然季节硬映射（1→木…12→土），与月建约定冲突
 * 8/12 位（1/3/4/6/7/9/10/12 错）——月令比和/相生/财官判定全受影响。
 * 修复后对齐节气月五行：丑土寅卯木辰土巳午火未土申酉金戌土亥子水。
 * 守门：与 huangdao MONTH_JIAN 表逐月互锁（B640 双表防漂移法）。
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const JIAN_WUXING: Record<string, string> = {
  "丑": "土", "寅": "木", "卯": "木", "辰": "土", "巳": "火", "午": "火",
  "未": "土", "申": "金", "酉": "金", "戌": "土", "亥": "水", "子": "水",
};

describe("B659 禄命月令对齐锁", () => {
  it("luming monthWuxing 与 MONTH_JIAN 月建约定逐月互锁（12/12）", () => {
    const src = readFileSync(new URL("../../src/engine/date_selection/luming.ts", import.meta.url), "utf8");
    const huangdao = readFileSync(new URL("../../src/engine/date_selection/huangdao.ts", import.meta.url), "utf8");
    // 从 huangdao 提取 MONTH_JIAN 月支
    const mj = huangdao.match(/MONTH_JIAN[^{]*\{([\s\S]*?)\}/);
    expect(mj).toBeTruthy();
    const jian: Record<number, string> = {};
    for (const m of mj![1].matchAll(/(\d+):\s*'([^']+)'/g)) jian[Number(m[1])] = m[2];
    expect(Object.keys(jian).length).toBe(12);
    // 从 luming 提取 monthWuxing
    const mw = src.match(/monthWuxing[^{]*\{([\s\S]*?)\};/);
    expect(mw).toBeTruthy();
    for (const m of mw![1].matchAll(/(\d+):\s*'([^']+)'/g)) {
      const mo = Number(m[1]);
      expect(m[2], `公历${mo}月=月建${jian[mo]}→五行`).toBe(JIAN_WUXING[jian[mo]]);
    }
  });

  it("源码修复注记在案", () => {
    const src = readFileSync(new URL("../../src/engine/date_selection/luming.ts", import.meta.url), "utf8");
    expect(src).toContain("B659 修复");
    expect(src).toContain("B606 月建约定");
  });
});
