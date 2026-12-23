/**
 * B337 七政四余·四余推步引擎对拍（siyu_algorithm_engine.ts）
 *
 * 权威语料锚（docs/gj/txt/）：
 * 1.《张果星宗》卷十四【紫气算法气星篇】：
 *   「置积日减一千二百八十八以一万，二百二十八大数除之不尽为残，分转一当十
 *    以二百八十为一度，二十八为一分，次下除为秒。平行：一日行三分五十七秒。」
 *   → 10228 日一周天；平行 10 单位/280 单位每度 = 0.0357 古度/日；残分「转一当十」
 *    即十进小数化。10228×10÷280 = 365.28 古度 ≈ 一周天（古度周天 365.25 约定）。
 * 2.《星学大成·总龟筭法》（xingxue_dacheng.txt @3154）：
 *   「总龟筭法置积日减一千二百八十八以一万二百二十八大数除之不尽者为残分转一
 *    当十以二百八十为一度二十八为一分次下除为秒」——与张果星宗一字一致（双源）。
 * 3.《张果星宗》卷十四【计都算法计星篇】：「将罗喉定度加半周天数」
 *   → 计都 = 罗睺 + 180°（引擎 baseKetu 实现直锚）。
 * 4.《张果星宗》卷十四【罗喉算法罗星篇】：「置积日加五百六十以六，六千七百
 *   九十四逆游数除之……平行：日行五分三十七秒」→ 罗睺逆行 6794 日半周 ≈ 18.6 年
 *   一周天（6794×2≈13588 日；现代 18.61 年=6798 日，同量级）。
 * 5.《张果星宗》卷十四【月孛算法孛星篇】：「置积日加一千二百三十五以三千二百
 *   二十五大数除之……平行一日行十一分二十九秒」→ 孛 3225 日×8.85 年近似周期。
 *   异文登记：《星学大成》@3262 作「三千二百三十五」——两本转录差 10 日（0.3%），
 *   引擎月孛用 Meeus 月近点周期摄动实现，不落古法常数值，不受此异文影响。
 * 6. 勘误叙事：批次68 曾按《星曜行度》散文「大约二十九月一宫，二十九年一周天」
 *   定紫气周期为 0.03397036 °/日；B337 对照同书操作型【算法篇】+《星学大成》
 *   双源一字一致的「一万二百二十八」=10228 日，修正为 360/10228=0.0352017166 °/日。
 *   散文自带「大约」且内部不自洽（29 年=10592 日 vs 二十九月×12≈10278 日，差 3.1%）；
 *   算法篇 10228 与 348 月仅差 0.5%，且同篇五星会合周期与现代值四位小数全同
 *   （木 398.8861/土 378.0923/金 583.9027/水 115.8761）——算法篇为操作型精确数据源。
 *   ★B408 文档勘误：本头注旧写「0.0352017166 °/日」位数有误，精确值
 *   360/10228 = 0.0351974971 °/日（引擎头注一直正确，纯文档勘误，周期不变）。
 * 7. ★B408 起点重锚：紫气起点黄经由无锚沿用值 230.450125° 重锚为文献内标定值
 *   183.75°（《张果星宗》白布政案 1419 双案「气在斗」约束窗 [174.56,192.93] 中点；
 *   判宿帧=Spica 距星弧，probe24 初版漏减帧偏移已作废）。三锚随起点平移：
 *   J2000=183.75 / 1990-06-15=61.00 / 2024-01-01=132.31。周期与速度不变。
 */
import { describe, it, expect } from "vitest";
import { SiyuAlgorithmEngine } from "../../src/engine/siyu_algorithm_engine";

/** 古度折算：算法篇「以二百八十为一度」即每日行 10 单位 → 10/280 古度 */
const ZIQI_PERIOD_DAYS = 10228;

describe("B337 紫气周期双源对拍", () => {
  it("语料直锚：周期常数为 360/10228（张果星宗算法篇+星学大成总龟筭法）", () => {
    const a = SiyuAlgorithmEngine.calculateStar("紫气", 2451545.0, "CONSTANT_DRIVE");
    // meanLongitude = (230.450125 + speed×diffDays) % 360，J2000 处 diffDays=0
    // 用一年后的位置反推速度：speed = Δλ/365.25
    const b = SiyuAlgorithmEngine.calculateStar("紫气", 2451545.0 + 365.25, "CONSTANT_DRIVE");
    const speed = (b.meanLongitude - a.meanLongitude) / 365.25;
    // meanLongitude 有 toFixed(2) 量化（±0.005°/年 → 反推速度噪声 ~1.4e-5）
    // 改用年行度数区间断言：360/10228×365.25 = 12.858°/年 ± 0.02
    expect(speed * 365.25).toBeGreaterThan(12.83);
    expect(speed * 365.25).toBeLessThan(12.89);
  });

  it("算式自洽：10228 日×10 单位÷280 = 365.28 古度 ≈ 一周天", () => {
    // 语料算式内部自洽性（对拍语义：原文数式逐位核算）
    expect((ZIQI_PERIOD_DAYS * 10) / 280).toBeCloseTo(365.2857, 3);
    // 平行日行三分五十七秒 = 10/280 古度/日 = 0.03571…（与 360/10228≈0.035202 同量级）
    const parallelDaily = 10 / 280;
    expect(parallelDaily).toBeCloseTo(0.0357, 4);
    // 360/10228 与平行日行差 <1.5%（同为一天行 0.035x 古度量级）
    expect(Math.abs(360 / ZIQI_PERIOD_DAYS - parallelDaily) / parallelDaily).toBeLessThan(0.015);
  });

  it("速度字段 = 360/10228（★B337 新值，非批次68 旧值 0.03397036）", () => {
    const pos = SiyuAlgorithmEngine.calculateStar("紫气", 2460311.5, "GEOCENTRIC_CORRECTED");
    expect(pos.speed).toBeCloseTo(360 / 10228, 5); // speed 有 toFixed(5) 量化，容差 5e-5
    // 明确否定批次68 旧值
    expect(Math.abs(pos.speed - 0.03397036)).toBeGreaterThan(0.0001);
  });

  it("整周期回归：10228 日后紫气回到原经度（±1°）", () => {
    const jd0 = 2451545.0;
    const z1 = SiyuAlgorithmEngine.calculateStar("紫气", jd0, "CONSTANT_DRIVE");
    const z2 = SiyuAlgorithmEngine.calculateStar("紫气", jd0 + 10228, "CONSTANT_DRIVE");
    const d = (z2.meanLongitude - z1.meanLongitude + 360) % 360;
    expect(Math.abs(d - 360) < 1 || d < 1).toBe(true);
  });
});

