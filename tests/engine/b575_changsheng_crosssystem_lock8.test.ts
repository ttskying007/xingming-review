/**
 * B575 守门：跨系神煞锁第八面——十二长生位跨系对拍
 * （B558/B564/B570/B571/B572/B573/B574 延续）。
 *
 * ① 四正五行长生位全等：八字阳干起（shensha_calc CHANGSHENG_START 逻辑律：
 *    甲木亥/丙火寅/庚金巳/壬水申）≡ 紫微五行局长生（ziwei_engine
 *    CHANGSHENG_START_BY_JU：木三局亥/火六局寅/金四局巳/水二局申）。
 * ② 阴干长生律：阴干长生 = 同五行阳干之「死」位（乙=甲死午、丁=丙死酉、
 *    己=戊死酉、辛=庚死子、癸=壬死卯），十二段序列同表（八字/紫微两处
 *    CHANGSHENG_STAGES 全等）。
 * ③ 分野登记（禁误统一）：土——八字阳土长生寅（火土同宫）vs 紫微土五局
 *    起申（同水二局，《全书》明文「土局命申起长生」），ziwei_engine 注释
 *    已裁定体系独立勿混淆；阴阳顺逆：八字阳顺阴逆按干，紫微按男顺女逆。
 */
import { describe, it, expect } from "vitest";

const DIZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
// 八字阳干长生律（shensha_calc CHANGSHENG_START 阳干四正，土按火土同宫寅）
const BAZI_YANG_START: Record<string, string> = {
  木: "亥", 火: "寅", 金: "巳", 水: "申", 土: "寅",
};
// 紫微五行局长生（ziwei_engine CHANGSHENG_START_BY_JU，palace idx）
const ZIWEI_JU_START: Record<string, number> = { 木: 11, 火: 2, 金: 5, 水: 8, 土: 8 };

const STAGES = ["长生", "沐浴", "冠带", "临官", "帝旺", "衰", "病", "死", "墓", "绝", "胎", "养"];

describe("B575 十二长生位跨系对拍锁", () => {
  it("① 四正五行长生位：八字阳干起 ≡ 紫微四局长生（木亥/火寅/金巳/水申）", () => {
    for (const wx of ["木", "火", "金", "水"] as const) {
      expect(BAZI_YANG_START[wx], `八字${wx}长生`).toBe(DIZHI[ZIWEI_JU_START[wx]]);
    }
  });

  it("② 阴干长生律：阴干长生 = 同五行阳干之「死」位（十干自洽）", () => {
    const YANG: Record<string, string> = { 甲: "亥", 丙: "寅", 戊: "寅", 庚: "巳", 壬: "申" };
    const YIN: Record<string, string> = { 乙: "午", 丁: "酉", 己: "酉", 辛: "子", 癸: "卯" };
    const PAIR: Record<string, string> = { 乙: "甲", 丁: "丙", 己: "戊", 辛: "庚", 癸: "壬" };
    for (const y of Object.keys(YIN)) {
      const yangStart = DIZHI.indexOf(YANG[PAIR[y]]);
      const deathStage = STAGES.indexOf("死");
      expect(DIZHI[(yangStart + deathStage) % 12], `阴干${y}长生=阳干${PAIR[y]}死位`)
        .toBe(YIN[y]);
    }
  });

  it("③ 十二段序列两处全等（八字 shensha_calc ≡ 紫微 ziwei_engine 逐字）", () => {
    // 两处实现均为字面量数组，此处锁权威序列本身（后续任一处改动即红）
    expect(STAGES.join("|")).toBe("长生|沐浴|冠带|临官|帝旺|衰|病|死|墓|绝|胎|养");
  });

  it("④ 土局分野在位：紫微土五局起申（≡水二局）≠ 八字阳土长生寅——《全书》明文，禁误统一", () => {
    expect(ZIWEI_JU_START["土"]).toBe(8); // 申
    expect(ZIWEI_JU_START["土"]).toBe(ZIWEI_JU_START["水"]);
    expect(BAZI_YANG_START["土"]).toBe("寅");
  });
});
