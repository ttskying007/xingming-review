import { describe, expect, it } from "vitest";
import { calculatePillarShensha, calculatePalaceShensha } from "../../src/engine/bazi/bazi_engine";
import { calcShensha } from "../../src/engine/bazi/shensha_calc";

/**
 * B259 评分死键审计轮：福德勘误 + 天德死干值清理 + 月德合死代码移除
 *
 * 权威锚（docs/gj/txt/xieli_bianfang.txt）：
 * - 协纪·总要历 L614：「福德者月中福德之神也」+ 历例「福德常居月建前二辰」
 *   + 曹震圭例「建前二辰者是月所生之子……假令正月寅以火生辰土为子」→ 福德=月建+2；
 *   旧引擎月支+4 无古籍锚（+4 与 shensha_lib 旧 stub 同源互窜）。
 * - 天德逐月值：正月丁二月申（申）三月壬四月辛五月亥六月甲七月癸八月寅九月丙十月乙
 *   十一月巳十二月庚——值干八个月 + 值支四个月（卯申午亥酉寅子巳）。
 *   柱层/宫位层函数无干参数，干值八键与柱支/支宫比较永假（B249 天赦同型死代码），
 *   干值月由 shensha_calc MONTH_GAN_TABLE.tiande（值干查柱干/值支查柱支）正确判定，
 *   经 P1-B1 合并进四柱 shensha 供评分消费。
 * - 月德合逐月值干：寅午戌→辛、申子辰→丁、亥卯未→己、巳酉丑→乙——
 *   纯柱干判定，柱层/宫层干值表与支比较全永假，死代码移除（DSL monthgan:yuedehe 覆盖）。
 */

const DIZHI = ["子","丑","寅","卯","辰","巳","午","未","申","酉","戌","亥"];
const M = ["正","二","三","四","五","六","七","八","九","十","冬","腊"];

/** 宫位层探针（第 6 参为 monthZhi） */
function P(palace: string, year: string, month: string): string[] {
  return calculatePalaceShensha(palace, year, "子", "甲", "甲", month, "子");
}

describe("B259 福德勘误对拍", () => {
  // 协纪历例：福德=月建前二辰；曹震圭例正月寅→辰、二月卯→巳
  const FUD = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0, 1];

  it("宫位层：12 月福德=月建+2 全对拍 + 旧 +4 位不命中", () => {
    for (let m = 0; m < 12; m++) {
      const pos = FUD[m];
      expect(P(DIZHI[pos], "子", DIZHI[m]), `${M[m]}月福德@${DIZHI[pos]}`).toContain("福德");
      expect(P(DIZHI[(m + 4) % 12], "子", DIZHI[m]), `${M[m]}月旧+4位`).not.toContain("福德");
    }
  });

  it("柱层：12 月福德=月建+2（月柱探针）", () => {
    // calculatePillarShensha(zhi, yearZhi, dayZhi, dayGan, yearGan, monthZhi)
    for (let m = 0; m < 12; m++) {
      expect(calculatePillarShensha(DIZHI[FUD[m]], "子", "子", "甲", "甲", DIZHI[m]),
        `${M[m]}月柱层福德`).toContain("福德");
      expect(calculatePillarShensha(DIZHI[(m + 4) % 12], "子", "子", "甲", "甲", DIZHI[m]),
        `${M[m]}月柱层旧位`).not.toContain("福德");
    }
  });
});

describe("B259 天德死干值清理对拍", () => {
  // 维值四月：卯月申、午月亥、酉月寅、子月巳（支值月仍由支位层判定）
  const ZHI_MONTH: [number, number][] = [[3, 8], [6, 11], [9, 2], [0, 5]];

  it("宫位层：维值月天德支位命中", () => {
    for (const [m, z] of ZHI_MONTH) {
      expect(P(DIZHI[z], "子", DIZHI[m]), `${DIZHI[m]}月天德@${DIZHI[z]}`).toContain("天德");
    }
  });

  it("宫位层：干值月八支全 12 宫无天德（死代码移除不变式，B635 修订）", () => {
    // 干值月：寅丁 辰壬 巳辛 未甲 申癸 戌丙 亥乙 丑庚——干值月支位层无键，
    // 清理后任何宫位都不应命中天德（干值月由 DSL monthgan:tiande 判定）；
    // B635 修订：驾前天德（子年酉宫）/月例天德（寅月酉宫）系张果歌+例二表双源
    // 合法新源非旧干值回归，本不变式改为：排除驾前位（年支+9）与月例位后仍无天德
    const yueliTiande = ["酉", "戌", "亥", "子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申"];
    const YUEJIAN = "寅卯辰巳午未申酉戌亥子丑".split("");
    for (const m of [2, 4, 5, 7, 8, 10, 11, 1]) {
      const mi = YUEJIAN.indexOf(DIZHI[m]);
      for (let p = 0; p < 12; p++) {
        if (p === 9 || DIZHI[p] === yueliTiande[mi]) continue; // 驾前位10/月例位合法
        expect(P(DIZHI[p], "子", DIZHI[m]), `${DIZHI[m]}月${DIZHI[p]}宫旧干值位`).not.toContain("天德");
      }
    }
  });
});

