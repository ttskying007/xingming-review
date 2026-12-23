/**
 * 阴宅风水面板 — 城市选择 + 分步DEM + 自动寻龙点穴模式
 *
 * 交互流程（两步）：
 *   步骤1：选择城市 → 地图飞到该城市范围（市级bbox，仅瓦片预览）
 *   步骤2：用户在地图上点击/框选 → 加载局部高精度DEM → 自动寻龙点穴
 *
 * 布局：
 *   - 地图占满整个面板（100% 宽度，calc(100vh - 120px) 高度）
 *   - 左侧浮动工具栏（半透明暗色背景）
 *   - 右侧浮动结果面板（半透明暗色背景，可折叠）
 *   - 底部图层控制面板
 */

import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { Mountain, ScrollText } from 'lucide-react';
import { Button } from '../ui/button.tsx';
import { useFengshuiMap } from '../../hooks/useFengshuiMap';
import { CITY_PRESETS, nearestCity } from '../../engine/fengshui/city_presets';
import { useYinDerived } from './yin/useYinDerived';
import type { DEMSourcePreference, DEMGridSize } from '../../engine/fengshui/dem_client';
import TermKnowledgeHost from '../visualizations/TermKnowledgeCard';
import { useLinkFocusScroll } from '../../hooks/useLinkFocus';
import { useYinOverrideStore } from '../../stores/yinOverrideStore';
import { useEnvFeatureStore } from '../../stores/envFeatureStore';
import { useLicenseStore } from '../../stores/licenseStore';
import { applyYinOverrides, createManualReportSkeleton } from '../../engine/fengshui/yin/manual_merge';
import { setYinReportForExport } from '../../utils/report_data_bridge';
import { runYinQualityGate, type QualityReport } from '../../engine/quality_gate/report';
import { useYinAnalysis } from './yin/useYinAnalysis';
import { useCesiumScene } from './yin/useCesiumScene';
import { XingjiaSketchCard } from './yin/XingjiaSketchCard';
import { sketchViewPresets, SKETCH_VIEW_PRESET_INFO, type SketchViewPreset } from '../../engine/fengshui/yin/xingjia_sketch';
import { composeCesiumCaptureDataUrl } from '../../utils/map_png_export';
import { useYinMapInteractions } from './yin/useYinMapInteractions';
import YinToolbar from './yin/YinToolbar';
import YinMapView from './yin/YinMapView';
import YinLuopanDock from './yin/YinLuopanDock';
import YinResultsPanel from './yin/YinResultsPanel';
import { describeOsmPrefetchNote } from './yin/osm_prefetch_note';
import YinPanelOverlays from './yin/YinPanelOverlays';
import { useLuopanSize } from '../../hooks/useLuopanSize';
import { useLayerDisplayStore } from '../../stores/layerDisplayStore'; // B3314 互斥联动
// G62b：罗盘盘色主题解析（2D/3D 同源）
import { getLuopanTheme } from '../visualizations/luopan_canvas_core';
import YinMapCenterOverlay from '../visualizations/YinMapCenterOverlay';
// R15 需求⑤: 面板行为上报（calc/geo/map，静默失败）
import { reportActivity, reportMapActivity } from '../../services/telemetry';
import { ZODIAC_LIST } from '../../engine/family_members';   // B4508

/** 延迟加载日志查看器 */
const LogViewerLazy = React.lazy(() => import('../tools/LogViewer'));
/** R2a 外环境标注绘制层 / 能量线叠加 */
const EnvFeatureDrawLayerLazy = React.lazy(() => import('../visualizations/EnvFeatureDrawLayer'));
const YinOverrideDraftLayerLazy = React.lazy(() => import('./yin/YinOverrideDraftLayer'));
const EnergyLineOverlayLazy = React.lazy(() => import('../visualizations/EnergyLineOverlay'));

