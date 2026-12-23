/**
 * 阴宅右侧罗盘控制浮层（R14 布局修复）
 *
 * 背景：TerrainMap 内嵌的右侧『图层控制』面板与左侧工具栏（YinToolbar）的
 * 图层控制/罗盘控制重复冲突，已通过 showLayerPanel=false 隐藏；
 * 本浮层承接右侧『罗盘显示 + 大小调整』职责：
 *   - 显示罗盘开关（与 layers['罗盘'] 联动，控制中心叠加盘）
 *   - 尺寸滑块（LuopanSizeControl 统一控件，与左侧罗盘控制同源 state）
 *   - 层数 / 透明度 / 盘色（与 YinToolbar 同源 setter）
 * 位置：地图容器右侧、结果抽屉下方（top 120px 起步），zIndex 1000 可交互不拦截地图。
 */

import React from 'react';
import { Compass, Minus, Plus, RotateCcw } from 'lucide-react';
import { LUOPAN_THEMES } from '../../visualizations/luopan_canvas_core';

interface YinLuopanDockProps {
  /** 罗盘图层显隐（layers['罗盘']） */
  luopanVisible: boolean;
  toggleLayer: (layer: string, visible: boolean) => void;
  luopanSize: number;
  setLuopanSize: (n: number) => void;
  luopanMin: number;
  luopanMax: number;
  resetLuopanSize: () => void;
  luopanLayers: number;
  setLuopanLayers: (n: number) => void;
  luopanOpacity: number;
  setLuopanOpacity: (n: number) => void;
  luopanColor: string;
  setLuopanColor: (id: string) => void;
}

export default function YinLuopanDock({
  luopanVisible, toggleLayer,
  luopanSize, setLuopanSize, luopanMin, luopanMax, resetLuopanSize,
  luopanLayers, setLuopanLayers,
  luopanOpacity, setLuopanOpacity,
  luopanColor, setLuopanColor,
}: YinLuopanDockProps) {
  const [collapsed, setCollapsed] = React.useState(false);

  return (
    <div
      className="rounded-lg"
      style={{
        position: 'absolute',
        top: 120,
        right: 12,
        zIndex: 1000,
        width: 190,
        background: 'rgba(10,10,26,0.9)',
        border: '1px solid rgba(217,119,6,0.25)',
        boxShadow: '0 4px 16px rgba(0,0,0,0.45)',
        backdropFilter: 'blur(8px)',
        pointerEvents: 'auto',
      }}
    >
      {/* 头：折叠 + 显示开关 */}
      <div
        className="flex items-center gap-1.5 px-2 py-1.5 cursor-pointer select-none"
        style={{ borderBottom: collapsed ? 'none' : '1px solid rgba(42,42,78,0.5)' }}
        onClick={() => setCollapsed(!collapsed)}
        title="罗盘控制（右侧浮层）"
      >
        <Compass className="w-3.5 h-3.5 text-amber-400 shrink-0" />
        <span className="text-[11px] font-bold text-slate-200 flex-1">罗盘</span>
        <span className="text-[10px] text-slate-500">{collapsed ? '▲' : '▼'}</span>
      </div>

      {!collapsed && (
        <div className="px-2 py-1.5 space-y-1.5">
          {/* 显示开关 */}
          <label className="flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={luopanVisible}
              onChange={e => toggleLayer('罗盘', e.target.checked)}
              className="accent-amber-500"
            />
            显示罗盘
          </label>

          {/* 尺寸（LuopanSizeControl 同款交互：− 滑块 ＋ 重置）；A11：z-10 防被罗盘标识名字遮挡 */}
          <div className="relative z-10">
            <div className="flex justify-between text-[10px] text-slate-400 mb-0.5">
              <span>尺寸</span>
              <span className="text-amber-400 tabular-nums">{luopanSize}px</span>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setLuopanSize(Math.max(luopanMin, luopanSize - 20))}
                disabled={luopanSize <= luopanMin}
                className="w-5 h-5 shrink-0 flex items-center justify-center rounded bg-white/5 border border-[#2a2a4e] text-slate-300 hover:text-amber-300 disabled:opacity-30 cursor-pointer"
                title="缩小"
              >
                <Minus className="w-3 h-3" />
              </button>
              <input
                type="range"
                min={luopanMin}
                max={luopanMax}
                step={10}
                value={luopanSize}
                onChange={e => setLuopanSize(Number(e.target.value))}
                className="flex-1 h-1.5 accent-amber-500 cursor-pointer"
                aria-label="罗盘尺寸"
              />
              <button
                onClick={() => setLuopanSize(Math.min(luopanMax, luopanSize + 20))}
                disabled={luopanSize >= luopanMax}
                className="w-5 h-5 shrink-0 flex items-center justify-center rounded bg-white/5 border border-[#2a2a4e] text-slate-300 hover:text-amber-300 disabled:opacity-30 cursor-pointer"
                title="放大"
              >
                <Plus className="w-3 h-3" />
              </button>
              <button
                onClick={resetLuopanSize}
                className="w-5 h-5 shrink-0 flex items-center justify-center rounded bg-white/5 border border-[#2a2a4e] text-slate-400 hover:text-amber-300 cursor-pointer"
                title="恢复默认尺寸"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* 层数 */}
          <div>
            <div className="flex justify-between text-[10px] text-slate-400 mb-0.5">
              <span>层数</span>
              <span className="text-amber-400">{luopanLayers}</span>
            </div>
            <input
              type="range" min={1} max={33} value={luopanLayers}
              onChange={e => setLuopanLayers(Number(e.target.value))}
              className="w-full h-1.5 accent-amber-500 cursor-pointer"
            />
          </div>

          {/* 透明度 */}
          <div>
            <div className="flex justify-between text-[10px] text-slate-400 mb-0.5">
              <span>透明度</span>
              <span className="text-amber-400">{luopanOpacity.toFixed(2)}</span>
            </div>
            <input
              type="range" min={0} max={100} value={Math.round(luopanOpacity * 100)}
              onChange={e => setLuopanOpacity(Number(e.target.value) / 100)}
              className="w-full h-1.5 accent-amber-500 cursor-pointer"
            />
          </div>

          {/* 盘色 */}
          <div>
            <div className="flex justify-between text-[10px] text-slate-400 mb-1">
              <span>盘色</span>
              <span className="text-amber-400">{LUOPAN_THEMES.find(t => t.id === luopanColor)?.label ?? '琥珀'}</span>
            </div>
            <div className="flex items-center gap-1.5">
              {LUOPAN_THEMES.map(t => (
                <button
                  key={t.id}
                  onClick={() => setLuopanColor(t.id)}
                  title={t.label}
                  className={`w-4 h-4 rounded-full border transition-all cursor-pointer ${luopanColor === t.id ? 'ring-2 ring-amber-300 scale-110' : 'border-[#2a2a4e] hover:scale-110'}`}
                  style={{ background: t.bg, boxShadow: `inset 0 0 0 2px ${t.ring}` }}
                />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
