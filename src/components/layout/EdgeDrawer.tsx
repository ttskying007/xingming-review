/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * EdgeDrawer 四边抽屉体系（八大板块深化 T0-1）
 *
 * 解决地图类面板浮层互相遮挡问题：所有辅助面板默认隐藏为贴边页签，
 * 点击页签滑出抽屉，左侧向左隐藏、右侧向右、上侧向上、下侧向下。
 *
 * - EdgeDrawerHost：包在 relative 地图容器内，提供注册上下文并统一渲染
 *   四条 rail（页签栏），同边多个抽屉的页签顺序排列互不堆叠；
 * - EdgeDrawer：单个抽屉，children 即面板内容，尺寸默认按内容自适应
 *   （max 限制在视口内），transform 滑入滑出不触发重排；
 * - exclusive 边：展开一个抽屉自动收起同边其他抽屉（Host 配置）；
 * - 展开状态按 panelId 持久化到 localStorage，刷新后还原。
 *
 * zIndex 与 shared/OverlayLayout 的 OVERLAY_Z 保序：rail=1000，抽屉体=1010，
 * 均低于 top-center 信息卡(1100) 与模态(2000)。
 */
import React, {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState,
} from 'react';

export type DrawerSide = 'left' | 'right' | 'top' | 'bottom';

const RAIL_Z = 1000;
const DRAWER_Z = 1010;
/** rail 页签栏厚度（px），抽屉体从 rail 内缘开始滑出 */
const RAIL_THICKNESS = 30;

// ═══════════════════════════════════════
// Host 上下文（注册 + 开合状态 + 持久化）
// ═══════════════════════════════════════

interface DrawerMeta {
  id: string;
  side: DrawerSide;
  title: string;
  icon?: string;
}

interface EdgeDrawerCtxValue {
  register: (meta: DrawerMeta) => void;
  unregister: (id: string) => void;
  openSet: Record<string, boolean>;
  toggle: (id: string) => void;
  drawers: DrawerMeta[];
}

const EdgeDrawerCtx = createContext<EdgeDrawerCtxValue | null>(null);

function storageKey(panelId: string) {
  return `edge_drawer:${panelId}:v1`;
}

function loadOpenState(panelId: string): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(storageKey(panelId));
    if (raw) return JSON.parse(raw) as Record<string, boolean>;
  } catch { /* 解析失败按全关处理 */ }
  return {};
}

interface EdgeDrawerHostProps {
  /** 持久化命名空间（按面板区分，如 'fengshuiYang'） */
  panelId: string;
  /** 展开一个自动收起同边其他抽屉的边 */
  exclusiveSides?: DrawerSide[];
  children: React.ReactNode;
}

/**
 * 抽屉宿主：放在 relative 容器内（如 OverlayManager 里、地图上层）。
 * 自身不产生布局盒，仅渲染 rail 页签栏 + 提供上下文。
 */
