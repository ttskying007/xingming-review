/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 出生信息全局状态管理 — Zustand Store
 * 替代 App.tsx 中通过 props 层层传递出生数据
 */

import { create } from 'zustand';

export interface BirthInputState {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  gender: 'male' | 'female';
  longitude: number;
  latitude: number;
  city: string;
  // actions
  setBirthData: (data: Partial<Omit<BirthInputState, 'setBirthData' | 'reset'>>) => void;
  reset: () => void;
}

const DEFAULTS = {
  year: new Date().getFullYear(),
  month: 1,
  day: 1,
  hour: 12,
  minute: 0,
  gender: 'male' as const,
  longitude: 116.4,
  latitude: 39.9,
  city: '北京',
};

export const useBirthInputStore = create<BirthInputState>((set) => ({
  ...DEFAULTS,
  setBirthData: (data) => set(data),
  reset: () => set(DEFAULTS),
}));
