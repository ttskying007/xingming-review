/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 四余算法精度验证引擎
 *
 * 通过以下方法验证三种四余算法（CONSTANT_DRIVE / PULSATING_EPHEMERIS / GEOCENTRIC_CORRECTED）的精度：
 * 1. 天文事件校验：利用已知日食/月食时罗睺计都应与日月特定位置关系进行反向验证
 * 2. 三算法横向对比：计算同一时刻三种算法的标准差
 * 3. 输出推荐算法
 */

import type { SiyuAlgorithmVal } from "./types.ts";
import { SiyuAlgorithmEngine, SiyuPosition } from "./siyu_algorithm_engine.ts";
import { calculateHighPrecisionOrbitalPositions, getJulianDayFromUtc } from "./astro_ephemeris.ts";

// ============================================================
// 类型声明
// ============================================================

export interface SiyuAlgorithmResult {
  name: SiyuAlgorithmVal;
  longitude: number;
  referenceLongitude?: number;
  error?: number;
}

export interface SiyuVerificationResult {
  star: "罗睺" | "计都" | "紫气" | "月孛";
  algorithms: SiyuAlgorithmResult[];
  recommended: SiyuAlgorithmVal;
  consistency: number; // 三算法一致性 0-1
  stdDev: number;      // 标准差（度）
  maxDeviation: number; // 极差（度）
}

export interface SiyuFullVerificationReport {
  results: SiyuVerificationResult[];
  overallRecommended: SiyuAlgorithmVal;
  testEvents: SiyuEclipseTestResult[];
  summary: string;
  /** 发布前体检：参考星历是否完整（false=高精度星历失败，太阳/月亮参考按近似处理） */
  dataComplete: boolean;
}

export interface SiyuEclipseTestResult {
  eventType: "solar_eclipse" | "lunar_eclipse";
  description: string;
  jd: number;
  rahuLongitude: number;        // 罗睺黄经
  ketuLongitude: number;        // 计都黄经
  sunLongitude: number;         // 太阳黄经
  moonLongitude: number;        // 月亮黄经
  rahuSunDiff: number;          // 罗睺-太阳差（日食应接近0）
  ketuMoonDiff: number;         // 计都-月亮差（月食应接近0）
  algorithms: {
    name: SiyuAlgorithmVal;
    rahuError: number;
    ketuError: number;
  }[];
  bestAlgorithm: SiyuAlgorithmVal;
}

// ============================================================
// 算法列表
// ============================================================

const ALL_ALGORITHMS: SiyuAlgorithmVal[] = [
  "CONSTANT_DRIVE",
  "PULSATING_EPHEMERIS",
  "GEOCENTRIC_CORRECTED",
];

const STAR_NAMES: ("罗睺" | "计都" | "紫气" | "月孛")[] = [
  "罗睺", "计都", "紫气", "月孛",
];

// ============================================================
// 天文角度差辅助函数
// ============================================================

/**
 * 计算太阳/月亮参考黄经：优先高精度轨道，失败时降级低精度近似公式并标记 approximate。
 * （发布前体检：近似路径需在报告中注明“数据不完整，按近似处理”）
 */
function computeReferenceLongitudes(
  jd: number,
  location?: { longitude: number; latitude: number },
): { sunLong: number; moonLong: number; approximate: boolean } {
  try {
    const lng = location?.longitude ?? 116.4;
    const lat = location?.latitude ?? 39.9;
    const positions = calculateHighPrecisionOrbitalPositions(jd, lng, lat);
    return {
      sunLong: positions["太阳"]?.longitude ?? 0,
      moonLong: positions["太阴"]?.longitude ?? 0,
      approximate: false,
    };
  } catch {
    // 失败时使用近似值（精度约 0.01°~0.1°，仅作粗略参考）
    const t = (jd - 2451545.0) / 36525.0;
    return {
      sunLong: (280.46646 + 36000.76983 * t) % 360,
      moonLong: (218.316 + 481267.8813 * t) % 360,
      approximate: true,
    };
  }
}

/** 计算两个黄经之间的最小角差（0-180度） */
function angularDiff(a: number, b: number): number {
  let diff = Math.abs(((a - b) % 360 + 360) % 360);
  if (diff > 180) diff = 360 - diff;
  return diff;
}

/** 计算数组标准差 */
function stdDev(values: number[]): number {
  if (values.length < 2) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance = values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length;
  return Math.sqrt(variance);
}

// ============================================================
// 核心验证函数：给定JD，三算法横向对比
// ============================================================

