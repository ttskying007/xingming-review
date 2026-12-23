/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 七政四余引擎 Runner：本命排盘（AstroChart 生成）
 */

import { perfStart, perfEnd } from "../utils/perf_logger.ts";
import { generateAstroChart } from "../processor_natal.ts";
import type { AstroChart, SystemVersionConfig } from "../types.ts";

export interface QizhengRunnerResult {
  chart: AstroChart;
  timing: number;
}

export function runQizheng(
  dateTimeStr: string,
  longitude: number,
  latitude: number,
  config: SystemVersionConfig,
  timeZone: string,
  gender: string,
  maritalStatus: string,
): QizhengRunnerResult {
  const start = performance.now();

  perfStart("[perf] 本命排盘");
  const chart = generateAstroChart(dateTimeStr, longitude, latitude, config, timeZone, gender, maritalStatus);
  perfEnd("[perf] 本命排盘");

  return { chart, timing: performance.now() - start };
}
