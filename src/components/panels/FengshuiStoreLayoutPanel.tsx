/**
 * 门店风水布局设计面板 v4.0 — 三区布局版（E19）
 *
 * 左侧参数栏：选址坐标/朝向 + 店面尺寸/绘制 + 风水参数
 * 中央主视图：选址地图（MapLibre）、店面布局（Konva编辑器/九宫）、3D效果图
 * 右侧结果栏：外煞评估 + 布局方案 + 八宅/紫白/流年 + 龙门八局 + 条文引用
 * 计算按钮悬浮固定，计算中骨架屏；移动端降级底部抽屉。
 */

import React, { useState, useCallback, useMemo, Suspense, lazy, useRef, useEffect } from 'react';
import { logger } from '../../utils/logger';   // B5217：控制台输出统一走 logger（src console 棘轮归零）
import { markCalcStart } from '../../utils/calc_timer';   // B4944：**同步**打点（异步 import 会与主流程竞态 ⇒ 取不到 ms）
import { waterMouthLabel, longmenMatchLabel } from './store_longmen_summary';   // B5091：龙门八局卡片文案单一真源
import { createPortal } from 'react-dom';
import { Store, MapPin, Pencil, Box, Compass, Sparkles, BookOpen, ChevronDown, ChevronUp, Calendar, AlertTriangle, TrendingUp, Users } from 'lucide-react';
import { installMaplibreWorker } from '../../utils/maplibre_worker.ts';
import { Button } from '../ui/button.tsx';
import { passageCountLabel } from './store_passage_label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select.tsx';
import { designShopLayout } from '../../engine/fengshui/yang/shop_layout_engine';
import { YangPassageEvidenceSection } from '../common/YangPassageEvidenceSection';
import { assessExternalSha, type ExternalShaResult, type ExternalSha3D, type LocationContext } from '../../engine/fengshui/yang/external_sha';
import { assessShaDataCompleteness } from '../../engine/fengshui/road_sha_analysis'; // B3281：数据完整度分层
import { classifyRoadElevations } from '../../engine/fengshui/road_elevation'; // B3284：道路高架/下穿语义判定
// B3300：影像建筑 × OSM 建筑覆盖交叉校验（门店侧——发现 OSM 建筑漏测）
import { crosscheckBuildingCoverage } from '../../engine/fengshui/yin/building_coverage_crosscheck';
import { fetchImageryAnalysis } from '../../engine/fengshui/yin/imagery_client';
import { useLicenseStore } from '../../stores/licenseStore';
import { fetchGeoSpatialData, clearGeoSpatialCache } from '../../engine/fengshui/geospatial_fetch';
import { clearGeoKeyBlacklist } from '../../engine/fengshui/domestic_poi';
import { roadsToLocationContext, bearingBetween, analyzeExternalShas } from '../../engine/fengshui/road_sha_analysis';
import { haversineMeters } from '../../engine/fengshui/sha_detection';
import { analyzeTerrainRelief } from '../../engine/fengshui/terrain_relief';
import { computeCrosshairSync, applyCrosshairSync } from '../../utils/crosshair_sync';
import type { ShopLayoutInput, ShopLayoutDesign } from '../../engine/fengshui/yang/shop_layout_engine';
import type { FloorPlan } from '../../engine/fengshui/yang/floorplan_models';
import { calculateAuspiciousPositions, type AuspiciousResult } from '../../engine/fengshui/yang/auspicious_positions';
import { calculateShopPositions, type ShopPositionResult } from '../../engine/fengshui/yang/shop_position_calc';
import { analyzeLiunianShenshaByYear } from '../../engine/fengshui/yang/liunian_shensha';
import { PRESET_STORE_LAYOUTS, recommendStoreLayout, alignGodOfWealth } from '../../data/preset_store_layouts';
import { evaluateDahanBureau, type DahanBureauResult } from '../../engine/fengshui/shop/dahan_shop_rules';
import { computeRoomLuckMap } from '../../engine/fengshui/yang/room_luck_map';
import { analyzeOccupantBazi } from '../../engine/fengshui/yang/mingli_fengshui';
import { detectMissingCorners, type MissingCornerReport } from '../../engine/fengshui/yang/missing_corner';
import { useBirthInputStore } from '../../stores/birthInputStore';
import { TWENTY_FOUR_MOUNTAINS } from '../../engine/fengshui/constants';
import TermKnowledgeHost from '../visualizations/TermKnowledgeCard';
import FengshuiDashboard from '../visualizations/FengshuiDashboard';
import LegendPanel from '../visualizations/LegendPanel';
import { useLinkFocusScroll } from '../../hooks/useLinkFocus';
import type { FengshuiPassage } from '../../engine/fengshui/passages';
import { generateCFDData, type CFDData } from '../visualizations/CFDOverlay';
import { simulateQiFlowAsync } from '../../engine/fengshui/yang/qi_flow_worker_client';
import { cacheManager, buildQiFlowCacheKey } from '../../utils/cache_service';
import type { QiFlowResult } from '../../engine/fengshui/yang/qi_flow_physics';
import { generateOccupantHeat, generateCustomerFlowPaths } from '../../engine/fengshui/yang/occupant_activity';
import { generateLiunianStarMarkers } from '../../engine/fengshui/yang/sha_markers_3d';
import { autoPlaceFurniture } from '../visualizations/IsometricFurniture';
import { adaptAutoFurnitureToItems } from '../visualizations/furniture_adapters';
import type { FurniturePlacement } from '../visualizations/IsometricRenderer';
import type { MarkerData } from '../visualizations/FengshuiMarkers';
import ThreePaneLayout, { ResultSkeleton } from '../layout/ThreePaneLayout';
import LazyReveal from '../layout/LazyReveal';
// G54 图形样式面板（字号/线宽/线色/背景，localStorage 持久化）
import GraphStylePanel from '../common/GraphStylePanel';
// G61 左侧参数栏折叠卡片（要点折叠、完整信息平铺）
import CollapsibleCard from '../common/CollapsibleCard';
import MultiPointComparisonCard from '../fengshui/MultiPointComparisonCard';
import { CuiMethodsPanel } from '../fengshui/CuiMethodsPanel';
import LuopanSizeControl from '../visualizations/LuopanSizeControl';
import { useLuopanSize } from '../../hooks/useLuopanSize';
// 需求4：地图瓦片代理/直连 URL 与运行期回退开关（与 Leaflet/Cesium 三端共享）
import {
  TILE_PROXY_ENABLED,
  TILE_FALLBACK_ENABLED,
  browserDirectFallbackEnabled,
  OSM_TILES_PROXY,
  OSM_TILES_DIRECT_MAPLIBRE,
  TILE_FALLBACK_STATUSES,
  resolveOsmTiles,
  resolveSatelliteTiles,
  SATELLITE_TILES_PROXY,
  SATELLITE_TILES_DIRECT_MAPLIBRE,
} from '../../utils/tile_fallback';
// R0-2+R2-2: 外煞注册表 + 手工标注扩展
import { SHA_CATALOG, groupShaByCategory, getShaSpec, type ShaSpec } from '../../engine/fengshui/yang/sha_registry';
// R2-4: 地图绘制外煞特征层（阴宅 EnvFeatureDrawLayer 的门店 MapLibre 版：框选/连续加点/单点旋转）
import StoreShaDrawLayer, { SHA_TOOL_ORDER, SHA_TOOL_META, featureShaContext, type ShaFeature, type ShaFeatureKind } from '../visualizations/StoreShaDrawLayer';
// R15 需求⑤: 面板行为上报（calc/layout/geo，静默失败）
import { reportActivity } from '../../services/telemetry';
import { getReportBridge } from '../../utils/report_data_bridge'; // B1842：玄空飞星真数据源
import { softErrorMessage } from '../../utils/error_fingerprint.ts'; // B3725：中文引导原样显示，异常原文走指纹
import { describeStoreNotices } from './store_layout_notices'; // B4776：推定输入 / 降级子块
import StoreLayoutNotices from './StoreLayoutNotices';

// 懒加载重组件
const FloorPlanEditor = lazy(() => import('../visualizations/FloorPlanEditor'));
const IsometricRenderer = lazy(() => import('../visualizations/IsometricRenderer'));
const House3DScene = lazy(() => import('../visualizations/House3DScene'));
const YangMapCenterOverlay = lazy(() => import('../visualizations/YangMapCenterOverlay'));

// ═══════════════════════════════════════
// 中央视图类型
// ═══════════════════════════════════════

type ViewId = 'location' | 'draw' | 'render3d';

const VIEWS: { id: ViewId; label: string; icon: React.ReactNode }[] = [
  { id: 'location', label: '选址地图', icon: <MapPin className="w-3.5 h-3.5" /> },
  { id: 'draw', label: '店面布局', icon: <Pencil className="w-3.5 h-3.5" /> },
  { id: 'render3d', label: '效果图', icon: <Box className="w-3.5 h-3.5" /> },
];

// 商业类型选项
const BUSINESS_TYPES = [
  '餐饮', '零售', '服装', '美容美发', '医疗诊所',
  '教育培训', '金融', '科技', '珠宝', '花店',
  '书店', '超市', '药店', '茶馆', '其他',
];

// 九宫格排列（洛书顺序）
const LOSHU_GRID = [[4, 9, 2], [3, 5, 7], [8, 1, 6]];
const PALACE_NAMES = ['', '坎(北)', '坤(西南)', '震(东)', '巽(东南)', '中宫', '乾(西北)', '兑(西)', '艮(东北)', '离(南)'];

const ELEMENTS = ['金', '木', '水', '火', '土'];

// 中国主要城市预设（门店选址快捷定位：直辖市 + 省会 + 主要城市）
const CITY_PRESETS: Array<{ name: string; lng: number; lat: number }> = [
  { name: '北京', lng: 116.4074, lat: 39.9042 },
  { name: '上海', lng: 121.4737, lat: 31.2304 },
  { name: '广州', lng: 113.2644, lat: 23.1291 },
  { name: '深圳', lng: 114.0579, lat: 22.5431 },
  { name: '杭州', lng: 120.1551, lat: 30.2741 },
  { name: '南京', lng: 118.7969, lat: 32.0603 },
  { name: '苏州', lng: 120.5853, lat: 31.2989 },
  { name: '天津', lng: 117.1902, lat: 39.1256 },
  { name: '重庆', lng: 106.5516, lat: 29.563 },
  { name: '成都', lng: 104.0665, lat: 30.5723 },
  { name: '武汉', lng: 114.3055, lat: 30.5928 },
  { name: '西安', lng: 108.9398, lat: 34.3416 },
  { name: '郑州', lng: 113.6254, lat: 34.7466 },
  { name: '长沙', lng: 112.9388, lat: 28.2282 },
  { name: '合肥', lng: 117.2272, lat: 31.8206 },
  { name: '济南', lng: 117.1201, lat: 36.6512 },
  { name: '青岛', lng: 120.3826, lat: 36.0671 },
  { name: '沈阳', lng: 123.4315, lat: 41.8057 },
  { name: '大连', lng: 121.6147, lat: 38.914 },
  { name: '哈尔滨', lng: 126.5349, lat: 45.8038 },
  { name: '长春', lng: 125.3235, lat: 43.8171 },
  { name: '石家庄', lng: 114.5149, lat: 38.0428 },
  { name: '太原', lng: 112.5489, lat: 37.8706 },
  { name: '呼和浩特', lng: 111.7492, lat: 40.8424 },
  { name: '兰州', lng: 103.8343, lat: 36.0611 },
  { name: '西宁', lng: 101.7782, lat: 36.6171 },
  { name: '银川', lng: 106.2309, lat: 38.4872 },
  { name: '乌鲁木齐', lng: 87.6168, lat: 43.8256 },
  { name: '拉萨', lng: 91.1172, lat: 29.6442 },
  { name: '昆明', lng: 102.8329, lat: 24.8801 },
  { name: '贵阳', lng: 106.6302, lat: 26.647 },
  { name: '南宁', lng: 108.3669, lat: 22.817 },
  { name: '海口', lng: 110.1983, lat: 20.044 },
  { name: '三亚', lng: 109.5119, lat: 18.2528 },
  { name: '福州', lng: 119.2965, lat: 26.0745 },
  { name: '厦门', lng: 118.0894, lat: 24.4798 },
  { name: '南昌', lng: 115.8582, lat: 28.682 },
  { name: '宁波', lng: 121.5503, lat: 29.8746 },
  { name: '温州', lng: 120.6994, lat: 27.9949 },
];

/** 门店点 + 方位角/距离 → 目标经纬度（反算：手工煞点从极坐标还原到地图坐标） */
function destLatLng(origin: [number, number], bearing: number, meters: number): [number, number] {
  const R = 6371000;
  const [lat0, lng0] = origin;
  const δ = meters / R;
  const θ = bearing * Math.PI / 180;
  const φ1 = lat0 * Math.PI / 180;
  const λ1 = lng0 * Math.PI / 180;
  const φ2 = Math.asin(Math.sin(φ1) * Math.cos(δ) + Math.cos(φ1) * Math.sin(δ) * Math.cos(θ));
  const λ2 = λ1 + Math.atan2(Math.sin(θ) * Math.sin(δ) * Math.cos(φ1), Math.cos(δ) - Math.sin(φ1) * Math.sin(φ2));
  return [φ2 * 180 / Math.PI, λ2 * 180 / Math.PI];
}

/** 方位角 → 八卦方位名（UI 检测明细用，0°=北） */
function directionName(angle: number): string {
  const a = ((angle % 360) + 360) % 360;
  if (a < 22.5 || a >= 337.5) return '北';
  if (a < 67.5) return '东北';
  if (a < 112.5) return '东';
  if (a < 157.5) return '东南';
  if (a < 202.5) return '南';
  if (a < 247.5) return '西南';
  if (a < 292.5) return '西';
  return '西北';
}

// P4.2: 手工外煞条目 schema v2 —— 增加地图坐标 lat/lng（旧数据无坐标时按方向/距离投影回填）
type ManualSha = { id: string; kind: string; direction: number; distance: number; lat?: number; lng?: number };
// 门店未选址时的默认投影原点（北京），仅用于旧数据回填兜底
const DEFAULT_STORE_ORIGIN: [number, number] = [39.9, 116.4];

// ═══════════════════════════════════════
// 主面板
// ═══════════════════════════════════════

