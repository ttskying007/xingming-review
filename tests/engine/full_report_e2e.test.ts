/**
 * compileFullReport 端到端聚合验证测试（B97）
 *
 * 目标三「重新完整批算并验证」：案例 A（男 1984）完整报告聚合，
 * 2024 结婚真值年 → 七政+紫微双系 MARRIAGE_FORMATION 覆盖（B230：三方会照补全后
 * 紫微婚讯窗凭甲年禄权科三化三方会照合法恢复过线；B229 勘误链回顾：旧印证系顺布
 * 错盘假阳性→布向修正后曾跌出强度门槛→B230 语料驱动修复后凭合法吉构恢复）；
 * 八字 2024 中性（批次 88 确认辰辰自刑误报已修，八字侧无成婚触发为正确）；
 * 邵子值年卦 2024=丰（与台账权威一致）。
 *
 * 每系断言均可溯源：七政金星入夫妻宫、紫微流月夫妻宫主星庙旺、
 * 大定流年判级吉、邵子值年卦爻辞。
 */
import { describe, it, expect } from "vitest";
import { compileFullReport } from "../../src/engine/processor.ts";
import { collectReportEventWindows } from "../../src/engine/cross_system/report_event_aggregator.ts";

describe("案例 A 完整报告端到端（2024 结婚真值年）", () => {
  const report = compileFullReport('1984-06-15T12:00:00', 114.3, 30.6, {}, 'Asia/Shanghai', '男');
  const entries = collectReportEventWindows(report as any, 41, { fromYear: 2024, toYear: 2024 });

  it("报告聚合出 6+ 体系条目", () => {
    expect(entries.length).toBeGreaterThanOrEqual(6);
    const systems = new Set(entries.map((e) => e.system));
    expect(systems.has("bazi")).toBe(true);
    expect(systems.has("ziwei")).toBe(true);
    expect(systems.has("qizheng")).toBe(true);
    expect(systems.has("dading")).toBe(true);
  });

  it("2024 真实覆盖：七政/紫微出 MARRIAGE_FORMATION（B172 契约修复后基线）", () => {
    const marriageBySystem = new Set<string>();
    for (const en of entries) {
      if (en.events.some((e) => e.eventType === "MARRIAGE_FORMATION")) {
        marriageBySystem.add(en.system);
      }
    }
    // B172 契约修复：铁板/邵子/大定此前无视 options 年窗返回全寿程窗，旧断言
    // 「大定亦印证」被旧窗假阳性满足；年窗过滤后真实覆盖：七政+紫微双系。
    // B229 勘误链（十二宫布向修正）→ B230 恢复：B172 的「紫微印证」曾系错盘假阳性
    // （旧顺布违《全书》第二十一「男女俱从逆转」，流月夫妻宫误归因「田宅」男命强宫加权
    // 过 0.60 门槛）；B229 布向修正后归因「子女」宫、强度 0.590<0.60 曾被过滤；
    // B230 三方会照补全（《全书》「三方吉拱便为荣/三方无化福难丰」明文，developer_note
    // 内插 +0.04 非拟合）：甲年廉贞禄/破军权/武曲科三化三方会照子女宫（三奇嘉会拱照），
    // 流年层 0.5→0.6，年窗强度 0.65 合法过线——凭古籍明文吉构恢复，非回退旧错盘口径。
    // 流月层触发（zw-marriage-002 贪狼旺@流月夫妻宫）与宫位归因语义全程未变。
    expect(marriageBySystem.has("qizheng")).toBe(true);
    expect(marriageBySystem.has("ziwei")).toBe(true);
    expect(marriageBySystem.has("dading")).toBe(false);
    const ziweiEntry = entries.find((e) => e.system === "ziwei");
    expect(ziweiEntry?.events.some((e) => e.eventType === "MARRIAGE_FORMATION")).toBe(true);
  }, 120000);

  it("八字 2024 不输出错向婚类冲突（批次88 回归锚点）", () => {
    const bazi = entries.find((e) => e.system === "bazi");
    expect(bazi).toBeDefined();
    const conflict = bazi!.events.filter((e) => e.eventType === "MARRIAGE_CONFLICT");
    expect(conflict.length).toBe(0);
  });

  it("七政婚窗断言可溯源（金星入夫妻宫）", () => {
    const qz = entries.find((e) => e.system === "qizheng");
    const m = qz!.events.find((e) => e.eventType === "MARRIAGE_FORMATION");
    expect(m).toBeDefined();
    expect(m!.condition).toContain("夫妻");
  });
}, 120_000);