export function verifySiyuAlgorithms(
  jd: number,
  location?: { longitude: number; latitude: number },
): SiyuVerificationResult[] {
  const results: SiyuVerificationResult[] = [];

  // 计算太阳/月亮精确位置（用作参考基准）
  const { sunLong, moonLong } = computeReferenceLongitudes(jd, location);

  for (const starName of STAR_NAMES) {
    const algorithmResults: SiyuAlgorithmResult[] = [];
    const longitudes: number[] = [];

    for (const alg of ALL_ALGORITHMS) {
      const pos = SiyuAlgorithmEngine.calculateStar(starName, jd, alg);
      let reference: number | undefined;
      let error: number | undefined;

      // 罗睺参考：日食时罗睺应与太阳同度
      if (starName === "罗睺") {
        reference = sunLong;
        error = angularDiff(pos.correctedLongitude, sunLong);
      }
      // 计都参考：月食时计都应与月亮对冲（或月亮同度）
      else if (starName === "计都") {
        reference = (moonLong + 180) % 360; // 对冲
        error = angularDiff(pos.correctedLongitude, (moonLong + 180) % 360);
      }

      algorithmResults.push({
        name: alg,
        longitude: Number(pos.correctedLongitude.toFixed(4)),
        referenceLongitude: reference !== undefined ? Number(reference.toFixed(4)) : undefined,
        error: error !== undefined ? Number(error.toFixed(4)) : undefined,
      });
      longitudes.push(pos.correctedLongitude);
    }

    const sd = stdDev(longitudes);
    const maxDev = Math.max(...longitudes) - Math.min(...longitudes);
    // 一致性：标准差越小一致性越高，以5度为参考尺度
    const consistency = Number(Math.max(0, Math.min(1, 1 - sd / 5)).toFixed(3));

    // 推荐算法：选择误差最小的（如有参考），否则选择PULSATING_EPHEMERIS（默认精密）
    let recommended: SiyuAlgorithmVal = "GEOCENTRIC_CORRECTED";
    const withErrors = algorithmResults.filter(r => r.error !== undefined);
    if (withErrors.length > 0) {
      withErrors.sort((a, b) => (a.error ?? 999) - (b.error ?? 999));
      recommended = withErrors[0].name;
    }

    results.push({
      star: starName,
      algorithms: algorithmResults,
      recommended,
      consistency,
      stdDev: Number(sd.toFixed(4)),
      maxDeviation: Number(maxDev.toFixed(4)),
    });
  }

  return results;
}

// ============================================================
// 日食/月食事件验证
// ============================================================

/** 一些已知的21世纪日食/月食近似JD（学术参考） */
const KNOWN_ECLIPSE_EVENTS: {
  type: "solar_eclipse" | "lunar_eclipse";
  jd: number;
  description: string;
}[] = [
  { type: "solar_eclipse", jd: 2454869.5, description: "2009年1月26日 日环食" },
  { type: "lunar_eclipse", jd: 2454879.5, description: "2009年2月9日 半影月食" },
  { type: "solar_eclipse", jd: 2455035.5, description: "2009年7月22日 日全食" },
  { type: "lunar_eclipse", jd: 2455412.5, description: "2010年8月17日 月偏食" },
  { type: "solar_eclipse", jd: 2456658.5, description: "2013年12月26日 日环食" },
  { type: "lunar_eclipse", jd: 2457116.5, description: "2015年4月4日 月全食" },
  { type: "solar_eclipse", jd: 2457968.5, description: "2017年8月21日 日全食" },
  { type: "lunar_eclipse", jd: 2458526.5, description: "2019年1月21日 月全食" },
  { type: "solar_eclipse", jd: 2458838.5, description: "2019年12月26日 日环食" },
  { type: "lunar_eclipse", jd: 2459340.5, description: "2021年5月16日 月全食" },
  { type: "solar_eclipse", jd: 2459866.5, description: "2022年10月25日 日偏食" },
  { type: "lunar_eclipse", jd: 2460404.5, description: "2024年3月25日 半影月食" },
];

