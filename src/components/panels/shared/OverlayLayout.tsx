/**
 * 通用浮层布局（R6：自 yin/OverlayLayout 提升为 shared，阴阳宅面板共用）
 *
 * 具名插槽统一管理地图容器上方的浮层：
 * - top-left      左侧控制工具栏 / 输入面板
 * - top-center    顶部居中信息卡（拾取信息等）
 * - top-right     右侧结果面板 / 分析摘要
 * - bottom-left   左下图例
 * - bottom-center 底部提示条/播放条
 * - bottom-right  右下操作组
 * - modal         模态弹窗（带遮罩）
 *
 * 规则：定位与 zIndex 全部由插槽承担，子内容禁止自带 absolute 定位；
 * zIndex 收敛到 OVERLAY_Z 单一常量表（保序不改值：900/1000/1100/2000）。
 *
 * R6 新增：
 * - OverlayManager：包裹地图容器，提供「收起全部」总开关 + 地图交互时浮层半透明（pointer-events 穿透）；
 * - OverlayCollapsible：浮层折叠为小图标；
 * - OverlayMasterToggle：收起/展开全部按钮（放 bottom-right 操作组）。
 */
import React, { createContext, useCallback, useContext, useRef, useState } from 'react';

// ===== zIndex 常量表（保序不改值） =====

export const OVERLAY_Z = {
  /** 底部提示条/播放条/图例 */
  hint: 900,
  /** 左侧控制工具栏 / 右侧结果面板 / 右下操作组 */
  control: 1000,
  /** 顶部居中信息卡（拾取卡等，需压过工具栏） */
  info: 1100,
  /** 模态弹窗 */
  modal: 2000,
} as const;

// ===== 插槽 =====

export type OverlaySlotName =
  | 'top-left' | 'top-center' | 'top-right'
  | 'bottom-left' | 'bottom-center' | 'bottom-right'
  | 'modal';

/** 各插槽的定位与层级（子内容只负责视觉样式） */
const SLOT_STYLES: Record<OverlaySlotName, { className: string; zIndex: number }> = {
  'top-left': {
    className: 'absolute top-3 left-3 flex flex-col max-h-[calc(100%-20px)]',
    zIndex: OVERLAY_Z.control,
  },
  'top-center': {
    className: 'absolute top-3 left-1/2 -translate-x-1/2 flex flex-col items-center max-h-[calc(100%-20px)]',
    zIndex: OVERLAY_Z.info,
  },
  'top-right': {
    className: 'absolute top-3 right-3 flex flex-col items-end max-h-[calc(100%-24px)]',
    zIndex: OVERLAY_Z.control,
  },
  'bottom-left': {
    className: 'absolute bottom-4 left-3 flex flex-col',
    zIndex: OVERLAY_Z.hint,
  },
  'bottom-center': {
    className: 'absolute bottom-4 left-1/2 -translate-x-1/2 flex flex-col items-center',
    zIndex: OVERLAY_Z.hint,
  },
  'bottom-right': {
    className: 'absolute bottom-3 right-3 flex flex-col items-end gap-1.5',
    zIndex: OVERLAY_Z.control,
  },
  modal: {
    className: 'absolute inset-0 flex items-center justify-center',
    zIndex: OVERLAY_Z.modal,
  },
};

// ===== 浮层管理上下文（收起全部 / 地图交互降透明） =====

interface OverlayManagerState {
  /** 总开关当前目标态（true=全部收起） */
  collapseAll: boolean;
  /** 每次总开关切换 +1，OverlayCollapsible 以此同步本地态 */
  collapseVersion: number;
  toggleCollapseAll: () => void;
  /** 地图交互中（按住非浮层区域）：浮层半透明 + pointer-events 穿透 */
  dimmed: boolean;
}

const OverlayManagerContext = createContext<OverlayManagerState | null>(null);

export function useOverlayManager(): OverlayManagerState | null {
  return useContext(OverlayManagerContext);
}

interface OverlayManagerProps {
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}

/** 包裹地图容器（自带 relative 容器职责由 className 传入），提供总开关与交互降透明 */
export function OverlayManager({ className, style, children }: OverlayManagerProps) {
  const [collapseAll, setCollapseAll] = useState(false);
  const [collapseVersion, setCollapseVersion] = useState(0);
  const [dimmed, setDimmed] = useState(false);

  const toggleCollapseAll = useCallback(() => {
    setCollapseAll(v => !v);
    setCollapseVersion(v => v + 1);
  }, []);

  const handlePointerDownCapture = useCallback((e: React.PointerEvent) => {
    // 按在浮层插槽之外（地图本体）→ 进入降透明；松手/离开恢复
    const target = e.target as HTMLElement | null;
    if (target && !target.closest('[data-overlay-slot]')) setDimmed(true);
  }, []);
  const endDim = useCallback(() => setDimmed(false), []);

  return (
    <OverlayManagerContext.Provider value={{ collapseAll, collapseVersion, toggleCollapseAll, dimmed }}>
      <div
        className={className}
        style={style}
        onPointerDownCapture={handlePointerDownCapture}
        onPointerUp={endDim}
        onPointerCancel={endDim}
        onPointerLeave={endDim}
      >
        {children}
      </div>
    </OverlayManagerContext.Provider>
  );
}

