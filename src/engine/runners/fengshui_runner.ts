/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 风水引擎 Runner：调用阳宅/阴宅风水分析引擎，输出结构化报告
 */

import { analyzeYangHouse } from '../fengshui/yang/index';
import { degreeToMountain } from '../fengshui/yin/terrain';
import type { FengshuiReport, FengshuiSchool } from '../fengshui/types';

export interface FengshuiRunnerParams {
  /** 纬度（阴宅分析需要） */
  latitude?: number;
  /** 经度（阴宅分析需要） */
  longitude?: number;
  /** 坐山角度（0-360，北=0） */
  sittingDeg?: number;
  /** 朝向角度（0-360，北=0） */
  facingDeg?: number;
  /** 分析年份 */
  year?: number;
  /** 要分析的流派列表 */
  schools?: FengshuiSchool[];
  /** 楼层 */
  floor?: number;
  /** 入住年份 */
  moveInYear?: number;
  /** 宅主出生年 */
  ownerBirthYear?: number;
  /** 宅主性别 */
  gender?: 'male' | 'female';
}

export interface FengshuiRunnerResult {
  /** 阳宅风水报告（sittingDeg 有值时生成） */
  yangReport?: FengshuiReport;
  /** 阳宅分析错误信息 */
  yangError?: string;
  /** 阴宅分析状态：需要异步 DEM 数据，暂标记为 pending */
  yinPending?: boolean;
  /** 阴宅分析定位（lat/lng） */
  yinLocation?: { lat: number; lng: number };
  /** 阴宅分析错误信息 */
  yinError?: string;
  /** 本次调用耗时（毫秒） */
  timing: number;
}

export function runFengshui(params: FengshuiRunnerParams = {}): FengshuiRunnerResult {
  const start = performance.now();
  const result: FengshuiRunnerResult = { timing: 0 };

  // ── 阳宅分析（同步，不需要 DEM）────────────────────────────────
  if (params.sittingDeg !== undefined) {
    try {
      const sittingDeg = params.sittingDeg;
      const facingDeg = params.facingDeg ?? (sittingDeg + 180) % 360;
      const sitting = degreeToMountain(sittingDeg);
      const facing = degreeToMountain(facingDeg);

      result.yangReport = analyzeYangHouse({
        sitting,
        facing,
        sittingDegree: sittingDeg,
        schools: params.schools,
        floor: params.floor,
        moveInYear: params.moveInYear ?? params.year ?? new Date().getFullYear(),
        ownerBirthYear: params.ownerBirthYear,
        gender: params.gender,
      });
    } catch (e: unknown) {
      result.yangError = e instanceof Error ? e.message : String(e);
    }
  }

  // ── 阴宅分析（异步，需要 DEM 数据，Runner 层标记 pending）─────
  if (params.latitude !== undefined && params.longitude !== undefined) {
    try {
      // analyzeYinHouse 是 async 函数，需要同步外层单独调用。
      // 在 compileFullReport 同步流水线中先标记 pending，由 UI 层异步触发。
      result.yinPending = true;
      result.yinLocation = { lat: params.latitude, lng: params.longitude };
    } catch (e: unknown) {
      result.yinError = e instanceof Error ? e.message : String(e);
    }
  }

  result.timing = performance.now() - start;
  return result;
}
