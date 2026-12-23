/**
 * B317 — 四时旺相休囚死·土旺窗口校勘对拍（bazi_sishi_wangxiang.ts，369 行零专属测试）
 *
 * 权威基准：《三命通会》人元用事分野（sanming_tonghui.txt）：
 *   「三月建辰辰中有乙木用事七日壬水墓库五日戊土十八日」
 *   「六月建未未中有丁火用事七日甲木墓库五日己土十八日」
 *   「九月建戌戌中有辛金用事七日丙火墓库五日戊土十八日」
 *   「十二月建丑丑中有癸水用事七日庚金墓库五日己土十八日」
 *
 * ★B317 修复（实锤）：旧 isTuwangPeriod 对辰未戌丑月【整月】返回 true，
 * 全月走土旺表——辰月前 12 日（乙木七日+壬水五日用事）仍当春令木旺，
 * 旧实现误判土旺（辰月甲日主应得旺 100 分，旧得囚 30 分，bazi_scoring
 * sishiDelta=(score-50)×0.04 差 2.8 分）。修复：以 luckStartDetails.diffHours
 * （bazi_engine 节气迭代精确解）推算距段末小时数 ≤432h（18日）才入土旺；
 * 逆行排盘段末=段长730.5h−diffHours（近似，边界误差≤1天）；
 * 无节气数据回退本季主气表（不再整月土旺）。
 *
 * 四季旺相休囚死四表与土旺表本身经对拍无误（《渊海子平》/《三命通会》
 * 卷一五行旺相休囚死：春木旺火相水休金囚土死，余季仿此），测试锁定防漂移。
 */
import { describe, it, expect } from "vitest";
import { evaluateSishiWangxiang } from "../../src/engine/bazi/bazi_sishi_wangxiang.ts";
import type { BaziChart } from "../../src/engine/bazi/bazi_engine.ts";

function mkChart(opts: {
  monthGan: string; monthZhi: string;
  dayGan?: string; dayZhi?: string;
  direction?: "顺" | "逆";
  diffHours?: number | null;
}): BaziChart {
  const details = opts.diffHours == null ? undefined : {
    luckStartMethod: "solar_longitude_iterative",
    previousJieQi: "节A", nextJieQi: "节B",
    diffHours: opts.diffHours, luckStartAge: 5,
  };
  return {
    year: { gan: "甲", zhi: "子" },
    month: { gan: opts.monthGan, zhi: opts.monthZhi },
    day: { gan: opts.dayGan ?? "甲", zhi: opts.dayZhi ?? "子" },
    hour: { gan: "庚", zhi: "午" },
    luckDirection: opts.direction ?? "顺",
    luckStartAge: 5,
    ...(details ? { luckStartDetails: details } : {}),
  } as BaziChart;
}

describe("B317 四季旺相休囚死四表（防漂移锁定）", () => {
  it("春（寅月，甲日主→旺100）", () => {
    const r = evaluateSishiWangxiang(mkChart({ monthGan: "丙", monthZhi: "寅", dayGan: "甲" }));
    expect(r.season).toBe("春");
    expect(r.dayMasterLevel).toBe("旺");
    expect(r.dayMasterScore).toBe(100);
    const yearPillar = r.pillars[0];
    // 年柱甲(木)旺100、子(水)休50
    expect(yearPillar.gan.level).toBe("旺");
    expect(yearPillar.zhi.level).toBe("休");
  });

  it("夏（午月，庚日主→死10）", () => {
    const r = evaluateSishiWangxiang(mkChart({ monthGan: "庚", monthZhi: "午", dayGan: "庚" }));
    expect(r.season).toBe("夏");
    expect(r.dayMasterLevel).toBe("死");
    expect(r.dayMasterScore).toBe(10);
  });

  it("秋（酉月，庚日主→旺100；火囚）", () => {
    const r = evaluateSishiWangxiang(mkChart({ monthGan: "丁", monthZhi: "酉", dayGan: "庚" }));
    expect(r.season).toBe("秋");
    expect(r.dayMasterLevel).toBe("旺");
    // 时柱庚午：午火在秋为囚30
    expect(r.pillars[3].zhi.level).toBe("囚");
    expect(r.pillars[3].zhi.score).toBe(30);
  });

  it("冬（子月，丙日主→死10；土囚）", () => {
    const r = evaluateSishiWangxiang(mkChart({ monthGan: "壬", monthZhi: "子", dayGan: "丙" }));
    expect(r.season).toBe("冬");
    expect(r.dayMasterLevel).toBe("死");
    // 日柱丙子：子水在冬为旺
    expect(r.pillars[2].zhi.level).toBe("旺");
  });
});