// ===== 插槽容器 =====

interface OverlaySlotProps {
  slot: OverlaySlotName;
  children: React.ReactNode;
  /** 追加到插槽容器的内联样式（如固定宽度）；不允许传 position/zIndex */
  style?: Omit<React.CSSProperties, 'position' | 'zIndex' | 'top' | 'left' | 'right' | 'bottom'>;
  /** B3314：右侧偏移覆盖（px）——同区浮层避让（要素清单展开时结果面板/其收起态左移） */
  offsetRight?: number;
}

/** 具名插槽容器：在地图容器（relative）内使用，承担定位与层级 */
export function OverlaySlot({ slot, children, style, offsetRight }: OverlaySlotProps) {
  const cfg = SLOT_STYLES[slot];
  const mgr = useOverlayManager();
  const dim = !!mgr?.dimmed && slot !== 'modal';
  const extra: React.CSSProperties = slot === 'modal' ? { background: 'rgba(0,0,0,0.4)' } : {};
  return (
    <div
      data-overlay-slot={slot}
      className={cfg.className}
      style={{
        ...extra,
        ...style,
        ...(offsetRight != null ? { right: offsetRight } : {}),
        zIndex: cfg.zIndex,
        opacity: dim ? 0.2 : 1,
        pointerEvents: dim ? 'none' : undefined,
        transition: 'opacity 0.15s ease',
      }}
    >
      {children}
    </div>
  );
}

// ===== 折叠手风琴段（插槽内容分组，防高度溢出） =====

interface OverlaySectionProps {
  title: string;
  icon?: React.ReactNode;
  defaultOpen?: boolean;
  children: React.ReactNode;
}

export function OverlaySection({ title, icon, defaultOpen = true, children }: OverlaySectionProps) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border border-[#2a2a4e]/60 rounded-lg overflow-hidden">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center gap-1.5 px-2 py-1.5 text-[10px] text-slate-300 font-medium hover:bg-[#1a1a2e] cursor-pointer"
      >
        {icon && <span className="text-amber-400">{icon}</span>}
        <span className="flex-1 text-left">{title}</span>
        <span className="text-slate-500">{open ? '▾' : '▸'}</span>
      </button>
      {open && <div className="px-2 pb-2">{children}</div>}
    </div>
  );
}

// ===== 浮层折叠为小图标（R6） =====

interface OverlayCollapsibleProps {
  title: string;
  icon?: React.ReactNode;
  defaultCollapsed?: boolean;
  children: React.ReactNode;
}

/** 整块浮层可折叠为小图标按钮；受 OverlayManager 总开关联动 */
export function OverlayCollapsible({ title, icon, defaultCollapsed = false, children }: OverlayCollapsibleProps) {
  const mgr = useOverlayManager();
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const lastVersionRef = useRef(mgr?.collapseVersion ?? 0);

  // 总开关切换 → 渲染期同步本地态（React 允许同组件渲染期 setState）
  if (mgr && mgr.collapseVersion !== lastVersionRef.current) {
    lastVersionRef.current = mgr.collapseVersion;
    if (collapsed !== mgr.collapseAll) setCollapsed(mgr.collapseAll);
  }

  if (collapsed) {
    return (
      <button
        onClick={() => setCollapsed(false)}
        className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-[10px] text-slate-300 hover:text-amber-300 cursor-pointer transition-colors"
        style={{ background: 'rgba(10,10,26,0.88)', backdropFilter: 'blur(8px)', border: '1px solid rgba(42,42,78,0.6)' }}
        title={`展开${title}`}
      >
        {icon ?? '◧'}
        <span>{title}</span>
      </button>
    );
  }

  return (
    <div className="relative min-h-0 flex flex-col">
      <button
        onClick={() => setCollapsed(true)}
        className="absolute -top-1.5 -right-1.5 z-10 w-4 h-4 flex items-center justify-center rounded-full text-[11px] text-slate-400 hover:text-amber-300 cursor-pointer"
        style={{ background: 'rgba(26,26,46,0.95)', border: '1px solid rgba(42,42,78,0.8)' }}
        title={`收起${title}`}
      >
        —
      </button>
      {children}
    </div>
  );
}

// ===== 收起全部总开关（R6） =====

export function OverlayMasterToggle() {
  const mgr = useOverlayManager();
  if (!mgr) return null;
  return (
    <button
      onClick={mgr.toggleCollapseAll}
      className="px-2 py-1 rounded-lg text-[10px] text-slate-300 hover:text-amber-300 cursor-pointer transition-colors"
      style={{ background: 'rgba(10,10,26,0.9)', backdropFilter: 'blur(8px)', border: '1px solid rgba(42,42,78,0.6)' }}
      title="一键收起/展开所有浮层"
    >
      {mgr.collapseAll ? '⊞ 展开全部浮层' : '⊟ 收起全部浮层'}
    </button>
  );
}
