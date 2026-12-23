/**
 * B353 紫微事件规则库出处诚实化对拍（ziwei_event_rules.ts）
 *
 * 审计结论：26 条 basis 中 25 条以「《紫微斗数全书》：XX」冒号直陈体冒充原文，
 * 经全量对拍 docs/gj/txt/ 语料零逐字锚定（「红鸾天喜主婚嫁」「财帛宫化禄主财运
 * 亨通」「夫妻宫化忌主婚姻不利」「禄马交驰更佳」等均为概括自撰）；唯一逐字真引
 * 为《全书》第二十一「男女俱从逆转」（锚 ziwei_quanshu_mingpan_jichu.txt）。
 * 修复：25 条统一改为「据《紫微斗数全书》归纳（非逐字引文）」体例。
 * 本测试为回流锁。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

const src = readFileSync("src/engine/ziwei/ziwei_event_rules.ts", "utf-8");

describe("B353 事件规则库出处诚实化", () => {
  it("basis 不得再以「《紫微斗数全书》：XX」冒号直陈体冒充原文", () => {
    expect(src).not.toContain("basis: '《紫微斗数全书》：");
    expect(src).not.toContain("basis: '《紫微斗数全集》：");
  });

  it("25 条 basis 已改为归纳体例（B368 diebing-001 为逐字引文例外，更强体例）", () => {
    const n = src.split("basis: '据《紫微斗数全书》归纳（非逐字引文）：").length - 1;
    // B368：zw-diebing-001 依红线以《全书》卷四逐字引文为据（更强于归纳体例），不计入
    expect(src.includes("「羊陀迭并命难逃，七杀重逢祸必遭")).toBe(true);
    expect(n).toBe(29); // B1123/B1125/B1126 归纳体例；B368 diebing-001 逐字（更强体例）不在该计数；B1271 zw-wealth-006 归纳体例
  });

  it("唯一逐字真引「男女俱从逆转」保留且逐字锚语料", () => {
    expect(src).toContain("男女俱从逆转");
    const corpus = readFileSync("docs/gj/txt/ziwei_quanshu_mingpan_jichu.txt", "utf-8");
    expect(corpus).toContain("男女俱从逆转");
  });

  it("头部 B353 注记存在", () => {
    expect(src).toContain("B353 出处诚实化");
  });
});
