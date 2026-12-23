/**
 * 33层专业风水罗盘 Canvas 渲染组件（2D 薄壳）
 *
 * 绘制核心已抽至 luopan_canvas_core.ts（与 React 无关，供 2D 和 3D 复用），
 * 本组件保留 DPR 设置、滚轮缩放、点击/悬停命中检测与图层侧边栏等 React 交互。
 * R1：离屏盘面缓存（静态33层一次绘制，动态天池/指针逐帧叠加）+ 拖拽旋转
 *（useLuopanRotation：惯性/磁吸/双指/键盘），传入 onDegreeChange 即启用。
 */

import React, { useRef, useEffect, useState, useCallback, useMemo } from 'react';
import {
  LUOPAN_33_LAYERS,
  LuopanLayer,
  isLayerVisible,
  getGroupZoomThreshold,
  degreeToSectorIndex,
  sectorToCenterDegree,
} from '../../engine/fengshui/luopan_data';
import {
  LUOPAN_18_PRESETS,
  getPresetById,
  getPresetsByGroup,
  type LuopanPreset,
} from '../../engine/fengshui/luopan_presets';
import {
  renderLuopanDial, drawCenter, drawFacingPointer, LUOPAN_THEME_DEFAULT,
  type LayerLayout, type LuopanRenderLayout, type LuopanTheme,
} from './luopan_canvas_core';
import { useLuopanRotation } from '../../hooks/useLuopanRotation';

// ===== Props =====

interface ProfessionalLuopanProps {
  degree?: number;
  sitting?: string;
  facing?: string;
  size?: number;
  /** 背景：'transparent'=仅圆盘底色（外接圆外透明），缺省 '#0f172a' 全不透明 */
  background?: string;
  auspicious?: string[];
  inauspicious?: string[];
  onSectorClick?: (layer: string, sector: string, degree: number) => void;
  /** R14：盘面预设 id，缺省 'zonghe_38'（三十八层综合盘） */
  preset?: string;
  /** R14：盘面预设切换回调 */
  onPresetChange?: (presetId: string) => void;
  /** G62b：盘面主题（缺省琥珀） */
  theme?: LuopanTheme;
  /** R1：拖拽/键盘旋转回调（提供即启用旋转交互） */
  onDegreeChange?: (deg: number) => void;
  /** R1：一次旋转交互结束（含惯性/磁吸后），用于坐山联动 */
  onRotateEnd?: (deg: number) => void;
}

interface HoverInfo {
  layerName: string;
  sectorLabel: string;
  description: string;
  x: number;
  y: number;
}

// ===== Constants =====

const ZOOM_MIN = 0.8;
const ZOOM_MAX = 5.0;

const GROUP_LABELS: Record<LuopanLayer['group'], string> = {
  core: '核心',
  inner: '内层',
  middle: '中层',
  outer: '外层',
};

const GROUP_DOT_COLORS: Record<LuopanLayer['group'], string> = {
  core: '#fbbf24',
  inner: '#34d399',
  middle: '#60a5fa',
  outer: '#a78bfa',
};

// 绘制逻辑（getVisibleLayers/shouldDrawText/calcFontSize/drawLayer/drawCenter）已迁至 luopan_canvas_core.ts

// ===== Component =====

