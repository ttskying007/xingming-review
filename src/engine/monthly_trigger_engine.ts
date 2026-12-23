/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Monthly Trigger and Transit Moon (流太阴) Over-Palace Engine
 * Computes month-by-month forecasting based on high-precision transit Moon coordinates,
 * target Year Branch, and native planet placements.
 */

import { AstroChart } from "./types.ts";
import { calculateHighPrecisionOrbitalPositions, getJulianDayFromUtc } from "./astro_ephemeris.ts";
import { CLASH_MAP, DEFAULT_LONGITUDE, DEFAULT_LATITUDE } from "./constants.ts";
import {
  MANSION_CONFIG,
  matchMansion,
  resolveMansionArc,
} from "./mansion_config.ts";

export interface MonthlyDetail {
  monthNo: number;              // 1 to 12
  monthLabel: string;           // Chinese Lunar Month name
  branch: string;               // Month Earth Branch (寅 to 丑)
  transitMoonDeg: number;       // Predicted Monthly Moon Ecliptic Longitude (流太阴过宫黄经度数)
  mansionName: string;          // Transit Moon Mansion
  grade: "大吉" | "吉" | "平" | "吉凶参半" | "小凶" | "凶";
  critique: string;             // Detailed analysis text
}

export interface YearMonthlyBreakdown {
  year: number;
  yearBranch: string;           // 流年地支 (如 '子','午')
  months: MonthlyDetail[];
  ephemerisSource?: {
    provider: string;
    precisionGrade: string;
    fallbackPossible: boolean;
    warning: string;
  };
}

const MONTH_BRANCHES = ["寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥", "子", "丑"];
const MONTH_LABELS = [
  "正月 (立春)", "二月 (惊蛰)", "三月 (清明)", "四月 (立夏)",
  "五月 (芒种)", "六月 (小暑)", "七月 (凉风/立秋)", "八月 (白露)",
  "九月 (寒露)", "十月 (立冬)", "十一月 (大雪)", "十二月 (小寒)"
];

const MID_POINT_DATES = [
  { month: 1, day: 19, yearOffset: 0 }, // 正月 (Feb 19 - 雨水)
  { month: 2, day: 20, yearOffset: 0 }, // 二月 (Mar 20 - 春分)
  { month: 3, day: 20, yearOffset: 0 }, // 三月 (Apr 20 - 谷雨)
  { month: 4, day: 21, yearOffset: 0 }, // 四月 (May 21 - 小满)
  { month: 5, day: 21, yearOffset: 0 }, // 五月 (Jun 21 - 夏至)
  { month: 6, day: 22, yearOffset: 0 }, // 六月 (Jul 22 - 大暑)
  { month: 7, day: 23, yearOffset: 0 }, // 七月 (Aug 23 - 处暑)
  { month: 8, day: 22, yearOffset: 0 }, // 八月 (Sep 22 - 秋分)
  { month: 9, day: 23, yearOffset: 0 }, // 九月 (Oct 23 - 霜降)
  { month: 10, day: 22, yearOffset: 0 }, // 十月 (Nov 22 - 小雪)
  { month: 11, day: 21, yearOffset: 0 }, // 十一月 (Dec 21 - 冬至)
  { month: 0, day: 20, yearOffset: 1 }  // 十二月 (Jan 20 of next year - 大寒)
];

/**
 * Derives monthly lunar coordinates and fortune indexes for a key future year.
 */
