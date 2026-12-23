/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 铁板神数引擎 Runner
 */

import { perfStart, perfEnd } from "../utils/perf_logger.ts";
import logger from "../../utils/logger.ts";
import { calculateTiebanWithKinship } from "../tieban/index.ts";
import type { BaziChart } from "../bazi/bazi_engine.ts";
import type { KnownKinship } from "../tieban/tieban_engine.ts";

export interface TiebanRunnerResult {
  tiebanResult?: ReturnType<typeof calculateTiebanWithKinship>;
  timing: number;
}

export function runTieban(
  baziChart: BaziChart | undefined,
  birthDate: Date,
  extraBirthData?: { knownKinship?: KnownKinship; useTraditionalBaguaJiaze?: boolean; gender?: "male" | "female" },
  lunar?: { month: number; day: number; isLeap?: boolean },
): TiebanRunnerResult {
  const start = performance.now();
  let tiebanResult: ReturnType<typeof calculateTiebanWithKinship> | undefined;

  perfStart("[perf] 铁板神数");
  try {
    if (baziChart) {
      tiebanResult = calculateTiebanWithKinship(baziChart, {
        knownKinship: extraBirthData?.knownKinship,
        useTraditionalBaguaJiaze: extraBirthData?.useTraditionalBaguaJiaze,
        birthYear: birthDate.getFullYear(),
        gender: extraBirthData?.gender,
        // B214：农历月日透传 → 天四声·字母·条文流年通道
        lunarMonth: lunar?.month,
        isLeapMonth: lunar?.isLeap,
        lunarDay: lunar?.day,
      });
    }
  } catch (err) {
    logger.warn("runner:tieban", "铁板神数引擎调用失败，已跳过：", err);
  }
  perfEnd("[perf] 铁板神数");

  return { tiebanResult, timing: performance.now() - start };
}
