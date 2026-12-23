/**
 * 阴宅面板 · 浮层集合（阶段1-11 拆分）
 *
 * 从 FengshuiYinPanel 拆出三块 OverlaySlot 浮层：
 *   - top-center：Cesium 要素拾取信息卡（含"修正此要素"写手动覆盖）
 *   - bottom-center：Cesium 引导 / 未选择提示条
 *   - modal：城市切换确认弹窗
 */

import React from 'react';
import { X } from 'lucide-react';
import { Button } from '../../ui/button.tsx';
import { OverlaySlot } from './OverlayLayout';
import { useYinOverrideStore } from '../../../stores/yinOverrideStore';
import type { CesiumPickInfo } from './useCesiumScene';

interface YinPanelOverlaysProps {
  cesiumPickInfo: CesiumPickInfo | null;
  setCesiumPickInfo: (v: CesiumPickInfo | null) => void;
  viewMode: string;
  hasReport: boolean;
  loading: boolean;
  selectedPoint: [number, number] | null;
  selectedCity: string;
  pendingCity: string | null;
  confirmCitySwitch: () => void;
  cancelCitySwitch: () => void;
}

export default function YinPanelOverlays({
  cesiumPickInfo, setCesiumPickInfo, viewMode, hasReport, loading,
  selectedPoint, selectedCity, pendingCity, confirmCitySwitch, cancelCitySwitch,
}: YinPanelOverlaysProps) {
  return (
    <>
      {/* ===== 顶部居中信息卡（top-center 插槽）：Cesium 要素拾取 ===== */}
      {cesiumPickInfo && (
        <OverlaySlot slot="top-center">
          <div
            className="rounded-xl p-3 max-w-[320px]"
            style={{ background: 'rgba(10,10,26,0.92)', backdropFilter: 'blur(8px)', border: '1px solid rgba(251,191,36,0.4)' }}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="text-xs text-amber-300 font-bold">{cesiumPickInfo.title}</div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setCesiumPickInfo(null)}
                className="text-slate-500 hover:text-slate-300 hover:bg-transparent h-auto w-auto p-0 shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </Button>
            </div>
            {cesiumPickInfo.detail && (
              <div className="text-[10px] text-slate-300 mt-1 leading-relaxed">{cesiumPickInfo.detail}</div>
            )}
            {/* 修正此要素（阶段一）：编辑态且选中目标时写入目标要素，否则快捷设为穴位 */}
            {cesiumPickInfo.latlng && (
              <Button
                variant="outline"
                onClick={() => {
                  const ovStore = useYinOverrideStore.getState();
                  const target = (ovStore.editMode && ovStore.editTarget && ovStore.editTarget !== 'dragonVein')
                    ? ovStore.editTarget : 'xuePosition';
                  ovStore.setOverride(target, cesiumPickInfo.latlng);
                  setCesiumPickInfo(null);
                }}
                className="mt-2 w-full px-2 py-1 h-auto rounded-lg border border-sky-500/40 text-sky-300 text-[10px] hover:bg-sky-600/10 hover:border-sky-500/40 hover:text-sky-300"
              >
                ✏️ 修正此要素（写入手动修正）
              </Button>
            )}
          </div>
        </OverlaySlot>
      )}

      {/* ===== 底部提示条（bottom-center 插槽）：Cesium 引导 / 未选择提示 ===== */}
      {viewMode === 'cesium3d' && !hasReport && !loading ? (
        <OverlaySlot slot="bottom-center">
          <div
            className="px-4 py-2 rounded-xl text-xs text-slate-200 pointer-events-none"
            style={{ background: 'rgba(10,10,26,0.85)', backdropFilter: 'blur(6px)', border: '1px solid rgba(56,189,248,0.35)' }}
          >
            🌍 点击地球选择分析中心，或 Shift+拖拽框选范围，再点“开始寻龙点穴”
          </div>
        </OverlaySlot>
      ) : (!selectedPoint && !loading && !hasReport) ? (
        <OverlaySlot slot="bottom-center">
          <div
            className="px-4 py-2 rounded-xl text-xs text-slate-300"
            style={{ background: 'rgba(10,10,26,0.85)', backdropFilter: 'blur(6px)', border: '1px solid rgba(42,42,78,0.5)' }}
          >
            {selectedCity ? `已选择 ${selectedCity}，点击地图选择分析中心，或 Shift+拖拽框选区域` : '请先选择城市'}
          </div>
        </OverlaySlot>
      ) : null}

      {/* ===== 城市切换确认弹窗（modal 插槽） ===== */}
      {pendingCity && (
        <OverlaySlot slot="modal">
          <div
            className="rounded-xl p-4 flex flex-col gap-3"
            style={{ background: 'rgba(15,23,42,0.97)', border: '1px solid rgba(42,42,78,0.8)', minWidth: 240 }}
          >
            <div className="text-sm text-slate-200 font-medium">切换城市</div>
            <div className="text-xs text-slate-400">
              切换到「{pendingCity}」？当前分析结果将保留在右侧面板，地图将移动到新城市。
            </div>
            <div className="flex gap-2 justify-end">
              <Button
                variant="outline"
                onClick={cancelCitySwitch}
                className="px-3 py-1.5 h-auto rounded-lg border border-[#2a2a4e] text-slate-400 text-xs hover:bg-[#1a1a2e] hover:border-[#2a2a4e] hover:text-slate-400"
              >
                取消
              </Button>
              <Button
                variant="outline"
                onClick={confirmCitySwitch}
                className="px-3 py-1.5 h-auto rounded-lg bg-amber-600 text-white text-xs font-medium hover:bg-amber-500 hover:text-white border-transparent"
              >
                确认切换
              </Button>
            </div>
          </div>
        </OverlaySlot>
      )}
    </>
  );
}
