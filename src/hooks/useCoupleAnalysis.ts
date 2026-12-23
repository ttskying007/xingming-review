/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import type { FullXMSYReport, RealityContext } from "../engine/types.ts";
import type { SavedChart } from "./useSavedCharts.ts";
// B2970：processor 动态化（同 useAnalysis——首屏 eager 断链，合盘触发时才加载引擎主图）
// B2970：条文 preload 与 couple_engine 动态化（首屏 eager 断链，同 useAnalysis）
import logger from "../utils/logger";
import { buildCurrentRawInput } from "./couple_current_raw.ts";   // B5094：当前命盘取报告入参，不取输入框现值

export interface CoupleAnalysisParams {
  report: FullXMSYReport | null;
  savedCharts: SavedChart[];
  birthDate: string;
  birthTime: string;
  customLng: number;
  customLat: number;
  timeZone: string;
  gender: string;
  maritalStatus: string;
  kidsCount: number;
  pregnancyLossRisk: boolean;
  priorLossYearsText: string;
  biochemicalYearsText: string;
  careerSector: string;
}

export interface CoupleAnalysisState {
  maleChartId: string;
  setMaleChartId: React.Dispatch<React.SetStateAction<string>>;
  femaleChartId: string;
  setFemaleChartId: React.Dispatch<React.SetStateAction<string>>;
  coupleResult: any;
  setCoupleResult: React.Dispatch<React.SetStateAction<any>>;
  isCalculatingCouple: boolean;
  setIsCalculatingCouple: React.Dispatch<React.SetStateAction<boolean>>;
}

