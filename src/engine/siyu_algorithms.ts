/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { SiyuAlgorithmVal } from "./types.ts";
import { SiyuAlgorithmEngine, SiyuPosition } from "./siyu_algorithm_engine.ts";

export interface SiyuAstrometry {
  name: string;
  meanLongitude: number;
  correctedLongitude: number;
  speed: number;
}

export function calculateSiyu(
  jd: number, 
  algorithm: SiyuAlgorithmVal,
  overrides?: {
    ziqi?: SiyuAlgorithmVal;
    yuebo?: SiyuAlgorithmVal;
    rahu?: SiyuAlgorithmVal;
    ketu?: SiyuAlgorithmVal;
  }
): Record<string, SiyuAstrometry> {
  const result = SiyuAlgorithmEngine.calculateAll(jd, algorithm, overrides);
  return {
    "罗睺": {
      name: "罗睺",
      meanLongitude: result["罗睺"].meanLongitude,
      correctedLongitude: result["罗睺"].correctedLongitude,
      speed: result["罗睺"].speed
    },
    "计都": {
      name: "计都",
      meanLongitude: result["计都"].meanLongitude,
      correctedLongitude: result["计都"].correctedLongitude,
      speed: result["计都"].speed
    },
    "紫气": {
      name: "紫气",
      meanLongitude: result["紫气"].meanLongitude,
      correctedLongitude: result["紫气"].correctedLongitude,
      speed: result["紫气"].speed
    },
    "月孛": {
      name: "月孛",
      meanLongitude: result["月孛"].meanLongitude,
      correctedLongitude: result["月孛"].correctedLongitude,
      speed: result["月孛"].speed
    }
  };
}