// B1084：结果缓存（B1083 取证：calculateMonthlyTriggers 占 compileFullReport 39%，
// 确定性纯函数——键覆盖全部输入依赖：经纬/宿度体系/命身宫/本命星度 + 年份/岁支。
// 命中返回深拷贝，防调用方突变污染缓存；FIFO 容量 64 防膨胀。
const MT_CACHE_MAX = 256; // B1085 修正：全生命周期 yearRange 可达 ~130 年，64 会 FIFO 逐出致热跑未命中
const monthlyTriggerCache = new Map<string, YearMonthlyBreakdown>();
const mtKeyOf = (chart: AstroChart, targetYear: number, yearBranch: string): string => {
  const stars = chart.stars
    ? Object.keys(chart.stars).sort().map((k) => `${k}:${(chart.stars![k]!.longitude).toFixed(4)}`).join('|')
    : '';
  return JSON.stringify([
    (chart.longitude ?? 0).toFixed(4), (chart.latitude ?? 0).toFixed(4),
    chart.mansionSystem ?? '', chart.mingGongName ?? '', chart.shenGongName ?? '',
    stars, targetYear, yearBranch,
  ]);
};
/** 测试/管理用：清空流月触发缓存 */
export function clearMonthlyTriggerCache(): void { monthlyTriggerCache.clear(); }
export function calculateMonthlyTriggers(
  chart: AstroChart,
  targetYear: number,
  yearBranch: string
): YearMonthlyBreakdown {
  const mtKey = mtKeyOf(chart, targetYear, yearBranch);
  const cached = monthlyTriggerCache.get(mtKey);
  if (cached) return structuredClone(cached);
  const __result = calculateMonthlyTriggersUncached(chart, targetYear, yearBranch);
  if (monthlyTriggerCache.size >= MT_CACHE_MAX) {
    monthlyTriggerCache.delete(monthlyTriggerCache.keys().next().value as string);
  }
  monthlyTriggerCache.set(mtKey, structuredClone(__result));
  return __result;
}

