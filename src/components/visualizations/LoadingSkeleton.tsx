/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 通用 Loading 骨架屏组件
 * 支持多种可视化占位样式：饼图/柱状图/表格/网格/时间轴
 */

import React from "react";

// ── Props ──────────────────────────────────────────────────────────

export type SkeletonVariant = "pie" | "bar" | "table" | "grid" | "timeline" | "card";

export interface LoadingSkeletonProps {
  /** 骨架类型 */
  variant?: SkeletonVariant;
  /** 自定义宽度（默认100%） */
  width?: number | string;
  /** 自定义高度（默认根据类型自动设定） */
  height?: number | string;
  /** 显示加载文字（默认"加载中..."） */
  label?: string;
  /** 是否隐藏文字 */
  hideLabel?: boolean;
  /** 动画脉动效果 */
  pulse?: boolean;
  /** className 透传 */
  className?: string;
}

// ── 动画样式 ──────────────────────────────────────────────────────

const SHIMMER_STYLE: React.CSSProperties = {
  background: "linear-gradient(90deg, rgba(255,255,255,0.03) 25%, rgba(255,255,255,0.08) 50%, rgba(255,255,255,0.03) 75%)",
  backgroundSize: "200% 100%",
  animation: "skeleton-shimmer 1.5s ease-in-out infinite",
};

const PULSE_STYLE: React.CSSProperties = {
  animation: "skeleton-pulse 1.5s ease-in-out infinite",
};

// 注入全局关键帧（仅在首次渲染时注入一次）
let styleInjected = false;
function injectKeyframes() {
  if (styleInjected || typeof document === "undefined") return;
  const style = document.createElement("style");
  style.textContent = `
    @keyframes skeleton-shimmer {
      0% { background-position: 200% 0; }
      100% { background-position: -200% 0; }
    }
    @keyframes skeleton-pulse {
      0%, 100% { opacity: 0.4; }
      50% { opacity: 0.8; }
    }
  `;
  document.head.appendChild(style);
  styleInjected = true;
}

// ── 骨架子组件 ──────────────────────────────────────────────────

function SkeletonRect({ w, h, rx = 4, style }: { w: string | number; h: string | number; rx?: number; style?: React.CSSProperties }) {
  return (
    <div
      style={{
        width: w,
        height: h,
        borderRadius: rx,
        backgroundColor: "rgba(255,255,255,0.04)",
        ...SHIMMER_STYLE,
        ...style,
      }}
    />
  );
}

function SkeletonCircle({ size }: { size: number }) {
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        backgroundColor: "rgba(255,255,255,0.04)",
        ...SHIMMER_STYLE,
      }}
    />
  );
}

// ── 饼图骨架 ────────────────────────────────────────────────────

function PieSkeleton({ height }: { height: number | string }) {
  return (
    <div className="flex items-center gap-4" style={{ height }}>
      <SkeletonCircle size={80} />
      <div className="flex flex-col gap-2 flex-1">
        <SkeletonRect w="100%" h={10} />
        <SkeletonRect w="80%" h={10} />
        <SkeletonRect w="60%" h={10} />
        <SkeletonRect w="40%" h={10} />
      </div>
    </div>
  );
}

// ── 柱状图骨架 ──────────────────────────────────────────────────

function BarSkeleton({ height }: { height: number | string }) {
  return (
    <div className="flex flex-col gap-2" style={{ height }}>
      <div className="flex items-end gap-2 flex-1 px-2">
        {[65, 45, 80, 55, 70].map((h, i) => (
          <div key={i} className="flex-1 flex flex-col items-center gap-1">
            <SkeletonRect w="100%" h={`${h}%`} rx={3} />
            <SkeletonRect w={20} h={8} />
          </div>
        ))}
      </div>
      <SkeletonRect w="100%" h={8} />
    </div>
  );
}

// ── 表格骨架 ────────────────────────────────────────────────────

