/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Boundary Sensitivity Engine (命盘境界转换与宿界跳跃检测引擎)
 * Automatically simulates +/- 15-minute birth time variations (at +/- 5, +/- 10, +/- 15 min increments),
 * checks for Ming Palace / Mansion boundary shifts, and calculates the resulting chart_stability_score.
 */

import { AstroChart, CompatibilityAnalysis, SystemVersionConfig } from "./types.ts";

export class BoundarySensitivityEngine {
  /**
   * Safe local ISO date adder to prevent "Z" trailing milliseconds and NaN parser issues
   */
  private static addMinutesToLocalIso(localIso: string, minutes: number): string {
    const [datePart, timePart = "00:00:00"] = localIso.replace(" ", "T").split("T");
    const [y, m, d] = datePart.split("-").map(Number);
    const [hh, mm, ss] = timePart.split(":").map((v) => {
      const clean = v.replace(/[^0-9.]/g, "");
      return Number(clean);
    });

    const temp = new Date(Date.UTC(y, m - 1, d, hh, mm, Math.floor(ss || 0), 0));
    temp.setUTCMinutes(temp.getUTCMinutes() + minutes);

    const yy = temp.getUTCFullYear();
    const mo = String(temp.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(temp.getUTCDate()).padStart(2, "0");
    const h = String(temp.getUTCHours()).padStart(2, "0");
    const mi = String(temp.getUTCMinutes()).padStart(2, "0");
    const se = String(temp.getUTCSeconds()).padStart(2, "0");

    return `${yy}-${mo}-${dd}T${h}:${mi}:${se}`;
  }

  /**
   * Simulates planetary state and palace boundaries over various time increments
   * to determine overall chart stability and specify which boundary shifts occur.
   */
  public static calculateStability(
    dateTimeStr: string,
    longitude: number,
    latitude: number,
    config: SystemVersionConfig,
    generateChartFn: (
      dt: string,
      lng: number,
      lat: number,
      conf: SystemVersionConfig,
      tz: string,
      g: string,
      m: string
    ) => AstroChart,
    timeZone: string = "Asia/Shanghai",
    gender: string = "男",
    maritalStatus: string = "未婚"
  ): CompatibilityAnalysis & {
    detailShifts: string[];
    nearestPalaceBoundaryMinutes: number;
    nearestMansionBoundaryMinutes: number;
  } {
    const originalChart = generateChartFn(dateTimeStr, longitude, latitude, config, timeZone, gender, maritalStatus);
    const dObj = new Date(dateTimeStr);
    
    if (isNaN(dObj.getTime())) {
      return {
        stabilityScore: 100,
        instabilityFactors: [],
        detailShifts: [],
        nearestPalaceBoundaryMinutes: 15,
        nearestMansionBoundaryMinutes: 15
      };
    }

    let score = 100;
    const instabilityFactors: string[] = [];
    const detailShifts: string[] = [];

    // Increments to simulate (in order to test gradual shifts)
    const increments = [-15, -10, -5, 5, 10, 15];
    let nearestPalaceShift = 999;
    let nearestMansionShift = 999;

    let shiftMingGong = false;
    let shiftMingDu = false;
    let shiftShenGong = false;
    let shiftShenDu = false;

    // Batch pre-compute all offset charts (leverages astro_ephemeris LRU cache
    // since nearby JD values share expensive Moshier/analytical computations).
    // Structured as a map() to enable future async parallelization via Promise.all
    // when the calling context supports it.
    const offsetCharts = increments.map(mins => ({
      offset: mins,
      chart: generateChartFn(
        this.addMinutesToLocalIso(dateTimeStr, mins),
        longitude, latitude, config, timeZone, gender, maritalStatus
      )
    }));

    for (const { offset: mins, chart: simChart } of offsetCharts) {
      if (simChart.mingGongName !== originalChart.mingGongName) {
        shiftMingGong = true;
        nearestPalaceShift = Math.min(nearestPalaceShift, Math.abs(mins));
        detailShifts.push(`在偏离 [${mins > 0 ? "+" : ""}${mins}分钟] 时，命宫发生转移: ${originalChart.mingGongName}宫 ➔ ${simChart.mingGongName}宫`);
      }

      if (simChart.mingDuName !== originalChart.mingDuName) {
        shiftMingDu = true;
        nearestMansionShift = Math.min(nearestMansionShift, Math.abs(mins));
        detailShifts.push(`在偏离 [${mins > 0 ? "+" : ""}${mins}分钟] 时，本命度发生宿界跳跃: ${originalChart.mingDuName} ➔ ${simChart.mingDuName}`);
      }

      if (simChart.shenGongName !== originalChart.shenGongName) {
        shiftShenGong = true;
        nearestPalaceShift = Math.min(nearestPalaceShift, Math.abs(mins));
        detailShifts.push(`在偏离 [${mins > 0 ? "+" : ""}${mins}分钟] 时，太阴行度跃出太阴之身宫: ${originalChart.shenGongName}宫 ➔ ${simChart.shenGongName}宫`);
      }

      // Check Moon position mansion boundary shifts
      const oMoonMansion = originalChart.stars["太阴"]?.mansionName;
      const sMoonMansion = simChart.stars["太阴"]?.mansionName;
      if (oMoonMansion && sMoonMansion && oMoonMansion !== sMoonMansion) {
        shiftShenDu = true;
        nearestMansionShift = Math.min(nearestMansionShift, Math.abs(mins));
        detailShifts.push(`在偏离 [${mins > 0 ? "+" : ""}${mins}分钟] 时，身宿（太阴躔宿）转移: ${oMoonMansion} ➔ ${sMoonMansion}`);
      }
    }

    // Deduct scores dynamically based on the shift proximity
    if (shiftMingGong) {
      const penalty = nearestPalaceShift <= 5 ? 35 : (nearestPalaceShift <= 10 ? 25 : 15);
      score -= penalty;
      instabilityFactors.push(`命宫极度敏感：出生时间正负15分钟内命宫发生转移（最近偏心在 ${nearestPalaceShift} 分钟内），时辰差池将导致颠覆性断语偏离。`);
    }

    if (shiftMingDu) {
      const penalty = nearestMansionShift <= 5 ? 25 : (nearestMansionShift <= 10 ? 15 : 10);
      score -= penalty;
      instabilityFactors.push(`命度越界敏感：在正负15分钟内（最近偏心 ${nearestMansionShift} 分钟内）命度星君发生跃变，影响主曜属性论断。`);
    }

    if (shiftShenGong) {
      const penalty = nearestPalaceShift <= 5 ? 20 : 10;
      score -= penalty;
      instabilityFactors.push(`身宫漂移：太阴越过十二宫边界使得身宫漂移，会改变用事格局的体用呼应关系。`);
    }

    if (shiftShenDu) {
      const penalty = nearestMansionShift <= 5 ? 15 : 10;
      score -= penalty;
      instabilityFactors.push(`身宿转移：太阴宿界转躔发生于 +/- 15分钟变异区间内（${nearestMansionShift}分钟），可能引起对限运期发生的微调。`);
    }

    score = Math.max(10, Math.min(100, score));

    return {
      stabilityScore: score,
      instabilityFactors,
      detailShifts: Array.from(new Set(detailShifts)),
      nearestPalaceBoundaryMinutes: nearestPalaceShift === 999 ? 15 : nearestPalaceShift,
      nearestMansionBoundaryMinutes: nearestMansionShift === 999 ? 15 : nearestMansionShift
    };
  }
}
