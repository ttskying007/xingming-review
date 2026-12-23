/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * AI 反向审计 —— 序列化层单测
 * 覆盖：全部序列化器空值安全、关键字段覆盖断言、条文 cap 截断（六亲优先）、
 * 注入策略目标映射、审计目标关键词解析、快照组装。
 */

import { describe, it, expect } from "vitest";
import {
  serializeBaziFull,
  serializeZiweiFull,
  serializeQizhengFull,
  serializeTiebanFull,
  serializeShaoziFull,
  serializeHuangjiFull,
  serializeDadingFull,
  serializeCrossResults,
  serializeEventsForAudit,
  DEFAULT_CLAUSE_CAP,
} from "../../../src/engine/ai_audit/audit_serializers.ts";
import {
  resolveInjectionLevel,
  detectAuditTarget,
  INJECTION_LEVELS,
} from "../../../src/engine/ai_audit/injection_policy.ts";
import {
  buildAuditSnapshot,
  buildAuditSnapshotForTarget,
} from "../../../src/engine/ai_audit/audit_snapshot.ts";
import type { FullXMSYReport } from "../../../src/engine/types.ts";

/** 空报告夹具：验证空值安全 */
const emptyReport = {} as unknown as FullXMSYReport;

const ALL_SERIALIZERS = [
  serializeBaziFull,
  serializeZiweiFull,
  serializeQizhengFull,
  serializeTiebanFull,
  serializeShaoziFull,
  serializeHuangjiFull,
  serializeDadingFull,
  serializeCrossResults,
  serializeEventsForAudit,
];

describe("序列化器空值安全", () => {
  it("全部序列化器在空 report 下不抛错", () => {
    for (const fn of ALL_SERIALIZERS) {
      expect(() => fn(emptyReport)).not.toThrow();
    }
  });

  it("缺失体系输出「数据缺失」标记", () => {
    expect(serializeBaziFull(emptyReport)).toContain("数据缺失");
    expect(serializeZiweiFull(emptyReport)).toContain("数据缺失");
    expect(serializeQizhengFull(emptyReport)).toContain("数据缺失");
    expect(serializeTiebanFull(emptyReport)).toContain("数据缺失");
    expect(serializeShaoziFull(emptyReport)).toContain("数据缺失");
    expect(serializeHuangjiFull(emptyReport)).toContain("数据缺失");
    expect(serializeDadingFull(emptyReport)).toContain("数据缺失");
    expect(serializeEventsForAudit(emptyReport)).toContain("暂无");
  });

  it("dadingError 存在时输出引擎失败而非缺失", () => {
    const report = { dadingError: "四柱缺失" } as unknown as FullXMSYReport;
    expect(serializeDadingFull(report)).toContain("引擎失败");
  });
});

describe("serializeBaziFull 关键字段", () => {
  const report = {
    baziChart: {
      year: { ganzhi: "甲子", gan: "甲", zhi: "子", nayin: "海中金", tenDeityGan: "比肩", shensha: ["天乙贵人"] },
      month: { ganzhi: "丙寅" },
      day: { ganzhi: "戊寅" },
      hour: { ganzhi: "壬子" },
      luckDirection: "顺行",
      luckStartAge: 4,
      majorLucks: [{ age: 4, startYear: 1988, ganzhi: "丁卯" }],
      kongwang: { positions: ["戌亥"] },
      taigong: { taiYuan: "丁巳", mingGong: "申", shenGong: "寅" },
    },
    baziScoring: {
      wangshuaiLevel: "偏强",
      wangshuaiScore: 72,
      geJuName: "正官格",
      geJuScore: 68,
      xiElements: ["木", "火"],
      jiElements: ["金"],
      score: 78,
      yuelingScore: 60,
      genqiScore: 55,
      touganbangfuScore: 50,
      hechongxinghaiScore: 45,
      tiaohouScore: 40,
    },
    baziAnnualReadings: [
      { year: 2018, geju: "杀印相生", score: 70, direction: "利事业", shensha: ["桃花"] },
    ],
  } as unknown as FullXMSYReport;

  it("四柱干支/纳音/十神/神煞/大运/旺衰格局全部输出", () => {
    const out = serializeBaziFull(report);
    expect(out).toContain("甲子");
    expect(out).toContain("海中金");
    expect(out).toContain("比肩");
    expect(out).toContain("天乙贵人");
    expect(out).toContain("丁卯");
    expect(out).toContain("偏强");
    expect(out).toContain("正官格");
    expect(out).toContain("木");
  });

  it("baziChart 缺失时回退 astrometricData.bazi", () => {
    const fallback = {
      astrometricData: { bazi: { year: { ganzhi: "庚午" } } },
    } as unknown as FullXMSYReport;
    expect(serializeBaziFull(fallback)).toContain("庚午");
  });
});

