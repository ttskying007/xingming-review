/**
 * 数字孪生 3D 查看器 UI 组件
 *
 * - React 组件包装 Three.js canvas
 * - 工具栏: 切换视角（俯瞰/第一人称）、显示/隐藏图层
 * - 信息面板: 点击家具/宫位显示详细风水分析
 *
 * 架构位置：src/components/visualizations/DigitalTwinViewer.tsx
 */

import { useEffect, useRef, useState, useCallback } from 'react';
import { DigitalTwinEngine, type LayerType, type WindFieldData, type LightFieldData, type StarEnergyData } from '../../engine/fengshui/yang/digital_twin_engine';
import type { FloorPlan } from '../../engine/fengshui/yang/floorplan_models';
import type { QiFlowResult } from '../../engine/fengshui/yang/qi_flow_physics';
import type { ShaMarker3D, ShaMarkersConfig } from '../../engine/fengshui/yang/sha_markers_3d';
import type { ExternalSha3D } from '../../engine/fengshui/yang/external_sha';

// ═══════════════════════════════════════
// Props 定义
// ═══════════════════════════════════════

interface DigitalTwinViewerProps {
  floorPlan: FloorPlan;
  windField?: WindFieldData;
  lightField?: LightFieldData;
  starEnergy?: StarEnergyData;
  /** 气流模拟结果（路径+太极场+涡流+死区） */
  qiFlowResult?: QiFlowResult;
/** 外部计算的煞位标记 (优先于自动生成的) */
  externalShaMarkers3D?: ExternalSha3D[];
  /** 原有：手动传入的煞位标注数据 */
  shaMarkers?: ShaMarker3D[];
  /** 坐向信息（用于自动生成煞位） */
  sitting?: string;
  facing?: string;
  /** 流年（用于自动生成流年煞） */
  year?: number;
  /** 紫白/玄空九星宫位数据（面板已算好，接入 3D 煞曜标识） */
  zibaiPalaces?: ShaMarkersConfig['zibaiPalaces'];
  /** 点击宫位/家具时的回调 */
  onSelect?: (info: { type: string; data: any }) => void;
  className?: string;
}

// ═══════════════════════════════════════
// 图层配置
// ═══════════════════════════════════════

const LAYER_CONFIG: { id: LayerType; label: string; icon: string }[] = [
  { id: 'wind', label: '风场', icon: '🌬️' },
  { id: 'light', label: '光场', icon: '☀️' },
  { id: 'stars', label: '九星', icon: '⭐' },
  { id: 'qiflow', label: '气流', icon: '🌊' },
  { id: 'taiji', label: '太极', icon: '☯️' },
  { id: 'sha', label: '煞位', icon: '⚠️' },
  { id: 'compass', label: '罗盘', icon: '🧭' },
  { id: 'furniture', label: '家具', icon: '🪑' },
];

// ═══════════════════════════════════════
// 组件
// ═══════════════════════════════════════

