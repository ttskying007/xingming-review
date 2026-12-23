/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 分析配置与结果全局状态管理 — Zustand Store
 * 管理 limitMode/ziweiMode 等分析配置，以及分析结果
 */

import { create } from 'zustand';

export interface AnalysisState {
  limitMode: string;
  ziweiMode: string;
  isAnalyzing: boolean;
  analysisProgress: number;
  result: any | null;
  cacheHit: boolean;
  // actions
  setLimitMode: (mode: string) => void;
  setZiweiMode: (mode: string) => void;
  setAnalyzing: (analyzing: boolean) => void;
  setProgress: (progress: number) => void;
  setResult: (result: any) => void;
  setCacheHit: (hit: boolean) => void;
}

export const useAnalysisStore = create<AnalysisState>((set) => ({
  limitMode: 'DONGWEI_DEGREE',
  ziweiMode: 'STANDARD',
  isAnalyzing: false,
  analysisProgress: 0,
  result: null,
  cacheHit: false,
  setLimitMode: (mode) => set({ limitMode: mode }),
  setZiweiMode: (mode) => set({ ziweiMode: mode }),
  setAnalyzing: (analyzing) => set({ isAnalyzing: analyzing }),
  setProgress: (progress) => set({ analysisProgress: progress }),
  setResult: (result) => set({ result, isAnalyzing: false }),
  setCacheHit: (hit) => set({ cacheHit: hit }),
}));