describe("serializeZiweiFull 关键字段", () => {
  const report = {
    ziweiChart: {
      mingGong: 0,
      shenGong: 4,
      mingGanzhi: "甲子",
      nayin: "海中金",
      wuxingJu: "水二",
      mingzhuStar: "贪狼",
      shenzhuStar: "天机",
      sihua: { lu: "廉贞", quan: "破军", ke: "武曲", ji: "太阴" },
      palaces: [
        { name: "命宫", dizhi: "子", mainStars: ["紫微"], auxStars: ["左辅"], shaStars: [], miscStars: [], sihua: ["禄"], brightness: "庙" },
        { name: "兄弟", dizhi: "丑", mainStars: [], auxStars: [], shaStars: ["擎羊"], miscStars: [], brightness: "陷" },
      ],
      daxian: [{ startAge: 4, endAge: 13, palace: 0 }],
    },
    ziweiPatterns: [{ name: "紫府同宫", confidence: 0.9 }],
    ziweiJiazhao: [{ palace: "命宫", stars: ["天魁", "天钺"] }],
    ziweiFlyingStar: { layers: [{ palaceName: "命宫", star: "廉贞", hua: "化禄" }] },
    // 真实形状 TransitResult：liunian/liuyue/liuri/liushi 四层 TransitLayer + summary
    ziweiTransit: {
      liunian: { level: "year", mingGong: 5, palaceName: "子女", dizhi: "午", sourceGan: "戊" },
      liuyue: { level: "month", mingGong: 9, palaceName: "迁移", dizhi: "戌", sourceGan: "甲" },
      summary: "2024甲辰年流年命宫落子女宫，四化聚焦子女/合伙领域。",
    },
  } as unknown as FullXMSYReport;

  it("命宫/四化/主星/亮度/格局/飞星/流运输出", () => {
    const out = serializeZiweiFull(report);
    expect(out).toContain("命宫在子");
    expect(out).toContain("化禄");
    expect(out).toContain("紫微");
    expect(out).toContain("亮度庙");
    expect(out).toContain("紫府同宫");
    expect(out).toContain("飞星四化");
    // 流运四层：流年命宫/流月命宫（含宫名/地支/起飞干）
    expect(out).toContain("流年命宫");
    expect(out).toContain("子女");
    expect(out).toContain("流月命宫");
  });
});

describe("serializeQizhengFull 关键字段", () => {
  const report = {
    astrometricData: {
      mingGongName: "卯",
      mingDuName: "氐",
      shenGongName: "酉",
      mingDuRuler: "土",
      stars: {
        太阳: { name: "太阳", longitude: 123.456, palaceName: "卯", mansionName: "氐", mansionDegree: 8, brightness: "明", isRetrograde: false },
        太阴: { name: "太阴", longitude: 90.1, palaceName: "酉", mansionName: "毕", mansionDegree: 12, brightness: "暗", isRetrograde: true },
      },
      ennYongChouNan: { tiStar: "太阳", tiElement: "火", enStars: ["木"], yongStars: ["火"], chouStars: ["金"], nanStars: ["水"] },
      starPowers: { 太阳: { starName: "太阳", totalPower: 85 } },
      guolaoPatterns: [{ name: "月挂柳梢", category: "贵格", confidence: 0.8 }],
      conjunctions: [{ star1: "太阳", type: "合", star2: "木星", angle: 15, effect: "auspicious" }],
      aspects69: [{ starA: "太阳", aspectType: "刑", starB: "太阴", angle: 90 }],
    },
  } as unknown as FullXMSYReport;

  it("星曜黄经/宿度/亮度/恩用仇难/格局/交会输出", () => {
    const out = serializeQizhengFull(report);
    expect(out).toContain("太阳");
    expect(out).toContain("123.46");
    expect(out).toContain("氐");
    expect(out).toContain("恩用仇难");
    expect(out).toContain("月挂柳梢");
    expect(out).toContain("交会");
    expect(out).toContain("逆行");
  });
});