function TableSkeleton({ height }: { height: number | string }) {
  return (
    <div className="flex flex-col gap-1.5" style={{ height }}>
      {/* 表头 */}
      <div className="flex gap-2 mb-1">
        <SkeletonRect w="25%" h={12} />
        <SkeletonRect w="35%" h={12} />
        <SkeletonRect w="20%" h={12} />
        <SkeletonRect w="20%" h={12} />
      </div>
      {/* 行 */}
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="flex gap-2">
          <SkeletonRect w="25%" h={10} />
          <SkeletonRect w="35%" h={10} />
          <SkeletonRect w="20%" h={10} />
          <SkeletonRect w="20%" h={10} />
        </div>
      ))}
    </div>
  );
}

// ── 网格骨架（宫格/九宫格） ────────────────────────────────────

function GridSkeleton({ height }: { height: number | string }) {
  return (
    <div className="grid grid-cols-3 gap-1.5" style={{ height }}>
      {Array.from({ length: 9 }).map((_, i) => (
        <SkeletonRect key={i} w="100%" h="100%" rx={4} />
      ))}
    </div>
  );
}

// ── 时间轴骨架 ──────────────────────────────────────────────────

function TimelineSkeleton({ height }: { height: number | string }) {
  return (
    <div className="flex flex-col gap-2" style={{ height }}>
      {/* 大运色块行 */}
      <div className="flex gap-1 h-6">
        {[20, 25, 15, 30, 10].map((w, i) => (
          <SkeletonRect key={i} w={`${w}%`} h="100%" rx={3} />
        ))}
      </div>
      {/* 折线区域 */}
      <div className="flex-1 relative">
        <SkeletonRect w="100%" h="100%" rx={4} />
      </div>
      {/* 刻度行 */}
      <div className="flex justify-between px-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <SkeletonRect key={i} w={24} h={8} />
        ))}
      </div>
    </div>
  );
}

// ── 卡片骨架 ────────────────────────────────────────────────────

function CardSkeleton({ height }: { height: number | string }) {
  return (
    <div className="flex flex-col gap-2 p-2" style={{ height }}>
      <SkeletonRect w="60%" h={14} />
      <SkeletonRect w="100%" h={10} />
      <SkeletonRect w="90%" h={10} />
      <SkeletonRect w="75%" h={10} />
      <div className="flex-1" />
      <SkeletonRect w="40%" h={10} />
    </div>
  );
}

// ── 主组件 ────────────────────────────────────────────────────────

export default function LoadingSkeleton({
  variant = "card",
  width = "100%",
  height,
  label = "加载中...",
  hideLabel = false,
  pulse = false,
  className = "",
}: LoadingSkeletonProps) {
  // 注入动画关键帧
  React.useEffect(() => { injectKeyframes(); }, []);

  const defaultHeights: Record<SkeletonVariant, number> = {
    pie: 100,
    bar: 120,
    table: 140,
    grid: 180,
    timeline: 160,
    card: 100,
  };

  const resolvedHeight = height ?? defaultHeights[variant];

  const skeletonMap: Record<SkeletonVariant, React.ReactNode> = {
    pie: <PieSkeleton height={resolvedHeight} />,
    bar: <BarSkeleton height={resolvedHeight} />,
    table: <TableSkeleton height={resolvedHeight} />,
    grid: <GridSkeleton height={resolvedHeight} />,
    timeline: <TimelineSkeleton height={resolvedHeight} />,
    card: <CardSkeleton height={resolvedHeight} />,
  };

  return (
    <div
      className={`flex flex-col ${className}`}
      style={{
        width,
        ...(pulse ? PULSE_STYLE : {}),
      }}
    >
      <div className="flex-1 p-2 rounded-lg border border-white/5 bg-[#0d0d1a]/50">
        {skeletonMap[variant]}
      </div>
      {!hideLabel && (
        <div className="text-center text-[11px] text-slate-600 mt-1.5">
          {label}
        </div>
      )}
    </div>
  );
}
