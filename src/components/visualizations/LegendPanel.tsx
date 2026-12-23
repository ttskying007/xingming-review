/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 全局图例面板 — 五行/十神/亮度颜色说明
 * 可复用于各面板底部
 */

import React, { useState } from "react";
import {
  WUXING_COLORS,
  SHISHEN_COLORS,
  BRIGHTNESS_COLORS,
  LUCK_COLORS,
} from "../../constants/colors.ts";
import { CATEGORY_DEFAULT_STYLES, FS_COLORS } from "../../engine/fengshui/annotation_schema";

/** 风水标注类别图例（V1.5：从 CATEGORY_DEFAULT_STYLES 提取，含新类别；X.1 PNG 导出复用） */
export const FENGSHUI_LEGEND_ITEMS: Record<string, string> = {
  "吉位": FS_COLORS.auspicious,
  "凶位": FS_COLORS.inauspicious,
  "龙脉": FS_COLORS.dragon,
  "砂体细类": CATEGORY_DEFAULT_STYLES["sand-type"].color,
  "五形水城": CATEGORY_DEFAULT_STYLES["water-form"].color,
  "吉凶热区": CATEGORY_DEFAULT_STYLES["heatmap"].color,
  "流日/时飞星": CATEGORY_DEFAULT_STYLES["day-star"].color,
  "阳宅六事": CATEGORY_DEFAULT_STYLES["liushi"].color,
  "冲煞": CATEGORY_DEFAULT_STYLES["chongsha"].color,
  "明堂": FS_COLORS.mingtang,
  "坐向轴线": FS_COLORS.axis,
};

/**
 * B4675 —— 阴宅 2D 新增图层的**导出用图例**（B4647 脊/谷带、B4648 洼地、B4644 桥梁）。
 * 为什么不并进 `FENGSHUI_LEGEND_ITEMS`：那份是阴阳宅共用（阳宅不画这几层），
 * 并进去会让阳宅导出图例出现"看不见的条目"。颜色与 TerrainMap 绘制侧**同值**。
 */
export const YIN2D_LEGEND_ITEMS: Record<string, string> = {
  山脊骨架: '#f59e0b',
  山谷骨架: '#22d3ee',
  洼地积水: '#1d4ed8',
  桥梁: '#67e8f9',
  /**
   * B4736 —— **"未检出/未定"占位也要进图例**：B4729–B4735 给罗城/朝案/龙格/出脉/官鬼禽曜/黄泉
   * 补了"为什么没有"的占位标记，但导出图的图例里没有对应条目 ⇒ 用户看到紫环/灰环不知是什么。
   * 颜色与绘制侧同值（罗城 #b085f5 / 朝案 #9C27B0 / 龙格与出脉 #94a3b8 / 官鬼 #C71585 / 黄泉 #FFB6C1）。
   */
  罗城未合: '#b085f5',
  朝案未检出: '#9C27B0',
  龙格或出脉未检出: '#94a3b8',
  官鬼禽曜未检出: '#C71585',
  黄泉不适用: '#FFB6C1',
  /**
   * B4771 —— 九星水法八方位（辅星翻卦）：颜色与绘制侧**同值**（`terrain_map_extra_layers.ts`：
   * auspicious `#22c55e` / inauspicious `#ef4444`）。吉凶两色分开列，避免“全部绿色”的误读。
   */
  九星水法吉方: '#22c55e',
  九星水法凶方: '#ef4444',
  /**
   * B4772 —— 随龙水 / 元辰水（《疑龙经》《平砂玉尺经》）：颜色与 `src/constants/colors.ts` 及绘制侧同值。
   */
  随龙水: '#87CEEB',
  元辰水: '#00BFFF',
};

// ── 图例区块 ──────────────────────────────────────────────

function LegendRow({ label, color }: { label: string; color: string }) {
  return (
    <span className="flex items-center gap-1">
      <span
        className="inline-block w-2.5 h-2.5 rounded-sm border border-white/10"
        style={{ backgroundColor: color }}
      />
      <span className="text-[11px] text-slate-400">{label}</span>
    </span>
  );
}

function LegendSection({
  title,
  items,
}: {
  title: string;
  items: Record<string, string>;
}) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[11px] font-bold text-slate-500">{title}</span>
      <div className="flex flex-wrap gap-x-3 gap-y-1">
        {Object.entries(items).map(([label, color]) => (
          <LegendRow key={label} label={label} color={color} />
        ))}
      </div>
    </div>
  );
}

// ── 主组件 ──────────────────────────────────────────────

export interface LegendPanelProps {
  /** 显示哪些图例（默认全部） */
  sections?: ("wuxing" | "shishen" | "brightness" | "luck" | "fengshui")[];
  /** 紧凑模式 */
  compact?: boolean;
  /** 可折叠（常驻标题栏，点击展开/收起） */
  collapsible?: boolean;
  /** P3：受控折叠（可选）。传入时折叠状态由父级接管，内部 state 失效 */
  collapsed?: boolean;
  /** P3：受控折叠回调（配合 collapsed 使用，父级持久化折叠状态） */
  onCollapseChange?: (v: boolean) => void;
  /** className 透传 */
  className?: string;
}

export default function LegendPanel({
  sections = ["wuxing", "shishen", "brightness"],
  compact = false,
  collapsible = false,
  collapsed,
  onCollapseChange,
  className = "",
}: LegendPanelProps) {
  // P3：受控折叠优先，非受控时退化为内部 state（行为不变）
  const [internalCollapsed, setInternalCollapsed] = useState(false);
  const isCollapsed = collapsed ?? internalCollapsed;
  const toggleCollapsed = () => {
    if (onCollapseChange) onCollapseChange(!isCollapsed);
    else setInternalCollapsed((c) => !c);
  };
  const allSections: Record<string, { title: string; items: Record<string, string> }> = {
    wuxing: { title: "五行颜色", items: WUXING_COLORS },
    shishen: { title: "十神颜色", items: SHISHEN_COLORS },
    brightness: { title: "亮度颜色（紫微）", items: BRIGHTNESS_COLORS },
    luck: { title: "吉凶颜色", items: LUCK_COLORS },
    fengshui: { title: "风水标注类别", items: FENGSHUI_LEGEND_ITEMS },
  };

  const visibleSections = sections
    .map((s) => allSections[s])
    .filter(Boolean);

  if (visibleSections.length === 0) return null;

  return (
    <div
      className={`rounded-lg border border-white/5 bg-[#0d0d1a]/60 ${compact ? "p-2" : "p-3"} ${className}`}
    >
      {collapsible && (
        <button
          type="button"
          onClick={toggleCollapsed}
          className="flex items-center gap-1 text-[10px] text-slate-400 hover:text-slate-200 mb-1"
        >
          <span>{isCollapsed ? "▸" : "▾"}</span>
          <span>图例</span>
        </button>
      )}
      {!(collapsible && isCollapsed) && (
        <div className={`flex ${compact ? "flex-col" : "flex-wrap"} gap-3`}>
          {visibleSections.map((sec) => (
            <LegendSection key={sec.title} title={sec.title} items={sec.items} />
          ))}
        </div>
      )}
    </div>
  );
}