export default function ProfessionalLuopanCanvas({
  degree = 0,
  sitting = '子',
  facing = '午',
  size = 600,
  background = '#0f172a',
  auspicious = [],
  inauspicious = [],
  onSectorClick,
  preset = 'zonghe_38',
  onPresetChange,
  theme,
  onDegreeChange,
  onRotateEnd,
}: ProfessionalLuopanProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [zoom, setZoom] = useState(1);
  const [hoverInfo, setHoverInfo] = useState<HoverInfo | null>(null);
  const [showSidebar, setShowSidebar] = useState(false);
  const [showPresetSelector, setShowPresetSelector] = useState(false);

  // R14：当前盘面预设 & 过滤后的层列表
  const currentPreset = useMemo(() => getPresetById(preset), [preset]);
  const filteredLayers = useMemo(() => {
    if (!currentPreset) return LUOPAN_33_LAYERS;
    const idSet = new Set(currentPreset.layerIds);
    return LUOPAN_33_LAYERS.filter(l => idSet.has(l.id));
  }, [currentPreset]);

  const auspiciousSet = useMemo(() => new Set(auspicious), [auspicious]);
  const inauspiciousSet = useMemo(() => new Set(inauspicious), [inauspicious]);

  // Layout storage for click/hover detection
  const layoutRef = useRef<{
    layers: LayerLayout[];
    centerR: number;
    cx: number;
    cy: number;
    maxR: number;
  }>({ layers: [], centerR: 0, cx: 0, cy: 0, maxR: 0 });

  // R1：离屏盘面缓存（key 变化才重绘33层；degree 变化只重画天池+指针）
  const dialCacheRef = useRef<{ canvas: HTMLCanvasElement; key: string; layout: LuopanRenderLayout } | null>(null);

  // Main draw function（盘面走离屏缓存，动态层逐帧叠加）
  const drawAll = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // High DPI support
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
      canvas.width = size * dpr;
      canvas.height = size * dpr;
      canvas.style.width = `${size}px`;
      canvas.style.height = `${size}px`;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 盘面缓存命中判定（degree 不进 key）
    const key = `${size}|${dpr}|${zoom}|${sitting}|${facing}|${auspicious.join(',')}|${inauspicious.join(',')}`;
    let cache = dialCacheRef.current;
    if (!cache || cache.key !== key) {
      const off = cache?.canvas ?? document.createElement('canvas');
      off.width = size * dpr;
      off.height = size * dpr;
      const offCtx = off.getContext('2d');
      if (!offCtx) return;
      offCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const layout = renderLuopanDial(offCtx, {
        size, zoom, degree, sitting, facing, background, auspiciousSet, inauspiciousSet,
        layers: filteredLayers,
        theme: theme ?? LUOPAN_THEME_DEFAULT,
      });
      cache = { canvas: off, key, layout };
      dialCacheRef.current = cache;
    }

    // 合成：贴盘面 + 天池 + 朝向指针
    ctx.drawImage(cache.canvas, 0, 0, size, size);
    const layout = cache.layout;
    drawCenter(ctx, layout.cx, layout.cy, layout.centerR, degree, sitting, facing, zoom, theme ?? LUOPAN_THEME_DEFAULT);
    if (onDegreeChange) drawFacingPointer(ctx, layout, degree);
    layoutRef.current = layout;
  }, [zoom, degree, sitting, facing, size, background, auspicious, inauspicious, auspiciousSet, inauspiciousSet, onDegreeChange, theme]);

  useEffect(() => {
    drawAll();
  }, [drawAll]);

  // Wheel zoom (native listener for passive: false)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY > 0 ? -0.2 : 0.2;
      setZoom(prev => {
        const next = Math.round((prev + delta) * 10) / 10;
        return Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, next));
      });
    };
    canvas.addEventListener('wheel', handleWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', handleWheel);
  }, []);

  // R1：拖拽旋转（惯性/磁吸/双指捏合，onDegreeChange 提供才启用）
  const rotation = useLuopanRotation({
    degree,
    onDegreeChange: onDegreeChange ?? (() => {}),
    onRotateEnd,
    disabled: !onDegreeChange,
    getCenter: () => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    },
    onZoomDelta: (factor) => {
      setZoom(prev => Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, Math.round(prev * factor * 10) / 10)));
    },
  });

  // Click handler
  const handleClick = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!onSectorClick) return;
    if (rotation.wasDragged()) return; // 拖拽旋转后抑制误触
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const { layers, cx, cy } = layoutRef.current;

    const dx = x - cx;
    const dy = y - cy;
    const dist = Math.sqrt(dx * dx + dy * dy);

    const clickedLayer = layers.find(l => dist >= l.innerR && dist <= l.outerR);
    if (!clickedLayer) return;

    const canvasAngle = Math.atan2(dy, dx);
    const compassAngle = ((canvasAngle * 180 / Math.PI + 90) % 360 + 360) % 360;

    const sectorIdx = degreeToSectorIndex(
      compassAngle,
      clickedLayer.layer.sectors,
      clickedLayer.layer.offset,
    );
    const sectorLabel = clickedLayer.layer.labels[sectorIdx] ?? '';
    const sectorDegree = sectorToCenterDegree(
      sectorIdx,
      clickedLayer.layer.sectors,
      clickedLayer.layer.offset,
    );

    onSectorClick(clickedLayer.layer.name, sectorLabel, sectorDegree);
  }, [onSectorClick, rotation]);

  // Mouse move (hover)
  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const { layers, cx, cy, centerR } = layoutRef.current;

    const dx = x - cx;
    const dy = y - cy;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist <= centerR) {
      setHoverInfo({
        layerName: '天池',
        sectorLabel: `${sitting}→${facing}`,
        description: `坐${sitting}向${facing}，${degree.toFixed(1)}°`,
        x, y,
      });
      return;
    }

    const hoveredLayer = layers.find(l => dist >= l.innerR && dist <= l.outerR);
    if (!hoveredLayer) {
      setHoverInfo(null);
      return;
    }

    const canvasAngle = Math.atan2(dy, dx);
    const compassAngle = ((canvasAngle * 180 / Math.PI + 90) % 360 + 360) % 360;
    const sectorIdx = degreeToSectorIndex(
      compassAngle,
      hoveredLayer.layer.sectors,
      hoveredLayer.layer.offset,
    );
    const sectorLabel = hoveredLayer.layer.labels[sectorIdx] ?? '';

    setHoverInfo({
      layerName: hoveredLayer.layer.name,
      sectorLabel,
      description: hoveredLayer.layer.description ?? '',
      x, y,
    });
  }, [sitting, facing, degree]);

  const handleMouseLeave = useCallback(() => {
    setHoverInfo(null);
  }, []);

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <canvas
        ref={canvasRef}
        data-report-capture="yang_luopan:罗盘立向图（二十四山）"
        onClick={handleClick}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        onPointerDown={rotation.handlers.onPointerDown}
        onPointerMove={rotation.handlers.onPointerMove}
        onPointerUp={rotation.handlers.onPointerUp}
        onPointerCancel={rotation.handlers.onPointerCancel}
        onKeyDown={rotation.handlers.onKeyDown}
        tabIndex={onDegreeChange ? 0 : undefined}
        className={`rounded-full outline-none ${onDegreeChange ? 'cursor-grab active:cursor-grabbing' : ''}`}
        style={{ touchAction: 'none' }}
        title={onDegreeChange ? '拖拽旋转定向 · Shift拖拽精调 · ←→键微调' : undefined}
      />

      {/* Zoom indicator */}
      <div className="absolute top-1 left-1 px-2 py-0.5 rounded text-[11px] text-amber-400 bg-black/60 pointer-events-none">
        {zoom.toFixed(1)}x
      </div>

      {/* Reset zoom button */}
      <button
        onClick={() => setZoom(1)}
        className="absolute bottom-1 left-1 px-2 py-0.5 rounded text-[11px] text-slate-400 bg-black/60 hover:bg-black/80 cursor-pointer"
      >
        重置
      </button>

      {/* Sidebar toggle */}
      <button
        onClick={() => setShowSidebar(!showSidebar)}
        className="absolute top-1 right-1 px-2 py-0.5 rounded text-[11px] text-slate-300 bg-black/60 hover:bg-black/80 cursor-pointer"
      >
        {showSidebar ? '隐藏' : `${currentPreset?.name ?? '33层'}`}
      </button>

      {/* R14：盘面预设选择器 */}
      {onPresetChange && (
        <>
          <button
            onClick={() => setShowPresetSelector(!showPresetSelector)}
            className="absolute top-1 left-8 px-2 py-0.5 rounded text-[11px] text-amber-300 bg-black/60 hover:bg-black/80 cursor-pointer"
          >
            {showPresetSelector ? '关闭' : '盘面'}
          </button>
          {showPresetSelector && (
            <div
              className="absolute top-7 left-8 rounded-lg overflow-y-auto z-10"
              style={{
                background: 'rgba(10,10,26,0.95)',
                border: '1px solid rgba(42,42,78,0.6)',
                width: 200,
                maxHeight: size - 40,
              }}
            >
              <div className="px-2 py-1 text-[11px] text-slate-500 border-b border-[#2a2a4e]">阳宅盘面</div>
              {LUOPAN_18_PRESETS.filter(p => p.group === 'yang').map(p => (
                <button
                  key={p.id}
                  onClick={() => { onPresetChange(p.id); setShowPresetSelector(false); }}
                  className={`w-full px-2 py-1 text-left text-[11px] cursor-pointer transition-colors ${
                    preset === p.id
                      ? 'bg-amber-600/30 text-amber-300'
                      : 'text-slate-300 hover:bg-[#1a1a2e]'
                  }`}
                  title={p.description}
                >
                  {p.name}
                </button>
              ))}
              <div className="px-2 py-1 text-[11px] text-slate-500 border-b border-t border-[#2a2a4e]">阴宅盘面</div>
              {LUOPAN_18_PRESETS.filter(p => p.group === 'yin').map(p => (
                <button
                  key={p.id}
                  onClick={() => { onPresetChange(p.id); setShowPresetSelector(false); }}
                  className={`w-full px-2 py-1 text-left text-[11px] cursor-pointer transition-colors ${
                    preset === p.id
                      ? 'bg-amber-600/30 text-amber-300'
                      : 'text-slate-300 hover:bg-[#1a1a2e]'
                  }`}
                  title={p.description}
                >
                  {p.name}
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {/* Layer sidebar */}
      {showSidebar && (
        <div
          className="absolute top-7 right-1 rounded-lg overflow-y-auto"
          style={{
            background: 'rgba(10,10,26,0.92)',
            border: '1px solid rgba(42,42,78,0.6)',
            width: 170,
            maxHeight: size - 40,
            zIndex: 10,
          }}
        >
          <div className="px-2 py-1 text-[11px] text-slate-500 border-b border-[#2a2a4e]">
            {currentPreset?.name ?? '33层'} · 点击跳转缩放
          </div>
          {filteredLayers.map(layer => {
            const visible = isLayerVisible(layer, zoom);
            return (
              <button
                key={layer.id}
                onClick={() => {
                  const threshold = getGroupZoomThreshold(layer.group);
                  setZoom(Math.max(threshold, 1));
                }}
                className={`w-full flex items-center gap-1.5 px-2 py-1 text-left text-[11px] cursor-pointer transition-colors ${
                  visible ? 'text-slate-200 hover:bg-[#1a1a2e]' : 'text-slate-600'
                }`}
                title={layer.description}
              >
                <span
                  className="inline-block w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: visible ? GROUP_DOT_COLORS[layer.group] : '#333' }}
                />
                <span className="shrink-0 text-slate-500">{layer.id.toString().padStart(2, '0')}</span>
                <span className="truncate">{layer.name}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Hover tooltip */}
      {hoverInfo && (
        <div
          className="absolute pointer-events-none rounded-lg px-2 py-1 z-20"
          style={{
            left: Math.min(hoverInfo.x + 10, size - 170),
            top: Math.min(hoverInfo.y + 10, size - 60),
            background: 'rgba(10,10,26,0.95)',
            border: '1px solid rgba(90,90,154,0.6)',
            maxWidth: 160,
          }}
        >
          <div className="text-[10px] text-amber-400 font-medium">{hoverInfo.layerName}</div>
          <div className="text-[10px] text-slate-300">{hoverInfo.sectorLabel}</div>
          {hoverInfo.description && (
            <div className="text-[11px] text-slate-500 mt-0.5 leading-tight">{hoverInfo.description}</div>
          )}
        </div>
      )}
    </div>
  );
}
