/**
 * 3D 地形可视化组件 — 基于 MapLibre GL JS
 *
 * 功能：WebGL 3D 地形渲染（DEM 高程瓦片）、龙脉路径标注、穴位 Marker、
 *       四象方位标注、水法图层、天空大气层
 * 数据源：Terrarium DEM（AWS S3 免费托管）、OSM 瓦片底图
 * 注意：仅在浏览器端渲染，需 SSR 兼容
 */

import React, { useEffect, useRef, useState } from 'react';
import { splitValidXuePoints, veinRenderProps } from './terrain3d_view_helpers';
import 'maplibre-gl/dist/maplibre-gl.css';
import { installMaplibreWorker } from '../../utils/maplibre_worker.ts';
import type {
  XuePoint, DragonVein, FourSymbols, WaterFeature,
  DragonVeinFeatures, MountainFeature,
} from '../../engine/fengshui/types';
import logger from '../../utils/logger';
import DragonFlythrough from './DragonFlythrough';
import { isWebGLAvailable } from '../../utils/webgl_detect';
import { NetworkNotice } from '../ui/NetworkNotice';
import { registerDemProtocol, demTerrainTiles, toDemGrid } from './terrain_map/dem_tile_source';

// 瓦片路由：运行时探测直连可达性（本地可访问→直连，不通→服务端代理）；
// 代理失败降级直连仅限构建期显式 VITE_GEO_DIRECT_FALLBACK=true（发布架构约束）
import {
  TILE_FALLBACK_ENABLED,
  OSM_TILES_DIRECT_MAPLIBRE,
  SATELLITE_TILES_DIRECT_MAPLIBRE,
  TERRARIUM_TILES_DIRECT_MAPLIBRE,
  resolveOsmTiles,
  resolveSatelliteTiles,
  resolveTerrariumPrefix,
  TILE_FALLBACK_STATUSES,
  browserDirectFallbackEnabled,
} from '../../utils/tile_fallback';

// ===== 辅助类型 =====
interface MountainWithPos extends MountainFeature {
  position: [number, number];
}

interface DEMGrid {
  data: number[][];
  bounds: [[number, number], [number, number]];
}

/**
 * B5099 —— **这个组件不画「罗盘/水口/明堂/朝案山/禽星」**。
 *
 * `YinMapView` 的 `viewMode==='3d'` 分支用它（简化三维地形视图：地形 + 龙脉 + 候选穴 + 四象 + 标注）；
 * 全要素（罗盘层、水口、明堂明细、朝案山、禽星、坐山）由 **`YinTerrain3DScene`**（`viewMode==='3d-dragon'`）承担。
 * 此前这 8 个 prop 被声明、被解构、**却一次也没用过**，调用方照样在传 —— 典型死 prop（B4781 同族）：
 * 它让"3D 模式应该有罗盘/水口"这个印象一直成立，而实际什么都没画。
 */
export interface Terrain3DViewProps {
  center?: [number, number]; // [lat, lng]
  zoom?: number;
  xuePoints?: XuePoint[];
  dragonVeins?: DragonVein[];
  fourSymbols?: FourSymbols;
  facing?: number;
  waterFeatures?: WaterFeature[];
  facingMountain?: MountainWithPos;
  tableMountain?: MountainWithPos;
  leShan?: MountainWithPos;
  guiShan?: MountainWithPos;
  dragonFeatures?: DragonVeinFeatures;
  demData?: DEMGrid;
  /** R6 统一标识数组（物理环境等，D15/F21） */
  annotations?: import('../../engine/fengshui/annotation_schema').MapAnnotation[];
  /** E1.4 穴位吉凶热区（V2.1 3D 地形上叠加半透明色带） */
  xueHeatmap?: import('../../engine/fengshui/yin/xue_heatmap').XueHeatmapResult;
  layers?: Record<string, boolean>;
  onMapClick?: (latlng: [number, number]) => void;
  selectedPoint?: [number, number] | null;
  width?: string;
  height?: string;
  /** 发布前体检：罗盘尺寸（3D 视图暂未渲染盘面，预留类型对齐） */
  luopanSize?: number;
  luMaGuiRen?: {
    lu?: { dir: string; angle: number };
    ma?: { dir: string; angle: number };
    gui?: { dir: string; angle: number }[];
  };
  huangQuan?: { forbidden: string; angle: number } | null;
  nineStarData?: { dir: string; angle: number; star: string; luck: 'auspicious' | 'inauspicious' | 'neutral' }[];
  sitting?: string;
  activeXueIndex?: number;
  mode?: 'yin' | 'yang';
  viewMode?: '2d' | 'enhanced' | 'satellite' | '3d';
  onViewModeChange?: (mode: '2d' | '3d') => void;
  onToggleLayer?: (layer: string, visible: boolean) => void;
  onBboxSelect?: (bbox: [number, number, number, number]) => void;
  showSubBranches?: boolean;
  onXueClick?: (index: number) => void;
  // B816 注记：以上 onToggleLayer/onBboxSelect/onXueClick 为未实装回调（组件未解构）——
  // 图层显隐实际走 layers 直读✓；3D 场景点穴选择由 YinTerrain3DScene 消费 onXueClick✓；
  // 保留声明供未来 maplibre 3D 交互扩展，调用方传入不生效
}

// ===== 几何辅助 =====
function offsetCoord(origin: [number, number], angleDeg: number, distanceM: number): [number, number] {
  const rad = angleDeg * (Math.PI / 180);
  const lat = origin[0] + (distanceM / 111000) * Math.cos(rad);
  const lng = origin[1] + (distanceM / (111000 * Math.cos(origin[0] * Math.PI / 180))) * Math.sin(rad);
  return [lat, lng];
}

import { sectorPolygon, nineStarColor, offsetLatLng } from './terrain_map/nine_star_sector';

/** 穴位颜色 */
function xueColor(index: number, activeIndex: number): string {
  if (index === activeIndex) return '#ef4444';
  return '#f59e0b';
}

/** 穴位评分颜色：高分绿色，中等金色，较低橙色，低分红色 */
function xueScoreColor(score: number): string {
  if (score >= 80) return '#22c55e';
  if (score >= 60) return '#eab308';
  if (score >= 40) return '#f97316';
  return '#ef4444';
}

/** 创建中心点的圆形多边形（输入 [lat,lng]，输出 GeoJSON [lng,lat]） */
function circlePolygon(center: [number, number], radiusM: number, segments = 16): number[][] {
  const ring: number[][] = [];
  for (let i = 0; i <= segments; i++) {
    const angle = (i / segments) * 360;
    const p = offsetCoord(center, angle, radiusM);
    ring.push([p[1], p[0]]);
  }
  return ring;
}

/** 计算从A点到B点的方位角（度） */
function bearingBetween(from: [number, number], to: [number, number]): number {
  const lat1 = from[0] * Math.PI / 180;
  const lat2 = to[0] * Math.PI / 180;
  const dLng = (to[1] - from[1]) * Math.PI / 180;
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180 / Math.PI) + 360) % 360;
}

