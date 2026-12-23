/**
 * B175：紫微年层锚定元数据 + 年层审计标注守门测试
 *
 * 背景（B173/B174 台账）：紫微 25 条事件规则中仅 4 条含 flowSihuaInto 年干锚
 * （marriage-001/005、health-002、migrate-001），其余 21 条纯流月规则经流月转宫
 * 扫盘（流月命宫随月线性扫 12 宫），满足宫存在则年年必中——年层窗不携带年层
 * 区分信号（量化：zw-marriage-002 Case A 23/23 年全火、Case B 11/11）。
 *
 * B175 实施（非破坏性）：规则加 yearAnchored 元数据；年层窗 systemDetails
 * 打 yearAnchoredTrigger 标注 + detail 审计文案。行为过滤（年层仅消费年锚规则）
 * 待命例库标定，本批次不改概率/档位/不删窗。
 */
import { describe, it, expect } from "vitest";
import { compileFullReport } from "../../src/engine/processor.ts";
import { collectReportEventWindows } from "../../src/engine/cross_system/report_event_aggregator.ts";
import { ZIWEI_EVENT_RULES } from "../../src/engine/ziwei/ziwei_event_rules.ts";

const KNOWN_ANCHORED = ["zw-marriage-001", "zw-marriage-005", "zw-health-002", "zw-migrate-001"];

describe("B175 紫微年层锚定元数据与审计标注", () => {
  it("元数据一致性：yearAnchored=true 的规则恰为含流年依赖触发（含 B1242 douJunInNatal）", () => {
    const flagged = ZIWEI_EVENT_RULES.filter((r) => r.yearAnchored).map((r) => r.id).sort();
    // B368 扩展：年层依赖触发器从 flowSihuaInto 扩为 {flowSihuaInto, liuShaDiebing}
    // B1123 扩展：+ liuHuaAspect（流年化禄星飞入/冲照本命格局宫——消费流年干）
    // B1242 扩展：+ douJunInNatal（流年斗君坐本命语义宫——消费流年支+本命月/时）
    // B1450 补登：+ taiSuiOnNatalStar（B1415 zw-study-003 文昌入限：流年太岁坐本命
    // 昌曲宫——真流年依赖，B1415 落表时漏登记本分类列表）
    const withYearTrigger = ZIWEI_EVENT_RULES
      .filter((r) => r.triggers.some((t) => t.type === "flowSihuaInto" || t.type === "liuShaDiebing" || t.type === "liuHuaAspect" || t.type === "liuHuaIntoNatal" || t.type === "liuShaIntoNatal" || t.type === "douJunInNatal" || t.type === "taiSuiOnNatalStar"))
      .map((r) => r.id).sort();
    expect(flagged).toEqual(withYearTrigger);
    expect(flagged).toContain("zw-diebing-001");
  });

  const report = compileFullReport("1991-07-19T14:00:00", 120.15, 30.28, { useTrueSolarTime: false }, "Asia/Shanghai", "女");
  const entries = collectReportEventWindows(report as any, 34, { fromYear: 2015, toYear: 2025 });
  const ziweiBy = new Map<string, any>();
  for (const en of entries) {
    if (en.system !== "ziwei") continue;
    for (const w of en.events) ziweiBy.set(`${(w as any).year}|${w.eventType}`, w);
  }

  it("年锚规则年窗（2020 MF，marriage-001 流年化禄入夫妻）标注为年锚且无警示文案", () => {
    const w = ziweiBy.get("2020|MARRIAGE_FORMATION");
    expect(w).toBeDefined();
    const sd = w!.systemDetails?.[0];
    expect(sd?.yearAnchoredTrigger).toBe(true);
    expect(sd?.detail).not.toContain("B174 年层标注");
  });

  it("年锚化升级（B1242）：2015 BIRTH_SIGNAL 年窗由纯流月警示升级为年锚窗（zw-birth-003 斗君坐本命子女宫：未年斗君=未-5+未时7=酉，案例 B 子女宫酉，左辅/禄存坐守逢吉）", () => {
    const w = ziweiBy.get("2015|BIRTH_SIGNAL");
    expect(w).toBeDefined();
    const sd = w!.systemDetails?.[0];
    // B1242：003 斗君年锚合法触发，窗不再携带「纯流月规则」B174 警示（存在年层区分信号）
    expect(sd?.yearAnchoredTrigger).toBe(true);
    expect(sd?.detail).toContain("斗君");
    expect(sd?.detail).not.toContain("纯流月规则");
  });
}, 300_000);
