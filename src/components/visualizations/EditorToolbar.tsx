/**
 * EditorToolbar — 户型编辑器工具栏
 *
 * 提供绘制工具选择、房间类型、尺寸输入、楼层切换等控件
 */

import React from 'react';
import { MousePointer2, Square, Minus, DoorOpen, Grid3X3, CircleDot, Trash2, Download, Armchair } from 'lucide-react';
import type { FurnitureKind } from '../../engine/fengshui/yang/floorplan_models';
import { FURNITURE_KIND_LABELS } from '../../engine/fengshui/yang/floorplan_models';

// ═══════════════════════════════════════
// 类型
// ═══════════════════════════════════════

export type EditorTool = 'select' | 'room' | 'wall' | 'door' | 'window' | 'column' | 'furniture';

interface EditorToolbarProps {
  tool: EditorTool;
  onToolChange: (t: EditorTool) => void;
  roomType: string;
  onRoomTypeChange: (t: string) => void;
  furnitureKind?: FurnitureKind;
  onFurnitureKindChange?: (k: FurnitureKind) => void;
  storeMode?: boolean;
  dimensions: { width: number; height: number };
  onDimensionsChange: (d: { width: number; height: number }) => void;
  floors?: number;
  currentFloor: number;
  onFloorChange: (f: number) => void;
  onDelete: () => void;
  hasSelection: boolean;
  onExport: () => void;
}

// ═══════════════════════════════════════
// 房间类型配置
// ═══════════════════════════════════════

const RESIDENTIAL_ROOM_TYPES = [
  { value: 'living', label: '客厅' },
  { value: 'bedroom', label: '卧室' },
  { value: 'kitchen', label: '厨房' },
  { value: 'bathroom', label: '卫生间' },
  { value: 'study', label: '书房' },
  { value: 'balcony', label: '阳台' },
  { value: 'dining', label: '餐厅' },
  { value: 'storage', label: '储物间' },
];

const STORE_ROOM_TYPES = [
  { value: 'hall', label: '大厅' },
  { value: 'booth', label: '包厢' },
  { value: 'kitchen', label: '厨房' },
  { value: 'warehouse', label: '仓库' },
  { value: 'cashier', label: '收银区' },
  { value: 'rest', label: '休息区' },
  { value: 'bathroom', label: '卫生间' },
  { value: 'storage', label: '储物间' },
];

// 门店/住宅家具种类分组
const STORE_FURNITURE: FurnitureKind[] = ['counter', 'cashier_desk', 'god_of_wealth', 'mirror', 'shelf', 'aquarium', 'desk', 'wardrobe'];
const RESIDENTIAL_FURNITURE: FurnitureKind[] = ['bed', 'sofa', 'stove', 'desk', 'wardrobe', 'mirror', 'aquarium', 'god_of_wealth'];

// ═══════════════════════════════════════
// 组件
// ═══════════════════════════════════════