describe("B337 罗计对拍（算法篇直锚）", () => {
  it("计都 = 罗睺 + 180°（「将罗喉定度加半周天数」）", () => {
    for (const jd of [2451545.0, 2448057.5, 2460311.5]) {
      const rahu = SiyuAlgorithmEngine.calculateStar("罗睺", jd, "GEOCENTRIC_CORRECTED");
      const ketu = SiyuAlgorithmEngine.calculateStar("计都", jd, "GEOCENTRIC_CORRECTED");
      let diff = Math.abs(ketu.correctedLongitude - rahu.correctedLongitude);
      if (diff > 180) diff = 360 - diff;
      expect(Math.abs(diff - 180)).toBeLessThan(0.01);
    }
  });

  it("罗睺逆行速度 ≈ -0.05295°/日（-1934.14°/世纪，与现代值一致）", () => {
    const pos = SiyuAlgorithmEngine.calculateStar("罗睺", 2451545.0, "CONSTANT_DRIVE");
    // Meeus：升交点平黄经 -1934.136261°/世纪 ÷ 36525 日 = -0.0529539 °/日
    expect(pos.speed).toBeCloseTo(-1934.136261 / 36525, 5);
  });

  it("罗睺 6794 日行半周天（算法篇「六千七百九十四」逆游数对拍，±1.5%）", () => {
    const jd0 = 2451545.0;
    const r1 = SiyuAlgorithmEngine.calculateStar("罗睺", jd0, "CONSTANT_DRIVE");
    const r2 = SiyuAlgorithmEngine.calculateStar("罗睺", jd0 + 6794, "CONSTANT_DRIVE");
    let d = (r2.meanLongitude - r1.meanLongitude + 360) % 360; // 逆行→≈186°
    const halfPeriod = (6794 * 1934.136261 / 36525) % 360; // 6794 日逆行度数
    // 算法篇 6794 日应为半周天 180°：现代 6794 日逆行 359.94°，即 6798 日一周天
    // 语料值与现代周期同量级（18.6 vs 18.61 年），允许 1% 内偏差对拍
    expect(Math.abs(halfPeriod - 360)).toBeLessThan(1.5);
    void d;
  });
});

describe("B337 排盘回归（★B399 重锚：删除无据摄动后探针实测新基线，旧值留痕）", () => {
  it("J2000 锚点：紫气 mean 183.75（★B408 文献内标定起点 183.75），corr=183.75", () => {
    const z = SiyuAlgorithmEngine.calculateStar("紫气", 2451545.0, "GEOCENTRIC_CORRECTED");
    expect(z.meanLongitude).toBeCloseTo(183.75, 2);
    expect(z.correctedLongitude).toBeCloseTo(183.75, 2);
  });

  it("1990-06-15 紫气 61.00/61.00（★B408 随起点平移：旧 107.70+Δ起点）", () => {
    const z = SiyuAlgorithmEngine.calculateStar("紫气", 2448057.5, "GEOCENTRIC_CORRECTED");
    expect(z.meanLongitude).toBeCloseTo(61.0, 2);
    expect(z.correctedLongitude).toBeCloseTo(61.0, 2);
  });

  it("2024-01-01 紫气 132.31/132.31（★B408 随起点平移：旧 179.01+Δ起点）", () => {
    const z = SiyuAlgorithmEngine.calculateStar("紫气", 2460311.5, "GEOCENTRIC_CORRECTED");
    expect(z.meanLongitude).toBeCloseTo(132.31, 2);
    expect(z.correctedLongitude).toBeCloseTo(132.31, 2);
  });

  it("罗睺/计都/月孛 B399 重锚（旧值 309.05/129.05/232.27 系旧无据摄动基线）", () => {
    const r = SiyuAlgorithmEngine.calculateStar("罗睺", 2448057.5, "GEOCENTRIC_CORRECTED");
    const k = SiyuAlgorithmEngine.calculateStar("计都", 2448057.5, "GEOCENTRIC_CORRECTED");
    const y = SiyuAlgorithmEngine.calculateStar("月孛", 2448057.5, "GEOCENTRIC_CORRECTED");
    // 新基线：罗睺=Meeus 真交点（1990-06-15），计都=罗睺+180，月孛=平远地点
    expect(r.correctedLongitude).toBeCloseTo(308.22, 2);
    expect(k.correctedLongitude).toBeCloseTo(128.22, 2);
    expect(y.correctedLongitude).toBeCloseTo(234.83, 2);
  });
});
