/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * useTimeFlowSelector — 时间粒度切换 Hook
 *
 * 管理大限→流年→流月→流日→流时的多层级时间选择状态，
 * 切换父级时自动重置子级选择。
 */

import { useState, useCallback } from "react";

/** 时间粒度层级 */
export type TimeGranularity = "dayun" | "liunian" | "liuyue" | "liuri" | "liushi";

/** 时间流状态 */
export interface TimeFlowState {
  /** 当前选中的时间粒度层级 */
  granularity: TimeGranularity;
  /** 选中的大限索引（0-based） */
  selectedDayunIndex: number | null;
  /** 选中的流年（公历年份） */
  selectedYear: number | null;
  /** 选中的农历月份（1-12） */
  selectedMonth: number | null;
  /** 选中的农历日（1-30） */
  selectedDay: number | null;
  /** 选中的时辰索引（0-11, 0=子时） */
  selectedHour: number | null;
}

const INITIAL_STATE: TimeFlowState = {
  granularity: "liunian",
  selectedDayunIndex: null,
  selectedYear: null,
  selectedMonth: null,
  selectedDay: null,
  selectedHour: null,
};

/** 粒度层级顺序（用于判断层级高低） */
const GRANULARITY_ORDER: TimeGranularity[] = ["dayun", "liunian", "liuyue", "liuri", "liushi"];

export function useTimeFlowSelector(initialState?: Partial<TimeFlowState>) {
  const [state, setState] = useState<TimeFlowState>({ ...INITIAL_STATE, ...initialState });

  /** 切换时间粒度层级，自动重置子级选择 */
  const setGranularity = useCallback((g: TimeGranularity) => {
    setState((prev) => {
      const gIdx = GRANULARITY_ORDER.indexOf(g);
      return {
        ...prev,
        granularity: g,
        // 重置比当前粒度更细的子级
        selectedDayunIndex: gIdx > GRANULARITY_ORDER.indexOf("dayun") ? prev.selectedDayunIndex : null,
        selectedYear: gIdx > GRANULARITY_ORDER.indexOf("liunian") ? prev.selectedYear : null,
        selectedMonth: gIdx > GRANULARITY_ORDER.indexOf("liuyue") ? prev.selectedMonth : null,
        selectedDay: gIdx > GRANULARITY_ORDER.indexOf("liuri") ? prev.selectedDay : null,
        selectedHour: gIdx > GRANULARITY_ORDER.indexOf("liushi") ? prev.selectedHour : null,
      };
    });
  }, []);

  /** 选择大限 */
  const selectDayun = useCallback((index: number | null) => {
    setState((prev) => ({
      ...prev,
      selectedDayunIndex: index,
      // 切换大限时重置流年及以下
      selectedYear: null,
      selectedMonth: null,
      selectedDay: null,
      selectedHour: null,
    }));
  }, []);

  /** 选择流年 */
  const selectYear = useCallback((year: number | null) => {
    setState((prev) => ({
      ...prev,
      selectedYear: year,
      selectedMonth: null,
      selectedDay: null,
      selectedHour: null,
    }));
  }, []);

  /** 选择流月 */
  const selectMonth = useCallback((month: number | null) => {
    setState((prev) => ({
      ...prev,
      selectedMonth: month,
      selectedDay: null,
      selectedHour: null,
    }));
  }, []);

  /** 选择流日 */
  const selectDay = useCallback((day: number | null) => {
    setState((prev) => ({
      ...prev,
      selectedDay: day,
      selectedHour: null,
    }));
  }, []);

  /** 选择流时 */
  const selectHour = useCallback((hour: number | null) => {
    setState((prev) => ({
      ...prev,
      selectedHour: hour,
    }));
  }, []);

  /** 重置所有选择 */
  const reset = useCallback(() => {
    setState(INITIAL_STATE);
  }, []);

  /** 是否处于某粒度或更细 */
  const isAtOrFiner = useCallback(
    (g: TimeGranularity) => GRANULARITY_ORDER.indexOf(state.granularity) >= GRANULARITY_ORDER.indexOf(g),
    [state.granularity],
  );

  return {
    ...state,
    setGranularity,
    selectDayun,
    selectYear,
    selectMonth,
    selectDay,
    selectHour,
    reset,
    isAtOrFiner,
  };
}
