/**
 * R1 罗盘旋转交互统一 hook
 *
 * 能力：Pointer Events 拖拽旋转（setPointerCapture）/ 惯性衰减 / 24山磁吸 /
 *       双指旋转+捏合缩放 / 键盘步进（←→ 0.5°，Shift+←→ 15°）。
 * 角度数学抽为纯函数导出，供 tests/engine/luopan_rotation.test.ts 直测。
 *
 * 消费方：ProfessionalLuopanCanvas（阳宅立向）/ YangInputPanel 简化罗盘。
 * 父组件持有 degree 状态；hook 经 onDegreeChange 回传，不自持 React 状态（refs 避免重渲）。
 */

import { useRef, useEffect, useCallback, useMemo } from 'react';

// ═══════════════ 纯函数（供测试直测） ═══════════════

/** 归一化到 [0, 360) */
export function normalizeDegree(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

/** 屏幕坐标 → 罗盘方位角（0=正北/上，顺时针） */
export function pointerToDegree(cx: number, cy: number, x: number, y: number): number {
  const rad = Math.atan2(y - cy, x - cx);
  return normalizeDegree((rad * 180) / Math.PI + 90);
}

/** 最短带符号角差 from→to，结果 (-180, 180] */
export function shortestDelta(from: number, to: number): number {
  let d = normalizeDegree(to) - normalizeDegree(from);
  if (d > 180) d -= 360;
  if (d <= -180) d += 360;
  return d;
}

/**
 * 磁吸捕捉：靠近 offset + k*step 网格点 ±tolerance 内吸附。
 * 默认 step=15（24山山心正针），tolerance=1.5°。
 */
export function snapDegree(deg: number, step = 15, tolerance = 1.5, offset = 0): number {
  const n = normalizeDegree(deg);
  const nearest = normalizeDegree(Math.round((n - offset) / step) * step + offset);
  return Math.abs(shortestDelta(n, nearest)) <= tolerance ? nearest : n;
}

/**
 * 惯性总回转量：初速 v0（°/帧）按 friction 衰减至 |v|<minV 停止时累计角度。
 * 等比数列和：v0 * friction * (1 - friction^n) / (1 - friction)。
 */
export function inertiaTotalDelta(v0: number, friction = 0.95, minV = 0.1): number {
  if (Math.abs(v0) < minV || friction <= 0 || friction >= 1) return 0;
  // n = 使 |v0|*friction^n < minV 的最小整数
  const n = Math.ceil(Math.log(minV / Math.abs(v0)) / Math.log(friction));
  if (n <= 0) return 0;
  const sum = v0 * friction * (1 - Math.pow(friction, n)) / (1 - friction);
  return sum;
}

// ═══════════════ Hook ═══════════════

export interface LuopanRotationOptions {
  /** 当前角度（父组件持有） */
  degree: number;
  /** 拖拽/惯性/键盘期间每次角度变化回调 */
  onDegreeChange: (deg: number) => void;
  /** 一次交互结束（含惯性停止/磁吸后）回调最终角度，用于坐山联动等 */
  onRotateEnd?: (deg: number) => void;
  /** 罗盘圆心（client 坐标）；返回 null 时忽略该次交互 */
  getCenter: () => { x: number; y: number } | null;
  /** 双指捏合缩放回调（factor>1 放大） */
  onZoomDelta?: (factor: number) => void;
  /** 磁吸开关（默认开；按住 Shift 拖拽临时禁用做精调） */
  snap?: boolean;
  snapStep?: number;
  snapTolerance?: number;
  /** 惯性开关（默认开） */
  inertia?: boolean;
  friction?: number;
  disabled?: boolean;
}

export interface LuopanRotationHandlers {
  onPointerDown: (e: React.PointerEvent) => void;
  onPointerMove: (e: React.PointerEvent) => void;
  onPointerUp: (e: React.PointerEvent) => void;
  onPointerCancel: (e: React.PointerEvent) => void;
  onKeyDown: (e: React.KeyboardEvent) => void;
}

export interface LuopanRotationResult {
  handlers: LuopanRotationHandlers;
  /** 最近一次 pointer 序列是否发生了拖拽（供点击命中检测抑制误触） */
  wasDragged: () => boolean;
  /** 当前是否拖拽中 */
  isDragging: () => boolean;
}

const DRAG_THRESHOLD_PX = 4;
const MIN_INERTIA_V = 0.1; // °/帧，低于即停

interface PointerRec { id: number; x: number; y: number; }

export function useLuopanRotation(opts: LuopanRotationOptions): LuopanRotationResult {
  const {
    degree, onDegreeChange, onRotateEnd, getCenter, onZoomDelta,
    snap = true, snapStep = 15, snapTolerance = 1.5,
    inertia = true, friction = 0.95, disabled = false,
  } = opts;

  // refs：拖拽全程不触发本组件重渲
  const pointersRef = useRef<PointerRec[]>([]);
  const draggingRef = useRef(false);
  const draggedRef = useRef(false);          // 超阈值判定
  const startXYRef = useRef({ x: 0, y: 0 });
  const lastAngleRef = useRef(0);            // 单指：上次指针方位角
  const lastPairAngleRef = useRef(0);        // 双指：上次两指连线角
  const lastPairDistRef = useRef(0);
  const degreeRef = useRef(degree);
  const velocityRef = useRef(0);             // °/帧（RAF 帧）
  const lastMoveTimeRef = useRef(0);
  const rafRef = useRef(0);
  const shiftRef = useRef(false);

  // 外部 degree 变化（slider/输入框）同步进 ref（非交互期间）
  useEffect(() => {
    if (!draggingRef.current && !rafRef.current) degreeRef.current = degree;
  }, [degree]);

  // 卸载时停惯性动画
  useEffect(() => () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); }, []);

  const emit = useCallback((deg: number) => {
    degreeRef.current = normalizeDegree(deg);
    onDegreeChange(degreeRef.current);
  }, [onDegreeChange]);

  const finish = useCallback(() => {
    let finalDeg = degreeRef.current;
    if (snap && !shiftRef.current) {
      finalDeg = snapDegree(finalDeg, snapStep, snapTolerance);
      if (finalDeg !== degreeRef.current) emit(finalDeg);
    }
    onRotateEnd?.(finalDeg);
  }, [snap, snapStep, snapTolerance, emit, onRotateEnd]);

  const stopInertia = useCallback(() => {
    if (rafRef.current) { cancelAnimationFrame(rafRef.current); rafRef.current = 0; }
  }, []);

  const startInertia = useCallback(() => {
    let v = velocityRef.current;
    if (!inertia || Math.abs(v) < MIN_INERTIA_V * 2) { finish(); return; }
    const step = () => {
      v *= friction;
      if (Math.abs(v) < MIN_INERTIA_V) {
        rafRef.current = 0;
        finish();
        return;
      }
      emit(degreeRef.current + v);
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
  }, [inertia, friction, emit, finish]);

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    if (disabled) return;
    stopInertia();
    shiftRef.current = e.shiftKey;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    pointersRef.current = [...pointersRef.current.filter(p => p.id !== e.pointerId),
      { id: e.pointerId, x: e.clientX, y: e.clientY }];
    const pts = pointersRef.current;
    if (pts.length === 1) {
      const c = getCenter();
      if (!c) return;
      draggingRef.current = true;
      draggedRef.current = false;
      startXYRef.current = { x: e.clientX, y: e.clientY };
      lastAngleRef.current = pointerToDegree(c.x, c.y, e.clientX, e.clientY);
      velocityRef.current = 0;
      lastMoveTimeRef.current = performance.now();
    } else if (pts.length === 2) {
      // 进入双指：以两指连线角/距为基准
      lastPairAngleRef.current = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x) * 180 / Math.PI;
      lastPairDistRef.current = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    }
  }, [disabled, stopInertia, getCenter]);

  const onPointerMove = useCallback((e: React.PointerEvent) => {
    if (disabled || !draggingRef.current) return;
    shiftRef.current = e.shiftKey;
    const pts = pointersRef.current;
    const idx = pts.findIndex(p => p.id === e.pointerId);
    if (idx < 0) return;
    pts[idx] = { id: e.pointerId, x: e.clientX, y: e.clientY };

    if (pts.length >= 2) {
      // 双指：旋转 + 捏合
      const angle = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x) * 180 / Math.PI;
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const dAngle = shortestDelta(lastPairAngleRef.current, angle);
      if (Math.abs(dAngle) > 0.01) emit(degreeRef.current + dAngle);
      if (lastPairDistRef.current > 0 && onZoomDelta) {
        const ratio = dist / lastPairDistRef.current;
        if (Math.abs(ratio - 1) > 0.01) onZoomDelta(ratio);
      }
      lastPairAngleRef.current = angle;
      lastPairDistRef.current = dist;
      draggedRef.current = true;
      return;
    }

    // 单指
    const c = getCenter();
    if (!c) return;
    if (!draggedRef.current) {
      const dx = e.clientX - startXYRef.current.x;
      const dy = e.clientY - startXYRef.current.y;
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
      draggedRef.current = true;
    }
    const angle = pointerToDegree(c.x, c.y, e.clientX, e.clientY);
    const delta = shortestDelta(lastAngleRef.current, angle);
    lastAngleRef.current = angle;
    const now = performance.now();
    const dt = Math.max(1, now - lastMoveTimeRef.current);
    lastMoveTimeRef.current = now;
    // 速度换算为 °/帧（按 16.7ms 一帧），指数平滑
    const instantV = (delta / dt) * 16.7;
    velocityRef.current = velocityRef.current * 0.7 + instantV * 0.3;
    emit(degreeRef.current + delta);
  }, [disabled, getCenter, emit, onZoomDelta]);

  const endPointer = useCallback((e: React.PointerEvent) => {
    pointersRef.current = pointersRef.current.filter(p => p.id !== e.pointerId);
    (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId);
    if (pointersRef.current.length > 0) {
      // 双指剩一指：用剩余指针重算单指基准角，否则 lastAngleRef 还停在
      // 进入双指前的旧角，下一次 move 会产生大幅跳变
      const rest = pointersRef.current[0];
      const c = getCenter();
      if (c) lastAngleRef.current = pointerToDegree(c.x, c.y, rest.x, rest.y);
      velocityRef.current = 0;
      lastMoveTimeRef.current = performance.now();
      return;
    }
    if (!draggingRef.current) return;
    draggingRef.current = false;
    if (draggedRef.current) startInertia();
  }, [startInertia, getCenter]);

  const onPointerUp = endPointer;
  const onPointerCancel = endPointer;

  const onKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (disabled) return;
    let delta = 0;
    if (e.key === 'ArrowLeft') delta = e.shiftKey ? -15 : -0.5;
    else if (e.key === 'ArrowRight') delta = e.shiftKey ? 15 : 0.5;
    else return;
    e.preventDefault();
    stopInertia();
    emit(degreeRef.current + delta);
    onRotateEnd?.(degreeRef.current);
  }, [disabled, stopInertia, emit, onRotateEnd]);

  const handlers = useMemo<LuopanRotationHandlers>(() => ({
    onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onKeyDown,
  }), [onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onKeyDown]);

  return {
    handlers,
    wasDragged: () => draggedRef.current,
    isDragging: () => draggingRef.current,
  };
}