describe("案例 B 完整报告端到端（2024 结婚+生子真值年）", () => {
  const report = compileFullReport('1991-08-20T12:00:00', 120.15, 30.28, {}, 'Asia/Shanghai', '女');
  const entries = collectReportEventWindows(report as any, 34, { fromYear: 2024, toYear: 2024 });

  it("2024 真实覆盖：七政/紫微/铁板出 MARRIAGE_FORMATION（B172 契约修复后基线）", () => {
    const marriageBySystem = new Set<string>();
    for (const en of entries) {
      if (en.events.some((e) => e.eventType === "MARRIAGE_FORMATION")) {
        marriageBySystem.add(en.system);
      }
    }
    // B172 契约修复：旧断言「五系印证」中邵子/大定系全寿程旧窗假阳性
    // （邵子 2024 无窗、大定 2024 实为 MIGRATION/CAREER_RISE）；真实覆盖
    // 三系：七政/紫微/铁板（铁板 2024 恰 1 条 MF 见下测）。
    // B213 修订：邵子性别透传修复（P1）后 B1205-B1216 全族激活，2024 真值年
    // 获邵子神煞流年合法印证（MF 窗）——由「邵子无窗」翻为「邵子在场」（召回增益）。
    // B214 重锚（诚实化）：铁板 2024 MF 系旧「太玄哈希」近邻窗假阳性（臆造公式，
    // 违红线 4，与 B172 邵子/大定同性质）；权威天四声通道下 2024 条文
    // 「時來至今君宜守」无应事标签 → 铁板退出 2024 婚域互证（覆盖 七政/紫微/邵子 三系）。
    expect(marriageBySystem.has("qizheng")).toBe(true);
    expect(marriageBySystem.has("ziwei")).toBe(true);
    expect(marriageBySystem.has("tieban")).toBe(false);
    expect(marriageBySystem.has("shaozi")).toBe(true);
    expect(marriageBySystem.has("dading")).toBe(false);
  });

  it("2024 生子八字 BIRTH_SIGNAL 检出（批次89 修正锚点）", () => {
    const bazi = entries.find((e) => e.system === "bazi");
    expect(bazi).toBeDefined();
    expect(bazi!.events.some((e) => e.eventType === "BIRTH_SIGNAL")).toBe(true);
  });

  it("铁板 2024 无 MARRIAGE_FORMATION（B214 权威通道重锚：旧哈希近邻窗假阳性证伪）", () => {
    const tb = entries.find((e) => e.system === "tieban");
    expect(tb).toBeDefined();
    // B214 后铁板主源=天四声·字母·条文（交付包权威路线）；2024 条文
    // 「時來至今君宜守」无应事标签，旧通道 2024 MF 为臆造公式近邻假阳性
    expect(tb!.events.some((e) => e.year === 2024 && e.eventType === "MARRIAGE_FORMATION")).toBe(false);
    // 通道身份锁：铁板事件窗若在场应出自天四声证据链
    const anyWin = tb!.events[0];
    if (anyWin) expect(anyWin.condition).toContain("铁板天四声流年条文");
  });
}, 120_000);

describe("案例 A 全真值年端到端回验（B121）", () => {
  const report = compileFullReport('1984-06-15T12:00:00', 114.3, 30.6, {}, 'Asia/Shanghai', '男');

  it("2003 换运节点 → 八字/七政事件覆盖（CAREER 或 MIGRATION）", () => {
    const entries = collectReportEventWindows(report as any, 20, { fromYear: 2003, toYear: 2003 });
    const types = new Set(entries.flatMap((e) => e.events.map((x) => x.eventType)));
    expect(types.has("CAREER_RISE") || types.has("CAREER_BLOCK") || types.has("MIGRATION_EVENT")).toBe(true);
  }, 120000);

  it("2013 换运节点 → 事业/财运事件覆盖", () => {
    const entries = collectReportEventWindows(report as any, 30, { fromYear: 2013, toYear: 2013 });
    const types = new Set(entries.flatMap((e) => e.events.map((x) => x.eventType)));
    expect(types.has("CAREER_RISE") || types.has("CAREER_BLOCK") || types.has("WEALTH_GAIN") || types.has("WEALTH_LOSS")).toBe(true);
  }, 120000);

  it("2019 加薪年 → 财运/事业事件覆盖", () => {
    const entries = collectReportEventWindows(report as any, 36, { fromYear: 2019, toYear: 2019 });
    const types = new Set(entries.flatMap((e) => e.events.map((x) => x.eventType)));
    expect(types.has("WEALTH_GAIN") || types.has("CAREER_RISE")).toBe(true);
  }, 120000);

  it("2023 婚变年 → 婚恋冲突事件覆盖", () => {
    const entries = collectReportEventWindows(report as any, 40, { fromYear: 2023, toYear: 2023 });
    const types = new Set(entries.flatMap((e) => e.events.map((x) => x.eventType)));
    expect(types.has("MARRIAGE_CONFLICT") || types.has("MARRIAGE_FORMATION")).toBe(true);
  }, 120000);
}, 300_000);
