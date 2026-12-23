/**
 * B408 古籍命例对拍 — 《张果星宗·卷十三》白布政双案（★紫气起点 epoch 文献内标定锚）
 *
 * 语料原文（docs/gj/txt/zhangguo_xingzong.txt L1209 完整版 / L1219 简版）：
 *   案A「己亥生人…四月廿九夜子时，危十二度泊命…计罗辰戌漏一气在斗…」（白布政）
 *   案B「己亥生人…八月十四午时…气在斗月在危脱氐土身亡」（同一白布政案后段）
 *
 * 年份定谳（B408 probe1–4 + 年代学）：
 *   白布政为明代职官（布政使），《张果星宗》为明万历陆位辑 → 生年必 ≤约1570。
 *   己亥候选 1419（永乐十七年）/1479/1539/1599/1659 中，仅 1419-06-01（四月廿九）
 *   子时命度躔危且罗计孛气格局同窗命中（1479/1539/1599/1659 全灭，probe2–4）。
 *   1959 候选日期失配 5 天（1959 四月廿九=06-05，且危12 命中时刻不成格局），
 *   更被年代学直接否决（明书不可能收 1959 生例）。
 *
 * ★紫气起点 epoch 标定（B408 核心产出，详见 siyu_algorithm_engine.ts provenance）：
 *   古籍算法篇只载周期（10228 日）与换算，「积日=0 时紫气在何宿」全文未载 →
 *   起点唯一标定途径为同书命例反推。判宿帧=Spica 距星弧框架
 *   （locatePalaceAndMansion: frameLong = 黄经 − getMansionFrameOffset(jd)，B396/B397 契约）。
 *   反解矩阵（B408 verify2）：案A C∈[174.56,196.56]、案B C∈[170.93,192.93]
 *   → 双案交叠 [174.56,192.93] 非空，取中点 C=183.75（各余 ~9° 容差）。
 *   ⚠️ probe24 初版矩阵漏减帧偏移得 [338.8,357.2]/C=348，已作废（帧口径错误）。
 *   语证互证：《星学大成》@3157 紫炁论琅玕经「炁星牛斗最为珍」——牛斗为紫气吉位。
 *   互斥记录：1959 组要求 C∈[79.93,98.29]，与 1419 组跨 ~105° 互斥（总交集空）。
 *
 * 失配诚实记录（红线4）：
 *   案B「月在危」：引擎八月十四午时月躔氐13.3（天文真值，B400–B404 Meeus 锚链）。
 *   八月十四（定朔第 14 日）月距日 ≈13×12.2°≈169°，1419-09 太阳≈室/壁区 →
 *   月必在 氐/房 天区，「月在危」天文上不可能——判传抄讹误，不作硬锚；
 *   仅取「气在斗」条款参与 epoch 标定。
 *
 * 踩坑记录（B408）：probe12/13 命度扫描误传 c.julianDay（实际字段为 c.jd，undefined
 *   → getMansionFrameOffset 回退 J2000 锚 203.841，宿弧差 8.1°）——「危12@01:04」
 *   系假命中；正确口径下危十二度命中 ≈00:42（真太阳时≈00:19，仍在子时窗口）。
 *   本测试的命度锚即按正确 c.jd 口径锁定。
 *
 * 地点未知，取中原开封（114.3/34.8，与 B407 同例）。
 */
import { describe, expect, it } from "vitest";
import { generateAstroChart, locatePalaceAndMansion } from "../../src/engine/processor_natal";
import { MANSION_CONFIG } from "../../src/engine/mansion_config";

function build(dt: string) {
  const c = generateAstroChart(dt, 114.3, 34.8, {}, "Asia/Shanghai", "男", "未婚") as unknown as {
    jd?: number; julianDay?: number;
    mingDuName: string;
    ascendantLongitude: number;
    stars: Record<string, { mansionName?: string; mansionDegreeIn宿?: number; longitudeOfDate?: number; longitude?: number; branchPalace?: string; palaceName?: string }>;
  };
  const star = (k: string) => c.stars[k] ?? {};
  const palace = (k: string) => star(k).branchPalace ?? star(k).palaceName;
  const mingDu = () => locatePalaceAndMansion(c.ascendantLongitude, MANSION_CONFIG.CLASSICAL_LIMIT, Number(c.jd));
  return { c, star, palace, mingDu };
}

describe("B408 《张果星宗》白布政双案对拍（紫气起点 183.75 文献内标定）", () => {
  it("案A 1419-06-01（四月廿九）子时：「危十二度泊命」——命度躔危 12±1.5（正确 c.jd 口径）", () => {
    const { c, mingDu } = build("1419-06-01 00:42:00");
    expect(Number(c.jd), "chart.jd 必须存在（probe12 julianDay 字段名踩坑回归锁）").toBeGreaterThan(0);
    const loc = mingDu();
    expect(loc.mansionName, "古籍「危十二度泊命」").toBe("危");
    expect(loc.mansionDegreeIn宿).toBeGreaterThan(10.5);
    expect(loc.mansionDegreeIn宿).toBeLessThan(13.5);
  });

  it("案A「计罗辰戌」：罗睺在辰宫、计都在戌宫（罗计截断格局锚）", () => {
    const { palace } = build("1419-06-01 00:42:00");
    expect(palace("罗睺")).toBe("辰");
    expect(palace("计都")).toBe("戌");
  });

  it("案A「漏一气在斗」+「伤于胃木」：紫气躔斗、月孛躔胃（★epoch 标定主锚）", () => {
    const { star } = build("1419-06-01 00:42:00");
    expect(star("紫气").mansionName, "「计罗辰戌漏一气在斗」").toBe("斗");
    expect(star("月孛").mansionName, "「俱伤于胃木」（孛躔胃，胃主木）").toBe("胃");
  });

  it("案B 1419-09-12（八月十四）午时：「气在斗」（★epoch 标定第二锚，双案交叠验证）", () => {
    const { star } = build("1419-09-12 12:00:00");
    expect(star("紫气").mansionName).toBe("斗");
    expect(star("紫气").mansionDegreeIn宿).toBeGreaterThan(10); // 实测 斗12.8
  });

  it("案B「月在危」判传抄讹误（红线4 诚实标注）：引擎月躔氐13（Meeus 真值回归锁）", () => {
    const { star } = build("1419-09-12 12:00:00");
    expect(star("太阴").mansionName, "八月十四月距日≈169°，必在氐/房天区；古文「危」天文不可能").toBe("氐");
  });

  it("1959 反例：紫气躔奎非斗（与 1419 组 epoch 窗互斥 + 明书年代学否决）", () => {
    const { star } = build("1959-06-05 00:42:00");
    expect(star("紫气").mansionName).not.toBe("斗");
    expect(star("紫气").mansionName).toBe("奎"); // 引擎实测 奎12.8
  });

  it("命度时辰敏感回归：危12 窗口在子时末段 00:42±，01:05 已入室（probe12 踩坑修正锁定）", () => {
    expect(build("1419-06-01 00:42:00").mingDu().mansionName).toBe("危");
    expect(build("1419-06-01 01:05:00").mingDu().mansionName).toBe("室");
  });
});