export default function FengshuiStoreLayoutPanel() {
  useLinkFocusScroll(); // V1.4 图→文联动：标注点击滚动定位 data-fs-link 条目
  const [activeView, setActiveView] = useState<ViewId>('location');
  /** B5639：效果图是否曾打开过（打开过就常驻挂载，避免 WebGL 上下文销毁→切回黑屏） */
  const [hasOpenedRender3d, setHasOpenedRender3d] = useState(false);
  useEffect(() => { if (activeView === 'render3d') setHasOpenedRender3d(true); }, [activeView]);
  const [useEditor, setUseEditor] = useState(false);
  // G54 图形样式面板展开状态
  const [showStylePanel, setShowStylePanel] = useState(false);

  // === 选址状态 ===
  const [selectedLat, setSelectedLat] = useState(0);
  const [selectedLng, setSelectedLng] = useState(0);
  const [storeFacing, setStoreFacing] = useState(180); // 默认朝南
  const [shaResult, setShaResult] = useState<ExternalShaResult | null>(null);
  const [shaMarkers3D, setShaMarkers3D] = useState<ExternalSha3D[]>([]);
  const [shaLoading, setShaLoading] = useState(false);
  const [shaWarning, setShaWarning] = useState('');
  // B3281：数据精度/完整性注记（阈值临界、稀疏覆盖——低精度 GIS 下的结论边界）
  const [shaDataNotes, setShaDataNotes] = useState<string[]>([]);
  // 数据源诊断（黑盒透视：用户反馈看不到周边到底取到了什么数据）
  const [geoDiag, setGeoDiag] = useState<{
    source: string; warning?: string; fetchFailed: boolean; radius: number;
    counts: Record<string, number>;
    samples: Array<{ cat: string; label: string; distance: number; bearing: number; detail: string }>;
  } | null>(null);
  // R2-2: 手工标注外煞（数据不足时补充）—— 类型扩展至 SHA_CATALOG 全部≥20 种；localStorage 自动保存/恢复
  const [manualShas, setManualShas] = useState<ManualSha[]>(() => {
    try {
      const raw = localStorage.getItem('store_manual_shas');
      if (!raw) return [];
      const parsed = JSON.parse(raw) as Array<Partial<ManualSha> & { id: string; kind: string; direction: number; distance: number }>;
      // R8-3: 加载钳制——过滤距离无效/超限条目（历史脏数据可能残留 706km 级荒谬距离；
      // UI 输入框已限制 max=500，此处兑底清理旧 localStorage）
      const valid = parsed.filter(m =>
        Number.isFinite(m.distance) && m.distance >= 1 && m.distance <= 500
      );
      // P4.2: v1 旧条目（无 lat/lng）按 direction/distance 投影回填坐标，保证地图可定位、可拖拽
      return valid.map(m => {
        if (typeof m.lat === 'number' && typeof m.lng === 'number') return m as ManualSha;
        const [lat, lng] = destLatLng(DEFAULT_STORE_ORIGIN, m.direction, m.distance);
        return { ...m, lat, lng } as ManualSha;
      });
    } catch {
      return [];
    }
  });
  // 手工标注外煞自动保存（每次变更落 localStorage）
  useEffect(() => {
    try {
      if (manualShas.length === 0) localStorage.removeItem('store_manual_shas');
      else localStorage.setItem('store_manual_shas', JSON.stringify(manualShas));
    } catch {
      // localStorage 不可用时静默跳过
    }
  }, [manualShas]);
  // R2-4: 地图绘制外煞特征（阴宅式：框选/连续加点/单点旋转；localStorage 自动保存/恢复）
  const [shaFeatures, setShaFeatures] = useState<ShaFeature[]>(() => {
    try {
      const raw = localStorage.getItem('store_sha_features');
      if (!raw) return [];
      const parsed = JSON.parse(raw) as ShaFeature[];
      return Array.isArray(parsed) ? parsed.filter(f => f && f.id && f.kind && Array.isArray(f.coords)) : [];
    } catch {
      return [];
    }
  });
  useEffect(() => {
    try {
      if (shaFeatures.length === 0) localStorage.removeItem('store_sha_features');
      else localStorage.setItem('store_sha_features', JSON.stringify(shaFeatures));
    } catch {
      // localStorage 不可用时静默跳过
    }
  }, [shaFeatures]);
  // 地图绘制工具（17 类；激活时与 shaPlaceMode 互斥）
  const [shaDrawTool, setShaDrawTool] = useState<ShaFeatureKind | null>(null);
  const handleAddShaFeature = useCallback((f: ShaFeature) => setShaFeatures((p) => [...p, f]), []);
  const handleRemoveShaFeature = useCallback((id: string) => setShaFeatures((p) => p.filter(x => x.id !== id)), []);
  const handleUpdateShaFeature = useCallback((id: string, patch: Partial<ShaFeature>) => setShaFeatures((p) => p.map(x => x.id === id ? { ...x, ...patch } : x)), []);
  const handleEnterDrawTool = useCallback((tool: ShaFeatureKind) => { setShaPlaceMode(null); setShaDrawTool(tool); }, []);
  const handleExitDrawTool = useCallback(() => setShaDrawTool(null), []);

  const [locationConfirmed, setLocationConfirmed] = useState(false);

  // === 绘制/分析状态 ===
  const [floorPlan, setFloorPlan] = useState<FloorPlan | null>(null);
  const [sitting, setSitting] = useState('子');
  const [facing, setFacing] = useState('午');
  const [year, setYear] = useState(new Date().getFullYear());
  const [width, setWidth] = useState(10);
  const [depth, setDepth] = useState(15);
  const [height, setHeight] = useState(3.5);
  const [floors, setFloors] = useState(1);
  const [businessType, setBusinessType] = useState('零售');
  const [favorableElements, setFavorableElements] = useState<string[]>([]);
  // 命盘联动：店主八字（从主命盘 birthInputStore 导入，可手工覆盖；null = 未导入，用中性默认）
  const [owner, setOwner] = useState<{ year: number; month: number; day: number; hour: number; gender: 'male' | 'female' } | null>(null);
  const [favorableSource, setFavorableSource] = useState<'auto' | 'manual'>('manual');

  // 首次挂载：从命盘同步店主生日/性别并自动推导喜用神（命盘为默认值时不动）
  const importOwnerFromBirthInput = useCallback((silent: boolean) => {
    const b = useBirthInputStore.getState();
    const untouched = b.month === 1 && b.day === 1 && b.year === new Date().getFullYear();
    if (untouched && silent) return;
    if (!untouched) {
      setOwner({ year: b.year, month: b.month, day: b.day, hour: b.hour, gender: b.gender });
    }
    const r = analyzeOccupantBazi(b.year, b.month, b.day, b.hour, b.gender);
    if (r) {
      setFavorableElements([r.favorable, r.xishen].filter((e, i, a) => e && a.indexOf(e) === i));
      setFavorableSource('auto');
    }
  }, []);
  useEffect(() => { importOwnerFromBirthInput(true); }, [importOwnerFromBirthInput]);
  const [design, setDesign] = useState<ShopLayoutDesign | null>(null);
  const [missingCorner, setMissingCorner] = useState<MissingCornerReport | null>(null);
  const [auspicious, setAuspicious] = useState<AuspiciousResult | null>(null);
  const [shopPositions, setShopPositions] = useState<ShopPositionResult | null>(null);
  const [dahan, setDahan] = useState<DahanBureauResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  // R2-5: 右栏折叠默认展开外煞评估（单开）；无外煞结果时由下方 effect 自动切到有数据的块
  const [expandedSection, setExpandedSection] = useState<string | null>('sha');
  const [showPassages, setShowPassages] = useState(false);

  // R2-5: 结果变化时若当前展开块无对应数据（如未评估外煞直接生成布局方案），
  // 自动切到第一个有数据的块（bazhai 优先），保证右栏默认总有内容可见
  useEffect(() => {
    const blocks: Array<[string, boolean]> = [
      ['sha', !!shaResult],
      ['bazhai', !!auspicious],
      ['design', !!design],
      ['positions', !!(shopPositions && shopPositions.marks.length > 0)],
    ];
    const cur = blocks.find(([k]) => k === expandedSection);
    if (cur && !cur[1]) {
      const first = blocks.find(([, has]) => has);
      if (first) setExpandedSection(first[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shaResult, auspicious, design, shopPositions]);

  // === 3D效果图状态 ===
  const [cfdMode, setCfdMode] = useState<'wind' | 'light' | 'combined' | 'people'>('combined');
  // 真实气流物理结果（自动计算，Worker→后端→主线程三级降级）
  const [qiFlowResult, setQiFlowResult] = useState<any>(null);

  // 流年神煞（供选址地图罗盘叠加层标注太岁/岁破/三煞/五黄）
  const liunianShensha = useMemo(() => {
    try {
      return analyzeLiunianShenshaByYear(year, sitting, facing);
    } catch {
      return null;
    }
  }, [year, sitting, facing]);

  // 家具摆放
  const furniturePlacements = useMemo<FurniturePlacement[]>(() => {
    if (!floorPlan || !floorPlan.rooms?.length) return [];
    const room0 = floorPlan.rooms[0];
    return autoPlaceFurniture({ x: room0.x, y: room0.y, width: room0.width, height: room0.height, type: 'commercial' });
  }, [floorPlan]);

  // CFD数据
  const cfdData = useMemo<CFDData | null>(() => {
    if (!floorPlan || !design) return null;
    return generateCFDData(floorPlan, sitting, facing, selectedLat || undefined);
  }, [floorPlan, design, sitting, facing, selectedLat]);

  // V1.6 房间级吉凶映射（E2.5）：供户型编辑器房间着色 + 九宫飞星叠加
  const roomLuckData = useMemo(() => {
    if (!floorPlan?.rooms?.length) return undefined;
    try {
      return computeRoomLuckMap(floorPlan, { sitting, facing, moveInYear: year });
    } catch {
      return undefined;
    }
  }, [floorPlan, sitting, facing, year]);

  // 人气模型：活动热力 + 顾客动线（入口→展示/收银，纯函数）
  const peopleData = useMemo(() => {
    if (!floorPlan) return undefined;
    try {
      return {
        heat: generateOccupantHeat(floorPlan),
        customerPaths: generateCustomerFlowPaths(floorPlan),
      };
    } catch {
      return undefined;
    }
  }, [floorPlan]);

  // 流年神煞星曜标注（环绕店面外圈，科技3D常显）
  const liunianMarkers = useMemo(() => {
    if (!floorPlan) return [];
    try {
      return generateLiunianStarMarkers(sitting, facing, year, floorPlan.dimensions);
    } catch {
      return [];
    }
  }, [floorPlan, sitting, facing, year]);

  // 自动计算真实气流（debounce 800ms；Worker→后端→主线程三级降级），替代假 CFD 依赖
  useEffect(() => {
    if (!floorPlan) { setQiFlowResult(null); return; }
    const controller = new AbortController();
    let cancelled = false;
    const timer = setTimeout(() => {
      // 需求⑥：浏览器持久缓存——同户型同坐向命中时直接复用模拟结果
      const qiKey = buildQiFlowCacheKey({ floorPlan, sitting, facing });
      cacheManager.get(qiKey)
        .then((cached) => {
          if (cancelled) return;
          if (cached) { setQiFlowResult(cached as QiFlowResult); return; }
          return simulateQiFlowAsync(floorPlan, sitting, facing, { timeout: 30000, signal: controller.signal })
            .then((res) => {
              if (cancelled) return;
              setQiFlowResult(res);
              cacheManager.set(qiKey, res).catch(() => {});
            });
        })
        .catch((err: any) => {
          if (!err?.message?.includes('取消')) console.error('Auto qi flow error:', err);
        });
    }, 800);
    return () => { cancelled = true; clearTimeout(timer); controller.abort(); };
  }, [floorPlan, sitting, facing]);

  // Markers：布局设计（收银/神位/摆件）+ 吉凶方位（shopPositions）统一落 2D 画布与 3D 场景
  const markers = useMemo<MarkerData[]>(() => {
    const m: MarkerData[] = [];
    // 渲染平面坐标系：有手绘户型时为像素（100px=1m，科技3D/等轴测共用）；无户型时等轴测 renderPlan 为米制
    const dims = floorPlan?.dimensions ?? { width, height: depth };
    const sx = dims.width / Math.max(0.1, width);
    const sy = dims.height / Math.max(0.1, depth);
    // shopPositions 的 worldX/Y 基于 planForCalc（无户型时为 width*100 合成像素），需换算回渲染坐标系
    const posScale = floorPlan ? 1 : 1 / 100;
    if (design) {
      // 收银位标注
      m.push({
        id: 'cash_register',
        worldX: design.cashRegister.position.x * sx,
        worldY: design.cashRegister.position.z * sy,
        type: 'wealth',
        label: '💰 收银位',
        score: 90,
        detail: design.cashRegister.reason,
      });
      // 神位标注
      m.push({
        id: 'altar',
        worldX: design.altar.position.x * sx,
        worldY: design.altar.position.z * sy,
        type: 'auspicious',
        label: '🙏 神位',
        score: 85,
        detail: design.altar.reason,
      });
      // 九宫催旺/化解摆件（planDisplayItems 输出，凶星位放化解物为警示色）
      design.displays.forEach((d, i) => {
        const isRemedy = d.reason.includes('凶星');
        m.push({
          id: `display_${i}`,
          worldX: d.position.x * sx,
          worldY: d.position.z * sy,
          type: isRemedy ? 'inauspicious' : 'auspicious',
          label: `${isRemedy ? '⚠️' : '✨'} ${d.type}`,
          subLabel: d.wuxing,
          detail: d.reason,
        });
      });
    }
    // 八宅/紫白/曜煞/流年吉凶方位（worldX/Y 基于 planForCalc 坐标系，按 posScale 归一到渲染平面）
    const KIND_TO_MARKER: Record<string, MarkerData['type']> = {
      wealth: 'wealth', wenchang: 'auspicious', noble: 'auspicious', health: 'health',
      yaosha: 'inauspicious', wuhuang: 'inauspicious', taisui: 'inauspicious',
      suipo: 'inauspicious', sansha: 'inauspicious',
    };
    for (const p of shopPositions?.marks ?? []) {
      m.push({
        id: `pos_${p.kind}_${p.direction}`,
        worldX: p.worldX * posScale,
        worldY: p.worldY * posScale,
        type: KIND_TO_MARKER[p.kind] ?? (p.auspicious ? 'auspicious' : 'inauspicious'),
        label: p.label,
        subLabel: p.mountain ?? p.direction,
        score: p.weight * 10,
        detail: p.suggestion,
      });
    }
    return m;
  }, [design, shopPositions, floorPlan, width, depth]);

  // 古籍条文（动态按需加载条文大 chunk，避免拖入面板首屏）
  const [relatedPassages, setRelatedPassages] = useState<FengshuiPassage[]>([]);
  /**
   * B4798 —— 相关条文**命中总数**（不是取回条数）。
   *
   * 现场：按钮文案写 `({relatedPassages.length} 条)`，而 `relatedPassages` 是 `.slice(0, 10)` 之后的结果 ⇒
   * 命中 50 条也只写「10 条」，用户会以为"相关资料就这么多"（B4790「标题带总数≠截断可见」同族）。
   * `null` = 还没算（旧报告/未加载），渲染时不显示"共 N"而不是显示 0。
   */
  const [relatedPassagesTotal, setRelatedPassagesTotal] = useState<number | null>(null);
  useEffect(() => {
    if (!design) { setRelatedPassages([]); setRelatedPassagesTotal(null); return; }
    let cancelled = false;
    import('../../engine/fengshui/passages').then(({ allFengshuiPassages }) => {
      if (cancelled) return;
      const keywords = ['店铺', '商铺', '收银', '神位', '大门', '财位', '旺财', '招牌', '催财'];
      const matched = allFengshuiPassages.filter(p =>
        keywords.some(kw => p.text.includes(kw) || (p.chapter ?? '').includes(kw))
      );
      setRelatedPassages(matched.slice(0, 10)); // trunc-ok: 命中总数在按钮文案里显示（passageCountLabel，B4798）
      setRelatedPassagesTotal(matched.length);
    }).catch(() => { /* 条文加载失败不阻断分析 */ });
    return () => { cancelled = true; };
  }, [design]);

  // === 外煞评估（真实 OSM 道路/建筑 + 几何校验，替代旧版 mock 角度数组） ===
  const handleShaAssess = useCallback(async () => {
    // Task0.2：缺省坐标 (0,0) 直接引导输入（与引擎层防御双保险），不发无意义网络请求
    if (selectedLat === 0 && selectedLng === 0) {
      setShaLoading(false);
      setShaResult(null);
      setShaMarkers3D([]);
      setShaWarning('请先设置门店真实坐标（选择城市或输入经纬度），再评估外部环境。');
      return;
    }
    setShaLoading(true);
    setShaWarning('');
    setShaDataNotes([]);
    try {
      const target: [number, number] = [selectedLat, selectedLng];
      const geo = await fetchGeoSpatialData(selectedLat, selectedLng, {
        // R8-3 n4c: 补 water/towers（水体割脚煞、铁塔枪煞/火形煞/烟囱煞）；
        // 去 pois（外煞评估不用，减小 Overpass 请求体积降低超时截断风险）
        radius: 500,
        // 外煞补全：加回 pois（餐饮/医疗/厂区 → 味煞源；Overpass 路径归入 buildings 带 buildingType）
        // B3285：补 railways（铁路重罚路——此前未请求该类别，诊断计数恒 0，铁路煞完全缺失）
        categories: ['roads', 'water', 'railways', 'buildings', 'towers', 'greenspaces', 'pois'],
      });
      if (geo.warning) setShaWarning(geo.warning);
      // 数据源诊断（黑盒透视）：全量计数 + 各类最近样本，console 同步输出完整日志
      const bearing = (a: [number, number]) => Math.round(bearingBetween(target, a));
      // trunc-ok: 各类只取最近 N 个样本（全量计数见 counts；折叠标题已注明「每类最多 N 条」）
      const mkSamples = (): Array<{ cat: string; label: string; distance: number; bearing: number; detail: string }> => [
        ...[...geo.roads].sort((a, b) => a.distance - b.distance).slice(0, 6).map(r => ({
          cat: '道路', label: r.name || r.highway || '未命名道路', distance: Math.round(r.distance), bearing: r.coordinates?.length ? bearing(r.coordinates.reduce((p, c) => haversineMeters(target, c) < haversineMeters(target, p) ? c : p)) : 0,
          detail: `${r.highway ?? ''}${r.lanes ? ` ${r.lanes}车道` : ''}，${r.coordinates?.length ?? 0} 折点`,
        })),
        ...[...geo.waterBodies].sort((a, b) => a.distance - b.distance).slice(0, 6).map(w => ({
          cat: '水体', label: w.name || w.waterType, distance: Math.round(w.distance), bearing: w.coordinates?.length ? bearing(w.coordinates[0]) : 0,
          detail: `${w.waterType}`,
        })),
        ...[...geo.buildings].sort((a, b) => a.distance - b.distance).slice(0, 8).map(b => ({
          cat: '建筑', label: b.name || b.buildingType || '未标注建筑', distance: Math.round(b.distance), bearing: bearing(b.center),
          detail: `${b.buildingType ?? ''}${b.height ? ` 高${Math.round(b.height)}m` : ''}`,
        })),
        ...[...geo.towers].sort((a, b) => a.distance - b.distance).slice(0, 6).map(t => ({
          cat: '塔架', label: t.name || t.towerType, distance: Math.round(t.distance), bearing: bearing(t.position),
          detail: `${t.towerType}`,
        })),
        ...(geo.greenspaces ?? []).sort((a, b) => (a.distance ?? 0) - (b.distance ?? 0)).slice(0, 4).map(g => ({ // trunc-ok: 诊断采样，全量计数见 counts
          cat: '绿地', label: g.name || g.greenType || '绿地', distance: Math.round(g.distance ?? 0),
          bearing: g.coordinates?.length ? bearing(g.coordinates[0]) : 0, detail: `${g.greenType ?? ''}`,
        })),
      ];
      setGeoDiag({
        source: geo.source, warning: geo.warning, fetchFailed: geo.fetchFailed === true, radius: 500,
        counts: {
          道路: geo.roads.length, 水体: geo.waterBodies.length, 铁路: geo.railways.length,
          建筑: geo.buildings.length, 塔架: geo.towers.length, 绿地: geo.greenspaces?.length ?? 0,
        },
        samples: mkSamples(),
      });
      logger.debug('store-layout', '[外煞·数据源诊断]', JSON.stringify({
        坐标: target, 来源: geo.source, 半径m: 500,
        计数: { 道路: geo.roads.length, 水体: geo.waterBodies.length, 建筑: geo.buildings.length, 塔架: geo.towers.length, 铁路: geo.railways.length },
        警告: geo.warning ?? null,
        最近样本: mkSamples(),
      }, null, 2));
      // R12: 区分请求失败（网络异常）与真无数据
      if (geo.fetchFailed) {
        // 附诊断信息（镜像失败分类统计/HTTP 状态码），便于判断网络环境
        setShaWarning('网络请求失败，无法获取周边环境数据。可点击重试，或在地图上手工标注周边煞源后再评估。'
          + (geo.warning ? `\n诊断：${geo.warning}` : ''));
        setShaDataNotes([]);
        setShaResult(null);
        setShaMarkers3D([]);
        return;
      }

      // 地势高低/洼检测（DEM 相对高程）——先行取数：网格供道路高程交叉校验复用（零额外出站），
      //   低洼扣分仍在其后的 manualShas 组装完成后并入（保持既有判定顺序）
      let terrainRelief: Awaited<ReturnType<typeof analyzeTerrainRelief>> = null;
      try { terrainRelief = await analyzeTerrainRelief(selectedLat, selectedLng, 400); } catch { terrainRelief = null; }
      const reliefGrid = terrainRelief?.grid ?? null;

      // 几何确认的路冲/反弓才进入 context，杜绝方位角粗判误报
      // B3284：道路高程语义（OSM 标签主力 + DEM 交叉兜底）——打通镰刀煞/穿心煞两条死判据；
      //   证据分层（osm_tag/dem_crosscheck）经 uncertaintyNote 透传，供精度说明展示。
      const roadElevations = classifyRoadElevations(geo.roads, reliefGrid);
      const elevationNotes = [...new Set(
        [...roadElevations.values()]
          .filter(e => e.kind !== 'surface' && e.note)
          .map(e => e.note as string),
      )];
      const { roads: roadCtx, trafficFlow } = roadsToLocationContext(geo.roads, target, storeFacing, roadElevations, geo.railways);
      // R8-3 n4c: 水体并入道路（kind:'water'；紧贴宅基 <8m 才构成割脚煞——
      // roadsToLocationContext 仅输出几何确认的路冲/反弓，不含水体，需单独并入）
      // R8-3 n4d: 水体全量几何分析——此前仅 <8m 割脚（几乎永不命中），
      // 现将 400m 内水体折线走与道路同一套几何分析（直冲→水冲 / 弧背→反弓水）
      const waterAsRoads = geo.waterBodies
        .filter(w => w.distance < 600 && w.coordinates.length >= 2) // B3285：400→600（近水形态漏检）
        .map((w, i) => ({
          id: `water-${i}`,
          name: w.name || '水体',
          highway: 'river' as const,
          coordinates: w.coordinates,
          distance: w.distance,
        }));
      const waterAnalysis = analyzeExternalShas(
        waterAsRoads as unknown as Parameters<typeof analyzeExternalShas>[0],
        target,
      );
      const waterShaById = new Map(waterAnalysis.roadShaList.map(r => [r.roadId, r]));
      const waterRoads: NonNullable<LocationContext['roads']> = [];
      // 近水割脚（<15m，原 8m 过严）
      for (const w of geo.waterBodies) {
        if (w.distance >= 15 || w.coordinates.length === 0) continue;
        let ref: [number, number] = w.coordinates[0]!;
        let best = Infinity;
        for (const c of w.coordinates) {
          const d = haversineMeters(target, c);
          if (d < best) { best = d; ref = c; }
        }
        waterRoads.push({
          angle: Math.round(bearingBetween(target, ref)),
          type: 'straight' as const,
          distance: w.distance,
          width: 20,
          kind: 'water' as const,
        });
      }
      // 几何确认的水冲/反弓水
      for (const wr of waterAsRoads) {
        const sha = waterShaById.get(wr.id);
        if (!sha) continue;
        const closest = wr.coordinates.reduce((best2, c) =>
          haversineMeters(target, c) < haversineMeters(target, best2) ? c : best2
        , wr.coordinates[0]!);
        if (sha.shaType === 'luchong') {
          waterRoads.push({ angle: storeFacing, type: 'straight', distance: sha.minDistance, width: 20, kind: 'water' });
        } else if (sha.shaType === 'fangong') {
          waterRoads.push({ angle: Math.round(bearingBetween(target, closest)), type: 'curved', distance: sha.minDistance, width: 20, kind: 'water' });
        }
      }
      const roads = [...(roadCtx ?? []), ...waterRoads];
      // R8-3 n4c: buildings 按 buildingType/height 推断 kind 透传——
      // 此前丢弃 buildingType 导致 pole/chimney/tall 等煞型永远无法命中
      const buildingCtx: LocationContext['buildings'] = geo.buildings
        .filter(b => b.distance < 200) // B3285：150→200（中距建筑群逼压/尖角漏检）
        .slice(0, 40) // trunc-ok: 输入给煞气检测的建筑配额（非展示；总数见 counts）｜用户反馈识别偏少：12→24→40（B3285 城市密集区配额放宽）
        .map(b => {
          const bt = b.buildingType ?? '';
          const h = b.height ?? 15;
          let kind: NonNullable<LocationContext['buildings']>[number]['kind'];
          if (/industrial|factory/.test(bt) && h >= 20) kind = 'chimney'; // 工厂烟囱烟塔
          else if (/tower|mast|church|temple/.test(bt)) kind = 'chimney'; // 塔楼/钟楼
          else if (h >= 40) kind = 'tall';                                 // 超高楼
          else if (h >= 30 && /office|hotel|hospital|university|school/.test(bt)) kind = 'tall';
          return {
            angle: Math.round(bearingBetween(target, b.center)),
            distance: b.distance,
            height: h,
            ...(kind ? { kind } : {}),
            // 扩展外煞检测需要属性语义（光煞=玻璃幕墙、味煞=餐饮/医疗/厂区）
            ...(b.buildingType ? { buildingType: b.buildingType } : {}),
          };
        });
      // R8-3 n4c: 铁塔/风机等竖立构筑物并入建筑——
      // pylon→枪煞 pole、wind_generator→火形煞 sharp_top、tower/mast→烟囱/高塔 chimney
      const towerCtx: LocationContext['buildings'] = geo.towers
        .filter(t => t.distance < 150)
        .map(t => {
          const kind = t.towerType === 'pylon' ? 'pole' as const
            : t.towerType === 'wind_generator' ? 'sharp_top' as const
            : 'chimney' as const;
          return {
            angle: Math.round(bearingBetween(target, t.position)),
            distance: t.distance,
            height: kind === 'pole' ? 30 : kind === 'sharp_top' ? 60 : 40,
            kind,
          };
        });
      const buildings = [...buildingCtx, ...towerCtx];
      // 塔类保留原始 towerType 供扩展检测（电磁煞：变电站/高压塔 <120m）
      const towersCtx = geo.towers
        .filter(t => t.distance > 0 && t.distance <= 200)
        .slice(0, 20) // trunc-ok: 塔类检测输入配额（非展示；总数见 counts.towers）
        .map(t => ({
          angle: Math.round(bearingBetween(target, t.position)),
          distance: t.distance,
          towerType: t.towerType,
        }));

      const context: LocationContext = {
        latitude: selectedLat,
        longitude: selectedLng,
        facing: storeFacing,
        roads,
        buildings,
        towers: towersCtx,
        trafficFlow,
        // 原始抓取统计（过滤前）供 dataQuality 判定：城市商圈抓取充足不误报稀疏，
        // 景区/公园绿地充足视为环境数据存在而非数据缺失
        dataStats: {
          totalRoads: geo.roads.length,
          totalBuildings: geo.buildings.length,
          totalGreenspaces: geo.greenspaces?.length ?? 0,
          radius: 500,
        },
      };
      // R2-2: 并入手工标注外煞
      // geo 检测类型：映射为 roads/buildings 几何数据（保留现有 3 种映射）
      // manual 检测类型：直接传入 context.manualShas 作为独立扣分标注
      const manualShaContext: { type: string; direction: number; distance: number }[] = [];
      for (const m of manualShas) {
        const spec = getShaSpec(m.kind);
        if (spec?.detect === 'geo') {
          // 几何映射：路冲→直路；尖角→hasCorner 建筑；天斩→两栋近角建筑
          if (m.kind === 'road_rush') {
            context.roads!.push({ angle: m.direction, type: 'straight', distance: m.distance, width: 12 });
          } else if (m.kind === 'sharp_corner') {
            context.buildings!.push({ angle: m.direction, distance: m.distance, height: 20, hasCorner: true });
          } else if (m.kind === 'sky_cut') {
            context.buildings!.push({ angle: m.direction - 4, distance: m.distance, height: 30 });
            context.buildings!.push({ angle: m.direction + 4, distance: m.distance, height: 30 });
          } else {
            // 其他 geo 煞型：暂作为 manual 标注传入，由 assessExternalSha 直接扣分
            manualShaContext.push({ type: m.kind, direction: m.direction, distance: m.distance });
          }
        } else {
          // manual 煞型（声光味/白虎/蜈蚣等）：直接传入
          manualShaContext.push({ type: m.kind, direction: m.direction, distance: m.distance });
        }
      }
      // R2-4: 地图绘制特征并入（energy_boost 为吉位不扣分；折线/多边形取最近边方位距离）
      for (const f of shaFeatures) {
        const ctx = featureShaContext(f, target);
        if (ctx) manualShaContext.push(ctx);
      }
      if (manualShaContext.length > 0) {
        context.manualShas = manualShaContext;
      }
      // 地势高低/洼检测（DEM 相对高程，用户反馈：高低/洼从未被识别）
      // 在 assess 前并入低洼扣分；明细在 assess 后追加展示。失败静默降级不阻断主链
      let terrainFinding: string | null = null;
      if (terrainRelief) {
        terrainFinding = terrainRelief.finding;
        if (terrainRelief.kind === 'low') {
          context.manualShas = [...(context.manualShas ?? []), { type: 'low_lying', direction: storeFacing, distance: 1 }];
        }
      }

      const { result, shaMarkers3D: markers3D } = assessExternalSha(context);
      // B3281：数据完整度分层——稀疏/无数据不读作「无煞」
      const coverage = assessShaDataCompleteness(geo.roads.length, geo.buildings.length);
      // B3300：影像交叉校验（失败静默 null；服务端出站，客户端零直连天地图）
      let buildingCoverageCross: ReturnType<typeof crosscheckBuildingCoverage> | null = null;
      try {
        const img = await fetchImageryAnalysis(selectedLat, selectedLng, {
          token: useLicenseStore.getState().token ?? null,
          grid: 2,
        });
        buildingCoverageCross = crosscheckBuildingCoverage(img, geo.buildings.length);
      } catch { buildingCoverageCross = null; }
      setShaDataNotes([
        ...(coverage.level === 'ok' ? [] : [coverage.note]),
        ...(result.dataNotes ?? []),
        ...elevationNotes,
        // B3300：影像×OSM 建筑覆盖校验（osm_missing 时明确告警）
        ...(buildingCoverageCross && buildingCoverageCross.status !== 'confirm'
          && buildingCoverageCross.status !== 'unavailable'
          ? [buildingCoverageCross.note]
          : []),
      ]);
      // 数据不足时不出"恒 100 分"评分卡，改显式提示，避免误导
      if (result.dataQuality === 'none') {
        setShaResult(null);
        setShaMarkers3D([]);
        setShaWarning('周边暂无有效道路/建筑数据，无法评估外煞。可稍后重试，或在地图上手工标注周边煞源后再评估。');
        return;
      }
      if (result.dataQuality === 'sparse' && !geo.warning) {
        setShaWarning('周边环境数据较少（500m 内道路/建筑要素不足），评估结论仅供参考，建议结合实地或手工标注补充。');
      }
      // 地势明细追加（低洼扣分已在 assess 前并入 manualShas）
      if (terrainFinding) {
        result.envFindings.push({
          category: 'road',
          label: terrainFinding,
          direction: storeFacing,
          distance: 0,
          shaHit: terrainFinding.includes('低洼') ? '低洼地煞' : undefined,
        });
      }
      setShaResult(result);
      setShaMarkers3D(markers3D);
    } finally {
      setShaLoading(false);
    }
  }, [selectedLat, selectedLng, storeFacing, manualShas, shaFeatures]);

  // R2-2b: 重新检测——清失败冷却（failCache）与高德 key 黑名单后强制重拉，
  // 网络恢复/换 key 后“重新检测”立即生效，不再被 2s 冷却短路
  const handleRetrySha = useCallback(() => {
    clearGeoSpatialCache();
    clearGeoKeyBlacklist();
    handleShaAssess();
  }, [handleShaAssess]);

  // 用户反馈：打开页面/城市定位不应自动评估——改为纯手工流程：
  // 点击地图落十字标（或手输坐标）→ 再按「评估外部环境」按钮触发计算。
  // 坐标/朝向变化不再自动调用 handleShaAssess。

  // === 门店选址交互：城市快捷定位 + 地图标注外煞模式 ===
  // 城市选择：更新坐标 + 通知 MapView 飞至城市（cityFlyKey 计数触发）
  const [cityFlyKey, setCityFlyKey] = useState(0);
  const handleCitySelect = useCallback((c: { name: string; lng: number; lat: number }) => {
    setSelectedLat(c.lat);
    setSelectedLng(c.lng);
    setCityFlyKey(k => k + 1);
  }, []);
  // 地图标注外煞模式：ShaSelectWidget「地图放置」进入，MapView 点击落点后回调写入 manualShas
  const [shaPlaceMode, setShaPlaceMode] = useState<string | null>(null);
  // 与 shaDrawTool（地图绘制工具）互斥：进入任一模式先退出另一模式
  const handleEnterPlaceMode = useCallback((type: string) => { setShaDrawTool(null); setShaPlaceMode(type); }, []);
  const handleExitPlaceMode = useCallback(() => setShaPlaceMode(null), []);
  // P4.2: 地图点击落点 → 携带坐标写入 manualShas；无坐标时（列表直接添加）按方向/距离投影
  const handlePlaceSha = useCallback((kind: string, direction: number, distance: number, lat?: number, lng?: number) => {
    setManualShas((p: ManualSha[]) => {
      const dir = ((direction % 360) + 360) % 360;
      const raw = Math.round(distance);
      // R8-3: NaN/Infinity 距离兑底为 1m，再按 500m 上限铡制
      const dist = Number.isFinite(raw) ? Math.min(500, Math.max(1, raw)) : 1;
      const [projLat, projLng] = typeof lat === 'number' && typeof lng === 'number'
        ? [lat, lng]
        : destLatLng([selectedLat || DEFAULT_STORE_ORIGIN[0], selectedLng || DEFAULT_STORE_ORIGIN[1]], dir, dist);
      return [...p, { id: `${Date.now()}_${kind}`, kind, direction: dir, distance: dist, lat: projLat, lng: projLng }];
    });
  }, [selectedLat, selectedLng]);

  // === 执行布局分析 ===
  const handleAnalyze = useCallback(() => {
    // B4228：前端计算耗时起点（面板的 calc 打点此前不传 ms ⇒ 恒 0）
    markCalcStart('store-layout');   // B4944：同步（原来 `void import().then()` 会与主流程竞态）
    setLoading(true);
    setError('');
    try {
      // 命盘联动：店主四柱干支（供开业择日按时干评分）；未导入店主时为 undefined（引擎回退甲日默认）
      const ownerBazi = owner
        ? (() => {
            const r = analyzeOccupantBazi(owner.year, owner.month, owner.day, owner.hour, owner.gender);
            if (!r) return undefined;
            const gz = (p: { gan: string; zhi: string }) => `${p.gan}${p.zhi}`;
            return { year: gz(r.chart.year), month: gz(r.chart.month), day: gz(r.chart.day), hour: gz(r.chart.hour) };
          })()
        : undefined;
      const input: ShopLayoutInput = {
        floorPlan: { width, depth, height, doors: [], windows: [] },
        sitting,
        facing,
        facingDegree: storeFacing, // B2767：精确角度入主链（空亡骑缝诊断）
        year,
        favorableElements,
        ...(ownerBazi ? { ownerBazi } : {}),
        businessType,
        latitude: selectedLat || undefined,
        longitude: selectedLng || undefined,
      };
      // B1842：接入真玄空飞星数据——此前恒传空壳 mockReport（同居家布局，玄空输入未生效）
      const bridgeReport = getReportBridge().yangReport as any;
      const layoutReport = (bridgeReport?.schoolResults?.length ? bridgeReport : { results: [], summary: { overallScore: 0, recommendations: [] } }) as any;
      const result = designShopLayout(input, layoutReport);
      setDesign(result);

      // 缺角缺卦检测（真户型或由宽深合成的矩形）；门店语境无家人类象关联，仅几何结论
      setMissingCorner(detectMissingCorners(floorPlan ?? {
        id: 'shop_missing',
        name: '门店',
        rooms: [{ id: 'shop_main', name: '卖场', type: 'hall', x: 0, y: 0, width: width * 100, height: depth * 100 }],
        doors: [],
        dimensions: { width: width * 100, height: depth * 100 },
        orientation: storeFacing,
      }));

      // 八宅/紫白/流年多维计算（引用与阳宅面板相同的计算引擎）
      const planForCalc: FloorPlan = floorPlan ?? {
        id: 'shop_synth',
        name: '门店',
        rooms: [],
        doors: [],
        dimensions: { width: width * 100, height: depth * 100 },
        orientation: 0,
      };
      setAuspicious(calculateAuspiciousPositions(planForCalc, {
        sitting,
        facing,
        // 命盘联动：已导入店主生年 → 用真实命卦；未导入 → 保留甲子中性默认（宅卦为主，UI 有提示）
        birthYear: owner?.year ?? 1984,
        gender: owner?.gender ?? 'male',
        currentYear: year,
      }));

      // 门店吉凶方位标注（八宅财位/文昌/曜煞/流年五黄太岁三煞）
      setShopPositions(calculateShopPositions(planForCalc, { sitting, facing, year }));

      // 龙门八局（乾坤国宝）卦局评估
      setDahan(evaluateDahanBureau({
        sitting,
        doorDirection: result.doorDirection?.mountain,
      }));

      // R15 需求⑤: 分析成功回调上报（calc/layout/geo，静默失败不影响主流程）
      // B2863：补 ok+phase 字段——与 analysis_gateway 侧 calc 双轨口径统一
      // B4228：带实测 ms（此前缺字段 ⇒ 下游读成 0ms）；取不到就省略，不写假 0
      void import('../../utils/calc_timer').then(({ takeCalcMs }) => {
        const ms = takeCalcMs('store-layout');
        reportActivity('calc', { engine: 'store-layout', phase: 'done', ok: true, businessType, sitting, facing, year, ...(ms === undefined ? {} : { ms }) });
      });
      reportActivity('layout', { width, depth, height });
      // B2769：生成方案后自动展开设计节——手风琴默认停在 'sha' 节，用户看不到空亡警告/评分加成（实机复验发现）
      setExpandedSection('design');
      if (selectedLat != null && selectedLng != null) {
        reportActivity('geo', { site: 'store', lat: selectedLat, lng: selectedLng, radius: 1000 });
      }
    } catch (err: any) {
      setError(softErrorMessage('门店布局分析', err, '可检查坐向与户型后重试'));
    } finally {
      setLoading(false);
    }
  }, [floorPlan, width, depth, height, sitting, facing, year, favorableElements, businessType, selectedLat, selectedLng, owner, storeFacing]);

  // ═══ 渲染 ═══
  return (
    <div className="h-full p-3">
      <ThreePaneLayout
        leftTitle="选址与参数"
        rightTitle="分析结果"
        header={
          <div className="glass-card glow-border rounded-xl px-3 py-2 shrink-0">
            <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
              <Store className="w-5 h-5 text-orange-400" />
              门店风水布局设计
              <span className="ml-auto text-[11px] font-normal text-slate-500 hidden sm:block">
                选址评估(外煞/催财/人气) → 店面绘制 → 3D效果图 + CFD流体
              </span>
            </h2>
          </div>
        }
        left={
          <ParamsPane
            {...{
              selectedLat, setSelectedLat, selectedLng, setSelectedLng,
              storeFacing, setStoreFacing, handleShaAssess, handleRetrySha, shaLoading, shaWarning, shaDataNotes,
              manualShas, setManualShas,
              shaFeatures, shaDrawTool, onEnterDrawTool: handleEnterDrawTool, onExitDrawTool: handleExitDrawTool, onRemoveShaFeature: handleRemoveShaFeature,
              onCitySelect: handleCitySelect, onEnterPlaceMode: handleEnterPlaceMode,
              useEditor, setUseEditor,
              width, setWidth, depth, setDepth, height, setHeight,
              floors, setFloors, businessType, setBusinessType,
              sitting, setSitting, facing, setFacing, year, setYear,
              favorableElements, setFavorableElements, favorableSource, setFavorableSource,
              importOwnerFromBirthInput, owner,
            }}
          />
        }
        center={
          <div className="flex flex-col gap-2 h-full">
            {/* 视图切换 */}
            <div className="flex gap-1 bg-theme-card rounded-lg p-1 border border-theme shrink-0">
              {VIEWS.map(v => (
                <Button
                  key={v.id}
                  onClick={() => setActiveView(v.id)}
                  variant="ghost"
                  className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-medium transition-all h-auto ${
                    activeView === v.id
                      ? 'bg-gradient-to-r from-orange-900/60 to-amber-900/60 text-orange-300 border border-orange-500/30 shadow-lg shadow-orange-900/20 hover:bg-gradient-to-r hover:from-orange-900/60 hover:to-amber-900/60 hover:text-orange-300'
                      : 'text-slate-500 hover:text-slate-300 hover:bg-theme-inset'
                  }`}
                >
                  {v.icon}
                  {v.label}
                </Button>
              ))}
              <Button
                onClick={() => setShowStylePanel(v => !v)}
                variant="ghost"
                title="图形样式（字号/线宽/线色/背景）"
                className={`px-2 rounded-md text-xs transition-all h-auto ${showStylePanel ? 'bg-theme-inset text-amber-300 border border-amber-500/30' : 'text-slate-500 hover:text-slate-300 hover:bg-theme-inset'}`}
              >
                🎨
              </Button>
            </div>
            {showStylePanel && (
              <div className="glass-card rounded-xl p-2 border border-theme shrink-0">
                <GraphStylePanel />
              </div>
            )}
            {/* 主视图内容 */}
            {activeView === 'location' && (
              <MapView selectedLat={selectedLat} setSelectedLat={setSelectedLat} selectedLng={selectedLng} setSelectedLng={setSelectedLng} locationConfirmed={locationConfirmed}
                storeFacing={storeFacing} sitting={sitting} facing={facing} year={year} shensha={liunianShensha}
                cityFlyKey={cityFlyKey} shaPlaceMode={shaPlaceMode} manualShas={manualShas} setManualShas={setManualShas}
                shaFeatures={shaFeatures} shaDrawTool={shaDrawTool} onAddShaFeature={handleAddShaFeature} onRemoveShaFeature={handleRemoveShaFeature} onUpdateShaFeature={handleUpdateShaFeature} onExitDrawTool={handleExitDrawTool}
                onPlaceSha={handlePlaceSha} onExitPlaceMode={handleExitPlaceMode} />
            )}
            {activeView === 'draw' && (
              <DrawView floorPlan={floorPlan} setFloorPlan={setFloorPlan} useEditor={useEditor} design={design} width={width} depth={depth}
                businessType={businessType} shopPositions={shopPositions} roomLuck={roomLuckData} />
            )}
            {/**
              * B5639 —— **效果图常驻挂载**（用户 P1："滚动时中央画布短暂黑屏"）。
              *
              * 原因：切走/滚出时 React 直接卸载 `<House3DScene>`，WebGL 上下文被销毁；
              * 切回/滚回要重建 renderer + 重编译着色器（首帧前是黑底）。
              * 现在：离开「效果图」时用 `hidden` 保留组件（上下文活着），**只在从未打开过时**不挂载。
              */}
            <div className={activeView === 'render3d' ? 'contents' : 'hidden'} aria-hidden={activeView !== 'render3d'}>
              {(activeView === 'render3d' || hasOpenedRender3d) && (
                <Render3DView floorPlan={floorPlan} furniture={furniturePlacements} cfdData={cfdData} qiFlowResult={qiFlowResult} peopleData={peopleData} markers={markers} shaMarkers3D={shaMarkers3D} cfdMode={cfdMode} setCfdMode={setCfdMode} design={design} liunianMarkers={liunianMarkers} roomLuck={roomLuckData} sitting={sitting} facing={facing} storeFacing={storeFacing} />
              )}
            </div>
          </div>
        }
        right={
          loading ? <ResultSkeleton cards={3} /> : (
            <ResultsPane
              {...{
                error, shaResult, design, auspicious, dahan, shopPositions,
                expandedSection, setExpandedSection,
                showPassages, setShowPassages, relatedPassages, relatedPassagesTotal,
                setLocationConfirmed, setActiveView,
                sitting, year, geoDiag, facing, owner,
                floors,
                missingCorner,
              }}
            />
          )
        }
        floatingAction={
          <Button
            onClick={handleAnalyze}
            disabled={loading}
            variant="outline"
            className="px-6 py-2.5 rounded-full bg-gradient-to-r from-orange-600 to-amber-600 text-white text-sm font-bold hover:from-orange-500 hover:to-amber-500 hover:text-white hover:bg-transparent disabled:opacity-50 transition-all shadow-lg shadow-orange-900/40 border-transparent h-auto"
          >
            {loading ? '⏳ 正在生成方案...' : '🏪 生成门店布局方案'}
          </Button>
        }
      />
      <TermKnowledgeHost />
    </div>
  );
}

// ═══════════════════════════════════════
// 左栏：选址坐标 + 店面尺寸 + 风水参数
// ═══════════════════════════════════════

function ParamsPaneBase(props: any) {
  // P5.2e: 城市快捷定位选择器受控 state（选择后立即重置，允许重复选择同一城市）
  const [cityVal, setCityVal] = useState('');
  const {
    selectedLat, setSelectedLat, selectedLng, setSelectedLng,
    storeFacing, setStoreFacing, handleShaAssess, handleRetrySha, shaLoading, shaWarning, shaDataNotes,
    manualShas, setManualShas,
    onCitySelect, onEnterPlaceMode,
    useEditor, setUseEditor,
    width, setWidth, depth, setDepth, height, setHeight,
    floors, setFloors, businessType, setBusinessType,
    sitting, setSitting, facing, setFacing, year, setYear,
    favorableElements, setFavorableElements,
    importOwnerFromBirthInput, favorableSource, setFavorableSource, owner,
  } = props;
  // R2-4: 地图绘制外煞特征（props 为 any，此处显式收窄供 SHA_TOOL_META 索引与回调类型）
  const shaFeatures: ShaFeature[] = props.shaFeatures ?? [];
  const shaDrawTool: ShaFeatureKind | null = props.shaDrawTool ?? null;
  const onEnterDrawTool = props.onEnterDrawTool as (t: ShaFeatureKind) => void;
  const onExitDrawTool = props.onExitDrawTool as () => void;
  const onRemoveShaFeature = props.onRemoveShaFeature as (id: string) => void;

  return (
    <>
      {/* 选址坐标 */}
      <CollapsibleCard
        title={<span className="flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5 text-blue-400" />门店选址</span>}
      >
        <p className="text-[11px] text-slate-500 mb-2">在中央「选址地图」点击选点，或直接输入坐标</p>
        <div className="space-y-2">
          <div>
            <label className="text-xs text-slate-500 block mb-1">快捷定位城市</label>
            <Select value={cityVal} onValueChange={(v) => {
              const c = CITY_PRESETS.find(x => x.name === v);
              if (c) onCitySelect(c);
              setCityVal(''); // 允许重复选择同一城市
            }}>
              <SelectTrigger size="sm" className="w-full rounded-lg bg-theme-inset border-theme text-slate-200 text-xs">
                <SelectValue placeholder="— 选择城市，地图自动定位 —" />
              </SelectTrigger>
              <SelectContent>
                {CITY_PRESETS.map(c => (
                  <SelectItem key={c.name} value={c.name}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-xs text-slate-500 block mb-1">纬度</label>
            <input type="number" step={0.001} value={selectedLat} onChange={(e: any) => setSelectedLat(+e.target.value)}
              className="w-full px-2 py-1.5 rounded-lg bg-theme-inset border border-theme text-slate-200 text-xs" />
          </div>
          <div>
            <label className="text-xs text-slate-500 block mb-1">经度</label>
            <input type="number" step={0.001} value={selectedLng} onChange={(e: any) => setSelectedLng(+e.target.value)}
              className="w-full px-2 py-1.5 rounded-lg bg-theme-inset border border-theme text-slate-200 text-xs" />
          </div>
          <div>
            <label className="text-xs text-slate-500 block mb-1">朝向角度</label>
            <input type="number" min={0} max={360} step={0.5} value={storeFacing} onChange={(e: any) => setStoreFacing(+e.target.value)}
              className="w-full px-2 py-1.5 rounded-lg bg-theme-inset border border-theme text-slate-200 text-xs" aria-label="朝向角度（支持 0.5° 步进，可输入 187.5 等边界角度以测试空亡骑缝线）" />
          </div>
        </div>
        <Button onClick={handleShaAssess} disabled={shaLoading} variant="outline"
          className="mt-2 w-full py-2 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-xs font-bold hover:from-blue-500 hover:to-indigo-500 hover:text-white hover:bg-transparent disabled:opacity-50 transition-all border-transparent h-auto btn-glow-blue">
          {shaLoading ? '⏳ 正在拉取周边道路/建筑…' : '🔍 评估外部环境'}
        </Button>
        {shaDataNotes.length > 0 && (
          <div className="mt-2 rounded-lg border border-sky-500/30 bg-sky-950/40 p-2.5">
            <div className="flex items-start gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-sky-400 shrink-0 mt-0.5" />
              <div className="text-[10.5px] text-sky-200/90 leading-snug space-y-0.5">
                <div className="font-medium text-sky-300">数据精度说明（低精度 GIS 下的结论边界）</div>
                {(shaDataNotes as string[]).map((n: string, i: number) => <div key={i}>· {n}</div>)}
              </div>
            </div>
          </div>
        )}
        {shaWarning && (
          <div className="mt-2 rounded-lg border border-amber-500/40 bg-amber-950/50 p-2.5">
            <div className="flex items-start gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
              <p className="text-[11px] text-amber-300/90 leading-snug whitespace-pre-line">{shaWarning}</p>
            </div>
            {/* 失败/稀疏降级操作：重新检测（清 failCache+key 黑名单强制重拉）或手工标注兜底 */}
            <div className="mt-2 flex flex-wrap gap-1.5 pl-5">
              <Button onClick={handleRetrySha} disabled={shaLoading} variant="outline"
                className="px-2 py-1 rounded text-[10px] h-auto bg-theme-inset text-amber-200 border-amber-500/30 hover:bg-amber-950/40 hover:text-amber-100 disabled:opacity-50">
                {shaLoading ? '⏳ 重试中…' : '🔄 重新检测'}
              </Button>
              <Button onClick={() => onEnterDrawTool(SHA_TOOL_ORDER[0])} variant="outline"
                className="px-2 py-1 rounded text-[10px] h-auto bg-theme-inset text-slate-300 border-theme hover:bg-theme-inset hover:text-slate-100">
                ✏️ 手工标注补充
              </Button>
            </div>
            {/10009|平台类型不匹配|Web服务/.test(shaWarning) && (
              <div className="mt-1.5 pl-5 text-[10px] text-amber-200/75 leading-snug">
                高德 key 平台类型不匹配：请在 <span className="text-amber-100">console.amap.com</span> 控制台创建「Web服务」类型
                key（当前为 Web端 JS API 类型），并更新 <span className="text-amber-100">server/data/geo_keys.json</span> 后刷新页面。
                OSM 地理通道不受此影响，可先手工标注外煞继续评估。
              </div>
            )}
          </div>
        )}
        {/* 地图绘制外煞：阴宅式（框选/连续加点/单点旋转），数据不足时自证 + 数据增强 —— 主入口 */}
        <div className="mt-2 pt-2 border-t border-theme">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs text-slate-300 font-medium">
              地图绘制外煞
              <span className="ml-1 text-[11px] text-slate-500 font-normal align-middle">点击/框选/沿线加点 · 双击或回车完成 · ESC/右键取消</span>
            </span>
            {shaFeatures.length > 0 && (
              <span className="text-[10px] text-slate-500 shrink-0 ml-2">{shaFeatures.length} 处</span>
            )}
          </div>
          <div className="grid grid-cols-5 gap-1">
            {SHA_TOOL_ORDER.map(kind => {
              const meta = SHA_TOOL_META[kind];
              const active = shaDrawTool === kind;
              return (
                <Button key={kind} onClick={() => active ? onExitDrawTool() : onEnterDrawTool(kind)} variant="outline" title={meta.desc}
                  className={`px-1 py-1 rounded flex flex-col items-center gap-0.5 text-[10px] leading-tight transition-colors h-auto ${active ? 'bg-orange-600/40 text-orange-200 border-orange-500/50 hover:bg-orange-600/40 hover:text-orange-200 hover:border-orange-500/50' : 'bg-theme-inset text-slate-400 border-theme hover:bg-theme-inset'}`}>
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ background: meta.color }} />
                  {meta.label}
                </Button>
              );
            })}
          </div>
          {shaDrawTool && (
            <p className="mt-1 text-[10px] text-amber-300/90 leading-snug">
              绘制「{SHA_TOOL_META[shaDrawTool].label}」：{SHA_TOOL_META[shaDrawTool].desc}；双击/回车完成，ESC/右键取消
            </p>
          )}
          {shaFeatures.length > 0 && (
            <div className="mt-1.5 space-y-1 max-h-28 overflow-y-auto custom-scrollbar">
              {shaFeatures.map(f => {
                const meta = SHA_TOOL_META[f.kind];
                return (
                  <div key={f.id} className="flex items-center gap-1.5 text-xs">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ background: meta.color }} />
                    <span className="text-slate-300 truncate flex-1">{meta.label}</span>
                    <span className="text-slate-600 text-[10px] shrink-0">
                      {f.geom === 'point' ? '单点' : f.geom === 'line' ? '线' : '范围'}·{f.coords.length}点
                    </span>
                    <Button onClick={() => onRemoveShaFeature(f.id)} variant="ghost"
                      className="h-auto p-0 text-red-400/70 hover:text-red-400 hover:bg-transparent" title={`删除 ${meta.label}`}>✕</Button>
                  </div>
                );
              })}
            </div>
          )}
          <details className="mt-1.5 group">
            <summary className="cursor-pointer text-[11px] text-slate-500 hover:text-slate-300 select-none">备用：下拉选择器添加（≥20 种）</summary>
            <div className="mt-1.5">
              {/* R2-2: 按 category 分组的下拉选择器 (≥20 种) */}
              <ShaSelectWidget storeFacing={storeFacing}
                onAdd={(shaType, dir, dist) => setManualShas((p: ManualSha[]) => {
                  const d = ((dir % 360) + 360) % 360;
                  // R8-3: NaN/Infinity 距离兑底为 1m，再按 500m 上限铡制（与 handlePlaceSha 一致）
                  const dd = Number.isFinite(dist) ? Math.min(500, Math.max(1, Math.round(dist))) : 1;
                  const [lat, lng] = destLatLng([selectedLat || DEFAULT_STORE_ORIGIN[0], selectedLng || DEFAULT_STORE_ORIGIN[1]], d, dd);
                  return [...p, { id: `${Date.now()}_${shaType}`, kind: shaType, direction: d, distance: dd, lat, lng }];
                })}
                onPlaceMode={onEnterPlaceMode} />
              {manualShas.length > 0 && (
                <div className="mt-1.5 space-y-1">
                  {manualShas.map((m: ManualSha) => {
                    const spec = getShaSpec(m.kind);
                    // P4.2: 左栏编辑方向/距离 → 联动重算地图坐标（与右图 marker 保持一致）
                    const projectAt = (x: ManualSha) => {
                      const [lat, lng] = destLatLng([selectedLat || DEFAULT_STORE_ORIGIN[0], selectedLng || DEFAULT_STORE_ORIGIN[1]], x.direction, x.distance);
                      return { ...x, lat, lng };
                    };
                    return (
                      <div key={m.id} className="flex items-center gap-1 text-xs">
                        <span className="text-slate-400 w-16 shrink-0">{spec?.name || m.kind}</span>
                        <label className="text-slate-600">向</label>
                        <input type="number" min={0} max={360} value={m.direction}
                          onChange={(e: any) => {
                            const v = +e.target.value;
                            // R8-3: 拒绝 NaN/空串方向值（空串 +''=0 会通过 Number.isFinite 落 0 值），清空输入框不落库
                            if (!e.target.value || !Number.isFinite(v)) return;
                            setManualShas((p: ManualSha[]) => p.map(x => x.id === m.id ? projectAt({ ...x, direction: v }) : x));
                          }}
                          className="w-12 px-1 py-0.5 rounded bg-theme-inset border border-theme text-slate-200" />
                        <label className="text-slate-600">距</label>
                        <input type="number" min={1} max={500} value={m.distance}
                          onChange={(e: any) => {
                            const v = +e.target.value;
                            // R8-3: 拒绝 NaN/超限距离（>500m 超出场景可视与有效影响范围），清空输入框不落库
                            if (!Number.isFinite(v) || v < 1 || v > 500) return;
                            setManualShas((p: ManualSha[]) => p.map(x => x.id === m.id ? projectAt({ ...x, distance: v }) : x));
                          }}
                          className="w-12 px-1 py-0.5 rounded bg-theme-inset border border-theme text-slate-200" />
                        <span className="text-slate-600">m</span>
                        <Button onClick={() => setManualShas((p: ManualSha[]) => p.filter(x => x.id !== m.id))} variant="ghost"
                          className="ml-auto h-auto p-0 text-red-400/70 hover:text-red-400 hover:bg-transparent" title={`删除 ${spec?.name || m.kind}`}>✕</Button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </details>
        </div>
      </CollapsibleCard>

      {/* 多点选址对比（需求22：候选点批量评分 Top-K 排序） */}
      <MultiPointComparisonCard currentLat={selectedLat} currentLng={selectedLng} />

      {/* 店面户型 */}
      <CollapsibleCard title="店面户型">
        <div className="grid grid-cols-2 gap-1.5 mb-2">
          <Button onClick={() => setUseEditor(true)} variant="outline"
            className={`p-2 rounded-lg border text-center transition-colors h-auto flex flex-col ${useEditor ? 'border-blue-500/50 bg-blue-950/30 text-blue-300 hover:bg-blue-950/30 hover:text-blue-300 hover:border-blue-500/50' : 'border-theme bg-theme-inset text-slate-400 hover:border-slate-500/40 hover:bg-theme-inset'}`}>
            <Pencil className="w-4 h-4 mx-auto mb-0.5" />
            <span className="text-[11px] block">手动绘制</span>
          </Button>
          <Button onClick={() => setUseEditor(false)} variant="outline"
            className={`p-2 rounded-lg border text-center transition-colors h-auto flex flex-col ${!useEditor ? 'border-orange-500/50 bg-orange-950/30 text-orange-300 hover:bg-orange-950/30 hover:text-orange-300 hover:border-orange-500/50' : 'border-theme bg-theme-inset text-slate-400 hover:border-slate-500/40 hover:bg-theme-inset'}`}>
            <Store className="w-4 h-4 mx-auto mb-0.5" />
            <span className="text-[11px] block">输入尺寸</span>
          </Button>
        </div>
        {!useEditor && (
          <div className="p-2 rounded-lg bg-theme-inset border border-theme space-y-1.5">
            <div className="grid grid-cols-3 gap-1.5">
              <div>
                <label className="text-xs text-slate-500 block mb-1">面宽(m)</label>
                <input type="number" value={width} onChange={(e: any) => setWidth(+e.target.value)} step={0.5}
                  className="w-full px-1.5 py-1.5 rounded bg-theme-inset border border-theme text-slate-200 text-xs" />
              </div>
              <div>
                <label className="text-xs text-slate-500 block mb-1">进深(m)</label>
                <input type="number" value={depth} onChange={(e: any) => setDepth(+e.target.value)} step={0.5}
                  className="w-full px-1.5 py-1.5 rounded bg-theme-inset border border-theme text-slate-200 text-xs" />
              </div>
              <div>
                <label className="text-xs text-slate-500 block mb-1">层高(m)</label>
                <input type="number" value={height} onChange={(e: any) => setHeight(+e.target.value)} step={0.1}
                  className="w-full px-1.5 py-1.5 rounded bg-theme-inset border border-theme text-slate-200 text-xs" />
              </div>
            </div>
            <div>
              <label className="text-xs text-slate-500 block mb-1">层数</label>
              <input type="number" value={floors} onChange={(e: any) => setFloors(+e.target.value)} min={1} max={5}
                className="w-full px-1.5 py-1.5 rounded bg-theme-inset border border-theme text-slate-200 text-xs" />
            </div>
            <div>
              <label className="text-xs text-slate-500 block mb-1">经营类型</label>
              <Select value={businessType} onValueChange={(v) => setBusinessType(v)}>
                  <SelectTrigger size="sm" className="w-full rounded bg-theme-inset border-theme text-slate-200 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {BUSINESS_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
          </div>
        )}
        {useEditor && (
          <p className="text-[11px] text-slate-500">在中央「店面布局」视图中绘制店面</p>
        )}
      </CollapsibleCard>

      {/* 风水参数 */}
      <CollapsibleCard
        title={<span className="flex items-center gap-1.5"><Compass className="w-3.5 h-3.5 text-amber-400" />风水参数</span>}
      >
        <div className="space-y-2">
          <div>
            <label className="text-xs text-slate-500 block mb-1">坐山</label>
            <Select value={sitting} onValueChange={(v) => setSitting(v)}>
              <SelectTrigger size="sm" className="w-full rounded-lg bg-theme-inset border-theme text-slate-200 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TWENTY_FOUR_MOUNTAINS.map((m: string) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-xs text-slate-500 block mb-1">朝向</label>
            <Select value={facing} onValueChange={(v) => setFacing(v)}>
              <SelectTrigger size="sm" className="w-full rounded-lg bg-theme-inset border-theme text-slate-200 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TWENTY_FOUR_MOUNTAINS.map((m: string) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-xs text-slate-500 block mb-1">营业年份</label>
            <input type="number" value={year} onChange={(e: any) => setYear(+e.target.value)}
              className="w-full px-2 py-1.5 rounded-lg bg-theme-inset border border-theme text-slate-200 text-xs" />
          </div>
        </div>
        <div className="mt-2">
          <label className="text-xs text-slate-500 block mb-1">喜用五行</label>
          <div className="flex items-center gap-1.5 flex-wrap">
            {ELEMENTS.map(el => (
              <Button key={el} onClick={() => { setFavorableSource('manual'); setFavorableElements((prev: string[]) => prev.includes(el) ? prev.filter((e: string) => e !== el) : [...prev, el]); }} variant="outline"
                className={`px-2.5 py-1 rounded text-xs transition-colors h-auto ${favorableElements.includes(el) ? 'bg-amber-600/40 text-amber-200 border-amber-500/50 hover:bg-amber-600/40 hover:text-amber-200 hover:border-amber-500/50' : 'bg-theme-inset text-slate-400 border-theme hover:bg-theme-inset'}`}>
                {el}
              </Button>
            ))}
          </div>
          {/* 命盘联动：店主导入 + 喜用神来源提示 */}
          <div className="mt-1.5 flex items-center gap-2 flex-wrap">
            <button
              onClick={() => importOwnerFromBirthInput(false)}
              className="px-2 py-1 rounded text-[10px] cursor-pointer bg-sky-600/30 text-sky-300 border border-sky-500/40 hover:bg-sky-600/50"
            >
              ⇦ 从命盘导入店主
            </button>
            {owner && <span className="text-[11px] text-emerald-400">店主 {owner.year} 年（命卦/择日已联动）</span>}
            {!owner && <span className="text-[11px] text-slate-500">未导入店主：命卦用中性默认（甲子），择日按甲日</span>}
            {favorableSource === 'auto' && <span className="text-[11px] text-emerald-400">喜用神已按八字自动推导</span>}
          </div>
        </div>
      </CollapsibleCard>
    </>
  );
}

// R2-2: 外煞手工标注下拉选择器（按 category 分组，≥20 种）
// 下拉菜单经 createPortal 渲染到 body，避免被左侧栏 overflow-y-auto 容器裁剪遮挡
function ShaSelectWidget({ storeFacing, onAdd, onPlaceMode }: { storeFacing: number; onAdd: (shaType: string, direction: number, distance: number) => void; onPlaceMode: (shaType: string) => void }) {
  const [open, setOpen] = useState(false);
  const [direction, setDirection] = useState<number>(Math.round(storeFacing));
  const [distance, setDistance] = useState<number>(50);
  const [selectedType, setSelectedType] = useState<string>(''); // R2-2: 记录选中类型
  const groups = groupShaByCategory();
  const selectRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  // portal 菜单位置（fixed 视口坐标），打开/滚动/缩放时更新
  const [pos, setPos] = useState<{ top: number; left: number; width: number } | null>(null);

  const updatePos = useCallback(() => {
    const el = selectRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const menuH = Math.min(340, window.innerHeight - 16);
    // 下方空间不足则向上展开，避免菜单底部出视口
    const top = (r.bottom + menuH > window.innerHeight - 8 && r.top - menuH > 8)
      ? r.top - menuH - 4
      : r.bottom + 4;
    const left = Math.max(8, Math.min(r.left, window.innerWidth - 264));
    setPos({ top, left, width: Math.min(Math.max(r.width, 220), 256) });
  }, []);

  // 打开时定位；滚动/缩放（含容器内滚动，捕获阶段）跟随刷新
  useEffect(() => {
    if (!open) return;
    updatePos();
    const handler = () => updatePos();
    window.addEventListener('scroll', handler, true);
    window.addEventListener('resize', handler);
    return () => {
      window.removeEventListener('scroll', handler, true);
      window.removeEventListener('resize', handler);
    };
  }, [open, updatePos]);

  // 点击外部关闭（含 portal 菜单内部）
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (selectRef.current && selectRef.current.contains(e.target as Node)) return;
      if (menuRef.current && menuRef.current.contains(e.target as Node)) return;
      setOpen(false);
    };
    document.addEventListener('click', handler);
    return () => document.removeEventListener('click', handler);
  }, [open]);

  const handleConfirm = () => {
    if (!selectedType) return; // 未选中类型不提交
    onAdd(selectedType, direction, distance);
    setSelectedType(''); // 清空选中
    // 添加成功后关闭菜单：列表项在按钮下方即时可见，避免 z-100 菜单悬浮遮挡导致"添加无反应"的错觉
    setOpen(false);
  };

  return (
    <div className="relative" ref={selectRef}>
      <Button
        onClick={() => {
          if (!open) {
            // 每次打开重置为默认参数，避免上次残留值误导（默认朝向前方 50m）
            setDirection(Math.round(storeFacing));
            setDistance(50);
            setSelectedType('');
          }
          setOpen((o) => !o);
        }}
        variant="outline"
        className="w-full py-1.5 px-2 rounded bg-theme-inset border-theme text-xs text-slate-300 hover:text-orange-300 transition-colors flex items-center justify-between h-auto"
      >
        <span>选择外煞类型</span>
        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
      </Button>
      {open && pos && createPortal(
        <div
          ref={menuRef}
          style={{ position: 'fixed', top: pos.top, left: pos.left, width: pos.width, maxHeight: 'min(340px, calc(100vh - 16px))' }}
          className="z-[100] overflow-y-auto rounded-lg bg-theme-card border border-theme shadow-xl p-2"
        >
          {/* 形煞 */}
          <div className="mb-3">
            <h4 className="text-xs font-bold text-slate-500 uppercase mb-1">形煞</h4>
            <div className="space-y-0.5">
              {groups['形煞'].map((sha) => (
                <Button
                  key={sha.type}
                  onClick={() => {
                    setSelectedType(sha.type);
                    // 预设方位与距离：路冲 180°/40m，天斩 90°/45m，尖角 0°/30m，其他默认
                    if (sha.type === 'road_rush') { setDirection(180); setDistance(40); }
                    else if (sha.type === 'sky_cut') { setDirection(90); setDistance(45); }
                    else if (sha.type === 'sharp_corner') { setDirection(0); setDistance(30); }
                    else { setDistance(45); }
                  }}
                  variant="ghost"
                  className={`w-full px-2 py-1.5 rounded text-left text-xs transition-colors justify-start h-auto ${selectedType === sha.type ? 'bg-orange-900/40 text-orange-300 hover:bg-orange-900/40 hover:text-orange-300' : 'hover:bg-theme-inset text-slate-300 hover:text-orange-300'}`}
                >
                  {sha.name}
                </Button>
              ))}
            </div>
          </div>
          {/* 相煞 */}
          <div className="mb-3">
            <h4 className="text-xs font-bold text-slate-500 uppercase mb-1">相煞</h4>
            <div className="space-y-0.5">
              {groups['相煞'].map((sha) => (
                <Button
                  key={sha.type}
                  onClick={() => { setSelectedType(sha.type); setDistance(50); }}
                  variant="ghost"
                  className={`w-full px-2 py-1.5 rounded text-left text-xs transition-colors justify-start h-auto ${selectedType === sha.type ? 'bg-orange-900/40 text-orange-300 hover:bg-orange-900/40 hover:text-orange-300' : 'hover:bg-theme-inset text-slate-300 hover:text-orange-300'}`}
                >
                  {sha.name}
                </Button>
              ))}
            </div>
          </div>
          {/* 声光味 */}
          <div>
            <h4 className="text-xs font-bold text-slate-500 uppercase mb-1">声光味</h4>
            <div className="space-y-0.5">
              {groups['声光味'].map((sha) => (
                <Button
                  key={sha.type}
                  onClick={() => { setSelectedType(sha.type); setDistance(30); }}
                  variant="ghost"
                  className={`w-full px-2 py-1.5 rounded text-left text-xs transition-colors justify-start h-auto ${selectedType === sha.type ? 'bg-orange-900/40 text-orange-300 hover:bg-orange-900/40 hover:text-orange-300' : 'hover:bg-theme-inset text-slate-300 hover:text-orange-300'}`}
                >
                  {sha.name}
                </Button>
              ))}
            </div>
          </div>
          {/* 参数与确认 */}
          <div className="mt-3 pt-2 border-t border-theme space-y-1.5">
            {selectedType && (
              <div className="text-xs text-orange-300 mb-1">已选：{getShaSpec(selectedType)?.name}</div>
            )}
            <div>
              <label className="text-xs text-slate-500 block mb-0.5">方位角 (°)</label>
              <input type="number" min={0} max={360} value={direction}
                onChange={(e) => setDirection(parseInt(e.target.value) || 0)}
                className="w-full px-2 py-1 rounded bg-theme-inset border border-theme text-slate-200 text-xs" />
            </div>
            <div>
              <label className="text-xs text-slate-500 block mb-0.5">距离 (m)</label>
              <input type="number" min={1} max={200} value={distance}
                onChange={(e) => setDistance(parseInt(e.target.value) || 1)}
                className="w-full px-2 py-1 rounded bg-theme-inset border border-theme text-slate-200 text-xs" />
            </div>
            <Button onClick={handleConfirm} disabled={!selectedType} variant="outline"
              className="w-full py-1.5 rounded bg-orange-600/80 hover:bg-orange-500 hover:text-white text-xs text-white transition-colors disabled:opacity-40 disabled:cursor-not-allowed border-transparent h-auto">
              确认添加
            </Button>
            <Button
              onClick={() => { if (!selectedType) return; onPlaceMode(selectedType); setOpen(false); }}
              disabled={!selectedType}
              title="进入地图标注模式：点击地图放置该煞点（自动计算方位角与距离）"
              variant="outline"
              className="w-full py-1.5 rounded bg-blue-600/80 hover:bg-blue-500 hover:text-white text-xs text-white transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-1 border-transparent h-auto"
            >
              <MapPin className="w-3 h-3" /> 地图放置
            </Button>
            {selectedType && (
              <p className="text-[10px] text-slate-500 leading-snug">
                地图放置：关闭菜单后点击地图落点，自动换算相对门店的方位角/距离；「确认添加」则直接输入参数。
              </p>
            )}
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}

// ═══════════════════════════════════════
// 中央视图 1：选址地图（MapLibre）
// ═══════════════════════════════════════

function MapViewBase({ selectedLat, setSelectedLat, selectedLng, setSelectedLng, locationConfirmed, storeFacing, sitting, facing, year, shensha, cityFlyKey, shaPlaceMode, manualShas, setManualShas, onPlaceSha, onExitPlaceMode, shaFeatures, shaDrawTool, onAddShaFeature, onRemoveShaFeature, onUpdateShaFeature, onExitDrawTool }: any) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstRef = useRef<any>(null);
  const resizeObsRef = useRef<ResizeObserver | null>(null);
  const interObsRef = useRef<IntersectionObserver | null>(null);
  const maplibreRef = useRef<any>(null);
  const tileErrCntRef = useRef(0);
  const tileFallbackDoneRef = useRef(false); // 需求4：代理→直连 OSM 回退仅执行一次（防重复切换）
  const [mapError, setMapError] = useState(false);
  const [tileError, setTileError] = useState(false);
  // 卫星底图切换（用户反馈：选址地图无卫星模式）
  const [baseMap, setBaseMap] = useState<'street' | 'satellite'>('street');
  const baseMapRef = useRef<'street' | 'satellite'>('street');
  baseMapRef.current = baseMap;
  const satFallbackDoneRef = useRef(false);
  const [retryKey, setRetryKey] = useState(0);
  const [showCompass, setShowCompass] = useState(true);
  // 发布前体检：罗盘自由缩放（选址罗盘尺寸可调 + 持久化）
  const { size: luopanSize, setSize: setLuopanSize, min: luopanMin, max: luopanMax, reset: resetLuopanSize } =
useLuopanSize('store', 280);
  // R12: 十字星 marker ref（选点后在单击位置显示十字丝）
  const crosshairMarkerRef = useRef<any>(null);
  // R12: 是否已选点（避免 0 值坐标阻断 marker 更新；未选点前十字星隐藏）
  const hasSetPosRef = useRef(false);
  // R2-3 门店选址交互：最新选中坐标 ref（buildMap 异步闭包读此值，避免捕获首帧 0,0 坐标）
  const latestPosRef = useRef<[number, number]>([selectedLng || 116.4, selectedLat || 39.9]);
  const selectedPosRef = useRef<[number, number] | null>(null);
  if (selectedLng || selectedLat) {
    latestPosRef.current = [selectedLng, selectedLat];
    selectedPosRef.current = [selectedLat, selectedLng];
  }
  // 地图标注外煞模式：当前待放置类型（ref 保证 buildMap 闭包读到最新值）
  const shaPlaceModeRef = useRef<string | null>(shaPlaceMode);
  shaPlaceModeRef.current = shaPlaceMode;
  // R2-4: 地图绘制工具 ref（buildMap click 闭包读到最新值；绘制态下点击不落门店点）
  const drawToolRef = useRef<ShaFeatureKind | null>(shaDrawTool);
  drawToolRef.current = shaDrawTool;
  // R2-4: 地图就绪标志（buildMap 完成后置 true，用于挂载 StoreShaDrawLayer）
  const [mapReady, setMapReady] = useState(false);
  // 手工外煞列表 ref（buildMap 闭包读到最新值，用于同步地图 marker）
  const manualShasRef = useRef<ManualSha[]>(manualShas);
  manualShasRef.current = manualShas;
  const setManualShasRef = useRef<React.Dispatch<React.SetStateAction<ManualSha[]>>>(setManualShas);
  setManualShasRef.current = setManualShas;
  // 手工煞点地图 marker 管理（增删改同步）
  const manualShaMarkersRef = useRef<Map<string, any>>(new Map());
  // P4.2: 编辑浮层唯一展开 id（同时只开一个）
  const openEditorRef = useRef<string | null>(null);
  // R2-1: ref-callback 模式——比 useEffect 更早触发，
  // DOM 挂载即刻尝试初始化，避免 useEffect 异步延迟导致 0 尺寸黑屏
  const initTriggeredRef = useRef(false);
  const [containerReady, setContainerReady] = useState(false);
  const mapContainerRef = useCallback((el: HTMLDivElement | null) => {
    (mapRef as React.MutableRefObject<HTMLDivElement | null>).current = el;
    if (el && !initTriggeredRef.current) {
      initTriggeredRef.current = true;
      setContainerReady(true);
    }
  }, []);

  // R2-3(P4.2): 手工煞点 marker 同步（增删改 → 地图落点；空依赖 + ref 读最新值，buildMap 闭包可安全调用）
  // P4.2 增强：方向箭头 + 距离标签 + 拖拽改位 + 点击展开编辑浮层（类型/方位/距离/删除）
  const syncManualShaMarkers = useCallback(() => {
    const map = mapInstRef.current;
    const maplibregl = maplibreRef.current;
    if (!map || !maplibregl) return;
    const items = manualShasRef.current;
    const existing = manualShaMarkersRef.current;
    const placing = shaPlaceModeRef.current !== null; // 标注放置模式下禁止交互，落点优先
    const seen = new Set<string>();
    for (const m of items) {
      seen.add(m.id);
      const pos: [number, number] = typeof m.lat === 'number' && typeof m.lng === 'number'
        ? [m.lat, m.lng]
        : destLatLng(selectedPosRef.current ?? DEFAULT_STORE_ORIGIN, m.direction, m.distance);
      let mk = existing.get(m.id);
      if (!mk) {
        const el = document.createElement('div');
        el.className = 'manual-sha-marker';
        el.style.cssText = `
          width: 36px; height: 36px; position: relative;
          transform: translate(-50%, -50%);
          pointer-events: ${placing ? 'none' : 'auto'};
        `;
        // 图标：红色菱形 + 指向门店的方向箭头 + 方位·距离标签 + 内嵌编辑浮层（避免 Popup 全局样式污染）
        el.innerHTML = `
          <div class="sha-pin" style="position:absolute; left:50%; top:50%; width:22px; height:22px;
            margin:-11px 0 0 -11px; background:#ef4444; border:2px solid #fff;
            border-radius:50% 50% 50% 0; transform:rotate(-45deg);
            box-shadow:0 2px 6px rgba(239,68,68,.65); cursor:pointer; z-index:1;"></div>
          <div class="sha-arrow" style="position:absolute; left:50%; top:50%;
            width:0; height:0; border-left:4px solid transparent; border-right:4px solid transparent;
            border-bottom:16px solid rgba(239,68,68,.95);
            transform:translate(-50%,-50%) rotate(${m.direction + 180}deg);
            transform-origin:50% 100%; pointer-events:none; z-index:0;"></div>
          <div class="sha-label" style="position:absolute; left:50%; bottom:100%; margin-bottom:2px;
            transform:translateX(-50%); white-space:nowrap; padding:1px 5px; border-radius:4px;
            background:rgba(15,15,35,.85); border:1px solid rgba(239,68,68,.4);
            color:#fca5a5; font-size:10px; line-height:1.3; pointer-events:none;
            box-shadow:0 1px 4px rgba(0,0,0,.4); z-index:2;">${m.direction}°·${m.distance}m</div>
          <div class="sha-editor" style="position:absolute; left:50%; bottom:calc(100% + 24px);
            transform:translateX(-50%); z-index:5; width:172px; padding:8px; border-radius:8px;
            background:rgba(15,15,35,.97); border:1px solid rgba(239,68,68,.45);
            box-shadow:0 4px 16px rgba(0,0,0,.55); display:none;"></div>
        `;
        const editorEl = el.querySelector('.sha-editor') as HTMLElement;
        editorEl.innerHTML = `
          <div style="font-size:11px; color:#fca5a5; margin-bottom:6px; font-weight:600;">${getShaSpec(m.kind)?.name ?? m.kind}</div>
          <div style="display:flex; align-items:center; gap:4px; margin-bottom:6px;">
            <label style="color:#94a3b8; font-size:10px; flex-shrink:0;">方位</label>
            <input type="number" min="0" max="360" class="sha-dir" value="${m.direction}"
              style="flex:1; min-width:0; padding:2px 4px; border-radius:4px; background:#0f172a;
              border:1px solid #334155; color:#e2e8f0; font-size:11px;" />
            <span style="color:#64748b; font-size:10px;">°</span>
          </div>
          <div style="display:flex; align-items:center; gap:4px; margin-bottom:8px;">
            <label style="color:#94a3b8; font-size:10px; flex-shrink:0;">距离</label>
            <input type="number" min="1" max="500" class="sha-dist" value="${m.distance}"
              style="flex:1; min-width:0; padding:2px 4px; border-radius:4px; background:#0f172a;
              border:1px solid #334155; color:#e2e8f0; font-size:11px;" />
            <span style="color:#64748b; font-size:10px;">m</span>
          </div>
          <button class="sha-del" style="width:100%; padding:3px 0; border-radius:4px;
            background:rgba(239,68,68,.15); border:1px solid rgba(239,68,68,.4);
            color:#f87171; font-size:11px; cursor:pointer;">删除该煞点</button>
        `;
        // 编辑浮层：草稿输入不触发重建（保持输入焦点）→ 失焦/回车提交 → 重算坐标并同步
        let draft = { direction: m.direction, distance: m.distance };
        const dirInput = editorEl.querySelector('.sha-dir') as HTMLInputElement;
        const distInput = editorEl.querySelector('.sha-dist') as HTMLInputElement;
        const commit = () => {
          const dir = Math.round(((draft.direction % 360) + 360) % 360);
          const dist = Math.min(500, Math.max(1, Math.round(draft.distance)));
          setManualShasRef.current((p: ManualSha[]) => p.map(x => {
            if (x.id !== m.id) return x;
            const [lat, lng] = destLatLng(selectedPosRef.current ?? DEFAULT_STORE_ORIGIN, dir, dist);
            return { ...x, direction: dir, distance: dist, lat, lng };
          }));
        };
        dirInput.addEventListener('change', () => { draft.direction = +dirInput.value || 0; });
        dirInput.addEventListener('blur', commit);
        dirInput.addEventListener('keydown', (ev: KeyboardEvent) => { if (ev.key === 'Enter') dirInput.blur(); });
        distInput.addEventListener('change', () => { draft.distance = +distInput.value || 1; });
        distInput.addEventListener('blur', commit);
        distInput.addEventListener('keydown', (ev: KeyboardEvent) => { if (ev.key === 'Enter') distInput.blur(); });
        (editorEl.querySelector('.sha-del') as HTMLButtonElement).addEventListener('click', (ev: MouseEvent) => {
          ev.stopPropagation();
          setManualShasRef.current((p: ManualSha[]) => p.filter(x => x.id !== m.id));
        });
        // 拖拽改位：dragend 以门店为原点反算方位/距离（实时写回并持久化）
        mk = new maplibregl.Marker({ element: el, draggable: true })
          .setLngLat([pos[1], pos[0]]) // maplibre 需要 [lng, lat]
          .addTo(map);
        mk.on('dragend', () => {
          const ll = mk.getLngLat();
          const target: [number, number] = [ll.lat, ll.lng];
          const o = selectedPosRef.current ?? DEFAULT_STORE_ORIGIN;
          const bearing = Math.round(((bearingBetween(o, target) % 360) + 360) % 360);
          const dist = Math.max(1, Math.min(500, Math.round(haversineMeters(o, target))));
          setManualShasRef.current((p: ManualSha[]) => p.map(x => x.id === m.id
            ? { ...x, lat: target[0], lng: target[1], direction: bearing, distance: dist } : x));
        });
        // 点击选中：非编辑浮层内部点击 → 切换编辑浮层（拖拽位移 >4px 视为拖拽，忽略）
        let downPos: { x: number; y: number } | null = null;
        el.addEventListener('pointerdown', (ev: PointerEvent) => { downPos = { x: ev.clientX, y: ev.clientY }; });
        el.addEventListener('click', (ev: MouseEvent) => {
          if (placing) return;
          if (downPos && Math.hypot(ev.clientX - downPos.x, ev.clientY - downPos.y) > 4) return;
          const t = ev.target as Element | null;
          if (t && t.closest('.sha-editor')) return;
          openEditorRef.current = openEditorRef.current === m.id ? null : m.id;
          syncManualShaMarkers();
        });
        existing.set(m.id, mk);
        if (openEditorRef.current === m.id) editorEl.style.display = 'block';
      } else {
        // 已存在：更新位置 + 标签 + 箭头 + 浮层状态（不重建 DOM，避免打断编辑输入焦点）
        mk.setLngLat([pos[1], pos[0]]);
        const el = mk.getElement() as HTMLElement | undefined;
        if (el) {
          const label = el.querySelector('.sha-label') as HTMLElement | null;
          if (label) label.textContent = `${m.direction}°·${m.distance}m`;
          const arrow = el.querySelector('.sha-arrow') as HTMLElement | null;
          if (arrow) arrow.style.transform = `translate(-50%,-50%) rotate(${m.direction + 180}deg)`;
          const editor = el.querySelector('.sha-editor') as HTMLElement | null;
          if (editor) editor.style.display = openEditorRef.current === m.id ? 'block' : 'none';
          el.style.pointerEvents = placing ? 'none' : 'auto';
        }
      }
    }
    // 移除已删除的煞点 marker
    for (const [id, mk] of existing.entries()) {
      if (!seen.has(id)) {
        try { mk.remove(); } catch { /* 忽略 */ }
        existing.delete(id);
      }
    }
  }, []);

  // MapLibre 初始化：ref 就绪 + 容器首次可见（IntersectionObserver）才建图，
  // 避免 tab display:none / 0 尺寸容器下 WebGL 初始化后不自恢复导致黑屏；
  // 叠加 webglcontextlost 重建 + 瓦片持续失败重试覆盖层。
  useEffect(() => {
    let cancelled = false;
    let built = false;
    let visHandler: (() => void) | undefined;

    const buildMap = (mod: any) => {
      // B3407：maplibre-gl v6 纯 ESM（无 default）；v5 有 default —— 归一后再用
      const maplibregl = mod?.default ?? mod;
      installMaplibreWorker(maplibregl); // B3411：显式注入 worker URL
      const el = mapRef.current;
      if (cancelled || !el || mapInstRef.current) return;
      maplibreRef.current = maplibregl;
      tileErrCntRef.current = 0;
      tileFallbackDoneRef.current = false;
      const map = new maplibregl.Map({
        container: el,
        style: {
          version: 8,
          sources: {
            osm: {
              type: 'raster',
              // 运行时路由：本地可直接访问上游 → 直连；否则服务端代理（用户需求）
              tiles: resolveOsmTiles(),
              tileSize: 256,
              maxzoom: 19,
              attribution: '© OpenStreetMap contributors',
            },
            // 卫星影像源（Esri World Imagery，与 TerrainMap 同源）
            satellite: {
              type: 'raster',
              tiles: resolveSatelliteTiles(),
              tileSize: 256,
              maxzoom: 19,
              attribution: 'Esri',
            },
          },
          layers: [
            { id: 'osm', type: 'raster', source: 'osm' },
            { id: 'satellite', type: 'raster', source: 'satellite', layout: { visibility: 'none' } },
          ],
        },
        center: [selectedLng || 116.4, selectedLat || 39.9],
        zoom: 15,
        maxZoom: 18,
      });
      // B2741⑦：底图加载看门狗——代理出站慢挂/全上游失败时 15s 无 load 事件即提示
      // （此前仅靠 ≥8 次 tile error 触发，上游挂起（无响应无 error）时黑屏无提示）
      const basemapWatchdog = setTimeout(() => {
        // mapInstRef.current === map：地图已被重建/remove 时不再误报
        if (!cancelled && mapInstRef.current === map) {
          try { if (!map.loaded()) setTileError(true); } catch { /* 地图已销毁，忽略 */ }
        }
      }, 15000);
      // 瓦片错误不再静默吞噬：代理不可用自动回退直连 OSM（需求4，仅一次），
      // 累计多次失败仍提示"加载失败，点击重试"
      // 发布架构约束（客户端零直连）：运行期回退直连必须带 browserDirectFallbackEnabled()
      // 门禁（与 TerrainMap/Terrain3DView 对齐），发布模式（默认）下绝不切换浏览器直连上游
      map.on('error', (e: any) => {
        tileErrCntRef.current += 1;
        const status = e?.error?.status;
        if (
          TILE_PROXY_ENABLED && TILE_FALLBACK_ENABLED &&
          browserDirectFallbackEnabled() &&
          !tileFallbackDoneRef.current &&
          TILE_FALLBACK_STATUSES.includes(status)
        ) {
          tileFallbackDoneRef.current = true;
          try {
            const src = map.getSource('osm');
            if (src && typeof src.setTiles === 'function') src.setTiles(OSM_TILES_DIRECT_MAPLIBRE);
          } catch { /* 回退失败不阻塞后续流程 */ }
        }
        // 卫星瓦片代理不可用：同样回退直连 Esri（仅一次，且仅在卫星模式）
        if (
          TILE_PROXY_ENABLED && TILE_FALLBACK_ENABLED &&
          browserDirectFallbackEnabled() &&
          baseMapRef.current === 'satellite' &&
          !satFallbackDoneRef.current &&
          TILE_FALLBACK_STATUSES.includes(status)
        ) {
          satFallbackDoneRef.current = true;
          try {
            const src = map.getSource('satellite');
            if (src && typeof src.setTiles === 'function') src.setTiles(SATELLITE_TILES_DIRECT_MAPLIBRE);
          } catch { /* 回退失败不阻塞后续流程 */ }
        }
        if (tileErrCntRef.current >= 8 && !cancelled) setTileError(true);
      });
      map.on('click', (e: any) => {
        // R2-4 地图绘制工具激活时：点击由 StoreShaDrawLayer 消费（加点/放置），不落门店点
        if (drawToolRef.current) return;
        // R2-3 地图标注外煞模式：以门店为原点换算方位角/距离后放置煞点，不改动门店位置
        const mode = shaPlaceModeRef.current;
        const origin = selectedPosRef.current;
        if (mode && origin) {
          const target: [number, number] = [e.lngLat.lat, e.lngLat.lng];
          const bearing = bearingBetween(origin, target);
          const dist = Math.max(1, Math.round(haversineMeters(origin, target)));
          onPlaceSha(mode, bearing, dist, target[0], target[1]);
          return;
        }
        setSelectedLat(e.lngLat.lat);
        setSelectedLng(e.lngLat.lng);
        hasSetPosRef.current = true; // R12: 首次选点后允许十字星显示（0 值坐标不再阻断）
        latestPosRef.current = [e.lngLat.lng, e.lngLat.lat];
        selectedPosRef.current = [e.lngLat.lat, e.lngLat.lng];
        // 用户反馈：点击后立即显示十字标（不依赖 effect 时序，marker 已建则直接同步）
        applyCrosshairSync(crosshairMarkerRef.current,
          computeCrosshairSync(true, e.lngLat.lat, e.lngLat.lng));
      });
      // R12: 十字星 marker 移入 map.once('load') 创建（map 未就绪时 project 不可用，
      // 会导致 marker 定位 NaN、transform 无效而不可见）。外层 element 不设 transform
      // （MapLibre 定位 transform 会覆盖之），视觉居中由内层 wrapper 承载。
      map.once('load', () => {
        if (cancelled || mapInstRef.current !== map) return;
        const markerEl = document.createElement('div');
        markerEl.className = 'crosshair-marker';
        markerEl.style.cssText = `
          width: 0; height: 0;
          position: relative;
          visibility: hidden;
        `;
        markerEl.innerHTML = `
          <div style="
            position: absolute; left: 0; top: 0;
            width: 22px; height: 22px;
            transform: translate(-50%, -50%);
          ">
            <div style="
              position: absolute; top: 50%; left: 50%;
              transform: translate(-50%, -50%);
              width: 14px; height: 14px;
              border: 2px solid #f97316;
              border-radius: 50%;
              background: rgba(249, 115, 22, 0.15);
              box-shadow: 0 0 6px rgba(249, 115, 22, 0.5);
            "></div>
            <div style="
              position: absolute; top: 50%; left: 50%;
              transform: translate(-50%, -50%);
              width: 1px; height: 22px;
              background: #f97316;
              opacity: 0.8;
            "></div>
            <div style="
              position: absolute; top: 50%; left: 50%;
              transform: translate(-50%, -50%);
              width: 22px; height: 1px;
              background: #f97316;
              opacity: 0.8;
            "></div>
          </div>
        `;
        const crosshairMarker = new maplibregl.Marker({ element: markerEl })
          .setLngLat(latestPosRef.current)
          .addTo(map);
        crosshairMarkerRef.current = crosshairMarker;
        // 城市定位等场景先于地图 load 完成时，load 后立即恢复可见
        if (hasSetPosRef.current) markerEl.style.visibility = 'visible';
      });
      // R2-1: 多级延迟 resize——覆盖 flex 布局从 0 尺寸到收敛的全过程
      map.on('load', () => { try { map.resize(); } catch { /* 忽略 */ } });
      requestAnimationFrame(() => { try { map.resize(); } catch { /* 忽略 */ } });
      // 覆盖短/中/长时段布局变化（侧栏折叠、面板切换、字体加载等）
      [50, 200, 500, 1000, 2000, 3000].forEach(ms => {
        setTimeout(() => {
          if (mapInstRef.current === map) try { map.resize(); } catch { /* 忽略 */ }
        }, ms);
      });
      // R2-1: visibilitychange 兜底——页面从后台切回时强制 resize
      visHandler = () => {
        if (document.visibilityState === 'visible' && mapInstRef.current) {
          try { mapInstRef.current.resize(); } catch { /* 忽略 */ }
        }
      };
      document.addEventListener('visibilitychange', visHandler);
      // WebGL 上下文丢失（切后台/GPU 回收）时销毁重建，避免永久黑屏
      const canvas = map.getCanvas?.();
      if (canvas) {
        canvas.addEventListener('webglcontextlost', (ev: Event) => {
          ev.preventDefault();
          if (cancelled) return;
          try { map.remove(); } catch { /* 忽略 */ }
          if (mapInstRef.current === map) mapInstRef.current = null;
          setRetryKey(k => k + 1);
        }, { once: true });
      }
      if (typeof ResizeObserver !== 'undefined' && el) {
        resizeObsRef.current = new ResizeObserver(() => {
          try { map.resize(); } catch { /* 忽略 */ }
        });
        resizeObsRef.current.observe(el);
      }
      mapInstRef.current = map;
      // R2-3: 建图完成后同步一次手工煞点 marker（localStorage 恢复的列表直接上图）
      syncManualShaMarkers();
      // R2-4: 建图完成 → 允许挂载 StoreShaDrawLayer
      setMapReady(true);

      // R2-1: 尺寸轮询：首帧 flex 容器可能 0 尺寸导致 WebGL framebuffer 0×0 黑屏。
      // 用 rAF 持续轮询，待 clientWidth/Height > 0 且连续两帧稳定后 resize，
      // 最多轮询 ~180 帧（约 3s）兜底，覆盖慢设备和弱网环境。
      let polls = 0;
      let lastW = -1;
      let lastH = -1;
      let stableCnt = 0;
      const pollResize = () => {
        if (cancelled || mapInstRef.current !== map) return;
        const node = mapRef.current;
        const w = node?.clientWidth ?? 0;
        const h = node?.clientHeight ?? 0;
        if (w > 0 && h > 0) {
          try { map.resize(); } catch { /* 忽略 */ }
          if (w === lastW && h === lastH) stableCnt += 1;
          else stableCnt = 0;
          lastW = w; lastH = h;
          // 连续 3 帧尺寸稳定即认为布局收敛，停止轮询
          if (stableCnt >= 3) return;
        }
        polls += 1;
        if (polls < 180) requestAnimationFrame(pollResize);
      };
      requestAnimationFrame(pollResize);
    };

    const tryInit = () => {
      if (cancelled || built || mapInstRef.current) return;
      built = true;
      import('maplibre-gl').then(buildMap).catch(() => {
        built = false;
        if (!cancelled) setMapError(true);
      });
    };

    // 无条件立即建图（不再以容器可见/非零尺寸为门槛，避免首帧 0 尺寸时永久黑屏）；
    // 建图后由尺寸轮询 + ResizeObserver 自动 resize 直到布局收敛。
    tryInit();
    // IntersectionObserver 仅作为「可见性加速」补偿：容器由隐藏切为可见时再触发一次 resize，
    // 不再作为建图的唯一门槛。
    if (typeof IntersectionObserver !== 'undefined' && mapRef.current) {
      interObsRef.current = new IntersectionObserver((entries) => {
        if (entries.some(e => e.isIntersecting)) {
          tryInit(); // 兜底：极端情况下首次建图失败则重试
          try { mapInstRef.current?.resize(); } catch { /* 忽略 */ }
        }
      });
      interObsRef.current.observe(mapRef.current);
    }

    return () => {
      cancelled = true;
      initTriggeredRef.current = false; // R2-1: 重置触发标记，允许重建
      if (interObsRef.current) {
        interObsRef.current.disconnect();
        interObsRef.current = null;
      }
      if (resizeObsRef.current) {
        resizeObsRef.current.disconnect();
        resizeObsRef.current = null;
      }
      if (mapInstRef.current) {
        try { mapInstRef.current.remove(); } catch { /* 忽略销毁异常 */ }
        mapInstRef.current = null;
      }
      setMapReady(false);
      // R2-3: 清理手工煞点 marker 与十字星 marker（随地图销毁）
      for (const mk of manualShaMarkersRef.current.values()) {
        try { mk.remove(); } catch { /* 忽略 */ }
      }
      manualShaMarkersRef.current.clear();
      crosshairMarkerRef.current = null;
      if (visHandler) {
        document.removeEventListener('visibilitychange', visHandler);
      }
    };
    // R2-1: containerReady（ref-callback 触发）或 retryKey 变化时建图
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [retryKey, containerReady]);

  // 卫星/街道底图切换（图层 visibility 切换，不重建地图）
  useEffect(() => {
    const map = mapInstRef.current;
    if (!map || !map.style || !map.isStyleLoaded()) return;
    try {
      if (map.getLayer('satellite')) map.setLayoutProperty('satellite', 'visibility', baseMap === 'satellite' ? 'visible' : 'none');
      if (map.getLayer('osm')) map.setLayoutProperty('osm', 'visibility', baseMap === 'street' ? 'visible' : 'none');
    } catch { /* 样式未就绪忽略 */ }
  }, [baseMap, mapReady]);

  // R12: 十字星 marker 跟随 selectedLat/selectedLng 更新位置
  // （hasSetPosRef 替代 0 值阻断；含 mapReady 依赖：marker 在 map load 后才创建，就绪后补一次定位同步）
  useEffect(() => {
    applyCrosshairSync(crosshairMarkerRef.current,
      computeCrosshairSync(hasSetPosRef.current, selectedLat, selectedLng));
  }, [selectedLat, selectedLng, mapReady]);

  // R2-3: 手工煞点列表变化 → 同步地图 marker（从 ref 读最新列表，buildMap 闭包内也调用）
  useEffect(() => {
    syncManualShaMarkers();
  }, [syncManualShaMarkers, manualShas, shaPlaceMode]);

  // R2-3: 城市快捷定位 → flyTo 平滑移动（区别于地图点击，不干扰用户手动缩放浏览）
  useEffect(() => {
    if (!cityFlyKey || !mapInstRef.current) return;
    if (!selectedLat || !selectedLng) return;
    // 用户反馈：城市定位仅飞行浏览，不落十字标、不算已选点——
    // 十字标只在用户真实点击地图后出现；坐标仍写入表单供手动评估
    if (!hasSetPosRef.current) {
      applyCrosshairSync(crosshairMarkerRef.current, { state: 'hidden' });
    }
    try {
      mapInstRef.current.flyTo({ center: [selectedLng, selectedLat], zoom: 13, duration: 1600 });
    } catch { /* 忽略 */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cityFlyKey]);

  const handleRetry = useCallback(() => {
    setTileError(false);
    setMapError(false);
    setMapReady(false);
    tileErrCntRef.current = 0;
    tileFallbackDoneRef.current = false;
    initTriggeredRef.current = false;
    if (mapInstRef.current) {
      try { mapInstRef.current.remove(); } catch { /* 忽略 */ }
      mapInstRef.current = null;
    }
    manualShaMarkersRef.current.clear(); // 旧地图 marker 随 remove 销毁，重建时由 buildMap 重新同步
    setRetryKey(k => k + 1);
  }, []);


  return (
    <div className="glass-card rounded-xl p-3 flex-1 min-h-0 flex flex-col" style={{ minHeight: "calc(100vh - 9.5rem)" }}>
      <div className="flex items-center justify-between mb-2 shrink-0">
        <p className="text-xs text-slate-500">点击地图选取门店位置</p>
        <div className="flex items-center gap-2 text-xs">
          {selectedLat !== 0 && (
            <span className="text-blue-300">({selectedLat.toFixed(4)}, {selectedLng.toFixed(4)})</span>
          )}
          {locationConfirmed && <span className="text-emerald-400">✅ 选址已确认</span>}
        </div>
      </div>
      {mapError ? (
        <div className="flex-1 min-h-[320px] rounded-lg bg-[#0a0a1a] border border-theme flex items-center justify-center">
          <p className="text-xs text-slate-500">地图加载失败，可在左侧直接输入经纬度坐标</p>
        </div>
      ) : (
        <div className="relative flex-1 min-h-[320px]">
          <div
            ref={mapContainerRef}
            className="absolute inset-0 rounded-lg border border-theme overflow-hidden"
            style={{
              filter: 'brightness(0.9) contrast(1.03) saturate(0.9)',
              // R2-1: 非黑色背景——瓦片加载前/失败时显示天空渐变，杜绝黑屏
              // R2-5: 高度不再固定——父容器 flex-1 min-h-[320px] 随中央栏伸缩，inset-0 定位跟随
              background: 'linear-gradient(180deg, #87CEEB 0%, #E0F6FF 60%, #B0E0E6 100%)',
            }}
          />
          {/* 卫星/街道底图切换（右上角悬浮，不拦截地图拖拽以外交互） */}
          <div className="absolute top-2 right-2 z-30 flex rounded-md overflow-hidden border border-slate-700 shadow-lg">
            {([['street', '街道'], ['satellite', '卫星']] as const).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setBaseMap(mode)}
                className={`px-2.5 py-1 text-[11px] transition-colors cursor-pointer ${
                  baseMap === mode
                    ? 'bg-amber-600 text-white font-semibold'
                    : 'bg-[#0d1225]/85 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {/* 瓦片持续加载失败：显式提示 + 手动重建（不再静默黑屏） */}
          {tileError && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-[#0a0a1a]/85 rounded-lg">
              <p className="text-xs text-slate-400">地图瓦片加载失败（可能网络受限）</p>
              <Button
                onClick={handleRetry}
                variant="outline"
                className="px-3 py-1 rounded-md bg-orange-600/80 hover:bg-orange-500 hover:text-white text-xs text-white transition-colors border-transparent h-auto"
              >
                点击重试
              </Button>
            </div>
          )}
          {/* R2-4: 阴宅式外煞绘制层（框选/连续加点/单点旋转；罗盘 overlay 上方） */}
          {mapReady && mapInstRef.current && maplibreRef.current && (
            <StoreShaDrawLayer
              map={mapInstRef.current}
              maplibregl={maplibreRef.current}
              drawTool={shaDrawTool}
              features={shaFeatures}
              origin={selectedPosRef.current}
              onAddFeature={onAddShaFeature}
              onRemoveFeature={onRemoveShaFeature}
              onUpdateFeature={onUpdateShaFeature}
              onExitDraw={onExitDrawTool}
            />
          )}
          {/* R2-3: 地图标注外煞模式提示条（点击地图落点放置煞点） */}
          {shaPlaceMode && (
            <div className="absolute top-2 left-2 z-30 flex items-center gap-2">
              <div className="px-2.5 py-1.5 rounded-md bg-orange-600/90 border border-orange-400/60 text-xs text-white shadow-lg flex items-center gap-2">
                <MapPin className="w-3 h-3 shrink-0" />
                <span>标注「{getShaSpec(shaPlaceMode)?.name ?? shaPlaceMode}」：点击地图放置该煞点</span>
                <Button
                  onClick={onExitPlaceMode}
                  variant="ghost"
                  className="ml-1 px-1.5 py-0.5 rounded bg-black/25 hover:bg-black/45 text-[11px] text-white transition-colors h-auto"
                >
                  退出
                </Button>
              </div>
            </div>
          )}
          {/* 选址确认后：中心叠加罗盘 + 流年神煞方位标注（不拦截地图交互） */}
          {locationConfirmed && showCompass && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none overflow-hidden" style={{ zIndex: 10 }}>
              <Suspense fallback={null}>
                <YangMapCenterOverlay
                  facingDegree={storeFacing ?? 180}
                  sitting={sitting}
                  facing={facing}
                  shensha={shensha}
                  year={year}
                  luopanSize={luopanSize}
                />
              </Suspense>
            </div>
          )}
          {locationConfirmed && (
            <div className="absolute top-2 right-2 z-10 flex items-center gap-1">
              <div className="px-2 py-1 rounded-md bg-theme-card/85 border border-theme" style={{ pointerEvents: 'auto' }}>
                <LuopanSizeControl
                  size={luopanSize}
                  setSize={setLuopanSize}
                  min={luopanMin}
                  max={luopanMax}
                  onReset={resetLuopanSize}
                  compact
                />
              </div>
              <Button
                onClick={() => setShowCompass((v: boolean) => !v)}
                variant="outline"
                className="px-2 py-1 rounded-md bg-theme-card/85 border-theme text-xs text-slate-300 hover:text-orange-300 transition-colors flex items-center gap-1 h-auto"
              >
                <Compass className="w-3 h-3" />
                {showCompass ? '隐藏罗盘' : '显示罗盘'}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════
// 中央视图 2：店面布局（编辑器 / 九宫预览）
// ═══════════════════════════════════════

function DrawViewBase({ floorPlan, setFloorPlan, useEditor, design, width, depth, businessType, shopPositions, roomLuck }: any) {
  if (useEditor) {
    const recommended = recommendStoreLayout(businessType || '');
    return (
      <div className="glass-card rounded-xl p-3 flex-1 min-h-0 flex flex-col gap-2">
        {/* 门店预置模板选择条（导入后可在编辑器自由修改） */}
        <div className="flex items-center gap-1.5 flex-wrap shrink-0">
          <span className="text-[11px] text-slate-500">预置模板：</span>
          {PRESET_STORE_LAYOUTS.map(tpl => (
            <Button
              key={tpl.id}
              onClick={() => setFloorPlan({ ...alignGodOfWealth(JSON.parse(JSON.stringify(tpl)), shopPositions), id: `${tpl.id}_${Date.now()}` })}
              variant="outline"
              className={`px-2 py-0.5 rounded text-[11px] border transition-colors h-auto ${
                recommended?.id === tpl.id
                  ? 'border-orange-500/60 text-orange-300 bg-orange-950/30 hover:bg-orange-950/30 hover:text-orange-300 hover:border-orange-500/60'
                  : 'border-theme text-slate-400 hover:text-slate-200 bg-theme-inset hover:bg-theme-inset'
              }`}
            >
              {tpl.name}{recommended?.id === tpl.id ? ' ⭐推荐' : ''}
            </Button>
          ))}
        </div>
        <div className="flex-1 min-h-0">
          <Suspense fallback={<div className="h-[350px] flex items-center justify-center text-slate-500 text-xs">加载编辑器...</div>}>
            <FloorPlanEditor
              initialFloorPlan={floorPlan || undefined}
              onFloorPlanChange={setFloorPlan}
              storeMode={true}
              roomLuck={roomLuck}
              positionMarks={shopPositions?.marks}
            />
          </Suspense>
        </div>
      </div>
    );
  }
  return (
    <div className="glass-card rounded-xl p-4 flex-1 min-h-0 flex flex-col items-center justify-center gap-3">
      <p className="text-xs text-slate-500">
        尺寸模式：面宽 {width}m × 进深 {depth}m（可在左侧调整，或切换手动绘制）
      </p>
      {design ? (
        <>
          <h4 className="text-[11px] text-slate-400">九宫飞星布局一览</h4>
          <NinePalaceGrid design={design} />
        </>
      ) : (
        <div className="text-center">
          <Store className="w-10 h-10 mx-auto text-slate-600 mb-2" />
          <p className="text-xs text-slate-400">点击底部按钮生成布局方案后，此处展示九宫布局</p>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════
// 九宫格可视化组件（保留原有逻辑）
// ═══════════════════════════════════════

function NinePalaceGridBase({ design }: { design: ShopLayoutDesign | null }) {
  return (
    <div className="grid grid-cols-3 gap-1.5 w-full max-w-[360px] mx-auto">
      {LOSHU_GRID.flat().map(palaceId => {
        const isCashRegister = (design?.cashRegister as any)?.palaceId === palaceId;
        const isAltar = (design?.altar as any)?.palaceId === palaceId;
        const hasFurniture = design?.displays?.some((d: any) => d.palaceId === palaceId);
        return (
          <div
            key={palaceId}
            className={`aspect-square rounded-lg border p-1.5 flex flex-col items-center justify-center text-center transition-colors ${
              isCashRegister ? 'border-amber-500/50 bg-amber-950/30' :
              isAltar ? 'border-purple-500/50 bg-purple-950/30' :
              palaceId === 5 ? 'border-slate-600 bg-slate-900/50' :
              'border-theme bg-theme-inset'
            }`}
          >
            <span className="text-[11px] text-slate-500">{PALACE_NAMES[palaceId]}</span>
            <span className="text-xs font-bold text-slate-300 mt-0.5">{palaceId}宫</span>
            {isCashRegister && <span className="text-[11px] text-amber-400 mt-0.5">💰 收银台</span>}
            {isAltar && <span className="text-[11px] text-purple-400 mt-0.5">🙏 神位</span>}
            {hasFurniture && !isCashRegister && !isAltar && <span className="text-[11px] text-emerald-400 mt-0.5">🌿 摆件</span>}
          </div>
        );
      })}
    </div>
  );
}

// ═══════════════════════════════════════
// 中央视图 3：3D效果图
// ═══════════════════════════════════════

function Render3DViewBase({ floorPlan, furniture, cfdData, qiFlowResult, peopleData, markers, shaMarkers3D, cfdMode, setCfdMode, design, liunianMarkers, roomLuck, sitting, facing, storeFacing }: any) {
  /**
   * B5638 —— **效果图取景自适应**（用户 P1："3D 效果图取景太紧"）。
   * 此前 `width={780} height={480}` 写死：面板窄时左右被裁、宽时四周留黑。
   * 现在量容器实际宽度，高度按 16:10 收在 380..620 之间。
   */
  const render3dRef = useRef<HTMLDivElement | null>(null);
  const [view3dSize, setView3dSize] = useState<{ w: number; h: number }>({ w: 780, h: 480 });
  useEffect(() => {
    const el = render3dRef.current;
    if (!el) return;
    const measure = () => {
      const w = Math.max(320, Math.round(el.clientWidth));
      const h = Math.max(320, Math.min(620, Math.round(w * 0.625)));
      setView3dSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // 默认科技 3D（需真实 floorPlan），可切回等轴测；design 自动店面仅支持等轴测
  const [renderEngine, setRenderEngine] = useState<'tech' | 'iso'>('tech');
  // 自动布局家具 → House3DScene FurnitureItem（memo 防父级重渲染重建 3D 场景）
  // 优先级：用户放置家具（floorPlan.furniture）> 自动摆位 > null（回退，防空数组遮蔽）
  const techFurniture = useMemo(() => {
    if (floorPlan?.furniture?.length) return floorPlan.furniture;
    const auto = adaptAutoFurnitureToItems(furniture ?? []);
    return auto.length ? auto : null;
  }, [floorPlan, furniture]);

  // 构建简单FloorPlan用于渲染（如果没有从编辑器来的）
  // 扁平格式与 CFDOverlay/IsometricRenderer 消费格式一致；南墙（y=0 临街面）补 2 扇虚拟窗
  const renderPlan = useMemo(() => floorPlan || (design ? {
    id: 'store_auto',
    name: '自动店面',
    dimensions: { width: 10, height: 15 },
    orientation: storeFacing ?? 180,
    walls: [
      { id: 'w_n', x1: 0, y1: 0, x2: 10, y2: 0, thickness: 0.24 },
      { id: 'w_e', x1: 10, y1: 0, x2: 10, y2: 15, thickness: 0.24 },
      { id: 'w_s', x1: 10, y1: 15, x2: 0, y2: 15, thickness: 0.24 },
      { id: 'w_w', x1: 0, y1: 15, x2: 0, y2: 0, thickness: 0.24 },
    ],
    rooms: [{ id: 'main', name: '主营区', x: 0, y: 0, width: 10, height: 15, type: 'hall' }],
    doors: [{ x: 3.8, y: 0, width: 2.4, height: 0.3, direction: 'south', isMain: true }],
    windows: [
      { id: 'win_s1', x: 0.8, y: 0, width: 1.6, height: 0.3 },
      { id: 'win_s2', x: 7.6, y: 0, width: 1.6, height: 0.3 },
    ],
  } : null), [floorPlan, design, storeFacing]);

  // 自动店面无编辑器 CFD 时用 renderPlan 兜底生成，保证风/光场覆盖全店面
  const effectiveCfdData = useMemo(() => {
    if (cfdData) return cfdData;
    if (!renderPlan) return null;
    try {
      return generateCFDData(renderPlan, sitting ?? '子', facing ?? '午');
    } catch {
      return null;
    }
  }, [cfdData, renderPlan, sitting, facing]);

  if (!floorPlan && !design) {
    return (
      <div className="glass-card rounded-xl flex-1 flex flex-col items-center justify-center min-h-[400px] text-slate-500 text-xs">
        <Box className="w-10 h-10 mb-2 opacity-30" />
        <p>请先完成店面绘制和方案生成</p>
      </div>
    );
  }

  const useTech = renderEngine === 'tech' && !!floorPlan;

  return (
    <div className="flex flex-col gap-2 flex-1 min-h-0">
      {/* 引擎切换 + 渲染器 */}
      <div className="glass-card rounded-xl p-3 flex-1 min-h-0">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-xs font-bold text-slate-300">{useTech ? '3D科技场景' : '3D等轴测效果图'}</h3>
          <div className="flex gap-1">
            {floorPlan && ([['tech', '科技3D'], ['iso', '等轴测']] as const).map(([id, label]) => (
              <Button key={id} onClick={() => setRenderEngine(id)} variant="outline"
                className={`px-2 py-1 rounded text-[11px] transition-colors h-auto ${renderEngine === id ? 'bg-cyan-600/40 text-cyan-200 border-cyan-500/50 hover:bg-cyan-600/40 hover:text-cyan-200 hover:border-cyan-500/50' : 'bg-theme-inset text-slate-400 border-theme hover:bg-theme-inset'}`}>
                {label}
              </Button>
            ))}
            {(['combined', 'wind', 'light', 'people'] as const).map(mode => (
              <Button key={mode} onClick={() => setCfdMode(mode)} variant="outline"
                className={`px-2 py-1 rounded text-[11px] transition-colors h-auto ${cfdMode === mode ? 'bg-orange-600/40 text-orange-200 border-orange-500/50 hover:bg-orange-600/40 hover:text-orange-200 hover:border-orange-500/50' : 'bg-theme-inset text-slate-400 border-theme hover:bg-theme-inset'}`}>
                {mode === 'wind' ? '风场' : mode === 'light' ? '光场' : mode === 'people' ? '人气' : '综合'}
              </Button>
            ))}
          </div>
        </div>
        <div
          ref={render3dRef}
          className="w-full rounded-lg overflow-hidden"
          style={{ background: 'radial-gradient(circle at 50% 35%, #0b1220 0%, #05060f 70%)', minHeight: 320 }}
          data-testid="store-render3d-stage"
        >
        <Suspense fallback={<div className="h-[420px] flex items-center justify-center text-slate-500 text-xs">渲染中...</div>}>
          {useTech ? (
            <House3DScene
              floorPlan={floorPlan}
              markers={markers}
              shaMarkers3D={shaMarkers3D}
              qiFlowResult={qiFlowResult || undefined}
              cfdData={cfdData || undefined}
              cfdMode={cfdMode}
              peopleData={peopleData}
              liunianMarkers={liunianMarkers}
              roomLuck={roomLuck}
              furniture={techFurniture}
              width={view3dSize.w}
              height={view3dSize.h}
            />
          ) : (
            <IsometricRenderer
              floorPlan={renderPlan}
              furniture={furniture}
              cfdData={effectiveCfdData || undefined}
              qiFlowResult={qiFlowResult || undefined}
              markers={markers}
              orientation={(((storeFacing ?? 180) - 180) * Math.PI) / 180}
              width={view3dSize.w}
              height={view3dSize.h}
              showGrid={true}
              showCFD={true}
              cfdMode={cfdMode === 'people' ? 'combined' : cfdMode}
            />
          )}
        </Suspense>
        </div>
      </div>

      {/* 图例 */}
      <div className="glass-card rounded-xl p-3 shrink-0">
        <h4 className="text-xs text-slate-500 font-bold mb-2">图例说明</h4>
        <div className="grid grid-cols-4 gap-2 text-[11px]">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-emerald-500/60" />
            <span className="text-slate-400">催财位/吉位</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-red-500/60" />
            <span className="text-slate-400">外煞/凶位</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded bg-blue-400/40" />
            <span className="text-slate-400">
              风场流线{(() => {
                const av = (effectiveCfdData as { wind?: { actualMaxVelocity?: number } } | null)?.wind?.actualMaxVelocity;
                return av != null ? `（峰值 ${av.toFixed(2)} · 色标归一 1.00）` : '';
              })()}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded bg-amber-400/40" />
            <span className="text-slate-400">光照热力</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════
// 右栏：外煞评估 + 布局方案 + 多维分析 + 龙门八局
// ═══════════════════════════════════════

function ResultsPaneBase(props: any) {
  const {
    error, shaResult, design, auspicious, dahan, shopPositions,
    expandedSection, setExpandedSection,
    showPassages, setShowPassages, relatedPassages, relatedPassagesTotal,
    setLocationConfirmed, setActiveView,
    sitting, year, geoDiag, facing, owner,
    floors,
    missingCorner,
  } = props;

  /**
   * B4776 —— 推定输入 / 降级子块上屏。
   * 引擎（`shop_layout_engine.ts`）早已产出 `inputProvenanceNote` 与 `degradedSections`，
   * 而整个 `src/components/` 里没有消费者（「算而不显」，B4071/B4090 同族）。
   */
  const storeNotices = describeStoreNotices(design as unknown as { inputProvenanceNote?: unknown; degradedSections?: unknown } | null);

  const renderSection = (title: string, key: string, content: React.ReactNode) => {
    // 子折叠（key 形如 design/xxx）展开时其父折叠（design）保持打开；收起子折叠时仅回到
    // 父折叠而非整块收起，保证点选子项（收银台/大门等）不会让整个方案区消失
    const open = expandedSection === key || (expandedSection ?? '').startsWith(key + '/');
    return (
      <div className="border border-theme rounded-lg overflow-hidden mb-2">
        <Button onClick={() => {
          if (open) {
            const slash = key.indexOf('/');
            setExpandedSection(slash > 0 ? key.slice(0, slash) : null);
          } else {
            setExpandedSection(key);
          }
        }}
          variant="ghost"
          className="w-full flex items-center justify-between px-3 py-2 bg-theme-inset text-slate-200 text-xs font-bold hover:bg-[#222244] transition-colors rounded-none h-auto">
          <span>{title}</span>
          {open ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </Button>
        {open && <div className="px-3 py-2 text-[11px] text-slate-300 space-y-1.5">{content}</div>}
      </div>
    );
  };

  return (
    <>
      {/**
        * B5638 —— **开店检查单**（用户 P1："选址、外煞、店内布局、催动方法四块各一句话结论，可打印可分享"）。
        * 全部取自已算结果，不重算、不新增判断；缺数据时明确写"未评估"。
        */}
      {(() => {
        const longmen = (design as { siteExtended?: { longmen?: { juName?: string; score?: number } } } | null)?.siteExtended?.longmen;
        const shaCount = (shaResult as { shas?: unknown[]; items?: unknown[] } | null)?.shas?.length
          ?? (shaResult as { items?: unknown[] } | null)?.items?.length ?? null;
        const posCount = (shopPositions as { marks?: unknown[] } | null)?.marks?.length ?? null;
        const recCount = ((design as { recommendations?: unknown[] } | null)?.recommendations ?? []).length;
        const opening = ((design as { openingDates?: Array<{ date?: string }> } | null)?.openingDates ?? [])[0]?.date;
        const lines = [
          `① 选址：${longmen?.juName ? `龙门八大局 ${longmen.juName}（${longmen.score ?? '—'} 分）` : '未评估（先做选址地图分析）'}`,
          `② 外煞：${shaCount === null ? '未评估' : shaCount === 0 ? '范围内未检出外煞' : `命中 ${shaCount} 项（见外煞评估）`}`,
          `③ 店内布局：${posCount === null ? '未生成' : `吉凶点位 ${posCount} 个（收银/神位/门向见布局方案）`}`,
          `④ 催动方法：${recCount > 0 ? `${recCount} 条建议` : '未生成'}${opening ? `；开业候选 ${opening}` : ''}`,
        ];
        const text = `【开店检查单】\n${lines.join('\n')}`;
        return (
          <div className="border border-theme rounded-lg p-2 mb-2 bg-theme-inset/60" data-testid="store-checklist">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-bold text-amber-300">📋 开店检查单</span>
              <Button
                variant="outline"
                className="px-2 py-0.5 h-auto text-[10px] rounded bg-theme-inset border-theme text-slate-300"
                onClick={() => { try { void navigator.clipboard?.writeText(text); } catch { /* 忽略 */ } }}
                title="复制为文本（可直接发给装修/合伙人）"
              >
                复制
              </Button>
            </div>
            <ul className="space-y-0.5">
              {lines.map((l) => (
                <li key={l} className="text-[10px] text-slate-300 leading-snug">{l}</li>
              ))}
            </ul>
            <div className="text-[10px] text-slate-500 mt-1">四块各一句结论；数据缺失处写「未评估」，不编结论。</div>
          </div>
        );
      })()}
      {/* R2-5: 方案概览快速索引——任一结果存在时一键跳转/展开对应折叠区（单开模式下当前展开项高亮） */}
      {(shaResult || (shopPositions && shopPositions.marks.length > 0) || design || auspicious) && (
        <div className="flex flex-wrap gap-1 mb-1.5">
          {([
            ['sha', '⚠ 外煞评估', !!shaResult],
            ['positions', '🧭 吉凶方位', !!(shopPositions && shopPositions.marks.length > 0)],
            ['design', '✨ 布局方案', !!design],
            ['bazhai', '📊 多维分析', !!auspicious],
          ] as Array<[string, string, boolean]>).filter(([, , has]) => has).map(([k, label]) => {
            const active = expandedSection === k || (expandedSection ?? '').startsWith(k + '/');
            return (
              <Button key={k} onClick={() => setExpandedSection(active ? null : k)} variant="ghost"
                className={`px-2 py-0.5 rounded-md text-[10px] border transition-colors h-auto ${active ? 'bg-amber-600/30 border-amber-500/50 text-amber-200' : 'bg-theme-inset border-theme text-slate-400 hover:text-slate-200'}`}>
                {label}
              </Button>
            );
          })}
        </div>
      )}
      {error && (
        <div className="glass-card rounded-xl p-3 border border-red-500/30">
          <p className="text-xs text-red-400">{error}</p>
        </div>
      )}
      {!shaResult && !design && !error && (
        <div className="glass-card rounded-xl p-6 text-center">
          <Sparkles className="w-8 h-8 mx-auto text-slate-600 mb-2" />
          <p className="text-xs text-slate-400">尚未分析</p>
          <p className="text-xs text-slate-600 mt-1">左侧评估外部环境，或点击中央底部按钮生成布局方案</p>
        </div>
      )}

      {/* 流派详批：22 门派合参（用户反馈只有八宅紫白） */}
      {renderSection('🎓 流派详批（22 门派合参）', 'schools', (
        <React.Suspense fallback={<div className="h-24 flex items-center justify-center text-slate-500 text-xs">加载流派详批…</div>}>
          <SchoolsDetailSection sitting={sitting} facing={String(facing ?? 180)} moveInYear={year} ownerBirthYear={owner?.year} ownerBirthMonth={owner?.month} ownerBirthDay={owner?.day} ownerBirthHour={owner?.hour} gender={owner?.gender} floor={floors} />
        </React.Suspense>
      ))}
      {missingCorner && renderSection('📐 缺角缺卦检测', 'missing', (
        <React.Suspense fallback={<div className="h-24 flex items-center justify-center text-slate-500 text-xs">加载缺角检测…</div>}>
          <MissingCornerLazy report={missingCorner} />
        </React.Suspense>
      ))}

      {/* 外煞结果 */}
      {shaResult && renderSection('⚠ 外煞评估', 'sha', (
        <LazyReveal placeholderHeight={240}>
        <div className="space-y-2">
          <h3 className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
            外煞评估 — 基础分 <span className={`text-base font-bold ${shaResult.baseScore >= 70 ? 'text-emerald-400' : shaResult.baseScore >= 50 ? 'text-amber-400' : 'text-red-400'}`}>{shaResult.baseScore}</span>/100
          </h3>
          <p className="text-xs text-slate-400 bg-theme-inset rounded-lg p-2">{shaResult.overallAssessment}</p>
          {shaResult.dataQuality === 'sparse' && (
            <p className="text-xs text-amber-400/90 bg-amber-950/20 rounded-lg p-2 leading-snug">
              ⚠ 周边环境数据较少（500m 内道路/建筑要素不足），本评估仅供参考，建议结合实地或手工标注补充后再判断。
            </p>
          )}

          {/* 煞气列表 */}
          {shaResult.shaList.length > 0 && (
            <div>
              <h4 className="text-[11px] text-red-300 font-bold mb-1.5">检测到外煞 ({shaResult.shaList.length}个)</h4>
              {shaResult.shaList.map((sha: any, i: number) => (
                <div key={i} className="p-2 rounded bg-red-950/10 border border-red-500/20 mb-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-red-300">{sha.name}</span>
                    <span className={`text-[11px] px-1.5 py-0.5 rounded ${sha.severity === 'high' ? 'bg-red-900/50 text-red-300' : 'bg-amber-900/50 text-amber-300'}`}>{sha.severity === 'high' ? '严重' : '中等'}</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">{sha.description}</p>
                  {/* B3281：低赖信度标注（阈值临界/粗化几何——结论可能翻转） */}
                  {sha.confidence && sha.confidence !== 'high' && (
                    <p className="text-[10px] text-sky-400/90 mt-0.5">
                      ⚠ 赖信度{sha.confidence === 'low' ? '低' : '中'}{sha.uncertaintyNote ? `：${sha.uncertaintyNote}` : ''}
                    </p>
                  )}
                  <p className="text-[11px] text-emerald-400 mt-0.5">化解: {sha.remedy}</p>
                </div>
              ))}
            </div>
          )}

          {/* 数据源诊断（黑盒透视：周边到底取到了什么数据） */}
          {geoDiag && (
            <div>
              <h4 className="text-[11px] text-sky-300 font-bold mb-1.5">📡 数据源诊断（{geoDiag.source === 'overpass' ? 'OSM 权威源' : geoDiag.source === 'domestic' ? '国内 POI 源' : geoDiag.source === 'cache' ? '缓存' : geoDiag.source === 'offline' ? '离线/失败' : geoDiag.source}）</h4>
              <div className="grid grid-cols-6 gap-1 mb-1.5">
                {Object.entries(geoDiag.counts).map(([k, v]) => (
                  <div key={k} className={`rounded px-1 py-0.5 text-center border ${Number(v) > 0 ? 'bg-sky-950/40 border-sky-800/40' : 'bg-slate-900/60 border-slate-800'}`}>
                    <div className={`text-[13px] font-bold ${Number(v) > 0 ? 'text-sky-300' : 'text-slate-600'}`}>{String(v)}</div>
                    <div className="text-[11px] text-slate-500">{k}</div>
                  </div>
                ))}
              </div>
              {geoDiag.warning && <p className="text-[10px] text-amber-400/90 mb-1">⚠ {geoDiag.warning}</p>}
              <details className="rounded bg-theme-inset/50 border border-theme p-1.5">
                <summary className="text-[10px] text-slate-400 cursor-pointer select-none">最近样本（每类最多 8 条，共 {geoDiag.samples.length} 条；各类全量计数见上方；完整日志见浏览器控制台 [外煞·数据源诊断]）</summary>
                <div className="mt-1 space-y-0.5 max-h-48 overflow-y-auto">
                  {geoDiag.samples.length === 0 && <div className="text-[10px] text-slate-500">未取到任何要素——该区域 OSM 数据稀疏，建议手工标注外煞补充</div>}
                  {geoDiag.samples.map((s2: { cat: string; label: string; distance: number; bearing: number; detail: string }, i: number) => (
                    <div key={i} className="flex items-center gap-1.5 text-[10px] text-slate-300">
                      <span className="w-8 shrink-0 text-slate-500">{s2.cat}</span>
                      <span className="flex-1 truncate" title={s2.label}>{s2.label || '—'}</span>
                      <span className="shrink-0 text-slate-500">{s2.distance}m · {s2.bearing}°</span>
                      {s2.detail && <span className="shrink-0 text-slate-600 truncate max-w-[30%]">{s2.detail}</span>}
                    </div>
                  ))}
                </div>
              </details>
            </div>
          )}

          {/* 周边环境检测明细（检测了什么/多远/哪方位/有无影响） */}
          {shaResult.envFindings.length > 0 && (
            <div>
              <h4 className="text-[11px] text-slate-300 font-bold mb-1.5">周边环境检测明细 ({shaResult.envFindings.length}项)</h4>
              <div className="space-y-1">
                {shaResult.envFindings.map((f: any, i: number) => (
                  <div key={i} className="p-1.5 rounded bg-theme-inset border border-slate-600/20 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[11px] font-bold text-slate-200">{f.category === 'road' ? '🛣' : '🏢'} {f.label}</span>
                      <span className="text-[10px] text-slate-400 ml-1.5">{f.direction}°（{directionName(f.direction)}）</span>
                      <span className="text-[10px] text-slate-400 ml-1.5">{f.distance}m{f.width ? `，宽${f.width}m` : ''}{f.height ? `，高${f.height}m` : ''}</span>
                    </div>
                    {f.shaHit ? (
                      <span className="shrink-0 text-[10px] px-1.5 py-0.5 rounded bg-red-900/50 text-red-300">⚠ {f.shaHit}</span>
                    ) : (
                      <span className="shrink-0 text-[10px] px-1.5 py-0.5 rounded bg-emerald-900/40 text-emerald-300">未构成煞</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 催财位 */}
          <div>
            <h4 className="text-[11px] text-amber-300 font-bold mb-1.5 flex items-center gap-1">
              <TrendingUp className="w-3 h-3" /> 催财位
              <span className="text-[10px] font-normal text-slate-500">（八宅理论位，与实测数据无关）</span>
            </h4>
            <div className="grid grid-cols-3 gap-1.5">
              {shaResult.wealthZones.map((z: any, i: number) => (
                <div key={i} className="p-1.5 rounded bg-amber-950/10 border border-amber-500/20 text-center">
                  <div className="text-xs font-bold text-amber-300">{z.direction}°</div>
                  <div className="text-[11px] text-slate-400">{z.reason}</div>
                  <div className="text-xs text-amber-200 font-bold">{z.score}分</div>
                </div>
              ))}
            </div>
          </div>

          {/* 催人气位 */}
          <div>
            <h4 className="text-[11px] text-blue-300 font-bold mb-1.5 flex items-center gap-1">
              <Users className="w-3 h-3" /> 催人气位
              <span className="text-[10px] font-normal text-slate-500">{shaResult.trafficZonesSource === 'measured' ? '（实测人流方向）' : '（理论默认，未检测到人流数据）'}</span>
            </h4>
            <div className="grid grid-cols-3 gap-1.5">
              {shaResult.trafficZones.map((z: any, i: number) => (
                <div key={i} className="p-1.5 rounded bg-blue-950/10 border border-blue-500/20 text-center">
                  <div className="text-xs font-bold text-blue-300">{z.direction}°</div>
                  <div className="text-[11px] text-slate-400">{z.reason}</div>
                  <div className="text-xs text-blue-200 font-bold">{z.score}分</div>
                </div>
              ))}
            </div>
          </div>

          {/* 建议 */}
          {shaResult.recommendations.length > 0 && (
            <div className="p-2 rounded-lg bg-emerald-950/10 border border-emerald-500/20">
              {shaResult.recommendations.map((r: string, i: number) => (
                <p key={i} className="text-xs text-slate-300 mb-0.5">• {r}</p>
              ))}
            </div>
          )}

          <Button onClick={() => { setLocationConfirmed(true); setActiveView('draw'); }} variant="outline"
            className="w-full py-2 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-bold hover:from-emerald-500 hover:to-teal-500 hover:text-white hover:bg-transparent transition-all border-transparent h-auto">
            ✅ 确认选址，进入布局设计
          </Button>
        </div>
        </LazyReveal>
      ))}

      {/* 吉凶方位标注（八宅财位/文昌/曜煞/流年凶方，与布局画布同步） */}
      {shopPositions && shopPositions.marks.length > 0 && renderSection('🧭 吉凶方位标注', 'positions', (
        <LazyReveal placeholderHeight={220}>
        <div>
          <div className="grid grid-cols-2 gap-1.5 mb-2">
            {shopPositions.marks.map((m: any, i: number) => (
              <div key={i} className={`p-1.5 rounded border ${m.auspicious ? 'bg-emerald-950/10 border-emerald-500/25' : 'bg-red-950/10 border-red-500/25'}`}>
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-bold ${m.auspicious ? 'text-emerald-300' : 'text-red-300'}`}>{m.label}</span>
                  <span className="text-[11px] text-slate-500">{m.direction}</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">{m.suggestion}</p>
              </div>
            ))}
          </div>
          {shopPositions.placementAdvice.length > 0 && (
            <div className="p-2 rounded-lg bg-amber-950/10 border border-amber-500/20">
              <h4 className="text-xs text-amber-300 font-bold mb-1">摆放建议</h4>
              {shopPositions.placementAdvice.map((a: string, i: number) => (
                <p key={i} className="text-xs text-slate-300 mb-0.5">• {a}</p>
              ))}
            </div>
          )}
        </div>
        </LazyReveal>
      ))}

      {/* 趋吉避凶催动方法大全（坐山盘/流年盘联动，同步居家风水；八字未推算提示另购） */}
      {renderSection('🚀 趋吉避凶催动方法大全', 'cui', (
        <LazyReveal placeholderHeight={320}>
          <div className="h-[320px]">
            <CuiMethodsPanel year={year} zuoshan={sitting} />
          </div>
        </LazyReveal>
      ))}

      {/* 布局方案 */}
      {design && renderSection('✨ 门店布局方案', 'design', (
        <LazyReveal placeholderHeight={220}>
        <div>
          {/* B4776 —— 推定输入 / 降级子块（组件化便于真实渲染验证） */}
          <StoreLayoutNotices notices={storeNotices} />
          {/* 收银位 */}
          {renderSection('💰 收银台布局', 'design/cashRegister', (
            <div className="space-y-1">
              <p><strong>所在宫位:</strong> 第{design.cashRegister.palaceId}宫</p>
              <p><strong>朝向角度:</strong> {design.cashRegister.direction}°</p>
              <p><strong>坐标位置:</strong> ({design.cashRegister.position.x.toFixed(1)}, {design.cashRegister.position.z.toFixed(1)})m</p>
              <p className="text-emerald-400 bg-emerald-950/20 rounded p-1.5 mt-1">{design.cashRegister.reason}</p>
            </div>
          ))}

          {/* 摆件绿植 */}
          {design.displays && design.displays.length > 0 && renderSection(`🌿 摆件绿植 (${design.displays.length}件)`, 'design/displays', (
            <div className="space-y-1.5">
              {design.displays.map((d: any, i: number) => (
                <div key={i} className="flex items-start gap-2 p-1.5 rounded bg-theme-inset">
                  <span className="text-amber-400 shrink-0">•</span>
                  <div>
                    <span className="font-bold text-slate-200">{d.type}</span>
                    <span className="text-[11px] text-slate-500 ml-1">({d.material} · {d.wuxing}行)</span>
                    <p className="text-xs text-slate-400">{d.reason}</p>
                  </div>
                </div>
              ))}
            </div>
          ))}

          {/* 神位 */}
          {renderSection('🙏 神位安放', 'design/altar', (
            <div className="space-y-1">
              <p><strong>朝向:</strong> {design.altar.facing}°（面向南）</p>
              <p><strong>鲁班尺寸:</strong> <span className="text-amber-300">{design.altar.lubanDimensions}</span></p>
              <p><strong>坐标:</strong> ({design.altar.position.x.toFixed(1)}, {design.altar.position.z.toFixed(1)})m</p>
              <p className="text-emerald-400 bg-emerald-950/20 rounded p-1.5 mt-1">{design.altar.reason}</p>
            </div>
          ))}

          {/* 色彩方案 */}
          {renderSection('🎨 装修色彩', 'design/color', (
            <div className="space-y-2">
              <div className="flex items-center gap-3 flex-wrap">
                {design.colorScheme.hex?.map((hex: string, i: number) => (
                  <div key={i} className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg border border-white/10 shadow-inner" style={{ background: hex }} />
                    <div>
                      <span className="text-xs text-slate-300 block font-bold">
                        {i === 0 ? design.colorScheme.primary : i === 1 ? design.colorScheme.secondary : design.colorScheme.accent}
                      </span>
                      <span className="text-[11px] text-slate-500">{hex}</span>
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-emerald-400 bg-emerald-950/20 rounded p-1.5">{design.colorScheme.reason}</p>
            </div>
          ))}

          {/* 大门 */}
          {renderSection('🚪 大门设计', 'design/door', (
            <div className="space-y-1">
              <p><strong>二十四山:</strong> <span className="text-amber-300 font-bold">{design.doorDirection.mountain}</span></p>
              <p><strong>分金度数:</strong> {design.doorDirection.degree}°</p>
              <p><strong>卦位:</strong> {design.doorDirection.gua}</p>
              <p className="text-emerald-400 bg-emerald-950/20 rounded p-1.5 mt-1">{design.doorDirection.reason}</p>
            </div>
          ))}

          {/* 门面设计：广告牌 + 大门（W4c 面向装修设计师） */}
          {design.frontDesign && renderSection('🏷️ 门面设计（广告牌+大门）', 'design/front', (
            <div className="flex flex-col gap-3">
              {/* 广告牌 */}
              <div className="bg-[#030612]/60 border border-slate-900/60 rounded-lg p-2.5">
                <p className="text-xs font-bold text-amber-300 mb-1.5">📢 广告牌 / 店招设计</p>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-slate-300">
                  <p><span className="text-slate-500">尺寸:</span> {design.frontDesign.signboard.widthCm}×{design.frontDesign.signboard.heightCm}×{design.frontDesign.signboard.depthCm}cm</p>
                  <p><span className="text-slate-500">鲁班尺:</span> <span className={design.frontDesign.signboard.lubanWidth.auspicious ? 'text-emerald-400' : 'text-red-400'}>宽「{design.frontDesign.signboard.lubanWidth.name}」</span> <span className={design.frontDesign.signboard.lubanHeight.auspicious ? 'text-emerald-400' : 'text-red-400'}>高「{design.frontDesign.signboard.lubanHeight.name}」</span></p>
                  <p><span className="text-slate-500">底色:</span> <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded-full inline-block border border-slate-700" style={{ background: design.frontDesign.signboard.bgColor.hex }} />{design.frontDesign.signboard.bgColor.name}（{design.frontDesign.signboard.bgColor.wuxing}）</span></p>
                  <p><span className="text-slate-500">边框:</span> <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded-full inline-block border border-slate-700" style={{ background: design.frontDesign.signboard.frameColor.hex }} />{design.frontDesign.signboard.frameColor.name}</span></p>
                  <p><span className="text-slate-500">文字:</span> <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded-full inline-block border border-slate-700" style={{ background: design.frontDesign.signboard.textColor.hex }} />{design.frontDesign.signboard.textColor.name}</span></p>
                  <p><span className="text-slate-500">放置高度:</span> 离地 {design.frontDesign.signboard.mountHeightCm}cm（门头以上）</p>
                </div>
                <p className="text-[10px] text-slate-400 mt-1.5">💡 {design.frontDesign.signboard.lighting}</p>
                <div className="mt-1.5">
                  <span className="text-[10px] text-slate-500 block mb-1">文案建议：</span>
                  <div className="flex flex-wrap gap-1">
                    {design.frontDesign.signboard.copySuggestions.map((c: string, i: number) => (
                      <span key={i} className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 text-[10px]">{c}</span>
                    ))}
                  </div>
                </div>
              </div>
              {/* 大门 */}
              <div className="bg-[#030612]/60 border border-slate-900/60 rounded-lg p-2.5">
                <p className="text-xs font-bold text-amber-300 mb-1.5">🚪 大门详细设计</p>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-slate-300">
                  <p><span className="text-slate-500">尺寸:</span> {design.frontDesign.door.widthCm}×{design.frontDesign.door.heightCm}cm</p>
                  <p><span className="text-slate-500">鲁班尺:</span> <span className={design.frontDesign.door.lubanWidth.auspicious ? 'text-emerald-400' : 'text-red-400'}>宽「{design.frontDesign.door.lubanWidth.name}」</span> <span className={design.frontDesign.door.lubanHeight.auspicious ? 'text-emerald-400' : 'text-red-400'}>高「{design.frontDesign.door.lubanHeight.name}」</span></p>
                  <p><span className="text-slate-500">材质:</span> {design.frontDesign.door.material}</p>
                  <p><span className="text-slate-500">颜色:</span> <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded-full inline-block border border-slate-700" style={{ background: design.frontDesign.door.color.hex }} />{design.frontDesign.door.color.name}（{design.frontDesign.door.color.wuxing}）</span></p>
                  <p><span className="text-slate-500">开法:</span> <span className="text-amber-300 font-bold">{design.frontDesign.door.leafType}</span> {design.frontDesign.door.swing}</p>
                  <p><span className="text-slate-500">门槛:</span> {design.frontDesign.door.thresholdCm}cm（聚气）</p>
                  <p><span className="text-slate-500">透光:</span> {design.frontDesign.door.glassRatio}%</p>
                </div>
              </div>
              {/* 依据 */}
              <div className="mt-0.5">
                <span className="text-[10px] text-slate-500 block mb-1">设计依据：</span>
                {design.frontDesign.basis.map((b: string, i: number) => (
                  <p key={i} className="text-[10px] text-slate-400 leading-relaxed">▸ {b}</p>
                ))}
              </div>
            </div>
          ))}

          {/* 开业择日 */}
          {design.openingDates && design.openingDates.length > 0 && renderSection(`📅 开业吉日 (${design.openingDates.length}个)`, 'design/dates', (
            <div className="space-y-2">
              {/* B4817：列表只列前 5 个 —— 提示放列表上方（放 map 后会超出审计 ±14 行窗口） */}
              {design.openingDates.length > 5 && (
                <p className="text-[10px] text-slate-500 italic" data-testid="store_opening_dates_more">
                  共 {design.openingDates.length} 个吉日，列前 5 个
                </p>
              )}
              {design.openingDates.slice(0, 5).map((d: any, i: number) => (
                <div key={i} className="p-2 rounded bg-theme-inset border border-theme">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span className="font-bold text-amber-200">{d.date}</span>
                      <span className="text-xs text-slate-400">{d.hour}</span>
                    </div>
                    <span className={`text-xs font-bold ${d.score >= 80 ? 'text-emerald-400' : d.score >= 60 ? 'text-amber-400' : 'text-slate-400'}`}>
                      {d.score}分
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1">{d.analysis}</p>
                  {d.recommendedHours && d.recommendedHours.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {d.recommendedHours.map((h: any, hi: number) => (
                        <span
                          key={`${h.branch}-${hi}`}
                          title={h.reason}
                          className={`px-1.5 py-0.5 rounded text-[10px] border ${h.score > 0 ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' : 'bg-slate-500/10 text-slate-600 border-slate-500/20 line-through'}`}
                        >
                          {h.branch}时
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ))}

          {/* 建议 + 古籍 */}
          {design.recommendations && design.recommendations.length > 0 && (
            <div className="mt-2 p-3 rounded-lg bg-amber-950/20 border border-amber-500/20">
              <h4 className="text-[11px] font-bold text-amber-300 mb-1.5">🔮 综合风水建议</h4>
              {design.recommendations.map((r: string, i: number) => (
                <p key={i} className="text-[11px] text-slate-300 leading-relaxed mb-1">• {r}</p>
              ))}
            </div>
          )}

          {/* B2539：选址扩展评分结构化三通道卡片（B2533 接线的 siteExtended 此前仅入建议文本，无专项显示） */}
          {design.siteExtended && (
            <div className="mt-2 p-3 rounded-lg bg-blue-950/20 border border-blue-500/30">
              <h4 className="text-[11px] font-bold text-blue-300 mb-1.5">📐 选址扩展评分（龙门八大局·五行配色·空亡）</h4>
              <div className="grid grid-cols-3 gap-2 mb-2">
                <div className="p-1.5 rounded bg-theme-inset border border-theme">
                  <div className="text-[10px] text-slate-400">龙门八大局</div>
                  <div className="text-[11px] text-amber-300 font-bold">{design.siteExtended.longmen.juName} · {design.siteExtended.longmen.score}分</div>
                  {/**
                   * B5091 —— 两块「空值直接拼进句子」。
                   * ① **水口从不显示**：它是龙门八局判「匹配/得分」的决定性输入（B5087 起朝向非法时可为空串），
                   *    不显示的话用户看到「未匹配 · 40分」无法判断是坐向不对还是水口不对。
                   * ② `wealthDirection` 在未匹配时是空串 ⇒ 旧写法渲染成句尾悬空的「催财方」。
                   * 两处都按 B3907（缺数据文案不许悬空）处理，并留 `data-testid` 供探针断言。
                   */}
                  <div className="text-[10px] text-slate-500" data-testid="store_longmen_water_mouth">
                    {waterMouthLabel(design.siteExtended.longmen.waterMouth)}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {longmenMatchLabel(design.siteExtended.longmen.isMatched, design.siteExtended.longmen.wealthDirection)}
                  </div>
                </div>
                <div className="p-1.5 rounded bg-theme-inset border border-theme">
                  <div className="text-[10px] text-slate-400">五行配色</div>
                  <div className="flex items-center gap-1 mt-0.5">
                    <span className="inline-block w-3 h-3 rounded border border-slate-600" style={{ background: design.siteExtended.signColor.primaryColor.hex }} />
                    <span className="text-[11px] text-amber-300 font-bold">{design.siteExtended.signColor.primaryColor.name} · {design.siteExtended.signColor.score}分</span>
                  </div>
                  <div className="text-[10px] text-slate-500">招牌形制：{design.siteExtended.signColor.signShape}</div>
                </div>
                <div className="p-1.5 rounded bg-theme-inset border border-theme">
                  <div className="text-[10px] text-slate-400">空亡诊断</div>
                  <div className={`text-[11px] font-bold ${design.siteExtended.kongwang.hasKongwang ? 'text-red-400' : 'text-emerald-400'}`}>
                    {design.siteExtended.kongwang.hasKongwang ? `${design.siteExtended.kongwang.severity === 'severe' ? '重' : design.siteExtended.kongwang.severity === 'moderate' ? '中' : '轻'}犯` : '无犯'}
                  </div>
                  <div className="text-[10px] text-slate-500">{design.siteExtended.kongwang.hasKongwang ? `${design.siteExtended.kongwang.kongwangDirections.join('/')}（${design.siteExtended.kongwang.kongwangType === 'both' ? '坐向双犯' : design.siteExtended.kongwang.kongwangType === 'sitting' ? '坐山犯' : '朝向犯'}）` : '总分基准±0'}</div>
                </div>
              </div>
              {design.siteExtended.totalBonus !== 0 && (
                <div className="text-[10px] text-slate-400">扩展模块总校正：<span className={design.siteExtended.totalBonus > 0 ? 'text-emerald-400' : 'text-red-400'}>{design.siteExtended.totalBonus > 0 ? '+' : ''}{design.siteExtended.totalBonus.toFixed(1)}</span>（并入总分）</div>
              )}
            </div>
          )}

          {/* B1568：布局引擎条文证据链展示（此前产出但不显示） */}
          <YangPassageEvidenceSection evidence={design.passageEvidence} scoreAdjustment={design.passageScoreAdjustment} />

          <Button onClick={() => setShowPassages(!showPassages)} variant="ghost"
            className="flex items-center gap-1.5 mt-2 text-[11px] text-blue-400 hover:text-blue-300 hover:bg-transparent h-auto p-0">
            <BookOpen className="w-3.5 h-3.5" />
            {showPassages ? '收起' : '查看'}相关古籍条文 ({passageCountLabel(relatedPassages.length, relatedPassagesTotal)})
          </Button>
          {showPassages && relatedPassages.length > 0 && (
            <div className="mt-2 space-y-1.5 max-h-40 overflow-y-auto">
              {relatedPassages.map((p: any, i: number) => (
                <div key={i} className="p-1.5 rounded bg-theme-inset border border-theme text-[11px]">
                  <span className="text-amber-400/70 font-bold">{p.source || '古籍'}</span>
                  <span className="text-slate-500 ml-1">{p.text.slice(0, 80)}...</span>
                </div>
              ))}
            </div>
          )}
        </div>
        </LazyReveal>
      ))}

      {/* V1.5 风水概览仪表盘 + 风水图例 */}
      {auspicious && (
        <>
          <FengshuiDashboard
            title="门店概览"
            scores={[{ label: '综合', score: auspicious.overallScore }]}
            patterns={[
              { label: `宅卦 ${auspicious.bazhai.houseGua}（${auspicious.bazhai.houseType}）`, tone: 'info', termId: 'bazhai_dongxisi' },
              { label: `财位 ${auspicious.wealthPosition}`, tone: 'auspicious', termId: 'bazhai_sijixing' },
              { label: `游年吉星×${auspicious.bazhai.positions.filter((p: any) => p.isAuspicious).length}方`, tone: 'auspicious', termId: 'bazhai_dayounian' },
              { label: `游年凶星×${auspicious.bazhai.positions.filter((p: any) => !p.isAuspicious).length}方`, tone: 'inauspicious', termId: 'bazhai_sixiongxing' },
              { label: `飞星旺方 ${auspicious.zibai.bestDirection}`, tone: 'auspicious', termId: 'liunian_zibai' },
              { label: `飞星衰方 ${auspicious.zibai.worstDirection}`, tone: 'inauspicious', termId: 'liunian_zibai' },
            ]}
          />
          <LegendPanel sections={['fengshui']} compact collapsible />
        </>
      )}

      {/* 八宅·紫白·流年多维分析（与阳宅同一计算引擎） */}
      {auspicious && renderSection(`📊 八宅·紫白·流年多维分析 · 综合 ${auspicious.overallScore}分`, 'bazhai', (
        <LazyReveal placeholderHeight={260}>
        <div>
          <div className="grid grid-cols-2 gap-2 mb-2 text-xs">
            <div className="p-2 rounded bg-theme-inset border border-theme">
              <span className="text-slate-500 block">宅卦</span>
              <span className="text-slate-200 font-bold">{auspicious.bazhai.houseGua}宅（{auspicious.bazhai.houseType}）</span>
            </div>
            <div className="p-2 rounded bg-theme-inset border border-theme">
              <span className="text-slate-500 block">玄空元运</span>
              <span className="text-slate-200 font-bold">{auspicious.zibai.period}运（当运星{auspicious.zibai.periodStar}）</span>
            </div>
            <div className="p-2 rounded bg-theme-inset border border-emerald-500/30">
              <span className="text-slate-500 block">财位（收银台首选）</span>
              <span className="text-emerald-300 font-bold">{auspicious.wealthPosition}</span>
            </div>
            <div className="p-2 rounded bg-theme-inset border border-theme">
              <span className="text-slate-500 block">飞星旺/衰方</span>
              <span className="text-slate-200 font-bold">{auspicious.zibai.bestDirection} / <span className="text-red-400">{auspicious.zibai.worstDirection}</span></span>
            </div>
          </div>

          {/* 八宅八方游年星 */}
          <h4 className="text-[11px] text-slate-400 mb-1.5">八宅游年星（宅卦定位）</h4>
          <div className="grid grid-cols-4 gap-1.5 mb-2">
            {auspicious.bazhai.positions.map((p: any) => (
              <div key={p.direction} className={`p-1.5 rounded border text-center ${p.isAuspicious ? 'border-emerald-500/40 bg-emerald-950/20' : 'border-red-500/40 bg-red-950/20'}`}>
                <span className="text-[11px] text-slate-500 block">{p.direction}</span>
                <span className={`text-[11px] font-bold ${p.isAuspicious ? 'text-emerald-300' : 'text-red-300'}`}>{p.starName}</span>
                <span className="text-[11px] text-slate-500 block">{p.score > 0 ? `+${p.score}` : p.score}</span>
              </div>
            ))}
          </div>

          {/* 紫白九宫（含流年飞星） */}
          <h4 className="text-[11px] text-slate-400 mb-1.5">紫白九宫（山星/向星·流年星）</h4>
          <div className="grid grid-cols-3 gap-1.5 mb-2">
            {LOSHU_GRID.flat().map(pid => {
              const pal = auspicious.zibai.palaces.find((p: any) => p.palaceId === pid);
              if (!pal) return <div key={pid} />;
              const good = pal.combinedScore >= 60;
              const bad = pal.combinedScore < 40;
              return (
                <div key={pid} className={`aspect-square rounded-lg border p-1 flex flex-col items-center justify-center text-center ${good ? 'border-emerald-500/40 bg-emerald-950/15' : bad ? 'border-red-500/40 bg-red-950/15' : 'border-amber-500/30 bg-theme-inset'}`}>
                  <span className="text-[11px] text-slate-500">{pal.palaceName}</span>
                  <span className={`text-[11px] font-bold ${good ? 'text-emerald-300' : bad ? 'text-red-300' : 'text-amber-300'}`}>
                    {pal.mountainStar}⁄{pal.facingStar}
                  </span>
                  <span className="text-[11px] text-slate-400">年{pal.yearStar} · {pal.combinedScore}分</span>
                  {pal.isTimely && <span className="text-[11px] text-amber-400">当旺</span>}
                </div>
              );
            })}
          </div>
          <p className="text-xs text-slate-400 bg-theme-inset rounded p-2">{auspicious.summary}</p>
        </div>
        </LazyReveal>
      ))}

      {/* 龙门八局（乾坤国宝体系） */}
      {dahan && dahan.gua && (
        <LazyReveal placeholderHeight={200}>
        <div className="glass-card rounded-xl p-3">
          <h3 className="text-xs font-bold text-slate-200 mb-2 flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-orange-400" />
            龙门八局（乾坤国宝体系）
            {dahan.scoreDelta !== 0 && (
              <span className={`ml-auto text-xs font-bold ${dahan.scoreDelta > 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                {dahan.scoreDelta > 0 ? `+${dahan.scoreDelta}` : dahan.scoreDelta} 分
              </span>
            )}
          </h3>
          <div className="grid grid-cols-2 gap-2 mb-2 text-xs">
            <div className="p-2 rounded bg-theme-inset border border-theme">
              <span className="text-slate-500 block">坐山卦局</span>
              <span className="text-amber-300 font-bold">{dahan.gua}卦局</span>
            </div>
            <div className="p-2 rounded bg-theme-inset border border-emerald-500/30">
              <span className="text-slate-500 block">先天位（旺丁/人气）</span>
              <span className="text-emerald-300 font-bold">{dahan.xiantian}</span>
            </div>
            <div className="p-2 rounded bg-theme-inset border border-emerald-500/30">
              <span className="text-slate-500 block">后天位（旺财）</span>
              <span className="text-emerald-300 font-bold">{dahan.houtian}</span>
            </div>
            <div className="p-2 rounded bg-theme-inset border border-red-500/30">
              <span className="text-slate-500 block">曜煞方（忌开门/动土）</span>
              <span className="text-red-300 font-bold">{dahan.yaoSha}</span>
            </div>
          </div>
          {dahan.hits.length > 0 ? (
            <div className="space-y-1.5">
              {dahan.hits.map((h: any, i: number) => (
                <div key={i} className={`p-2 rounded border text-xs ${(h.rule.polarity === 'auspicious') ? 'border-emerald-500/30 bg-emerald-950/15' : 'border-red-500/30 bg-red-950/15'}`}>
                  <span className={`font-bold ${(h.rule.polarity === 'auspicious') ? 'text-emerald-300' : 'text-red-300'}`}>{h.rule.title}</span>
                  <span className="text-slate-400 ml-1">— {h.note}</span>
                  <p className="text-[11px] text-slate-500 mt-0.5">{h.rule.text.slice(0, 60)}…（{h.rule.source}）</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500">未命中局法条文：可在选址页补充来去水方位后重新分析，获取水法吉凶诊断。</p>
          )}
        </div>
        </LazyReveal>
      )}
    </>
  );
}

// ═══════════════════════════════════════
// E20：子面板 memo 化 —— 主组件任一状态变更时，
// props 未变的分区跳过重渲染，切断连锁重渲染链
// ═══════════════════════════════════════
const ParamsPane = React.memo(ParamsPaneBase);
const MapView = React.memo(MapViewBase);
const DrawView = React.memo(DrawViewBase);
const NinePalaceGrid = React.memo(NinePalaceGridBase);
const Render3DView = React.memo(Render3DViewBase);
const ResultsPane = React.memo(ResultsPaneBase);
// 流派详批（用户反馈：门店风水只有八宅紫白——接入 22 门派合参）
const SchoolsDetailSection = React.lazy(() => import('../fengshui/SchoolsDetailSection'));
const MissingCornerLazy = React.lazy(() => import('../visualizations/MissingCornerGrid'));