export function useCoupleAnalysis(params: CoupleAnalysisParams): CoupleAnalysisState {
  const [maleChartId, setMaleChartId] = useState<string>("current");
  const [femaleChartId, setFemaleChartId] = useState<string>("current");
  const [coupleResult, setCoupleResult] = useState<any>(null);
  const [isCalculatingCouple, setIsCalculatingCouple] = useState<boolean>(false);

  /** 安全解析时区为UTC偏移小时数，支持数值、±HH:MM、IANA格式 */
  const parseTimezoneOffset = (tz: string | number | undefined): number => {
    if (tz === undefined || tz === null || tz === "") return 0;
    const num = Number(tz);
    if (!isNaN(num)) return num;
    const str = String(tz);
    // ±HH:MM 格式（如 "+08:00", "-05:30"）
    const m = str.match(/^([+-]?)(\d{1,2}):?(\d{2})$/);
    if (m) {
      const sign = m[1] === "-" ? -1 : 1;
      return sign * (parseInt(m[2]) + parseInt(m[3]) / 60);
    }
    // IANA 格式（如 "Asia/Shanghai"）→ 利用 Intl API 提取偏移
    try {
      const now = new Date();
      const fmt = new Intl.DateTimeFormat("en-US", {
        timeZone: str,
        timeZoneName: "shortOffset",
      });
      const parts = fmt.formatToParts(now);
      const tzPart = parts.find((p) => p.type === "timeZoneName");
      if (tzPart) {
        const offMatch = tzPart.value.match(/GMT([+-]?\d+(?::\d{2})?)/);
        if (offMatch) {
          const offStr = offMatch[1];
          const colonIdx = offStr.indexOf(":");
          if (colonIdx > -1) {
            const h = parseInt(offStr.slice(0, colonIdx));
            const min = parseInt(offStr.slice(colonIdx + 1));
            return (h >= 0 ? 1 : -1) * (Math.abs(h) + min / 60);
          }
          return parseFloat(offStr);
        }
      }
    } catch { /* IANA解析失败则回退 */ }
    return 0;
  };

  useEffect(() => {
    const currentReality: RealityContext = {
      maritalStatus: params.maritalStatus as RealityContext['maritalStatus'],
      kidsCount: Number(params.kidsCount),
      pregnancyLossRisk: params.pregnancyLossRisk,
      priorLossYears: params.priorLossYearsText.split(",").map(s => s.trim()).filter(s => s).map(Number),
      biochemicalYears: params.biochemicalYearsText.split(",").map(s => s.trim()).filter(s => s).map(Number),
      careerSector: params.careerSector,
    };

    const getRawDataHelper = (id: string, activeReport: FullXMSYReport | null) => {
      if (id === "current" || !id) {
        /**
         * B5094 —— **用报告自己的入参**，不要用输入框现值。
         * 旧写法取 `params.birthDate/birthTime/customLng/customLat`（输入框现值）：
         * 用户改了出生日期还没重新排盘时，合盘会按「新日期 + 旧报告」算（不同源）；
         * 而这些现值又不在 deps 里 ⇒ 改了也不重算。把它们加进 deps 更糟：
         * 出生日期逐字输入，每敲一个字符就要重跑两次 `compileFullReport`。
         * 改用 `report.inputData` 后，deps 里已有的 `params.report` 就是充分条件。
         */
        return buildCurrentRawInput(activeReport, {
          tzHours: parseTimezoneOffset(params.timeZone),
          gender: params.gender,
        });
      }
      const saved = params.savedCharts.find(sc => sc.id === id);
      if (saved && saved.report) {
        return {
          birthDateTime: `${saved.birthDate}T${saved.birthTime}:00`,
          longitude: Number(saved.customLng),
          latitude: Number(saved.customLat),
          tz: parseTimezoneOffset(saved.timeZone),
          gender: saved.gender,
        };
      }
      return null;
    };

    const maleRaw = getRawDataHelper(maleChartId, params.report);
    const femaleRaw = getRawDataHelper(femaleChartId, params.report);

    if (maleRaw && femaleRaw && !isCalculatingCouple) {
      setIsCalculatingCouple(true);
      // 直接调用引擎（非 API）—— async setTimeout 回调，先懒加载条文再计算
      setTimeout(async () => {
        try {
          // 懒加载条文大文件 + 合盘引擎（B2970 动态 import：首屏 eager 断链）
          const [{ preloadTiebanClauses }, { preloadShaoziClauses }, { analyzeCoupleSynergy }] = await Promise.all([
            import("../engine/tieban/tieban_clause_index.ts"),
            import("../engine/shaozi/shaozi_clause_index.ts"),
            import("../engine/couple_engine.ts"),
          ]);
          await Promise.all([preloadTiebanClauses(), preloadShaoziClauses()]);
          // B2970：合盘触发时才加载引擎主图（首屏 eager 断链）
          const { compileFullReport } = await import("../engine/processor.ts");
          const defaultReality: RealityContext = { maritalStatus: '未婚', kidsCount: 0, pregnancyLossRisk: false, priorLossYears: [], biochemicalYears: [], careerSector: '' };
          const maleReality = maleChartId === 'current' ? currentReality : defaultReality;
          const femaleReality = femaleChartId === 'current' ? currentReality : defaultReality;
          const maleReport = compileFullReport(
            maleRaw.birthDateTime, maleRaw.longitude, maleRaw.latitude,
            { sourceEdition: "XMSY_V1_GUJI", siyuAlgorithm: "GEOCENTRIC_CORRECTED", mansionSystem: "CLASSICAL_LIMIT", dayNightPrecision: true },
            typeof maleRaw.tz === 'number' ? `Etc/GMT${maleRaw.tz > 0 ? '-' : '+'}${Math.abs(maleRaw.tz)}` : 'Asia/Shanghai',
            maleRaw.gender || '男',
            maleReality.maritalStatus,
            maleReality,
          );
          const femaleReport = compileFullReport(
            femaleRaw.birthDateTime, femaleRaw.longitude, femaleRaw.latitude,
            { sourceEdition: "XMSY_V1_GUJI", siyuAlgorithm: "GEOCENTRIC_CORRECTED", mansionSystem: "CLASSICAL_LIMIT", dayNightPrecision: true },
            typeof femaleRaw.tz === 'number' ? `Etc/GMT${femaleRaw.tz > 0 ? '-' : '+'}${Math.abs(femaleRaw.tz)}` : 'Asia/Shanghai',
            femaleRaw.gender || '女',
            femaleReality.maritalStatus,
            femaleReality,
          );
          const synergy = analyzeCoupleSynergy(maleReport, femaleReport, maleReality, femaleReality);
          setCoupleResult(synergy);
        } catch (err) {
          logger.error("couple",err);
          setCoupleResult(null);
        } finally {
          setIsCalculatingCouple(false);
        }
      }, 0);
    } else if (!maleRaw || !femaleRaw) {
      setCoupleResult(null);
    }
    /**
     * B5094b —— `isCalculatingCouple` **故意不列进 deps**：
     * 它在 effect 尾部被 `setIsCalculatingCouple(false)` 翻回去 ⇒ 进了 deps 就会
     * false→true→false 反复重跑本 effect（体内只靠 `!isCalculatingCouple` 拦截）
     * ⇒ **重算死循环**（每次重跑两次 compileFullReport）。
     *
     * `exhaustive-deps` 的报点在这一行（依赖数组），所以豁免必须紧贴它 ——
     * 写在 `useEffect(` 之前会变成"未被使用的豁免"（B5083/B5093 同族）。
     */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    maleChartId,
    femaleChartId,
    params.report,
    // B5094：`inputData` 里没有的两项仍是活值；它们是**下拉选择**，放进 deps 不会造成逐字重算
    params.timeZone,
    params.gender,
    params.savedCharts,
    params.maritalStatus,
    params.kidsCount,
    params.pregnancyLossRisk,
    params.priorLossYearsText,
    params.biochemicalYearsText,
    params.careerSector,
    // ↑ B5094：`timeZone` / `gender` 是下拉（非逐字输入），进 deps 代价可忽略
  ]);

  return {
    maleChartId, setMaleChartId,
    femaleChartId, setFemaleChartId,
    coupleResult, setCoupleResult,
    isCalculatingCouple, setIsCalculatingCouple,
  };
}
