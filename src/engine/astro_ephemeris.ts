/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * High-Precision Astronomical Ephemeris & Timezone Correction Engine
 */

import * as ephemerisModule from 'ephemeris';
import { DEFAULT_LONGITUDE, DEFAULT_LATITUDE } from "./constants.ts";

// ============================================================
// LRU Cache Infrastructure for Astronomical Computations
// ============================================================

function quantizeJD(jd: number): number {
  return Math.round(jd * 10000) / 10000; // 精度约8.64秒
}

class LRUCache<K, V> {
  private map = new Map<K, V>();
  private maxSize: number;
  /**
   * B4233 — **命中率要能被看见**（与 B3853b「缓存装了但从没命中」同族）。
   *
   * 现场：`calculateMonthlyTriggers` 暖态只要 ~10ms（972 个 JD 全在 `ORBITAL_CACHE` 里），
   * 冷态 2,666ms ⇒ **这个缓存决定了八字全盘是 2.6s 还是 3s 级**。
   * 但在此之前没有任何地方能回答"它在生产里到底命中没有" —— 只有读代码知道它存在。
   */
  private hits = 0;
  private misses = 0;
  private evictions = 0;
  constructor(maxSize: number) { this.maxSize = maxSize; }
  get(key: K): V | undefined {
    const val = this.map.get(key);
    if (val === undefined) this.misses += 1; else this.hits += 1;
    if (val !== undefined) {
      // Move to end (most recently used)
      this.map.delete(key);
      this.map.set(key, val);
    }
    return val;
  }
  set(key: K, value: V): void {
    if (this.map.has(key)) this.map.delete(key);
    this.map.set(key, value);
    if (this.map.size > this.maxSize) {
      const firstKey = this.map.keys().next().value;
      if (firstKey !== undefined) { this.map.delete(firstKey); this.evictions += 1; }
    }
  }
  clear(): void { this.map.clear(); }
  /** B4233：只读统计（size / hits / misses / evictions / maxSize） */
  stats(): { size: number; maxSize: number; hits: number; misses: number; evictions: number } {
    return { size: this.map.size, maxSize: this.maxSize, hits: this.hits, misses: this.misses, evictions: this.evictions };
  }
}

// key = quantized JD (精度0.0001天 ≈ 8.64秒), value = 行星位置
// 容量 2000：compileFullReport 的 monthlyTriggers 覆盖 81 年×12 节气 = 972 个 JD，
// 必须全量驻留才能跨请求命中（此前 500 有淘汰 → 二次分析仍 4s+ 重算）
const ORBITAL_CACHE = new LRUCache<number, Record<string, HighPrecisionCelestialPosition>>(2000);
const ANALYTICAL_CACHE = new LRUCache<number, Record<string, HighPrecisionCelestialPosition>>(2000);

/**
 * B4233 — 星历缓存的只读统计（`/api/health.ephemerisCache` 与巡检用）。
 *
 * 为什么值得单独暴露：八字全盘的 `calculateMonthlyTriggers` 会算 **81 年 × 12 中气 = 972 个 JD**，
 * 冷态 2,666ms、暖态 ~10ms —— 也就是说**这两级缓存直接决定 `/api/calculate` 是 3s 还是 6s**。
 * 而"装了但从没命中"（B3853b）在这类缓存上最难发现：没人会去怀疑一个存在的缓存。
 */
export function ephemerisCacheStats(): {
  orbital: { size: number; maxSize: number; hits: number; misses: number; evictions: number };
  analytical: { size: number; maxSize: number; hits: number; misses: number; evictions: number };
} {
  return { orbital: ORBITAL_CACHE.stats(), analytical: ANALYTICAL_CACHE.stats() };
}

/** 测试/诊断：清空星历缓存并重置计数 */
export function __resetEphemerisCacheForTest(): void {
  ORBITAL_CACHE.clear();
  ANALYTICAL_CACHE.clear();
}
const ASCENDANT_CACHE = new LRUCache<string, number>(2000);

// Safely obtain getAllPlanets to prevent top-level runtime TypeError
const getGetAllPlanetsFn = () => {
  if (!ephemerisModule) return null;
  const mod = ephemerisModule as unknown;
  const mainModule = (mod != null && typeof mod === 'object' && 'default' in mod
    ? (mod as Record<string, unknown>).default
    : mod) as Record<string, unknown> | null;
  if (mainModule && typeof mainModule.getAllPlanets === 'function') {
    return mainModule.getAllPlanets as (...args: unknown[]) => unknown;
  }
  if (mod != null && typeof mod === 'object' && typeof (mod as Record<string, unknown>).getAllPlanets === 'function') {
    return (mod as Record<string, unknown>).getAllPlanets as (...args: unknown[]) => unknown;
  }
  return null;
};

export interface HighPrecisionCelestialPosition {
  name: string;
  longitude: number;
  speed: number;
  isRetrograde: boolean;
}

/**
 * Timezone-aware local ISO date parser.
 * Dynamically computes UTC timestamp regardless of the server's runtime timezone (defaults to UTC).
 */
export function getUtcFromLocal(localIsoStr: string, timeZone: string): Date {
  // Normalize string: e.g., "1984-12-10 10:00:00" -> "1984-12-10T10:00:00"
  const isoStr = localIsoStr.replace(" ", "T");
  const parts = isoStr.split("T");
  const dParts = parts[0].split("-").map(Number);
  const tParts = (parts[1] || "00:00:00").split(":").map(Number);

  const year = dParts[0];
  const month = dParts[1];
  const day = dParts[2];
  const hour = tParts[0];
  const min = tParts[1];
  const sec = tParts[2] || 0;

  // 1. Initial baseline: assume the fields are UTC
  const testUtcMs = Date.UTC(year, month - 1, day, hour, min, sec);
  const testDate = new Date(testUtcMs);

  // 2. Fetch local parts under the desired timezone using Intl.DateTimeFormat
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false
  });

  const formattedParts = formatter.formatToParts(testDate);
  const partsMap: Record<string, number> = {};
  for (const p of formattedParts) {
    if (p.type !== "literal") {
      partsMap[p.type] = Number(p.value);
    }
  }

  // 3. Reconstruct local time generated in target timezone
  const targetLocalMs = Date.UTC(
    partsMap.year,
    partsMap.month - 1,
    partsMap.day,
    partsMap.hour === 24 ? 0 : partsMap.hour,
    partsMap.minute,
    partsMap.second
  );

  const offsetMs = targetLocalMs - testUtcMs;
  return new Date(testUtcMs - offsetMs);
}