export function EdgeDrawerHost({ panelId, exclusiveSides = [], children }: EdgeDrawerHostProps) {
  const [drawers, setDrawers] = useState<DrawerMeta[]>([]);
  const [openSet, setOpenSet] = useState<Record<string, boolean>>(() => loadOpenState(panelId));
  const exclusiveRef = useRef(new Set(exclusiveSides));
  exclusiveRef.current = new Set(exclusiveSides);
  const drawersRef = useRef<DrawerMeta[]>([]);
  drawersRef.current = drawers;

  // 持久化（去抖不必要——开合频率低，直接写）
  useEffect(() => {
    try { localStorage.setItem(storageKey(panelId), JSON.stringify(openSet)); } catch { /* 配额满忽略 */ }
  }, [panelId, openSet]);

  const register = useCallback((meta: DrawerMeta) => {
    setDrawers(prev => prev.some(d => d.id === meta.id)
      ? prev.map(d => (d.id === meta.id ? meta : d))
      : [...prev, meta]);
  }, []);

  const unregister = useCallback((id: string) => {
    setDrawers(prev => prev.filter(d => d.id !== id));
  }, []);

  const toggle = useCallback((id: string) => {
    setOpenSet(prev => {
      const next = { ...prev, [id]: !prev[id] };
      // exclusive 边：打开时收起同边其他抽屉
      if (next[id]) {
        const meta = drawersRef.current.find(d => d.id === id);
        if (meta && exclusiveRef.current.has(meta.side)) {
          for (const d of drawersRef.current) {
            if (d.side === meta.side && d.id !== id) next[d.id] = false;
          }
        }
      }
      return next;
    });
  }, []);

  const ctx = useMemo<EdgeDrawerCtxValue>(
    () => ({ register, unregister, openSet, toggle, drawers }),
    [register, unregister, openSet, toggle, drawers],
  );

  return (
    <EdgeDrawerCtx.Provider value={ctx}>
      {children}
      {(['left', 'right', 'top', 'bottom'] as DrawerSide[]).map(side => (
        <DrawerRail key={side} side={side} />
      ))}
    </EdgeDrawerCtx.Provider>
  );
}

// ═══════════════════════════════════════
// Rail 页签栏（每边一条，Host 统一渲染防堆叠）
// ═══════════════════════════════════════

const RAIL_POS: Record<DrawerSide, React.CSSProperties> = {
  left:   { left: 0, top: 0, bottom: 0, width: RAIL_THICKNESS, flexDirection: 'column', paddingTop: 12 },
  right:  { right: 0, top: 0, bottom: 0, width: RAIL_THICKNESS, flexDirection: 'column', paddingTop: 12 },
  top:    { top: 0, left: 0, right: 0, height: RAIL_THICKNESS, flexDirection: 'row', paddingLeft: 48 },
  bottom: { bottom: 0, left: 0, right: 0, height: RAIL_THICKNESS, flexDirection: 'row', paddingLeft: 48 },
};

function DrawerRail({ side }: { side: DrawerSide }) {
  const ctx = useContext(EdgeDrawerCtx);
  if (!ctx) return null;
  const items = ctx.drawers.filter(d => d.side === side);
  if (items.length === 0) return null;
  const vertical = side === 'left' || side === 'right';

  return (
    <div
      className="absolute flex items-center gap-1.5 pointer-events-none"
      style={{ ...RAIL_POS[side], zIndex: RAIL_Z }}
    >
      {items.map(d => {
        const open = !!ctx.openSet[d.id];
        return (
          <button
            key={d.id}
            onClick={() => ctx.toggle(d.id)}
            title={`${open ? '收起' : '展开'}${d.title}`}
            className={`pointer-events-auto flex items-center justify-center gap-1 cursor-pointer select-none
              backdrop-blur-md transition-all duration-200
              ${vertical ? 'py-2.5 px-1' : 'px-2.5 py-1'}
              ${open
                ? 'text-amber-300 shadow-[0_0_10px_rgba(245,158,11,0.35)]'
                : 'text-slate-300 hover:text-amber-200'}`}
            style={{
              background: open ? 'var(--bg-inset)' : 'var(--bg-elevated)',
              border: '1px solid var(--border-primary)',
              // 贴边侧不留圆角，向内一侧圆角，形成"标签"造型
              borderRadius:
                side === 'left' ? '0 8px 8px 0'
                : side === 'right' ? '8px 0 0 8px'
                : side === 'top' ? '0 0 8px 8px'
                : '8px 8px 0 0',
              writingMode: vertical ? 'vertical-rl' : undefined,
              fontSize: 12,
              fontWeight: 600,
              letterSpacing: vertical ? '0.15em' : '0.05em',
            }}
          >
            {d.icon && <span style={{ writingMode: 'horizontal-tb', fontSize: 13 }}>{d.icon}</span>}
            <span>{d.title}</span>
          </button>
        );
      })}
    </div>
  );
}

// ═══════════════════════════════════════
// EdgeDrawer 单个抽屉
// ═══════════════════════════════════════