describe("条文 cap 截断（六亲优先）", () => {
  const makeClauses = (count: number) =>
    Array.from({ length: count }, (_, i) => ({
      id: 1001 + i,
      domain: i % 5 === 0 ? "父母" : "其他",
      clause: `条文${i}`,
      confidence: 0.8,
      keyNumber: i,
      source: "test",
    }));

  it("铁板 30 条 → 截断为 DEFAULT_CLAUSE_CAP 且六亲域优先", () => {
    const report = {
      tiebanResult: {
        taixuanTotal: 1234,
        xiantianGua: "乾",
        houtianGua: "坤",
        bianYao: 3,
        xiantianMethod: "standard",
        kaoKe: { keNumber: 3 },
        clauses: makeClauses(30),
      },
    } as unknown as FullXMSYReport;
    const out = serializeTiebanFull(report);
    expect(out).toContain(`前${DEFAULT_CLAUSE_CAP}条`);
    // 六亲域条文（id=1001 父母）排在截断首位
    expect(out.indexOf("[1001条·父母]")).toBeGreaterThanOrEqual(0);
    expect(out).toContain("[1001条·父母] 条文0");
    // 超出 cap 的条文不出现
    expect(out).not.toContain("条文29");
  });

  it("邵子同款截断策略", () => {
    const report = {
      shaoziResult: {
        factSum: 5678,
        minuteBase: 40,
        shaoziBase: 60,
        yuanHuiYunShi: { yuan: 1, hui: 2, yun: 3, shi: 4 },
        xiantianMingGua: { upper: "乾", lower: "坤" },
        clauses: makeClauses(30),
      },
    } as unknown as FullXMSYReport;
    const out = serializeShaoziFull(report);
    expect(out).toContain(`前${DEFAULT_CLAUSE_CAP}条`);
    expect(out).not.toContain("条文29");
  });
});

describe("serializeDadingFull 关键字段", () => {
  const report = {
    dadingResult: {
      pillars: { year: "甲子", month: "丙寅", day: "戊寅", hour: "壬子" },
      gender: "男",
      core: {
        total: 4321,
        base: 360,
        baseName: "后天八卦",
        digits: [4, 3, 2, 1],
        guas: [{ seat: 1, gua: "坎" }],
        lacks: [{ seat: 3, desc: "缺木" }],
      },
      duanjue: [{ name: "天地定位", text: "乾上坤下" }],
      nine: { domains: [{ domain: "婚姻", verdict: "晚成" }] },
      yongji: { yong: ["火"], ji: ["金"] },
      luck: [{ age: 20, verdict: "顺" }],
      flow: [{ year: 2018, gz: "戊戌", qi: "火", yjYear: "平" }],
      huntian: { gongGua: "震", gongWx: "木", note: "身卦在震" },
      kinship: { readings: [{ label: "父亲", lines: ["长寿"] }] },
    },
  } as unknown as FullXMSYReport;

  it("本命数/断诀/九域/混天/六亲输出", () => {
    const out = serializeDadingFull(report);
    expect(out).toContain("4321");
    expect(out).toContain("天地定位");
    expect(out).toContain("婚姻");
    expect(out).toContain("身卦");
    expect(out).toContain("父亲");
  });
});

describe("serializeCrossResults 关键字段", () => {
  const report = {
    crossSystemReport: {
      overallAgreement: 0.65,
      strongestDomain: "婚恋",
      weakestDomain: "财运",
      summary: "总体中等一致",
      domains: [
        { domain: "婚恋", agreement: "较高", confidence: 0.7, consensus: "晚婚", conflicts: ["紫微主早婚"] },
      ],
      tiebanBaziCrossRef: { agreements: [1, 2], conflicts: ["兄弟数不符"], summary: "基本吻合" },
      shaoziBaziCrossRef: { agreements: [3], conflicts: [], summary: "吻合" },
    },
    jointAnalysisResults: {
      婚恋: {
        fusedScore: 76,
        confidence: 0.8,
        consensus: "晚婚",
        conflictArbitration: {
          hasConflict: true,
          conflictType: "timing",
          highScorers: ["八字"],
          lowScorers: ["紫微"],
          resolution: "以八字为准",
        },
      },
    },
    conflictAuditLogs: [{ type: "生克冲突", result: "已制化" }],
  } as unknown as FullXMSYReport;

  it("一致性/域冲突/仲裁/日志输出", () => {
    const out = serializeCrossResults(report);
    expect(out).toContain("65%");
    expect(out).toContain("婚恋");
    expect(out).toContain("仲裁");
    expect(out).toContain("以八字为准");
    expect(out).toContain("冲突制化");
  });
});