function calculateMonthlyTriggersUncached(
  chart: AstroChart,
  targetYear: number,
  yearBranch: string
): YearMonthlyBreakdown {
  const months: MonthlyDetail[] = [];
  const nativeMingGong = chart.mingGongName || "子";
  const nativeShenGong = chart.shenGongName || "子";

  const mapBranchesOrder = ["戌", "酉", "申", "未", "午", "巳", "辰", "卯", "寅", "丑", "子", "亥"];
  const getBranchFromLong = (long: number) => {
    const normLong = (long % 360 + 360) % 360;
    const palaceIndex = Math.floor(normLong / 30);
    return mapBranchesOrder[palaceIndex];
  };

  for (let i = 0; i < 12; i++) {
    const monthNo = i + 1;
    const label = MONTH_LABELS[i];
    const mBranch = MONTH_BRANCHES[i];
    const dateConfig = MID_POINT_DATES[i];

    // Compute astronomical true coordinates for the mid-solar term of the month
    const targetDate = new Date(Date.UTC(targetYear + dateConfig.yearOffset, dateConfig.month, dateConfig.day, 12, 0, 0));
    const jd = getJulianDayFromUtc(targetDate);
    // B1139：只消费经度（太阴/木/火/土 longitude）→ withSpeed=false 快路径，
    // 跳过 t+1d 有限差分第二次 getAllPlanets（12 月循环冷路径约减半；速度无消费方）
    const orbitalPositions = calculateHighPrecisionOrbitalPositions(jd, chart.longitude || DEFAULT_LONGITUDE, chart.latitude || DEFAULT_LATITUDE, { withSpeed: false });
    
    const transitMoonDeg = orbitalPositions["太阴"]?.longitude ?? ((chart.stars["太阴"]?.longitude ?? 0) + (monthNo * 29.53 * 13.176) + 360) % 360;

    // Resolve matching 28-mansion quadrant（B396 修复：经 Spica 框架锚移位后查
    //   经典宿表；旧 floor(deg/360*28) 均分近似 + 0°=角 双重错位，已废弃）
    // B950：按 chart.mansionSystem 取宿度表（原硬编码 CLASSICAL_LIMIT → 非默认宿度体系下错宿）
    const mansionList950 = MANSION_CONFIG[chart.mansionSystem ?? 'CLASSICAL_LIMIT'] ?? MANSION_CONFIG.CLASSICAL_LIMIT;
    // B954：框架解析统一走 resolveMansionArc（含 CHINESE_EQUATORIAL 赤经分支）
    const arcMoon = resolveMansionArc(transitMoonDeg, mansionList950, jd);
    // B953：经 matchMansion 统一缩放（非 360 总跨体系不再错宿）
    const matchedMansion = matchMansion(arcMoon, mansionList950);
    const mansionName = (matchedMansion?.name ?? "角") + "宿";

    let score = 65; // Base average
    const signals: string[] = [];

    // 1. Clash / Harm with current 流年地支 (Year Branch)
    if (CLASH_MAP[mBranch] === yearBranch) {
      score -= 25;
      signals.push(`【流年月冲】月令地支 [${mBranch}] 与本流年太岁地支 [${yearBranch}] 形成六冲战克。`);
    } else if (mBranch === yearBranch) {
      score += 5;
      signals.push(`【岁值临值】流月契合岁君，行事效率加倍。`);
    }

    // 2. Match with Native Chart Houses
    if (mBranch === nativeMingGong) {
      score += 12;
      signals.push(`【流月临命】月支入主本命命宫 [${nativeMingGong}]，运势显明有为。`);
    }
    if (mBranch === nativeShenGong) {
      score += 10;
      signals.push(`【流月值身】月令拱照身宫 [${nativeShenGong}]，宜调神蓄锐。`);
    }

    // 3. 流曜过宫（物理流曜位置判定）
    const jupLong = orbitalPositions["木星"]?.longitude;
    const marsLong = orbitalPositions["火星"]?.longitude;
    const satLong = orbitalPositions["土星"]?.longitude;

    if (jupLong !== undefined) {
      const jupBranch = getBranchFromLong(jupLong);
      if (jupBranch === nativeMingGong) {
        score += 15;
        signals.push("【岁星临命】流月逢流曜木星（岁星）飞入命宫，多得贵人照拂，气场吉旺。");
      }
    }
    if (marsLong !== undefined) {
      const marsBranch = getBranchFromLong(marsLong);
      if (marsBranch === nativeMingGong) {
        score -= 15;
        signals.push("【荧惑临命】流月逢流曜火星（荧惑）入命，火气较盛，防燥怒口舌。");
      }
    }
    if (satLong !== undefined) {
      const satBranch = getBranchFromLong(satLong);
      if (satBranch === nativeMingGong) {
        score -= 10;
        signals.push("【镇星压运】流月逢流曜土星（镇星）入命，运行稍缓，凡事宜沉稳谋定。");
      }
    }

    // 4. 月曜同度（太阴与本命星曜精准相位）
    if (chart.stars) {
      for (const [starName, starPos] of Object.entries(chart.stars)) {
        if (starPos) {
          const diffDeg = Math.abs(transitMoonDeg - starPos.longitude) % 360;
          const finalDiff = diffDeg > 180 ? 360 - diffDeg : diffDeg;
          if (finalDiff <= 8.0) {
            const isBenefic = ["太阳", "太阴", "木星", "金星", "水星", "紫气"].includes(starName);
            score += isBenefic ? 12 : -15;
            signals.push(`【星月同度】流月太阴与本命 [${starName}] 精准相合（交角 ${finalDiff.toFixed(1)}°），引动其本原吉凶。`);
          }
        }
      }
    }

    // Final Grade assignment
    let grade: "大吉" | "吉" | "平" | "吉凶参半" | "小凶" | "凶" = "平";
    if (score >= 82) grade = "大吉";
    else if (score >= 70) grade = "吉";
    else if (score >= 52) grade = "平";
    else if (score >= 40) grade = "吉凶参半";
    else if (score >= 28) grade = "小凶";
    else grade = "凶";

    let critique = "";
    if (signals.length > 0) {
      critique = signals.join(" ");
    } else {
      critique = `流月太阴躔于 [${mansionName}]，气机平稳。岁限平顺过渡，宜持平以待。`;
    }

    months.push({
      monthNo,
      monthLabel: label,
      branch: mBranch,
      transitMoonDeg: Number(transitMoonDeg.toFixed(3)),
      mansionName,
      grade,
      critique
    });
  }

  return {
    year: targetYear,
    yearBranch,
    months,
    ephemerisSource: {
      provider: "ephemeris_npm_or_analytical_fallback",
      precisionGrade: "medium",
      fallbackPossible: true,
      warning: "非 Swiss Ephemeris，流月仅作趋势参考"
    }
  };
}
