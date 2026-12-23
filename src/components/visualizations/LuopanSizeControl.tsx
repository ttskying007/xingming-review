/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 罗盘尺寸控制条（发布前体检：罗盘自由缩放统一控件）
 *  - [−] 滑块 [＋] + 当前 px 数值 + 重置按钮，横向紧凑布局
 *  - 可选拖拽手柄（右下角 resize）：按住拖动实时预览、释放提交（性能节流见说明）
 *  - 样式对齐 dark 主题（text-[10px] slate 系 / fs-toolbar-btn 风格）
 */

import React, { useCallback, useRef, useState } from 'react';

export interface LuopanSizeControlProps {
  size: number;
  setSize: (v: number) => void;
  min: number;
  max: number;
  /** 重置按钮回调（恢复默认值）；不传则不显示重置按钮 */
  onReset?: () => void;
  /** 紧凑模式（隐藏 px 数值与标签，用于工具栏小空间） */
  compact?: boolean;
  /** 是否显示拖拽手柄（默认 false） */
  resizable?: boolean;
  /** 拖拽手柄拖动的实时预览回调（拖动中高频触发，用于轻量预览）；可选 */
  onPreview?: (v: number) => void;
}

/** 拖动步进：每 3px 拖距调 1px 尺寸 */
const DRAG_STEP_PX = 3;

export default function LuopanSizeControl({
  size,
  setSize,
  min,
  max,
  onReset,
  compact = false,
  resizable = false,
  onPreview,
}: LuopanSizeControlProps) {
  // 拖拽手柄状态：startSize 记录按下时尺寸，移动差值换算
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef<{ startX: number; startY: number; startSize: number } | null>(null);
  const previewRef = useRef<number | null>(null);

  const commitPreview = useCallback(() => {
    if (previewRef.current !== null) {
      setSize(previewRef.current);
      previewRef.current = null;
    }
  }, [setSize]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
      dragRef.current = { startX: e.clientX, startY: e.clientY, startSize: size };
      setDragging(true);
    },
    [size],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current;
      if (!drag) return;
      // 横向拖动为主，兼容纵向（取绝对变化更大的方向）
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      const delta = Math.abs(dx) >= Math.abs(dy) ? dx : dy;
      const next = Math.max(min, Math.min(max, drag.startSize + Math.round(delta / DRAG_STEP_PX)));
      previewRef.current = next;
      onPreview?.(next); // 拖动中仅预览（高频），释放才提交最终值
    },
    [min, max, onPreview],
  );

  const handlePointerUp = useCallback(() => {
    dragRef.current = null;
    setDragging(false);
    commitPreview();
  }, [commitPreview]);

  return (
    <div
      className="flex items-center gap-1.5 select-none"
      style={{ position: 'relative' }}
      title="罗盘尺寸"
    >
      {!compact && <span className="text-[11px] text-slate-400 shrink-0">尺寸</span>}
      <button
        className="fs-toolbar-btn w-5 h-5 flex items-center justify-center text-[10px] leading-none"
        onClick={() => setSize(size - 20)}
        title="缩小（-20px）"
        disabled={size <= min}
      >
        −
      </button>
      <input
        type="range"
        min={min}
        max={max}
        step={10}
        value={size}
        onChange={(e) => setSize(Number(e.target.value))}
        className="w-16 h-3 accent-amber-400 cursor-pointer"
        aria-label="罗盘尺寸"
      />
      <button
        className="fs-toolbar-btn w-5 h-5 flex items-center justify-center text-[10px] leading-none"
        onClick={() => setSize(size + 20)}
        title="放大（+20px）"
        disabled={size >= max}
      >
        ＋
      </button>
      {!compact && (
        <span className="text-[10px] text-amber-300 tabular-nums w-9 text-right shrink-0">
          {size}px
        </span>
      )}
      {onReset && (
        <button
          className="fs-toolbar-btn h-5 px-1 text-[11px] leading-none"
          onClick={onReset}
          title="恢复默认尺寸"
        >
          重置
        </button>
      )}
      {resizable && (
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`w-3 h-3 cursor-nwse-resize shrink-0 ${dragging ? 'text-amber-300' : 'text-slate-500'} hover:text-amber-300`}
          style={{ transform: 'rotate(45deg)', borderRight: '2px solid currentColor', borderBottom: '2px solid currentColor' }}
          title="拖动调整罗盘大小"
        />
      )}
    </div>
  );
}