export default function FengshuiYinPanel() {
  useLinkFocusScroll(); // V1.4 图→文联动：标注点击滚动定位 data-fs-link 条目
  // === 城市选择状态 ===
  const defaultCity = CITY_PRESETS[0];
  const [selectedCity, setSelectedCity] = useState<string>(defaultCity.name);
  const [mapCenter, setMapCenter] = useState<[number, number]>(defaultCity.center);
  const [mapZoom, setMapZoom] = useState(defaultCity.zoom);
  const [selectedPoint, setSelectedPoint] = useState<[number, number] | null>(null);
  // B2528：选点反向地理编码（坐标→地名，服务端唯一出站：高德 regeo → nominatim reverse）
  const [xuePlaceName, setXuePlaceName] = useState<string>('');
  // B3650：地名不可用时的零依赖兜底（本地城市点 → 最近城市 + 距离）
  const xuePlaceFallback = useMemo(
    () => (selectedPoint ? nearestCity(selectedPoint[1], selectedPoint[0]) : null),
    [selectedPoint],
  );
  useEffect(() => {
    if (!selectedPoint) { setXuePlaceName(''); return; }
    let cancelled = false;
    const [lat, lng] = selectedPoint;
    // B3637：反向地理编码只是"锦上添花"的地名，绝不许拖住选点交互——
    // 服务端已有 2.5s/源 预算 + 失败冷却，这里再加一道客户端 3s 上限，超时按无地名降级。
    fetch(`/api/geo/reverse?lng=${lng.toFixed(6)}&lat=${lat.toFixed(6)}`, { signal: AbortSignal.timeout(3000) })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { displayName?: string } | null) => {
        if (!cancelled && j?.displayName) setXuePlaceName(j.displayName);
      })
      .catch(() => { if (!cancelled) setXuePlaceName(''); });
    return () => { cancelled = true; };
  }, [selectedPoint]);
  const [bbox, setBbox] = useState<[number, number, number, number] | null>(null);
  // B2658：默认 30 米精细档（B2652 实机实测：90 米标准档有效分辨率约 203m 寻龙层空
  // dragonVeins=0/xuePoints=0，30 米档 B2642 基线全要素 dragonVeins=23/xuePoints=12）；
  // 250 米快速档仍可在下拉手动选。
  const [resolution, setResolution] = useState(30);
  const [demSource, setDemSource] = useState<DEMSourcePreference>('auto');
  // 阴宅峦头细节（蝉翼砂/球檐/穴星）依赖网格密度，默认高清 100×100（可手动降回标准）
  const [gridSize, setGridSize] = useState<DEMGridSize>('hd');
  // 寻龙范围半径（km，bbox 半宽）：10=父母山-祖山级（默认，2026-08-28 D3：5km bbox 10×10km 使祖山链物理不可达，
  // 实测 chainLinks=1 主因之一；网格拉取钳制在 hd 200×200 与半径无关，引擎耗时不变，代价仅 DEM 拉取窗口变大）
  // 5=少祖山级（手动选，快）/ 20=干龙级（寻龙看祖宗）
  const [searchRadiusKm, setSearchRadiusKm] = useState(10);
  // B3287：寻穴范围模式（strict=严格圆内；prefer=圆内优先、就近外扩）
  const [searchRangeMode, setSearchRangeMode] = useState<'strict' | 'prefer'>('strict');
  /** B4508：家庭成员（坐山×属相冲煞提示；**不参与评分**） */
  const [familyMembers, setFamilyMembers] = useState<Array<{ label: string; kind: 'zodiac' | 'birth'; value: string }>>([]);
  // B3297：范围圆可视化（与引擎 xueCircleMask 同源：中心=选点、半径=寻龙范围）
  const searchRangeCircle = React.useMemo(
    () => (selectedPoint ? { centerLat: selectedPoint[0], centerLng: selectedPoint[1], radiusKm: searchRadiusKm, mode: searchRangeMode } : null),
    [selectedPoint, searchRadiusKm, searchRangeMode],
  );
  // B3288：评估模式（对既有穴/坟跑同一计算链）
  const [evaluateMode, setEvaluateMode] = useState(false);
  const [evaluateFacing, setEvaluateFacing] = useState(180);
  // P3：图例/面板收起联动持久化（刷新后保持 yin_legend_collapsed 状态）
  const [showResults, setShowResults] = useState(() => localStorage.getItem('yin_legend_collapsed') !== '1');
  // B3314：结果面板 × 要素清单互斥（同占右上角；1600 宽下 380+256+顶栏无法并列）
  const veinListOpen = useLayerDisplayStore((s) => s.veinListOpen);
  const setVeinListOpen = useLayerDisplayStore((s) => s.setVeinListOpen);
  React.useEffect(() => {
    if (veinListOpen && showResults) setShowResults(false);
  }, [veinListOpen, showResults]);
  const openResults = React.useCallback((v: boolean) => {
    setShowResults(v);
    if (v) setVeinListOpen(false);
  }, [setVeinListOpen]);
  const [activeXueIndex, setActiveXueIndex] = useState(0);
  const [showSubBranches, setShowSubBranches] = useState(true); // 支脉默认可见（用户需求：树状分支应显示；需精简时经图层密度控制）

  // 罗盘控制状态
  const [luopanLayers, setLuopanLayers] = useState(5);
  const [luopanOpacity, setLuopanOpacity] = useState(0.5);
  // 发布前体检：罗盘自由缩放（阴宅罗盘尺寸可调 + 持久化，共享给地图与工具栏）
  const { size: luopanSize, setSize: setLuopanSize, min: luopanMin, max: luopanMax, reset: resetLuopanSize } =
    useLuopanSize('yin', 250);
  // G62b：罗盘盘色（2D/3D 同源 + localStorage 持久化；缺省琥珀）
  const [luopanColor, setLuopanColor] = useState<string>(() => localStorage.getItem('yin_luopan_color') ?? 'amber');
  const changeLuopanColor = useCallback((id: string) => {
    setLuopanColor(id);
    localStorage.setItem('yin_luopan_color', id);
  }, []);

  // 视图模式：2D / 增强（等高线 + 山体阴影）/ 卫星图 / 3D地形 / 3D寻龙 / 卫星3D(Cesium)
  const [viewMode, setViewMode] = useState<'2d' | 'enhanced' | 'satellite' | '3d' | '3d-dragon' | 'cesium3d'>('2d');
  // 形峦线稿风格（参考图复刻）：hand-drawn 手绘风 / vector 数字矢量风 / null 关闭
  const [sketchStyle, setSketchStyle] = useState<'hand-drawn' | 'vector' | null>(null);
  // 日志查看器
  const [showLogViewer, setShowLogViewer] = useState(false);

  const mapState = useFengshuiMap();

  // === 分析状态与流程（阶段1-11 拆分：useYinAnalysis 承载分步DEM/两段式/物理识别/附近历史） ===
  const onResetSelection = useCallback(() => { setSelectedPoint(null); setBbox(null); }, []);
  const {
    report, setReport, loading, error, setError, progress, imageryFailure,
    fullDemData, physicalAnnotations, nearbyHistory, imageryResult,
    osmPrefetchInfo, // B4472：预取来源/年龄（缓存数据要自曝，最多 24h）
    startAnalysis, reset,
  } = useYinAnalysis({
    selectedPoint, resolution, demSource, gridSize, searchRadiusKm, searchRangeMode,
    familyMembers: familyMembers
      .map((m) => (m.kind === 'birth'
        ? { label: m.label || undefined, birthDateTime: m.value.trim() }
        : { label: m.label || undefined, zodiac: m.value.trim() })),   // B4602：空值也传出，由引擎判 skipped
      /**
       * B4602 —— **不许在这里过滤空成员**（B4601 在择日链上发现同型缺陷）：
       * 过滤掉"没填值"的成员 ⇒ 引擎 `resolveFamilyMembers().skipped` 永远为空
       * ⇒ `familyFit.unresolved` 与面板的「N 人资料不全」徽标**从 UI 走不到**。
       * 空值原样传出，由引擎判 skipped 并点名。
       */
    evaluatePoint: evaluateMode && selectedPoint ? { coord: selectedPoint, facing: evaluateFacing } : null,
    setBbox, mapStateSetBbox: mapState.setBbox, onResetSelection,
  });
  // R7-1 修复：startAnalysis 是依赖 selectedPoint 的 useCallback，名墓选择的
  // setTimeout 异步回调若直接捕获渲染闭包，拿到的仍是 selectedPoint=null 的旧版本
  // （分析静默跳过）；经 ref 转发可保证 100ms 后执行的是最新闭包。
  const startAnalysisRef = React.useRef(startAnalysis);
  startAnalysisRef.current = startAnalysis;

  // === 手动干预合并层（阶段一）：下游派生 memo 与展示一律消费 effectiveReport ===
  const overrides = useYinOverrideStore(s => s.overrides);
  const setOverrideContext = useYinOverrideStore(s => s.setContext);
  const overrideEditMode = useYinOverrideStore(s => s.editMode);
  const setOverride = useYinOverrideStore(s => s.setOverride);
  React.useEffect(() => { setOverrideContext(bbox); }, [bbox, setOverrideContext]);
  // 纯手工建盘持久化恢复：手动录入数据（穴位/砂体/水口/龙脉等）已按 bbox 指纹存 localStorage，
  // 刷新后自动报告不在内存，若当前地块存在覆盖记录则自动重建骨架，避免录入数据“消失”
  const manualRestoredRef = React.useRef(false);
  React.useEffect(() => {
    if (manualRestoredRef.current) return;
    if (report || loading) return;
    const keys = Object.keys(overrides);
    if (keys.length === 0) return;
    const loc: [number, number] | null = (overrides.xuePosition?.value as [number, number] | undefined)
      ?? (bbox ? [(bbox[0] + bbox[2]) / 2, (bbox[1] + bbox[3]) / 2] as [number, number] : null)
      ?? selectedPoint;
    if (!loc) return;
    manualRestoredRef.current = true;
    setReport(createManualReportSkeleton({ location: loc, bbox: bbox ?? undefined }));
    if (!selectedPoint) {
      setSelectedPoint(loc);
      setMapCenter([loc[1], loc[0]]);
    }
  }, [report, loading, overrides, bbox, selectedPoint]);
  // R2a 外环境标注：store 上下文随 bbox 切换 + 接收 Leaflet map/L
  const setEnvContext = useEnvFeatureStore(s => s.setContext);
  React.useEffect(() => { setEnvContext(bbox); }, [bbox, setEnvContext]);
  const [envMap, setEnvMap] = useState<{ map: any; L: any } | null>(null);
  // P1-A1：2D 模式罗盘锚定地理点（选中点/首个穴位），而非视口中心——
  // 监听 Leaflet moveend 用 latLngToContainerPoint 实时计算屏幕位置，平移/缩放后罗盘跟随选中点
  // （锚定 effect 置于 derived/layers 声明之后，见下）
  const [luopanScreenPos, setLuopanScreenPos] = useState<{ top: number; left: number } | null>(null);
  const luopanAnchorRef = React.useRef<[number, number] | null>(null);
  const effectiveReport = useMemo(
    () => applyYinOverrides(report, overrides, { dem: fullDemData }),
    [report, overrides, fullDemData],
  );
  // 写入报告导出数据桥（R7）：导出面板在别的 Tab 也能取到最近分析结果
  React.useEffect(() => {
    if (effectiveReport) setYinReportForExport(effectiveReport);
  }, [effectiveReport]);

  // === W3 质检层（阶段4）：对 effectiveReport（含手动值）异步质检，setTimeout 让出主线程不阻塞渲染 ===
  const [qualityReport, setQualityReport] = useState<QualityReport | null>(null);
  React.useEffect(() => {
    if (!effectiveReport) { setQualityReport(null); return; }
    const t = setTimeout(() => {
      setQualityReport(runYinQualityGate(effectiveReport, { dem: fullDemData, overrides }));
    }, 0);
    return () => clearTimeout(t);
  }, [effectiveReport, fullDemData, overrides]);

  // === 地图交互与城市切换（阶段1-11 拆分：useYinMapInteractions 承载点选/框选/城市确认/定位） ===
  const {
    pendingCity, handleMapClick: rawMapClick, handleBboxSelect,
    handleCityChange, confirmCitySwitch, cancelCitySwitch, handleLocateMe,
  } = useYinMapInteractions({
    selectedCity, setSelectedCity, setMapCenter, setMapZoom,
    setSelectedPoint, setBbox, mapStateSetBbox: mapState.setBbox,
    searchRadiusKm, hasReport: !!report, setError,
  });
  // R15 需求⑤: 地图点击行为上报（rawMapClick 包装；reportMapActivity 内置 2s 节流）
  const handleMapClick = useCallback((latlng: [number, number]) => {
    reportMapActivity('yin', latlng[0], latlng[1]);
    rawMapClick(latlng);
  }, [rawMapClick]);
  // R15 需求⑤: 阴宅分析完成上报（report 首次非空触发一次；含手动建盘骨架）
  const reportedRef = React.useRef<object | null>(null);
  React.useEffect(() => {
    if (report && reportedRef.current !== report) {
      reportedRef.current = report;
      /**
       * B4228：**必须带 ms**。此前这条打点没有 ms 字段，下游把"没测到"读成 0ms
       * （全量 494 条 `engine:'yin'` 的 calc 记录 ms 全是 0）。取不到就省略字段，
       * 让"缺 ms = 未测量"这件事在数据上可分辨（不写假 0）。
       */
      void import('../../utils/calc_timer').then(({ takeCalcMs }) => {
        const ms = takeCalcMs('yin');
        /**
         * B4936 —— **前端耗时也要能解释**（日志实测：真实用户 `engine:'yin'` 一条 **15,032ms**，
         * 而服务端 `yin_perf` 当天**真实 0 条** ⇒ 这 15 秒全在**浏览器里跑引擎**）。
         * 只记一个 ms，事后无法回答"是候选点多还是单点慢"（B4294 的口径）。
         *
         * 补三个规模数（全部从报告取，不重算）：
         * - `candidates`：候选点数量级（`details.osmTimings.candidates`）；
         * - `capped`：是否被 `YIN_MAX_CANDIDATES` 抽稀（B4459）；
         * - `demGrid`：`W×H@R m`（同跨度可以是完全不同分辨率，B4295）。
         */
        const det = (report as any)?.results?.[0]?.details;
        const t = det?.osmTimings;
        const dem = det?.dem;
        reportActivity('calc', {
          engine: 'yin', phase: 'done', ok: true,
          ...(ms === undefined ? {} : { ms }),
          ...(typeof t?.candidatesGenerated === 'number' ? { candidates: t.candidatesGenerated } : {}),
          ...(typeof t?.candidatesCapped === 'number' && t.candidatesCapped > 0 ? { cappedFrom: t.candidatesCapped } : {}),
          ...(dem?.width && dem?.height ? { demGrid: `${dem.width}x${dem.height}@${dem.resolution ?? '?'}m` } : {}),
        });
      });
      if (selectedPoint) {
        reportActivity('geo', { site: 'yin', lat: selectedPoint[0], lng: selectedPoint[1], radius: searchRadiusKm });
      }
    }
  }, [report, selectedPoint, searchRadiusKm]);

  // 解析报告数据（阶段1-11 拆分：全部派生数据迁至 useYinDerived，消费 effectiveReport）
  const derived = useYinDerived({ effectiveReport, activeXueIndex, selectedPoint, physicalAnnotations, fullDemData, sketchStyle });
  const { bestPoints, waterDetails, facingDegree } = derived;

  // 图层状态
  const [layers, setLayers] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(['龙脉', '寻龙', '穴位', '四象', '水法', '砂手', '朝案山', '明堂', '罗城', '河流', '水系', '道路', '铁路', '塔类', '高建筑', '影像建筑', '影像道路', '影像水缘', '湖泊', '标注', '山体阴影', '罗盘', '禄马贵人', '黄泉九星', '穴场热力', '龙脉热力', '明堂热力', '脊谷', '洼地', '标注去重', '形家', '龙真伪', '水文流向', '风场', '流动尾迹'].map((k, i) => [k, i < 18 || k === '脊谷' || k === '洼地' || k === '标注去重']))   // B4726：脊/谷带独立开关，默认开 // B3290：+铁路/塔类/高建筑；B3302：+影像建筑/道路/水缘（默认开） // B2515：+水系（OSM 真水 2D 层，默认开） // 罗盘/禄马贵人/黄泉九星/热力默认关闭；山体阴影默认开（可关）
  );
  const toggleLayer = useCallback((layer: string, visible: boolean) => {
    setLayers(prev => ({ ...prev, [layer]: visible }));
  }, []);

  // P1-A1（续）：罗盘锚定 effect——置于 derived/layers 声明之后
  React.useEffect(() => {
    const anchor = selectedPoint
      ?? derived?.terrainXuePoints?.[activeXueIndex]?.coordinates
      ?? derived?.terrainXuePoints?.[0]?.coordinates
      ?? null;
    if (anchor) luopanAnchorRef.current = anchor;
  }, [selectedPoint, activeXueIndex, derived?.terrainXuePoints]);
  React.useEffect(() => {
    if (viewMode === 'cesium3d' || !envMap?.map || !layers['罗盘']) {
      setLuopanScreenPos(null);
      return;
    }
    const map = envMap.map;
    const update = () => {
      const anchor = luopanAnchorRef.current;
      if (!anchor) return;
      try {
        const pt = map.latLngToContainerPoint([anchor[0], anchor[1]]);
        setLuopanScreenPos({ top: pt.y, left: pt.x });
      } catch { /* 地图未就绪忽略 */ }
    };
    update();
    map.on('moveend', update);
    map.on('zoomend', update);
    return () => {
      map.off('moveend', update);
      map.off('zoomend', update);
    };
  }, [envMap, viewMode, layers['罗盘']]);

  // === Cesium 卫星3D 场景（阶段1-11 拆分：useCesiumScene 承载动态加载与全要素叠加） ===
  const { cesiumContainerRef, cesiumPickInfo, setCesiumPickInfo, cesiumLoading, cesiumEngineRef } = useCesiumScene({
    viewMode, derived, activeXueIndex, selectedPoint, mapCenter,
    handleMapClick, handleBboxSelect, setError, layers, toggleLayer,
  });

  // 形峦截图：视角预设 → Cesium captureView（activePoint 坐标 + 来龙朝向）
  const handleSketchCapture = React.useCallback(async (preset: SketchViewPreset): Promise<string | null> => {
    const engine = cesiumEngineRef.current;
    if (!engine || typeof engine.captureView !== 'function') return null;
    const activePoint = derived.bestPoints?.[activeXueIndex] ?? derived.bestPoints?.[0];
    const xuePos: [number, number] | null = activePoint?.coordinates
      ? [activePoint.coordinates[0], activePoint.coordinates[1]]
      : null;
    // 来龙朝向：取主脉两端距穴位更远的端（远端=龙源方向，与 buildXingjiaSketch farEnd 同逻辑），
    // 避免 path[0] 恰为靠近穴位端时朝向反转 180°
    const mainVein = derived.dragonVeins?.find((v: any) => v.level === 'main');
    const distTo = (a: [number, number]) => {
      if (!xuePos) return 0;
      const dLat = (a[0] - xuePos[0]) * 110540;
      const dLng = (a[1] - xuePos[1]) * 111320 * Math.cos((xuePos[0] * Math.PI) / 180);
      return Math.hypot(dLat, dLng);
    };
    let incomingHeading = 0;
    if (mainVein?.path?.length && xuePos) {
      const path = mainVein.path as [number, number][];
      const farEnd = distTo(path[0]) >= distTo(path[path.length - 1]) ? path[0] : path[path.length - 1];
      const dLat = xuePos[0] - farEnd[0];
      const dLng = xuePos[1] - farEnd[1];
      incomingHeading = (Math.atan2(dLng, dLat) * 180) / Math.PI;
      incomingHeading = ((incomingHeading % 360) + 360) % 360;
    }
    const p = sketchViewPresets(
      xuePos, incomingHeading,
      (derived.waterFeaturesData as Array<{ path?: [number, number][]; flowType?: string }>).find(w => w.flowType === '来水') ?? null,
      (derived.waterFeaturesData as Array<{ path?: [number, number][]; flowType?: string }>).find(w => w.flowType === '去水') ?? null,
      (derived.dragonFeaturesData as any)?.parentMountain ?? null,
      // 视角高度自适应：穴→要素距离集（缺项回退预设基线高度，xingjia_sketch.adaptSketchAltitude）
      (() => {
        if (!xuePos) return undefined;
        const distM = (pt?: [number, number] | null) => (pt ? Math.round(distTo(pt)) : undefined);
        const fs4 = derived.fourSymbolsData as { qinglong?: { distance?: number }; baihu?: { distance?: number } } | undefined;
        const water = (ft: string) => {
          const w = (derived.waterFeaturesData as Array<{ path?: [number, number][]; flowType?: string }>).find(x => x.flowType === ft);
          if (!w?.path?.length) return undefined;
          return distM(ft === '来水' ? w.path[0] : w.path[w.path.length - 1]);
        };
        const parentPt = (derived.dragonFeaturesData as any)?.parentMountain as [number, number] | null | undefined;
        const qinglongDistM = fs4?.qinglong?.distance;
        const baihuDistM = fs4?.baihu?.distance;
        const parentDistM = distM(parentPt);
        const waterEntryDistM = water('来水');
        const waterExitDistM = water('去水');
        const veinFarDistM = mainVein?.path?.length && xuePos
          ? Math.round(Math.max(distTo(mainVein.path[0] as [number, number]), distTo(mainVein.path[mainVein.path.length - 1] as [number, number])))
          : undefined;
        const featureRadiusM = Math.max(qinglongDistM ?? 0, baihuDistM ?? 0, parentDistM ?? 0,
          waterEntryDistM ?? 0, waterExitDistM ?? 0, veinFarDistM ?? 0) || undefined;
        return { qinglongDistM, baihuDistM, parentDistM, waterEntryDistM, waterExitDistM, veinFarDistM, featureRadiusM };
      })(),
    )[preset];
    if (!xuePos) return null;
    const dataUrl = await engine.captureView({
      longitude: xuePos[1], latitude: xuePos[0],
      altitude: p.altitude, pitch: p.pitch, heading: p.heading,
    });
    if (!dataUrl) return null;
    // 截图合成标识：标题（视角名）+ 视角说明 + 指北针（随 heading 旋转）+ 时间戳
    // （用户实机：截图缺标识/字体；实体标注已入 WebGL 帧，此处补程序绘文本层）
    try {
      const composed = await composeCesiumCaptureDataUrl(dataUrl, {
        title: `形峦 · ${p.label}`,
        subtitle: SKETCH_VIEW_PRESET_INFO[preset]?.desc,
        headingDeg: p.heading,
      });
      if (composed) return composed;
    } catch { /* 合成失败回退原始截图 */ }
    return dataUrl || null;
  }, [cesiumEngineRef, derived, activeXueIndex]);

  // 龙脉重构决策②：AI 影像辅助参考线（仅 DEM 质量分 <0.5 时可触发；simulated 诚实标注）
  type VeinVisualHint = { points: [number, number][]; confidence: number; simulated: true; disclaimer: string };
  const [veinVisualHints, setVeinVisualHints] = useState<VeinVisualHint[]>([]);
  const [veinHintBusy, setVeinHintBusy] = useState(false);
  const [veinHintMsg, setVeinHintMsg] = useState<string | null>(null);
  React.useEffect(() => { setVeinVisualHints([]); setVeinHintMsg(null); }, [effectiveReport]); // 新分析重置
  const veinDemQualityScore = derived.veinStandard?.meta?.demQuality?.score;
  const handleVeinRidgeAi = React.useCallback(async () => {
    if (veinHintBusy) return;
    setVeinHintBusy(true);
    setVeinHintMsg(null);
    try {
      // P1 修复：改用 'satellite-plan'（俯视正射，pitch -90）而非 'overview'（斜视 pitch -60 +
      // 旋转 180°）——服务端按"图顶=北、线性铺满 bbox"映射相对坐标，只有正射朝北截图才近似成立；
      // 并传相机实际视域矩形（截图足印）作 context.bbox，修复脊线落点系统性错位的根因。
      const dataUrl = await handleSketchCapture('satellite-plan').catch(() => null);
      if (!dataUrl) {
        setVeinHintMsg('需要卫星视角截图支持：请切换到 3D/影像视图后再试');
        return;
      }
      // 优先取截图瞬间的相机视域矩形（真实足印）；引擎不可用时回退全分析 bbox（诚实降级）
      const viewBbox = cesiumEngineRef.current?.getCameraViewRectangle?.() as [number, number, number, number] | null | undefined;
      const effectiveBbox = viewBbox ?? fullDemData?.bbox ?? null;
      const isFootprint = !!viewBbox;
      const base64 = dataUrl.replace(/^data:image\/\w+;base64,/, '');
      const token = useLicenseStore.getState().token;
      const resp = await fetch('/api/vision/assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ imageBase64: base64, task: 'vein-ridge', context: { bbox: effectiveBbox } }),
      });
      const ct = resp.headers.get('content-type') ?? '';
      if (!ct.includes('application/json')) {
        setVeinHintMsg(`AI 请求失败（HTTP ${resp.status}）`);
        return;
      }
      const body = await resp.json() as { result?: { ridgelines?: { points: [number, number][]; confidence: number }[] }; error?: string };
      if (!resp.ok) { setVeinHintMsg(body.error ?? `AI 辅助失败（HTTP ${resp.status}）`); return; }
      const lines = body.result?.ridgelines ?? [];
      if (lines.length === 0) {
        setVeinHintMsg('AI 未从当前影像中辨认出可用山脊线');
        return;
      }
      setVeinVisualHints(lines.map((h) => ({
        points: h.points,
        confidence: h.confidence,
        simulated: true as const,
        disclaimer: isFootprint
          ? 'AI 视觉输出的建议性参考线，映射到截图实际视域，非实测几何，不参与龙脉几何计算与评分'
          : 'AI 视觉输出的建议性参考线（截图视域未知，仅形态参考、非精确地理位置），不参与龙脉几何计算与评分',
      })));
      // 诚实提示：hints 仅在 2D 地图/地形视图渲染（YinMapView mapAnnotations 链路），
      // cesium3d 视图不消费 annotations——避免用户在 3D 下点了按钮却看不到任何虚线
      setVeinHintMsg(`已生成 ${lines.length} 条建议脊线（模拟），请切换到 2D 地图/地形视图查看`);
    } catch (e) {
      // P2 修复：网络异常/JSON 解析失败时诚实反馈（对照 handleSketchAi 的 catch 模式）
      setVeinHintMsg(`AI 辅助请求异常：${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setVeinHintBusy(false);
    }
  }, [veinHintBusy, handleSketchCapture, fullDemData]);

  // AI 视觉辅助：截图 → /api/vision/assist → 结果文本
  const handleSketchAi = React.useCallback(async (imageBase64: string): Promise<string | null> => {
    try {
      const token = useLicenseStore.getState().token;
      const resp = await fetch('/api/vision/assist', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ imageBase64, task: 'xue-confirm', context: { xueShape: derived.activePoint?.xueShape, xueType: derived.activePoint?.xueType } }),
      });
      // 非 JSON 响应防护（401/404/502 时服务端可能返回 HTML 错误页，resp.json() 会抛）
      const ct = resp.headers.get('content-type') ?? '';
      if (!ct.includes('application/json')) {
        return `AI 请求失败（HTTP ${resp.status}，非 JSON 响应）`;
      }
      const body = await resp.json() as { result?: { xueOk?: boolean | null; confidence?: number | null; reason?: string }; error?: string };
      if (!resp.ok) return body.error ?? `AI 视觉辅助失败（HTTP ${resp.status}）`;
      const r = body.result ?? {};
      const okTxt = r.xueOk === null ? '（AI 无法判定）' : r.xueOk ? '✅ 穴位合理' : '⚠️ 穴位存疑';
      const conf = r.confidence != null ? `（置信度 ${Math.round(r.confidence * 100)}%）` : '';
      return `${okTxt}${conf}\n${r.reason ?? ''}`.trim();
    } catch (e) {
      return `AI 请求失败：${e instanceof Error ? e.message : '网络错误'}`;
    }
  }, [derived]);

  // 穴位点击回调（地图标记点击时切换活跃穴位）
  const handleXueClick = useCallback((index: number) => {
    setActiveXueIndex(index);
    const p = bestPoints[index];
    if (p?.coordinates) {
      setMapCenter([p.coordinates[0], p.coordinates[1]]);
    }
  }, [bestPoints]);

  // 点击穴位跳转到对应位置并切换活跃穴位
  const jumpToPoint = useCallback((coords: [number, number], index?: number) => {
    setMapCenter([coords[0], coords[1]]);
    setMapZoom(15);
    if (index !== undefined) setActiveXueIndex(index);
  }, []);

  /**
   * B4454c —— **切换活跃穴位时地图必须跟过去**（否则"线在别处"）。
   *
   * 现场（2026-11-13，2D 探针）：地图中心 = `bestPoints[0]`（34.4466,109.2373），
   * 而画出来的龙脉路线来自 **`activePoint?.dragonFeatures`**（`useYinDerived` 用 `activeXueIndex`），
   * 路线末点 34.3498,109.2748 —— 相差 **11km**，于是"视野内一个路线点都没有"。
   * 根因：`activeXueIndex` 改变时只影响图层数据，**没有把地图居中**。
   */
  React.useEffect(() => {
    const c = derived?.terrainXuePoints?.[activeXueIndex]?.coordinates;
    if (c) setMapCenter([c[0], c[1]]);
  }, [activeXueIndex, derived?.terrainXuePoints]);

  // 分析完成后自动缩放到最优穴位
  React.useEffect(() => {
    if (report?.results?.[0]) {
      const pts = (report.results[0].details as any)?.bestPoints;
      if (pts?.[0]?.coordinates) {
        const best = pts[0];
        setMapCenter([best.coordinates[0], best.coordinates[1]]);
        setMapZoom(14);
        setShowResults(true);
      }
    }
  }, [report]);

  return (
    <div className="flex flex-col" style={{ height: 'calc(100vh - 120px)' }}>
      {/*
        B4508 —— 家庭成员（坐山 × 属相冲煞提示）：与阳宅/择日同一口径，
        **只提示不改分**（`familyFit` 由引擎产出，`overallScore` 零改动）。
      */}
      <div data-testid="yin_family_bar" className="flex flex-wrap items-center gap-1.5 px-2 py-1 border-b border-[#1a1a3e] bg-[#0a0a1a]/40 shrink-0">
        <span className="text-[11px] text-slate-500">👨‍👩‍👧 家庭成员（仅冲煞提示，不改评分）</span>
        {familyMembers.map((m, i) => (
          <span key={i} data-testid={`yin_family_chip_${i}`} className="flex items-center gap-1 text-[11px] px-1.5 py-0.5 rounded bg-slate-800/50 border border-slate-700 text-slate-300">
            <input
              value={m.label}
              onChange={(e) => setFamilyMembers((prev) => prev.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))}
              placeholder="称谓"
              className="w-12 bg-transparent outline-none text-slate-200 placeholder:text-slate-600"
            />
            <select
              value={m.kind}
              onChange={(e) => setFamilyMembers((prev) => prev.map((x, j) => (j === i ? { ...x, kind: e.target.value as 'zodiac' | 'birth', value: '' } : x)))}
              className="bg-transparent text-slate-300 outline-none"
              title="按属相或按出生时间（引擎支持两种，立春口径差异见说明）"
            >
              <option value="zodiac">属相</option>
              <option value="birth">生日</option>
            </select>
            {m.kind === 'zodiac' ? (
              <select
                value={m.value}
                onChange={(e) => setFamilyMembers((prev) => prev.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))}
                className="bg-transparent text-slate-200 outline-none"
              >
                <option value="">选属相</option>
                {ZODIAC_LIST.map((z) => <option key={z} value={z}>{z}</option>)}
              </select>
            ) : (
              <input
                value={m.value}
                onChange={(e) => setFamilyMembers((prev) => prev.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))}
                placeholder="1990-05-12"
                className="w-20 bg-transparent outline-none text-slate-200 placeholder:text-slate-600"
              />
            )}
            <button
              onClick={() => setFamilyMembers((prev) => prev.filter((_, j) => j !== i))}
              className="text-slate-500 hover:text-rose-300 cursor-pointer"
            >×</button>
          </span>
        ))}
        {familyMembers.length < 8 && (
          <button
            data-testid="yin_family_add"
            onClick={() => setFamilyMembers((prev) => [...prev, { label: '', kind: 'zodiac', value: '' }])}
            className="text-[11px] text-amber-300 hover:text-amber-200 cursor-pointer"
          >+ 添加</button>
        )}
        {(() => {
          const ff = (report as unknown as { familyFit?: { level: string; note: string; hits: Array<{ label: string; type: string; detail: string }>; unresolved?: Array<{ label: string; reason: string }> } } | null)?.familyFit;
          if (!ff) return null;
          const cls = ff.level === 'avoid' ? 'border-rose-500/40 text-rose-300'
            : ff.level === 'caution' ? 'border-amber-500/40 text-amber-300'
              : ff.level === 'unjudged' ? 'border-slate-600 text-slate-400'
                : 'border-emerald-500/30 text-emerald-300';
          return (
            <>
              <span data-testid="yin_family_fit" className={`ml-2 text-[11px] px-1.5 py-0.5 rounded border ${cls}`} title={ff.note}>
                {ff.level === 'avoid' ? '⚠ 坐山冲成员属相' : ff.level === 'caution' ? '坐太岁' : ff.level === 'unjudged' ? '未判定' : '无冲煞'}
              </span>
              {/* B4579：资料不全、未参与判定的成员要显式列出（此前整条消失） */}
              {Array.isArray(ff.unresolved) && ff.unresolved.length > 0 && (
                <span
                  data-testid="yin_family_unresolved"
                  className="ml-1 text-[11px] px-1.5 py-0.5 rounded border border-slate-600 text-slate-400"
                  title={ff.unresolved.map((u: any) => `${u.label}：${u.reason}`).join('　')}
                >
                  {ff.unresolved.length} 人资料不全
                </span>
              )}
            </>
          );
        })()}
      </div>

      {/* 标题栏 */}
      <div className="flex items-center gap-2 px-2 py-1.5 shrink-0">
        <Mountain className="w-5 h-5 text-amber-400" />
        <h2 className="text-base font-bold text-slate-200">阴宅风水 · 寻龙点穴</h2>
        <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-900/40 text-amber-300 border border-amber-500/30 font-medium">
          ⛰️ 阴宅寻龙模式
        </span>
        {xuePlaceName ? (
          <span className="text-[10px] text-slate-400 bg-slate-800/60 px-2 py-0.5 rounded-full border border-slate-600/40 max-w-[320px] truncate" title={xuePlaceName}>
            📍 {xuePlaceName}
          </span>
        ) : xuePlaceFallback ? (
          /* B3650：地名拿不到（缺高德 key / 上游不可用）时，用本地城市点给一个**零依赖**的定位提示，
             而不是什么都不显示。诚实标注：这是"距最近城市"，不是行政区划地名。 */
          <span
            className="text-[10px] text-slate-500 bg-slate-800/40 px-2 py-0.5 rounded-full border border-slate-700/40 max-w-[320px] truncate"
            title={`反向地理编码不可用时按本地城市点估算：最近 ${xuePlaceFallback.name} 约 ${xuePlaceFallback.km}km（${xuePlaceFallback.lat.toFixed(2)}°N, ${xuePlaceFallback.lng.toFixed(2)}°E）`}
          >
            📍 近{xuePlaceFallback.name} 约 {Math.round(xuePlaceFallback.km)}km
          </span>
        ) : null}
        <Button
          onClick={() => setShowLogViewer(true)}
          variant="outline"
          className="ml-auto h-auto rounded px-2 py-0.5 text-[10px] text-slate-400 hover:text-amber-300 border-[#2a2a4e] hover:border-amber-500/40 hover:bg-transparent transition-colors"
          title="查看系统日志（4级分类）"
        >
          <ScrollText className="w-3 h-3" /> 日志
        </Button>
        {error && (
          <span className="text-[10px] text-red-400 bg-red-950/40 px-2 py-0.5 rounded">{error}</span>
        )}
      </div>

      {/* 日志查看器 */}
      {showLogViewer && (
        <React.Suspense fallback={null}>
          <LogViewerLazy onClose={() => setShowLogViewer(false)} />
        </React.Suspense>
      )}

      {/* 地图容器 - 全屏 */}
      <div className="relative flex-1 min-h-0">
        <YinMapView
          viewMode={viewMode}
          setViewMode={setViewMode}
          derived={derived}
          fullDemData={fullDemData}
          imageryResult={imageryResult}
          mapCenter={mapCenter}
          mapZoom={mapZoom}
          selectedPoint={selectedPoint}
          activeXueIndex={activeXueIndex}
          setActiveXueIndex={setActiveXueIndex}
          showSubBranches={showSubBranches}
          layers={layers}
          toggleLayer={toggleLayer}
          luopanLayers={luopanLayers}
          luopanOpacity={luopanOpacity}
          luopanSize={luopanSize}
          luopanColor={luopanColor}
          onMapClick={handleMapClick}
          onBboxSelect={handleBboxSelect}
          onXueClick={handleXueClick}
          cesiumContainerRef={cesiumContainerRef}
          cesiumLoading={cesiumLoading}
          onMapReady={(map, L) => setEnvMap({ map, L })}
          aiVisualHints={veinVisualHints}
          editMode={overrideEditMode}
          onGorgeDrag={(pos) => setOverride('gorge', pos)}
        />

        {/* 龙脉重构决策②：AI 影像辅助触发（仅 DEM 质量分 <0.5 时显示；输出为展示层虚线，不改几何） */}
        {veinDemQualityScore != null && veinDemQualityScore < 0.5 && (
          <div className="absolute top-12 right-2 z-[600] flex flex-col items-end gap-1">
            <button
              onClick={handleVeinRidgeAi}
              disabled={veinHintBusy}
              className="px-2 py-1 rounded border border-amber-600/50 bg-black/70 backdrop-blur text-[11px] text-amber-300 hover:bg-black/85 disabled:opacity-50 shadow"
            >
              {veinHintBusy ? 'AI 分析中…' : '🛰 AI 影像辅助（DEM 低质量纠偏）'}
            </button>
            {veinHintMsg && (
              <div className="max-w-[260px] rounded bg-black/70 px-2 py-1 text-[10px] text-slate-300">{veinHintMsg}</div>
            )}
          </div>
        )}

        {/* ===== 中心罗盘叠加（需求3：新图源可视化叠加——经典/专业切换 + 阴宅9盘面 + 滚轮缩放 + 透明化，'罗盘'图层联动） ===== */}
        {/* P2-D3：cesium3d 模式排除——Cesium 引擎内已有 addCompassOverlay 罗盘，避免双罗盘重叠 */}
        {/* P1-A1：2D 模式罗盘锚定地理点（latLngToContainerPoint），平移/缩放后跟随选中点而非固定视口中心 */}
        {viewMode !== 'cesium3d' && layers['罗盘'] && facingDegree != null && (
          <div style={{
            position: 'absolute',
            top: luopanScreenPos ? luopanScreenPos.top : '50%',
            left: luopanScreenPos ? luopanScreenPos.left : '50%',
            transform: 'translate(-50%, -50%)',
            zIndex: 850,
            pointerEvents: 'none',
          }}>
            <YinMapCenterOverlay
              facingDegree={facingDegree}
              sittingMountainName={derived.sittingMountainName}
              luopanSize={luopanSize}
              luopanLayers={luopanLayers}
              luopanOpacity={luopanOpacity}
              theme={getLuopanTheme(luopanColor)}
            />
          </div>
        )}

        {/* R2a 外环境标注：绘制层 + 能量线叠加（仅 2D/增强/卫星 Leaflet 模式） */}
        {envMap && (viewMode === '2d' || viewMode === 'enhanced' || viewMode === 'satellite') && (
          <React.Suspense fallback={null}>
            <EnergyLineOverlayLazy map={envMap.map} L={envMap.L} facing={facingDegree} />
            <EnvFeatureDrawLayerLazy map={envMap.map} L={envMap.L} facing={facingDegree} />
            <YinOverrideDraftLayerLazy map={envMap.map} L={envMap.L} />
          </React.Suspense>
        )}

        {/* ===== 左侧浮动工具栏（top-left 插槽） ===== */}
        <YinToolbar
          selectedCity={selectedCity}
          onCityChange={handleCityChange}
          onLocateMe={handleLocateMe}
          resolution={resolution}
          setResolution={setResolution}
          demSource={demSource}
          setDemSource={setDemSource}
          gridSize={gridSize}
          setGridSize={setGridSize}
          coarseDem={(() => {
            const q = derived.existingXueEvaluation?.dataQuality;
            if (!q?.coarse) return null;
            return { resolutionM: q.demResolutionM, onRerunSmallerRange: () => { setSearchRadiusKm(2.5); void startAnalysis(2.5); } };
          })()}
          searchRadiusKm={searchRadiusKm}
          searchRangeMode={searchRangeMode}
          onSearchRangeModeChange={setSearchRangeMode}
          evaluateMode={evaluateMode}
          onEvaluateModeChange={setEvaluateMode}
          evaluateFacing={evaluateFacing}
          onEvaluateFacingChange={setEvaluateFacing}
          onSearchRadiusChange={km => {
            setSearchRadiusKm(km);
            // 已选点时同步重算 bbox，避免“改了范围但框不变”的困惑
            if (selectedPoint) {
              const d = km / 111;
              const nb: [number, number, number, number] = [selectedPoint[1] - d, selectedPoint[0] - d, selectedPoint[1] + d, selectedPoint[0] + d];
              setBbox(nb);
              mapState.setBbox(nb);
            }
          }}
          viewMode={viewMode}
          setViewMode={setViewMode}
          hasDem={!!fullDemData}
          loading={loading}
          progress={progress}
          selectedPoint={selectedPoint}
          bbox={bbox}
          hasReport={!!report}
          // B3384：不能直接传 startAnalysis——Button onClick 会把 MouseEvent 当作
          // overrideRadiusKm 传入（实机复现：radiusKm=Event → toFixed TypeError → 分析中断）
          onStartAnalysis={() => { void startAnalysis(); }}
          onReset={reset}
          autoFacing={facingDegree}
          autoEntry={waterDetails?.entry}
          autoExit={waterDetails?.exit}
          onCreateSkeleton={() => {
            const center = selectedPoint ?? mapCenter;
            setReport(createManualReportSkeleton({ location: center, bbox: bbox ?? undefined }));
            setShowResults(true);
          }}
          sketchStyle={sketchStyle}
          setSketchStyle={setSketchStyle}
          layers={layers}
          toggleLayer={toggleLayer}
          // B5638：经纬度手输 ⇒ 设选中点 + 居中 + 同步 bbox（与"点选"同一条路径，避免两套口径）
          onCoordinatesEnter={(lat, lng) => {
            setSelectedPoint([lat, lng]);
            setMapCenter([lat, lng]);
            setMapZoom(14);
            const d = searchRadiusKm / 111;
            const nb: [number, number, number, number] = [lng - d, lat - d, lng + d, lat + d];
            setBbox(nb);
            mapState.setBbox(nb);
          }}
          onTombSelect={(tombId, coord) => {
            // R7-1: 历史名墓选择 → 设 selectedPoint + 飞到坐标 + 触发寻龙
            setSelectedPoint(coord);
            setMapCenter(coord);
            setMapZoom(14);
            // 同步 bbox（圆形范围的外接正方形）
            const d = searchRadiusKm / 111;
            const nb: [number, number, number, number] = [coord[1] - d, coord[0] - d, coord[1] + d, coord[0] + d];
            setBbox(nb);
            mapState.setBbox(nb);
            // 自动触发分析（异步，不阻塞 UI；经 ref 取最新闭包，见 startAnalysisRef 注释）
            setTimeout(() => startAnalysisRef.current(), 100);
          }}
        />

        {/* ===== 右侧浮动结果面板（top-right 插槽） ===== */}
        {effectiveReport && (
          <YinResultsPanel
            derived={derived}
            osmPrefetchNote={describeOsmPrefetchNote(osmPrefetchInfo)}
            effectiveReport={effectiveReport}
            report={report}
            fullDemData={fullDemData}
            showResults={showResults}
            setShowResults={openResults}
            activeXueIndex={activeXueIndex}
            setActiveXueIndex={setActiveXueIndex}
            showSubBranches={showSubBranches}
            setShowSubBranches={setShowSubBranches}
            nearbyHistory={nearbyHistory}
            selectedPoint={selectedPoint}
            selectedCity={selectedCity}
            resolution={resolution}
            jumpToPoint={jumpToPoint}
            // B3389：一键高精度复评（平洋判据在低分 DEM 下失真时的可执行出口；
            // 半宽 2.5km + hd 网格 ≈ 20-30m 有效分辨率，让平洋微起伏可辨）
            onRerunWithRange={(km) => { setSearchRadiusKm(km); void startAnalysis(km); }}
            onLoadSaved={d => {
              if (d.selectedPoint) setSelectedPoint(d.selectedPoint);
              if (d.selectedCity) setSelectedCity(d.selectedCity);
              if (d.resolution) setResolution(d.resolution);
            }}
            onSelectNearby={(lat, lng) => { setSelectedPoint([lat, lng]); setMapCenter([lat, lng]); }}
            imageryFailure={imageryFailure}
            qualityReport={qualityReport}
          />
        )}

        {/* 形峦截图卡片（紧凑小图标：默认收起 3 快捷按钮，展开全 12 视角）
            定位左下角：避开右上角寻龙结果面板/罗盘浮层（用户实机：相互遮挡） */}
        {effectiveReport && sketchStyle && (
          <div className="absolute bottom-2 left-2 z-[1200]">
            <XingjiaSketchCard
              key={`${activeXueIndex}-${sketchStyle ?? 'off'}`}
              onCapture={handleSketchCapture}
              onAiAssist={handleSketchAi}
              enabled={!!cesiumEngineRef.current}
              sketchActive={!!sketchStyle}
            />
          </div>
        )}

        {/* ===== 右侧罗盘浮层（替代原 TerrainMap 右侧『图层控制』面板：
              图层开关归左侧工具栏，右侧专责罗盘显示 + 大小调整；
              罗盘中心叠加盘可见时才显示，避免空载干扰） ===== */}
        {viewMode !== 'cesium3d' && layers['罗盘'] === true && (
          <YinLuopanDock
            luopanVisible={layers['罗盘'] === true}
            toggleLayer={toggleLayer}
            luopanSize={luopanSize}
            setLuopanSize={setLuopanSize}
            luopanMin={luopanMin}
            luopanMax={luopanMax}
            resetLuopanSize={resetLuopanSize}
            luopanLayers={luopanLayers}
            setLuopanLayers={setLuopanLayers}
            luopanOpacity={luopanOpacity}
            setLuopanOpacity={setLuopanOpacity}
            luopanColor={luopanColor}
            setLuopanColor={changeLuopanColor}
          />
        )}

        {/* ===== 浮层集合（top-center 拾取卡 / bottom-center 提示条 / modal 城市确认）===== */}
        <YinPanelOverlays
          cesiumPickInfo={cesiumPickInfo}
          setCesiumPickInfo={setCesiumPickInfo}
          viewMode={viewMode}
          hasReport={!!report}
          loading={loading}
          selectedPoint={selectedPoint}
          selectedCity={selectedCity}
          pendingCity={pendingCity}
          confirmCitySwitch={confirmCitySwitch}
          cancelCitySwitch={cancelCitySwitch}
        />
      </div>
      <TermKnowledgeHost />
    </div>
  );
}
