/**
 * 阴宅面板 · 地图容器四视图分支（cesium3d / 3d-dragon / 3d / 2d）
 *
 * 从 FengshuiYinPanel 拆出（阶段1-11 面板拆分）：
 * 三套懒加载可视化组件（TerrainMap / Terrain3DView / YinTerrain3DScene）与
 * Cesium 容器 div；派生数据整体消费 useYinDerived 的返回对象。
 */

import React from 'react';
import type { XuePoint } from '../../../engine/fengshui/types';
import type { YinDerived } from './useYinDerived';
import type { YinViewMode } from './YinToolbar';
import { simplifyPolyline } from '../../../engine/fengshui/yin/xingjia_sketch';
import { buildDemBadge } from './yin_dem_badge';
import type { WaterFeature } from '../../../engine/fengshui/types';

/** 水法渲染抽稀：元辰/随龙等水系路径 60m 采样在全图缩放下节点过密（用户实机反馈），
 *  DP 抽稀 25m 容差保持走势、去除锯齿冗余 */
function simplifyWaterFeatures(ws: WaterFeature[]): WaterFeature[] {
  return ws.map(w => ({
    ...w,
    path: w.path && w.path.length > 2 ? simplifyPolyline(w.path, 25) : w.path,
  }));
}
import type { XueHeatmapResult } from '../../../engine/fengshui/yin/xue_heatmap';
import type { DEMGrid } from '../../../engine/fengshui/yin/terrain';
import type { GeoPolylineFeature } from '../../../engine/fengshui/yin/yin_terrain_3d_engine';
import { useEnvFeatureStore } from '../../../stores/envFeatureStore';
// G62b：罗盘盘面主题解析（2D/3D 同源）
import { getLuopanTheme } from '../../visualizations/luopan_canvas_core';
import { useLayerDisplayStore } from '../../../stores/layerDisplayStore';
import VeinListPanel from './VeinListPanel';
import YinCorrectionLayer from './YinCorrectionLayer';

/** 延迟加载地图组件 */
const TerrainMapLazy = React.lazy(() => import('../../visualizations/TerrainMap'));
/** 延迟加载3D地形组件（MapLibre） */
const Terrain3DViewLazy = React.lazy(() => import('../../visualizations/Terrain3DView'));
/** 延迟加载3D寻龙点穴场景（Three.js） */
const YinTerrain3DSceneLazy = React.lazy(() => import('../../visualizations/YinTerrain3DScene'));

interface YinMapViewProps {
  viewMode: YinViewMode;
  setViewMode: (m: YinViewMode) => void;
  derived: YinDerived;
  fullDemData: DEMGrid | null;
  mapCenter: [number, number];
  mapZoom: number;
  selectedPoint: [number, number] | null;
  activeXueIndex: number;
  setActiveXueIndex: (i: number) => void;
  showSubBranches: boolean;
  layers: Record<string, boolean>;
  toggleLayer: (layer: string, visible: boolean) => void;
  luopanLayers: number;
  luopanOpacity: number;
  /** 发布前体检：罗盘尺寸（只读透传 TerrainMap，控制条在 YinToolbar） */
  luopanSize: number;
  /** G62b：罗盘盘色 id（2D/3D 同源，缺省琥珀） */
  luopanColor?: string;
  onMapClick: (latlng: [number, number]) => void;
  onBboxSelect: (bbox: [number, number, number, number]) => void;
  /** B3297：寻穴范围圆（与引擎 xueCircleMask 同源） */
  searchRangeCircle?: { centerLat: number; centerLng: number; radiusKm: number; mode: 'strict' | 'prefer' } | null;
  /** B3302：影像识别结果（建筑轮廓/道路线段/水缘 → 2D 叠加） */
  imageryResult?: import('../../../engine/fengshui/yin/imagery_client').ImageryAnalysisResult | null;
  onXueClick: (index: number) => void;
  cesiumContainerRef: React.RefObject<HTMLDivElement | null>;
  /** P2-A6：Cesium 首次进入加载进度（chunk 下载 + 场景绘制） */
  cesiumLoading?: boolean;
  /** R2a：Leaflet 地图就绪回调（暴露 map/L 供外环境绘制层挂载） */
  onMapReady?: (map: any, L: any) => void;
  /** M5 节点拖拽：编辑模式下过峡点可拖拽，dragend 写 override */
  editMode?: boolean;
  /** AI 影像辅助脊线参考线（面板端触发 /api/vision/assist 后传入；仅展示层虚线） */
  aiVisualHints?: { points: [number, number][]; confidence: number; simulated: true; disclaimer: string }[];
  onGorgeDrag?: (pos: [number, number]) => void;
}

