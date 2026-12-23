/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * StepChain — 数理推导链横向可视化（神数体系可视化）
 *
 * 将「考刻 → 先天命数 → 卦象 → 条文」等数理推导步骤渲染为横向步骤链：
 * 每个步骤节点 = 顶部标签 + 中部卦象/圆点 + 底部取值，节点间用箭头连线。
 * 纯展示层：数据由调用方用引擎已有结果字段拼接，本组件不参与任何计算。
 * 缺失字段的步骤由调用方传 undefined 值 → 显示「—」，不报错。
 */

import React from "react";
import HexagramSVG from "./HexagramSVG.tsx";

export interface StepChainNode {
  /** 步骤标签（如「考刻」「先天命数」） */
  label: string;
  /** 步骤取值（文本；undefined 显示「—」） */
  value?: React.ReactNode;
  /** 附加小字说明 */
  sub?: string;
  /** 卦象节点（与 value 二选一，优先渲染卦象） */
  hex?: {
    upper?: string;
    lower?: string;
    name?: string;
    dongYao?: number;
    trigram?: boolean;
    size?: number;
    accent?: string;
    labelColor?: string;
  };
  /** 是否高亮（命中/关键步骤） */
  highlight?: boolean;
}

interface StepChainProps {
  steps: StepChainNode[];
  /** 标题（可选） */
  title?: string;
  /** 链主题色（默认琥珀，用于连接线与标签） */
  accent?: string;
  className?: string;
}

const ARROW_COLOR = "rgba(148,163,184,0.4)";

/** 单个步骤节点 */
function StepNodeView({ node }: { node: StepChainNode }) {
  const accent = node.hex?.accent ?? "#fbbf24";
  return (
    <div className="flex flex-col items-center min-w-[86px] max-w-[130px] text-center">
      {/* 标签 */}
      <span
        className={`text-[11px] mb-1 px-1.5 py-px rounded-full border ${
          node.highlight
            ? "border-amber-500/60 text-amber-300 bg-amber-500/10"
            : "border-slate-700 text-slate-400 bg-slate-900/40"
        }`}
        style={node.highlight ? { borderColor: "var(--accent-faint, rgba(217,119,6,0.35))", color: "var(--accent, #d97706)" } : undefined}
      >
        {node.label}
      </span>
      {/* 中部：卦象或圆点 */}
      {node.hex ? (
        <HexagramSVG
          upper={node.hex.upper}
          lower={node.hex.lower}
          name={node.hex.name}
          dongYao={node.hex.dongYao}
          trigram={node.hex.trigram}
          size={node.hex.size ?? 40}
          accent={node.hex.accent ?? "#fbbf24"}
          labelColor={node.hex.labelColor}
        />
      ) : (
        <div className="flex items-center justify-center w-8 h-8 rounded-full border border-slate-700 bg-slate-950/60" style={{ borderColor: accent }}>
          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: accent }} />
        </div>
      )}
      {/* 底部取值 */}
      <div className="mt-1 text-[11px] font-mono text-slate-200 leading-snug" style={{ color: node.highlight ? "var(--accent, #d97706)" : undefined }}>
        {node.value ?? "—"}
      </div>
      {node.sub && <div className="text-[11px] text-slate-500 leading-tight mt-0.5">{node.sub}</div>}
    </div>
  );
}

/** 箭头连线 */
function Arrow() {
  return (
    <div className="flex items-center justify-center w-6 shrink-0 self-center pb-6" aria-hidden>
      <span className="block w-4 h-px" style={{ backgroundColor: ARROW_COLOR }} />
      <span className="block -ml-1 text-[10px] text-slate-500" style={{ color: ARROW_COLOR }}>▶</span>
    </div>
  );
}

export default function StepChain({ steps, title, accent = "#fbbf24", className = "" }: StepChainProps) {
  if (!steps || steps.length === 0) return null;
  return (
    <div className={`rounded-lg border border-slate-800 bg-slate-950/30 p-3 ${className}`}>
      {title && (
        <div className="text-[10px] font-bold text-slate-400 mb-2 flex items-center gap-1.5">
          <span className="w-1 h-3 rounded-full" style={{ backgroundColor: accent }} />
          {title}
        </div>
      )}
      <div className="flex items-stretch flex-wrap gap-y-2">
        {steps.map((node, i) => (
          <React.Fragment key={`${node.label}-${i}`}>
            <StepNodeView node={node} />
            {i < steps.length - 1 && <Arrow />}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}