/**
 * Calculates Julian Day from a given UTC Date.
 */
export function getJulianDayFromUtc(date: Date): number {
  return (date.getTime() / 86400000) + 2440587.5;
}

/**
 * Calculates Equation of Time (EoT) and True Solar Time.
 * Returns both the true solar time Date object and the offset in minutes.
 */
export function calculateTrueSolarTime(
  utcDate: Date,
  longitude: number
): { trueSolarClockDecimal: number; trueSolarLocalIsoNoZone: string; eotMinutes: number } {
  const jd = getJulianDayFromUtc(utcDate);
  const t = (jd - 2451545.0) / 36525.0; // Julian Century

  // 1. Solar Mean Anomaly (M) and Mean Longitude (L0) in radians
  const M_deg = (357.52911 + 35999.05029 * t - 0.0001537 * t * t) % 360;
  const L0_deg = (280.46646 + 36000.76983 * t + 0.0003032 * t * t) % 360;
  
  const M = (M_deg * Math.PI) / 180;
  const L0 = (L0_deg * Math.PI) / 180;

  const eccentricity = 0.016708634 - 0.000042037 * t;
  const obliquity_deg = 23.4392911 - 0.013004167 * t; // Obliquity of the Ecliptic
  const epsilon = (obliquity_deg * Math.PI) / 180;

  const y = Math.pow(Math.tan(epsilon / 2), 2);

  // 2. Equation of Time (minutes)
  const eot = 4 * (
    y * Math.sin(2 * L0) -
    2 * eccentricity * Math.sin(M) +
    4 * eccentricity * y * Math.sin(M) * Math.cos(2 * L0) -
    0.5 * y * y * Math.sin(4 * L0) -
    1.25 * eccentricity * eccentricity * Math.sin(2 * M)
  ) * (180 / Math.PI); // Convert radians to degrees, then multiply by 4 min/deg

  // 3. Local Mean Time (LMT) based on actual longitude vs GM (0 deg)
  const longitudeOffsetMs = (longitude / 15.0) * 3600000;
  const baseLmtMs = utcDate.getTime() + longitudeOffsetMs;

  // 4. True Solar Time (TST) = LMT + EoT
  const trueSolarMs = baseLmtMs + (eot * 60000);
  const tstDateMock = new Date(trueSolarMs);

  let trueSolarLocalIsoNoZone = tstDateMock.toISOString();
  if (trueSolarLocalIsoNoZone.endsWith("Z")) {
    trueSolarLocalIsoNoZone = trueSolarLocalIsoNoZone.slice(0, -1);
  }

  const trueSolarClockDecimal = tstDateMock.getUTCHours() + (tstDateMock.getUTCMinutes() / 60) + (tstDateMock.getUTCSeconds() / 3600);

  return {
    trueSolarClockDecimal,
    trueSolarLocalIsoNoZone,
    eotMinutes: eot
  };
}

/**
 * Resolves Ecliptic Geocentric Celestial Coordinates for all Planets
 * based on Moshier's high-precision analytical calculations from the ephemeris library, with automatic fallback.
 * Ensure all calculations leverage UTC timestamps for consistent astronomical truth.
 */
