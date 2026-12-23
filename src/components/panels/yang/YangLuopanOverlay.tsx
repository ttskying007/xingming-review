/**
 * 阳宅地图罗盘叠加层（需求①：罗盘显示在图中，而非左侧工具栏）
 * 交互式定向罗盘锚定在所选房屋点上：
 *  - 地图坐标锚定：map.latLngToContainerPoint + move/zoom 事件直改 DOM（避免高频重渲染）
 *  - 复用 ProfessionalLuopanCanvas（18 派别/点击选山/拖拽旋转/滚轮缩放）与
 *    FengshuiLuopanSVG（简化盘 + useLuopanRotation 磁吸拖拽）
 *  - 收起为浮动小按钮；展开时 zIndex 900 盖于展示层中心盘（850）之上
 *  - 仅 2D/卫星模式可用（3D 视图无 Leaflet map 实例）
 */

import React, { useState, useRef, useEffect } from 'react';
import { Compass } from 'lucide-react';
import { Button } from '../../ui/button.tsx';
import FengshuiLuopanSVG from '../../visualizations/FengshuiLuopanSVG';
import ProfessionalLuopanCanvas from '../../visualizations/ProfessionalLuopanCanvas';
import LuopanSizeControl from '../../visualizations/LuopanSizeControl';
import { useLuopanRotation } from '../../../hooks/useLuopanRotation';
import { useLuopanSize } from '../../../hooks/useLuopanSize';

interface YangLuopanOverlayProps {
  /** Leaflet 地图实例（FengshuiYangPanel envMap.map） */
  map: any;
  selectedPoint: [number, number] | null;
  sitting: string;
  facing: string;
  degree: number;
  setDegree: (d: number) => void;
  onSittingChange: (s: string) => void;
  applyDegreeToSitting: (deg: number) => void;
  luopanAuspicious: string[];
  luopanInauspicious: string[];
}

export default function YangLuopanOverlay({
  map, selectedPoint, sitting, facing, degree,
  setDegree, onSittingChange, applyDegreeToSitting,
  luopanAuspicious, luopanInauspicious,
}: YangLuopanOverlayProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [useProLuopan, setUseProLuopan] = useState(true);
  const [luopanPreset, setLuopanPreset] = useState('zonghe_38');
  // 发布前体检：罗盘自由缩放（专业盘尺寸滑块/拖拽可调 + 持久化；简化盘按比例跟随）
  const { size: luopanSize, setSize: setLuopanSize, min: luopanMin, max: luopanMax, reset: resetLuopanSize } =
    useLuopanSize('yang_overlay', 260);
  const anchorRef = useRef<HTMLDivElement>(null);
  const simpleWrapperRef = useRef<HTMLDivElement>(null);

  // 地图坐标锚定：move/zoom 时直改 DOM 位置（不触发 React 重渲染）
  useEffect(() => {
    if (!map || !selectedPoint) return;
    const update = () => {
      const el = anchorRef.current;
      if (!el) return;
      const p = map.latLngToContainerPoint([selectedPoint[0], selectedPoint[1]]);
      el.style.left = `${p.x}px`;
      el.style.top = `${p.y}px`;
    };
    update();
    map.on('move zoom moveend zoomend resize', update);
    return () => {
      map.off('move zoom moveend zoomend resize', update);
    };
  }, [map, selectedPoint]);

  // 简化盘旋转（磁吸24山 + 键盘精调，拖拽结束联动坐向）
  const simpleRotation = useLuopanRotation({
    degree,
    onDegreeChange: setDegree,
    onRotateEnd: applyDegreeToSitting,
    getCenter: () => {
      const el = simpleWrapperRef.current;
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    },
  });

  if (!map || !selectedPoint) return null;

  const proSize = luopanSize;
  // 简化盘保持比例跟随（下限 120px 防过小）
  const simpleSize = Math.max(120, Math.round(luopanSize * 0.58));

  return (
    <div
      ref={anchorRef}
      className="absolute"
      style={{ zIndex: 900, transform: 'translate(-50%, -50%)', pointerEvents: 'none' }}
    >
      {collapsed ? (
        <Button
          onClick={() => setCollapsed(false)}
          title="展开罗盘"
          variant="outline"
          size="icon"
          className="pointer-events-auto rounded-full border-amber-500/50 bg-slate-900/90 shadow-lg hover:scale-105 hover:bg-slate-900/90"
        >
          <Compass className="w-4 h-4 text-amber-400" />
        </Button>
      ) : (
        <div
          className="rounded-2xl flex flex-col items-center"
          style={{
            background: 'rgba(10,10,26,0.85)',
            border: '1px solid rgba(42,42,78,0.6)',
            backdropFilter: 'blur(6px)',
            padding: 6,
            pointerEvents: 'auto',
          }}
        >
          <div className="flex items-center gap-2 mb-1 px-1">
            <LuopanSizeControl
              size={luopanSize}
              setSize={setLuopanSize}
              min={luopanMin}
              max={luopanMax}
              onReset={resetLuopanSize}
              compact
            />
            <Button
              onClick={() => setUseProLuopan(!useProLuopan)}
              variant="ghost"
              className="h-auto px-1 py-0.5 text-[11px] text-slate-400 hover:bg-transparent hover:text-slate-200"
              title={useProLuopan ? '切换为简化罗盘' : '切换为专业罗盘'}
            >
              {useProLuopan ? '简化盘' : '专业盘'}
            </Button>
            <span className="text-[11px] text-amber-400 font-medium">{degree.toFixed(1)}°</span>
            <Button
              onClick={() => setCollapsed(true)}
              variant="ghost"
              className="h-auto px-1 py-0.5 text-[11px] text-slate-400 hover:bg-transparent hover:text-slate-200"
              title="收起罗盘为小按钮"
            >
              收起
            </Button>
          </div>
          {useProLuopan ? (
            <ProfessionalLuopanCanvas
              degree={degree}
              sitting={sitting}
              facing={facing}
              size={proSize}
              auspicious={luopanAuspicious}
              inauspicious={luopanInauspicious}
              preset={luopanPreset}
              onPresetChange={setLuopanPreset}
              onSectorClick={(_layer, sector, deg) => { onSittingChange(sector); setDegree(deg); }}
              onDegreeChange={setDegree}
              onRotateEnd={applyDegreeToSitting}
            />
          ) : (
            <div
              ref={simpleWrapperRef}
              {...simpleRotation.handlers}
              tabIndex={0}
              className="cursor-grab active:cursor-grabbing rounded-full outline-none"
              style={{ touchAction: 'none' }}
              title="拖拽旋转定向（Shift 精调）·←/→ 步进 0.5°·Shift+←/→ 步进 15°"
            >
              <FengshuiLuopanSVG
                degree={degree}
                sitting={sitting}
                facing={facing}
                size={simpleSize}
                onMountainClick={(m, d) => { if (simpleRotation.wasDragged()) return; onSittingChange(m); setDegree(d); }}
                auspicious={luopanAuspicious}
                inauspicious={luopanInauspicious}
              />
            </div>
          )}
          <span className="text-[11px] text-slate-500 mt-1">
            {useProLuopan ? '拖拽旋转·滚轮缩放·「盘面」选18派别·点击选山·Shift精调' : '拖拽旋转定向·磁吸24山'}
          </span>
        </div>
      )}
    </div>
  );
}
