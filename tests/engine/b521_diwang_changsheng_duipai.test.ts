/**
 * B521 守门：十二长生阶段评分帝旺档位勘误（bazi_scoring 维度3）。
 * 理论锚：《滴天髓阐微》任氏注「帝旺者，壮盛之极，犹人之辅帝而大有为也」——
 * 帝旺为十二长生旺衰极点，旧值 5 低于长生/临官 8 与古法旺衰次序相悖（压分无注释无锚）。
 * 修复：帝旺 5→8（与临官齐平）；真值敏感性：238 例全绿无回归（B521 探针实测）。
 * csBonus 为打分函数内部常量，取源码级断言（同 B519 风格）。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const src = readFileSync(resolve(__dirname, "../../src/engine/bazi/bazi_scoring.ts"), "utf-8");

describe("B521 十二长生评分帝旺档位勘误", () => {
  it("帝旺 8 分与临官齐平（不低于长生）", () => {
    expect(src).toContain("'长生': 8, '冠带': 6, '临官': 8, '帝旺': 8,");
  });

  it("勘误注释含古籍锚（滴天髓任氏注）", () => {
    expect(src).toContain("壮盛之极");
    expect(src).toContain("B521");
  });
});
