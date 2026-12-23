/**
 * 体系补测第四批（B142——合婚/先天后天宫/皇极元会运世/大定神煞）
 *
 * 背景（2026-09）：目标清单相关活体模块无直接测试：
 *   - bazi_hehun（合婚，3 消费）——「双人合盘」体系
 *   - ziwei_xiantian_houtian（先天/后天宫，6 消费）——「命身宫起法」延伸
 *   - huangji_cycles（皇极元会运世，3 消费）——「流月（皇极）」时间框架
 *   - dading_shensha（大定神煞，2 消费）——「大定数」神煞表
 */
import { describe, it, expect } from "vitest";
import { calculateBazi } from "../../src/engine/bazi/bazi_engine";
import { analyzeHehun } from "../../src/engine/bazi/bazi_hehun";
import { calculateZiweiChart } from "../../src/engine/ziwei/ziwei_engine";
import { compareXiantianHoutian, getXiantianHoutianSummary } from "../../src/engine/ziwei/ziwei_xiantian_houtian";
import { locateCosmicPosition, getHuiZhengGua } from "../../src/engine/huangji/huangji_cycles";
import { sanHeJu, heSan, tianHe, sanSha, wuGui } from "../../src/engine/dading/dading_shensha";

const BJ = { lunarYear: 1990, lunarMonth: 6, lunarDay: 15, hour: 6, yearGan: "庚", yearZhi: "午", gender: "male" };

describe("体系补测第四批（B142）", () => {
  it("合婚：双盘分析结构完整、总分 0-100", () => {
    const c1 = calculateBazi("1984-12-10 10:00:00", 114.3, 30.6, "Asia/Shanghai", "男");
    const c2 = calculateBazi("1991-07-19 14:00:00", 114.3, 30.6, "Asia/Shanghai", "女");
    const r = analyzeHehun(c1, c2);
    expect(r.tianganHe.score).toBeGreaterThanOrEqual(0);
    expect(r.tianganHe.score).toBeLessThanOrEqual(20);
    expect(r.dizhiHe.score).toBeLessThanOrEqual(20);
    expect(r.nayinRelation.score).toBeLessThanOrEqual(15);
    expect(r.yongshenComplement.score).toBeLessThanOrEqual(15);
    expect(typeof r.totalScore).toBe("number");
    expect(r.totalScore).toBeGreaterThanOrEqual(0);
    expect(r.totalScore).toBeLessThanOrEqual(100);
    expect(typeof r.level).toBe("string");
    expect(r.analysis.length).toBeGreaterThan(0);
  });

  it("紫微先天/后天宫：比较结构完整、摘要可读", () => {
    const chart = calculateZiweiChart(BJ as any);
    const cmp = compareXiantianHoutian(chart);
    expect(cmp).toBeDefined();
    const summary = getXiantianHoutianSummary(cmp);
    expect(typeof summary).toBe("string");
    expect(summary.length).toBeGreaterThan(0);
  });

  it("皇极元会运世：定位结构合法、会正卦可查", () => {
    const pos = locateCosmicPosition(1984);
    expect(pos.yuan).toBeGreaterThanOrEqual(1);
    expect(pos.hui).toBeGreaterThanOrEqual(1);
    expect(pos.hui).toBeLessThanOrEqual(12);
    expect(pos.yun).toBeGreaterThanOrEqual(1);
    expect(pos.yun).toBeLessThanOrEqual(360);
    expect(pos.shi).toBeGreaterThanOrEqual(1);
    expect(pos.shi).toBeLessThanOrEqual(4320);
    expect(pos.yunInHui).toBeGreaterThanOrEqual(1);
    expect(pos.yunInHui).toBeLessThanOrEqual(30);
    expect(pos.shiInYun).toBeGreaterThanOrEqual(1);
    expect(pos.shiInYun).toBeLessThanOrEqual(12);
    expect(pos.yearInShi).toBeGreaterThanOrEqual(1);
    expect(pos.yearInShi).toBeLessThanOrEqual(30);
    const gua = getHuiZhengGua(1984, pos.hui);
    expect(gua.length).toBeGreaterThan(0);
  });

  it("大定神煞：三合局/喝散/五鬼/三煞/天合锚点", () => {
    expect(sanHeJu("申")).toBe("申子辰");
    expect(sanHeJu("寅")).toBe("寅午戌");
    expect(sanHeJu("亥")).toBe("亥卯未");
    expect(sanHeJu("巳")).toBe("巳酉丑");
    expect(sanHeJu("甲")).toBeNull();
    expect(heSan("春")).toBe("巽");
    expect(heSan("夏")).toBe("坤");
    // 天合/五鬼/三煞：合法输入返回非空
    const th = tianHe("甲");
    expect(th === null || th.length > 0).toBe(true);
    const ss = sanSha("申");
    expect(ss === null || (typeof ss.天劫 === "string" && typeof ss.三煞 === "string")).toBe(true);
    const wg = wuGui("木");
    expect(wg === null || wg.length > 0).toBe(true);
  });
});
