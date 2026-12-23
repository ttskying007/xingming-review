/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * GraphStylePanel — 图形样式手工调整面板
 *
 * 提供图表/地图标注的全局样式调整：字号、线色、线宽、背景。
 * 变更即保存到 localStorage（GRAPH_STYLE_STORAGE_KEY）并派发
 * GRAPH_STYLE_CHANGE_EVENT，各图表组件（八字五行图、风水板块）监听后
 * 重读配置即时生效。与组5 样式面板共用同一套配置与面板模式。
 */

import React, { useState } from "react";
import {
  DEFAULT_GRAPH_STYLE,
  FONT_SIZE_RANGE,
  LINE_WIDTH_RANGE,
  loadGraphStyle,
  resolveGraphStyle,
  saveGraphStyle,
  notifyGraphStyleChange,
  type GraphStyleConfig,
} from "../../engine/graph_style.ts";

const ROW: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 8,
  marginBottom: 6,
};

const LABEL: React.CSSProperties = {
  width: 42,
  fontSize: 11,
  color: "#94a3b8",
  flexShrink: 0,
};

const BOX: React.CSSProperties = {
  border: "1px solid rgba(96,165,250,0.25)",
  borderRadius: 6,
  padding: "8px 10px",
  background: "rgba(13,13,26,0.6)",
  marginBottom: 4,
};

/** 面板容器：供 Tab 页/抽屉等宿主通过 <GraphStylePanel /> 直接挂载 */
export default function GraphStylePanel(): React.JSX.Element {
  const [cfg, setCfg] = useState<GraphStyleConfig>(() => loadGraphStyle());

  /** 变更：合并补丁 → 保存 → 广播（图表组件监听后重读） */
  const applyPatch = (patch: Partial<GraphStyleConfig>) => {
    const next = resolveGraphStyle({ ...cfg, ...patch });
    setCfg(next);
    saveGraphStyle(next);
    notifyGraphStyleChange();
  };

  const reset = () => {
    setCfg({ ...DEFAULT_GRAPH_STYLE });
    saveGraphStyle(DEFAULT_GRAPH_STYLE);
    notifyGraphStyleChange();
  };

  return (
    <div style={{ minWidth: 230, maxWidth: 320, fontSize: 12 }}>
      <div style={{ fontSize: 12, fontWeight: 600, color: "#e2e8f0", marginBottom: 8 }}>
        图形样式
      </div>
      <div style={BOX}>
        <div style={ROW}>
          <span style={LABEL}>字号</span>
          <input
            type="range"
            aria-label="字号"
            min={FONT_SIZE_RANGE[0]}
            max={FONT_SIZE_RANGE[1]}
            step={1}
            value={cfg.fontSize}
            onChange={(e) => applyPatch({ fontSize: Number(e.target.value) })}
            style={{ flex: 1, accentColor: "#60a5fa" }}
          />
          <span style={{ width: 24, textAlign: "right", color: "#cbd5e1", fontSize: 11 }}>
            {cfg.fontSize}
          </span>
        </div>
        <div style={ROW}>
          <span style={LABEL}>线宽</span>
          <input
            type="range"
            aria-label="线宽"
            min={LINE_WIDTH_RANGE[0]}
            max={LINE_WIDTH_RANGE[1]}
            step={0.1}
            value={cfg.lineWidth}
            onChange={(e) => applyPatch({ lineWidth: Number(e.target.value) })}
            style={{ flex: 1, accentColor: "#60a5fa" }}
          />
          <span style={{ width: 24, textAlign: "right", color: "#cbd5e1", fontSize: 11 }}>
            {cfg.lineWidth.toFixed(1)}
          </span>
        </div>
        <div style={ROW}>
          <span style={LABEL}>线色</span>
          <label style={{ display: "flex", alignItems: "center", gap: 4, color: "#94a3b8", fontSize: 11, cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={cfg.lineColorEnabled}
              onChange={(e) => applyPatch({ lineColorEnabled: e.target.checked })}
            />
            启用自定义
          </label>
          <input
            type="color"
            aria-label="线色"
            value={cfg.lineColor}
            onChange={(e) => applyPatch({ lineColor: e.target.value })}
            style={{ width: 30, height: 20, padding: 0, border: "none", background: "transparent", cursor: "pointer", opacity: cfg.lineColorEnabled ? 1 : 0.45 }}
          />
        </div>
        <div style={ROW}>
          <span style={LABEL}>背景</span>
          <input
            type="color"
            aria-label="背景"
            value={cfg.background}
            onChange={(e) => applyPatch({ background: e.target.value })}
            style={{ width: 30, height: 20, padding: 0, border: "none", background: "transparent", cursor: "pointer" }}
          />
          <span style={{ color: "#64748b", fontSize: 11, marginLeft: 4 }}>{cfg.background}</span>
        </div>
      </div>
      <button
        onClick={reset}
        style={{
          fontSize: 11, padding: "3px 10px", borderRadius: 4, cursor: "pointer",
          border: "1px solid rgba(239,68,68,0.3)", background: "transparent", color: "#f87171",
        }}
      >
        重置默认
      </button>
    </div>
  );
}