describe("injection_policy 目标映射", () => {
  it("general → L2 含 cross（普通审计问答也能看到跨系统一致性/冲突信号）", () => {
    const p = resolveInjectionLevel("general");
    expect(p.level).toBe("L2");
    expect(p.serializers).toEqual(["bazi", "ziwei", "qizheng", "tieban", "shaozi", "cross"]);
  });

  it("conflict-arbitration → L3 全量", () => {
    const p = resolveInjectionLevel("conflict-arbitration");
    expect(p.level).toBe("L3");
    expect(p.serializers).toEqual(INJECTION_LEVELS.L3.serializers);
  });

  it("chart-check → L2 定制（含神数起点不含流年）", () => {
    const p = resolveInjectionLevel("chart-check");
    expect(p.level).toBe("L2");
    expect(p.serializers).toContain("tieban");
    expect(p.serializers).toContain("shaozi");
    expect(p.serializers).not.toContain("events");
  });

  it("shenshu-crossover → L3 神数集合", () => {
    const p = resolveInjectionLevel("shenshu-crossover");
    expect(p.level).toBe("L3");
    expect(p.serializers).toEqual(
      expect.arrayContaining(["tieban", "shaozi", "dading", "huangji"]),
    );
  });
});

describe("detectAuditTarget 关键词解析", () => {
  it("排盘/校验类关键词 → chart-check", () => {
    expect(detectAuditTarget("请帮我审计这次的排盘对不对")).toBe("chart-check");
    expect(detectAuditTarget("复核一下四柱")).toBe("chart-check");
  });

  it("矛盾/冲突类关键词 → conflict-arbitration", () => {
    expect(detectAuditTarget("八字和紫微有矛盾，该信哪个")).toBe("conflict-arbitration");
  });

  it("时辰/反推类关键词 → time-rectification", () => {
    expect(detectAuditTarget("我的出生时辰需要校正吗")).toBe("time-rectification");
  });

  it("同源/数理类关键词 → shenshu-crossover", () => {
    expect(detectAuditTarget("铁板和邵子是不是同源？算法有更优解吗")).toBe("shenshu-crossover");
  });

  it("无关消息 → general", () => {
    expect(detectAuditTarget("今天天气怎么样")).toBe("general");
  });
});

describe("audit_snapshot 快照组装", () => {
  it("L3 快照包含全部体系与审计约束", () => {
    const snap = buildAuditSnapshot(emptyReport, "L3");
    expect(snap).toContain("注入级别：L3");
    expect(snap).toContain("审计约束");
    expect(snap).toContain("【八字排盘】数据缺失");
    expect(snap).toContain("【大定神数】数据缺失");
  });

  it("L1 快照仅三体系", () => {
    const snap = buildAuditSnapshot(emptyReport, "L1");
    expect(snap).toContain("体系：3 个");
    expect(snap).not.toContain("【大定神数】");
  });

  it("maxLinesPerSection 截断生效", () => {
    const report = {
      baziChart: {
        year: { ganzhi: "甲子" },
        month: { ganzhi: "丙寅" },
        day: { ganzhi: "戊寅" },
        hour: { ganzhi: "壬子" },
        luckDirection: "顺行",
        luckStartAge: 4,
      },
    } as unknown as FullXMSYReport;
    const snap = buildAuditSnapshot(report, "L3", { maxLinesPerSection: 3 });
    expect(snap).toContain("已截断");
  });

  it("buildAuditSnapshotForTarget 返回策略与快照", () => {
    const { snapshot, policy } = buildAuditSnapshotForTarget(emptyReport, "annual-audit");
    expect(policy.target).toBe("annual-audit");
    expect(policy.level).toBe("L3");
    expect(snapshot).toContain("注入级别：L3");
  });
});
