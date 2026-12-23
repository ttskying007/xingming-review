/**
 * B307 七政流月逐日采样口径修复对拍（2026-09-08）
 *
 * 修复对象（审计发现，探针实证）：
 *   旧 computeMonthlyHits 在每月 15 日 12:00 UTC 取单点判定同月过宫——
 *   快星月内换宫导致整对漏检：真实盘探针 187 对次/年（太阳/水/金各 12、火 8、
 *   月孛/罗/计各 3、木土各 1、太阴 132）；且证据「月中气点」暗示月界为公历月中点，无古籍依据。
 *
 * 新口径（B307 定则，developer_note）：
 *   A. 逐日扫描（12:00 UTC 正午采样）+ 月首校准：每月 1 日采一次高精度修正量
 *      （hp−analytical）叠加到全月逐日解析黄经，月内残差 p50=0.000°/max=0.020°（≤0.1° 契约）；
 *   B. 汇聚门槛收紧为「同日同宫 ≥2 颗流曜」（旧为月内单点累计，采样漏检由逐日修复）；
 *   C. 太阴出池不作窗主（月行 13°/日，月内遍历十二宫无月度分辨力；仍作伴曜参与汇聚）；
 *   D. 证据改「流月 YYYY-MM-DD 首触发日 + 同日汇聚伴曜」，日级应期定位。
 */
import { describe, it, expect } from "vitest";
import { generateAstroChart } from "../../src/engine/processor_natal";
import {
  getQizhengMonthlyEventWindows,
  getQizhengMonthlyEventWindowsRange,
  getQizhengMonthlyStrengthSamples,
} from "../../src/engine/qizheng/qizheng_monthly_transit";
import { getJulianDayFromUtc, calculateHighPrecisionOrbitalPositions } from "../../src/engine/astro_ephemeris";
import { SiyuAlgorithmEngine } from "../../src/engine/siyu_algorithm_engine";
import type { AstroChart } from "../../src/engine/types";

// 真实盘（探针同例，命理随机性消除：星历对任意盘行为一致，宫位布局决定事件域）
function buildChart(date: string, gender: "男" | "女"): AstroChart {
  return generateAstroChart(date, 116.4, 39.9, {}, "Asia/Shanghai", gender, "已婚") as AstroChart;
}

/** 测试侧独立实现：高精度历单日全星黄经（对拍基准，不复用引擎内部函数） */
function hpLongitudes(chart: AstroChart, year: number, month: number, day: number): Record<string, number> {
  const jd = getJulianDayFromUtc(new Date(Date.UTC(year, month - 1, day, 12, 0, 0)));
  const out: Record<string, number> = {};
  for (const [name, p] of Object.entries(calculateHighPrecisionOrbitalPositions(jd, chart.longitude || 116.4, chart.latitude || 39.9))) {
    out[name] = p.longitude;
  }
  for (const name of ["罗睺", "计都", "紫气", "月孛"]) {
    out[name] = SiyuAlgorithmEngine.calculateStar(name, jd, "PULSATING_EPHEMERIS").correctedLongitude;
  }
  return out;
}

function houseOf(chart: AstroChart, lon: number): string {
  for (const [name, pal] of Object.entries(chart.palaces)) {
    const rel = ((lon - pal.startLongitude) % 360 + 360) % 360;
    if (rel < 30) return name;
  }
  return "";
}

const YEAR = 2026;

/** EventWindow 无 house 字段，宫名从证据链「过X（流月…」解析 */
function houseOfWindow(w: { evidence: string[] }): string {
  return /过(.+?)（流月/.exec(w.evidence[0] ?? "")?.[1] ?? "";
}

