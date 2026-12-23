/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * TimeFlowSelector — 时间粒度切换控件
 *
 * 大限→流年→流月→流日→流时的多级时间粒度切换器，
 * 嵌入 LifecyclePanel 顶部，实现各层级的联动选择。
 */

import React from "react";
import { useTimeFlowSelector, type TimeGranularity } from "../../hooks/useTimeFlowSelector.ts";

/** 时辰标签 */
const SHICHEN_LABELS = [
  "子时(23-01)", "丑时(01-03)", "寅时(03-05)", "卯时(05-07)",
  "辰时(07-09)", "巳时(09-11)", "午时(11-13)", "未时(13-15)",
  "申时(15-17)", "酉时(17-19)", "戌时(19-21)", "亥时(21-23)",
];

/** 粒度按钮标签 */
const GRANULARITY_LABELS: Record<TimeGranularity, string> = {
  dayun: "大限",
  liunian: "流年",
  liuyue: "流月",
  liuri: "流日",
  liushi: "流时",
};

export interface TimeFlowSelectorProps {
  /** 大限列表（供下拉选择） */
  dayunList?: { label: string; index: number }[];
  /** 可选流年范围 */
  yearRange?: { start: number; end: number };
  /** 当前选中的时间流状态（由外部传入以支持受控模式） */
  hook: ReturnType<typeof useTimeFlowSelector>;
  /** 状态变化回调（可选，用于通知父组件） */
  onChange?: (state: ReturnType<typeof useTimeFlowSelector>) => void;
}

export default function TimeFlowSelector({ dayunList, yearRange, hook }: TimeFlowSelectorProps) {
  const {
    granularity,
    selectedDayunIndex,
    selectedYear,
    selectedMonth,
    selectedDay,
    selectedHour,
    setGranularity,
    selectDayun,
    selectYear,
    selectMonth,
    selectDay,
    selectHour,
    isAtOrFiner,
  } = hook;

  const years = yearRange
    ? Array.from({ length: yearRange.end - yearRange.start + 1 }, (_, i) => yearRange.start + i)
    : [];

  return (
    <div className="flex flex-col gap-2">
      {/* 粒度切换按钮组 */}
      <div className="flex items-center gap-1 flex-wrap">
        <span className="text-[10px] text-slate-500 mr-1 shrink-0">时间粒度：</span>
        {(Object.keys(GRANULARITY_LABELS) as TimeGranularity[]).map((g) => {
          const active = granularity === g;
          return (
            <button
              key={g}
              type="button"
              onClick={() => setGranularity(g)}
              className={`px-2 py-0.5 rounded text-[10px] font-mono border transition-colors cursor-pointer ${
                active
                  ? "bg-indigo-900/60 border-indigo-600/60 text-indigo-300 font-bold"
                  : "bg-slate-900/40 border-slate-800 text-slate-500 hover:text-slate-300 hover:border-slate-700"
              }`}
            >
              {GRANULARITY_LABELS[g]}
            </button>
          );
        })}
      </div>

      {/* 子级选择器 */}
      <div className="flex items-center gap-2 flex-wrap text-[10px]">
        {/* 大限选择 */}
        {isAtOrFiner("dayun") && dayunList && dayunList.length > 0 && (
          <SelectRow
            label="大限"
            value={selectedDayunIndex ?? ""}
            options={dayunList.map((d) => ({ value: d.index, label: d.label }))}
            onChange={(v) => selectDayun(v === "" ? null : Number(v))}
          />
        )}

        {/* 流年选择 */}
        {isAtOrFiner("liunian") && years.length > 0 && (
          <SelectRow
            label="流年"
            value={selectedYear ?? ""}
            options={years.map((y) => ({ value: y, label: `${y}年` }))}
            onChange={(v) => selectYear(v === "" ? null : Number(v))}
          />
        )}

        {/* 流月选择 */}
        {isAtOrFiner("liuyue") && (
          <SelectRow
            label="流月"
            value={selectedMonth ?? ""}
            options={Array.from({ length: 12 }, (_, i) => ({
              value: i + 1,
              label: `${i + 1}月`,
            }))}
            onChange={(v) => selectMonth(v === "" ? null : Number(v))}
          />
        )}

        {/* 流日选择 */}
        {isAtOrFiner("liuri") && (
          <SelectRow
            label="流日"
            value={selectedDay ?? ""}
            options={Array.from({ length: 30 }, (_, i) => ({
              value: i + 1,
              label: `${i + 1}日`,
            }))}
            onChange={(v) => selectDay(v === "" ? null : Number(v))}
          />
        )}

        {/* 流时选择 */}
        {isAtOrFiner("liushi") && (
          <SelectRow
            label="流时"
            value={selectedHour ?? ""}
            options={SHICHEN_LABELS.map((label, i) => ({ value: i, label }))}
            onChange={(v) => selectHour(v === "" ? null : Number(v))}
          />
        )}
      </div>
    </div>
  );
}

/** 内联下拉选择器 */
function SelectRow({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string | number;
  options: { value: number; label: string }[];
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex items-center gap-1">
      <span className="text-slate-500 shrink-0">{label}：</span>
      <select
        value={String(value)}
        onChange={(e) => onChange(e.target.value)}
        className="bg-slate-900 border border-slate-800 text-slate-300 rounded px-1.5 py-0.5 text-[10px] font-mono cursor-pointer focus:outline-none focus:border-indigo-700"
      >
        <option value="">—</option>
        {options.map((opt) => (
          <option key={opt.value} value={String(opt.value)}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}
