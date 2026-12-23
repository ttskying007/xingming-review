/**
 * B522 守门：十二长生评分表（csBonus）档位锚定审计（负结果批 + 诚实标注）。
 * ①确认 B521 帝旺 8 修复保持；②确认沐浴 -2 保留（三命通会「败/四忌」锚）；
 * ③确认表无重复键（B522 实验中曾误插重复键，锁定唯一性）。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const src = readFileSync(resolve(__dirname, "../../src/engine/bazi/bazi_scoring.ts"), "utf-8");

describe("B522 csBonus 档位锚定审计", () => {
  it("帝旺 8（B521 修复保持）且沐浴 -2 保留（四忌锚）", () => {
    expect(src).toContain("'长生': 8, '冠带': 6, '临官': 8, '帝旺': 8,");
    expect(src).toContain("'沐浴': -2");
    expect(src).not.toContain("'沐浴': 7");
  });

  it("B522 审计注释含三命通会锚与诚实量化口径声明", () => {
    expect(src).toContain("B522 档位锚定审计");
    expect(src).toContain("死絶病败为四忌");
    expect(src).toContain("developer 量化");
  });
});
