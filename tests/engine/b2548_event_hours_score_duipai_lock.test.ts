/**
 * B2548 时辰评分（event_hours.scoreHour/recommendHoursForEvent）独立对拍锁（A 方向·择日引擎）
 *
 * 勘察（诚实登记）：既有 date_selection_hours.test.ts 8 用例只锁时段约束/结构/流派接线，
 * 无分数合成与神煞序列对拍。本锁补齐：
 * ①十二时辰神煞序列：引擎为「青龙按日干序位移」简化排法（(dayGanIdx%12+branchIdx)%12），
 *   注释已自认简化——与黄道正统「日支六组起青龙」（B2547）不同口径，此为**已知口径差异**，
 *   锁死其确定性防止未来无据漂移（参考实现按公式独立复算）。
 * ②分数合成 40+10+godDelta+ganDelta+yongShenDelta，clamp [0,100]（源码 L161）——
 *   独立复算全分量（含五鼠遁时干→日时干五行四象分值 15/10/-10/5）。
 * ③时段外恒 0 分；recommend 排序降序 + limit + includeZero 全量。
 */
import { describe, it, expect } from "vitest";
import { scoreHour, recommendHoursForEvent } from "../../src/engine/date_selection/event_hours";
import { getHourPillar } from "../../src/engine/date_selection/utils";

const ZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
const GAN = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
/** 参考实现：十二时辰神煞顺行序列（与引擎 HOUR_GODS 同源口诀，独立直写） */
const REF_GODS = ["青龙", "明堂", "天刑", "朱雀", "金匮", "天德", "白虎", "玉堂", "天牢", "玄武", "司命", "勾陈"];
const REF_LUCK: Record<string, number> = {
  青龙: 25, 明堂: 20, 天刑: -20, 朱雀: -15, 金匮: 25, 天德: 30,
  白虎: -25, 玉堂: 20, 天牢: -20, 玄武: -15, 司命: 20, 勾陈: -15,
};
const GAN_WX: Record<string, string> = { 甲: "木", 乙: "木", 丙: "火", 丁: "火", 戊: "土", 己: "土", 庚: "金", 辛: "金", 壬: "水", 癸: "水" };
const ZHI_WX: Record<string, string> = { 子: "水", 丑: "土", 寅: "木", 卯: "木", 辰: "土", 巳: "火", 午: "火", 未: "土", 申: "金", 酉: "金", 戌: "土", 亥: "水" };
/** 参考实现：时干支（五鼠遁，与 utils.getHourPillar 同法独立直写） */
function refHourStem(dayStem: string, branch: string): string {
  const d = GAN.indexOf(dayStem);
  const b = ZHI.indexOf(branch);
  return GAN[((d % 5) * 2 + b) % 10];
}
/** 参考实现：五行关系四象分值（时干 vs 日主） */
function refGanDelta(hourStem: string, dayStem: string): { delta: number; rel: string } {
  const hw = GAN_WX[hourStem];
  const dw = GAN_WX[dayStem];
  const sheng: Record<string, string> = { 木: "火", 火: "土", 土: "金", 金: "水", 水: "木" };
  const ke: Record<string, string> = { 木: "土", 土: "水", 水: "火", 火: "金", 金: "木" };
  if (hw === dw) return { delta: 10, rel: "tong" };
  if (sheng[hw] === dw) return { delta: 15, rel: "sheng" }; // 时干生日主
  if (ke[hw] === dw) return { delta: -10, rel: "ke" };
  if (sheng[dw] === hw) return { delta: 5, rel: "ri_sheng_shi" }; // 日主生时干
  if (ke[dw] === hw) return { delta: 5, rel: "ri_ke_shi" }; // 日主克时干（引擎归 5：rel 其它分支）
  return { delta: 5, rel: "other" };
}
/** 参考实现：scoreHour 全复算（时辰起点小时 = branchIdx*2，与引擎 hourBranchToHour 同口径） */
function refScore(dayStem: string, branch: string, eventLabel: string, yongShen: string[] = []): number {
  const startHour = ZHI.indexOf(branch) * 2;
  const rule = { 开业: [8, 18], 嫁娶: [6, 18], 安葬: [9, 15], 动土: [7, 17], 搬迁: [6, 18], 入宅: [6, 18], 出行: [5, 17] }[eventLabel] ?? [6, 18];
  if (startHour < rule[0] || startHour >= rule[1]) return 0;
  const d = GAN.indexOf(dayStem);
  const god = REF_GODS[((d % 12) + ZHI.indexOf(branch)) % 12];
  const { delta: ganDelta } = refGanDelta(refHourStem(dayStem, branch), dayStem);
  let yong = 0;
  if (yongShen.length > 0) {
    if (yongShen.includes(ZHI_WX[branch] ?? "")) yong = 10;
    else if (yongShen.includes(GAN_WX[refHourStem(dayStem, branch)])) yong = 8;
  }
  return Math.max(0, Math.min(100, Math.round(40 + 10 + REF_LUCK[god] + ganDelta + yong)));
}

