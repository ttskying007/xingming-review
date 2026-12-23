/**
 * B530 守门：大运×流年 0.7/0.3 权重语料锚定（源码级断言，同 B521/B522 风格）。
 * 锚：《三命通会》元辰段「大运逢之十年可畏」（大运十年基调）+ 科名段
 * 「须是大运在官位又太岁带正印…是及第之年也」（流年吉须大运配合方发）。
 * 数值不改（B521 238 例真值零回归路径覆盖）；岁运战克张力登记存目。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { composeLiunianScore } from "../../src/engine/bazi/geju_dayun_interaction";

const src = readFileSync(resolve(__dirname, "../../src/engine/bazi/geju_dayun_interaction.ts"), "utf-8");

describe("B530 大运流年权重锚定", () => {
  it("权重数值保持 0.7/0.3 且合成公式不变", () => {
    expect(composeLiunianScore(80, 100)).toBe(86);   // 80*0.7+100*0.3=86
    expect(composeLiunianScore(100, 0)).toBe(70);
    expect(src).toContain("dayunScore * 0.7 + liunianScore * 0.3");
  });

  it("语料锚注释存在（三命通会元辰段/科名段 + 岁运战克存目）", () => {
    expect(src).toContain("大运逢之十年可畏");
    expect(src).toContain("须是大运在官位");
    expect(src).toContain("岁运战克");
    expect(src).toContain("developer_note");
  });
});
