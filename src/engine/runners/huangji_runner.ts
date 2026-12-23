/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 皇极经世引擎 Runner：排盘 + 皇极×八字整合分析
 */

import { perfStart, perfEnd } from "../utils/perf_logger.ts";
import logger from "../../utils/logger.ts";
import { calculateHuangji } from "../huangji/index.ts";
import { integrateHuangjiAndBazi } from "../huangji/huangji_bazi_integration.ts";
import type { BaziScoring } from "../bazi/bazi_scoring.ts";

export interface HuangjiRunnerResult {
  huangjiResult?: ReturnType<typeof calculateHuangji>;
  huangjiBaziIntegration?: ReturnType<typeof integrateHuangjiAndBazi>;
  timing: number;
}

export function runHuangji(
  birthDate: Date,
  baziScoring?: BaziScoring,
): HuangjiRunnerResult {
  const start = performance.now();
  let huangjiResult: ReturnType<typeof calculateHuangji> | undefined;
  let huangjiBaziIntegration: ReturnType<typeof integrateHuangjiAndBazi> | undefined;

  perfStart("[perf] 皇极经世");
  try {
    const currentYear = new Date().getFullYear();
    logger.debug('runner:huangji', '[runner:huangji] birthDate:', birthDate.toISOString(), 'currentYear:', currentYear);
    huangjiResult = calculateHuangji(
      {
        year: birthDate.getFullYear(),
        month: birthDate.getMonth() + 1,
        day: birthDate.getDate(),
        hour: birthDate.getHours(),
      },
      currentYear,
    );
    logger.debug('runner:huangji', '[runner:huangji] 成功, matchedClauses:', huangjiResult?.matchedClauses?.length ?? 0);
  } catch (err) {
    console.error('[runner:huangji] 皇极经世引擎调用失败:', err);
    logger.warn("runner:huangji", "皇极经世引擎调用失败，已跳过：", err);
  }
  perfEnd("[perf] 皇极经世");

  // 皇极×八字整合分析
  try {
    if (huangjiResult && baziScoring) {
      huangjiBaziIntegration = integrateHuangjiAndBazi(huangjiResult, {
        baziScoring,
        currentAge: Math.max(0, new Date().getFullYear() - birthDate.getFullYear()),
        targetYear: new Date().getFullYear(),
      });
    }
  } catch (err) {
    logger.warn("runner:huangji", "皇极×八字整合分析引擎调用失败，已跳过：", err);
  }

  return { huangjiResult, huangjiBaziIntegration, timing: performance.now() - start };
}