export default function YinMapView({
  viewMode, setViewMode, derived, fullDemData, mapCenter, mapZoom, selectedPoint,
  activeXueIndex, setActiveXueIndex, showSubBranches, layers, toggleLayer,
  luopanLayers, luopanOpacity, luopanSize, luopanColor, onMapClick, onBboxSelect, onXueClick, cesiumContainerRef, cesiumLoading,
  searchRangeCircle,
  imageryResult,
  onMapReady, editMode, onGorgeDrag, aiVisualHints,
}: YinMapViewProps) {
  const {
    mainResult, dragonVeins, activePoint, fourSymbolsData, waterFeaturesData, waterGateData,
    veinStandard, veinStandardWarnings,
    facingMountainData, tableMountainData, leShanData, guiShanData,
    mingTangData, dragonFeaturesData, demGridData, facingDegree,
    sittingMountainName, mergedAnnotations, sketchAnnotations,
    luMaGuiRenData, huangQuanData, nineStarData, suiLongWaterData, yuanChenWaterData, mountainLayersData, mountainLayersBasisData,
    mingTangDetailData, qinXingData, qinXingListData, satelliteIndexData, sandOrientationData,
    terrainXuePoints, filteredGorges, filteredPeels, filteredNodes,
  } = derived;
  // 龙脉重构决策②：AI 视觉参考线由面板端获取后传入，本组件只负责虚线渲染
  const hintAnnotations = React.useMemo(() => {
    if (!aiVisualHints || aiVisualHints.length === 0) return [];
    return aiVisualHints.map((h, i) => ({
      id: `ai_visual_hint_${i}`,
      category: 'dragon' as const,
      tone: 'neutral' as const,
      geometry: { kind: 'polyline', path: h.points } as never,
      label: `AI 影像辅助·模拟建议线（置信 ${Number.isFinite(Number(h.confidence)) ? `${Math.round(Number(h.confidence) * 100)}%` : '未定'}）`,
      detail: `${h.disclaimer}<br/>线段来源：AI 视觉模型描述的山脊走向，仅供参考纠偏`,
      priority: 4,
      style: { color: '#d97706', weight: 2.5, opacity: 0.85, dashArray: '10,6' },
    }));
  }, [aiVisualHints]);
  // 龙脉单脉调试：veinHidden 按索引隐藏（Key = `龙脉:idx`），清单面板可独立开关
  const veinHidden = useLayerDisplayStore((s) => s.veinHidden);
  // 龙脉重构阶段五：人工校正层——校正开启时 onMapClick 坐标同步为补丁取点
  const [correctionClickCoord, setCorrectionClickCoord] = React.useState<[number, number] | null>(null);
  const handleMapClickForCorrection = React.useCallback(
    (latlng: [number, number]) => {
      setCorrectionClickCoord(latlng);
      onMapClick(latlng);
    },
    [onMapClick],
  );
  const visibleVeins = React.useMemo(() => {
    if (!dragonVeins || dragonVeins.length === 0) return dragonVeins;
    return dragonVeins.filter((v: any, i: number) => !veinHidden[`龙脉:${i}`]);
  }, [dragonVeins, veinHidden]);

  // R4：R2a 手动外环境特征同步入 3D 寻龙场景
  const envFeatures = useEnvFeatureStore(s => s.features);

  // F3：合并标注稳定引用（避免每次渲染新建数组触发 TerrainMap/Cesium 标注重建）
  const mapAnnotations = React.useMemo(
    () => [...mergedAnnotations, ...sketchAnnotations, ...(hintAnnotations as never[])],
    [mergedAnnotations, sketchAnnotations, hintAnnotations],
  );

  /**
   * B4765 —— **合成/降级地形必须在图上标出来**（不只是结果面板里一行小字）：
   * 3D 里"高斯山包"看起来就是真山，用户会把它当测绘数据来读（B3767/B4043 同族）。
   */
  const demBadge = React.useMemo(
    () => buildDemBadge((mainResult?.details as { dem?: never } | undefined)?.dem as never),
    [mainResult],
  );

  return (
    // R9：阴宅叠加层容器打标（导出采集 → yin_fiveEval 章节附图）
    <div data-report-capture="yin_fiveEval:阴宅叠加标注（龙砂水穴向）" className="relative w-full h-full">
      {demBadge && (
        <div
          data-testid="yin_dem_badge"
          className={`absolute ${viewMode === '3d' ? 'bottom-14' : 'bottom-24'} left-2 z-[500] max-w-[70%] rounded border px-2 py-1 text-[10px] backdrop-blur ${
            demBadge.tone === 'warn'
              ? 'border-amber-600/50 bg-black/70 text-amber-300'
              : 'border-slate-600/50 bg-black/60 text-slate-300'
          }`}
          title="地形来源徽标：合成地形/降级 DEM 的具体原因见结果面板「高程降级说明」"
        >
          {demBadge.text}
        </div>
      )}
      {/* 龙脉重构 F10：契约告警/版本不一致兜底（诚实化：数据面问题显式呈现，不错绘不静默） */}
      {veinStandardWarnings.length > 0 && (
        <div
          data-vein-contract-warning
          className="absolute top-2 left-1/2 -translate-x-1/2 z-[500] max-w-[80%] rounded border border-amber-600/50 bg-black/70 backdrop-blur px-3 py-1.5 text-[11px] text-amber-300 shadow-lg"
        >
          ⚠ {veinStandardWarnings[0]}
          {veinStandardWarnings.length > 1 && (
            <span
              className="ml-1 underline cursor-pointer text-amber-200/80"
              title={veinStandardWarnings.slice(1).join('\n')}
            >
              等 {veinStandardWarnings.length} 项
            </span>
          )}
        </div>
      )}
    <React.Suspense fallback={
      <div className="flex items-center justify-center h-full text-slate-500 text-xs bg-theme-card">
        地图组件加载中...
      </div>
    }>
      {/* 要素清单（所有识别元素 + 总数）——用户可看到每条龙脉/过峡/穴位/水法/标注并独立开关 */}
      <VeinListPanel
        dragonVeins={dragonVeins}
        veinStandard={veinStandard as never}
        route={(dragonFeaturesData as any)?.dragonRoute ?? null}
        xuePoints={terrainXuePoints}
        gorges={filteredGorges}
        peels={filteredPeels}
        nodes={filteredNodes}
        waterFeatures={waterFeaturesData}
        mergedAnnotations={mergedAnnotations}
        dragonFeatures={dragonFeaturesData as any}
        fourSymbols={fourSymbolsData}
        facingMountain={facingMountainData}
        tableMountain={tableMountainData}
        sandOrientation={sandOrientationData}
        luMaGuiRen={luMaGuiRenData}
        huangQuan={huangQuanData}
        qinXing={qinXingListData}
        mingTangDetail={mingTangDetailData}
      />
      {viewMode === 'cesium3d' ? (
        <div className="relative w-full h-full">
          <div ref={cesiumContainerRef} className="w-full h-full" style={{ minHeight: 400 }} />
          {cesiumLoading && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-theme-card/80 backdrop-blur-sm">
              <div className="animate-spin w-6 h-6 border-2 border-amber-500 border-t-transparent rounded-full" />
              <div className="text-xs text-slate-300">卫星 3D 加载中（引擎 ~10MB + 地形）…</div>
            </div>
          )}
        </div>
      ) : viewMode === '3d-dragon' && !fullDemData ? (
        <div className="flex items-center justify-center h-full text-slate-500 text-xs bg-theme-card">
          DEM 高程数据加载中/不可用——寻龙 3D 需要高程数据，请等待分析完成或重新分析
        </div>
      ) : viewMode === '3d-dragon' && fullDemData ? (
        <YinTerrain3DSceneLazy
          dem={fullDemData}
          dragonVeins={visibleVeins}
          xuePoints={terrainXuePoints}
          fourSymbols={fourSymbolsData}
          waterFeatures={simplifyWaterFeatures(waterFeaturesData)}
          facing={facingDegree}
          activeXueIndex={activeXueIndex}
          ancestorChain={activePoint?.ancestorChain ?? (mainResult?.details?.ancestorChain as XuePoint['ancestorChain'])}
          // B4027：把 B4019/B4020/B4022 的四个古籍判据透给 3D（2D 面板有、3D 没有 = 主视图缺判据）
          advisoryMarks={{
            waterConfluence: (mainResult?.details as any)?.waterConfluenceXue?.points,
            twoWatersRidge: (mainResult?.details as any)?.twoWatersEmbrace?.items?.map((it: any) => it?.ridgePath).filter(Boolean),
            flatlandMound: (mainResult?.details as any)?.flatlandMound?.points,
          }}
          dragonFeatures={dragonFeaturesData}
          kaizhangPoints={(derived.dragonClassificationData?.kaizhang ?? []).map((k) => k.position)}   // B4717：3D 开帐兜底
          tableMountain={tableMountainData ? { position: tableMountainData.position, name: tableMountainData.shape, height: tableMountainData.height, distance: tableMountainData.distance } : undefined}
          facingMountain={facingMountainData ? { position: facingMountainData.position, name: facingMountainData.shape, height: facingMountainData.height, distance: facingMountainData.distance } : undefined}
          leShan={leShanData ? { position: leShanData.position, name: leShanData.shape, height: leShanData.height, distance: leShanData.distance } : undefined}
          guiShan={guiShanData ? { position: guiShanData.position, name: guiShanData.shape, height: guiShanData.height, distance: guiShanData.distance } : undefined}
          qinXing={qinXingData ? { position: qinXingData.position, name: qinXingData.name, distance: qinXingData.distM } : undefined}
          mountainLayers={mountainLayersData as { type: 'near' | 'mid' | 'far'; name: string; distance: number; position: [number, number] }[] | undefined}
          mountainLayersBasis={mountainLayersBasisData as never}
          mingTangCenter={(mingTangDetailData?.innerCenter || mingTangDetailData?.outerCenter) as [number, number] | undefined}
          mingTangArea={mingTangData?.area}
          waterGate={waterGateData}
          dragonAuthenticity={mainResult?.details?.dragonAuthenticity as { verdict: '真' | '存疑' | '假'; confidence: number; evidence: string } | null | undefined}
          xueHeatmap={mainResult?.details?.xueHeatmap as XueHeatmapResult | undefined}
          osmWaterBodies={mainResult?.details?.osmWaterBodies as GeoPolylineFeature[] | undefined}
          osmRoads={mainResult?.details?.osmRoads as GeoPolylineFeature[] | undefined}
          // B4513：高建筑（此前只在 2D 清单里，3D 一根柱子都没有）
          osmBuildings={mainResult?.details?.osmBuildings as Array<{ name?: string; height?: number | null; distance?: number; center?: [number, number]; buildingType?: string }> | undefined}
          osmStructures={{
            bridges: mainResult?.details?.osmBridges as { name: string; bridgeType: 'road' | 'rail'; distance: number; coordinates: [number, number][] }[] | undefined,
            towers: mainResult?.details?.osmTowers as { name: string; towerType: string; distance: number; position: [number, number] }[] | undefined,
            railways: mainResult?.details?.osmRailways as { name: string; railType: string; distance: number; coordinates: [number, number][] }[] | undefined,
          }}
          osmDegraded={mainResult?.details?.osmDegraded as boolean | undefined}
          osmDegradedDetail={mainResult?.details?.osmDegradedDetail as string | undefined}
          envFeatures={envFeatures}
          // B4372：形家要素（此前该图层 0 写入 = 开关打开也看不到东西）
          xingjiaElements={(mainResult?.details as any)?.xingjiaElements}
          layers={layers}
          luopanLayers={luopanLayers}
          luopanOpacity={luopanOpacity}
          luopanSize={luopanSize}
          luopanColor={luopanColor}
          onXueClick={(i) => setActiveXueIndex(i)}
          // B5631：3D 面板里也能切「标签去重」（此前只有 2D 工具栏有这个开关，3D 读了不用）
          onToggleLabelDedupe={(v) => toggleLayer('标注去重', v)}
          sandOrientation={sandOrientationData}
          luMaGuiRen={luMaGuiRenData}
          huangQuan={huangQuanData}
        />
      ) : viewMode === '3d' ? (
        <Terrain3DViewLazy
          center={mapCenter}
          zoom={mapZoom}
          onMapClick={handleMapClickForCorrection}
          selectedPoint={selectedPoint}
          facing={facingDegree}
          xuePoints={terrainXuePoints}
          dragonVeins={visibleVeins.map((v: any) => ({
            // 引擎已骨架化（5-50 高低点，太祖→穴保序）：不再二次 DP 抽稀——
            // 骨架点距小（平原龙 5-50 点密集）时 25m/12m 容差会删相邻点 → <2 点不绘制（3D 无龙脉）
            path: v.path,
            level: v.level,
            name: v.name,
            strength: v.strength,
            ridgeContinuity: v.ridgeContinuity,
            // 修复：补全渲染端消费字段（segments 续接段/turns 转折/截断/保真度等），
            // 否则 W12 segments.continuation 虚线续接与转折标注在 2D/3D 视图失效
            segments: v.segments,
            turns: v.turns,
            truncated: v.truncated,
            synthetic: v.synthetic,
            pathSynthetic: v.pathSynthetic,
            pathFidelity: v.pathFidelity,
            veinType: v.veinType,
            sinuosity: v.sinuosity,
            gorges: v.gorges ? v.gorges.filter((g: [number, number]) =>
              filteredGorges.some(fg => fg.coord[0] === g[0] && fg.coord[1] === g[1])
            ) : undefined,
          }))}
          fourSymbols={fourSymbolsData}
          waterFeatures={simplifyWaterFeatures(waterFeaturesData)}
          facingMountain={facingMountainData}
          tableMountain={tableMountainData}
          leShan={leShanData}
          guiShan={guiShanData}
          dragonFeatures={dragonFeaturesData}
          demData={demGridData}
          layers={layers}
          onToggleLayer={toggleLayer}
          onBboxSelect={onBboxSelect}
          luopanSize={luopanSize}
          luMaGuiRen={luMaGuiRenData}
          huangQuan={huangQuanData}
          activeXueIndex={activeXueIndex}
          mode="yin"
          viewMode="3d"
          annotations={mapAnnotations}
          xueHeatmap={mainResult?.details?.xueHeatmap as XueHeatmapResult | undefined}
          onViewModeChange={(m) => setViewMode(m)}
          width="100%"
          height="100%"
        />
      ) : (
        <TerrainMapLazy
          center={mapCenter}
          zoom={mapZoom}
          onMapClick={handleMapClickForCorrection}
          selectedPoint={selectedPoint}
          facing={facingDegree}
          xuePoints={terrainXuePoints}
          dragonVeins={visibleVeins.map((v: any) => ({
            // 引擎已骨架化（5-50 高低点）：不再二次 DP 抽稀（同上——防骨架点被过度删
            // 到 <2 点；2D 渲染直接消费骨架，Leaflet smoothFactor 天然曲线化）
            path: v.path,
            level: v.level,
            name: v.name,
            strength: v.strength,
            ridgeContinuity: v.ridgeContinuity,
            // 修复：补全渲染端消费字段（segments 续接段/turns 转折/截断/保真度等），
            // 否则 W12 segments.continuation 虚线续接与转折标注在 2D/3D 视图失效
            segments: v.segments,
            turns: v.turns,
            truncated: v.truncated,
            synthetic: v.synthetic,
            pathSynthetic: v.pathSynthetic,
            pathFidelity: v.pathFidelity,
            veinType: v.veinType,
            sinuosity: v.sinuosity,
            gorges: v.gorges ? v.gorges.filter((g: [number, number]) =>
              filteredGorges.some(fg => fg.coord[0] === g[0] && fg.coord[1] === g[1])
            ) : undefined,
          }))}
          fourSymbols={fourSymbolsData}
          waterFeatures={simplifyWaterFeatures(waterFeaturesData)}
          waterGate={waterGateData}
          facingMountain={facingMountainData}
          tableMountain={tableMountainData}
          leShan={leShanData}
          guiShan={guiShanData}
          mingTang={mingTangData}
          dragonFeatures={dragonFeaturesData}
          demData={demGridData}
          layers={layers}
          onToggleLayer={toggleLayer}
          onBboxSelect={onBboxSelect}
          luopanLayers={luopanLayers}
          luopanOpacity={luopanOpacity}
          luopanSize={luopanSize}
          luopanTheme={getLuopanTheme(luopanColor)}
          luMaGuiRen={luMaGuiRenData}
          huangQuan={huangQuanData}
          // B5635：2D 补形家 / 龙真伪 / 风场（水文流向与尾迹由 DEM 现算，不需要 prop）
          xingjiaElements={(mainResult?.details as any)?.xingjiaElements}
          dragonAuthenticity={mainResult?.details?.dragonAuthenticity as { verdict: '真' | '存疑' | '假'; confidence: number; evidence?: string } | null | undefined}
          windField={(mainResult?.details as any)?.windField ?? null}
          nineStarData={nineStarData}
          suiLongWater={suiLongWaterData}
          yuanChenWater={yuanChenWaterData}
          mountainLayers={mountainLayersData}
          mountainLayersBasis={mountainLayersBasisData as never}
          mingTangDetail={mingTangDetailData}
          qinXing={qinXingData}
          sitting={sittingMountainName}
          ancestorChain={activePoint?.ancestorChain ?? (mainResult?.details?.ancestorChain as XuePoint['ancestorChain'])}
          activeXueIndex={activeXueIndex}
          showSubBranches={showSubBranches}
          editMode={editMode}
          onGorgeDrag={onGorgeDrag}
          annotations={mapAnnotations}
          xueHeatmap={mainResult?.details?.xueHeatmap as XueHeatmapResult | undefined}
          satelliteIndex={satelliteIndexData}
          osmWaterBodies={mainResult?.details?.osmWaterBodies as Array<{ coordinates?: [number, number][]; name?: string; type?: string; distance?: number }> | undefined}
          osmRoads={mainResult?.details?.osmRoads as Array<{ coordinates?: [number, number][]; name?: string; type?: string; distance?: number }> | undefined}
          osmTowersList={mainResult?.details?.osmTowers as any[] | undefined}
          osmRailwaysList={mainResult?.details?.osmRailways as any[] | undefined}
          osmBridges={mainResult?.details?.osmBridges as Array<{ coordinates?: [number, number][]; name?: string; distance?: number }> | undefined}   // B4644
          kaizhangPoints={(derived.dragonClassificationData?.kaizhang ?? []).map((k) => k.position)}   // B4713：与面板同源的开帐位置
          osmBuildingsList={mainResult?.details?.osmBuildings as any[] | undefined}
          searchRangeCircle={searchRangeCircle}
          imageryResult={imageryResult}
          sandOrientation={sandOrientationData}
          mode="yin"
          viewMode={viewMode === '3d-dragon' ? '2d' : viewMode}
          onXueClick={onXueClick}
          onMapReady={onMapReady}
          /* 阴宅：右侧图层控制交给左侧工具栏（隐藏内嵌面板）；罗盘统一用中心叠加盘（隐藏穴点内嵌盘，避免双盘重叠） */
          showLayerPanel={false}
          showMapLuopan={false}
          width="100%"
          height="100%"
        />
      )}
      {editMode && (
        <YinCorrectionLayer
          input={{ latitude: mapCenter[0], longitude: mapCenter[1] }}
          dem={fullDemData ?? undefined}
          lastClickCoord={correctionClickCoord}
        />
      )}
    </React.Suspense>
    </div>
  );
}