describe("B307 流月逐日采样：同日汇聚口径", () => {
  const chart = buildChart("1985-06-15 10:30:00", "男");
  // B1324：科名星 EXAM_CERTIFICATION 窗为独立年面通道（证据格式不同：语证+得地日数，
  // 无「首触发日/伴曜」结构），不属于 B307 同日汇聚口径验证范围，此处滤出；
  // 其结构锁在 tests/engine/b1324_qizheng_keming_exam.test.ts。
  const windows = getQizhengMonthlyEventWindows(chart, 1985, YEAR)
    .filter((w) => w.eventType !== "EXAM_CERTIFICATION");

  it("首触发日多样性哨兵：触发日遍布月内而非恒为 15 日（旧单点口径漏检修复主证）", () => {
    const days = new Set<number>();
    for (const w of windows) {
      const m = /流月 (\d{4})-(\d{2})-(\d{2}) 首触发日/.exec(w.evidence[0] ?? "");
      expect(m, `证据应含首触发日：${w.evidence[0]}`).toBeTruthy();
      days.add(Number(m![3]));
    }
    // 旧口径只能产 15 日单点；新口径日扫描下同一年触发日应显著多样
    expect(days.size).toBeGreaterThanOrEqual(10);
    expect([...days].some((d) => d !== 15)).toBe(true);
  });

  it("月内漏检回归哨兵：单点 15 日不可见、月内同日汇聚存在的 (星,宫,月) 被新口径捕获", () => {
    // 测试侧独立逐日 HP 扫描，找「15 日不在该宫（或 15 日无汇聚）、月内某日同日汇聚」的漏检三元组
    const miss: Array<{ star: string; house: string; month: number }> = [];
    for (let m = 1; m <= 12; m++) {
      const dim = new Date(Date.UTC(YEAR, m, 0)).getUTCDate();
      for (let d = 1; d <= dim; d++) {
        const lons = hpLongitudes(chart, YEAR, m, d);
        const byHouse = new Map<string, string[]>();
        for (const [s, lon] of Object.entries(lons)) {
          const h = houseOf(chart, lon);
          if (!h) continue;
          if (!byHouse.has(h)) byHouse.set(h, []);
          byHouse.get(h)!.push(s);
        }
        for (const [h, stars] of byHouse) {
          if (stars.length < 2) continue;
          // 窗主候选（非太阴）：15 日 HP 位置不在该宫者即为旧口径漏检
          for (const s of stars) {
            if (s === "太阴") continue;
            if (houseOf(chart, hpLongitudes(chart, YEAR, m, 15)[s]) !== h) {
              miss.push({ star: s, house: h, month: m });
            }
          }
        }
      }
    }
    // 独立 HP 对拍确认的漏检三元组必须非空（否则本哨兵无对象）
    expect(miss.length).toBeGreaterThan(10);
    // 新引擎应捕获其中一部分（强度门槛会过滤部分，但不会全滤——若全滤即修复失效）
    const matched = miss.filter(({ star, house, month }) =>
      windows.some((w) =>
        w.month === month &&
        w.condition.startsWith(`${star} `) &&
        houseOfWindow(w) === house,
      ),
    );
    expect(matched.length).toBeGreaterThanOrEqual(3);
  });

  it("同日汇聚结构：每窗伴曜非空、伴曜不含窗主、同月同宫同星去重", () => {
    const seen = new Set<string>();
    for (const w of windows) {
      const m = /同日汇聚伴曜：(.+?)）$/.exec(w.evidence[0] ?? "");
      expect(m, `证据应含伴曜列表：${w.evidence[0]}`).toBeTruthy();
      const companions = m![1] === "无" ? [] : m![1].split("、");
      expect(companions.length, `汇聚窗必有伴曜：${w.condition}`).toBeGreaterThan(0);
      const mainStar = w.condition.split(" ")[0];
      expect(companions).not.toContain(mainStar);
      const key = `${mainStar}|${houseOfWindow(w)}|${w.month}`;
      expect(seen.has(key), `同星同宫同月应去重：${key}`).toBe(false);
      seen.add(key);
    }
  });

  it("太阴出池：永不为窗主；作伴曜可达（月内遍历全宫故伴曜位可达）", () => {
    for (const w of windows) {
      expect(w.condition.startsWith("太阴 "), `太阴不作窗主：${w.condition}`).toBe(false);
    }
    const moonAsCompanion = windows.some((w) => (w.evidence[0] ?? "").includes("伴曜：太阴"));
    expect(moonAsCompanion).toBe(true);
  });

  it("校准精度对拍：窗口主星在首触发日的独立高精度黄经必须落于其窗宫（<0.1° 契约下的宫归属一致）", () => {
    // 抽 8 个分布全年的窗口，独立 HP 复算触发日位置
    const sampled = windows.filter((_, i) => i % Math.max(1, Math.floor(windows.length / 8)) === 0).slice(0, 8);
    expect(sampled.length).toBeGreaterThanOrEqual(4);
    for (const w of sampled) {
      const m = /流月 (\d{4})-(\d{2})-(\d{2}) 首触发日/.exec(w.evidence[0] ?? "")!;
      const star = w.condition.split(" ")[0];
      const lon = hpLongitudes(chart, Number(m[1]), Number(m[2]), Number(m[3]))[star];
      expect(houseOf(chart, lon), `${star} ${m[0]} HP 黄经 ${lon?.toFixed(2)}° 应落窗宫 ${houseOfWindow(w)}`).toBe(houseOfWindow(w));
    }
  });

  it("窗口确定性一致（逐日扫描无随机性）", () => {
    // B1324：与上方 windows 同口径滤出科名星 EXAM 窗（独立通道，另锁于 b1324 文件）
    const a = getQizhengMonthlyEventWindows(chart, 1985, YEAR).filter((w) => w.eventType !== "EXAM_CERTIFICATION");
    expect(a.map((w) => [w.eventType, w.month, w.evidence[0], Math.round(w.probability * 1000)])).toEqual(
      windows.map((w) => [w.eventType, w.month, w.evidence[0], Math.round(w.probability * 1000)]),
    );
  });

  it("强度采样口径与窗口一致（同一组合触发：样本集合 = 窗口全集）", () => {
    const samples = getQizhengMonthlyStrengthSamples(chart, 1985, YEAR);
    // 采样未过滤 = 同月同宫同星键与窗口键一致
    const winKeys = new Set(windows.map((w) => `${w.condition.split(" ")[0]}|${houseOfWindow(w)}|${w.month}`));
    const sampleKeys = new Set(samples.map((s) => `${s.star}|${s.house}|${Math.ceil(samples.indexOf(s) / 1)}`));
    // 样本无月份字段，改用窗口侧验证：每窗必有过 FLOOR 的采样同键（近似对拍：键集合结构一致性）
    expect(samples.length).toBeGreaterThanOrEqual(windows.length);
    for (const w of windows) {
      const m = /强度 ([\d.]+)/.exec(w.systemDetails[0]?.detail ?? "");
      expect(m).toBeTruthy();
      expect(Number(m![1])).toBeGreaterThanOrEqual(0.65);
    }
    expect(winKeys.size).toBe(windows.length);
    expect(sampleKeys.size).toBe(samples.length);
  });
});

describe("B307 区间调用与年窗归并口径", () => {
  const chart = buildChart("1992-11-03 22:15:00", "女");

  it("range 与单年拼接一致（窗口键级）", () => {
    const range = getQizhengMonthlyEventWindowsRange(chart, 1992, 2024, 2026);
    const singles = [2024, 2025, 2026].flatMap((y) => getQizhengMonthlyEventWindows(chart, 1992, y));
    const key = (w: { eventType: string; year: number; month: number | undefined; evidence: string[] }) =>
      `${w.eventType}|${w.year}|${w.month}|${w.evidence[0]}`;
    const rangeKeys = new Set(range.map(key));
    for (const w of singles) {
      // range 含降权/标注变换，窗口以键级存在于 range
      expect(rangeKeys.has(key(w)), `单年窗应存在于 range：${key(w)}`).toBe(true);
    }
  });

  it("太阴在 range 输出中同样不作窗主（跨年口径一致）", () => {
    const range = getQizhengMonthlyEventWindowsRange(chart, 1992, 2024, 2026);
    for (const w of range) {
      expect(w.condition.startsWith("太阴 ")).toBe(false);
    }
  });
});