describe("B317 土旺窗口（末18日，B317 核心修复）", () => {
  it("辰月顺行距段末≤432h → 土旺（甲木日主→囚）", () => {
    const r = evaluateSishiWangxiang(mkChart({ monthGan: "戊", monthZhi: "辰", dayGan: "甲", diffHours: 100 }));
    expect(r.isTuwangMonth).toBe(true);
    expect(r.seasonElement).toBe("土");
    expect(r.dayMasterLevel).toBe("囚");
    expect(r.dayMasterScore).toBe(30);
  });

  it("辰月顺行距段末>432h → 春令木旺（回归旧缺陷：不再整月土旺）", () => {
    const r = evaluateSishiWangxiang(mkChart({ monthGan: "戊", monthZhi: "辰", dayGan: "甲", diffHours: 600 }));
    expect(r.isTuwangMonth).toBe(false);
    expect(r.seasonElement).toBe("木");
    expect(r.dayMasterLevel).toBe("旺");
    expect(r.dayMasterScore).toBe(100);
  });

  it("辰月逆行：距上节630h（段末≈100h）→ 土旺；400h（段末≈330h）→ 土旺", () => {
    const r1 = evaluateSishiWangxiang(mkChart({ monthGan: "戊", monthZhi: "辰", dayGan: "甲", direction: "逆", diffHours: 630 }));
    expect(r1.isTuwangMonth).toBe(true);
    const r2 = evaluateSishiWangxiang(mkChart({ monthGan: "戊", monthZhi: "辰", dayGan: "甲", direction: "逆", diffHours: 400 }));
    expect(r2.isTuwangMonth).toBe(true);
  });

  it("无 luckStartDetails → 回退本季主气表（辰→春木旺、未→夏火旺、戌→秋金旺、丑→冬水旺）", () => {
    const chen = evaluateSishiWangxiang(mkChart({ monthGan: "戊", monthZhi: "辰", dayGan: "甲" }));
    expect(chen.isTuwangMonth).toBe(false);
    expect(chen.dayMasterLevel).toBe("旺");
    const wei = evaluateSishiWangxiang(mkChart({ monthGan: "丁", monthZhi: "未", dayGan: "丙" }));
    expect(wei.isTuwangMonth).toBe(false);
    expect(wei.dayMasterLevel).toBe("旺");
    const xu = evaluateSishiWangxiang(mkChart({ monthGan: "庚", monthZhi: "戌", dayGan: "庚" }));
    expect(xu.isTuwangMonth).toBe(false);
    expect(xu.dayMasterLevel).toBe("旺");
    const chou = evaluateSishiWangxiang(mkChart({ monthGan: "癸", monthZhi: "丑", dayGan: "壬" }));
    expect(chou.isTuwangMonth).toBe(false);
    expect(chou.dayMasterLevel).toBe("旺");
  });

  it("土旺表全表（土旺/金相/火休/木囚/水死）", () => {
    const r = evaluateSishiWangxiang(mkChart({
      monthGan: "戊", monthZhi: "辰", dayGan: "戊", diffHours: 100,
    }));
    const dayPillar = r.pillars[2]; // 戊子：戊(土)旺、子(水)死
    expect(dayPillar.gan.level).toBe("旺");
    expect(dayPillar.gan.score).toBe(100);
    expect(dayPillar.zhi.level).toBe("死");
    expect(dayPillar.zhi.score).toBe(10);
  });

  it("非土旺月永远不入土旺（卯月 diffHours=50 仍春表）", () => {
    const r = evaluateSishiWangxiang(mkChart({ monthGan: "己", monthZhi: "卯", dayGan: "甲", diffHours: 50 }));
    expect(r.isTuwangMonth).toBe(false);
    expect(r.seasonElement).toBe("木");
  });
});

describe("B317 主流程结构", () => {
  it("四柱 pillarScore=干0.4+支0.6，avgScore 为四柱均值，评分确定性", () => {
    const r = evaluateSishiWangxiang(mkChart({ monthGan: "戊", monthZhi: "辰", dayGan: "甲", diffHours: 600 }));
    for (const p of r.pillars) {
      expect(p.pillarScore).toBe(Math.round(p.gan.score * 0.4 + p.zhi.score * 0.6));
    }
    const sum = r.pillars.reduce((s, p) => s + p.pillarScore, 0);
    expect(r.avgScore).toBe(Math.round(sum / 4));
    const r2 = evaluateSishiWangxiang(mkChart({ monthGan: "戊", monthZhi: "辰", dayGan: "甲", diffHours: 600 }));
    expect(r2).toEqual(r);
  });

  it("五行分布占比归一 & 综合论断含日主状态", () => {
    const r = evaluateSishiWangxiang(mkChart({ monthGan: "戊", monthZhi: "辰", dayGan: "甲", diffHours: 600 }));
    const total = r.elementDistribution.reduce((s, e) => s + e.percentage, 0);
    // 逐元素独立四舍五入，合计存在 ±2% 舍入偏差（非引擎缺陷）
    expect(total).toBeGreaterThanOrEqual(98);
    expect(total).toBeLessThanOrEqual(102);
    expect(r.interpretation.join("|")).toContain("日主在春季");
  });
});