describe("B2548 时辰评分独立对拍", () => {
  it("锁1 神煞序列：日干甲/乙/癸 × 12 时辰 全格对拍（简化口径落锁）", () => {
    for (const dayStem of ["甲", "乙", "癸"]) {
      const d = GAN.indexOf(dayStem);
      for (const branch of ZHI) {
        const god = REF_GODS[((d % 12) + ZHI.indexOf(branch)) % 12];
        const r = scoreHour(dayStem, branch, "开业");
        // 评分理由首句含神煞名（时段内才含；子时开业 0 分无神煞理由）
        if (r.score > 0) {
          expect(r.reason.includes(god), `${dayStem}日${branch}时 应值${god}`).toBe(true);
        }
      }
    }
    // 时段内全量对拍：改用默认事件（6-18）——有效时辰 = 卯/辰/巳/午/未/申（起点 6,8,10,12,14,16）
    for (const branch of ZHI) {
      const god = REF_GODS[((0 % 12) + ZHI.indexOf(branch)) % 12]; // 甲日
      const r = scoreHour("甲", branch, "签约");
      if (ZHI.indexOf(branch) * 2 < 6 || ZHI.indexOf(branch) * 2 >= 18) {
        expect(r.score, `${branch} 时段外`).toBe(0); // 时段外恒 0
      } else {
        expect(r.reason.includes(god), `甲日${branch}时 应值${god}`).toBe(true);
      }
    }
  });

  it("锁2 分数合成全分量对拍：甲日辰时/巳时（开业）+ 乙日午时 + 喜用神加分 + clamp", () => {
    // 甲日辰时（开业 8-18 内）：时干五鼠遁 甲日→甲子起 辰=戊辰（戊土）；日主甲木，时干戊土→
    // 木克土=日主克时干（引擎 rel 不匹配生/比/克四分支 → ganDelta=5「日主生时干」文案但 5 分）
    expect(scoreHour("甲", "辰", "开业").score).toBe(refScore("甲", "辰", "开业"));
    expect(scoreHour("甲", "巳", "开业").score).toBe(refScore("甲", "巳", "开业"));
    expect(scoreHour("乙", "午", "开业").score).toBe(refScore("乙", "午", "开业"));
    expect(scoreHour("庚", "申", "开业").score).toBe(refScore("庚", "申", "开业"));
    // 喜用神：时支五行命中 +10
    expect(scoreHour("甲", "辰", "开业", { yongShen: ["土"] }).score).toBe(refScore("甲", "辰", "开业", ["土"]));
    expect(scoreHour("甲", "辰", "开业", { yongShen: ["水"] }).score).toBe(refScore("甲", "辰", "开业", ["水"]));
    // 时段外恒 0：安葬（9-15）的 申时 15:00 起点不在 [9,15) → 0
    expect(scoreHour("甲", "申", "安葬").score).toBe(0);
    expect(scoreHour("甲", "子", "开业").score).toBe(0);
    // 五鼠遁一致性：引擎 getHourPillar 与参考实现
    for (const g of GAN) {
      for (const b of ZHI) {
        expect(getHourPillar(g, ZHI.indexOf(b) * 2).stem).toBe(refHourStem(g, b));
      }
    }
  });

  it("锁3 recommendHoursForEvent：includeZero 全量 12 + 非 0 降序截取 + limit", () => {
    const all = recommendHoursForEvent("甲", "开业", { includeZero: true });
    expect(all).toHaveLength(12);
    expect(all.map(h => h.branch)).toEqual(ZHI); // 时辰序输出
    const good = recommendHoursForEvent("甲", "开业", { includeZero: false });
    expect(good.length).toBeGreaterThan(0);
    expect(good.length).toBeLessThanOrEqual(4);
    for (let i = 1; i < good.length; i++) expect(good[i - 1].score).toBeGreaterThanOrEqual(good[i].score);
    for (const h of good) expect(h.score).toBeGreaterThanOrEqual(50);
    const limited = recommendHoursForEvent("甲", "开业", { limit: 2, includeZero: true });
    // includeZero+limit：截前 2（时辰序，非降序）
    expect(limited).toHaveLength(2);
    expect(limited[0].branch).toBe("子");
  });
});