export function calculateHighPrecisionOrbitalPositions(
  jd: number,
  longitude: number = DEFAULT_LONGITUDE,
  latitude: number = DEFAULT_LATITUDE,
  /** B1139：仅经度快路径——跳过 t+1d 有限差分（第二次 getAllPlanets），速度回退历表单时刻标记。
   *  仅供确认只消费 longitude 的调用方使用（monthly_trigger_engine 等）；默认 true 不改变任何既有口径。 */
  opts?: { withSpeed?: boolean },
): Record<string, HighPrecisionCelestialPosition> {
  const cacheKey = quantizeJD(jd);
  const cached = ORBITAL_CACHE.get(cacheKey);
  if (cached) return cached;

  try {
    // ★B403 时间轴统一：Moshier 历表期望 TDT 输入（其月亮理论精度 0.1″ 级，
    //   UT 直入致月亮负偏 13.176°/日×ΔT≈0.0105°，探针实证：三锚 UT 直入残差
    //   −0.0123/−0.0133/−0.0079 → TT 化后 −0.0023/−0.0033/+0.0021 与兜底对齐）。
    //   五星/太阳对 ΔT 不敏感（<0.001°）但同 TT 化以保持全域口径一致（对齐兜底路径）。
    const jdTT = jd + deltaTSeconds(jd) / 86400;
    const ms = (jdTT - 2440587.5) * 86400000;
    const date = new Date(ms);
    
    // Call high-precision JS-based Moshier ephemeris
    const getAllPlanets = getGetAllPlanetsFn();
    if (!getAllPlanets) {
      throw new Error("ephemeris.getAllPlanets function is not loaded");
    }
    const ephemResult = getAllPlanets(date, longitude, latitude, 0) as {
      observed: Record<string, { apparentLongitudeDd: number; is_retrograde: boolean }>;
    };
    
    // Compute real angular velocities via finite difference (delta = 1 day, 同 TT 基)
    // B1139：withSpeed=false 快路径跳过第二次 getAllPlanets（月亮本体已含高速精解，
    // 速度仅回退 ±0.1 方向标记）——月令触发引擎只消费经度，冷路径出站耗时减半
    const withSpeed = opts?.withSpeed !== false;
    const ephemDelta = withSpeed ? (getAllPlanets(new Date(((jdTT + 1.0) - 2440587.5) * 86400000), longitude, latitude, 0) as {
      observed: Record<string, { apparentLongitudeDd: number; is_retrograde: boolean }>;
    }) : null;

    const starPositions: Record<string, HighPrecisionCelestialPosition> = {};
    const bodyMapping: Record<string, string> = {
      "sun": "太阳",
      "moon": "太阴",
      "mercury": "水星",
      "venus": "金星",
      "mars": "火星",
      "jupiter": "木星",
      "saturn": "土星"
    };

    for (const [key, chiName] of Object.entries(bodyMapping)) {
      const pData = ephemResult.observed[key];
      const pDataDelta = ephemDelta?.observed[key];
      if (pData) {
        let speed = pData.is_retrograde ? -0.1 : 0.1; // fallback direction indicator
        let useFiniteDiff = false;
        if (ephemDelta && pDataDelta) {
          let dLong = pDataDelta.apparentLongitudeDd - pData.apparentLongitudeDd;
          // Handle 360° wrap-around
          if (dLong > 180) dLong -= 360;
          if (dLong < -180) dLong += 360;
          speed = dLong; // degrees per day (delta = 1 day)
          useFiniteDiff = true;
        }
        // B100 修正：逆行判定优先用有限差分速度符号（dLong<0=逆行），
        // 仅速度计算失败时回退历表单时刻标记（历表字段在留点附近可能不稳定/卡滞）。
        const isRetrograde = useFiniteDiff ? speed < 0 : !!pData.is_retrograde;
        starPositions[chiName] = {
          name: chiName,
          longitude: Number(pData.apparentLongitudeDd.toFixed(2)),
          speed: Number(speed.toFixed(5)),
          isRetrograde
        };
      }
    }

    // Fallback fill for any potential undefined values
    const fallbackObj = calculateAnalyticalPositions(jd);
    for (const chiName of Object.values(bodyMapping)) {
      if (!starPositions[chiName] && fallbackObj[chiName]) {
        starPositions[chiName] = fallbackObj[chiName];
      }
    }

    ORBITAL_CACHE.set(cacheKey, starPositions);
    return starPositions;
  } catch (err) {
    console.warn("Moshier ephemeris call failed, utilizing analytical backup:", err);
    const fallback = calculateAnalyticalPositions(jd);
    ORBITAL_CACHE.set(cacheKey, fallback);
    return fallback;
  }
}

/**
 * 太阳视黄经（Meeus 低阶解析式，与 calculateAnalyticalPositions 同源，精度 <0.01°）。
 * 批次42：供起运精确节气时刻迭代求解使用。
 */
export function sunApparentLongitudeDeg(jd: number): number {
  const t = (jd - 2451545.0) / 36525.0;
  const rad = (d: number) => (d * Math.PI) / 180;
  const sunMeanAnom = rad((357.52911 + 35999.05029 * t - 0.0001537 * t * t) % 360);
  const sunMeanLong = (280.46646 + 36000.76983 * t) % 360;
  const eqOfCenter = (1.914602 - 0.004817 * t - 0.000014 * t * t) * Math.sin(sunMeanAnom) +
                      (0.019993 - 0.000101 * t) * Math.sin(2 * sunMeanAnom) +
                      0.000289 * Math.sin(3 * sunMeanAnom);
  // 批次75：章动黄经主项（Meeus Ch.22）+ 光行差（Ch.25）——节气以视黄经定义，
  // 旧实现（几何+中心差）节气时刻系统偏差 -2~-15 分钟（探针 2024/1990/2015/2020）
  const omega = rad(125.04452 - 1934.136261 * t);
  const meanLongSun = rad(280.4665 + 36000.7698 * t);
  const meanLongMoon = rad(218.3165 + 481267.8813 * t);
  const dpsi = (-17.20 * Math.sin(omega) - 1.32 * Math.sin(2 * meanLongSun)
    - 0.23 * Math.sin(2 * meanLongMoon) + 0.21 * Math.sin(2 * omega)) / 3600;
  const R = 1.00014 - 0.01671 * Math.cos(sunMeanAnom) - 0.00014 * Math.cos(2 * sunMeanAnom);
  const aberration = -20.4898 / (3600 * R);
  return ((sunMeanLong + eqOfCenter + dpsi + aberration) % 360 + 360) % 360;
}

/**
 * 迭代求太阳到达目标黄经的时刻（批次42：起运精确节气时刻）。
 * 初值 = approxUtc，割线式固定步长迭代（太阳平均角速度 ≈0.9856°/day），
 * 6 轮内收敛至 <1e-5°（≈1 分钟时刻精度）；远优于旧均匀速率估算（±1 天）。
 */
export function findSolarLongitudeEpochUtc(targetDeg: number, approxUtc: Date): Date {
  const target = ((targetDeg % 360) + 360) % 360;
  let jd = getJulianDayFromUtc(approxUtc);
  const f = (j: number): number => {
    let d = (sunApparentLongitudeDeg(j) - target) % 360;
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    return d;
  };
  let delta = f(jd);
  for (let i = 0; i < 6 && Math.abs(delta) > 1e-5; i++) {
    jd -= delta / 0.9856;
    delta = f(jd);
  }
  return new Date((jd - 2440587.5) * 86400000);
}

