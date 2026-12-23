/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * processor_annual.ts — 年度流年星盘计算子引擎
 *
 * 从 processor.ts 提取：流年七政四余坐标、太岁地支、本命宫位命中。
 */

import {
  SystemVersionConfig,
  AstroChart,
  AnnualTransitChart,
} from "./types.ts";
import { MANSION_CONFIG } from "./mansion_config.ts";
import { BRANCHES, DEFAULT_LONGITUDE, DEFAULT_LATITUDE } from "./constants.ts";
import { getJulianDayFromUtc, calculateHighPrecisionOrbitalPositions } from "./astro_ephemeris.ts";
import { SiyuAlgorithmEngine } from "./siyu_algorithm_engine.ts";
import { locatePalaceAndMansion } from "./processor_natal.ts";

// ── 流年星盘 ──────────────────────────────────────────────────────────

export function calculateAnnualTransitChart(year: number, chart: AstroChart, config?: SystemVersionConfig): AnnualTransitChart {
  const midYearDate = new Date(Date.UTC(year, 6, 1, 12, 0, 0));
  const jd = getJulianDayFromUtc(midYearDate);
  const longitude = chart.longitude || DEFAULT_LONGITUDE;
  const latitude = chart.latitude || DEFAULT_LATITUDE;

  // 计算七政真实物理坐标
  // B3038：withSpeed=false 快路径（B1139 同款）——本函数产出的 AnnualTransitChart.transitStars
  // 全消费面（rule_executor malefic/benefic_in_domain、event_inference_engine 流曜引动、
  // annual_detailed_reading、domain_specific_engines、qizheng_liunian_engine）仅读
  // branchPalace/derivedHouseHit/mansionName/longitude，零 .speed/.isRetrograde 消费；
  // 逆行判定回退历表单时刻标记（B100 既有回退路径）。省去 t+1d 第二次 getAllPlanets，
  // 流年盘冷路径出站耗时减半（inferAnnualEvents yearRange 85 年×1 次/年）。
  const celestialPositions = calculateHighPrecisionOrbitalPositions(jd, longitude, latitude, { withSpeed: false });

  // 计算四余真实物理坐标
  // B951：算法口径三级回退——优先本命盘所记（chart.siyuAlgorithm，保证同盘一致），
  // 其次显式 config，最后全局默认 GEOCENTRIC_CORRECTED（与 processor_natal configDefaults 一致；
  // 原默认 PULSATING_EPHEMERIS 与本命默认不同 → 缺 config 时本命/流年算法静默不一致）。
  const siyuAlg = chart.siyuAlgorithm ?? config?.siyuAlgorithm ?? "GEOCENTRIC_CORRECTED";
  const rahu = SiyuAlgorithmEngine.calculateStar("罗睺", jd, siyuAlg);
  const ketu = SiyuAlgorithmEngine.calculateStar("计都", jd, siyuAlg);
  const ziqi = SiyuAlgorithmEngine.calculateStar("紫气", jd, siyuAlg);
  const yuebo = SiyuAlgorithmEngine.calculateStar("月孛", jd, siyuAlg);

  const transitStars: Record<string, {
    longitude: number;
    branchPalace: string;
    mansionName: string;
    derivedHouseHit?: string;
  }> = {};

  const mansionSystemVal = config?.mansionSystem || "CLASSICAL_LIMIT";
  const mansionList = MANSION_CONFIG[mansionSystemVal] || MANSION_CONFIG.CLASSICAL_LIMIT;

  const allStars: Record<string, { name: string; longitude: number; speed: number; isRetrograde: boolean }> = {
    ...celestialPositions,
    "罗睺": { name: "罗睺", longitude: rahu.correctedLongitude, speed: rahu.speed, isRetrograde: rahu.speed < 0 },
    "计都": { name: "计都", longitude: ketu.correctedLongitude, speed: ketu.speed, isRetrograde: ketu.speed < 0 },
    "紫气": { name: "紫气", longitude: ziqi.correctedLongitude, speed: ziqi.speed, isRetrograde: ziqi.speed < 0 },
    "月孛": { name: "月孛", longitude: yuebo.correctedLongitude, speed: yuebo.speed, isRetrograde: yuebo.speed < 0 }
  };

  for (const [starName, starPos] of Object.entries(allStars)) {
    const loc = locatePalaceAndMansion(starPos.longitude, mansionList, jd);

    // 计算该黄经落入本命十二宫的哪一宫
    let derivedHouseHit = "未知";
    for (const [palName, pal] of Object.entries(chart.palaces)) {
      const start = pal.startLongitude;
      const end = pal.endLongitude;
      let inPalace = false;
      if (start <= end) {
        inPalace = starPos.longitude >= start && starPos.longitude < end;
      } else {
        inPalace = starPos.longitude >= start || starPos.longitude < end;
      }
      if (inPalace) {
        derivedHouseHit = palName;
        break;
      }
    }

    transitStars[starName] = {
      longitude: Number(starPos.longitude.toFixed(2)),
      branchPalace: loc.palaceName,
      mansionName: loc.mansionName,
      derivedHouseHit
    };
  }

  const moonLoc = locatePalaceAndMansion(allStars["太阴"].longitude, mansionList, jd);
  const taiSuiBranch = BRANCHES[((year - 1984) % 12 + 12) % 12];

  return {
    year,
    taiSuiBranch,
    transitStars,
    transitMoon: {
      longitude: Number(allStars["太阴"].longitude.toFixed(2)),
      branchPalace: moonLoc.palaceName,
      mansionName: moonLoc.mansionName
    }
  };
}