export interface EdgeDrawerProps {
  side: DrawerSide;
  title: string;
  icon?: string;
  /** 默认是否展开（仅首次、无持久化记录时生效） */
  defaultOpen?: boolean;
  /** 固定宽度（left/right 边）；缺省按内容自适应 */
  width?: number;
  /** 内容自适应时的最大宽/高上限（px），默认 left/right 480、top/bottom 按 60vh */
  maxSize?: number;
  children: React.ReactNode;
}

export function EdgeDrawer({ side, title, icon, defaultOpen = false, width, maxSize, children }: EdgeDrawerProps) {
  const ctx = useContext(EdgeDrawerCtx);
  const id = `${side}:${title}`;
  const appliedDefault = useRef(false);

  useEffect(() => {
    if (!ctx) return;
    ctx.register({ id, side, title, icon });
    return () => ctx.unregister(id);
    // register/unregister 为稳定回调；title/icon 变化时重注册
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, side, title, icon]);

  // defaultOpen：无持久化记录时首次生效
  useEffect(() => {
    if (!ctx || appliedDefault.current) return;
    appliedDefault.current = true;
    if (defaultOpen && ctx.openSet[id] === undefined) ctx.toggle(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctx, id]);

  if (!ctx) return null;
  const open = !!ctx.openSet[id];
  const vertical = side === 'left' || side === 'right';

  // 定位 + 滑动方向（贴 rail 内缘，展开态 translate 归零）
  // R1-5.1：固定 width 的侧栏抽屉改为 min(px, 46vw) 响应式，窄窗口不再溢出被裁
  const pos: React.CSSProperties = vertical
    ? {
        [side]: RAIL_THICKNESS + 2,
        top: 8,
        maxHeight: 'calc(100% - 16px)',
        width: typeof width === 'number' ? `min(${width}px, 46vw)` : 'max-content',
        maxWidth: maxSize ?? Math.min(480, typeof window !== 'undefined' ? window.innerWidth * 0.75 : 480),
      }
    : {
        [side]: RAIL_THICKNESS + 2,
        left: 8,
        maxWidth: 'calc(100% - 16px)',
        height: 'max-content',
        maxHeight: maxSize ?? '60vh',
      };
  const hiddenTransform =
    side === 'left' ? 'translateX(calc(-100% - 40px))'
    : side === 'right' ? 'translateX(calc(100% + 40px))'
    : side === 'top' ? 'translateY(calc(-100% - 40px))'
    : 'translateY(calc(100% + 40px))';

  return (
    <div
      className="absolute flex flex-col rounded-xl shadow-2xl backdrop-blur-md overflow-hidden"
      style={{
        ...pos,
        zIndex: DRAWER_Z,
        background: 'var(--bg-elevated)',
        border: '1px solid var(--border-primary)',
        transform: open ? 'translate(0,0)' : hiddenTransform,
        transition: 'transform 250ms cubic-bezier(0.22, 1, 0.36, 1), visibility 250ms',
        visibility: open ? 'visible' : 'hidden',
        pointerEvents: open ? 'auto' : 'none',
      }}
    >
      <div
        className="flex items-center justify-between gap-2 px-3 py-1.5 shrink-0"
        style={{ borderBottom: '1px solid var(--border-subtle)' }}
      >
        <span className="text-xs font-bold" style={{ color: 'var(--accent-strong)' }}>
          {icon && <span className="mr-1">{icon}</span>}{title}
        </span>
        <button
          onClick={() => ctx.toggle(id)}
          className="text-slate-400 hover:text-amber-300 cursor-pointer text-sm leading-none px-1"
          title="收起"
        >
          {side === 'left' ? '⟨' : side === 'right' ? '⟩' : side === 'top' ? '⌃' : '⌄'}
        </button>
      </div>
      <div className="min-h-0 overflow-auto custom-scrollbar">
        {children}
      </div>
    </div>
  );
}

export default EdgeDrawer;