function runEclipseTest(event: typeof KNOWN_ECLIPSE_EVENTS[0]): SiyuEclipseTestResult {
  const jd = event.jd;

  // 太阳月亮参考位置（高精度失败时降级近似公式）
  const { sunLong, moonLong } = computeReferenceLongitudes(jd, { longitude: 116.4, latitude: 39.9 });

  const algResults: SiyuEclipseTestResult["algorithms"] = [];
  let bestAlg: SiyuAlgorithmVal = "GEOCENTRIC_CORRECTED";
  let bestScore = Infinity;

  for (const alg of ALL_ALGORITHMS) {
    const rahu = SiyuAlgorithmEngine.calculateStar("罗睺", jd, alg);
    const ketu = SiyuAlgorithmEngine.calculateStar("计都", jd, alg);

    // 日食：罗睺与太阳同度 → rahuError = angularDiff(rahu, sun)
    // 月食：计都与月亮对冲 → ketuError = angularDiff(ketu, moon+180)
    const rahuError = angularDiff(rahu.correctedLongitude, sunLong);
    const ketuError = angularDiff(ketu.correctedLongitude, (moonLong + 180) % 360);

    algResults.push({ name: alg, rahuError: Number(rahuError.toFixed(4)), ketuError: Number(ketuError.toFixed(4)) });

    const score = event.type === "solar_eclipse" ? rahuError : ketuError;
    if (score < bestScore) {
      bestScore = score;
      bestAlg = alg;
    }
  }

  // 取最佳算法的罗睺/计都位置
  const bestRahu = SiyuAlgorithmEngine.calculateStar("罗睺", jd, bestAlg);
  const bestKetu = SiyuAlgorithmEngine.calculateStar("计都", jd, bestAlg);

  return {
    eventType: event.type,
    description: event.description,
    jd,
    rahuLongitude: Number(bestRahu.correctedLongitude.toFixed(4)),
    ketuLongitude: Number(bestKetu.correctedLongitude.toFixed(4)),
    sunLongitude: Number(sunLong.toFixed(4)),
    moonLongitude: Number(moonLong.toFixed(4)),
    rahuSunDiff: Number(angularDiff(bestRahu.correctedLongitude, sunLong).toFixed(4)),
    ketuMoonDiff: Number(angularDiff(bestKetu.correctedLongitude, (moonLong + 180) % 360).toFixed(4)),
    algorithms: algResults,
    bestAlgorithm: bestAlg,
  };
}

// ============================================================
// 推荐算法（统计历史事件表现）
// ============================================================

export function recommendSiyuAlgorithm(): SiyuAlgorithmVal {
  const algWins: Record<SiyuAlgorithmVal, number> = {
    CONSTANT_DRIVE: 0,
    PULSATING_EPHEMERIS: 0,
    GEOCENTRIC_CORRECTED: 0,
  };

  for (const event of KNOWN_ECLIPSE_EVENTS) {
    const result = runEclipseTest(event);
    algWins[result.bestAlgorithm]++;
  }

  let best: SiyuAlgorithmVal = "GEOCENTRIC_CORRECTED";
  let bestCount = 0;
  for (const [alg, count] of Object.entries(algWins)) {
    if (count > bestCount) {
      bestCount = count;
      best = alg as SiyuAlgorithmVal;
    }
  }
  return best;
}

// ============================================================
// 完整验证报告
// ============================================================

export function generateSiyuVerificationReport(
  jd?: number,
  location?: { longitude: number; latitude: number },
): SiyuFullVerificationReport {
  const nowJd = jd ?? (Date.now() / 86400000 + 2440587.5);
  const results = verifySiyuAlgorithms(nowJd, location);
  // 发布前体检：参考星历是否完整（与 verify/runEclipseTest 同源计算，幂等）
  const ref = computeReferenceLongitudes(nowJd, location);

  const testEvents = KNOWN_ECLIPSE_EVENTS.map(runEclipseTest);

  const algWins: Record<SiyuAlgorithmVal, number> = {
    CONSTANT_DRIVE: 0,
    PULSATING_EPHEMERIS: 0,
    GEOCENTRIC_CORRECTED: 0,
  };
  for (const ev of testEvents) {
    algWins[ev.bestAlgorithm]++;
  }
  let overallRecommended: SiyuAlgorithmVal = "GEOCENTRIC_CORRECTED";
  let bestCount = 0;
  for (const [alg, count] of Object.entries(algWins)) {
    if (count > bestCount) {
      bestCount = count;
      overallRecommended = alg as SiyuAlgorithmVal;
    }
  }

  const avgConsistency = results.reduce((sum, r) => sum + r.consistency, 0) / results.length;

  let summary = `四余算法精度验证完成。三算法平均一致性：${(avgConsistency * 100).toFixed(1)}%。`;
  summary += ` 在${testEvents.length}个历史日/月食事件中，推荐算法：${overallRecommended}（胜出${bestCount}次）。`;
  if (ref.approximate) {
    summary += ` 注意：高精度星历数据不完整，太阳/月亮参考位置按近似处理，误差值仅供粗略评估。`;
  }

  // 统计各星推荐算法
  for (const r of results) {
    summary += ` ${r.star}推荐：${r.recommended}(σ=${r.stdDev.toFixed(2)}°)。`;
  }

  return {
    results,
    overallRecommended,
    testEvents,
    summary,
    dataComplete: !ref.approximate,
  };
}
