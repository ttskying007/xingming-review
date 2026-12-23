/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * UISettingsPanel — 全局显示设置面板（全局字体缩放 + 强调色调节）
 *
 * 提供：字号滑杆（0.9-1.3 步进 0.05，带预览文字）、强调色预设色板 + 自定义 hex、
 * 重置恢复默认。变更即保存 localStorage 并广播 UI_SETTINGS_CHANGE_EVENT，
 * 经 useUISettings 应用到 <html> CSS 变量（--accent / font-size），全局即时生效。
 * 主题切换（深色/浅色/高对比）由宿主（TopBar 主题按钮）沿用既有 useThemeMode 体系。
 */

import React from "react";
import { Type, Palette, RotateCcw } from "lucide-react";
import { useUISettings } from "../../hooks/useUISettings.ts";
import {
  ACCENT_PRESETS,
  BASE_FONT_RANGE,
  BASE_FONT_STEP,
  DEFAULT_UI_SETTINGS,
} from "../../services/ui_settings.ts";

const ROW: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 8,
  marginBottom: 6,
};

const LABEL: React.CSSProperties = {
  width: 56,
  fontSize: 11,
  color: "#94a3b8",
  flexShrink: 0,
};

/** 面板容器：供设置抽屉等宿主通过 <UISettingsPanel /> 直接挂载 */
export default function UISettingsPanel(): React.JSX.Element {
  const { settings, updateSettings, resetSettings } = useUISettings();

  const isDefault =
    settings.baseFontSize === DEFAULT_UI_SETTINGS.baseFontSize &&
    settings.accentColor === DEFAULT_UI_SETTINGS.accentColor;

  return (
    <div className="glass-card rounded-xl p-3">
      <p className="text-xs font-medium text-slate-400 mb-2 flex items-center gap-1.5">
        <Palette className="w-3.5 h-3.5 text-amber-400" /> 显示设置（全局字体 / 强调色）
      </p>

      {/* 全局字号 */}
      <div style={ROW}>
        <span style={LABEL}>
          <Type className="w-3 h-3 inline-block mr-1" />字号
        </span>
        <input
          aria-label="全局字号"
          type="range"
          min={BASE_FONT_RANGE[0]}
          max={BASE_FONT_RANGE[1]}
          step={BASE_FONT_STEP}
          value={settings.baseFontSize}
          onChange={(e) => updateSettings({ baseFontSize: Number(e.target.value) })}
          className="flex-1 accent-[var(--accent)]"
        />
        <span className="text-[11px] font-mono text-slate-400 w-10 text-right">
          {settings.baseFontSize.toFixed(2)}×
        </span>
      </div>
      <p
        className="text-[11px] text-slate-300 mb-3 px-1 leading-relaxed"
        style={{ fontSize: `${Math.round(settings.baseFontSize * 11)}px` }}
      >
        星命易学 · 全局字号预览：天垂象，见吉凶，圣人则之。
      </p>

      {/* 强调色 */}
      <div style={ROW}>
        <span style={LABEL}>强调色</span>
        <div className="flex flex-wrap gap-1.5">
          {ACCENT_PRESETS.map((p) => (
            <button
              key={p.color}
              title={p.name}
              aria-label={`强调色 ${p.name}`}
              onClick={() => updateSettings({ accentColor: p.color })}
              className={`w-5 h-5 rounded-full transition-transform hover:scale-110 ${
                settings.accentColor.toLowerCase() === p.color ? "ring-2 ring-white/70 ring-offset-1 ring-offset-[#0f0f23]" : ""
              }`}
              style={{ backgroundColor: p.color }}
            />
          ))}
          <label
            className="relative w-5 h-5 rounded-full border border-slate-600 cursor-pointer overflow-hidden"
            title="自定义颜色"
          >
            <input
              type="color"
              aria-label="自定义强调色"
              value={settings.accentColor}
              onChange={(e) => updateSettings({ accentColor: e.target.value })}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
            <span className="absolute inset-0 flex items-center justify-center text-[11px] text-slate-300">+</span>
          </label>
        </div>
        <span className="ml-auto text-[10px] font-mono text-slate-500">{settings.accentColor}</span>
      </div>

      {/* 预览 */}
      <div className="flex items-center gap-2 mt-1 mb-2 px-1">
        <span className="text-[11px] text-slate-400" style={{ color: "var(--accent, #d97706)" }}>
          ● 强调色预览
        </span>
        <span className="w-px h-3 bg-slate-700" />
        <button
          className="text-[10px] px-2 py-0.5 rounded border border-slate-600 text-slate-300"
          style={{ borderColor: "var(--accent, #d97706)", color: "var(--accent, #d97706)" }}
        >
          按钮预览
        </button>
      </div>

      {!isDefault && (
        <button
          onClick={resetSettings}
          className="w-full mt-1 px-2 py-1.5 rounded-lg text-[10px] text-slate-400 border border-slate-700 hover:text-slate-200 hover:border-slate-500 transition-colors flex items-center justify-center gap-1"
        >
          <RotateCcw className="w-3 h-3" /> 恢复默认（字号 1.00× · 琥珀金 #d97706）
        </button>
      )}
      {settings.accentColor.toLowerCase() !== DEFAULT_UI_SETTINGS.accentColor && (
        <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed px-1">
          提示：自定义强调色会覆盖浅色/高对比主题的强调色（内联样式优先于主题类规则）。
        </p>
      )}
    </div>
  );
}