export function EditorToolbar({
  tool,
  onToolChange,
  roomType,
  onRoomTypeChange,
  furnitureKind,
  onFurnitureKindChange,
  storeMode = false,
  dimensions,
  onDimensionsChange,
  floors = 1,
  currentFloor,
  onFloorChange,
  onDelete,
  hasSelection,
  onExport,
}: EditorToolbarProps) {
  const tools: { id: EditorTool; icon: React.ReactNode; label: string }[] = [
    { id: 'select', icon: <MousePointer2 className="w-3.5 h-3.5" />, label: '选择' },
    { id: 'room', icon: <Square className="w-3.5 h-3.5" />, label: '画房间' },
    { id: 'wall', icon: <Minus className="w-3.5 h-3.5" />, label: '画墙' },
    { id: 'door', icon: <DoorOpen className="w-3.5 h-3.5" />, label: '放门' },
    { id: 'window', icon: <Grid3X3 className="w-3.5 h-3.5" />, label: '放窗' },
    { id: 'column', icon: <CircleDot className="w-3.5 h-3.5" />, label: '标柱' },
    { id: 'furniture', icon: <Armchair className="w-3.5 h-3.5" />, label: '家具' },
  ];

  const roomTypes = storeMode ? STORE_ROOM_TYPES : RESIDENTIAL_ROOM_TYPES;

  return (
    <div className="flex flex-wrap items-center gap-2 p-2 bg-[#12122a] border border-[#2a2a4e] rounded-lg">
      {/* 工具按钮 */}
      <div className="flex gap-1">
        {tools.map(t => (
          <button
            key={t.id}
            onClick={() => onToolChange(t.id)}
            className={`flex items-center gap-1 px-2 py-1 rounded text-[10px] transition-colors ${
              tool === t.id
                ? 'bg-blue-600/30 text-blue-300 border border-blue-500/50'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50 border border-transparent'
            }`}
            title={t.label}
          >
            {t.icon}
            <span className="hidden sm:inline">{t.label}</span>
          </button>
        ))}
      </div>

      {/* 分隔线 */}
      <div className="w-px h-6 bg-[#2a2a4e]" />

      {/* 房间类型（仅在房间工具激活时显示） */}
      {tool === 'room' && (
        <select
          value={roomType}
          onChange={e => onRoomTypeChange(e.target.value)}
          className="text-[10px] bg-[#1a1a3a] border border-[#2a2a4e] rounded px-2 py-1 text-slate-300"
        >
          {roomTypes.map(rt => (
            <option key={rt.value} value={rt.value}>{rt.label}</option>
          ))}
        </select>
      )}

      {/* 家具种类（仅在家具工具激活时显示） */}
      {tool === 'furniture' && onFurnitureKindChange && (
        <select
          value={furnitureKind}
          onChange={e => onFurnitureKindChange(e.target.value as FurnitureKind)}
          className="text-[10px] bg-[#1a1a3a] border border-[#2a2a4e] rounded px-2 py-1 text-slate-300"
        >
          {(storeMode ? STORE_FURNITURE : RESIDENTIAL_FURNITURE).map(k => (
            <option key={k} value={k}>{FURNITURE_KIND_LABELS[k]}</option>
          ))}
        </select>
      )}

      {/* 尺寸输入 */}
      <div className="flex items-center gap-1 text-[10px] text-slate-400">
        <span>W:</span>
        <input
          type="number"
          value={dimensions.width}
          onChange={e => onDimensionsChange({ ...dimensions, width: Number(e.target.value) || 800 })}
          className="w-14 bg-[#1a1a3a] border border-[#2a2a4e] rounded px-1 py-0.5 text-slate-300 text-[10px]"
          step={50}
          min={300}
          max={3000}
        />
        <span>H:</span>
        <input
          type="number"
          value={dimensions.height}
          onChange={e => onDimensionsChange({ ...dimensions, height: Number(e.target.value) || 600 })}
          className="w-14 bg-[#1a1a3a] border border-[#2a2a4e] rounded px-1 py-0.5 text-slate-300 text-[10px]"
          step={50}
          min={300}
          max={3000}
        />
      </div>

      {/* 楼层切换 */}
      {floors > 1 && (
        <>
          <div className="w-px h-6 bg-[#2a2a4e]" />
          <div className="flex gap-1">
            {Array.from({ length: floors }, (_, i) => i + 1).map(f => (
              <button
                key={f}
                onClick={() => onFloorChange(f)}
                className={`px-2 py-0.5 rounded text-[10px] ${
                  currentFloor === f
                    ? 'bg-amber-600/30 text-amber-300 border border-amber-500/50'
                    : 'text-slate-500 hover:text-slate-300 border border-transparent'
                }`}
              >
                {f}F
              </button>
            ))}
          </div>
        </>
      )}

      {/* 操作按钮 */}
      <div className="ml-auto flex gap-1">
        {hasSelection && (
          <button
            onClick={onDelete}
            className="flex items-center gap-1 px-2 py-1 rounded text-[10px] text-red-400 hover:bg-red-900/30 border border-transparent hover:border-red-500/30"
          >
            <Trash2 className="w-3 h-3" />
            删除
          </button>
        )}
        <button
          onClick={onExport}
          className="flex items-center gap-1 px-2 py-1 rounded text-[10px] text-emerald-400 hover:bg-emerald-900/30 border border-transparent hover:border-emerald-500/30"
        >
          <Download className="w-3 h-3" />
          确认
        </button>
      </div>
    </div>
  );
}
