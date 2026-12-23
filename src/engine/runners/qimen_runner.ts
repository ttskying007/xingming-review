/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 奇门遁甲引擎 Runner：调用 generateQimenChart 排盘并附加格局/用神分析
 */

import {
  generateQimenChart,
  detectQimenPatterns,
  analyzeYongshen,
} from '../qimen/qimen_engine';
import type { QimenChart, QimenInput } from '../qimen/qimen_engine';

export interface QimenRunnerParams {
  /** 公历年份 */
  year: number;
  /** 公历月份 1-12 */
  month: number;
  /** 公历日 1-31 */
  day: number;
  /** 小时 0-23 */
  hour: number;
  /** 节气（不传则自动计算） */
  solarTerm?: string;
  /** 起局类型，默认 "hour"（时家奇门） */
  type?: 'year' | 'month' | 'day' | 'hour';
  /** 问事类别（用神分析用），默认 "综合" */
  question?: string;
}

export interface QimenRunnerResult {
  /** 是否成功 */
  success: boolean;
  /** 奇门遁甲排盘主体 */
  chart?: QimenChart;
  /** 格局列表 */
  patterns?: ReturnType<typeof detectQimenPatterns>;
  /** 用神分析 */
  yongshen?: ReturnType<typeof analyzeYongshen>;
  /** 错误信息 */
  error?: string;
  /** 本次调用耗时（毫秒） */
  timing: number;
}

export function runQimen(params: QimenRunnerParams): QimenRunnerResult {
  const start = performance.now();
  try {
    const input: QimenInput = {
      year: params.year,
      month: params.month,
      day: params.day,
      hour: params.hour,
      solarTerm: params.solarTerm,
      type: params.type ?? 'hour',
    };

    const chart = generateQimenChart(input);
    const patterns = detectQimenPatterns(chart);
    const yongshen = analyzeYongshen(chart, params.question ?? '综合');

    return {
      success: true,
      chart,
      patterns,
      yongshen,
      timing: performance.now() - start,
    };
  } catch (e: unknown) {
    return {
      success: false,
      error: e instanceof Error ? e.message : String(e),
      timing: performance.now() - start,
    };
  }
}