/**
 * ΔT = TT − UT1（秒）：儒略日入参（UT 基准）→ 分段多项式取值。
 *
 * ★B401 溯源：Espenak & Meeus《Five Millennium Canon of Solar Eclipses》附录 A，
 * NASA 官方页 eclipse.gsfc.nasa.gov/SEhelp/deltatpoly2004.html（2026-09-13 实抓全文核对），
 * 覆盖 −500…+2150 全域 14 段（2150 后 Morrison-Stephenson 2004 长期式 兕底）。
 * 对拍：IERS 实测 1990≈56.86s / 2000≈63.83s / 2010≈66.07s（探针差 ≤0.81s）；
 * 诚实化：2005-2050 段为 2006 年拟合式，post-2015 实测（地球自转短期波动）偏低
 * ≤5s @2026（→ 月亮黄经影响 ≤0.0008°，低于输出量子 0.01°），不引入 IERS 逐年表以免无源维护。
 * 注意：公元 −500 前外推误差大（M-S 长期式 ±4h），本域仅命理出生年代安全（1860 后精度 ≤1s）。
 */
export function deltaTSeconds(jd: number): number {
  const y = 2000 + (jd - 2451545.0) / 365.2425; // 分数年（跨段边界误差 ≤1s → 月亮 ≤0.0002°，可接受）
  if (y >= 2150) { const u = (y - 1820) / 100; return -20 + 32 * u * u; }
  if (y >= 2050) return -20 + 32 * ((y - 1820) / 100) ** 2 - 0.5628 * (2150 - y);
  if (y >= 2005) { const t = y - 2000; return 62.92 + 0.32217 * t + 0.005589 * t * t; }
  if (y >= 1986) { const t = y - 2000; return 63.86 + 0.3345 * t - 0.060374 * t * t + 0.0017275 * t ** 3 + 0.000651814 * t ** 4 + 0.00002373599 * t ** 5; }
  if (y >= 1961) { const t = y - 1975; return 45.45 + 1.067 * t - t * t / 260 - t ** 3 / 718; }
  if (y >= 1941) { const t = y - 1950; return 29.07 + 0.407 * t - t * t / 233 + t ** 3 / 2547; }
  if (y >= 1920) { const t = y - 1920; return 21.20 + 0.84493 * t - 0.076100 * t * t + 0.0020936 * t ** 3; }
  if (y >= 1900) { const t = y - 1900; return -2.79 + 1.494119 * t - 0.0598939 * t * t + 0.0061966 * t ** 3 - 0.000197 * t ** 4; }
  if (y >= 1860) { const t = y - 1860; return 7.62 + 0.5737 * t - 0.251754 * t * t + 0.01680668 * t ** 3 - 0.0004473624 * t ** 4 + t ** 5 / 233174; }
  if (y >= 1800) { const t = y - 1800; return 13.72 - 0.332447 * t + 0.0068612 * t * t + 0.0041116 * t ** 3 - 0.00037436 * t ** 4 + 0.0000121272 * t ** 5 - 0.0000001699 * t ** 6 + 0.000000000875 * t ** 7; }
  if (y >= 1700) { const t = y - 1700; return 8.83 + 0.1603 * t - 0.0059285 * t * t + 0.00013336 * t ** 3 - t ** 4 / 1174000; }
  if (y >= 1600) { const t = y - 1600; return 120 - 0.9808 * t - 0.01532 * t * t + t ** 3 / 7129; }
  if (y >= 500) { const u = (y - 1000) / 100; return 1574.2 - 556.01 * u + 71.23472 * u * u + 0.319781 * u ** 3 - 0.8503463 * u ** 4 - 0.005050998 * u ** 5 + 0.0083572073 * u ** 6; }
  { const u = y / 100; return 10583.6 - 1014.41 * u + 33.78311 * u * u - 5.952053 * u ** 3 - 0.1798452 * u ** 4 + 0.022174192 * u ** 5 + 0.0090316521 * u ** 6; }
}

/**
 * Resolves Ecliptic Geocentric Celestial Coordinates for all Planets
 * based on Keplerian semi-analytical orbital calculations.
 * Precision: Sub-degree error margin (<0.02 deg for Sun/Moon/Nodes, <0.1 deg for Planets).
 */
