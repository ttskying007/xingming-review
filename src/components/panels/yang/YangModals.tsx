/**
 * 阳宅弹层集合（阶段2 W4 瘦身：自 FengshuiYangPanel.tsx JSX 原样平移）
 * 户型图编辑器弹层 + 户型 3D 科技预览弹层（House3DScene 懒加载随迁）。
 */

import React from 'react';
import { Compass, Ruler, X } from 'lucide-react';
import FloorPlanEditor from '../../visualizations/FloorPlanEditor';
import type { FloorPlan } from '../../../engine/fengshui/yang/floorplan_models.ts';
import type { YangDerived } from './useYangDerived';

const House3DSceneLazy = React.lazy(() => import('../../visualizations/House3DScene'));

interface YangModalsProps {
  derived: YangDerived;
  showFloorPlan: boolean;
  onCloseFloorPlan: () => void;
  showHouse3D: boolean;
  onCloseHouse3D: () => void;
  floorPlan: FloorPlan;
  setFloorPlan: React.Dispatch<React.SetStateAction<FloorPlan>>;
  house3DQiFlow: any;
}

export default function YangModals({
  derived, showFloorPlan, onCloseFloorPlan, showHouse3D, onCloseHouse3D,
  floorPlan, setFloorPlan, house3DQiFlow,
}: YangModalsProps) {
  const { roomLuckData, liushiResult, houseMarkers, houseLiunianMarkers } = derived;

  return (
    <>
      {/* 户型图编辑器弹层 */}
      {showFloorPlan && (
        <div
          className="absolute inset-0 flex flex-col p-4"
          style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)', zIndex: 2000 }}
        >
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm text-slate-200 font-bold flex items-center gap-2">
              <Ruler className="w-4 h-4 text-emerald-400" />
              户型图编辑器
            </h3>
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-slate-500">编辑完成后关闭即可自动同步</span>
              <button
                onClick={onCloseFloorPlan}
                className="p-1 rounded-lg bg-[#1a1a2e] border border-[#2a2a4e] text-slate-400 hover:text-slate-200 cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="flex-1 min-h-0">
            <FloorPlanEditor
              initialFloorPlan={floorPlan}
              onFloorPlanChange={setFloorPlan}
              roomLuck={roomLuckData}
              liushiAnnotations={liushiResult?.annotations}
              stageWidth={780}
            />
          </div>
        </div>
      )}

      {/* 户型 3D 科技预览弹层 */}
      {showHouse3D && (
        <div
          className="absolute inset-0 flex flex-col p-4"
          style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)', zIndex: 2000 }}
        >
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm text-slate-200 font-bold flex items-center gap-2">
              <Compass className="w-4 h-4 text-cyan-400" />
              户型 3D 科技场景
            </h3>
            <button
              onClick={onCloseHouse3D}
              className="p-1 rounded-lg bg-[#1a1a2e] border border-[#2a2a4e] text-slate-400 hover:text-slate-200 cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex-1 min-h-0 flex items-center justify-center">
            <React.Suspense fallback={<div className="text-slate-500 text-xs">3D 场景加载中...</div>}>
              <House3DSceneLazy
                floorPlan={floorPlan}
                roomLuck={roomLuckData}
                qiFlowResult={house3DQiFlow}
                markers={houseMarkers}
                liunianMarkers={houseLiunianMarkers}
                width={820}
                height={500}
              />
            </React.Suspense>
          </div>
        </div>
      )}
    </>
  );
}
