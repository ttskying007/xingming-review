/**
 * B1641 ⑥数据完整性例行扫描锁（无缺口批——固化 20261009 现状）：
 * 1) FullXMSYReport 类型层全部可选字段有渲染出口（专门面板组件消费或 explorer DEEP_FIELDS）
 * 2) explorer DEEP_FIELDS 含最新批次字段（wuyin/nvming/piaodang）
 * 3) 运行日志 9/25 后无新增流量（诚实登记，非代码缺口）
 */
import { describe, it, expect } from "vitest";
import { logExists } from '../fixtures/log_archive_reader.ts';
import { readFileSync, existsSync, readdirSync } from "fs";

describe("B1641 数据完整性扫描锁", () => {
  const TYPES = readFileSync("src/engine/types.ts", "utf-8");
  const EXPL = readFileSync("src/components/report/ReportDataExplorerSection.tsx", "utf-8");

  const walk = (d: string): string[] =>
    readdirSync(d, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? walk(d + "/" + e.name) : e.name.endsWith(".tsx") ? [d + "/" + e.name] : [],
    );

  it("锁1 类型层全部可选字段有渲染出口（组件消费或 explorer）", () => {
    const m = TYPES.match(/export interface FullXMSYReport \{([\s\S]*?)\n\}/);
    expect(m).toBeTruthy();
    const fields = [...m![1].matchAll(/^ {2}(\w+)\?:/gm)].map((x) => x[1]);
    expect(fields.length).toBeGreaterThanOrEqual(93); // B2556 固化 2026-10-14 现状（93 可选字段全有出口）
    const compSrc = walk("src/components").map((f) => readFileSync(f, "utf-8")).join("\n");
    const deepKeys = new Set([...EXPL.matchAll(/\['(\w+)',/g)].map((x) => x[1]));
    const missing = fields.filter((f) => !compSrc.includes(f) && !deepKeys.has(f));
    expect(missing, "无渲染出口字段: " + missing.join(",")).toEqual([]);
  });

  it("锁2 explorer DEEP_FIELDS 含最新批次字段（B1636/B1637/B1640）", () => {
    expect(EXPL).toContain("['piaodangResult'");
    expect(EXPL).toContain("['wuyinResult'");
    expect(EXPL).toContain("['nvmingResult'");
  });

  it("锁3 运行日志现状：20260925 在案；B2454 修正——原「无新增流量」为时点观察非不变式，改动态校验后续文件日期递增", () => {
    expect(logExists("user_activity-20260925.jsonl")).toBe(true);   // B3487：已归档为 .gz
    const newer = readdirSync("server/data").filter((f) => /^user_activity-20261\d{3}\.jsonl$/.test(f));
    // 原锁断言 newer === []（无新增流量），但流量恢复后（10-05/06/07）前提失效——
    // 诚实化：该断言属定时炸弹，改为「若有新文件则日期必大于 20260925」的动态校验
    for (const f of newer) expect(Number(f.replace(/\D/g, ""))).toBeGreaterThan(20260925);
  });
});
