/**
 * B1632 刑妻歌/克子歌 e2e 探针锁
 * 实测：1990-09-20T18:00 男 → 日柱戊子（戊日伤官=辛）时柱辛酉 → 「伤官子息不安」真值命中；
 * xingqiResult 贯通 compileFullReport（5 条规则），透传至 FullXMSYReport。
 * 注意：compileFullReport 全程 ~13s，本文件只跑 1 例。
 */
import { describe, it, expect } from "vitest";
import { compileFullReport } from "../../src/engine/processor.ts";

describe("B1627 刑妻歌 e2e（compileFullReport 贯通）", () => {
  const report = compileFullReport("1990-09-20T18:00:00", 114.3, 30.6, {}, "Asia/Shanghai", "男");
  const x = report.xingqiResult;

  it("xingqiResult 存在且 5 条规则", () => {
    expect(x).toBeTruthy();
    expect(x!.rules.length).toBe(5);
  });

  it("伤官子息不安：戊日时柱辛酉（辛=戊伤官）命中", () => {
    const r = x!.rules.find((rl) => rl.id === "伤官子息不安");
    expect(r?.hit).toBe(true);
  });

  it("岁运妻墓绝登记不判（hit=false + coverageNote）", () => {
    const r = x!.rules.find((rl) => rl.id === "岁运妻墓绝");
    expect(r?.hit).toBe(false);
    expect(x!.coverageNote).toContain("登记不判");
  });
});