export default function DigitalTwinViewer({
  floorPlan,
  windField,
  lightField,
  starEnergy,
  qiFlowResult,
  externalShaMarkers3D,
  shaMarkers,
  sitting,
  facing,
  year,
  zibaiPalaces,
  onSelect,
  className = '',
}: DigitalTwinViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<DigitalTwinEngine | null>(null);
  const [viewMode, setViewMode] = useState<'orbit' | 'firstPerson'>('orbit');
  const [layerVisibility, setLayerVisibility] = useState<Record<string, boolean>>({
    wind: true, light: true, stars: true, compass: true, furniture: true,
    qiflow: true, taiji: true, sha: true,
  });
  const [selectedInfo, setSelectedInfo] = useState<{ type: string; data: any } | null>(null);

  // 初始化引擎
  useEffect(() => {
    if (!containerRef.current) return;
    
    const containerId = 'digital-twin-canvas-' + Date.now();
    containerRef.current.id = containerId;
    
    const engine = new DigitalTwinEngine({
      containerId,
      floorPlan,
      wallHeight: 2.8,
      scale: 0.01,
    });
    
    engineRef.current = engine;

    // B2647：实机探针钩子（与 __yang3dDebug/__yin3dDebug 同款诚实口径）——真3D 数字孪生
    // 八图层计数+快照；cleanup 时移除，防野引用
    (window as unknown as { __true3dDebug?: unknown }).__true3dDebug = {
      layerCounts: () => {
        const layers = engine.getLayerGroups();
        const out: Record<string, number> = {};
        layers.forEach((g, k) => { out[k] = g.children.length; });
        return out;
      },
      hasFloorPlan: !!floorPlan,
      roomCount: floorPlan?.rooms?.length ?? 0,
    };

    // 初始俯瞰视角
    engine.setTopView();
    engine.addCompassOverlay();
    
    return () => {
      engine.dispose();
      engineRef.current = null;
      delete (window as unknown as { __true3dDebug?: unknown }).__true3dDebug;
    };
  }, [floorPlan]);

  // 更新风场数据
  useEffect(() => {
    if (engineRef.current && windField) {
      engineRef.current.setWindField(windField);
    }
  }, [windField]);

  // 更新光场数据
  useEffect(() => {
    if (engineRef.current && lightField) {
      engineRef.current.setLightField(lightField);
    }
  }, [lightField]);

  // 更新九星数据
  useEffect(() => {
    if (engineRef.current && starEnergy) {
      engineRef.current.setStarEnergy(starEnergy);
    }
  }, [starEnergy]);

  // 更新气流模拟结果
  useEffect(() => {
    if (engineRef.current && qiFlowResult) {
      engineRef.current.setQiFlowResult(qiFlowResult);
    }
  }, [qiFlowResult]);

  // ── 工具函数：ExternalSha3D → ShaMarker3D 转换 ──
  function convertToShaMarker3D(extMarkers: ExternalSha3D[]): ShaMarker3D[] {
    return extMarkers.map(sha => ({
      direction: 'external',
      position: { x: sha.position3D[0], y: 0, z: sha.position3D[2] },
      category: 'liunian_sha', // 归类为流年煞
      level: sha.severity === 'high' ? 8 : sha.severity === 'medium' ? 5 : 3,
      label: sha.name,
      sublabel: `${sha.distance}m·${sha.description}`,
      color: sha.vizConfig?.ringColor ?? 0xef4444,
      isWarning: sha.severity === 'high',
    }));
  }

  // 更新煞位标注（优先级：外部>手动>自动生成）
  useEffect(() => {
    if (!engineRef.current) return;
    if (externalShaMarkers3D && externalShaMarkers3D.length > 0) {
      // 外部标记优先 (门店外煞评估结果)
      engineRef.current.setShaMarkers(convertToShaMarker3D(externalShaMarkers3D));
    } else if (shaMarkers && shaMarkers.length > 0) {
      engineRef.current.setShaMarkers(shaMarkers);
    } else if (sitting && year) {
      // 自动生成煞位（八宅/流年/坐向 + 紫白九星叠加）
      engineRef.current.generateAndSetShaMarkers({
        sitting,
        facing: facing || sitting,
        year,
        zibaiPalaces,
      });
    }
  }, [externalShaMarkers3D, shaMarkers, sitting, facing, year, zibaiPalaces]);

  // 响应图层可见性变化
  useEffect(() => {
    if (!engineRef.current) return;
    for (const [layer, visible] of Object.entries(layerVisibility)) {
      engineRef.current.setLayerVisible(layer as LayerType, visible);
    }
  }, [layerVisibility]);

  // 响应画布尺寸变化
  useEffect(() => {
    const observer = new ResizeObserver(entries => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        engineRef.current?.resize(width, height);
      }
    });
    if (containerRef.current) observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  // 切换视角
  const handleViewModeChange = useCallback((mode: 'orbit' | 'firstPerson' | 'isometric' | 'south') => {
    setViewMode(mode as any);
    if (!engineRef.current) return;
    switch (mode) {
      case 'orbit': engineRef.current.setTopView(); break;
      case 'firstPerson': engineRef.current.setFirstPersonView(); break;
      case 'isometric': engineRef.current.setIsometricView(); break;
      case 'south': engineRef.current.setSouthFacingView(); break;
    }
  }, []);

  // 切换图层
  const toggleLayer = useCallback((layer: LayerType) => {
    setLayerVisibility(prev => ({ ...prev, [layer]: !prev[layer] }));
  }, []);

  // 点击事件
  const handleCanvasClick = useCallback((e: React.MouseEvent) => {
    if (!engineRef.current) return;
    const result = engineRef.current.raycastAt(e.clientX, e.clientY);
    if (result) {
      setSelectedInfo(result);
      onSelect?.(result);
    } else {
      setSelectedInfo(null);
    }
  }, [onSelect]);

  return (
    <div className={`relative w-full h-full min-h-[400px] ${className}`}>
      {/* 3D Canvas 容器 */}
      <div
        ref={containerRef}
        className="w-full h-full rounded-lg overflow-hidden"
        onClick={handleCanvasClick}
      />
      
      {/* 顶部工具栏 */}
      <div className="absolute top-3 left-3 flex gap-2 flex-wrap">
        {/* 视角切换 */}
        <div className="bg-gray-900/80 backdrop-blur-sm rounded-lg px-3 py-2 flex gap-1">
          {[
            { id: 'orbit', label: '俯瞰' },
            { id: 'isometric', label: '斜视' },
            { id: 'south', label: '南向' },
            { id: 'firstPerson', label: '漫游' },
          ].map(v => (
            <button
              key={v.id}
              className={`px-2 py-1 rounded text-xs transition-colors ${
                viewMode === v.id
                  ? 'bg-blue-600 text-white'
                  : 'text-gray-300 hover:text-white'
              }`}
              onClick={() => handleViewModeChange(v.id as any)}
            >
              {v.label}
            </button>
          ))}
        </div>
        
        {/* 图层控制 */}
        <div className="bg-gray-900/80 backdrop-blur-sm rounded-lg px-3 py-2 flex gap-1">
          {LAYER_CONFIG.map(layer => (
            <button
              key={layer.id}
              className={`px-2 py-1 rounded text-sm transition-all ${
                layerVisibility[layer.id]
                  ? 'bg-green-600/50 text-white'
                  : 'text-gray-500 hover:text-gray-300'
              }`}
              onClick={() => toggleLayer(layer.id)}
              title={layer.label}
            >
              {layer.icon}
            </button>
          ))}
        </div>
      </div>
      
      {/* 右侧信息面板 */}
      {selectedInfo && (
        <div className="absolute top-3 right-3 w-64 bg-gray-900/90 backdrop-blur-sm rounded-lg p-4 text-white text-sm">
          <div className="flex justify-between items-center mb-2">
            <span className="font-bold text-yellow-400">
              {selectedInfo.type === 'palace' ? '宫位信息' : '详情'}
            </span>
            <button
              className="text-gray-400 hover:text-white"
              onClick={() => setSelectedInfo(null)}
            >
              ✕
            </button>
          </div>
          {selectedInfo.type === 'palace' && (
            <div className="space-y-1">
              <p>宫位：第 {selectedInfo.data.palaceId} 宫</p>
              <p>飞星：{selectedInfo.data.star} 星</p>
              <p>五行：{selectedInfo.data.element || '未知'}</p>
            </div>
          )}
        </div>
      )}
      
      {/* 底部图例 */}
      <div className="absolute bottom-3 left-3 bg-gray-900/70 backdrop-blur-sm rounded-lg px-3 py-2 text-xs text-gray-300 flex gap-3 flex-wrap">
        <span>🔴 凶煞</span>
        <span>🟢 吉位</span>
        <span>🟡 九星</span>
        <span>🔵 气流</span>
        <span>☯️ 太极场</span>
        <span className="text-gray-500">| 点击交互</span>
      </div>
    </div>
  );
}