export function calculateAnalyticalPositions(jd: number): Record<string, HighPrecisionCelestialPosition> {
  const cacheKey = quantizeJD(jd);
  const cached = ANALYTICAL_CACHE.get(cacheKey);
  if (cached) return cached;

  // ★B401 时间轴统一：入参 jd 为 UT，Meeus 多项式期望 TT → 加 ΔT（主路径 Moshier
  //   processor.js delta.calc 同口径；月亮对 ΔT 敏感 13.176°/日×69s≈0.0105°，超输出量子）
  const t = (jd + deltaTSeconds(jd) / 86400 - 2451545.0) / 36525.0; // Julian Centuries (TT)

  const rad = (d: number) => (d * Math.PI) / 180;
  const deg = (r: number) => (r * 180) / Math.PI;

  // 1. High-Precision Sun Longitude
  const sunMeanAnom_deg = (357.52911 + 35999.05029 * t - 0.0001537 * t * t) % 360;
  const sunMeanLong_deg = (280.46646 + 36000.76983 * t) % 360;
  const sunMeanAnomaly = rad(sunMeanAnom_deg);

  const sunEqOfCenter = (1.914602 - 0.004817 * t - 0.000014 * t * t) * Math.sin(sunMeanAnomaly) +
                        (0.019993 - 0.000101 * t) * Math.sin(2 * sunMeanAnomaly) +
                        0.000289 * Math.sin(3 * sunMeanAnomaly);
  // 批次75：章动黄经主项（Meeus Ch.22）+ 光行差（Ch.25）——与 sunApparentLongitudeDeg 同口径
  const nutOmega = rad(125.04452 - 1934.136261 * t);
  const nutMeanLongSun = rad(280.4665 + 36000.7698 * t);
  const nutMeanLongMoon = rad(218.3165 + 481267.8813 * t);
  const dpsiSun = (-17.20 * Math.sin(nutOmega) - 1.32 * Math.sin(2 * nutMeanLongSun)
    - 0.23 * Math.sin(2 * nutMeanLongMoon) + 0.21 * Math.sin(2 * nutOmega)) / 3600;
  const RSun = 1.00014 - 0.01671 * Math.cos(sunMeanAnomaly) - 0.00014 * Math.cos(2 * sunMeanAnomaly);
  let sunLongitude = (sunMeanLong_deg + sunEqOfCenter + dpsiSun - 20.4898 / (3600 * RSun) + 360) % 360;

  // 2. High-Precision Lunar Ecliptic Longitude (Meeus Ch.47 Table 47.A, full 60 terms)
  // 批次74b：旧 9 项摄动有 3 处符号/角组合错误（项2 sin(M'-2D) 符号反，单项最大 2.55°），
  // 按 Meeus《Astronomical Algorithms》Ch.47 表 47.A 完整周期项重写（公开天文标准，
  // 多源取证 docs.rs/siderust meeus_ch47.rs 与 github orts arika/src/moon/ephemeris.rs 转写一致）。
  // ★B400 帧口径修正：表 47.A 级数给出 mean equinox of date 真黄经，视黄经需加章动
  //   黄经 Δψ（Meeus Ch.22 4 项主项，与太阳分支共用 dpsiSun）；月亮周年光行差 ~0.7″
  //   远小于输出量子 0.01°（36″）忽略不计（诚实化标注）。主路径 Moshier
  //   （ephemeris/src/astronomy/moshier/planet.js：光行时→光行差→岁差→章动→视黄经 of
  //   date）本兑底函数对齐同口径。
  const moonMeanLong = (218.316447 + 481267.881234 * t) % 360;
  const moonMeanElong = (297.850192 + 445267.111403 * t) % 360;
  const moonMeanAnom = (134.963396 + 477198.867505 * t) % 360;
  const sunMeanAnom2 = (357.529109 + 35999.05029 * t) % 360;
  const argLat = (93.272095 + 483202.017538 * t) % 360;

  const L = rad(moonMeanLong);
  const D = rad(moonMeanElong);
  const M = rad(moonMeanAnom);
  const Ms = rad(sunMeanAnom2);
  const F = rad(argLat);

  // E = 月亮轨道偏心率；表中 M 或 M' 系数绝对值 1 的项乘 E、2 的项乘 E²
  const E = 1 - 0.002516 * t - 0.0000074 * t * t;
  const EE = E * E;
  // 附加项参数 A1/A2（行星摄动修正）
  const A1 = rad((119.75 + 131.849 * t) % 360);
  const A2 = rad((53.09 + 479264.29 * t) % 360);
  // 表 47.A：[D, M, M', F, Σl]，Σl 单位 1e-6 度（×sin(arg)）
  const moonTable47A: [number, number, number, number, number][] = [
    [0, 0, 1, 0, 6288774], [2, 0, -1, 0, 1274027], [2, 0, 0, 0, 658314],
    [0, 0, 2, 0, 213618], [0, 1, 0, 0, -185116], [0, 0, 0, 2, -114332],
    [2, 0, -2, 0, 58793], [2, -1, -1, 0, 57066], [2, 0, 1, 0, 53322],
    [2, -1, 0, 0, 45758], [0, 1, -1, 0, -40923], [1, 0, 0, 0, -34720],
    [0, 1, 1, 0, -30383], [2, 0, 0, -2, 15327], [0, 0, 1, 2, -12528],
    [0, 0, 1, -2, 10980], [4, 0, -1, 0, 10675], [0, 0, 3, 0, 10034],
    [4, 0, -2, 0, 8548], [2, 1, -1, 0, -7888], [2, 1, 0, 0, -6766],
    [1, 0, -1, 0, -5163], [1, 1, 0, 0, 4987], [2, -1, 1, 0, 4036],
    [2, 0, 2, 0, 3994], [4, 0, 0, 0, 3861], [2, 0, -3, 0, 3665],
    [0, 1, -2, 0, -2689], [2, 0, -1, 2, -2602], [2, -1, -2, 0, 2390],
    [1, 0, 1, 0, -2348], [2, -2, 0, 0, 2236], [0, 1, 2, 0, -2120],
    [0, 2, 0, 0, -2069], [2, -2, -1, 0, 2048], [2, 0, 1, -2, -1773],
    [2, 0, 0, 2, -1595], [4, -1, -1, 0, 1215], [0, 0, 2, 2, -1110],
    [3, 0, -1, 0, -892], [2, 1, 1, 0, -810], [4, -1, -2, 0, 759],
    [0, 2, -1, 0, -713], [2, 2, -1, 0, -700], [2, 1, -2, 0, 691],
    [2, -1, 0, -2, 596], [4, 0, 1, 0, 549], [0, 0, 4, 0, 537],
    [4, -1, 0, 0, 520], [1, 0, -2, 0, -487], [2, 1, 0, -2, -399],
    [0, 0, 2, -2, -381], [1, 1, 1, 0, 351], [3, 0, -2, 0, -340],
    [4, 0, -3, 0, 330], [2, -1, 2, 0, 327], [0, 2, 1, 0, -323],
    [1, 1, -1, 0, 299], [2, 0, 3, 0, 294],
  ];
  let sigmaL = 0; // 1e-6 degrees
  for (const [dC, mC, mpC, fC, lc] of moonTable47A) {
    const arg = dC * D + mC * Ms + mpC * M + fC * F;
    const eFac = Math.abs(mpC) === 1 ? E : (Math.abs(mpC) === 2 ? EE : 1);
    sigmaL += lc * eFac * Math.sin(arg);
  }
  // Meeus Ch.47 附加项：+3958"·sinA1 + 1962"·sin(L'-F) + 318"·sinA2
  sigmaL += 3958 * Math.sin(A1) + 1962 * Math.sin(L - F) + 318 * Math.sin(A2);
  const moonPerturbation = sigmaL / 1e6;

  let moonLongitude = (moonMeanLong + moonPerturbation + dpsiSun + 360) % 360;

  // 3. Five Classical Planets: Keplerian Elements Relative to J2000.0 (Heliocentric)
  // [a, e, i, LongNode, LongPeri, MeanLong] and their rates
  // B398 溯源重锚（2026-09-12）：JPL/Caltech E.M. Standish《Keplerian Elements for Approximate
  //   Positions of the Major Planets》Table 1（valid 1800 AD–2050 AD，mean ecliptic & equinox of J2000），
  //   https://ssd.jpl.nasa.gov/planets/approx_pos.html（p_elem_t1.txt 全表逐值）。
  //   审计实锤：旧值为多版本混杂（大多出自更老版 Standish memo，但土星 MLongRate 1222.11379
  //   与新旧两版官方表均不符）且木/土 aRate 疑似笔误（旧 0.0006/−0.003 vs 官方 −0.00011607/−0.00125060）。
  //   HORIZONS 对拍（1990/2000/2010 五星地心黄经 ×15 锚）：重锚前两套在有效域内几何差 ≤0.03°，
  //   残差主导项为口径系统差（HORIZONS apparent ICRF/J2000 vs 本函数几何 date 黄道：章动+进动+光行差，
  //   ~50.3″/yr 随年代线性增长）；本函数仅作 Moshier 历表 fallback（主路径精度优先）。
  //   a 单位 AU，e/eRate 无量纲（rate rad/Cy），i/peri/node/L 单位 deg（rate deg/Cy）。
  const planetElements: Record<string, {
    a0: number; aRate: number;
    e0: number; eRate: number;
    i0: number; iRate: number;
    LNode0: number; LNodeRate: number;
    LPeri0: number; LPeriRate: number;
    MLong0: number; MLongRate: number;
  }> = {
    "水星": {
      a0: 0.38709927, aRate: 0.00000037,
      e0: 0.20563593, eRate: 0.00001906,
      i0: 7.00497902, iRate: -0.00594749,
      LNode0: 48.33076593, LNodeRate: -0.12534081,
      LPeri0: 77.45779628, LPeriRate: 0.16047689,
      MLong0: 252.25032350, MLongRate: 149472.67411175
    },
    "金星": {
      a0: 0.72333566, aRate: 0.00000390,
      e0: 0.00677672, eRate: -0.00004107,
      i0: 3.39467605, iRate: -0.00078890,
      LNode0: 76.67984255, LNodeRate: -0.27769418,
      LPeri0: 131.60246718, LPeriRate: 0.00268329,
      MLong0: 181.97909950, MLongRate: 58517.81538729
    },
    "火星": {
      a0: 1.52371034, aRate: 0.00001847,
      e0: 0.09339410, eRate: 0.00007882,
      i0: 1.84969142, iRate: -0.00813131,
      LNode0: 49.55953891, LNodeRate: -0.29257343,
      LPeri0: -23.94362959, LPeriRate: 0.44441088,
      MLong0: -4.55343205, MLongRate: 19140.30268499
    },
    "木星": {
      a0: 5.20288700, aRate: -0.00011607,
      e0: 0.04838624, eRate: -0.00013253,
      i0: 1.30439695, iRate: -0.00183714,
      LNode0: 100.47390909, LNodeRate: 0.20469106,
      LPeri0: 14.72847983, LPeriRate: 0.21252668,
      MLong0: 34.39644051, MLongRate: 3034.74612775
    },
    "土星": {
      a0: 9.53667594, aRate: -0.00125060,
      e0: 0.05386179, eRate: -0.00050991,
      i0: 2.48599187, iRate: 0.00193609,
      LNode0: 113.66242448, LNodeRate: -0.28867794,
      LPeri0: 92.59887831, LPeriRate: -0.41897216,
      MLong0: 49.95424423, MLongRate: 1222.49362201
    }
  };

  // Compute Earth's heliocentric position to project other planets geocentrically
  // Earth parameters (JPL Table 1 "EM Bary" 地月质心，B398 重锚同上溯源头注；
  //   i0/iRate 极小取零同旧实现，等效近似 ~3.3e-5 rad)
  const ea0 = 1.00000261, eaRate = 0.00000562;
  const ee0 = 0.01671123, eeRate = -0.00004392;
  const ei0 = 0.0, eiRate = 0;
  const eaNode0 = 0.0, eaNodeRate = 0;
  const eaPeri0 = 102.93768193, eaPeriRate = 0.32327364;
  const eaMLong0 = 100.46457166, eaMLongRate = 35999.37244981;

  const getHeliocentric = (elem: typeof planetElements["火星"], tInput: number) => {
    const a = elem.a0 + elem.aRate * tInput;
    const e = elem.e0 + elem.eRate * tInput;
    const i = elem.i0 + elem.iRate * tInput;
    const node = elem.LNode0 + elem.LNodeRate * tInput;
    const peri = elem.LPeri0 + elem.LPeriRate * tInput;
    const mlong = elem.MLong0 + elem.MLongRate * tInput;

    const M = rad((mlong - peri) % 360);
    // Solve Kepler's Equation: E - e sin E = M
    let E = M;
    for (let loop = 0; loop < 5; loop++) {
      E = E - (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    }

    // Coordinates in orbital plane
    const x_orb = a * (Math.cos(E) - e);
    const y_orb = a * Math.sqrt(1 - e * e) * Math.sin(E);

    // Heliocentric coordinates
    const r_node = rad(node);
    const r_peri_node = rad(peri - node);
    const r_i = rad(i);

    const x_hel = x_orb * (Math.cos(r_peri_node) * Math.cos(r_node) - Math.sin(r_peri_node) * Math.sin(r_node) * Math.cos(r_i)) -
                  y_orb * (Math.sin(r_peri_node) * Math.cos(r_node) + Math.cos(r_peri_node) * Math.sin(r_node) * Math.cos(r_i));
    const y_hel = x_orb * (Math.cos(r_peri_node) * Math.sin(r_node) + Math.sin(r_peri_node) * Math.cos(r_node) * Math.cos(r_i)) -
                  y_orb * (Math.sin(r_peri_node) * Math.sin(r_node) - Math.cos(r_peri_node) * Math.cos(r_node) * Math.cos(r_i));
    const z_hel = x_orb * (Math.sin(r_peri_node) * Math.sin(r_i)) + y_orb * (Math.cos(r_peri_node) * Math.sin(r_i));

    return { x: x_hel, y: y_hel, z: z_hel };
  };

  const earthHel = getHeliocentric({
    a0: ea0, aRate: eaRate,
    e0: ee0, eRate: eeRate,
    i0: ei0, iRate: eiRate,
    LNode0: eaNode0, LNodeRate: eaNodeRate,
    LPeri0: eaPeri0, LPeriRate: eaPeriRate,
    MLong0: eaMLong0, MLongRate: eaMLongRate
  }, t);

  const starPositions: Record<string, HighPrecisionCelestialPosition> = {};

  // Add Sun
  starPositions["太阳"] = {
    name: "太阳",
    longitude: Number(sunLongitude.toFixed(2)),
    speed: 0.9856,
    isRetrograde: false
  };

  // Add Moon
  starPositions["太阴"] = {
    name: "太阴",
    longitude: Number(moonLongitude.toFixed(2)),
    speed: 13.176,
    isRetrograde: false
  };

  // Project Venus, Mercury, Mars, Jupiter, Saturn geocentrically
  // ★B400 帧一致性重锚（2026-09-13 审计）：旧实现输出 J2000 帧几何地心黄经，与太阳/月亮
  //   分支（视黄经 of date）及主路径 Moshier（apparentGeocentric：光行时→光行差→岁差→章动，
  //   ephemeris/src/astronomy/moshier/planet.js 实证）口径不一致——五星整体偏一岁差量
  //   （50.29″/yr；HORIZONS 探针实证：1990 锚残差 ≈+0.14°、2010 ≈−0.15°，与 −p(T) 吻合，
  //   加回 p(T) 后水金火残差骤降至 0.003~0.006°）。修复管线（全有据）：
  //   1. 光行时 light-time：τ = r_geo/c，c = 173.1446327 AU/日（299792.458 km/s），行星在
  //      t−τ 处重算地心位置（2 次迭代收敛 <1e-5°；量级 ≤0.003°，土星最大）。
  //   2. 岁差 J2000→date：黄经直接加一般岁差 p(T) = 5029.0966″·T + 1.11113″·T²
  //      （Meeus Ch.21 / IAU 1976；加性近似对黄纬 ≤3.5° 的五星误差 <0.002°）。
  //   3. 周年光行差黄经分量：Δλ = −20.4898″·cos(λ☉ − λ)（Meeus Ch.25 一级式，
  //      λ☉ 取太阳几何黄经 = sunMeanLong_deg + sunEqOfCenter，与太阳分支同源；二阶 0.34″ 忽略）。
  //   4. 章动黄经 Δψ：与太阳分支共用 4 项主项 dpsiSun（Meeus Ch.22）。
  //   诚实化标注：速度差分用纯几何 J2000 地心黄经（geoLongBase，两端同口径，不混光行时/
  //   帧旋——岁差/光行时/光行差随日变化 ≤1e-3°/日，远小于速度量子 1e-5°/日，对逆行
  //   判定零影响；混入则引入 τ×日移/0.01日 ≈ 0.05~0.5°/日 假速度——B400 实测教训）。
  for (const [starName, elem] of Object.entries(planetElements)) {
    // 0. 纯几何 J2000 地心黄经（速度差分同口径基准，不含光行时）
    const pHel = getHeliocentric(elem, t);
    const xg0 = pHel.x - earthHel.x, yg0 = pHel.y - earthHel.y;
    let geoLongBase = deg(Math.atan2(yg0, xg0));
    if (geoLongBase < 0) geoLongBase += 360;

    // 1. Light-time: iterate planet position at t−τ relative to Earth at t
    //    （t 为儒略世纪数，τ 日 → 世纪换算 ÷36525；仅作用于输出黄经链路）
    let x_geo = xg0, y_geo = yg0, rGeo = Math.sqrt(xg0 * xg0 + yg0 * yg0);
    for (let iter = 0; iter < 2; iter++) {
      const tau = rGeo / 173.1446327 / 36525;
      const pHelIt = getHeliocentric(elem, t - tau);
      const xg = pHelIt.x - earthHel.x, yg = pHelIt.y - earthHel.y, zg = pHelIt.z - earthHel.z;
      rGeo = Math.sqrt(xg * xg + yg * yg + zg * zg);
      x_geo = xg; y_geo = yg;
    }

    // 2. Precession J2000 → mean equinox of date (general precession in longitude)
    //    3. Annual aberration (longitude component) + 4. Nutation in longitude
    //    仅作用于输出黄经；速度差分用同帧纯几何 geoLongBase（见下诚实化标注）
    const sunGeoLong = (sunMeanLong_deg + sunEqOfCenter) % 360;
    let geoLong = deg(Math.atan2(y_geo, x_geo));
    if (geoLong < 0) geoLong += 360;
    geoLong = (geoLong + (5029.0966 * t + 1.11113 * t * t) / 3600 + 360) % 360;
    geoLong -= (20.4898 / 3600) * Math.cos(rad((sunGeoLong - geoLong) % 360));
    geoLong = (geoLong + dpsiSun + 360) % 360;

    // Numerical derivative to determine speed and retrograde status
    // Add delta day (0.01 day) to get velocity vectors
    const jd_delta = jd + deltaTSeconds(jd) / 86400 + 0.01; // 同 TT 时间轴（差分两端一致）
    const t_delta = (jd_delta - 2451545.0) / 36525.0;
    
    // Re-calculate for Earth
    const earthHelDelta = getHeliocentric({
      a0: ea0, aRate: eaRate,
      e0: ee0, eRate: eeRate,
      i0: ei0, iRate: eiRate,
      LNode0: eaNode0, LNodeRate: eaNodeRate,
      LPeri0: eaPeri0, LPeriRate: eaPeriRate,
      MLong0: eaMLong0, MLongRate: eaMLongRate
    }, t_delta);
    
    const pHelDelta = getHeliocentric(elem, t_delta);
    const x_geo_delta = pHelDelta.x - earthHelDelta.x;
    const y_geo_delta = pHelDelta.y - earthHelDelta.y;

    let geoLongDelta = deg(Math.atan2(y_geo_delta, x_geo_delta));
    if (geoLongDelta < 0) geoLongDelta += 360;

    let dLong = geoLongDelta - geoLongBase;
    if (dLong > 180) dLong -= 360;
    if (dLong < -180) dLong += 360;
    const speed = dLong / 0.01; // degree per day

    starPositions[starName] = {
      name: starName,
      longitude: Number(geoLong.toFixed(2)),
      speed: Number(speed.toFixed(5)),
      isRetrograde: speed < 0
    };
  }

  ANALYTICAL_CACHE.set(cacheKey, starPositions);
  return starPositions;
}

/**
 * High-Precision Ascendant Ecliptic Longitude (rising horizon point) calculation.
 * Aligns precisely with Fruit Astrology (果老星宗) eastern rising degree for calculating the Life Palace and Life Degree.
 */
export function calculateAscendantLongitude(jd: number, longitude: number, latitude: number): number {
  const cacheKeyStr = `${quantizeJD(jd)}_${longitude.toFixed(4)}_${latitude.toFixed(4)}`;
  const cached = ASCENDANT_CACHE.get(cacheKeyStr);
  if (cached !== undefined) return cached;

  const t = (jd - 2451545.0) / 36525.0;

  // Greenwich Mean Sidereal Time (GMST) in degrees
  let gmst = 280.46061837 + 360.98564736629 * (jd - 2451545.0) + 0.000387933 * t * t - (t * t * t / 38710000.0);
  gmst = (gmst % 360 + 360) % 360;

  // Local Sidereal Time (LST)
  const lst = (gmst + longitude) % 360;

  const radLST = (lst * Math.PI) / 180;
  const radLat = (latitude * Math.PI) / 180;

  const obliquity_deg = 23.4392911 - 0.013004167 * t;
  const epsilon = (obliquity_deg * Math.PI) / 180;

  // ★B405 升度方向修复：旧式 atan2(−cos θ, sin θ·cos ε + tan φ·sin ε) 返回的
  //   是西落地平交点（降度，天角 H>0），与函数头注「eastern rising」及果老
  //   「东升」定义相反——探针实锤：伦敦 2000-01-01 12:00 UT 旧值 204.72°
  //   H=+77.6°（西落侧），其时角为正即已过中天将落下；标准式 24.72° H=−102°
  //   升起侧 ✓。修正为标准式（Wikipedia「Ascendant」/Meeus 同源）：
  //   Asc = atan2(cos θ, −(sin θ·cos ε + tan φ·sin ε))，即旧值 +180°。
  //   物理锚：赤道站 φ=0、LST=90° 时升度=180°（春分点升起，时角 −90°）；
  //   春分点 RA=0，H=90°−0=+90° 在西——旧式恰好给 0°（西点）。B405 测试地平
  //   不变量+时角东方断言双锁，防回归。
  const y = Math.cos(radLST);
  const x = -(Math.sin(radLST) * Math.cos(epsilon) + Math.tan(radLat) * Math.sin(epsilon));

  let asc = Math.atan2(y, x) * (180 / Math.PI);
  if (asc < 0) asc += 360;
  ASCENDANT_CACHE.set(cacheKeyStr, asc);
  return asc;
}

/**
 * B594：太阳地平高度角（度）——七政昼夜判据主源。
 * 昼/夜以太阳在地平线上/下为界（果老昼夜分盘、耶律「昼生忌火罗，夜生忌土计」
 * 均以此为准），非地方钟面固定 6-18 点。
 * 链路：λ=sunApparentLongitudeDeg（含章动+光行差，批次75口径）→ 赤纬 δ=asin(sinε·sinλ)、
 * 赤经 RA=atan2(cosε·sinλ, cosλ) → GMST（与 ASC 同式）→ LST=GMST+λ_geo →
 * 时角 H=LST−RA → alt=asin(sinφ·sinδ+cosφ·cosδ·cosH)（Meeus 标准式）。
 * 日出定义含大气折射：地平基准 −0.833°（上边缘+折射）。
 */
export function calculateSolarAltitude(jd: number, longitude: number, latitude: number): number {
  const t = (jd - 2451545.0) / 36525.0;
  const rad = (d: number) => (d * Math.PI) / 180;
  const deg2 = (r: number) => (r * 180) / Math.PI;

  const lambda = sunApparentLongitudeDeg(jd);
  const obliquity_deg = 23.4392911 - 0.013004167 * t;
  const epsilon = rad(obliquity_deg);

  const delta = Math.asin(Math.sin(epsilon) * Math.sin(rad(lambda)));
  let ra = Math.atan2(Math.cos(epsilon) * Math.sin(rad(lambda)), Math.cos(rad(lambda)));
  if (ra < 0) ra += 2 * Math.PI;

  let gmst = 280.46061837 + 360.98564736629 * (jd - 2451545.0) + 0.000387933 * t * t - (t * t * t / 38710000.0);
  gmst = (gmst % 360 + 360) % 360;
  const lst = (gmst + longitude) % 360;

  let h = lst - deg2(ra);
  h = ((h + 180) % 360 + 360) % 360 - 180; // 归一化到 (−180, 180]

  const radLat = rad(latitude);
  const alt = Math.asin(
    Math.sin(radLat) * Math.sin(delta) + Math.cos(radLat) * Math.cos(delta) * Math.cos(rad(h))
  );
  return deg2(alt);
}