describe("B259 月德合死代码移除对拍", () => {
  it("宫位层：旧干值位全不命中（永假死代码已移除）", () => {
    // 旧表 寅乙 卯庚 辰丁 巳壬 午辛 未甲 申癸 酉丙 戌乙 亥庚 子丁 丑壬
    const OLD = [0, 7, 3, 5, 9, 0, 10, 2, 10, 7, 3, 1];
    for (let m = 0; m < 12; m++) {
      expect(P(DIZHI[OLD[m]], "子", DIZHI[m]), `${M[m]}月旧月德合位`).not.toContain("月德合");
    }
  });

  it("DSL：月德合=柱干判定生效（寅午戌月辛干/申子辰月丁干命中）", () => {
    const hits = calcShensha({
      pillars: [
        { label: "年", gan: "辛", zhi: "午", dim: "natal" },
        { label: "月", gan: "甲", zhi: "寅", dim: "natal" },
        { label: "日", gan: "辛", zhi: "午", dim: "natal" },
        { label: "时", gan: "甲", zhi: "戌", dim: "natal" },
      ],
      monthZhi: "寅", yearZhi: "午", dayGan: "辛", yearGan: "辛",
    }).map(r => r.name);
    expect(hits, "寅月辛干应命中月德合").toContain("月德合");
  });

  it("DSL：天德干值月经 monthgan:tiande 判定（正月丁干命中）", () => {
    const hits = calcShensha({
      pillars: [
        { label: "年", gan: "丁", zhi: "卯", dim: "natal" },
        { label: "月", gan: "甲", zhi: "寅", dim: "natal" },
        { label: "日", gan: "丁", zhi: "卯", dim: "natal" },
        { label: "时", gan: "甲", zhi: "戌", dim: "natal" },
      ],
      monthZhi: "寅", yearZhi: "卯", dayGan: "丁", yearGan: "丁",
    }).map(r => r.name);
    expect(hits, "寅月丁干应命中天德").toContain("天德");
  });
});

describe("B259 DSL 残留清理对拍（shensha_lib/shensha_calc）", () => {
  // calcShensha 以 yearZhi/monthZhi/dayZhi/hourZhi 自建四柱（不读 pillars 入参），
  // 断言须以 trigger 标签定位到具体柱，避免月柱（=月支）误命中干扰
  const mk = (gan: string, zhi: string, monthZhi: string) =>
    calcShensha({
      yearGan: gan, yearZhi: zhi,
      monthGan: "甲", monthZhi,
      dayGan: gan, dayZhi: zhi,
      hourGan: "甲", hourZhi: "戌",
    });

  const onDay = (rs: ReturnType<typeof mk>, name: string) =>
    rs.some(r => r.name === name && r.trigger.includes("日柱"));
  const anyAt = (rs: ReturnType<typeof mk>, name: string) =>
    rs.some(r => r.name === name);

  it("黄黑道十二神年支化系不再产出（B243 判决补清）", () => {
    // B271 注记：「天刑」从禁入名单移除——B243/B259 禁的是择日黑道十二神的 offset:year
    // 年支化混植机制（旧 DSL 条目已删）；B271 依《五行精纪》引《广录》补建八字系天刑
    // （custom:qiantianxing，时前一辰，单源不计分 n043），与黑道天刑同名异系并行（B261 先例），
    // 故时前一辰支在局时合法产出「天刑」，不再视作混植残留。
    const BANNED = ["青龙", "明堂", "金匮", "天德（黄道）", "玉堂", "司命", "朱雀（黑道）", "白虎（黑道）", "天牢", "玄武", "勾陈"];
    for (let y = 0; y < 12; y++) {
      const hits = mk("甲", DIZHI[y], "寅").map(r => r.name);
      for (const b of BANNED) {
        expect(hits, `${DIZHI[y]}年不应混植${b}`).not.toContain(b);
      }
    }
  });

  it("天医 DSL=月支后一位（寅月见丑，B453 三源裁定）：日柱丑命中、旧 offset:8 戌柱不命中", () => {
    // B453 裁定（原 offset:8 系协纪「正月起戌顺行」择日系口径，与八字命理系同名异系）：
    // 八字天医主流口诀「正月生见丑，二月生见寅，三月生见卯…」（易卦网/八字派/阐微堂
    // 三源一致，与通会通行文本「月支后一辰」同）；本地语料无八字天医逐字起例
    // （通会仅流年十二神天医）。协纪择日系正月起戌归 date_selection 域，登记备查。
    expect(onDay(mk("甲", "丑", "寅"), "天医"), "寅月日柱丑应命中天医").toBe(true);
    expect(onDay(mk("甲", "戌", "寅"), "天医"), "旧协纪系 offset:8 位不应命中（同名异系）").toBe(false);
  });

  it("福德 DSL=月建前二辰：日柱辰命中、旧+4 位不命中", () => {
    expect(onDay(mk("甲", "辰", "寅"), "福德"), "寅月日柱辰应命中福德").toBe(true);
    expect(onDay(mk("甲", "午", "寅"), "福德"), "旧+4位不应命中福德").toBe(false);
  });

  it("天仓 DSL=B255 正起寅逆行：日柱寅命中、旧逆 2 位日柱不命中", () => {
    expect(onDay(mk("甲", "寅", "寅"), "天仓"), "寅月日柱寅应命中天仓").toBe(true);
    // 月柱（支=寅）也会命中天仓，故旧位断言限定日柱
    expect(onDay(mk("甲", "子", "寅"), "天仓"), "旧逆2位不应命中天仓").toBe(false);
  });

  it("月恩 DSL=阳建所生之干：寅月丙干命中、卯月丁干命中、甲干不命中", () => {
    expect(onDay(mk("丙", "午", "寅"), "月恩"), "寅月丙干应命中月恩").toBe(true);
    expect(onDay(mk("丁", "午", "卯"), "月恩"), "卯月丁干应命中月恩").toBe(true);
    expect(onDay(mk("甲", "午", "寅"), "月恩"), "甲干不应命中月恩").toBe(false);
  });
});