export default function Terrain3DView({
  center = [30.0, 114.0],
  zoom = 14,
  xuePoints = [],
  dragonVeins = [],
  fourSymbols,
  facing,
  waterFeatures = [],
  facingMountain,
  tableMountain,
  leShan,
  guiShan,
  dragonFeatures,
  demData,
  layers = {},
  onMapClick,
  selectedPoint,
  width = '100%',
  height = '100%',
  luMaGuiRen,
  huangQuan,
  nineStarData,
  activeXueIndex = 0,
  mode = 'yin',
  viewMode = '3d',
  onViewModeChange,
  showSubBranches = false,
  annotations,
  xueHeatmap,
}: Terrain3DViewProps) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<any>(null); // maplibregl.Map
  const markersRef = useRef<any[]>([]); // 所有 marker 引用
  const [mapLoaded, setMapLoaded] = useState(false);
  // 样式加载重试信号：style 未就绪时图层 effect 挂起，styledata 后自动重跑，
  // 避免 addSource 抛 "Style is not done loading" 被 ErrorBoundary 捕获致整页崩溃
  const [styleTick, setStyleTick] = useState(0);
  const ensureStyleReady = (map: any): boolean => {
    if (typeof map.isStyleLoaded !== 'function' || map.isStyleLoaded()) return true;
    map.once('styledata', () => setStyleTick(t => t + 1));
    return false;
  };
  const [maplibreReady, setMaplibreReady] = useState(false);
  const maplibreglRef = useRef<any>(null);
  // 本地 2D/3D 切换状态（初始由 viewMode prop 决定；B3.2：WebGL 不可用时强制 2D）
  const [is3D, setIs3D] = useState(() => viewMode === '3d' && isWebGLAvailable());
  // B3.2：WebGL 可用性（结果缓存，重复调用零开销）
  const webglOk = isWebGLAvailable();
  // B3.2：瓦片源切换后置位（统一网络异常提示条）
  const [tileFallback, setTileFallback] = useState(false);

  // 动态导入 maplibre-gl（避免 SSR 问题）
  useEffect(() => {
    let cancelled = false;
    import('maplibre-gl').then((mod) => {
      if (!cancelled) {
        // B3407：maplibre-gl v6 为纯 ESM（无 default 导出），v5 为 CJS 互操作带 default —— 统一取可用者
        const lib = (mod as unknown as { default?: unknown }).default ?? mod;
        installMaplibreWorker(lib); // B3411：显式注入 worker URL（避免预打包/拆包后 Worker failed to load）
        maplibreglRef.current = lib;
        setMaplibreReady(true);
      }
    }).catch(() => {
      // maplibre-gl 加载失败时保持静默
    });
    return () => { cancelled = true; };
  }, []);

  // 初始化地图
  useEffect(() => {
    if (!maplibreReady || !mapContainer.current || !maplibreglRef.current) return;

    const maplibregl = maplibreglRef.current;

    // 如果已有地图实例，先销毁
    if (mapInstance.current) {
      mapInstance.current.remove();
      mapInstance.current = null;
    }

  // P1-B1：分析 DEM 可用时注册 dem:// 协议（terrain-source 改从分析 DEM 生成地形瓦片）
    const demSource = demData && (demData as any).data && (demData as any).data.length > 0;
    let removeDemProtocol: (() => void) | null = null;
    if (demSource) {
      try {
        // 统一旧版 number[][] 与引擎 Float32Array 两种 DEMGrid 格式
        removeDemProtocol = registerDemProtocol(maplibregl, toDemGrid(demData as never));
      } catch {
        // 协议注册失败回退 Terrarium 全球瓦片
      }
    }

    const map = new maplibregl.Map({
      container: mapContainer.current,
      style: {
        version: 8,
        sources: {
          'osm-tiles': {
            type: 'raster',
            // 运行时路由：本地可直接访问上游 → 直连；否则服务端代理（用户需求）
            tiles: resolveOsmTiles(),
            tileSize: 256,
            attribution: '&copy; OpenStreetMap contributors',
          },
          'satellite-tiles': {
            type: 'raster',
            // Esri World Imagery：免 key 卫星影像，国内可访问（3D 模式下作为 Google Earth 式底图）；代理失败时服务端自动降级 OSM
            tiles: resolveSatelliteTiles(),
            tileSize: 256,
            maxzoom: 19,
            attribution: 'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics',
          },
          'terrain-source': {
            type: 'raster-dem',
            // P1-B1：分析 DEM 存在时从 dem:// 取地形瓦片（与寻龙分析同源 GLO-30），否则回退 Terrarium 全球瓦片
            tiles: demTerrainTiles(!!demSource, [resolveTerrariumPrefix() + '/{z}/{x}/{y}.png']),
            tileSize: 256,
            maxzoom: 15,
            encoding: 'terrarium',
          },
        },
        layers: [
          {
            id: 'osm-layer',
            type: 'raster',
            source: 'osm-tiles',
            paint: {
              'raster-saturation': -0.3, // 稍微降低饱和度使3D地形更突出
            },
          },
          {
            id: 'satellite-layer',
            type: 'raster',
            source: 'satellite-tiles',
            layout: {
              // 3D 模式与卫星模式均用卫星影像底图（配合 setTerrain 呈现真实地形）
              visibility: viewMode === 'satellite' || viewMode === '3d' ? 'visible' : 'none',
            },
            paint: {
              'raster-opacity': 1,
            },
          },
        ],
        // NOTE: MapLibre GL JS 不支持 sky 图层类型和 sky 样式属性，已移除。
        // 天空效果通过容器 CSS 背景渐变实现（见组件 style）。
      },
      center: [center[1], center[0]], // MapLibre 使用 [lng, lat]
      zoom: zoom,
      pitch: is3D ? 60 : 0, // 根据 viewMode 决定初始倾斜角度
      bearing: facing ? -facing : 0, // 朝向作为初始方位角
      maxPitch: 85,
      antialias: true,
    });

    // 添加导航控件
    map.addControl(new maplibregl.NavigationControl({ showCompass: true, showZoom: true }), 'bottom-right');

    // 瓦片加载失败回退（需求4）：发布架构客户端零直连——代理不可用时不切换浏览器直连
    // OSM/Carto（客户端可能没有代理，直连必然失败），仅显示降级提示；浏览器直连兜底
    // 仅构建期显式 VITE_GEO_DIRECT_FALLBACK=true 的降级模式（无服务端环境本地开发）启用
    let tileLoadFailed = false;
    // 卫星源回退状态：降级模式第一级 代理→直连；第二级 直连仍失败→隐藏卫星层露出 OSM 底图；
    // 发布模式仅代理图层间回退（隐藏卫星层露出 OSM 代理底图）
    let satFallbackTried = false;
    const CARTO_LIGHT_TILES = [
      'https://a.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png',
      'https://b.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png',
      'https://c.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png',
    ];
    const switchToFallbackTiles = () => {
      if (tileLoadFailed) return;
      tileLoadFailed = true;
      setTileFallback(true);
      // 发布架构：客户端零直连——代理失败仅降级提示，不切换浏览器直连 URL；
      // 直连（OSM/Carto）仅允许构建期显式 VITE_GEO_DIRECT_FALLBACK=true 且未禁用运行期回退
      if (!(TILE_FALLBACK_ENABLED && browserDirectFallbackEnabled())) return;
      try {
        const source = map.getSource('osm-tiles');
        if (source && typeof source.setTiles === 'function') {
          source.setTiles([...OSM_TILES_DIRECT_MAPLIBRE, ...CARTO_LIGHT_TILES]);
        }
      } catch {
        // 切换失败不阻塞后续流程
      }
    };
    // 卫星源回退：发布模式（客户端零直连）下代理卫星源失败直接隐藏卫星层，由 OSM 代理底图兜底
    // （3D 模式下地形/山体阴影仍可用，避免卫星底图黑屏）；降级模式才允许切浏览器直连卫星源
    const switchSatelliteToFallback = () => {
      try {
        const src = map.getSource('satellite-tiles');
        if (!src || typeof src.setTiles !== 'function') return;
        if (!satFallbackTried && TILE_FALLBACK_ENABLED && browserDirectFallbackEnabled()) {
          satFallbackTried = true;
          src.setTiles(SATELLITE_TILES_DIRECT_MAPLIBRE);
          return;
        }
        if (map.getLayer('satellite-layer')) {
          map.setLayoutProperty('satellite-layer', 'visibility', 'none');
          setTileFallback(true);
        }
      } catch {
        // 切换失败不阻塞后续流程
      }
    };
    map.on('error', (e: any) => {
      const status = e?.error?.status;
      if (!TILE_FALLBACK_STATUSES.includes(status)) return;
      if (e?.sourceId === 'satellite-tiles') {
        switchSatelliteToFallback();
      } else if (e?.sourceId === 'terrain-source') {
        // P2-B3：terrarium DEM 源失败无兜底——3D 地形退化为平底图，静默无声；
        // 降级：提示 + 尝试移除地形（保留卫星/OSM 底图与龙脉/穴位图层）
        try {
          if (map.getTerrain?.()) {
            map.setTerrain(null);
          }
        } catch { /* 忽略 */ }
        setTileFallback(true);
      } else {
        switchToFallbackTiles();
      }
    });

    // 捕获并抑制地图样式验证错误（如不支持的属性），避免阻塞地图渲染
    map.on('error', (e: any) => {
      const msg = e?.error?.message || String(e?.error || '');
      if (msg.includes('unknown property') || msg.includes('fog-') || msg.includes('sky-')) {
        // 样式属性错误不阻止渲染流程
        logger.warn('terrain3d', `[Terrain3D] 样式警告（已忽略）: ${msg}`);
        return;
      }
      logger.warn('terrain3d', `[Terrain3D] 地图错误: ${msg}`);
    });

    // 初始化超时保护：15秒后若仍未加载完成，尝试切换瓦片源；
    // 仅当样式确已就绪才置 mapLoaded，否则等 styledata，
    // 防止图层 effect 在样式未就绪时 addSource 报错
    const initTimeoutId = setTimeout(() => {
      if (!mapLoaded) {
        switchToFallbackTiles();
        if (typeof map.isStyleLoaded !== 'function' || map.isStyleLoaded()) {
          setMapLoaded(true);
        } else {
          map.once('styledata', () => setMapLoaded(true));
        }
      }
    }, 15000);

    // 加载完成后启用3D地形
    map.on('load', () => {
      clearTimeout(initTimeoutId);
      try {
        // 启用3D地形（1.5x 高程夸张）
        map.setTerrain({ source: 'terrain-source', exaggeration: 1.5 });
      } catch {
        // setTerrain 失败不阻塞地图显示
      }

      // 山体阴影强化：添加 hillshade 图层增强地形立体感（复用 terrain-source，避免重复加载同一套 terrarium 瓦片）
      // 受 layers['山体阴影'] 开关控制（可视化一致性）
      if (layers['山体阴影'] !== false) {
        try {
          if (!map.getLayer('hillshade-layer')) {
            map.addLayer({
              id: 'hillshade-layer',
              type: 'hillshade',
              source: 'terrain-source',
              paint: {
                'hillshade-shadow-color': '#1a1a2e',
                'hillshade-highlight-color': '#ffffff',
                'hillshade-exaggeration': 1, // MapLibre 上限为 1，超出整层报错失效
                'hillshade-illumination-direction': 315,
                'hillshade-illumination-anchor': 'viewport',
              },
            }, 'osm-layer'); // 插入底图下方
          }
        } catch {
          // hillshade 添加失败不阻塞
        }
      }

      // NOTE: MapLibre GL JS 不支持 sky 图层类型，已移除。
      // 天空大气效果通过容器 CSS 背景渐变替代。

      // 初始加载自动 flyTo：飞向第一个穴位中心，pitch=60，bearing 基于龙脉走向
      try {
        // 计算主龙脉走向作为 bearing
        let targetBearing = facing ? -facing : 0;
        const mainVein = dragonVeins.find(v => v.level === 'main') || dragonVeins[0];
        if (mainVein?.path && mainVein.path.length >= 2) {
          const pathStart = mainVein.path[0];
          const pathEnd = mainVein.path[mainVein.path.length - 1];
          targetBearing = bearingBetween(pathStart, pathEnd);
        }
        // 飞向第一个穴位（如有），否则飞向 center
        const firstXue = xuePoints[0];
        const flyTarget: [number, number] = firstXue?.coordinates
          ? [firstXue.coordinates[1], firstXue.coordinates[0]]
          : [center[1], center[0]];
        map.flyTo({
          center: flyTarget,
          zoom: 14,
          pitch: 60,
          bearing: targetBearing,
          duration: 2000,
          essential: true,
        });
      } catch {
        // flyTo 失败不阻塞
      }

      setMapLoaded(true);
    });

    // 点击事件
    if (onMapClick) {
      map.on('click', (e: any) => {
        onMapClick([e.lngLat.lat, e.lngLat.lng]);
      });
    }

    mapInstance.current = map;

    return () => {
      clearTimeout(initTimeoutId);
      if (removeDemProtocol) {
        try { removeDemProtocol(); } catch { /* 忽略 */ }
      }
      map.remove();
      mapInstance.current = null;
      setMapLoaded(false);
    };
  }, [maplibreReady]); // P1-B2：center 变化不再整图重建（走 548 行独立 flyTo effect），仅 maplibre 就绪时建图

  // R6 统一标识渲染（物理环境等，D15/F21）
  useEffect(() => {
    const map = mapInstance.current;
    if (!map || !mapLoaded) return;
    let cancelled = false;
    if (!annotations || annotations.length === 0) {
      // W13：标注清空时同步移除残留图层/数据源，避免旧标注滞留地图
      import('./annotation_renderer_maplibre').then(({ removeAnnotationsMapLibre }) => {
        if (cancelled || mapInstance.current !== map) return;
        try {
          removeAnnotationsMapLibre(map);
        } catch {
          // 地图样式未就绪时忽略
        }
      });
      return () => { cancelled = true; };
    }
    import('./annotation_renderer_maplibre').then(({ renderAnnotationsMapLibre }) => {
      if (cancelled || mapInstance.current !== map) return;
      try {
        renderAnnotationsMapLibre(map, annotations);
      } catch {
        // 地图样式未就绪时忽略，下次数据变化重试
      }
    });
    return () => { cancelled = true; };
  }, [mapLoaded, annotations]);

  // V2.1 穴位吉凶热区叠加（E1.4，raster 贴地，3D 地形上自动贴合）
  useEffect(() => {
    const map = mapInstance.current;
    if (!map || !mapLoaded) return;
    let cancelled = false;
    import('./heatmap_overlay').then(({ renderHeatmapMapLibre }) => {
      if (cancelled || mapInstance.current !== map) return;
      renderHeatmapMapLibre(map, xueHeatmap);
    });
    return () => { cancelled = true; };
  }, [mapLoaded, xueHeatmap]);

  // 2D/3D 视图切换：3D 使用 flyTo 动画，2D 使用 easeTo
  useEffect(() => {
    if (!mapInstance.current || !mapLoaded) return;
    const map = mapInstance.current;
    // 底图联动：3D → 卫星影像（配合地形更真实），2D → OSM 矢量栅格
    try {
      if (map.getLayer('satellite-layer')) {
        map.setLayoutProperty('satellite-layer', 'visibility', is3D || viewMode === 'satellite' ? 'visible' : 'none');
      }
    } catch {
      // 底图切换失败不阻塞视角动画
    }
    if (is3D) {
      try {
        // 计算面向主穴位的方位角
        let targetBearing = facing ? -facing : 0;
        const primaryXue = xuePoints[activeXueIndex];
        if (primaryXue?.coordinates) {
          const xueLngLat: [number, number] = [primaryXue.coordinates[1], primaryXue.coordinates[0]];
          const centerLngLat: [number, number] = [map.getCenter().lng, map.getCenter().lat];
          targetBearing = bearingBetween(centerLngLat, xueLngLat);
        }
        map.flyTo({
          pitch: 60,
          bearing: targetBearing,
          duration: 1500,
          essential: true,
        });
      } catch {
        map.easeTo({ pitch: 60, duration: 600 });
      }
    } else {
      try {
        map.easeTo({ pitch: 0, duration: 600 });
      } catch {
        // easeTo 失败不阻塞
      }
    }
  }, [is3D, mapLoaded]);

  /**
   * B5685（复审 §06 五视图运行时矩阵）—— **MapLibre 3D 地形的图层/图源计数**（只读）。
   * 写 `window.__yin3dTerrainDebug`（与九星自证用的 `__yin3dViewDebug` 分开，不覆盖）。
   */
  useEffect(() => {
    if (!mapLoaded) return;
    const map = mapInstance.current as unknown as {
      getStyle?: () => { layers?: Array<{ id: string }>; sources?: Record<string, unknown> } | undefined;
    } | null;
    if (!map?.getStyle) return;
    /** B5687：**按需读取**（各图层 effect 落地时间不同，固定延时快照会只读到 8 个基础层） */
    try {
      (window as unknown as { __yin3dTerrainDebugGet?: () => unknown }).__yin3dTerrainDebugGet = () => {
        const style = map.getStyle?.();
        const ls = (style?.layers ?? []).map((l) => l.id);
        const ss = Object.keys(style?.sources ?? {});
        return { layerCount: ls.length, sourceCount: ss.length, layers: ls, sources: ss, at: Date.now() };
      };
    } catch { /* 仅诊断 */ }
    /** B5689：MapLibre 屏幕投影（只读，探针做跨视图对齐用） */
    try {
      (window as unknown as { __yin3dTerrainDebugProject?: (lng: number, lat: number) => unknown }).__yin3dTerrainDebugProject = (lng: number, lat: number) => {
        try {
          const p = (map as unknown as { project?: (c: [number, number]) => { x: number; y: number } }).project?.([lng, lat]);
          const c = (map as unknown as { getContainer?: () => HTMLElement }).getContainer?.();
          if (!p || !c) return null;
          return { x: Math.round(p.x), y: Math.round(p.y), inside: p.x >= 0 && p.y >= 0 && p.x <= c.clientWidth && p.y <= c.clientHeight };
        } catch { return null; }
      };
    } catch { /* 仅诊断 */ }
    const t = setTimeout(() => {
      try {
        const style = map.getStyle?.();
        const layers = (style?.layers ?? []).map((l) => l.id);
        const sources = Object.keys(style?.sources ?? {});
        (window as unknown as { __yin3dTerrainDebug?: unknown }).__yin3dTerrainDebug = {
          layerCount: layers.length,
          sourceCount: sources.length,
          layers: layers.slice(0, 200), // trunc-ok: 调试钩子只列前 200 个图层 id（计数另有 layerCount）
          sources: sources.slice(0, 100), // trunc-ok: 调试钩子只列前 100 个源 id（计数另有 sourceCount）
          at: Date.now(),
        };
      } catch { /* 仅诊断 */ }
    }, 250);
    return () => clearTimeout(t);
  }, [mapLoaded, layers, dragonVeins, xuePoints, waterFeatures, fourSymbols, facing, xueHeatmap, annotations]);

  // 更新视图中心（不重建地图）
  useEffect(() => {
    if (!mapInstance.current || !mapLoaded) return;
    const map = mapInstance.current;
    const currentCenter = map.getCenter();
    const targetLng = center[1];
    const targetLat = center[0];
    // 只在位置显著变化时飞行
    if (Math.abs(currentCenter.lng - targetLng) > 0.0001 || Math.abs(currentCenter.lat - targetLat) > 0.0001) {
      // P2-B4：center 更新保留用户当前 zoom（不强制固定 zoom），避免切城/选穴后视角跳变
      const keepZoom = map.getZoom?.() ?? zoom;
      map.flyTo({ center: [targetLng, targetLat], zoom: keepZoom, pitch: 60, duration: 1500 });
    }
  }, [center, zoom, mapLoaded]);

  // ===== 龙脉图层（3D增强：发光底座 + 渐变主线 + 终点标记） =====
  useEffect(() => {
    if (!mapInstance.current || !mapLoaded) return;
    const map = mapInstance.current;
    if (!ensureStyleReady(map)) return;
    const sourceId = 'dragon-veins-source';
    const layerId = 'dragon-veins-layer';
    const glowLayerId = `${layerId}-glow`;
    const mainLayerId = `${layerId}-main`;
    const continuationLayerId = `${layerId}-continuation`;

    // 移除旧图层（顺序：先删依赖 layer，再删 source，防 `cannot be removed while layer using it`）
    const removeLayerSafe = (id: string) => { try { if (map.getLayer(id)) map.removeLayer(id); } catch {} };
    removeLayerSafe(`${layerId}-glow`);
    removeLayerSafe(`${mainLayerId}-solid`);
    removeLayerSafe(mainLayerId);
    removeLayerSafe(layerId);
    removeLayerSafe(continuationLayerId);
    try { if (map.getSource(sourceId)) map.removeSource(sourceId); } catch {}
    /**
     * B5682（复审 MAP-01）：`dragonVeins` 变空时**必须把派生层也清掉**。
     * 旧实现先清主线再 `return`，而终点、标签、3D 柱体的清理写在 return 之后 ⇒ 旧图残留。
     */
    const derived = [
      ['dragon-veins-tips', 'dragon-veins-tips-source'],
      ['dragon-veins-labels', 'dragon-veins-labels-source'],
      ['dragon-veins-3d-layer', 'dragon-veins-3d-source'],
    ] as const;
    for (const [lid, sid] of derived) {
      try { if (map.getLayer(lid)) map.removeLayer(lid); } catch { /* ignore */ }
      try { if (map.getSource(sid)) map.removeSource(sid); } catch { /* ignore */ }
    }

    if (dragonVeins.length === 0) return;
    logger.info('terrain3d', `[Terrain3D] 龙脉绘制: ${dragonVeins.length} 条 (主${dragonVeins.filter((v:any)=>v.level==='main').length}, 支${dragonVeins.filter((v:any)=>v.level!=='main').length})`);

    // 根据showSubBranches过滤龙脉：关闭时仅显示主脉
    const renderedVeins = showSubBranches !== false
      ? dragonVeins
      : dragonVeins.filter(v => v.level === 'main');

    // W12 segments.continuation 消费：带 segments 的龙脉按段拆分 Feature（索引基于 vein.path），
    // 续接段（转折超限后的低置信段）由独立 continuation 线层以虚线 + 低透明度呈现，
    // 与 2D 渲染端口径一致（显示不隐藏）；无 segments 时整条单 Feature（零回归）
    const features = renderedVeins.flatMap((vein, i) => {
      const segs = (vein as any).segments as { start: number; end: number; continuation?: boolean }[] | undefined;
      const baseProps = {
        level: vein.level || 'branch',
        // B5682：真实 0 强度不许被 `|| 50` 改写；合成标记认 pathSynthetic
        strength: veinRenderProps(vein.strength, (vein as any).synthetic, (vein as any).pathSynthetic).strength,
        name: vein.name || `龙脉 ${i + 1}`,
        index: i,
        synthetic: veinRenderProps(vein.strength, (vein as any).synthetic, (vein as any).pathSynthetic).synthetic,
        partialSynthetic: veinRenderProps(vein.strength, (vein as any).synthetic, (vein as any).pathSynthetic).partialSynthetic,
        truncated: !!(vein as any).truncated,
      };
      if (!segs || segs.length < 2 || !vein.path) {
        // 引擎已骨架化（5-50 高低点，太祖→穴单向）：不再二次 DP 抽稀——
        // 骨架点距可 <150m（平原龙 5 点挤几公里），150m 容差删中间点 → 剩 2 点
        // 画成直线甚至不可见（用户实机：3D 无龙脉）。骨架即最小展示点集。
        return [{
          type: 'Feature' as const,
          geometry: {
            type: 'LineString' as const,
            // path 中坐标是 [lat, lng]，MapLibre 需要 [lng, lat]
            coordinates: (vein.path as [number, number][]).map((p) => [p[1], p[0], 0]),
          },
          properties: { ...baseProps, continuation: false },
        }];
      }
      return segs
        .map(seg => {
          const coords = (vein.path as [number, number][]).slice(seg.start, seg.end + 1);
          if (coords.length < 2) return null;
          return {
            type: 'Feature' as const,
            geometry: {
              type: 'LineString' as const,
              coordinates: coords.map((p: [number, number]) => [p[1], p[0], 0]),
            },
            properties: { ...baseProps, continuation: !!seg.continuation },
          };
        })
        .filter((f): f is NonNullable<typeof f> => f !== null);
    });

    map.addSource(sourceId, {
      type: 'geojson',
      data: { type: 'FeatureCollection', features },
      lineMetrics: true, // 主脉 line-gradient 需要线里程度量
    });

    // 底层发光效果：仅主脉，审慎宽度避免遮挡地形（W12：排除续接段，由 continuation 层呈现）
    map.addLayer({
      id: glowLayerId,
      type: 'line',
      source: sourceId,
      filter: ['all', ['==', ['get', 'level'], 'main'], ['!=', ['get', 'continuation'], true]],
      layout: {
        'line-cap': 'round',
        'line-join': 'round',
        visibility: layers['龙脉'] !== false ? 'visible' : 'none',
      },
      paint: {
        'line-width': [
          'interpolate', ['linear'], ['zoom'],
          10, 4,
          14, 7,
          18, 9,
        ],
        'line-color': '#f97316',
        'line-opacity': 0.18,
        'line-blur': 2,
      },
    });

    // 主脉：贴地细线 + 紫→橙沿线渐变（替代原 fill-extrusion 挤出块；W12：排除续接段）
    // P2-5 兼容性防御：line-gradient 与 terrain 混用在部分 GPU/驱动不渲染——先加一层
    // 实色兜底（同源同 filter，纯橙细线），渐变层在其上；若渐变失效实色线仍可见主脉
    map.addLayer({
      id: `${mainLayerId}-solid`,
      type: 'line',
      source: sourceId,
      filter: ['all', ['==', ['get', 'level'], 'main'], ['!=', ['get', 'continuation'], true]],
      layout: {
        'line-cap': 'round',
        'line-join': 'round',
        visibility: layers['龙脉'] !== false ? 'visible' : 'none',
      },
      paint: {
        'line-width': [
          'interpolate', ['linear'], ['zoom'],
          10, 1.2,
          14, 2.2,
          18, 2.6,
        ],
        'line-color': '#b45309',
        'line-opacity': 0.85,
      },
    });
    map.addLayer({
      id: mainLayerId,
      type: 'line',
      source: sourceId,
      filter: ['all', ['==', ['get', 'level'], 'main'], ['!=', ['get', 'continuation'], true]],
      layout: {
        'line-cap': 'round',
        'line-join': 'round',
        visibility: layers['龙脉'] !== false ? 'visible' : 'none',
      },
      paint: {
        'line-width': [
          'interpolate', ['linear'], ['zoom'],
          10, 2.5,
          14, 4,
          18, 4.5,
        ],
        'line-opacity': 0.9,
        'line-gradient': [
          'interpolate', ['linear'], ['line-progress'],
          0, '#7c3aed',
          1, '#f97316',
        ],
      },
    });

    // 支脉/砂脉：细线半透明（降噪分层；W12：排除续接段，由 continuation 层统一呈现）
    map.addLayer({
      id: layerId,
      type: 'line',
      source: sourceId,
      filter: ['all', ['!=', ['get', 'level'], 'main'], ['!=', ['get', 'continuation'], true]],
      layout: {
        'line-cap': 'round',
        'line-join': 'round',
        visibility: layers['龙脉'] !== false ? 'visible' : 'none',
      },
      paint: {
        'line-width': [
          'interpolate', ['linear'], ['zoom'],
          10, ['match', ['get', 'level'], 'branch', 1, 0.6],
          14, ['match', ['get', 'level'], 'branch', 2, 1.2],
          18, ['match', ['get', 'level'], 'branch', 2.4, 1.5],
        ],
        'line-color': [
          'match', ['get', 'level'],
          'branch', '#f59e0b', '#94a3b8',
        ],
        'line-opacity': [
          'case',
          // 合成参考脉（低置信兜底）：对齐 2D 可见性（2D 支脉 0.7）；仍低于真实支脉，
          // 保持「可辨但不与真实龙脉混淆」的降级语义（原 0.25 在山体阴影底图上不可见）
          ['==', ['get', 'synthetic'], true], 0.5,
          ['match', ['get', 'level'], 'branch', 0.6, 0.4],
        ],
        'line-dasharray': [
          'case',
          ['==', ['get', 'level'], 'branch'], ['literal', [3, 2]],
          ['literal', [2, 3]],
        ],
      },
    });

    // W12：续接段低置信线层（转折超限后的低置信段）——虚线 + 低透明度，显示不隐藏；
    // 主脉续接段用白灰色细虚线叠加，支/砂脉续接段用对应色细虚线，与 2D 端口径一致
    map.addLayer({
      id: continuationLayerId,
      type: 'line',
      source: sourceId,
      filter: ['==', ['get', 'continuation'], true],
      layout: {
        'line-cap': 'round',
        'line-join': 'round',
        visibility: layers['龙脉'] !== false ? 'visible' : 'none',
      },
      paint: {
        'line-width': [
          'interpolate', ['linear'], ['zoom'],
          10, ['match', ['get', 'level'], 'main', 1.5, 0.8],
          14, ['match', ['get', 'level'], 'main', 2.5, 1.5],
          18, ['match', ['get', 'level'], 'main', 3, 1.8],
        ],
        'line-color': [
          'match', ['get', 'level'],
          'main', '#e2e8f0', 'branch', '#f59e0b', '#94a3b8',
        ],
        'line-opacity': [
          'match', ['get', 'level'],
          'main', 0.55, 'branch', 0.4, 0.3,
        ],
        'line-dasharray': ['literal', [3, 3]],
      },
    });

    // 龙脉渐变终点标记（靠近穴位端添加亮点）
    const tipSourceId = 'dragon-veins-tips-source';
    const tipLayerId = 'dragon-veins-tips';
    if (map.getLayer(tipLayerId)) map.removeLayer(tipLayerId);
    if (map.getSource(tipSourceId)) map.removeSource(tipSourceId);

    const tipFeatures = renderedVeins
      .filter(v => v.path && v.path.length > 2)
      .map((vein) => {
        const endPt = vein.path[vein.path.length - 1];
        return {
          type: 'Feature' as const,
          geometry: { type: 'Point' as const, coordinates: [endPt[1], endPt[0]] },
          properties: { level: vein.level || 'branch' },
        };
      });

    if (tipFeatures.length > 0) {
      map.addSource(tipSourceId, { type: 'geojson', data: { type: 'FeatureCollection', features: tipFeatures } });
      map.addLayer({
        id: tipLayerId,
        type: 'circle',
        source: tipSourceId,
        paint: {
          'circle-radius': [
            'interpolate', ['linear'], ['zoom'],
            10, ['match', ['get', 'level'], 'main', 3, 2],
            14, ['match', ['get', 'level'], 'main', 6, 4],
            18, ['match', ['get', 'level'], 'main', 10, 7],
          ],
          'circle-color': ['match', ['get', 'level'], 'main', '#ef4444', '#f59e0b'],
          'circle-opacity': 0.8,
          'circle-stroke-color': '#ffffff',
          'circle-stroke-width': 1.5,
          'circle-blur': 0.3,
        },
        layout: { visibility: layers['龙脉'] !== false ? 'visible' : 'none' },
      });
    }

    // 添加龙脉标注（在转折点处添加文字标签）
    const labelSourceId = 'dragon-veins-labels-source';
    const labelLayerId = 'dragon-veins-labels';
    if (map.getLayer(labelLayerId)) map.removeLayer(labelLayerId);
    if (map.getSource(labelSourceId)) map.removeSource(labelSourceId);

    const labelFeatures = renderedVeins
      .filter(v => v.name && v.path && v.path.length > 2)
      .map((vein, i) => {
        const midIdx = Math.floor((vein.path.length - 1) / 2);
        const mid = vein.path[midIdx];
        return {
          type: 'Feature' as const,
          geometry: { type: 'Point' as const, coordinates: [mid[1], mid[0]] },
          properties: { name: vein.name!, level: vein.level || 'branch' },
        };
      });

    if (labelFeatures.length > 0) {
      map.addSource(labelSourceId, { type: 'geojson', data: { type: 'FeatureCollection', features: labelFeatures } });
      map.addLayer({
        id: labelLayerId,
        type: 'symbol',
        source: labelSourceId,
        layout: {
          'text-field': ['get', 'name'],
          'text-size': 11,
          'text-anchor': 'center',
          'text-allow-overlap': false,
          visibility: layers['龙脉'] !== false ? 'visible' : 'none',
        },
        paint: {
          'text-color': '#fbbf24',
          'text-halo-color': 'rgba(0,0,0,0.7)',
          'text-halo-width': 1.5,
        },
      });
    }

    // 已移除 fill-extrusion 挤出块（橙色柱体与“龙脉是线”语义冲突且性能差），
    // 龙脉改用贴地渐变细线；此处清理旧实例可能残留的图层。
    const poly3dSourceId = 'dragon-veins-3d-source';
    const poly3dLayerId = 'dragon-veins-3d-layer';
    if (map.getLayer(poly3dLayerId)) map.removeLayer(poly3dLayerId);
    if (map.getSource(poly3dSourceId)) map.removeSource(poly3dSourceId);
  }, [dragonVeins, showSubBranches, mapLoaded, layers, styleTick]);

  // ===== 穴位 3D 标注图层（circle 锥体效果 + 评分颜色 + 名称标签） =====
  useEffect(() => {
    if (!mapInstance.current || !mapLoaded) return;
    const map = mapInstance.current;
    if (!ensureStyleReady(map)) return;
    const sourceId = 'xue-3d-source';
    const layerId = 'xue-3d-layer';
    const baseLayerId = `${layerId}-base`;
    const labelSourceId = 'xue-3d-labels-source';
    const labelLayerId = 'xue-3d-labels';
    const xueVisible = layers['穴位'] !== false;

    // 清理旧图层
    if (map.getLayer(baseLayerId)) map.removeLayer(baseLayerId);
    if (map.getLayer(layerId)) map.removeLayer(layerId);
    if (map.getSource(sourceId)) map.removeSource(sourceId);
    if (map.getLayer(labelLayerId)) map.removeLayer(labelLayerId);
    if (map.getSource(labelSourceId)) map.removeSource(labelSourceId);
    /**
     * B5682（复审 MAP-01）：柱体/连接线的清理原本在早退之后 ⇒ 点变 0 或隐藏图层时旧柱体/连线残留。
     */
    for (const [lid, sid] of [
      ['xue-poly-3d-layer', 'xue-poly-3d-source'],
      ['xue-connections-layer', 'xue-connections-source'],
    ] as const) {
      try { if (map.getLayer(lid)) map.removeLayer(lid); } catch { /* ignore */ }
      try { if (map.getSource(sid)) map.removeSource(sid); } catch { /* ignore */ }
    }

    const xueSplit = splitValidXuePoints(xuePoints as never);
    if (xueSplit.invalid > 0) {
      logger.warn('terrain3d', `[Terrain3D] 忽略 ${xueSplit.invalid} 个非法穴位坐标（不写 [0,0] 假原点）`);
    }
    if (xuePoints.length === 0 || !xueVisible) return;

    // 3D 标记数据
    const features = xueSplit.valid.map(({ point, index: i }) => ({
      type: 'Feature' as const,
      geometry: {
        type: 'Point' as const,
        coordinates: [point.coordinates![1], point.coordinates![0]],
      },
      properties: {
        index: i,
        score: point.score || 0,
        isActive: i === activeXueIndex ? 1 : 0,
        name: point.xueType ? `${point.xueType} #${i + 1}` : `穴位 #${i + 1}`,
        scoreLabel: `${point.score || 0}分`,
      },
    }));

    map.addSource(sourceId, { type: 'geojson', data: { type: 'FeatureCollection', features } });

    // 底层光晕（模拟3D底座）
    map.addLayer({
      id: baseLayerId,
      type: 'circle',
      source: sourceId,
      paint: {
        'circle-radius': [
          'interpolate', ['linear'], ['zoom'],
          10, ['case', ['==', ['get', 'isActive'], 1], 6, 3],
          14, ['case', ['==', ['get', 'isActive'], 1], 18, 12],
          18, ['case', ['==', ['get', 'isActive'], 1], 28, 18],
        ],
        'circle-color': [
          'case',
          ['>=', ['get', 'score'], 80], 'rgba(34,197,94,0.25)',
          ['>=', ['get', 'score'], 60], 'rgba(234,179,8,0.25)',
          'rgba(156,163,175,0.2)',
        ],
        'circle-blur': 1,
      },
    });

    // 主柱体标记（评分颜色：高分绿色，低分灰色）
    map.addLayer({
      id: layerId,
      type: 'circle',
      source: sourceId,
      paint: {
        'circle-radius': [
          'interpolate', ['linear'], ['zoom'],
          10, ['case', ['==', ['get', 'isActive'], 1], 4, 2],
          14, ['case', ['==', ['get', 'isActive'], 1], 10, 6],
          18, ['case', ['==', ['get', 'isActive'], 1], 16, 10],
        ],
        'circle-color': [
          'case',
          ['>=', ['get', 'score'], 80], '#22c55e',
          ['>=', ['get', 'score'], 60], '#eab308',
          ['>=', ['get', 'score'], 40], '#f97316',
          '#ef4444',
        ],
        'circle-opacity': 0.9,
        'circle-stroke-color': '#ffffff',
        'circle-stroke-width': ['case', ['==', ['get', 'isActive'], 1], 3, 1.5],
        'circle-stroke-opacity': 0.9,
      },
    });

    // 穴位名称标签（显示在标记上方）
    // B5682：过滤后**保留原索引**（否则标签 #1 与点 #2 错位）
    const labelFeatures = xueSplit.valid.map(({ point, index: i }) => ({
        type: 'Feature' as const,
        geometry: {
          type: 'Point' as const,
          coordinates: [point.coordinates![1], point.coordinates![0]],
        },
        properties: {
          name: point.xueType ? `${point.xueType} #${i + 1}` : `穴位 #${i + 1}`,
          score: point.score || 0,
          scoreText: `${point.score || 0}分`,
          isActive: i === activeXueIndex ? 1 : 0,
        },
      }));

    if (labelFeatures.length > 0) {
      map.addSource(labelSourceId, { type: 'geojson', data: { type: 'FeatureCollection', features: labelFeatures } });
      map.addLayer({
        id: labelLayerId,
        type: 'symbol',
        source: labelSourceId,
        layout: {
          'text-field': ['concat', ['get', 'name'], '\n', ['get', 'scoreText']],
          'text-size': ['case', ['==', ['get', 'isActive'], 1], 13, 10],
          'text-anchor': 'bottom',
          'text-offset': [0, -1.2],
          'text-allow-overlap': true,
          'text-line-height': 1.3,
        },
        paint: {
          'text-color': [
            'case',
            ['>=', ['get', 'score'], 80], '#22c55e',
            ['>=', ['get', 'score'], 60], '#eab308',
            ['>=', ['get', 'score'], 40], '#f97316',
            '#ef4444',
          ],
          'text-halo-color': 'rgba(0,0,0,0.85)',
          'text-halo-width': 2,
        },
      });
    }

    // ===== 穴位 fill-extrusion 3D 圆柱/锥体标记 =====
    // 使用圆形 Polygon + fill-extrusion 高度，形成浮于地形上方的 3D 柱体。
    const xuePolySourceId = 'xue-poly-3d-source';
    const xuePolyLayerId = 'xue-poly-3d-layer';
    if (map.getLayer(xuePolyLayerId)) map.removeLayer(xuePolyLayerId);
    if (map.getSource(xuePolySourceId)) map.removeSource(xuePolySourceId);

    const xuePolyFeatures = xueSplit.valid.map(({ point, index: i }) => {
        const score = point.score || 0;
        const isActive = i === activeXueIndex;
        const radiusM = isActive ? 22 : 16;
        // 高度与评分正相关：30m ~ 100m
        const height = 30 + (score / 100) * 70;
        const color = score >= 80 ? '#22c55e' : score >= 60 ? '#eab308' : score >= 40 ? '#f97316' : '#ef4444';
        const poly = circlePolygon(point.coordinates!, radiusM, 18);
        return {
          type: 'Feature',
          geometry: { type: 'Polygon', coordinates: [poly] },
          properties: {
            index: i,
            score,
            isActive: isActive ? 1 : 0,
            height,
            color,
            opacity: isActive ? 0.9 : 0.75,
          },
        };
      });

    if (xuePolyFeatures.length > 0) {
      map.addSource(xuePolySourceId, { type: 'geojson', data: { type: 'FeatureCollection', features: xuePolyFeatures } });
      map.addLayer({
        id: xuePolyLayerId,
        type: 'fill-extrusion',
        source: xuePolySourceId,
        layout: { visibility: xueVisible ? 'visible' : 'none' },
        paint: {
          'fill-extrusion-color': ['get', 'color'],
          'fill-extrusion-height': ['get', 'height'],
          'fill-extrusion-base': 0,
          'fill-extrusion-opacity': 0.65, // 不支持 data expression，用常量
          'fill-extrusion-vertical-gradient': true,
        },
      });
    }

    // ===== 穴位连接线（龙脉路径流向） =====
    if (xuePoints.length > 1) {
      const connSourceId = 'xue-connections-source';
      const connLayerId = 'xue-connections-layer';
      if (map.getLayer(connLayerId)) map.removeLayer(connLayerId);
      if (map.getSource(connSourceId)) map.removeSource(connSourceId);

      const connCoords = xueSplit.valid.map(({ point }) => [point.coordinates![1], point.coordinates![0]]);

      if (connCoords.length > 1) {
        map.addSource(connSourceId, {
          type: 'geojson',
          data: {
            type: 'FeatureCollection',
            features: [{
              type: 'Feature',
              geometry: { type: 'LineString', coordinates: connCoords },
              properties: {},
            }],
          },
        });
        map.addLayer({
          id: connLayerId,
          type: 'line',
          source: connSourceId,
          layout: {
            'line-cap': 'round',
            'line-join': 'round',
            visibility: xueVisible ? 'visible' : 'none',
          },
          paint: {
            'line-color': '#94a3b8',
            'line-width': 2,
            'line-opacity': 0.4,
            'line-dasharray': [4, 3],
          },
        });
      }
    }
  }, [xuePoints, activeXueIndex, mapLoaded, layers, styleTick]);

  // ===== 相机自动适配所有穴位 =====
  useEffect(() => {
    if (!mapInstance.current || !mapLoaded) return;
    if (xuePoints.length <= 1) return;
    const validPoints = xuePoints.filter(p => p.coordinates);
    if (validPoints.length <= 1) return;

    const lats = validPoints.map(p => p.coordinates[0]);
    const lngs = validPoints.map(p => p.coordinates[1]);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);

    try {
      mapInstance.current.fitBounds(
        [[minLng, minLat], [maxLng, maxLat]],
        { padding: 80, pitch: 60 }
      );
    } catch {
      // fitBounds 失败不阻塞
    }
  }, [xuePoints, mapLoaded]);

  // ===== 穴位 HTML Marker 图层（可交互 popup） =====
  useEffect(() => {
    if (!mapInstance.current || !mapLoaded || !maplibreglRef.current) return;
    const map = mapInstance.current;
    const maplibregl = maplibreglRef.current;

    // 清除旧 markers
    markersRef.current.forEach(m => m.remove());
    markersRef.current = [];

    if (layers['穴位'] === false) return;

    // 3D标注已由 circle 图层处理，此处仅保留可交互的 popup marker
    xuePoints.forEach((point, i) => {
      if (!point.coordinates) return;
      const isActive = i === activeXueIndex;
      const scoreVal = point.score || 0;

      // 透明交互触发区（视觉由3D图层负责）
      const el = document.createElement('div');
      el.style.cssText = `
        width: ${isActive ? 24 : 16}px; height: ${isActive ? 24 : 16}px;
        border-radius: 50%; background: transparent;
        cursor: pointer; position: relative;
      `;

      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([point.coordinates[1], point.coordinates[0]])
        .setPopup(
          new maplibregl.Popup({ offset: 18 }).setHTML(`
            <div style="color:#1a1a2e;font-size:12px;">
              <b>${point.xueType ? point.xueType : '穴位'} #${i + 1}</b>
              ${point.xueType ? `<span style="margin-left:4px;color:${point.xueType === '正穴' ? '#16a34a' : '#ca8a04'};">${point.xueType}</span>` : ''}
              <br/>评分: <b style="color:${scoreVal >= 70 ? '#16a34a' : '#ca8a04'};">${scoreVal}</b>分
              ${point.notes ? `<br/><span style="color:#64748b;font-size:10px;">${point.notes}</span>` : ''}
            </div>
          `)
        )
        .addTo(map);

      markersRef.current.push(marker);
    });
  }, [xuePoints, activeXueIndex, mapLoaded, layers]);

  // ===== 四象方位标注 =====
  useEffect(() => {
    if (!mapInstance.current || !mapLoaded || !maplibreglRef.current) return;
    const map = mapInstance.current;
    const maplibregl = maplibreglRef.current;
    if (!ensureStyleReady(map)) return;
    const sourceId = 'four-symbols-source';
    const layerId = 'four-symbols-layer';

    if (map.getLayer(layerId)) map.removeLayer(layerId);
    if (map.getSource(sourceId)) map.removeSource(sourceId);

    if (!fourSymbols || !xuePoints[activeXueIndex]?.coordinates || layers['四象'] === false) return;

    const xueCoord = xuePoints[activeXueIndex].coordinates;
    const SYMBOLS: { key: keyof FourSymbols; label: string; color: string; angle: number }[] = [
      { key: 'qinglong', label: '青龙', color: '#4CAF50', angle: -90 },
      { key: 'baihu', label: '白虎', color: '#FFD700', angle: 90 },
      { key: 'zhuque', label: '朱雀', color: '#F44336', angle: 180 },
      { key: 'xuanwu', label: '玄武', color: '#2196F3', angle: 0 },
    ];

    const features = SYMBOLS
      .filter(s => fourSymbols[s.key])
      .map(s => {
        const feat = fourSymbols[s.key] as any;
        const score = feat?.score ?? 0;
        const facingDeg = facing || 0;
        const adjustedAngle = facingDeg + s.angle;
        const pos = offsetCoord(xueCoord, adjustedAngle, 200);
        return {
          type: 'Feature' as const,
          geometry: { type: 'Point' as const, coordinates: [pos[1], pos[0]] },
          properties: { label: `${s.label} ${score}分`, color: s.color },
        };
      });

    map.addSource(sourceId, { type: 'geojson', data: { type: 'FeatureCollection', features } });
    map.addLayer({
      id: layerId,
      type: 'symbol',
      source: sourceId,
      layout: {
        'text-field': ['get', 'label'],
        'text-size': 13,
        'text-font': ['Open Sans Bold'],
        'text-anchor': 'center',
        'text-allow-overlap': true,
      },
      paint: {
        'text-color': ['get', 'color'],
        'text-halo-color': 'rgba(0,0,0,0.8)',
        'text-halo-width': 2,
      },
    });
  }, [fourSymbols, xuePoints, activeXueIndex, facing, mapLoaded, layers, styleTick]);

  // ===== 水法图层 =====
  useEffect(() => {
    if (!mapInstance.current || !mapLoaded) return;
    const map = mapInstance.current;
    if (!ensureStyleReady(map)) return;
    const sourceId = 'water-features-source';
    const layerId = 'water-features-layer';

    if (map.getLayer(layerId)) map.removeLayer(layerId);
    if (map.getSource(sourceId)) map.removeSource(sourceId);

    if (waterFeatures.length === 0 || layers['水法'] === false) return;

    const features = waterFeatures
      .filter(wf => wf.path && wf.path.length > 1)
      .map((wf, i) => ({
        type: 'Feature' as const,
        geometry: {
          type: 'LineString' as const,
          coordinates: (wf.path || []).map((p: [number, number]) => [p[1], p[0], 0]),
        },
        properties: {
          name: (wf as any).name || wf.direction || `水系 ${i + 1}`,
          type: (wf as any).type || wf.flowType || 'river',
        },
      }));

    if (features.length === 0) return;

    map.addSource(sourceId, { type: 'geojson', data: { type: 'FeatureCollection', features } });
    map.addLayer({
      id: layerId,
      type: 'line',
      source: sourceId,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-width': 2.5,
        'line-color': '#38bdf8',
        'line-opacity': 0.7,
      },
    });
  }, [waterFeatures, mapLoaded, layers, styleTick]);

  // ===== 选中点标记 =====
  useEffect(() => {
    if (!mapInstance.current || !mapLoaded || !maplibreglRef.current) return;
    const map = mapInstance.current;
    const maplibregl = maplibreglRef.current;
    if (!ensureStyleReady(map)) return;
    const sourceId = 'selected-point-source';
    const layerId = 'selected-point-layer';

    if (map.getLayer(layerId)) map.removeLayer(layerId);
    if (map.getSource(sourceId)) map.removeSource(sourceId);

    if (!selectedPoint) return;

    map.addSource(sourceId, {
      type: 'geojson',
      data: {
        type: 'FeatureCollection',
        features: [{
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [selectedPoint[1], selectedPoint[0]] },
          properties: {},
        }],
      },
    });

    // 十字准心效果
    map.addLayer({
      id: layerId,
      type: 'circle',
      source: sourceId,
      paint: {
        'circle-radius': 8,
        'circle-color': 'rgba(245, 158, 11, 0.3)',
        'circle-stroke-color': '#f59e0b',
        'circle-stroke-width': 2,
      },
    });
  }, [selectedPoint, mapLoaded, styleTick]);

  // ===== 朝山/案山/乐山/鬼山标注 =====
  useEffect(() => {
    if (!mapInstance.current || !mapLoaded || !maplibreglRef.current) return;
    const map = mapInstance.current;
    const maplibregl = maplibreglRef.current;
    if (!ensureStyleReady(map)) return;
    const sourceId = 'mountain-markers-source';
    const layerId = 'mountain-markers-layer';

    if (map.getLayer(layerId)) map.removeLayer(layerId);
    if (map.getSource(sourceId)) map.removeSource(sourceId);

    const mountains: { label: string; pos: [number, number]; color: string }[] = [];
    if (facingMountain) mountains.push({ label: `朝山 ${facingMountain.direction}`, pos: facingMountain.position, color: '#ef4444' });
    if (tableMountain) mountains.push({ label: `案山 ${tableMountain.direction}`, pos: tableMountain.position, color: '#f59e0b' });
    if (leShan) mountains.push({ label: `乐山 ${leShan.direction}`, pos: leShan.position, color: '#22c55e' });
    if (guiShan) mountains.push({ label: `鬼山 ${guiShan.direction}`, pos: guiShan.position, color: '#6366f1' });

    if (mountains.length === 0 || layers['朝案山'] === false) return;

    const features = mountains.map(m => ({
      type: 'Feature' as const,
      geometry: { type: 'Point' as const, coordinates: [m.pos[1], m.pos[0]] },
      properties: { label: m.label, color: m.color },
    }));

    map.addSource(sourceId, { type: 'geojson', data: { type: 'FeatureCollection', features } });
    map.addLayer({
      id: layerId,
      type: 'symbol',
      source: sourceId,
      layout: {
        'text-field': ['get', 'label'],
        'text-size': 11,
        'text-anchor': 'bottom',
        'text-offset': [0, -0.5],
        'text-allow-overlap': true,
      },
      paint: {
        'text-color': ['get', 'color'],
        'text-halo-color': 'rgba(0,0,0,0.8)',
        'text-halo-width': 1.5,
      },
    });
  }, [facingMountain, tableMountain, leShan, guiShan, mapLoaded, layers, styleTick]);

  // ===== 禄马贵人方位标注 =====
  useEffect(() => {
    if (!mapInstance.current || !mapLoaded) return;
    const map = mapInstance.current;
    if (!ensureStyleReady(map)) return;
    const sourceId = 'lumaguiren-source';
    const layerId = 'lumaguiren-layer';

    if (map.getLayer(layerId)) map.removeLayer(layerId);
    if (map.getSource(sourceId)) map.removeSource(sourceId);

    if (!luMaGuiRen || !xuePoints[activeXueIndex]?.coordinates || layers['禄马贵人'] === false) return;

    const xueCoord = xuePoints[activeXueIndex].coordinates;
    const features: any[] = [];

    if (luMaGuiRen.lu) {
      const pos = offsetCoord(xueCoord, luMaGuiRen.lu.angle, 300);
      features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [pos[1], pos[0]] }, properties: { label: `禄 ${luMaGuiRen.lu.dir}`, color: '#fbbf24' } });
    }
    if (luMaGuiRen.ma) {
      const pos = offsetCoord(xueCoord, luMaGuiRen.ma.angle, 300);
      features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [pos[1], pos[0]] }, properties: { label: `马 ${luMaGuiRen.ma.dir}`, color: '#f97316' } });
    }
    (luMaGuiRen.gui || []).forEach((g, i) => {
      const pos = offsetCoord(xueCoord, g.angle, 300 + i * 30);
      features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [pos[1], pos[0]] }, properties: { label: `贵 ${g.dir}`, color: '#a78bfa' } });
    });

    if (features.length === 0) return;

    map.addSource(sourceId, { type: 'geojson', data: { type: 'FeatureCollection', features } });
    map.addLayer({
      id: layerId,
      type: 'symbol',
      source: sourceId,
      layout: {
        'text-field': ['get', 'label'],
        'text-size': 10,
        'text-anchor': 'center',
        'text-allow-overlap': true,
      },
      paint: {
        'text-color': ['get', 'color'],
        'text-halo-color': 'rgba(0,0,0,0.7)',
        'text-halo-width': 1.5,
      },
    });
  }, [luMaGuiRen, xuePoints, activeXueIndex, mapLoaded, layers, styleTick]);

  /**
   * B4781 —— **九星水法扇形 / 黄泉方位**上 3D 视图（MapLibre）。
   *
   * 现场：`huangQuan` / `nineStarData` 两个 prop 一直**只声明不解构使用**（死 prop），
   * 而 2D 侧早已画出（B4771/B4733）⇒ 用户切 3D 后"九星/黄泉就没了"。
   * 这里复用与 2D 同源的纯函数 `sectorPolygon`（角度约定 0=北、顺时针），避免两套手算漂移（B4711）。
   */
  useEffect(() => {
    const map = mapInstance.current;
    /** B4781b：先落一个「进来了」标记 —— 否则分不清是 effect 没跑、还是某个 guard 提前 return */
    try { (window as unknown as { __yin3dViewDebug?: unknown }).__yin3dViewDebug = { stage: 'enter', hasMap: Boolean(map), mapLoaded }; } catch { /* ignore */ }
    if (!map) return;
    if (!ensureStyleReady(map)) return;
    const sectorSource = 'ninestar-sectors-source';
    const sectorLayer = 'ninestar-sectors-layer';
    const labelSource = 'ninestar-labels-source';
    const labelLayer = 'ninestar-labels-layer';
    const hqSource = 'huangquan-source';
    const hqLayer = 'huangquan-layer';

    for (const l of [sectorLayer, labelLayer, hqLayer]) if (map.getLayer(l)) map.removeLayer(l);
    for (const src of [sectorSource, labelSource, hqSource]) if (map.getSource(src)) map.removeSource(src);

    /** B4781 自证：**先写"为什么没画"**（否则只能看到"没挂载"，分不清是哪一步 return） */
    const mark = (stage: string, extra: Record<string, unknown> = {}) => {
      let layerIds: string[] = [];
      try {
        layerIds = ((map as { getStyle?: () => { layers?: Array<{ id: string }> } }).getStyle?.()?.layers ?? [])
          .map((l) => l.id)
          .filter((id) => /ninestar|huangquan/.test(id));
      } catch { layerIds = []; }
      try {
        (window as unknown as { __yin3dViewDebug?: unknown }).__yin3dViewDebug = {
          stage, ...extra, layerIds,
          nineStarSectors: Array.isArray(nineStarData) ? nineStarData.length : 0,
          huangQuan: Boolean(huangQuan),
          layers: layerIds,
        };
      } catch { /* 写不进去也不影响渲染 */ }
    };
    const xue = xuePoints[activeXueIndex]?.coordinates;
    if (!xue) { mark('no-xue'); return; }
    const hidden = layers['黄泉九星'] === false;
    if (hidden) { mark('layer-hidden'); return; }
    const center: [number, number] = [xue[0], xue[1]];

    // ── 九星水法：八瓣扇形 + 星名 ──
    if (Array.isArray(nineStarData) && nineStarData.length > 0) {
      const polys: any[] = [];
      const labels: any[] = [];
      for (const ns of nineStarData) {
        const ring = sectorPolygon(center, Number(ns.angle) || 0, 22.5, 520, 6);
        polys.push({
          type: 'Feature',
          geometry: { type: 'Polygon', coordinates: [ring.map((p) => [p[1], p[0]])] },
          properties: { color: nineStarColor(ns.luck), star: String(ns.star ?? '') },
        });
        const at = sectorPolygon(center, Number(ns.angle) || 0, 22.5, 520, 1)[1]; // 弧上一点放标签
        labels.push({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [at[1], at[0]] },
          properties: { label: String(ns.star ?? ''), color: nineStarColor(ns.luck) },
        });
      }
      map.addSource(sectorSource, { type: 'geojson', data: { type: 'FeatureCollection', features: polys } });
      map.addLayer({
        id: sectorLayer, type: 'fill', source: sectorSource,
        paint: { 'fill-color': ['get', 'color'], 'fill-opacity': 0.10 },
      });
      map.addSource(labelSource, { type: 'geojson', data: { type: 'FeatureCollection', features: labels } });
      map.addLayer({
        id: labelLayer, type: 'symbol', source: labelSource,
        layout: { 'text-field': ['get', 'label'], 'text-size': 10, 'text-allow-overlap': true },
        paint: { 'text-color': ['get', 'color'], 'text-halo-color': 'rgba(0,0,0,0.7)', 'text-halo-width': 1.2 },
      });
    }

    // ── 黄泉方位：一条线 + 标签（2D 是 350m 扇形，这里用线表达"忌方"）──
    if (huangQuan && typeof huangQuan.angle === 'number') {
      const end = offsetLatLng(center, huangQuan.angle, 500);
      map.addSource(hqSource, {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: [{
            type: 'Feature',
            geometry: { type: 'LineString', coordinates: [[center[1], center[0]], [end[1], end[0]]] },
            properties: { label: `⚠ 黄泉(${huangQuan.forbidden}方)` },
          }],
        },
      });
      map.addLayer({
        id: hqLayer, type: 'line', source: hqSource,
        paint: { 'line-color': '#FF0000', 'line-width': 2, 'line-dasharray': [5, 5], 'line-opacity': 0.7 },
      });
    }
    mark('drawn');
  }, [nineStarData, huangQuan, xuePoints, activeXueIndex, mapLoaded, layers, styleTick]);

  // ===== 图层显隐切换 =====
  useEffect(() => {
    if (!mapInstance.current || !mapLoaded) return;
    const map = mapInstance.current;

    const layerMapping: Record<string, string[]> = {
      '龙脉': ['dragon-veins-layer', 'dragon-veins-layer-main', 'dragon-veins-labels', 'dragon-veins-layer-glow', 'dragon-veins-tips', 'dragon-veins-layer-continuation'],
      '穴位': ['xue-3d-layer', 'xue-3d-layer-base', 'xue-3d-labels', 'xue-poly-3d-layer', 'xue-connections-layer'],
      '四象': ['four-symbols-layer'],
      '水法': ['water-features-layer'],
      '朝案山': ['mountain-markers-layer'],
      '禄马贵人': ['lumaguiren-layer'],
      // B4781：九星扇形 / 黄泉与 2D 同组开关（「黄泉九星」）
      '黄泉九星': ['ninestar-sectors-layer', 'ninestar-labels-layer', 'huangquan-layer'],
    };

    Object.entries(layerMapping).forEach(([layerName, mapLayers]) => {
      const visible = layers[layerName] !== false;
      mapLayers.forEach(mlId => {
        if (map.getLayer(mlId)) {
          map.setLayoutProperty(mlId, 'visibility', visible ? 'visible' : 'none');
        }
      });
    });

    // 穴位通过 markers 控制
    markersRef.current.forEach(m => {
      m.getElement().style.display = layers['穴位'] !== false ? '' : 'none';
    });
  }, [layers, mapLoaded]);

  return (
    <div
      ref={mapContainer}
      style={{
        width,
        height,
        borderRadius: '8px',
        overflow: 'hidden',
        // 天蓝渐变背景：确保瓦片加载前/失败时也不显示黑屏
        background: 'linear-gradient(180deg, #87CEEB 0%, #E0F6FF 60%, #B0E0E6 100%)',
        position: 'relative',
      }}
    >
      {/* MapLibre CSS 通过动态 import 加载，这里提供内联样式作为后备 */}
      <style>{`
        .maplibregl-map { font-family: inherit; }
        .maplibregl-popup-content {
          background: rgba(15, 23, 42, 0.95);
          color: #e2e8f0;
          border: 1px solid rgba(42, 42, 78, 0.6);
          border-radius: 8px;
          padding: 8px 12px;
          font-size: 12px;
          box-shadow: 0 4px 12px rgba(0,0,0,0.5);
        }
        .maplibregl-popup-tip { border-top-color: rgba(15, 23, 42, 0.95); }
        .maplibregl-ctrl-group { background: rgba(15, 23, 42, 0.85); border: 1px solid rgba(42,42,78,0.6); border-radius: 8px; }
        .maplibregl-ctrl-group button { background-color: transparent; color: #e2e8f0; }
        .maplibregl-ctrl-group button:hover { background-color: rgba(245,158,11,0.2); }
        @keyframes terrain3d-spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
      `}</style>

      {/* 加载提示 */}
      {!maplibreReady && (
        <div style={{
          position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: '#0a0a1a', color: '#94a3b8', fontSize: 12, zIndex: 10,
        }}>
          3D 地图引擎加载中...
        </div>
      )}
      {maplibreReady && !mapLoaded && (
        <div style={{
          position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: 'rgba(135, 206, 235, 0.35)', color: '#1e3a5f', fontSize: 13, fontWeight: 500, zIndex: 10,
        }}>
          <div style={{ textAlign: 'center' }}>
            <div style={{
              width: 32, height: 32, margin: '0 auto 10px',
              border: '3px solid rgba(30,58,95,0.2)', borderTop: '3px solid #1e3a5f', borderRadius: '50%',
              animation: 'terrain3d-spin 1s linear infinite',
            }} />
            <div>地图加载中...</div>
            <div style={{ fontSize: 10, color: '#4a6b8a', marginTop: 4 }}>正在加载 DEM 高程数据</div>
          </div>
        </div>
      )}

      {/* 3D 模式操作提示 */}
      {mapLoaded && (
        <div style={{
          position: 'absolute', bottom: 8, left: 8, padding: '4px 10px',
          background: 'rgba(10,10,26,0.8)', borderRadius: 6, border: '1px solid rgba(42,42,78,0.5)',
          color: '#94a3b8', fontSize: 9, zIndex: 5, pointerEvents: 'none',
        }}>
          🖱️ 拖拽旋转 · 滚轮缩放 · Ctrl+拖拽倾斜 · 点击选点
        </div>
      )}

      {/* 2D/3D 视图切换按钮 */}
      {mapLoaded && (
        <div style={{
          position: 'absolute', top: 8, right: 48, display: 'flex', gap: 4, zIndex: 10,
        }}>
          <button
            onClick={() => {
              // B3.2：WebGL 不可用时禁止切 3D（防 MapLibre 3D 黑屏）
              if (!webglOk) return;
              const newMode = !is3D;
              setIs3D(newMode);
              onViewModeChange?.(newMode ? '3d' : '2d');
            }}
            style={{
              padding: '4px 12px', borderRadius: 6, cursor: webglOk ? 'pointer' : 'not-allowed',
              background: is3D ? 'rgba(245,158,11,0.25)' : 'rgba(15,23,42,0.85)',
              border: is3D ? '1px solid rgba(245,158,11,0.4)' : '1px solid rgba(42,42,78,0.6)',
              color: is3D ? '#fbbf24' : '#94a3b8', fontSize: 11, fontWeight: 600,
              transition: 'all 0.2s',
            }}
          >
            {is3D ? '🌐 3D' : '🗺️ 2D'}
          </button>
        </div>
      )}

      {/* B3.2：WebGL 不可用降级提示（3D 地形/倾斜视角不可用，自动回退 2D） */}
      {!webglOk && mapLoaded && (
        <div style={{
          position: 'absolute', top: 44, right: 8, zIndex: 10,
          padding: '4px 10px', borderRadius: 6,
          background: 'rgba(120,53,15,0.9)', border: '1px solid rgba(245,158,11,0.5)',
          color: '#fcd34d', fontSize: 10, pointerEvents: 'none',
        }}>
          ⚠ WebGL 不可用，已降级 2D 视图
        </div>
      )}

      {/* B3.2：瓦片源失败已切换备用底图（统一网络异常提示） */}
      {tileFallback && (
        <NetworkNotice
          message="网络异常：OSM 瓦片不可用，已自动切换备用底图"
          className="top-2 left-2"
        />
      )}

      {/* 重置视角按钮 */}
      {mapLoaded && (
        <button
          onClick={() => {
            if (mapInstance.current) {
              try {
                mapInstance.current.easeTo({
                  center: [center[1], center[0]],
                  zoom: zoom,
                  pitch: is3D ? 60 : 0,
                  bearing: facing ? -facing : 0,
                  duration: 800,
                });
              } catch {
                // easeTo 失败不阻塞
              }
            }
          }}
          title="重置视角"
          style={{
            position: 'absolute', top: 8, right: 8, zIndex: 10,
            padding: '4px 8px', borderRadius: 6, cursor: 'pointer',
            background: 'rgba(15,23,42,0.85)', border: '1px solid rgba(42,42,78,0.6)',
            color: '#94a3b8', fontSize: 11,
            transition: 'all 0.2s',
          }}
        >
          🧭
        </button>
      )}

      {/* 龙脉飞行巡览解说（V2.2，阴宅模式且有主龙脉时可用） */}
      {mapLoaded && mode === 'yin' && (
        <DragonFlythrough
          map={mapInstance.current}
          dragonVein={dragonVeins.find(v => v.level === 'main') ?? dragonVeins[0] ?? null}
          dragonFeatures={dragonFeatures ?? null}
          xuePoint={xuePoints[activeXueIndex]?.coordinates ?? selectedPoint ?? null}
        />
      )}

      {/* 地图图例 */}
      <div style={{ position: 'absolute', bottom: 12, right: 12, zIndex: 100, background: 'rgba(15,23,42,0.9)', borderRadius: 8, padding: '8px 10px', border: '1px solid rgba(42,42,78,0.6)', backdropFilter: 'blur(4px)', fontSize: 10 }}>
        <div style={{ fontWeight: 'bold', color: '#94a3b8', marginBottom: 4 }}>图例</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 2 }}><div style={{ width: 12, height: 3, background: '#ef4444', borderRadius: 2 }} /><span style={{ color: '#cbd5e1' }}>主龙脉</span></div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 2 }}><div style={{ width: 12, height: 3, background: '#f97316', borderRadius: 2 }} /><span style={{ color: '#cbd5e1' }}>支龙脉</span></div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 2 }}><div style={{ width: 8, height: 8, background: '#22c55e', borderRadius: '50%' }} /><span style={{ color: '#cbd5e1' }}>穴位</span></div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 2 }}><div style={{ width: 12, height: 3, background: '#3b82f6', borderRadius: 2 }} /><span style={{ color: '#cbd5e1' }}>河流/水系</span></div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 2 }}><div style={{ width: 12, height: 3, background: '#6b7280', borderRadius: 2 }} /><span style={{ color: '#cbd5e1' }}>道路</span></div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 2 }}><div style={{ width: 8, height: 8, background: '#06b6d4', borderRadius: 2 }} /><span style={{ color: '#cbd5e1' }}>湖泊</span></div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 2 }}><div style={{ width: 10, height: 10, background: '#4CAF50', borderRadius: 2 }} /><span style={{ color: '#cbd5e1' }}>青龙</span></div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 2 }}><div style={{ width: 10, height: 10, background: '#FFD700', borderRadius: 2 }} /><span style={{ color: '#cbd5e1' }}>白虎</span></div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 2 }}><div style={{ width: 10, height: 10, background: '#F44336', borderRadius: 2 }} /><span style={{ color: '#cbd5e1' }}>朱雀</span></div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 2 }}><div style={{ width: 10, height: 10, background: '#2196F3', borderRadius: 2 }} /><span style={{ color: '#cbd5e1' }}>玄武</span></div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 2 }}><div style={{ width: 8, height: 8, background: '#fbbf24', borderRadius: '50%' }} /><span style={{ color: '#cbd5e1' }}>禄神</span></div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 2 }}><div style={{ width: 8, height: 8, background: '#f97316', borderRadius: '50%' }} /><span style={{ color: '#cbd5e1' }}>驿马</span></div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}><div style={{ width: 8, height: 8, background: '#a78bfa', borderRadius: '50%' }} /><span style={{ color: '#cbd5e1' }}>贵人</span></div>
      </div>
    </div>
  );
}
