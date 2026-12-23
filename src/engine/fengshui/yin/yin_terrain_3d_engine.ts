/**
 * 阴宅寻龙点穴 3D 数字孪生引擎
 *
 * 基于 Three.js 实现户外地形风水 3D 可视化：
 * 1. DEM 高程 → 3D 地形网格（顶点着色 = 高程渐变）
 * 2. 龙脉路径 → 3D 管状几何体沿地形起伏
 * 3. 穴位标记 → 3D 锥形/柱体（高度 = 评分）
 * 4. 四象方位 → 3D 方向箭头/扇面
 * 5. 水系 → 动画流动面片
 * 6. 罗盘叠加 → 24山透明圆环
 * 7. 龙气粒子 → 沿龙脉流动的 Points 动画
 * 8. OrbitControls + 视角预设
 *
 * 架构位置：src/engine/fengshui/yin/yin_terrain_3d_engine.ts
 */

// @ts-ignore
import type { RidgeValleyLine } from './ridge_valley_lines';
import type { OrthoImage } from './ortho_texture';
import { orthoRgbaToCanvas } from './ortho_texture';
import * as THREE from 'three';
// @ts-ignore
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls';
import type { DEMGrid } from './terrain';
import { polylineBearingLabel } from '../geo_bearing_label';
import {
  traceFlowPath, traceWindProfileDeflected, gridToLngLatSimple, computeFlowDirectionField, computeWindExposure, D8_DC, D8_DR,
  type WaterGateEstimate,
  type RainfallRunoffResult, type DepressionResult, type WindFieldResult,
  estimateBasinFillTimes,
} from './hydrology_flow';
// B4337：nullschool 式流动尾迹（纯数学层，便于锁/单测）
import { createFlowTrails, stepFlowTrails, flowTrailScale, xingjiaRingSpecs, type FlowTrailState } from './flow_trails.ts';
import { degreeToMountain, sampleElevationAt, getElevation } from './terrain';
// B3630：卫星贴图配准（Mercator→纬度线性切条）+ 有界并发/缓存加载
import { TILE_PX, buildSatellitePlan, satellitePlanSignature, computeSatelliteUvRect } from './satellite_layout';
import { frameDelayMs } from './render_throttle';
import { createSingleFlight } from '../../../utils/single_flight';
import { loadTilesBounded, SatelliteTileCache, DEFAULT_TILE_CONCURRENCY, DEFAULT_TILE_TIMEOUT_MS } from './satellite_tiles';
import { densifyPathForDem, densifyPathForDemDetailed } from './path_densify';
import { snapPathToValley, meanElevationPercentile } from './water_valley_snap';
import { extractDEMStreams, extractDEMStreamsCached, streamsToGeoJSON } from './dem_stream_extraction'; // B1343：OSM 缺数据 → DEM 水文提取兑底；B1346：缓存+GeoJSON 导出
import type { DragonVein, XuePoint, FourSymbols, WaterFeature, SymbolFeature, DragonVeinFeatures } from '../types';
import type { WrappingRidgesResult } from './dragon_vein_trace'; // B1429：缠护脊线 3D 可视化
import { logger } from '../../../utils/logger';
import { perfTrace } from '../../../utils/perf_trace';
import { veinRenderStyle } from './dragon_vein';
import { renderLuopan, LUOPAN_THEME_DEFAULT, type LuopanTheme } from '../../../components/visualizations/luopan_canvas_core';
// G62：3D 罗盘层数截取（2D/3D 同源 33 层数据）
import { LUOPAN_33_LAYERS, type LuopanLayer } from '../luopan_data';
// 发布架构（客户端零直连）：卫星贴图瓦片默认经服务端代理 /api/tiles/satellite，
// 仅构建期关闭代理（TILE_PROXY_ENABLED=false）时才允许直连 Esri
import { TILE_PROXY_ENABLED } from '../../../utils/tile_fallback';

/** 祖山链节点（祖山/少祖山/父山） */
export interface AncestorChainNode {
  type: string;
  position: { lat: number; lng: number };
  elevation: number;
  distance: number;
}

/** 案山/朝山标记 */
export interface LandmarkMountain {
  position: [number, number];
  name?: string;
  height?: number;
  distance?: number;
}

/** 水口信息 */
export interface WaterGateInfo {
  position: [number, number];
  isLocked: boolean;
}

// ═══════════════════════════════════════
// 类型定义
// ═══════════════════════════════════════

/**
 * B3802：**"有数据却没画出来"的检测（纯函数，导出供单测）**。
 *
 * 只用"这一层本来有没有数据"（配置里有）对比"画出来几个对象"，不猜、不看 fps。
 * B3799 的教训：`depressions` 有 24 个柱子对象 ⇒ 对象数看起来正常，但水面格是 0，
 * 所以"对象数>0"只能证明**这层有东西**，不能证明**该画的东西画出来了**；
 * 这里先用它能抓的那一类（整层为空），更细的（层内某项为 0）由各层的计数器负责（如 `depressionWaterQuads`）。
 */
export function computeEmptyIntended(
  config: {
    depressions?: { basins?: unknown[] };
    waterFeatures?: unknown[];
    osmRoads?: unknown[];
    ridgeValleyLines?: { ridges?: unknown[]; valleys?: unknown[] } | null;
    hydrologyFlow?: unknown;
  },
  layerObjects: Record<string, number>,
): string[] {
  const intended: Array<[string, boolean]> = [
    ['depressions', (config.depressions?.basins?.length ?? 0) > 0],
    ['water', (config.waterFeatures?.length ?? 0) > 0],
    ['roads', (config.osmRoads?.length ?? 0) > 0],
    ['ridgeValley', ((config.ridgeValleyLines?.ridges?.length ?? 0) + (config.ridgeValleyLines?.valleys?.length ?? 0)) > 0],
    ['hydrology', !!config.hydrologyFlow],
  ];
  return intended
    .filter(([name, hasData]) => hasData && (layerObjects[name] ?? 0) === 0)
    .map(([name]) => name);
}

/**
 * B3803：**层内为零**的检测（纯函数，导出供单测）——B3802 只能抓"整层为空"。
 *
 * 判据同样是"输入 > 0 但产出 = 0"：
 *  - `water.osm`：OSM 水体输入 > 0，但合批后一个 Mesh 都没有；
 *  - `roads.trails`：山路输入 > 0，但画出 0 条；
 *  - `ridgeValley.ridges` / `.valleys`：脊/谷输入 > 0，但画出 0 条。
 * 返回 `['water.osm', …]`，顺序固定。
 */
export function computeSubEmpty(counters: Record<string, number>): string[] {
  const checks: Array<[string, number | undefined, number | undefined]> = [
    ['water.osm', counters.waterOsmBodies, counters.waterOsmBatchMeshes],
    ['roads.trails', counters.roadsTrailIn, counters.roadsTrailKept],
    ['ridgeValley.ridges', counters.ridgeValleyRidgesIn, counters.ridgeValleyRidges],
    ['ridgeValley.valleys', counters.ridgeValleyValleysIn, counters.ridgeValleyValleys],
    // B3804：水文（有种子却没画出路径）与地标（有输入却没画出对象）
    ['hydrology.paths', counters.hydrologySeeds, counters.hydrologyRibbons],
    ['landmarks', counters.landmarksInputs, counters.landmarksDrawn],
    /**
     * B3811：**洼地水面**单独一条——B3799 的现场是"柱子 24 个（整层对象数不为 0）+ 水面格 0"，
     * 只靠 `emptyIntended`（看整层对象数）**抓不到**。这正是"输入 > 0 但产出 = 0"的典型：
     * 有 24 个盆地输入，却没有一个水面 Mesh 画出来。
     */
    ['depressions.water', counters.depressionBasinsIn, counters.depressionWaterMeshes],
    // B4027：浮层咨询标注（有输入却没画出对象 ⇒ 3D 里看不到那 4 个古籍判据）
    ['advisory.marks', counters.advisoryMarksInput, counters.advisoryMarksDrawn],
    /**
     * B4503：**桥 / 铁路 / 塔**——用户直报"3D 上的线不完整"。
     * 之前这三类各 `.slice(0,20|30)` 静默截断、且**没有输入/产出计数**，
     * 所以"报告 40 座桥、屏幕上 20 条"这件事在任何自证面里都看不见。
     */
    ['roads.bridges', counters.osmBridgesIn, counters.osmBridgesDrawn],
    ['roads.railways', counters.osmRailwaysIn, counters.osmRailwaysDrawn],
    ['roads.towers', counters.osmTowersIn, counters.roadsTowerMeshes],
    // B4513：高建筑（有输入却 0 个盒体 ⇒ 3D 里看不到这批人工地物）
    ['roads.buildings', counters.osmBuildingsIn, counters.osmBuildingsDrawn],
  ];
  return checks
    .filter(([, input, output]) => (input ?? 0) > 0 && (output ?? 0) === 0)
    .map(([name]) => name);
}

/**
 * B3805：**通用**合批段二分（道路/水面等任何"合批但要按命中还原原对象"的场景都用它）。
 * 段表需按 `faceStart` 升序、互不重叠；命中不到（越界/空洞/NaN）返回 null。
 */
export function findBatchSegment<T extends { faceStart: number; faceEnd: number }>(
  segments: ReadonlyArray<T>,
  faceIndex: number,
): T | null {
  if (!Array.isArray(segments) || segments.length === 0) return null;
  if (!Number.isFinite(faceIndex) || faceIndex < 0) return null;
  const face = Math.floor(faceIndex);
  let lo = 0;
  let hi = segments.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const seg = segments[mid];
    if (face < seg.faceStart) hi = mid - 1;
    else if (face > seg.faceEnd) lo = mid + 1;
    else return seg;
  }
  return null;
}

/** B3796：合批水面的三角形段（`faceStart..faceEnd` 闭区间 + 原始 data） */
export interface DepressionSegment {
  faceStart: number;
  faceEnd: number;
  data: Record<string, unknown>;
}

/**
 * B3796：按 `faceIndex` 在段表里**二分**找到所属盆地（纯函数，导出供单测）。
 *
 * 段表按 `faceStart` 升序且互不重叠（构建时顺序累加）；命中不到（越界/空洞/非整数）返回 null。
 * 这是"合批但不丢拾取"的关键一步：射线只告诉我们是第几个三角形，段表把它翻回盆地数据。
 */
export function findDepressionSegment(
  segments: ReadonlyArray<DepressionSegment>,
  faceIndex: number,
): DepressionSegment | null {
  // B3805：与道路共用同一套二分（两套实现会漂移）
  return findBatchSegment(segments, faceIndex);
}

/**
 * B3788：缺块矩形 → 细分网格（纯函数版本，导出供单测；与 `YinTerrain3DEngine.coverageGapCells` 同源逻辑）。
 * 返回每个格子的四角 `[lat,lng]`（`c00,c10,c11,c01`）；越界/退化矩形丢弃。
 */
export function coverageGapCellsPure(
  rects: number[][],
  bbox: [number, number, number, number],
  subdiv = 6,
): Array<Array<[number, number]>> {
  const [w, s, e, n] = bbox;
  const dW = e - w, dN = n - s;
  if (!(dW > 0) || !(dN > 0)) return [];
  const N = Math.max(1, Math.min(16, Math.floor(subdiv)));
  const cells: Array<Array<[number, number]>> = [];
  for (const r of rects) {
    if (!Array.isArray(r) || r.length < 4) continue;
    const u0 = Math.max(0, Math.min(1, Number(r[0])));
    const v0 = Math.max(0, Math.min(1, Number(r[1])));
    const u1 = Math.max(0, Math.min(1, Number(r[2])));
    const v1 = Math.max(0, Math.min(1, Number(r[3])));
    if (!(u1 > u0) || !(v1 > v0)) continue;
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < N; j++) {
        const ua = u0 + (u1 - u0) * (i / N), ub = u0 + (u1 - u0) * ((i + 1) / N);
        const va = v0 + (v1 - v0) * (j / N), vb = v0 + (v1 - v0) * ((j + 1) / N);
        const lngA = w + ua * dW, lngB = w + ub * dW;
        const latA = s + va * dN, latB = s + vb * dN;
        cells.push([[latA, lngA], [latA, lngB], [latB, lngB], [latB, lngA]]);
      }
    }
  }
  return cells;
}

export interface YinTerrain3DConfig {
  containerId: string;
  dem: DEMGrid;
  dragonVeins?: DragonVein[];
  xuePoints?: XuePoint[];
  fourSymbols?: FourSymbols;
  waterFeatures?: WaterFeature[];
  facing?: number;           // 朝向度数
  activeXueIndex?: number;
  /** 地形垂直夸张倍数；缺省按地形起伏度自适应（平原1.0/山地2.0，见 adaptiveExaggeration） */
  exaggeration?: number;
  /**
   * B4639 —— **淡化陡坡水文水带**（默认 **关**，行为与现在完全一致）。
   * 由面板复选框控制；开启后斜率 >1 的段单独成桶、透明度减半（不改数据、不改其它层）。
   */
  hydrologySteepFade?: boolean;
  /** B1342：动画速度总控（spec⑤：全局流速倍率 0.2~2.0，UI 滑条直调；默认 1） */
  flowSpeedScale?: number;
  /** B1570：逐图层动画速度倍率（规格⑤；与全局 flowSpeedScale 叠乘，缺省 1） */
  layerSpeeds?: { water?: number; qi?: number; wind?: number; dragon?: number };
  /** 地形水平缩放(m→场景单位) 默认0.01 */
  terrainScale?: number;
  /** 祖山链（祖山/少祖山/父山） */
  ancestorChain?: AncestorChainNode[];
  /** 案山 */
  tableMountain?: LandmarkMountain;
  /** 朝山 */
  facingMountain?: LandmarkMountain;
  /** 乐山（穴后辅弼峰，阶段五批3 补齐） */
  leShan?: LandmarkMountain;
  /** 鬼山（穴后托护砂） */
  guiShan?: LandmarkMountain;
  /** 禽星（水口镇砂，R15-T1.7 产出链） */
  qinXing?: LandmarkMountain;
  /** 三层山层标注（近/中/远） */
  mountainLayers?: { type: 'near' | 'mid' | 'far'; name: string; distance: number; position: [number, number] }[];
  /** B4735：朝案分层的判定依据（三档全空时 3D 也要能写出"为什么没有"，与 2D B4730 对齐） */
  mountainLayersBasis?: { facingDeg?: number; fanDeg?: number; missingTypes?: string[] } | null;
  /**
   * B4027 — **浮层咨询标注**（advisory-only，不参与评分）。
   *
   * 由来：B4019/B4020/B4022 把四个古籍判据接进了报告与 **2D 面板**，但 3D 是主视图 ——
   * 用户在 3D 里看不到「水交则龙止 / 两水夹一脊 / 平中一突 / 平洋忌避」。
   * 「进了 details」≠「用户看得见」（B3856/B4019 教训），所以 3D 也要画。
   *
   * 只接受**已算好的坐标**（不带判据逻辑）：引擎不做判断，只负责摆点与标签，
   * 避免"两处各算一遍"（B3848/B3951 同族）。
   */
  advisoryMarks?: {
    /** 水交则龙止：交汇结穴候选（`details.waterConfluenceXue.points[].position`） */
    waterConfluence?: { position: [number, number]; score?: number }[];
    /** 两水夹一脊：脊线候选（`details.twoWatersEmbrace.items[].ridgePath`） */
    twoWatersRidge?: [number, number][][];
    /** 平中一突：平地微隆（`details.flatlandMound.points[].position`） */
    flatlandMound?: { position: [number, number]; prominence?: number }[];
  };
  /** 明堂中心（缺省时取穴前朝向方向） */
  mingTangCenter?: [number, number];
  /** 明堂面积 m² */
  mingTangArea?: number;
  /** 水口 */
  waterGate?: WaterGateInfo;
  /** 寻龙要素（过峡/束气/入首/护砂/帐，穴前唇按朝向推算）——landmarks 图层渲染 */
  dragonFeatures?: DragonVeinFeatures;
  /**
   * B1026：DEM 水文分析结果（`simulateRainfallRunoff` 产出）。提供后启用 hydrology 图层：
   * 按流量分级取若干主径流路径，沿路径做**流向水滴动画**（水往哪流一目了然）。
   * 未提供时该图层为空（不自动重算，避免大网格在主线程重复计算）。
   */
  /** B4717：开帐点（来自 `details.dragonClassification.kaizhang[].position`）——
   *  `dragonFeatures.curtainSpread` 8/8 恒空时用它画「开帐」环（面板同源）。 */
  kaizhangPoints?: Array<[number, number]>;

  /** B1050：DEM 山脊/山谷骨架线（`extractRidgeValleyLines` 产出）。提供后启用 ridgeValley 图层。 */
  ridgeValleyLines?: { ridges: RidgeValleyLine[]; valleys: RidgeValleyLine[] } | null;
  /** B1429：缠护脊线（`extractWrappingRidges` 产出）。提供后在 dragonVeins 组内叠加缠护脊 ribbon（随「龙脉」图例开关，advisory-only 不评分） */
  wrappingRidges?: WrappingRidgesResult | null;
  hydrologyFlow?: RainfallRunoffResult;
  /** B1027：洼地分析结果（`detectDepressions` 产出）。提供后启用 depressions 图层（溢流水位面） */
  /**
   * B1156：本地无人机正射影像（parseOrthoGeoTiff 解析结果，用户 File 本地导入）。
   * 提供后 buildSatelliteTexture 短路改用正射贴图（同一 bbox→UV 线性映射显示面），
   * 卫星瓦片链不动；mPerPx/degraded 由 UI 角标诚实展示。
   */
  customOrtho?: OrthoImage;
  depressions?: DepressionResult;
  /** B1027：地形风场结果（`computeWindExposure` 产出）。提供后启用 windField 图层（流线 + 流动粒子） */
  windField?: WindFieldResult;
  /** B1031：DEM 汇流**水口**估值（`estimateWaterGateFromRunoff` 产出）。提供后在水口处标注 */
  waterGateEstimate?: WaterGateEstimate | null;
  /**
   * B1036：**形法标注**（龙水交会 / 峡中水法等）——统一以文本 sprite 挂在 3D 场景上，
   * 便于把「关系判读」从面板同步到空间直观位置。
   */
  fengshuiAnnotations?: Array<{ pos: [number, number]; text: string; tone?: 'good' | 'caution' | 'bad' | 'neutral'; detail?: string }>;
  /** B1032：水口**双口径互参**文案（`crossCheckWaterGate` 产出），附于水口标签 */
  waterGateCrossNote?: string;
  /** B1027：风场流线条数上限（默认 12） */
  windStreamlineCount?: number;
  /** 水文动画最多路径条数（默认 24，含分级排序取流量最大者） */
  hydrologyMaxPaths?: number;
  /** 龙脉线宽全局比例因子（默认 1.0，调小可让线更细更亮眼） */
  dragonLineScale?: number;
  /** 主脉基础半径 默认 0.25 */
  mainVeinMinRadius?: number;
  /** 支脉基础半径 默认 0.12 */
  branchVeinMinRadius?: number;
  /** 砂脉基础半径 默认 0.06 */
  sandVeinMinRadius?: number;
  /** 同屏最大龙脉数量（防卡死） 默认 30 */
  maxVisibleVeins?: number;
  /** 高质量模式：开启阴影(2048)与全特效；默认 false（无影半球光+平行光，按需渲染静止 0 GPU） */
  highQuality?: boolean;
  /** 穴场吉凶热力网格（xue_heatmap 产物，贴地 Canvas 纹理叠加地形） */
  xueHeatmap?: XueHeatmapLike;
  /** R4：OSM 水体折线几何（贴地蓝色缎带，并入 water 图层） */
  osmWaterBodies?: GeoPolylineFeature[];
  /** R4：OSM 道路折线几何（灰色贴地缎带，独立 roads 图层） */
  osmRoads?: GeoPolylineFeature[];
  /**
   * B4513 —— **高建筑（人工地物）**：报告 `details.osmBuildings`（`OSMBuilding[]`）此前只在 2D 清单里，
   * **3D 一块都没画**（用户反馈"3D 上元素不完整"）。这里按中心点画**盒体**（高度按 OSM 实测/推算，
   * 缺省取层级估值），进 roads 图层（与桥/塔/铁路同类，随道路开关）。
   */
  osmBuildings?: Array<{ name?: string; height?: number | null; distance?: number; center?: [number, number]; buildingType?: string }>;
  /** B1573：OSM 桥/塔/铁路（寻龙点穴优化 3.1 抓取后此前零消费 → 3D 落图：塔=红色警示柱+标注（尖射/逼压/电磁煞源）、桥=青色跨线+标注、铁路=深灰虚线（重罚路） */
  osmStructures?: {
    bridges?: Array<{ name: string; bridgeType: 'road' | 'rail'; distance: number; coordinates: [number, number][] }>;
    towers?: Array<{ name: string; towerType: string; distance: number; position: [number, number] }>;
    railways?: Array<{ name: string; railType: string; distance: number; coordinates: [number, number][] }>;
  };
  /** R4：R2a 手动外环境特征同步入 3D（山体轮廓/煞位锥体/高楼盒体等） */
  envFeatures?: EnvFeature3DLike[];
  /**
   * B4372 —— **形家要素**（穴星/蝉翼砂/球檐…，来自 `details.xingjiaElements`）。
   * 此前该图层只有类型和开关、**引擎里 0 处写入** ⇒ 打开也看不到东西（"假开关"）。
   * 现在按 `geometry{lat,lng,radiusKm}` 画成贴地圆环 + 类型色，分数进 `layerCounters.xingjiaDrawn`。
   */
  xingjiaElements?: Array<{
    id?: string; type?: string; label?: string; score?: number;
    geometry?: { lat: number; lng: number; radiusKm?: number };
  }>;
  /** R6-1：卫星影像贴图（ArcGIS World Imagery → CanvasTexture → 地形 mesh map） */
  satelliteOverlay?: boolean;
  /**
   * B3630：**影像配准偏移（米）** —— 东 +dx、北 +dy。
   * 用途：卫星源本身的正射/datum 残差（国内影像常见几十米系统偏移）无法用数学消除，
   * 只能人工/自动配准后整体平移贴图；偏移只动影像，不动龙脉与其它矢量（它们的坐标是对的）。
   */
  satelliteOffsetMeters?: { dx: number; dy: number };
  /** R6-1：增强光照（双方向光 + PCFSoft 阴影 2048） */
  enhancedLighting?: boolean;
  /** S13h：寻龙深化要素可见性（key 与 YinToolbar LAYER_GROUPS 寻龙深化组严格同名：
   *  出脉/入首/星峰/龙格/三落/七要/水口砂/官鬼禽曜；缺省 key=可见，false=隐藏） */
  deepMarksLayers?: Record<string, boolean>;
  /** G62：3D 罗盘显示层数（1-33，与 2D luopanLayers 同源；缺省 33 层全显） */
  compassLayers?: number;
  /** G62：3D 罗盘透明度（0-1，与 2D luopanOpacity 同源；缺省 1 不透明） */
  compassOpacity?: number;
  /** G62：3D 罗盘尺寸倍率（相对基准，与 2D luopanSize 同源；缺省 1） */
  compassSizeScale?: number;
  /** G62b：3D 罗盘盘面主题（与 2D 盘色同源；缺省琥珀） */
  compassTheme?: LuopanTheme;
  /**
   * B5634 —— **理气三件套进 3D**（四视图矩阵里 3D 寻龙缺的 3 项）：
   * 砂体朝向 / 禄马贵人 / 黄泉九星（2D 与 3D 地形早就有，3D 寻龙没有 ⇒ 用户"其它视图有、这里没有"）。
   *  - `sandOrientation`：`details.xueSandOrientation`（青龙/白虎 高低对比，无数值坐标 ⇒ 只做穴旁文字）
   *  - `luMaGuiRen`：`{lu:{dir,angle}, ma:{…}, gui:[{dir,angle}]}`（24 山方位 ⇒ 穴心射线 + 标签）
   *  - `huangQuan`：`{forbidden, angle}`（禁向 ⇒ 红色虚线射线）
   */
  sandOrientation?: { qinglong?: { type?: string; delta?: number }; baihu?: { type?: string; delta?: number }; delta?: number } | null;
  luMaGuiRen?: { lu?: { dir?: string; angle?: number }; ma?: { dir?: string; angle?: number }; gui?: Array<{ dir?: string; angle?: number }> } | null;
  huangQuan?: { forbidden?: string; angle?: number } | null;
  /**
   * B5631 —— **标签去重开关**（与 2D `layers['标注去重']` 同源；缺省 true=去重）。
   *
   * 现场（用户反馈"很多阴宅元素不可见"）：2D 工具栏 B4754 早就给了「标签去重」开关
   * （默认开，关掉可看全部标签），但 3D 的 `updateLabelLOD()` **只认去重**，开关读了不用 ——
   * 实测秦始皇陵 18 个标签里 **9 个被近距聚合隐藏**（0.09 NDC），用户关掉去重后 3D 依旧看不见。
   * 现在 false ⇒ 全部标签常显（只保留"距离过远"这一条会随缩放自动恢复的规则？否：也不隐藏，
   * 因为"看全部标签"是显式请求）。
   */
  labelDedupe?: boolean;
}

/** 穴场热力最小契约（对齐 xue_heatmap.XueHeatmapResult，避免跨模块强耦合） */
export interface XueHeatmapLike {
  grid: Float32Array;
  cols: number;
  rows: number;
  bounds: [number, number, number, number];
  min: number;
  max: number;
  validCount: number;
}

/** OSM 折线要素最小契约（对齐 dem_client 的 OSMWaterBody/OSMRoad，避免跨模块强耦合） */
export interface GeoPolylineFeature {
  name?: string;
  type?: string;
  coordinates: [number, number][]; // [lat, lng][]
  /** B1028：OSM highway 原值（道路要素携带；水体/其它折线可缺省） */
  highway?: string;
  /** B1028：是否山路/步道（track|path|footway|steps|bridleway|cycleway） */
  isTrail?: boolean;
  /** B4343：OSM 标注的真实河宽（米）——水体要素携带；道路/其它折线缺省 */
  widthM?: number;
}

/** R2a 手动外环境特征最小契约（对齐 sha_detection.EnvFeature） */
export interface EnvFeature3DLike {
  id: string;
  type: string; // mountain / water / road / reverse_bow / building / sharp_sha / target / energy_boost
  points: [number, number][];
  direction?: number;
  height?: number;
  label?: string;
  enabled: boolean;
}

export type YinLayerType =
  | 'terrain'
  | 'dragonVeins'
  | 'xuePoints'
  | 'fourSymbols'
  | 'water'
  | 'compass'
  | 'compassClassic'
  | 'qiParticles'
  | 'mountains'
  | 'gorges'
  | 'landmarks'
  | 'qiField'
  | 'xueHeatmap'
  | 'roads'
  | 'envFeatures'
  | 'hydrology'  // B1026：DEM 水文动态流向（降雨汇流 + 径流路径动画）
  | 'depressions' // B1027：洼地积水面（溢流水位面 + 洼心标记）
  | 'windField'   // B1027：地形风场流线（迎风加速/背风风影 + 流动粒子）
  | 'rain'       // B1158：雨幕图层（下落雨滴 + 风驱偏斜——雨天情景可视化闭环）
  | 'ridgeValley' // B1050：DEM 山脊/山谷骨架线（龙脉走向对偶校验）
  | 'runoffHeatmap' // B1191：径流汇流热力贴地色带（汇水强度 + 洼地阻挡点橙红标注）
  | 'qiArrows'  // B1199：气场动态箭头场（InstancedMesh 密布地形，沿最陡下降方向循环流动）
  | 'xingjia'  // M2-T2.3 形家要素标注图层
  | 'flowTrails'; // B4337：nullschool 式流动尾迹（水流/风场，1 draw call/条）

// ═══════════════════════════════════════
// 颜色常量
// ═══════════════════════════════════════

/**
 * 龙脉 strength 归一化：兼容 0~100（引擎输出）与 0~1 两种量纲
 * - >1 视为百分制，除以 100 并 clamp 到 [0,1]
 * - undefined 回退 0.5（中等强度）
 */
export function normalizeVeinStrength(s?: number): number {
  if (s === undefined || s === null || Number.isNaN(s)) return 0.5;
  if (s > 1) return Math.min(1, s / 100);
  return Math.max(0, s);
}

/**
 * 龙脉管道距离 LOD（T7.2）：相机距离 → 半径缩放因子。
 * 近距 ≤nearDist → 1.0×（近景半径不变）；远景 ≥farDist → 0.5×（远景半径减半）；
 * 中间距离线性过渡（按距离渐近/渐远渲染半径切换）。输出钳制 [0.5, 1.0]。
 */
export function computeVeinLodScale(dist: number, farDist: number, nearDist = 0): number {
  // 无效区间（farDist ≤ nearDist）：配置退化，保守取最远档 0.5×（避免无限插值）
  if (!isFinite(farDist) || farDist <= nearDist) return 0.5;
  // 距离未知（NaN/Infinity）或已在近距区内：保持原半径（1.0×）
  if (!isFinite(dist) || dist <= nearDist) return 1.0;
  if (dist >= farDist) return 0.5;
  return 1.0 - 0.5 * ((dist - nearDist) / (farDist - nearDist));
}

/**
 * 高程 → 场景 y 映射（补遗 view-test）：归一化到 [0,1] 后按夸张倍数与地形宽度满幅缩放。
 * 无相机/视角入参——俯仰 30°/60°/90° 仅作用于相机矩阵，几何 y 不受视角影响（验收 §11.3）。
 * 分母 max(1, elevMax-elevMin) 防御平坦地形（relief=0 时 y=0）。
 */
export function projectElevationY(
  elev: number, elevMin: number, elevMax: number,
  exaggeration: number, terrainWidth: number,
): number {
  const relief = Math.max(1, elevMax - elevMin);
  return ((elev - elevMin) / relief) * exaggeration * (terrainWidth * 0.15);
}

/**
 * B1436：寻龙视角相机位姿（纯函数，导出供测试锁）。
 * 修复黑屏回归：B1343 把垂直夸张提到 1.8~2.5 后，峰顶场景 Y = exaggeration×0.15W
 * 最高可达 0.375W，而旧相机高度固定 0.4W——相机贴着祖山山脊飞行，视线被山体
 * 表面遮挡（深空黑背景）→ 实机「寻龙」视图黑屏。
 * 现相机高度取 max(0.4W, 峰顶Y + 0.12W)，并逐点 NaN 防御（异常返回 null，
 * 调用方回退 setOverviewCamera，杜绝 NaN 相机矩阵全黑）。
 */
export function dragonTraceCameraPose(
  mainPath: [number, number][],
  project: (lat: number, lng: number) => { x: number; y: number; z: number },
  exaggeration: number,
  terrainWidth: number,
): { camPos: { x: number; y: number; z: number }; target: { x: number; y: number; z: number } } | null {
  if (!Array.isArray(mainPath) || mainPath.length < 2) return null;
  const mid = mainPath[Math.floor(mainPath.length / 2)];
  const s = project(mainPath[0][0], mainPath[0][1]);
  const e = project(mainPath[mainPath.length - 1][0], mainPath[mainPath.length - 1][1]);
  const m = project(mid[0], mid[1]);
  const vals = [s.x, s.y, s.z, e.x, e.y, e.z, m.x, m.y, m.z];
  if (!vals.every(Number.isFinite)) return null;
  const peakSceneY = Math.max(0, exaggeration) * (terrainWidth * 0.15);
  const camY = Math.max(terrainWidth * 0.4, peakSceneY + terrainWidth * 0.12);
  return {
    camPos: { x: s.x, y: camY, z: s.z },
    target: { x: m.x, y: m.y + terrainWidth * 0.01, z: m.z },
  };
}

/**
 * B1515：水系体坐标点归一化（纯函数，导出供测试锁）。
 * OSM 管线 coordinates 约定为 [lat, lng] 元组数组；B1343 DEM 水文兑底链
 * fallbackBodies 却推成了 {lat,lng} 对象数组——buildOsmWaterFlow 内对对象做
 * `const [lat,lng] = raw[i]` 数组解构 → TypeError: object is not iterable →
 * 引擎构造函数中断 → 「寻龙」3D 视图黑屏（OSM 水体缺失区域必现）。
 * 现统一在读取点归一化：双格式均支持，非法点返回 null 跳过。
 */
export function normalizeWaterBodyPoint(p: unknown): [number, number] | null {
  if (Array.isArray(p) && p.length >= 2 && typeof p[0] === 'number' && typeof p[1] === 'number') {
    return [p[0] as number, p[1] as number];
  }
  if (p && typeof p === 'object') {
    const o = p as { lat?: unknown; lng?: unknown; lon?: unknown };
    const lat = o.lat;
    const lng = o.lng ?? o.lon;
    if (typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng)) {
      return [lat, lng];
    }
  }
  return null;
}

/** DEM 高程起伏度（米）：max-min，跳过 NaN/Infinity；无有效数据返回 0 */
export function computeDEMRelief(dem: DEMGrid): number {
  let mn = Infinity, mx = -Infinity;
  for (let i = 0; i < dem.data.length; i++) {
    const v = dem.data[i];
    if (!isNaN(v) && isFinite(v)) {
      if (v < mn) mn = v;
      if (v > mx) mx = v;
    }
  }
  return mn === Infinity ? 0 : mx - mn;
}

/**
 * R4 平原修复：垂直夸张按地形起伏度自适应
 * relief≤30m（平原）→ 1.0（不再把 5m 微起伏拉成山）；30-200m 线性 1.0→2.0；≥200m → 2.0
 */
export function adaptiveExaggeration(relief: number): number {
  // B1244：参考图对标「山脊-山谷立体感明显（垂直夸张 1.5x~2.5x 测试带）」——
  // B1343：用户三轮反馈「夸张滑条仅 0.9x 明显不够，必须 1.8x~2.5x」——下限再提 1.5→1.8、
  // 上限 2.4→2.5（spec 指定带）；qiArrows/水系/道路等贴地图层由 updateTerrain 全量重建链同步贴地（B1229 已保证）。
  if (!isFinite(relief) || relief <= 30) return 1.8;
  if (relief >= 200) return 2.5;
  return 1.8 + (relief - 30) / 170 * 0.7;
}

// ─── 统一地理映射：(lng,lat) ↔ 场景米制坐标（等距圆柱近似，DEM bbox 西南角为原点） ───

// ─── B3304：水系图层尺度治理（实机 20km 祖山场景「蓝色缎带连片盖山」修复） ───

/** 水系缎带宽度上限：物理 250 m，且不超过场景宽 5%（细场景 2km 原值 68m 不受影响） */
export const WATER_RIBBON_MAX_WIDTH_M = 250;
/** 场景宽占比上限（防大场景巨管；与 150m 物理上限取小） */
export const WATER_RIBBON_MAX_SCENE_RATIO = 0.05;

/**
 * 水系缎带最大宽度（场景单位）。sceneWidthUnits = bbox 米宽 × terrainScale。
 * 20km 场景（terrainWidth=200, terrainScale=0.01）：min(250m→2.5u, 10u) = 2.5u（原 6.8u 的 37%，视口约 12px）。
 * 2km 场景（terrainWidth=20）：min(2.5u, 1.0u) = 1.0u ≥ 原值 0.68u → 细场景零变化。
 */
export function waterRibbonMaxWidthUnits(terrainWidth: number, terrainScale: number): number {
  const physical = WATER_RIBBON_MAX_WIDTH_M * Math.max(1e-6, terrainScale);
  const ratioCap = WATER_RIBBON_MAX_SCENE_RATIO * Math.max(1, terrainWidth);
  return Math.min(physical, ratioCap);
}

/**
 * 水系按汇流分级时的有效尺度系数：原 waterScale 与上限折算系数取小。
 * 保分级比例（river 1.7 / canal-lake 1.0 / stream 0.6）不被逐类硬钳破坏。
 */
export function effectiveWaterScale(waterScale: number, maxWidthUnits: number): number {
  return Math.max(1e-6, Math.min(waterScale, maxWidthUnits / 1.7));
}

/** 纬度方向每度米数（WGS84 子午线平均） */
const METERS_PER_DEG_LAT = 110540;
/** 经度方向赤道每度米数 */
const METERS_PER_DEG_LNG = 111320;

/**
 * 地理坐标 → 场景平面坐标（米制×terrainScale）。
 * 单一映射函数：龙脉/穴位/水口/砂/过峡全部经此落位，消除归一化插值偏差。
 * 等距圆柱近似：以 bbox 西南角为原点，x 向东、z 向南（场景 Z 轴朝向观察者，北在 -z）。
 * @returns 场景单位 { x, z }（不含高程）
 */
/**
 * B3742 — **合成画布跨挂载缓存**（用户反馈"3D 卫星视图很慢、缓存效果差"）。
 *
 * 已有缓存只到**瓦片**这一层（内存 LRU + IndexedDB 14 天）。但每次重新打开 3D，
 * 引擎仍要把 12–36 块瓦片重新 `createImageBitmap` 解码 + 逐条 `drawImage` 合成一张
 * 1024²/2048² 画布 —— 实测这一段 0.3–1.5s，且完全没必要（同一地点、同一 zoom 的画布逐字节相同）。
 *
 * 这里缓存**合成结果**（文件名口径 = B3640 的计划签名）。上限 2 张：
 * 2048²×4B ≈ 16MB/张，2 张 ≈ 32MB；超限按最旧淘汰（`Map` 插入序）。
 * 注意：只缓存 canvas，纹理对象仍由各引擎实例自己持有/释放（跨实例共享 GL 纹理不安全）。
 */
const SAT_CANVAS_CACHE_MAX = 2;
const satCanvasCache = new Map<string, HTMLCanvasElement>();

function getCachedSatCanvas(key: string): HTMLCanvasElement | undefined {
  const v = satCanvasCache.get(key);
  if (!v) return undefined;
  satCanvasCache.delete(key);   // 提升为最近使用
  satCanvasCache.set(key, v);
  return v;
}

function putCachedSatCanvas(key: string, canvas: HTMLCanvasElement): void {
  satCanvasCache.delete(key);
  satCanvasCache.set(key, canvas);
  while (satCanvasCache.size > SAT_CANVAS_CACHE_MAX) {
    const oldest = satCanvasCache.keys().next();
    if (oldest.done) break;
    satCanvasCache.delete(oldest.value);
  }
}

/** 测试/诊断：当前合成缓存条目（键 = 贴图计划签名） */
/**
 * 列出 3D 卫星画布缓存的 key。
 *
 * @unwired 已知未接线（B4849）：缓存自证走 `lastSatTileStats` 与日志；枚举 key 仅供人工排查，无读者。
 */
export function listSatCanvasCacheKeys(): string[] {
  return [...satCanvasCache.keys()];
}

export function geoToScene(
  lat: number, lng: number,
  bbox: [number, number, number, number],
  terrainScale: number,
): { x: number; z: number } {
  const [minLng, minLat, , maxLat] = bbox;
  const cosLat = Math.cos(((minLat + maxLat) / 2) * Math.PI / 180);
  const x = (lng - minLng) * METERS_PER_DEG_LNG * cosLat * terrainScale;
  const z = (maxLat - lat) * METERS_PER_DEG_LAT * terrainScale;
  return { x, z };
}

/** geoToScene 逆映射（往返精度测试/拾取反查用） */
export function sceneToGeo(
  x: number, z: number,
  bbox: [number, number, number, number],
  terrainScale: number,
): { lat: number; lng: number } {
  const [minLng, minLat, , maxLat] = bbox;
  const cosLat = Math.cos(((minLat + maxLat) / 2) * Math.PI / 180);
  const lng = minLng + x / (METERS_PER_DEG_LNG * cosLat * terrainScale);
  const lat = maxLat - z / (METERS_PER_DEG_LAT * terrainScale);
  return { lat, lng };
}

/**
 * B3845b：**DEM 内容键**（纯函数，导出供测试）。
 *
 * 为什么不能用引用比较：实测一次 3D 打开里 `YinDerived demGridData 4ms/176x176` 会出现 **两次**——
 * hook 每次都**新建**一个 DEMGrid 对象给引擎，于是 `dem === prevDem` 永远是 false，
 * "DEM 未变就跳过地形重建"这条路一次都没走到（`updateTerrain #2` 仍是 987ms 全量重建）。
 * 改成内容键（尺寸 + bbox + 采样和），局部细节变化也能分辨，且 176×176 采样一次 <1ms。
 */
export function demContentKey(dem: DEMGrid | null | undefined): string {
  if (!dem) return '';
  const data = dem.data ?? [];
  const n = data.length;
  const stride = Math.max(1, Math.floor(n / 512));
  let h = 0;
  for (let i = 0; i < n; i += stride) {
    h = (h * 31 + Math.round((data[i] ?? 0) * 10)) | 0;
  }
  const bbox = (dem.bbox ?? []).map((v) => Number(v).toFixed(4)).join(',');
  return `${dem.width}x${dem.height}|${n}|${bbox}|${h}`;
}

const COLOR = {
  dragonMain: 0xef4444,
  dragonBranch: 0xf59e0b,
  dragonSand: 0x94a3b8,
  xueActive: 0xff2200,
  xueNormal: 0xffd700,
  water: 0x00bfff, // B1569：对齐规格②水系色带 #0099ee-#00bfff（原 0x3b82f6 偏深蓝）
  waterGlow: 0x0099ee, // B1569：同上（原 0x60a5fa）
  qinglong: 0x22c55e,
  baihu: 0xffffff,
  zhuque: 0xef4444,
  xuanwu: 0x1e293b,
  compass: 0xffd700,
  terrain_low: 0x1d7a4f, // B1846：0x2d5016→亮翠绿（用户对标图1/2「明亮青绿地形」）
  terrain_mid: 0xd9a86c, // B1846：0x8b7355→暖沙
  terrain_high: 0xe8836a, // B1846：0xfaf0e6→橙红岩
  terrain_peak: 0xf6d9c2, // B1846：0xffffff→粉白峰
};

// ═══════════════════════════════════════
// 主类
// ═══════════════════════════════════════

export class YinTerrain3DEngine {
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private controls: OrbitControls;
  private animationId = 0;

  private config: Required<YinTerrain3DConfig>;
  private layers: Map<YinLayerType, THREE.Group> = new Map();
  /** S13h：寻龙深化要素子组（key 与 YinToolbar 寻龙深化组同名），挂 landmarks 组内、独立开关控制 */
  private deepMarkGroups: Map<string, THREE.Group> = new Map();

  // 地形相关
  private terrainMesh: THREE.Mesh | null = null;
  /** B3845：上一次真正构建地形用的 DEM（引用比较；同引用 + 夸张不变 ⇒ 跳过地形重建） */
  private lastBuiltDem: DEMGrid | null = null;
  /** B3845b：上一次地形重建时的 DEM **内容键**（引用会变、内容可能不变 —— hook 每次新建对象） */
  private lastBuiltDemKey = '';
  /** B3845：跳过的地形重建次数（自证/回归闸门：>0 说明"更新没有白重建"这条路真的走到过） */
  public terrainSkipCount = 0;
  /** B3846：最近一次 `updateTerrain` 的逐图层耗时（ms；`getLayerStats().buildMs` 透出） */
  private buildMs: Record<string, number> = {};
  /** B3849：某层**内部**分段耗时（如 windField 的 starts/streamlines/markersArrows）——先量再改 */
  private buildSubMs: Record<string, Record<string, number>> = {};
  private subMark(layer: string, part: string, t0: number): void {
    // 惰性初始化：运行时烟雾测试会用"只填部分字段"的实例直接调 build*（B1163 抓到的同一类坑，
    // B3804 的 `layerCounters` 也是这么修的）——这里若直接 `this.buildSubMs[layer]` 会 TypeError。
    const store = (this.buildSubMs ??= {});
    (store[layer] ??= {})[part] = Math.round(performance.now() - t0);
  }
  private terrainWidth = 0;
  private terrainDepth = 0;
  private elevMin = 0;
  private elevMax = 1;
  /** 垂直夸张是否被显式指定/手动覆盖（否则随 DEM 起伏度自适应） */
  private exaggerationManual = false;

  // 动画粒子
  private qiParticles: THREE.Points | null = null;
  private qiPositions: Float32Array | null = null;
  private qiProgress: Float32Array | null = null;
  private qiPaths: THREE.Vector3[][] = [];
  /** B1228：粒子密度/速度调制元数据（与 qiPaths 一一对应） */
  private qiPathMeta: Array<{ level: 'main' | 'branch'; curveLength: number }> = [];
  /** B1228：每条脉的粒子数与起始偏移（qiPaths 索引 → 粒子数组区间） */
  private qiPathCounts: number[] = [];
  private qiPathOffsets: number[] = [];

  // 水流动画
  private waterAnimProgress = 0;

  // 相机飞行动画（flyTo 平滑过渡）
  private camAnim: {
    fromPos: THREE.Vector3; toPos: THREE.Vector3;
    fromTarget: THREE.Vector3; toTarget: THREE.Vector3;
    start: number; duration: number;
  } | null = null;

  // 龙脉追踪动画（从祖山到穴位逐段绘制，途经过峡驻留，结穴后绕穴环视）
  private dragonTrace: {
    tube: THREE.Mesh;           // 主脉管道（drawRange 逐渐展开）
    curve: THREE.CatmullRomCurve3;
    totalIndices: number;
    head: THREE.Mesh;           // 龙头发光球
    label: THREE.Sprite | null; // 龙形态描述标签
    progress: number;           // 0~1
    playing: boolean;
    followCamera: boolean;
    /** 途经驻留点（过峡），按 t 升序 */
    stops: { t: number; pos: THREE.Vector3 }[];
    nextStop: number;
    dwellUntil: number;
    /** trace=行进中；orbit=入首结穴后绕穴 360° 环视收尾 */
    phase: 'trace' | 'orbit';
    orbitStart: number;
    orbitFrom: THREE.Vector3 | null;
    /** 动画期间临时对象（驻留高亮环/摘要标签），停止时统一清理 */
    extras: THREE.Object3D[];
  } | null = null;
  /** 主龙脉曲线（供动画使用） */
  private mainVeinCurve: THREE.CatmullRomCurve3 | null = null;
  /**
   * B4439 —— **绘制自证**：每根龙脉的「渲染曲线 + 报告路径 + bbox/scale」。
   *
   * 由来：`buildVeins` 先把路径 `smoothPathPoints` 再套 CatmullRom（tension 0.35），
   * 拐点处曲线会**鼓出**报告路径之外 —— 但此前没人量过"画出来的线离引擎给的点有多远"。
   * 有了这份记录，`getVeinPathDeviation()` 就能给出逐脉的 max/p95 偏差（米）。
   */
  private veinPathRecords: Array<{
    curve: THREE.CatmullRomCurve3;
    path: Array<[number, number]>;
    level: string;
    name?: string;
  }> = [];
  /** 龙形态分类结果 */
  private dragonForm = '';
  /** 龙脉粗细全局 uniform（setDragonLineScale 直改值，免重建管道） */
  private veinScaleUniform = { value: 1.0 };
  /** 龙脉共享材质（干/支/砂三等级，杜绝逐管 new） */
  private veinMaterials: Partial<Record<'main' | 'branch' | 'sand', THREE.MeshStandardMaterial>> = {};
  /** 过峡场景坐标（InstancedMesh 落图 + 追踪动画驻留点） */
  private gorgePositions: THREE.Vector3[] = [];

  // ─── 性能守护（防卡死） ───
  /** 页面隐藏时暂停渲染 */
  private paused = false;
  private visibilityHandler: (() => void) | null = null;
  /** 按需渲染：帧请求合并标记（静止时 0 rAF） */
  private renderRequested = false;
  /** FPS 滚动采样 → 低帧率自动降级 */
  /** B1342：动画速度总控（spec⑤：全局流速倍率，UI 滑条直调；作用于气场/风场/水文/OSM 水系/龙脉/脊谷全部流动时钟） */
  flowSpeedScale = 1;
  /** B1570：逐图层速度倍率（规格⑤：水流/气场/龙脉/风各别调速，运行时可直调） */
  layerSpeedWater = 1;
  layerSpeedQi = 1;
  layerSpeedWind = 1;
  layerSpeedDragon = 1;
  /** B1570：逐图层独立动画时钟（renderFrame 按各倍率推进，互不干扰） */
  private qiClock = 0;
  private windClock = 0;
  private dragonClock = 0;
  private waterClock = 0;
  /** B1342：总控动画时钟（renderFrame 按 flowSpeedScale 累积，帧率无关；倍率变更不跳变） */
  private animClock = 0;
  private lastFrameTime = 0;
  private fpsAccum = 0;
  private fpsFrames = 0;
  /** 质量级别：2=全特效 1=关阴影 0=最低（半分辨率+跳帧动画） */
  private qualityLevel = 2;
  /**
   * B5645（审计 GPU-04）—— **气粒子的"用户请求"状态**。
   * 原 `applyQualityLevel()` 直接 `qiGroup.visible = level > 0`：
   * 用户关掉粒子后一旦降档再升档，`level > 0` 会把开关**重新打开**；
   * 反过来在 L0 档点"开启"又会被 `level > 0` 立刻关掉（看起来像点了没反应）。
   * ⇒ 可见性 = 用户请求 **且** 画质允许；用户请求单独保存，不被画质档覆盖。
   */
  private qiUserRequested = true;
  /**
   * B5660（复审 VIS-01）—— **用户显式开关**（null=从未手动操作）。
   *
   * 现场：手动打开白箭头（qiArrows）/风场后，`buildFlowTrails` 的 `hideStatic` 会在下一次
   * `updateTerrain` 重建时把它们**再次隐藏**（面板仍显示开启）⇒ "点了又没了"。
   * 现在 hideStatic 只在用户**没有显式开启**时才隐藏；默认行为（null）与旧版完全一致。
   */
  private qiArrowsUserRequested: boolean | null = null;
  private windFieldUserRequested: boolean | null = null;
  private frameSkip = 0;

  // ─── 气场可视化 ───
  private qiFieldMesh: THREE.Mesh | null = null;
  private qiFieldRings: THREE.Mesh[] = [];

  /** B1199：气场箭头场 shader 时间 uniform（renderFrame 推进；null=图层未构建） */
  private qiArrowTime: { value: number } | null = null;
  /** B1200：活跃候选穴红色脉冲环（renderFrame 呼吸缩放；buildXuePoints 重建前清空） */
  private xuePulseRings: THREE.Mesh[] = [];
  /** B1201：主脉飞线扫尾时间 uniform（renderFrame 推进；仅主脉共享材质使用） */
  private veinFlowUniform: { value: number } | null = null;
  /** B1210：支脉/砂脉流动脉冲共享 uniform（弱幅飞线） */
  private veinBranchFlowUniform: { value: number } | null = null;
  /** B1214：脊线分水波前共享 uniform（从脊顶向两端扫出，与 uBranchFlow 同机制） */
  private rvDivideFlowUniform: { value: number } | null = null;
  /** B1214：谷线汇流相位共享 uniform（沿线下坡向汇口推进） */
  private rvValleyFlowUniform: { value: number } | null = null;
  /** B1199：箭头实例数（冒烟锁断言用） */
  qiArrowCount = 0;
  /** B1230：风场青色箭头 shader 时间 uniform（renderFrame 推进；null=未构建） */
  private windArrowTime: { value: number } | null = null;
  /** B1230：风箭头实例数（锁断言用） */
  windArrowCount = 0;

  // ─── 专业罗盘（CanvasTexture 盘面 + 朝向指针，阶段1-9） ───
  private compassDial: {
    canvas: HTMLCanvasElement;
    tex: THREE.CanvasTexture;
    mesh: THREE.Mesh;
    arrow: THREE.Group;
    hiRes: boolean;
  } | null = null;
  private compassLodTick = 0;

  // ─── Sprite 标签防重叠（投影聚合 + 距离 LOD） ───
  private labelSprites: { sprite: THREE.Sprite; priority: number }[] = [];
  private labelLodTick = 0;

  // ─── 龙脉管道距离 LOD（T7.2：远景 0.5× 半径，改写 aRadius attribute 免重建） ───
  private veinLodMeshes: { mesh: THREE.Mesh; baseRadius: number; center: THREE.Vector3 }[] = [];
  private veinLodTick = 0;

  // ─── B1026：DEM 水文动态流向（径流路径 + 沿路径行进的水滴） ───
  /** 径流路径（场景坐标折线 + 累计弧长） */
  private flowPaths: { points: THREE.Vector3[]; cum: number[]; total: number }[] = [];
  /** 流向水滴（沿路径 u∈[0,1] 行进的指示体） */
  /**
   * B3779：**风场粒子从"每颗一个 Mesh"改成 InstancedMesh**（实测 windField 图层 145 个对象）。
   * 水文/径流粒子仍走 `mesh`（它们各自带不同几何/材质与可见性语义），只有风场粒子进 `batch`。
   */
  private flowDroplets: {
    mesh: THREE.Object3D | null;
    batch?: THREE.InstancedMesh;
    index?: number;
    /** B3783：批量成员的单实例缩放（水文水滴按 class/雨强变大变小） */
    scale?: number;
    path: number;
    u: number;
    speedPerSec: number;
    layer: 'hydrology' | 'windField';
  }[] = [];
  /** B1158：雨滴（下落动画态；随水文情景强度/风场矢量联动） */
  /**
   * B3778：**雨幕从"每滴一个 Mesh"改成 InstancedMesh（1 次 draw call）**。
   *
   * 实测（B3778 前，秦始皇陵 3D）：一帧 **829 draw call / 21 fps**，其中
   * `rain 128` 个对象、`windField 145` 个对象——雨滴 60–400 颗、每颗一个共享几何的 Mesh，
   * 每个都算一次调用。三角形只有 41.8 万，**瓶颈依旧是调用次数**（与 B3746 同一结论）。
   * 改为 InstancedMesh：位置仍逐帧按原公式更新，只是写进实例矩阵。
   */
  private rainDrops: { index: number; x0: number; z0: number; t: number; groundY: number; topY: number; fallPerSec: number; driftX: number; driftZ: number }[] = [];
  private rainBatch: THREE.InstancedMesh | null = null;
  private rainMatrix: THREE.Matrix4 | null = null;
  private flowMatrix: THREE.Matrix4 | null = null;
  private windParticleBatch: THREE.InstancedMesh | null = null;
  // ─── B1192：OSM 水系流向动态化（DEM 定向 + 顺流粒子，独立管线防与 hydrology 重建互清） ───
  private osmFlowPaths: { points: THREE.Vector3[]; cum: number[]; total: number }[] = [];
  /**
   * B3746：OSM 顺流粒子改为**一个 InstancedMesh**（1 次 draw call）。
   *
   * 由来（用户反馈"3D 很慢"）：实测一帧 **1,278 次 draw call / 13.6 fps**，其中 water 图层 688 个对象
   * ——绝大多数是"每颗水滴一个 `THREE.Mesh`"（每处水系 2–24 颗，20 处水系 ≈ 480 颗）。
   * 水滴几何/材质完全相同，只有位置不同 → 天生该用实例化。
   */
  private osmFlowDroplets: {
    path: number; u: number; speedPerSec: number;
    direction: 'downhill' | 'undetermined'; name?: string;
  }[] = [];
  private osmFlowBatch: THREE.InstancedMesh | null = null;
  private osmFlowDummy = new THREE.Object3D();
  /** B1158：雨幕上帧时间戳（帧率无关推进） */
  private rainLastMs = 0;
  /** B1158：雨滴共享几何/材质（dispose 时统一释放） */
  private rainDropGeo: THREE.BufferGeometry | null = null;
  private rainDropMat: THREE.Material | null = null;
  /** 上一帧时间（毫秒），供动画增量推进 */
  private flowLastMs = 0;

  constructor(config: YinTerrain3DConfig) {
    this.config = {
      containerId: config.containerId,
      dem: config.dem,
      flowSpeedScale: config.flowSpeedScale ?? 1,
      layerSpeeds: config.layerSpeeds ?? {}, // B1570：逐图层速度（缺省 {} → 各倍率 1）
      dragonVeins: config.dragonVeins ?? [],
      kaizhangPoints: config.kaizhangPoints ?? [],   // B4717
      xuePoints: config.xuePoints ?? [],
      fourSymbols: config.fourSymbols ?? null as any,
      waterFeatures: config.waterFeatures ?? [],
      facing: config.facing ?? 180,
      activeXueIndex: config.activeXueIndex ?? 0,
      exaggeration: config.exaggeration ?? adaptiveExaggeration(computeDEMRelief(config.dem)),
      hydrologySteepFade: config.hydrologySteepFade === true,   // B4639：默认关
      terrainScale: config.terrainScale ?? 0.01,
      ancestorChain: config.ancestorChain ?? [],
      tableMountain: config.tableMountain ?? null as any,
      facingMountain: config.facingMountain ?? null as any,
      leShan: config.leShan ?? null as any,
      guiShan: config.guiShan ?? null as any,
      qinXing: config.qinXing ?? null as any,
      mountainLayers: config.mountainLayers ?? [],
      mountainLayersBasis: config.mountainLayersBasis ?? null,
      mingTangCenter: config.mingTangCenter ?? null as any,
      mingTangArea: config.mingTangArea ?? 0,
      waterGate: config.waterGate ?? null as any,
      hydrologyFlow: config.hydrologyFlow ?? null as any,
      ridgeValleyLines: config.ridgeValleyLines ?? null as any,
      wrappingRidges: config.wrappingRidges ?? null as any, // B1429：缠护脊线
      hydrologyMaxPaths: config.hydrologyMaxPaths ?? 24,
      depressions: config.depressions ?? null as any,
      windField: config.windField ?? null as any,
      windStreamlineCount: config.windStreamlineCount ?? 10, // B3298：24→10（用户反馈「杂乱无方向感」——管状流线只留主干，方向感交给箭头场）
      waterGateEstimate: config.waterGateEstimate ?? null as any,
      waterGateCrossNote: config.waterGateCrossNote ?? '',
      fengshuiAnnotations: config.fengshuiAnnotations ?? [],
      dragonFeatures: config.dragonFeatures ?? null as any,
      dragonLineScale: config.dragonLineScale ?? 1.0,
      mainVeinMinRadius: config.mainVeinMinRadius ?? 0.25,
      branchVeinMinRadius: config.branchVeinMinRadius ?? 0.12,
      sandVeinMinRadius: config.sandVeinMinRadius ?? 0.06,
      maxVisibleVeins: config.maxVisibleVeins ?? 30,
      highQuality: config.highQuality ?? false,
      xueHeatmap: config.xueHeatmap ?? null as any,
      osmWaterBodies: config.osmWaterBodies ?? [],
      osmRoads: config.osmRoads ?? [],
      osmBuildings: config.osmBuildings ?? [],   // B4513：高建筑盒体
      osmStructures: config.osmStructures ?? {},
      envFeatures: config.envFeatures ?? [],
      xingjiaElements: config.xingjiaElements ?? [],   // B4372
      satelliteOverlay: config.satelliteOverlay ?? false,
      satelliteOffsetMeters: config.satelliteOffsetMeters ?? { dx: 0, dy: 0 },
      customOrtho: config.customOrtho ?? (null as unknown as OrthoImage),
      enhancedLighting: config.enhancedLighting ?? false,
      deepMarksLayers: config.deepMarksLayers ?? {},
      labelDedupe: config.labelDedupe ?? true,   // B5631：缺省=去重（保持既有观感）
      sandOrientation: config.sandOrientation ?? null,
      luMaGuiRen: config.luMaGuiRen ?? null,
      huangQuan: config.huangQuan ?? null,
      // G62：3D 罗盘参数缺省（33 层全显 / 不透明 / 基准尺寸 1× / 琥珀盘色）
      compassLayers: config.compassLayers ?? 33,
      compassOpacity: config.compassOpacity ?? 1,
      compassSizeScale: config.compassSizeScale ?? 1,
      compassTheme: config.compassTheme ?? LUOPAN_THEME_DEFAULT,
      // B4027：浮层咨询标注（缺省空对象 ⇒ 不画，也不进 subEmpty 判据）
      advisoryMarks: config.advisoryMarks ?? {},
    };
    this.exaggerationManual = config.exaggeration != null;
    this.flowSpeedScale = Math.max(0.1, Math.min(3, config.flowSpeedScale ?? 1));
    // B1570：逐图层速度倍率归一化（钳 0.1~3，缺省 1）
    const ls = config.layerSpeeds ?? {};
    const clampSpd = (v: number | undefined): number => Math.max(0.1, Math.min(3, v ?? 1));
    this.layerSpeedWater = clampSpd(ls.water);
    this.layerSpeedQi = clampSpd(ls.qi);
    this.layerSpeedWind = clampSpd(ls.wind);
    this.layerSpeedDragon = clampSpd(ls.dragon);

    // Three.js 初始化
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a1628);
    this.scene.fog = new THREE.FogExp2(0x0a1628, 0.0012);
    this.buildSkyDome();

    const container = document.getElementById(config.containerId);
    const width = container?.clientWidth || 800;
    const height = container?.clientHeight || 600;

    this.camera = new THREE.PerspectiveCamera(55, width / height, 0.1, 2000);
    // preserveDrawingBuffer：R7 报告截图管线（renderer.domElement.toDataURL 多角度快照）
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    // 阴影默认关闭（无影半球光+平行光方案）；仅 highQuality 才开 2048 PCFSoft
    this.renderer.shadowMap.enabled = this.config.highQuality;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container?.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.05;
    this.controls.maxPolarAngle = Math.PI * 0.495; // 允许接近平视，改善视野
    this.controls.minDistance = 1;
    this.controls.maxDistance = 500;
    // 按需渲染：相机交互时才触发帧（静止时 0 rAF）
    this.controls.addEventListener('change', this.invalidate);

    // B1515：黑屏防线——单个图层构建失败只降级该图层并记录，不中断引擎初始化
    // （此前 buildOSMWater→buildOsmWaterFlow 的 TypeError 会中止构造函数，整个 3D 场景黑屏）
    this.safeBuild('lighting', () => this.config.enhancedLighting ? this.setupLightingEnhanced() : this.setupLighting());
    this.initLayers();
    this.safeBuild('terrain', () => this.buildTerrain());
    this.safeBuild('coverageGaps', () => this.buildCoverageGaps()); // B3788：缺块区域高亮
    this.safeBuild('dragonVeins', () => this.buildDragonVeins());
    this.safeBuild('xuePoints', () => this.buildXuePoints());
    this.safeBuild('fourSymbols', () => this.buildFourSymbols());
    this.safeBuild('water', () => this.buildWater());
    this.safeBuild('osmWater', () => this.buildOSMWater());
    this.safeBuild('roads', () => this.buildRoads());
    this.safeBuild('structures', () => this.buildOsmStructures()); // B1573
    this.safeBuild('envFeatures', () => this.buildEnvFeatures());
    this.safeBuild('hydrologyFlow', () => this.buildHydrologyFlow());
    this.safeBuild('depressions', () => this.buildDepressions());
    this.safeBuild('windField', () => this.buildWindField());
    this.safeBuild('flowTrails', () => this.buildFlowTrails());   // B4337：粒尾迹层（替代静态风场/箭头的方向表达）
    this.safeBuild('xingjia', () => this.buildXingjia());          // B4372：形家要素（此前该层 0 写入 = 假开关）
    this.safeBuild('qiArrowField', () => this.buildQiArrowField());
    this.safeBuild('ridgeValley', () => this.buildRidgeValley());
    this.safeBuild('compass', () => this.buildCompass());
    this.safeBuild('compassClassic', () => this.buildCompassClassic());
    this.safeBuild('qiParticles', () => this.buildQiParticles());
    this.safeBuild('landmarks', () => this.buildLandmarks());
    this.safeBuild('qiField', () => this.buildQiField());
    this.buildXueHeatmapOverlay();
    this.buildRunoffHeatmapOverlay();
    this.setOverviewCamera();

    // 页面隐藏时暂停渲染（防止后台渲染累积卡死）
    this.visibilityHandler = () => {
      this.paused = document.hidden;
      if (document.hidden) logger.debug('Yin3D', '页面隐藏，渲染暂停');
      else { this.lastFrameTime = 0; this.invalidate(); logger.debug('Yin3D', '页面恢复，渲染继续'); }
    };
    document.addEventListener('visibilitychange', this.visibilityHandler);

    // B5632：构建完成后**立刻**把标签撑到最小可读尺寸（按需渲染 ⇒ 静止时不会再有 LOD tick，
    // 晚建的标签（深标/地标）就永远停在 0.3–0.9px）
    this.applyLabelMinSize();
    this.applyMarkerMinSize();
    // 首帧（按需渲染：后续仅交互/动画时出帧）
    this.invalidate();
    logger.info('Yin3D', `场景初始化完成: 龙脉${this.config.dragonVeins.length}条 穴位${this.config.xuePoints.length}个 祖山链${this.config.ancestorChain.length}节点`);
    perfTrace('Yin3D', `场景初始化完成 龙脉${this.config.dragonVeins.length} 穴位${this.config.xuePoints.length} 祖山${this.config.ancestorChain.length}`);
  }

  // ═══════════════════════════════════════
  // 场景构建
  // ═══════════════════════════════════════

  private setupLighting(): void {
    // 无影方案：环境光+半球光提亮，平行光仅 highQuality 时投影
    const ambient = new THREE.AmbientLight(0xffffff, 0.72); // B1846：0.45→0.72（用户对标图欠曝修复）
    this.scene.add(ambient);

    const sun = new THREE.DirectionalLight(0xffeedd, 1.0); // B1846：0.8→1.0
    sun.position.set(50, 80, 30);
    if (this.config.highQuality) {
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      sun.shadow.camera.near = 0.5;
      sun.shadow.camera.far = 300;
      sun.shadow.camera.left = -100;
      sun.shadow.camera.right = 100;
      sun.shadow.camera.top = 100;
      sun.shadow.camera.bottom = -100;
    }
    this.scene.add(sun);

    const hemi = new THREE.HemisphereLight(0x87CEEB, 0x556B2F, 0.62); // B1846：0.45→0.62
    this.scene.add(hemi);
  }

  /** R6-1 增强光照：双方向光(太阳+填充) + PCFSoft 2048 阴影 + 半球光 */
  private setupLightingEnhanced(): void {
    // 主光源（太阳，东南偏高，投射 PCFSoft 阴影）
    const sun = new THREE.DirectionalLight(0xfff0d0, 1.2);
    sun.position.set(80, 120, -50);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 400;
    const halfExt = Math.max(this.terrainWidth || 100, this.terrainDepth || 100) * 0.6;
    sun.shadow.camera.left = -halfExt;
    sun.shadow.camera.right = halfExt;
    sun.shadow.camera.top = halfExt;
    sun.shadow.camera.bottom = -halfExt;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    this.scene.add(sun);
    this.scene.add(sun.target);

    // 填充光（西北低角度，冷色，无阴影）
    const fill = new THREE.DirectionalLight(0x8ecae6, 0.4);
    fill.position.set(-60, 30, 60);
    this.scene.add(fill);

    // 环境光（降低强度让阴影更明显）
    const ambient = new THREE.AmbientLight(0xffffff, 0.25);
    this.scene.add(ambient);

    // 半球光（天蓝+地绿）
    const hemi = new THREE.HemisphereLight(0x87CEEB, 0x556B2F, 0.35);
    this.scene.add(hemi);

    // 阴影渲染器强制开启
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }

  private initLayers(): void {
    const types: YinLayerType[] = [
      'terrain', 'dragonVeins', 'xuePoints', 'fourSymbols',
      'water', 'compass', 'compassClassic', 'qiParticles', 'gorges', 'landmarks', 'qiField', 'xueHeatmap',   // B4376：移除死图层 mountains（0 写入 + 无开关）
      'roads', 'envFeatures', 'hydrology', 'depressions', 'windField', 'ridgeValley', 'rain', 'runoffHeatmap', 'qiArrows',
      'flowTrails',   // B4337：nullschool 式流动尾迹（水流/风场）
      'xingjia',      // B4372：形家要素（此前**类型表里就没有它** ⇒ buildXingjia 拿到 undefined，被 safeBuild 吞掉）
    ];
    for (const t of types) {
      const g = new THREE.Group();
      g.name = `yin_layer_${t}`;
      this.scene.add(g);
      this.layers.set(t, g);
    }
  }

  // ─── 地形网格 ───────────────────────────

  private buildTerrain(): void {
    const { dem, exaggeration, terrainScale } = this.config;
    const { width, height, data, resolution } = dem;
    const group = this.layers.get('terrain')!;

    // 计算高程范围
    let eMin = Infinity, eMax = -Infinity;
    for (let i = 0; i < data.length; i++) {
      const v = data[i];
      if (!isNaN(v) && isFinite(v)) {
        if (v < eMin) eMin = v;
        if (v > eMax) eMax = v;
      }
    }
    if (eMin === Infinity) { eMin = 0; eMax = 100; }
    this.elevMin = eMin;
    this.elevMax = eMax;

    // 地形 PlaneGeometry：场景尺寸由统一地理映射 geoToScene 推导（与要素落位同一函数，消除偏差）
    const [, bMinLat, bMaxLng] = dem.bbox;
    const corner = geoToScene(bMinLat, bMaxLng, dem.bbox, terrainScale);
    const sceneW = corner.x > 1e-6 ? corner.x : width * resolution * terrainScale;
    const sceneD = corner.z > 1e-6 ? corner.z : height * resolution * terrainScale;
    this.terrainWidth = sceneW;
    this.terrainDepth = sceneD;

    // 顶点预算 ~30 万：取消 200 硬截断，改按预算自适应细分（正方形网格上限 ~540 段）
    // P2-C5：顶点预算自适应——山地（起伏度大）提高至 100 万顶点保龙脉贴合精度，
    // 平原 30 万（HD DEM ≥547×547 时原 30 万上限抽稀网格，龙脉按全分辨率采样高程，
    // 在起伏剧烈处与网格三角形线性插值偏差被夸张倍率放大）
    const relief = computeDEMRelief(dem);
    const vertexBudget = relief > 60 ? 1_000_000 : 300_000;
    const maxSeg = Math.max(200, Math.floor(Math.sqrt(vertexBudget)) - 1);
    const segX = Math.min(width - 1, maxSeg);
    const segZ = Math.min(height - 1, maxSeg);

    const geo = new THREE.PlaneGeometry(sceneW, sceneD, segX, segZ);
    geo.rotateX(-Math.PI / 2);

    const positions = geo.attributes.position;
    const colors = new Float32Array(positions.count * 3);

    // 阶段六分帧（性能审计 3.6）：顶点 Y/色填充按帧切片（每帧 ~10ms 预算），
    // 避免 1M 顶点一次性阻塞主线程（3D 首帧卡顿）；完成后同步收尾 normals+入组。
    // LUT 颜色查表替代逐顶点 THREE.Color 分配；过期构建（token 不符）丢弃几何防泄漏。
    const token = ++this.terrainBuildToken;
    const lut = this.getElevColorLUT();
    const total = positions.count;
    let vi = 0;
    const denom = Math.max(1, eMax - eMin);
    const fillChunk = (): void => {
      if (token !== this.terrainBuildToken) { geo.dispose(); return; }
      const t0 = performance.now();
      while (vi < total) {
        // PlaneGeometry 顶点顺序：从左上到右下，行主序
        const ix = vi % (segX + 1);
        const iz = Math.floor(vi / (segX + 1));

        // 对应 DEM 中的列/行
        const demCol = Math.round((ix / segX) * (width - 1));
        const demRow = Math.round((iz / segZ) * (height - 1));
        const idx = demRow * width + demCol;
        let elev = data[idx];
        if (isNaN(elev) || !isFinite(elev)) elev = eMin;

        // Y = 高程
        const y = ((elev - eMin) / denom) * exaggeration * (sceneW * 0.15);
        positions.setY(vi, y);

        // 顶点颜色（LUT 查表）：低→绿，中→棕，高→白
        const t = (elev - eMin) / denom;
        const ci = Math.max(0, Math.min(255, (t * 255) | 0));
        colors[vi * 3] = lut[ci * 3];
        colors[vi * 3 + 1] = lut[ci * 3 + 1];
        colors[vi * 3 + 2] = lut[ci * 3 + 2];
        vi++;
        if ((vi & 8191) === 0 && performance.now() - t0 > 10) break;
      }
      if (vi < total) { this.scheduleFrame(fillChunk); return; }
      this.finishTerrainBuild(geo, colors, sceneW, sceneD, token);
    };
    this.scheduleFrame(fillChunk);
  }

  /** 分帧构建收尾：法线 + 材质 + 入组（同步一次；卫星贴图异步钩子在此挂接） */
  private finishTerrainBuild(
    geo: THREE.PlaneGeometry,
    colors: Float32Array,
    sceneW: number,
    sceneD: number,
    token: number,
  ): void {
    if (token !== this.terrainBuildToken) { geo.dispose(); return; }
    const group = this.layers.get('terrain')!;
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const useSatTex = this.config.satelliteOverlay && this.satTex;
    const mat = new THREE.MeshStandardMaterial({
      ...(useSatTex ? { map: this.satTex } : { vertexColors: true }),
      roughness: useSatTex ? 0.9 : 0.85,
      metalness: 0.05,
      flatShading: false,
    });

    this.terrainMesh = new THREE.Mesh(geo, mat);
    // B3741：先按当前贴图计划写 UV（贴图可能稍后才到）
    this.applySatelliteUvToTerrain();
    this.terrainMesh.receiveShadow = true;
    this.terrainMesh.castShadow = false;
    // 中心化
    this.terrainMesh.position.set(sceneW / 2, 0, sceneD / 2);
    group.add(this.terrainMesh);

    // R6-1: 卫星影像贴图（异步获取瓦片后更新材质）
    if (this.config.satelliteOverlay && !this.satTex) {
      this.buildSatelliteTexture().then(tex => {
        if (tex && this.terrainMesh) {
          const m = this.terrainMesh.material as THREE.MeshStandardMaterial;
          m.map = tex;
          m.vertexColors = false;
          m.needsUpdate = true;
          this.applySatelliteUvToTerrain();   // B3741
          this.satTex = tex;
          this.applySatelliteUvToTerrain();   // B3741：贴图与 UV 必须同批更新
          this.invalidate();
          logger.info('Yin3D', '卫星影像贴图已应用');
        }
      }).catch(() => {
        logger.warn('Yin3D', '卫星影像获取失败，保留顶点着色');
      });
    }
  }

  /** B3630：卫星瓦片缓存（内存 LRU + IndexedDB 跨会话）与最近一次加载统计（供 UI 诚实角标） */
  private satTileCache = new SatelliteTileCache();
  /**
   * B3743：**合成画布跨会话缓存**（用户在意的"关掉重开又要等"）。
   *
   * 瓦片级 IDB 缓存只省网络；重开仍要 12–36 次 blob 解码 + 逐条 drawImage（实测 0.3–1.5s）。
   * 把合成结果整张存 JPEG（2048² 约 300–600KB，远小于瓦片总和）→ 重开只需 1 次读 + 1 次解码。
   * 键 = 贴图计划签名（bbox+zoom+画布+偏移），任何一项变即失效。
   */
  private satCanvasStore = new SatelliteTileCache({ dbName: 'xmsy_sat_canvas', maxIdbEntries: 60 });
  /** B3630：贴图重建令牌（偏移微调可快速连续触发，旧结果必须丢弃） */
  private satTexBuildToken = 0;
  /**
   * B3640：**同一计划的贴图不重复合成**。
   * 实测（`__XMSY__[perf]` 打点，阴宅实机）：一次分析→3D 过程中 `卫星贴图` 被合成了 **3 次**
   * （12 块 10,478ms / 36 块 5,645ms / 36 块 12,390ms），其中后两次**计划完全相同**（同 bbox 同 zoom），
   * 纯属重复劳动，而它直接和主线程抢带宽/CPU（分析期 44 个长任务合计 9.9s）。
   * 现在：计划签名（bbox + zoom + 配准偏移）不变且已有贴图 → 直接复用，不再合成。
   */
  private lastSatPlanKey = '';
  /**
   * B3803：**逐层"画了几个 / 丢了几条"**（层内计数，补 B3802 只能抓"整层为空"的不足）。
   * 只在 build* 里累加，`getLayerStats().counters` 透出——这样"OSM 有 20 条但只画出 0 个 Mesh"
   * 这类**层内为零**也能被看见（B3799 的洼地水面就是这一类）。
   */
  private _layerCounters: Record<string, number> | undefined;
  /** 惰性初始化：运行时烟雾测试会用"只填部分字段"的实例调用 build*，直接写会抛（B1163 抓到的） */
  private get layerCounters(): Record<string, number> {
    return (this._layerCounters ??= {});
  }

  /** B3798：洼地图层统计（水面格保留/被"边缘收缩"丢弃的数量、水面 Mesh 数、柱子数） */
  private depressionStats: { basins: number; waterQuadsKept: number; waterQuadsSkipped: number; waterMeshes: number; pillars: number } | null = null;
  /** B4595：柱高被视觉夹取的盆地数（深盆地的"尖刺"） */
  private pillarHeightClamped: number | undefined;
  /** B4597：水文折线里 bbox 外的点数 / 高差异常被跳过的线段数 */
  private hydroPointsOutOfBbox: number | undefined;
  private hydroSpikeDropped: number | undefined;
  /** B4623：水文折线段数 / 其中斜率>1（>45°）的段数 / 最大斜率 */
  private hydroSegments: number | undefined;
  private hydroSteepSegments: number | undefined;
  private hydroMaxSlope = 0;

  /** B3797：洼地盆地中心（`buildDepressions` 时填充；供探针把"点中洼地"变成可验证的动作） */
  private depressionBasinCenters: Array<{ basinId: string | number; lat: number; lng: number; waterLat?: number; waterLng?: number }> = [];

  /** B3681: updateTerrain call count (diagnostic: how many scene rebuilds during analysis) */
  private terrainUpdateCount = 0;
  private lastSatTileStats: { total: number; drawn: number; failed: number; zoom: number; ms: number; memory: number; idb: number; network: number; memSize: number; /** B4225：在飞去重命中数（≠ 缓存命中） */ inflightHits?: number; canvasCache?: boolean | 'idb' | 'miss' } | null = null;

  /**
   * B3797：**经纬度 → 屏幕像素**（供探针做"真实点击"验证）。
   *
   * 由来：B3796 把洼地水面合批后用 `faceIndex` 段表保住拾取，但"点中真的能弹面板"
   * 只有纯函数锁与源码锁，**没有端到端证据**（探针在画布上盲点 4 个点，`pickLabels: []`）。
   * 要点击就必须先把要素的世界坐标投影成像素；这段换算写在这里，探针只负责点。
   *
   * 返回 `{x, y, inside}`：`x/y` 是相对画布左上角的像素；`inside=false` 表示在视锥外/相机背后
   * （此时不该点，否则会点到别的东西还把结论当"拾取坏了"）。
   */
  projectToScreen(lat: number, lng: number, liftM = 0): { x: number; y: number; inside: boolean } | null {
    const el = this.renderer?.domElement;
    if (!el) return null;
    const w = el.clientWidth || el.width;
    const h = el.clientHeight || el.height;
    if (!w || !h) return null;
    const world = this.latlngToScene(lat, lng, liftM);
    const v = world.clone().project(this.camera);
    const inside = v.z > -1 && v.z < 1 && v.x >= -1 && v.x <= 1 && v.y >= -1 && v.y <= 1;
    return { x: Math.round(((v.x + 1) / 2) * w), y: Math.round(((1 - v.y) / 2) * h), inside };
  }

  /**
   * B3801：洼地水面的**可点击探针**（经纬度 + 溢流水位）。
   *
   * 为什么不能只给经纬度：水面片画在 `spillElev`（溢流高程），而 `latlngToScene` 给的是**地表高程**，
   * 两者相差整个盆地深度 ⇒ 用经纬度投出来的像素落在水面**下方**，射线自然打不中（B3800 实测就是这么"点不中"的）。
   * 这里把世界坐标的 y 用 `projectElevationAt(spillElev)` 覆盖后再投影，得到真正落在水面上的像素。
   */
  private depressionWaterProbes: Array<{ basinId: string | number; lat: number; lng: number; spillElev: number }> = [];

  /** B3801：把洼地水面（按溢流水位）投影成画布像素，供端到端点击验证 */
  getDepressionWaterScreenPoints(): Array<{ basinId: string | number; x: number; y: number; inside: boolean }> {
    const el = this.renderer?.domElement;
    if (!el) return [];
    const w = el.clientWidth || el.width;
    const h = el.clientHeight || el.height;
    if (!w || !h) return [];
    return this.depressionWaterProbes.map((p) => {
      const base = this.latlngToScene(p.lat, p.lng, 0);
      const world = new THREE.Vector3(base.x, this.projectElevationAt(p.spillElev), base.z);
      const v = world.project(this.camera);
      const inside = v.z > -1 && v.z < 1 && v.x >= -1 && v.x <= 1 && v.y >= -1 && v.y <= 1;
      return { basinId: p.basinId, x: Math.round(((v.x + 1) / 2) * w), y: Math.round(((1 - v.y) / 2) * h), inside };
    });
  }

  /** B3798：洼地图层统计（探针/诊断用；`waterQuadsKept=0` 说明这块地形上没有可画的水面） */
  getDepressionStats(): typeof this.depressionStats {
    return this.depressionStats;
  }

  /**
   * B3802：**逐图层自证面**——"这一层到底画出来了什么"。
   *
   * 由来：B3799 发现「洼地积水面」上线以来 `waterQuadsKept 0`（代码/类型/锁/面板俱在，画出来是空的）。
   * 这类"声明了却画不出来"的缺陷，现有证据面（draw call 数、fps、pageError）**都看不见**：
   *   对象数 24（全是柱子）看起来"有内容"，fps 正常，页面不报错。
   * 所以给引擎加一个语义层统计：每层对象数 + 关键计数 + **`emptyIntended`（有数据却没产出对象）**。
   *
   * 判据只认"这层本来有没有数据"（读 config），不猜：
   * `depressions.basins` / `waterFeatures` / `osmRoads` / `ridgeValleyLines` / `hydrologyFlow`。
   */
  /**
   * B4439 —— **龙脉绘制偏差自证**：把渲染曲线采样回经纬度，量它离报告路径有多远。
   *
   * 为什么必须量：`buildVeins` 先 `smoothPathPoints` 再套 `CatmullRomCurve3(tension 0.35)`，
   * 而 Catmull-Rom 在**锐角拐点**会向外鼓出（过峡/剥换处正是锐角）。偏差若超过 1 个 DEM 网格
   * （30m），用户看到的脉线就不再是引擎判定的那条脉 —— "绘制准确性"的真问题。
   *
   * 返回逐脉 `maxM / p95M / samples`，以及整体 `worstMaxM`。纯读，不改渲染。
   */
  getVeinPathDeviation(): {
    veins: Array<{ level: string; name?: string; samples: number; maxM: number; p95M: number; pathPoints: number }>;
    worstMaxM: number;
    cells: number | null;
  } {
    const dem = this.config.dem;
    const bbox = dem?.bbox as [number, number, number, number] | undefined;
    const scale = (this.config as { terrainScale?: number }).terrainScale ?? 1;
    const out: Array<{ level: string; name?: string; samples: number; maxM: number; p95M: number; pathPoints: number }> = [];
    if (!bbox) return { veins: out, worstMaxM: 0, cells: null };

    const toRad = Math.PI / 180;
    const distM = (aLat: number, aLng: number, bLat: number, bLng: number) => {
      const dLat = (bLat - aLat) * 110540;
      const dLng = (bLng - aLng) * 111320 * Math.cos(aLat * toRad);
      return Math.hypot(dLat, dLng);
    };

    for (const rec of this.veinPathRecords) {
      if (!rec.path.length) continue;
      const samples: number[] = [];
      const N = 120;
      for (let i = 0; i <= N; i += 1) {
        const p = rec.curve.getPoint(i / N);
        const g = sceneToGeo(p.x, p.z, bbox, scale);
        let best = Number.POSITIVE_INFINITY;
        for (const [lat, lng] of rec.path) {
          const d = distM(g.lat, g.lng, lat, lng);
          if (d < best) best = d;
        }
        if (Number.isFinite(best)) samples.push(best);
      }
      if (!samples.length) continue;
      const sorted = [...samples].sort((a, b) => a - b);
      out.push({
        level: rec.level,
        ...(rec.name ? { name: rec.name } : {}),
        samples: samples.length,
        maxM: Math.round(sorted[sorted.length - 1]),
        p95M: Math.round(sorted[Math.floor(sorted.length * 0.95)]),
        pathPoints: rec.path.length,
      });
    }
    const worst = out.reduce((m, v) => Math.max(m, v.maxM), 0);
    const res = dem?.resolution ?? null;
    return { veins: out, worstMaxM: worst, cells: res };
  }

  getLayerStats(): {
    layers: Record<string, { children: number; objects: number; visible: boolean }>;
    /** B3845：`terrainSkips` = "DEM 未变而跳过地形重建"的次数（自证用；0 说明这条路没被走到） */
    terrainSkips?: number;
    /** B3846：最近一次 `updateTerrain` 的逐图层耗时（ms）与合计 */
    buildMs?: Record<string, number>;
    buildTotalMs?: number;
    /** B3849：层内分段耗时（如 `windField.starts/streamlines/markersArrows`） */
    buildSubMs?: Record<string, Record<string, number>>;
    counters: Record<string, number>;
    emptyIntended: string[];
    subEmpty: string[];
  } {
    const layers: Record<string, { children: number; objects: number; visible: boolean }> = {};
    let objects = 0;
    for (const [name, group] of this.layers) {
      let count = 0;
      group.traverse((o) => { if ((o as THREE.Mesh).isMesh || (o as THREE.Line).isLine || (o as THREE.Points).isPoints || (o as THREE.Sprite).isSprite) count += 1; });
      layers[name] = { children: group.children.length, objects: count, visible: group.visible };
      objects += count;
    }
    /**
     * B4439 —— 龙脉绘制偏差进**自证面**（`counters.veinPathDeviationMaxM`）。
     * "画出来的线离引擎给的路径多远"必须是一个会自己变的数字，否则下次谁把平滑参数调大都没人知道。
     */
    try {
      const dev = this.getVeinPathDeviation();
      this.layerCounters.veinPathDeviationMaxM = dev.worstMaxM;
      this.layerCounters.veinPathDeviationCells = dev.cells ?? 0;
      const mainV = dev.veins.find((v) => v.level === 'main');
      if (mainV) {
        this.layerCounters.veinPathDeviationMainMaxM = mainV.maxM;
        this.layerCounters.veinPathDeviationMainP95M = mainV.p95M;
      }
    } catch { /* 自证失败不影响渲染 */ }
    /**
     * B3804 修正：`landmarksDrawn` **必须现算**——第一版在 `buildLandmarks()` 之后立刻统计，
     * 但地标层还有后续 builder（过峡/砂等）继续往里加对象 ⇒ 计数恒 0，`subEmpty` 误报 `landmarks`。
     * **新加的检测器要先用它自己验证一次**：它第一次开火的原因就是它自己有 bug。
     */
    const landmarksGroup = this.layers.get('landmarks');
    let landmarksDrawn = 0;
    if (landmarksGroup) {
      landmarksGroup.traverse((o) => {
        if ((o as THREE.Mesh).isMesh || (o as THREE.Sprite).isSprite || (o as THREE.Line).isLine) landmarksDrawn += 1;
      });
    }
    const counters: Record<string, number> = {
      ...this.layerCounters,
      landmarksDrawn,
      totalObjects: objects,
      depressionWaterQuads: this.depressionStats?.waterQuadsKept ?? 0,
      depressionWaterMeshes: this.depressionStats?.waterMeshes ?? 0,
      depressionPillars: this.depressionStats?.pillars ?? 0,
      depressionPillarsClamped: this.pillarHeightClamped ?? 0,   // B4595：柱高被夹取的个数
      coverageGapRects: this.coverageGapRects,
      waterRenderPaths: this.waterRenderPaths.length,
    };
    const layerObjects: Record<string, number> = {};
    for (const [name, v] of Object.entries(layers)) layerObjects[name] = v.objects;
    return {
      layers,
      counters,
      emptyIntended: computeEmptyIntended(this.config, layerObjects),
      subEmpty: computeSubEmpty(counters), // B3803：层内为零
      terrainSkips: this.terrainSkipCount, // B3845
      buildMs: this.buildMs, // B3846：逐图层耗时（最近一次更新）
      buildTotalMs: Object.values(this.buildMs).reduce((a, b) => a + b, 0),
      buildSubMs: this.buildSubMs, // B3849：层内分段耗时
    };
  }

  /** B3797：当前场景里洼地盆地的中心（`basinId/lat/lng`），空数组表示没有洼地数据 */
  getDepressionBasinCenters(): Array<{ basinId: string | number; lat: number; lng: number; waterLat?: number; waterLng?: number }> {
    return this.depressionBasinCenters;
  }

  /** 供 UI 读取：卫星瓦片加载统计（总数/成功/失败/zoom/缓存命中） */
  getSatelliteTileStats(): typeof this.lastSatTileStats {
    return this.lastSatTileStats;
  }

  /**
   * B3630：单块瓦片取图 —— 内存 → IndexedDB → 网络（成功回填 IDB）。
   * 任何一步失败都继续下一步；最终失败返回 null（缺口按底色显示，不编造）。
   */
  /**
   * B4225 — **在飞去重**（同一 URL 并发只发一次网络请求）。
   *
   * 现场：3D 探针的缓存计数器是累计值，但两次并发合成时 `12 块 → 网络 18 次`、`36 块 → 40 次`
   * —— 说明同一批 URL 被两次合成各取了一遍。地形重建会触发第二次贴图，
   * 而第一次还没跑完 ⇒ 两批请求撞在一起（浏览器 6 并发上限下互相排队，看起来"更慢"）。
   *
   * 处置：`createSingleFlight()`（`src/utils/single_flight.ts`），
   * **失败也会清理**，所以一次网络错误不会把该瓦片永久卡成"在飞"。
   * 复用命中数记在 `satTileInflightHits`，与缓存命中分开统计（"复用"≠"命中缓存"）。
   */
  private satTileFlight = createSingleFlight<string, CanvasImageSource | null>();
  private satTileInflightHits = 0;

  private async loadSatelliteTileImage(url: string): Promise<CanvasImageSource | null> {
    const mem = this.satTileCache.getFromMemory(url);
    if (mem) return mem;
    const { promise, reused } = this.satTileFlight.run(url, () => this.loadSatelliteTileImageUncached(url));
    if (reused) this.satTileInflightHits += 1;
    return promise;
  }

  /** 真正的取图链：IDB → 网络（B4225 起只在"没有同一 URL 在飞"时进入） */
  private async loadSatelliteTileImageUncached(url: string): Promise<CanvasImageSource | null> {
    const mem = this.satTileCache.getFromMemory(url);
    if (mem) return mem;
    try {
      const blob = await this.satTileCache.getFromIdb(url);
      const img = blob ? await this.blobToImage(blob) : null;
      if (img) { this.satTileCache.putMemory(url, img); return img; }
    } catch { /* IDB 不可用 → 走网络 */ }
    try {
      const blob = await this.satTileCache.fetchNetwork(url);
      void this.satTileCache.putIdb(url, blob);
      const img = await this.blobToImage(blob);
      if (img) this.satTileCache.putMemory(url, img);
      return img;
    } catch { return null; }
  }

  /** Blob → ImageBitmap（不支持时回退 HTMLImageElement） */
  private async blobToImage(blob: Blob): Promise<ImageBitmap | HTMLImageElement | null> {
    try {
      if (typeof createImageBitmap === 'function') return await createImageBitmap(blob);
    } catch { /* 回退 */ }
    return new Promise((resolve) => {
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = () => { URL.revokeObjectURL(url); resolve(null); };
      img.src = url;
    });
  }

  /** R6-1 卫星纹理缓存（buildSatelliteTexture 生成，dispose 时释放） */
  private satTex: THREE.CanvasTexture | null = null;
  /**
   * B3741：**DEM bbox 在贴图画布里的 UV 子矩形**（null = 全画布，即正射导入/无贴图两种情形）。
   * 不设它就只能吃 `PlaneGeometry` 的默认 0..1 → 影像被拉伸到 DEM 范围（实测 4.9×/4.0×）。
   */
  private satUvRect: { u0: number; v0: number; u1: number; v1: number } | null = null;
  /** B3741 诊断：UV 写入次数与每次是否带 rect（排查"写了却被后续重建覆盖"） */
  /** B3745：实际渲染用的水系折线（谷底吸附后），供 `getElementAccuracy()` 自证 */
  private waterRenderPaths: Array<{ flowType?: string; path: Array<[number, number]> }> = [];
  /** B3788：DEM 缺块区域块数（0 = 地形完整；>0 时 3D 上有琥珀色高亮面） */
  public coverageGapRects = 0;
  private satUvApplyCount = 0;
  private satUvApplyWithRect = 0;
  /** B3741：最近一次贴图计划覆盖的 bbox（瓦片对齐后的真实范围），供自证/探针核对拉伸比 */
  private satPlanBbox: [number, number, number, number] | null = null;

  /**
   * B3745：**要素落位自证**——按"实际渲染的折线"算高程分位（0=全图最低，1=最高）。
   *
   * 用途：回答"龙脉/水系到底贴不贴地形"这个只能靠数的问题。
   * 参考口径（秦始皇陵 20km 实测）：龙脉主脉 0.995（走山脊）；修复前来水 0.527（等于随机线）。
   */
  getElementAccuracy(): {
    veins: { count: number; meanPct: number | null; mainPct: number | null };
    water: { count: number; meanPct: number | null; detail: Array<{ flowType?: string; n: number; meanPct: number | null }> };
  } {
    const dem = this.config.dem;
    const veinPcts: number[] = [];
    const mainPcts: number[] = [];
    for (const v of this.config.dragonVeins ?? []) {
      const path = (v.path ?? []) as Array<[number, number]>;
      const q = meanElevationPercentile(path, dem);
      if (q === null) continue;
      veinPcts.push(q);
      if (v.level === 'main') mainPcts.push(q);
    }
    const detail = this.waterRenderPaths.map((w) => {
      const q = meanElevationPercentile(w.path, dem);
      return { flowType: w.flowType, n: w.path.length, meanPct: q };
    });
    const waterPcts = detail.map((d) => d.meanPct).filter((x): x is number => x !== null);
    const avg = (a: number[]) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
    return {
      veins: { count: veinPcts.length, meanPct: avg(veinPcts), mainPct: avg(mainPcts) },
      water: { count: detail.length, meanPct: avg(waterPcts), detail },
    };
  }

  /**
   * 仅供探针：**模拟"重新挂载 3D"**——清掉实例内的贴图与计划键，重新走一遍取图/合成链。
   *
   * 为什么需要它：B3742/B3743 缓存服务的正是"重开 3D"这一场景，
   * 但真实重开要重新分析（1–2 分钟）且会掺入网络抖动，无法稳定断言。
   * 这里把"重开"退化成一次可重复的引擎调用，判据仍是**真实缓存命中**（不是打桩）。
   */
  async probeRebuildSatelliteTexture(): Promise<{ canvasCache: boolean | 'idb' | 'miss'; ms: number; network: number; drawn: number } | null> {
    const t0 = performance.now();
    this.lastSatPlanKey = '';
    if (this.satTex) { this.satTex.dispose(); this.satTex = null; }
    const tex = await this.buildSatelliteTexture();
    if (!tex) return null;
    if (this.terrainMesh) {
      const m = this.terrainMesh.material as THREE.MeshStandardMaterial;
      m.map = tex;
      m.vertexColors = false;
      m.needsUpdate = true;
      this.applySatelliteUvToTerrain();
    }
    this.satTex = tex;
    const st = this.lastSatTileStats;
    this.invalidate();
    return {
      canvasCache: st?.canvasCache ?? false,
      network: st?.network ?? -1,
      drawn: st?.drawn ?? -1,
      ms: Math.round(performance.now() - t0),
    };
  }

  /**
   * B3741：影像↔地形配准自证（探针/面板角标用）。
   *
   * `uvRect` 是**实际写进地形几何**的子矩形；`geoUvCorners` 是**从几何里读回来**的四个角，
   * 两者必须一致 —— 只报"我算了个 rect"不足以证明它真的生效。
   */
  getSatelliteUvInfo(): {
    uvRect: { u0: number; v0: number; u1: number; v1: number } | null;
    planBbox: [number, number, number, number] | null;
    demBbox: [number, number, number, number];
    geoUvCorners: { nw: [number, number]; ne: [number, number]; sw: [number, number]; se: [number, number] } | null;
    stretch: { x: number; y: number } | null;
    diagnostics: { applyCount: number; applyWithRect: number; terrainWidth: number; terrainDepth: number; hasMesh: boolean };
  } {
    const dem = this.config.dem.bbox as [number, number, number, number];
    let geoUvCorners: { nw: [number, number]; ne: [number, number]; sw: [number, number]; se: [number, number] } | null = null;
    const geo = this.terrainMesh?.geometry as THREE.BufferGeometry | undefined;
    const uv = geo?.getAttribute('uv') as THREE.BufferAttribute | undefined;
    const pos = geo?.getAttribute('position') as THREE.BufferAttribute | undefined;
    if (uv && pos) {
      // 按位置挑出四个角（PlaneGeometry 顶点顺序：行优先，但 rotateX 后仍按 X/Z 可辨）
      let nw = 0; let ne = 0; let sw = 0; let se = 0;
      for (let i = 0; i < pos.count; i += 1) {
        const x = pos.getX(i); const z = pos.getZ(i);
        if (x <= -this.terrainWidth / 2 + 1e-6) { if (z <= -this.terrainDepth / 2 + 1e-6) nw = i; else if (z >= this.terrainDepth / 2 - 1e-6) sw = i; }
        if (x >= this.terrainWidth / 2 - 1e-6) { if (z <= -this.terrainDepth / 2 + 1e-6) ne = i; else if (z >= this.terrainDepth / 2 - 1e-6) se = i; }
      }
      const at = (i: number): [number, number] => [uv.getX(i), uv.getY(i)];
      geoUvCorners = { nw: at(nw), ne: at(ne), sw: at(sw), se: at(se) };
    }
    const plan = this.satPlanBbox;
    const stretch = plan
      ? {
        x: (plan[2] - plan[0]) / (dem[2] - dem[0]),
        y: (plan[3] - plan[1]) / (dem[3] - dem[1]),
      }
      : null;
    return {
      uvRect: this.satUvRect, planBbox: plan, demBbox: dem, geoUvCorners, stretch,
      diagnostics: {
        applyCount: this.satUvApplyCount,
        applyWithRect: this.satUvApplyWithRect,
        terrainWidth: this.terrainWidth,
        terrainDepth: this.terrainDepth,
        hasMesh: !!this.terrainMesh,
      },
    };
  }

  /**
   * B1156：运行时应用本地正射影像（UI 导入入口调用）。
   * 解析→贴图→替换材质 map（释放旧纹理）；成功后返回实测 mPerPx 供角标展示。
   */
  async applyOrthoTexture(ortho: OrthoImage): Promise<number> {
    this.config.customOrtho = ortho;
    const canvas = orthoRgbaToCanvas(ortho);
    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;
    // B3741：正射画布覆盖 DEM 自身范围 → UV 恢复整幅
    this.satUvRect = null;
    if (this.terrainMesh) {
      const m = this.terrainMesh.material as THREE.MeshStandardMaterial;
      m.map = tex;
      m.vertexColors = false;
      m.needsUpdate = true;
      this.applySatelliteUvToTerrain();
    }
    this.satTex?.dispose();
    this.satTex = tex;
    this.invalidate();
    return ortho.mPerPx;
  }

  /** 顶点颜色 LUT（256 档，阶段六性能项：消除 1M 顶点循环内 THREE.Color 分配/lerp 开销） */
  private elevColorLUT: Float32Array | null = null;

  private getElevColorLUT(): Float32Array {
    if (!this.elevColorLUT) {
      const lut = new Float32Array(256 * 3);
      for (let i = 0; i < 256; i++) {
        const c = this.elevationColor(i / 255);
        lut[i * 3] = c.r;
        lut[i * 3 + 1] = c.g;
        lut[i * 3 + 2] = c.b;
      }
      this.elevColorLUT = lut;
    }
    return this.elevColorLUT;
  }

  /** 分帧构建令牌：新构建启动时递增，过期帧回调自动作废并释放几何 */
  private terrainBuildToken = 0;

  private scheduleFrame(cb: () => void): void {
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(cb);
    else setTimeout(cb, 0);
  }

  private elevationColor(t: number): THREE.Color {
    if (t < 0.25) {
      return new THREE.Color(COLOR.terrain_low).lerp(new THREE.Color(0x3fae72), t / 0.25);
    } else if (t < 0.55) {
      return new THREE.Color(0x3fae72).lerp(new THREE.Color(COLOR.terrain_mid), (t - 0.25) / 0.3);
    } else if (t < 0.85) {
      return new THREE.Color(COLOR.terrain_mid).lerp(new THREE.Color(COLOR.terrain_high), (t - 0.55) / 0.3);
    } else {
      return new THREE.Color(COLOR.terrain_high).lerp(new THREE.Color(COLOR.terrain_peak), (t - 0.85) / 0.15);
    }
  }

  // ─── R6-1 卫星影像贴图 ─────────────────

  /**
   * 从 ArcGIS World Imagery 获取卫星瓦片并合成 CanvasTexture。
   * Web Mercator 投影映射瓦片坐标，瓦片像素精确映射到地形 mesh UV。
   * UV(0,0)=地形西北, UV(1,1)=地形东南，与 PlaneGeometry+rotateX(-π/2)+translate 映射一致。
   */
  private async buildSatelliteTexture(): Promise<THREE.CanvasTexture | null> {
    // B1156：本地正射导入短路——存在 customOrtho 时优先使用（同一 bbox→UV 线性映射显示面），
    // 卫星瓦片链不发起请求；正射 5-15cm/px 优于卫星源极限 z17≈1.03m/px（B1150）
    if (this.config.customOrtho) {
      try {
        const canvas = orthoRgbaToCanvas(this.config.customOrtho);
        // B3741：正射导入的画布就是 DEM 自身范围 → UV 用整幅（0..1）
        this.satUvRect = null;
        const tex = new THREE.CanvasTexture(canvas);
        tex.anisotropy = 4;
        logger.info('Yin3D', `正射贴图已应用：${this.config.customOrtho.mPerPx.toFixed(3)}m/px${this.config.customOrtho.degraded ? '（已降采样）' : ''}`);
        return tex;
      } catch (e) {
        logger.warn('Yin3D', '正射贴图构建失败，回退卫星瓦片链', e);
      }
    }
    const { dem } = this.config;
    const [minLng, minLat, maxLng, maxLat] = dem.bbox;
    const dLat = maxLat - minLat;
    const dLng = maxLng - minLng;
    if (dLat < 1e-8 || dLng < 1e-8) return null;

    // zoom 按 bbox 跨度自适应：>0.5° → 11, >0.1° → 12, >0.02° → 13, >0.005° → 14,
    // >0.002° → 15, >0.0008° → 16, 否则 17
    // B1134：小 bbox 穴场级视图提升至 z15/16（ArcGIS 影像乡下常到 z16-17，
    // 服务端 satellite maxZ=22 放行）——高 zoom 瓦片原生分辨率减少上采样发糊；
    // B1150：穴场级再提至 z17（~1m/px 北纰30°，卫星源极限/城市正射级），
    // 瓦片数 >64 自动降 zoom 防刷屏（既有守卫不变）。
    // 诚实边界：无人机级 0.15m/px 需 z20+ 或本地无人机正射导入，在线卫星源不可达
    // （另评估正射影像导入通道）。
    // B3630：贴图计划（瓦片 → 画布目标矩形 + 纵向切条，Mercator→纬度线性），
    // 与 mesh UV / geoToScene / 龙脉共用同一套"经纬度线性"画布口径。
    const loadT0 = performance.now();
    const plan = buildSatellitePlan(dem.bbox, { offsetMeters: this.config.satelliteOffsetMeters ?? null });
    /**
     * B4341：把"贴图计划"的清晰度写成自证数（zoom / 瓦片数 / 每像素米数）。
     * 用户反馈"20km 视野卫星底图糊"——没有这几个数就只能靠感觉判断有没改善。
     */
    {
      const spanM = Math.max(
        (dem.bbox[2] - dem.bbox[0]) * 111320 * Math.cos((((dem.bbox[1] + dem.bbox[3]) / 2) * Math.PI) / 180),
        (dem.bbox[3] - dem.bbox[1]) * 111320,
      );
      this.layerCounters.satZoom = plan.zoom;
      this.layerCounters.satTiles = plan.tiles.length;
      this.layerCounters.satCanvas = plan.canvasW;
      this.layerCounters.satMPerPx = Math.round((spanM / Math.max(1, plan.canvasW)) * 10) / 10;
    }
    if (plan.tiles.length === 0) return null;
    // B3741：画布覆盖的是**瓦片对齐后的 bbox**（可能远大于 DEM bbox）→
    // 必须把 DEM 的子矩形换算成 UV，否则影像被拉伸/错位（用户反馈"龙脉和卫星贴合差"的根因）
    this.satUvRect = computeSatelliteUvRect(dem.bbox, plan);
    this.satPlanBbox = plan.bbox as [number, number, number, number];
    const { canvasW: cW, canvasH: cH, zoom } = plan;
    // B3640：计划签名不变的重复合成直接复用（省掉一次 5–12s 的贴图构建）
    const planKey = satellitePlanSignature({
      zoom, canvasW: cW, canvasH: cH, bbox: dem.bbox, offsetMeters: this.config.satelliteOffsetMeters ?? null,
    });
    if (this.satTex && planKey === this.lastSatPlanKey) {
      perfTrace('Yin3D', `卫星贴图复用（计划未变 ${planKey.split('|').slice(0, 2).join(' ')}）`);
      return this.satTex;
    }

    // B3742：合成画布跨挂载命中 → 直接建纹理（省掉 12–36 块解码 + 逐条绘制，实测 0.3–1.5s）
    let cachedCanvas = getCachedSatCanvas(planKey);
    // B3743：跨会话——模块缓存为空时先看 IDB 里的合成画布（1 次读 + 1 次解码）
    let canvasFromIdb = false;
    if (!cachedCanvas) {
      const blob = await this.satCanvasStore.getFromIdb(planKey);
      if (blob) {
        try {
          const bmp = await createImageBitmap(blob);
          const cv = document.createElement('canvas');
          cv.width = cW; cv.height = cH;
          const c2 = cv.getContext('2d');
          if (c2) { c2.drawImage(bmp, 0, 0, cW, cH); cachedCanvas = cv; canvasFromIdb = true; putCachedSatCanvas(planKey, cv); }
          if ('close' in bmp && typeof bmp.close === 'function') bmp.close();
        } catch { /* 解码失败 → 走瓦片合成 */ }
      }
    }
    if (cachedCanvas) {
      const hitTex = new THREE.CanvasTexture(cachedCanvas);
      hitTex.colorSpace = THREE.SRGBColorSpace;
      hitTex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy?.() ?? 1);
      hitTex.minFilter = THREE.LinearMipMapLinearFilter;
      hitTex.magFilter = THREE.LinearFilter;
      // 注意：缓存计数器是**累计值**（satTileCache.stats()），这里报的是**本次构建**的用量
      // （命中画布 = 本次 0 次网络、0 次内存/IDB 瓦片读），否则读的人会以为"命中还在下载"。
      this.lastSatTileStats = {
        total: plan.tiles.length, drawn: plan.tiles.length, failed: 0, zoom,
        inflightHits: this.satTileInflightHits,
        ms: Math.round(performance.now() - loadT0),
        memory: 0, idb: canvasFromIdb ? 1 : 0, network: 0,
        memSize: this.satTileCache.stats().memSize,
        canvasCache: canvasFromIdb ? 'idb' : true,
      };
      this.lastSatPlanKey = planKey;
      perfTrace('Yin3D', `卫星贴图命中合成缓存（${canvasFromIdb ? 'IDB 跨会话' : '内存同会话'} ${planKey.split('|').slice(0, 2).join(' ')}）`);
      return hitTex;
    }

    const canvas = document.createElement('canvas');
    canvas.width = cW;
    canvas.height = cH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#2d5016';
    ctx.fillRect(0, 0, cW, cH);

    // 服务端代理优先（客户端零直连）；构建期关闭代理时才直连 Esri
    const tileUrl = (z: number, tx: number, ty: number) => (TILE_PROXY_ENABLED
      ? `/api/tiles/satellite/${z}/${tx}/${ty}.png`
      : `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${ty}/${tx}`);
    const urls = plan.tiles.map((t) => tileUrl(zoom, t.tx, t.ty));
    // 中心优先：先给画面正中那块，用户先看到东西（而不是等最远那块）
    const txs = plan.tiles.map((t) => t.tx);
    const tys = plan.tiles.map((t) => t.ty);
    const center = {
      tx: Math.round((Math.min(...txs) + Math.max(...txs)) / 2),
      ty: Math.round((Math.min(...tys) + Math.max(...tys)) / 2),
    };

    // B3630：有界并发（默认 6，与浏览器每域名连接上限对齐）+ 内存/IDB 缓存 + 单块超时
    // B3644：取图期间降载（10fps）——这段时间屏幕上本来就只有半张贴图
    const prevCap = this.setRenderFpsCap(100);
    const loaded = await loadTilesBounded(urls, (u) => this.loadSatelliteTileImage(u), {
      concurrency: DEFAULT_TILE_CONCURRENCY,
      timeoutMs: DEFAULT_TILE_TIMEOUT_MS,
      center,
    }).finally(() => this.setRenderFpsCap(prevCap));

    // B3700：**取图与绘制分账**——"用时 8.4s" 到底卡在网络还是 canvas，一直没分开过
    const fetchMs = Math.round(performance.now() - loadT0);
    const drawT0 = performance.now();
    let drawn = 0;
    let failed = 0;
    loaded.forEach((res, i) => {
      const t = plan.tiles[i];
      const img = res.value;
      if (!img) { failed += 1; return; }
      drawn += 1;
      // 纵向逐条绘制（Mercator → 纬度线性），横向整幅（两边都线性）
      for (const strip of t.strips) {
        ctx.drawImage(img, 0, strip.sy, TILE_PX, strip.sh, t.dx, strip.dy, t.dw, strip.dh);
      }
    });
    const drawMs = Math.round(performance.now() - drawT0);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy?.() ?? 1);
    tex.minFilter = THREE.LinearMipMapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    const st = this.satTileCache.stats();
    logger.info('Yin3D', `卫星贴图合成完成: ${plan.tiles.length}块（成功 ${drawn} / 失败 ${failed}）${cW}×${cH}px zoom${zoom}`
      + ` ｜ 瓦片级命中 内存 ${st.memory} / IDB ${st.idb} / 网络 ${st.network}`
      + ` ｜ 画布缓存 miss（合成画布命中时走"命中合成缓存"那条，不会走到这里）`);
    if (failed > 0) {
      logger.warn('Yin3D', `${failed} 块卫星瓦片未取到（缺口按底色显示）—— 可能上游限流或网络慢，稍后重开可复用缓存`);
    }
    /**
     * B4399 —— **指标语义**：这一行的 `mem/idb/net` 是**瓦片级**计数，
     * 而"合成画布缓存有没有命中"是另一件事（命中会走上面那条 `命中合成缓存` 分支，压根不到这里）。
     *
     * 现场：探针看到 `缓存 mem0/idb0/net66` 就判"画布 IDB 缓存从不命中"，
     * 而实测直接读 IDB：`get(key)` 拿到 **726 KB JPEG**、`storeStats.idb = 1` ⇒ **缓存是好的**。
     * 现在把两者分开写：`canvasCache: 'miss'` + 日志里显式标注"瓦片级"，
     * 否则下一个读日志的人还会把它当"跨会话缓存失效"。
     */
    this.lastSatTileStats = {
      total: plan.tiles.length, drawn, failed, zoom, ms: Math.round(performance.now() - loadT0), ...st,
      inflightHits: this.satTileInflightHits, canvasCache: 'miss',
    };
    this.lastSatPlanKey = planKey;
    // B3742：只有**全部瓦片都到齐**才缓存画布（缺口画布缓存下来会长期错）
    if (failed === 0) {
      putCachedSatCanvas(planKey, canvas);
      // B3743：整张画布存 IDB（JPEG 0.92；失败不影响出图）
      try {
        canvas.toBlob((blob) => {
          if (blob) void this.satCanvasStore.putIdb(planKey, blob);
        }, 'image/jpeg', 0.92);
      } catch { /* 存不下就算了 */ }
    }
    perfTrace('Yin3D', `卫星贴图 ${plan.tiles.length} 块 成功${drawn}/失败${failed} zoom${zoom} 用时${this.lastSatTileStats.ms}ms（取图 ${fetchMs} + 绘制 ${drawMs}）瓦片级 mem${st.memory}/idb${st.idb}/net${st.network}｜画布缓存 miss`
      + `｜在飞复用 ${this.satTileInflightHits}`);
    return tex;
  }

  // ─── 经纬度 → 场景坐标 ───────────────────

  /**
   * 经纬度 → 场景坐标（M7 统一采样）：
   * 高程一律用 terrain.sampleElevationAt 双线性采样（与引擎/2D 同源，消除视角漂移），
   * liftM 为贴合余量（米，换算为场景单位）：0.3m 贴合余量替代旧固定浮高
   * p.y += 0.15（根因 R4），防 z-fighting 且不随视角/位置漂移（验收 §11.3）。
   */
  /** B1824：经纬距平方近似（度空间，排序收敛用，与 2D approxDistSq 同口径） */
  private approxLatLngDistSq(a: [number, number], b: [number, number]): number {
    const dLat = a[0] - b[0];
    const dLng = (a[1] - b[1]) * 0.82; // 中纬度经度修正
    return dLat * dLat + dLng * dLng;
  }

  private latlngToScene(lat: number, lng: number, liftM = 0): THREE.Vector3 {
    const { dem, terrainScale, exaggeration } = this.config;

    // 统一地理映射（等距圆柱米制），龙脉/穴位/水口/砂/过峡全部经此落位
    const p = geoToScene(lat, lng, dem.bbox, terrainScale);

    // 统一双线性高程采样（公共化；NaN 回退 elevMin 保持旧行为）
    const elev = sampleElevationAt(dem, lat, lng, this.elevMin);
    const y = projectElevationY(elev, this.elevMin, this.elevMax, exaggeration, this.terrainWidth);
    if (liftM > 0) {
      // 贴合余量（米 → 场景单位）：避免 z-fighting，且随地形起伏贴合（非固定浮高）
      const liftScene = projectElevationY(liftM, 0, Math.max(1, this.elevMax - this.elevMin), exaggeration, this.terrainWidth);
      return new THREE.Vector3(p.x, y + liftScene, p.z);
    }
    return new THREE.Vector3(p.x, y, p.z);
  }

  // ─── 龙脉 3D ─────────────────────────────

  /** 渐变天空穹顶（替代纯色背景，天顶深蓝→地平线黛蓝渐变） */
  private buildSkyDome(): void {
    const skyGeo = new THREE.SphereGeometry(900, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x060d1f) },
        horizonColor: { value: new THREE.Color(0x1e3a5f) },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 horizonColor;
        varying vec3 vWorldPos;
        void main() {
          float h = clamp(normalize(vWorldPos).y, 0.0, 1.0);
          gl_FragColor = vec4(mix(horizonColor, topColor, pow(h, 0.55)), 1.0);
        }
      `,
    });
    const sky = new THREE.Mesh(skyGeo, skyMat);
    sky.renderOrder = -1;
    this.scene.add(sky);
  }

  /** 路径预平滑（滑动平均，消除网格采样带来的锯齿） */
  private smoothPathPoints(points: THREE.Vector3[], passes = 2): THREE.Vector3[] {
    if (points.length < 3) return points;
    let pts = points;
    for (let pass = 0; pass < passes; pass++) {
      const out: THREE.Vector3[] = [pts[0].clone()];
      for (let i = 1; i < pts.length - 1; i++) {
        out.push(new THREE.Vector3(
          (pts[i - 1].x + pts[i].x * 2 + pts[i + 1].x) / 4,
          (pts[i - 1].y + pts[i].y * 2 + pts[i + 1].y) / 4,
          (pts[i - 1].z + pts[i].z * 2 + pts[i + 1].z) / 4,
        ));
      }
      out.push(pts[pts.length - 1].clone());
      pts = out;
    }
    return pts;
  }

  private buildDragonVeins(): void {
    const group = this.layers.get('dragonVeins')!;
    const { dragonVeins, dragonLineScale, mainVeinMinRadius, branchVeinMinRadius, sandVeinMinRadius, maxVisibleVeins } = this.config;
    this.qiPaths = [];
    this.qiPathMeta = [];
    this.qiPathCounts = [];
    this.qiPathOffsets = [];
    this.waterRenderPaths = [];
    this.gorgePositions = [];
    this.veinScaleUniform.value = Math.max(0.2, Math.min(3, dragonLineScale));

    // 线路降噪：主脉全保留，支脉/砂脉按 strength 降序按配额截断（支脉50%/砂脉30%），避免同屏线路过密
    const mains = dragonVeins.filter(v => v.level === 'main');
    const branches = dragonVeins.filter(v => v.level === 'branch')
      .sort((a, b) => (b.strength ?? 0) - (a.strength ?? 0))
      .slice(0, Math.max(1, Math.floor(maxVisibleVeins * 0.5)));
    const sands = dragonVeins.filter(v => v.level === 'sand')
      .sort((a, b) => (b.strength ?? 0) - (a.strength ?? 0))
      .slice(0, Math.max(1, Math.floor(maxVisibleVeins * 0.3)));
    const visibleVeins = [...mains, ...branches, ...sands].slice(0, maxVisibleVeins);

    for (const vein of visibleVeins) {
      if (!vein.path || vein.path.length < 2) continue;

      const points: THREE.Vector3[] = [];
      // B3744：按 DEM 网格加密后再采样高程。
      // 20km 场景一条主脉只有 16 个点（≈1.2km 一段），中间没有高程采样 →
      // 管道会浮在山脊上/切进谷里（用户反馈"贴合差、表示效果差"）。
      const veinDens = densifyPathForDemDetailed(
        vein.path as Array<[number, number]>,
        this.config.dem.bbox as [number, number, number, number],
        this.config.dem.width,
        this.config.dem.height,
      );
      /**
       * B5664（复审 MAP-01）：**预算不满足时要报出来**（实际最大步长/超限段数），
       * 不能静默缩步还宣称"半格"。写入 layerCounters 供探针/审计读取。
       */
      this.layerCounters.densifyMaxStepDeg = Math.max(
        this.layerCounters.densifyMaxStepDeg ?? 0, veinDens.stats.maxStepDeg,
      );
      this.layerCounters.densifyOverLimitSegments =
        (this.layerCounters.densifyOverLimitSegments ?? 0) + veinDens.stats.overLimitSegments;
      const veinPath = veinDens.path;
      for (const [lat, lng] of veinPath) {
        const p = this.latlngToScene(lat, lng, 0.3); // 0.3m 贴合余量（替代旧固定浮高 0.15）
        points.push(p);
      }
      // 预平滑消除 DEM 网格采样锯齿
      const smoothed = this.smoothPathPoints(points);

      // 管道几何：基础半径 × strength 因子（0.5~1.0）× 全局比例，主/支/砂分层差异化
      // strength 数据量纲可能是 0~100（引擎输出）或 0~1，先归一化再计算，避免半径爆大
      const baseRadius = vein.level === 'main' ? mainVeinMinRadius
        : vein.level === 'branch' ? branchVeinMinRadius : sandVeinMinRadius;
      const strengthFactor = 0.5 + normalizeVeinStrength(vein.strength) * 0.5;
      // 建管半径不含 dragonLineScale：粗细经共享材质 uLineScale uniform 顶点位移缩放（免重建）
      const radius = Math.max(0.015, Math.min(baseRadius * strengthFactor, baseRadius * 1.2));

      /**
       * CatmullRomCurve3 平滑（低张力）；自适应细分：纵向 ≤150、径向 8（性能预算）
       *
       * B4439 —— **否证记录（别再重试）**：曾试过把曲线类型改 `centripetal`（向心参数化"抑制尖角过冲"），
       * 实测秦始皇陵主脉渲染曲线到报告路径的偏差 **61m → 62m（无改善，噪声内）** ⇒ 已 `git revert`。
       * 现状偏差（同地块）：`max 61m / p95 54m`，而该地块 DEM 网格 **227m**（gridCap 缩放）⇒ **0.27 格**，
       * 属"贴合"。真正的偏差来源是 `smoothPathPoints` 抽稀，不是曲线类型；若将来要压，
       * 得先改抽稀（并保持 B3744 的加密收益）。度量入口：`getVeinPathDeviation()`
       * + 探针 `scripts/probe_b4439_vein_path_deviation.mjs`。
       */
      const curve = new THREE.CatmullRomCurve3(smoothed, false, 'catmullrom', 0.35);
      const tubeGeo = new THREE.TubeGeometry(
        curve,
        Math.min(Math.max(smoothed.length * 4, 48), 150),
        radius,
        8,
        false,
      );
      // 每顶点半径 attribute：供共享材质沿法线位移实现粗细缩放
      const aRadius = new Float32Array(tubeGeo.attributes.position.count).fill(radius);
      tubeGeo.setAttribute('aRadius', new THREE.BufferAttribute(aRadius, 1));

      // B4439：登记「渲染曲线 ↔ 报告路径」，供偏差自证（不改渲染）
      this.veinPathRecords.push({ curve, path: veinPath as Array<[number, number]>, level: vein.level, name: vein.name });

      // 保存主脉曲线供龙脉追踪动画使用
      if (vein.level === 'main' && !this.mainVeinCurve) {
        this.mainVeinCurve = curve;
        this.dragonForm = this.classifyDragonForm(smoothed);
      }

      // T6.3：仅低保真/截断脉克隆共享材质降透明度（正常档直接复用共享材质，不污染其他脉）
      const veinStyle = veinRenderStyle(vein);
      let mat = this.getVeinMaterial(
        vein.level === 'main' ? 'main' : vein.level === 'branch' ? 'branch' : 'sand',
      );
      if (vein.truncated || (vein.pathFidelity ?? 0) > 1) {
        mat = mat.clone(); // 共享材质 transparent 恒为 true，clone 继承，无需重设
        mat.opacity = veinStyle.opacity;
      }

      const tube = new THREE.Mesh(tubeGeo, mat);
      tube.castShadow = true;
      // B3824：龙脉管补 type（直方图里原先是一坨 `dragonVeins Mesh 9`，连"是什么"都看不出）；
      // 不做合批：每根管有独立 LOD 半径属性（`veinLodMeshes` 逐帧改写）与独立透明度。
      tube.userData = { type: 'dragon_vein_tube', level: vein.level, name: vein.name };
      group.add(tube);

      // T7.2：距离 LOD 记录（路径中点作距离参考；update 每 15 帧改写 aRadius 免重建）
      this.veinLodMeshes.push({
        mesh: tube,
        baseRadius: radius,
        center: smoothed[Math.floor(smoothed.length / 2)],
      });

      // B4503：**龙脉输入/产出计数**（此前只有"层里有 N 个对象"，看不出"报告 N 条 → 画了 M 条"）
      this.layerCounters.dragonVeinsIn = this.config.dragonVeins.length;
      this.layerCounters.dragonVeinsDrawn = (this.layerCounters.dragonVeinsDrawn ?? 0) + 1;

      // 过峡位置收集（循环后统一 InstancedMesh 落图 + 追踪动画驻留点）
      if (vein.gorges) {
        for (const [gLat, gLng] of vein.gorges) {
          const pos = this.latlngToScene(gLat, gLng);
          pos.y += 0.5;
          this.gorgePositions.push(pos);
        }
      }

      // 保存路径供粒子动画（合成参考脉为低置信兜底，不参与行气动画）
      if (!vein.synthetic && (vein.level === 'main' || vein.level === 'branch')) {
        const sampledPath: THREE.Vector3[] = [];
        for (let t = 0; t <= 1; t += 0.02) {
          sampledPath.push(curve.getPoint(t));
        }
        this.qiPaths.push(sampledPath);
        // B1228：记录脉级+场景弧长（粒子密度按形法规则调制：主脉密于支脉、长脉密于短脉）
        this.qiPathMeta.push({ level: vein.level, curveLength: curve.getLength() });
      }
    }

    // 过峡金环：同类一次 draw call（InstancedMesh）
    if (this.gorgePositions.length > 0) {
      const gorgesGroup = this.layers.get('gorges')!;
      const ringGeo = new THREE.TorusGeometry(0.4, 0.08, 8, 16);
      const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd700, transparent: true, opacity: 0.7 });
      const inst = new THREE.InstancedMesh(ringGeo, ringMat, this.gorgePositions.length);
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
      const s = new THREE.Vector3(1, 1, 1);
      this.gorgePositions.forEach((p, i) => { m.compose(p, q, s); inst.setMatrixAt(i, m); });
      inst.instanceMatrix.needsUpdate = true;
      inst.userData = { type: 'gorge_instanced' };
      gorgesGroup.add(inst);
      /**
       * B4641 —— **过峡此前只有金环、没有文字标识**（用户："缺失标识或没有标注清楚"）。
       * 金环仍合批；文字纹理不能合批 ⇒ 只给**前 6 个**过峡加"过峡"字样（防拥挤）。
       */
      const gorgeLabelCap = Math.min(6, this.gorgePositions.length);
      for (let gi = 0; gi < gorgeLabelCap; gi++) {
        const gp = this.gorgePositions[gi];
        const sp = this.makeTextSprite('过峡', { color: '#fde68a', bg: 'rgba(2,6,23,0.72)', scale: 0.52 });
        if (!sp) continue;
        sp.position.set(gp.x, gp.y + 1.1, gp.z);   // 贴地 +1.1（与其它标签同口径）
        sp.userData = { type: 'gorge_label' };
        gorgesGroup.add(sp);
      }
      this.layerCounters.gorgeLabels = gorgeLabelCap;
    }

    // B1429：缠护脊线（与主龙脉平行的次级山脊，随龙脉组渲染；advisory-only）
    this.buildWrappingRidges();
  }

  /**
   * B1429：缠护脊线 ribbon（dragonVeins 组内）。
   * 样式锁定：颜色 indigo #6366f1、lift 4m（经 latlngToScene 随夸张系数烘焙，不悬空/穿地）、
   * 透明度 0.5、userData.type='wrapping_ridge'；随「龙脉」图例开关（dragonVeins 组可见性）。
   */
  private buildWrappingRidges(): void {
    const group = this.layers.get('dragonVeins')!;
    // 幂等清理：移除旧的缠护脊 ribbon（buildDragonVeins 整组清理之外的防御性兜底）
    for (let i = group.children.length - 1; i >= 0; i--) {
      const c = group.children[i];
      if ((c.userData as { type?: string })?.type !== 'wrapping_ridge') continue;
      group.children.splice(i, 1);
      const anyC = c as unknown as { geometry?: THREE.BufferGeometry; material?: THREE.Material | THREE.Material[] };
      anyC.geometry?.dispose();
      if (Array.isArray(anyC.material)) anyC.material.forEach((m) => m.dispose());
      else anyC.material?.dispose();
    }

    const wr = this.config.wrappingRidges;
    if (!wr || (!wr.left.length && !wr.right.length)) return;

    const W = 0.06; // ribbon 半宽（米→场景，与脊谷线基宽同量级）
    const LIFT = 4; // 抬高 4m（随夸张烘焙）
    const COLOR = 0x6366f1;
    const OPACITY = 0.5;
    for (const line of [...wr.left, ...wr.right]) {
      if (!line.pts || line.pts.length < 2) continue;
      const pts = line.pts.map(([lat, lng]) => this.latlngToScene(lat, lng, LIFT));
      const verts: number[] = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[i]; const p1 = pts[i + 1];
        const dir = p1.clone().sub(p0);
        if (dir.lengthSq() < 1e-10) continue;
        /**
         * B4623 —— **把"陡坡"量出来**（当前只有截图与"计数 0"两条证据，缺一个数值判据）。
         * 斜率 = |Δy| / 水平距离（场景单位）；>1 即 45° 以上。只为观测，**不改任何绘制**。
         */
        {
          const dy = Math.abs(p1.y - p0.y);
          const horiz = Math.hypot(p1.x - p0.x, p1.z - p0.z);
          if (horiz > 1e-6) {
            this.hydroSegments = (this.hydroSegments ?? 0) + 1;
            if (dy / horiz > 1) this.hydroSteepSegments = (this.hydroSteepSegments ?? 0) + 1;
            if (dy / horiz > this.hydroMaxSlope) this.hydroMaxSlope = dy / horiz;
          }
        }
        dir.normalize();
        const perp = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(W);
        verts.push(
          p0.x + perp.x, p0.y, p0.z + perp.z, p0.x - perp.x, p0.y, p0.z - perp.z, p1.x + perp.x, p1.y, p1.z + perp.z,
          p0.x - perp.x, p0.y, p0.z - perp.z, p1.x - perp.x, p1.y, p1.z - perp.z, p1.x + perp.x, p1.y, p1.z + perp.z,
        );
      }
      if (verts.length < 9) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      geo.computeVertexNormals();
      const mat = new THREE.MeshBasicMaterial({ color: COLOR, transparent: true, opacity: OPACITY, side: THREE.DoubleSide, depthWrite: false });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.userData = { type: 'wrapping_ridge', side: line.side, layer: line.layer };
      group.add(mesh);
    }
  }

  /** 龙脉共享材质（干/支/砂）：onBeforeCompile 注入 uLineScale 顶点位移实现全局粗细调节 */
  private getVeinMaterial(level: 'main' | 'branch' | 'sand'): THREE.MeshStandardMaterial {
    const cached = this.veinMaterials[level];
    if (cached) return cached;
    const color = level === 'main' ? COLOR.dragonMain
      : level === 'branch' ? COLOR.dragonBranch : COLOR.dragonSand;
    const mat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: level === 'main' ? 0.55 : 0.18,
      transparent: true,
      // B1201：降彩色路径视觉权重（白色向量场为主角）
      opacity: level === 'main' ? 0.68 : level === 'branch' ? 0.4 : 0.22,
      roughness: 0.4,
      metalness: 0.2,
    });
    // B1201：主脉飞线扫尾（亮度带沿管长 uv.x 循环移动——「龙气行度」流动感）
    // B1210：支脉/砂脉同步注入弱幅流动脉冲（用户参考图「红色龙气支流路径会有脉冲或流动感」；
    //        幅度按层级递减 branch 0.5 / sand 0.28，速度略慢于主脉，不抢白色向量场主角）
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uLineScale = this.veinScaleUniform;
      if (level === 'main') {
        if (!this.veinFlowUniform) this.veinFlowUniform = { value: 0 };
        shader.uniforms.uFlowTime = this.veinFlowUniform;
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying float vTu;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTu = uv.x;');
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform float uFlowTime;\nvarying float vTu;')
          .replace('#include <emissivemap_fragment>', [
            '#include <emissivemap_fragment>',
            'float fd = abs(fract(vTu - uFlowTime * 0.22) - 0.5);',
            'totalEmissiveRadiance += vec3(1.0, 0.85, 0.55) * exp(-fd * fd * 90.0) * 1.6;',
          ].join('\n'));
      } else {
        // B1210：支脉/砂脉流动脉冲（共享 uBranchFlow uniform）
        if (!this.veinBranchFlowUniform) this.veinBranchFlowUniform = { value: 0 };
        shader.uniforms.uBranchFlow = this.veinBranchFlowUniform;
        const amp = level === 'branch' ? 0.5 : 0.28;
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying float vTu;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTu = uv.x;');
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform float uBranchFlow;\nvarying float vTu;')
          .replace('#include <emissivemap_fragment>', [
            '#include <emissivemap_fragment>',
            `float bfd = abs(fract(vTu - uBranchFlow * 0.16) - 0.5);`,
            `totalEmissiveRadiance += vec3(1.0, 0.8, 0.5) * exp(-bfd * bfd * 60.0) * ${amp.toFixed(2)};`,
          ].join('\n'));
      }
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aRadius;\nuniform float uLineScale;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normal * aRadius * (uLineScale - 1.0);');
    };
    this.veinMaterials[level] = mat;
    return mat;
  }

  // ─── 龙形态分类（行龙/卧龙/回龙） ───────

  /**
   * 根据主脉路径几何特征判断龙形态：
   * - 回龙：首尾方向反转超过 120°（龙身回转顾祖）
   * - 行龙：高程起伏大且路径较长（奔腾行度）
   * - 卧龙：高程平缓（伏而不动）
   */
  private classifyDragonForm(points: THREE.Vector3[]): string {
    if (points.length < 3) return '卧龙';
    const startDir = points[Math.min(2, points.length - 1)].clone().sub(points[0]).setY(0).normalize();
    const endDir = points[points.length - 1].clone().sub(points[Math.max(0, points.length - 3)]).setY(0).normalize();
    const angle = startDir.angleTo(endDir) * 180 / Math.PI;
    if (angle > 120) return '回龙';

    // 高程起伏：相邻点 Y 差累计 / 总长度
    let undulation = 0, length = 0;
    for (let i = 1; i < points.length; i++) {
      undulation += Math.abs(points[i].y - points[i - 1].y);
      length += points[i].distanceTo(points[i - 1]);
    }
    const ratio = length > 0 ? undulation / length : 0;
    return ratio > 0.08 ? '行龙' : '卧龙';
  }

  /** 获取龙形态描述 */
  getDragonForm(): string {
    return this.dragonForm;
  }

  // ─── 穴位 3D ─────────────────────────────

  private buildXuePoints(): void {
    const group = this.layers.get('xuePoints')!;
    const { xuePoints, activeXueIndex } = this.config;
    this.xuePulseRings = []; // B1200：重建防护（穴位增量更新时防脉冲环堆积）

    for (let i = 0; i < xuePoints.length; i++) {
      const pt = xuePoints[i];
      if (!pt.coordinates) continue;
      const pos = this.latlngToScene(pt.coordinates[0], pt.coordinates[1], 0.3);
      const isActive = i === activeXueIndex;
      const score = pt.score || 0;

      // 柱体高度 = 评分映射
      const h = 0.5 + (score / 100) * 2.5;
      const r = isActive ? 0.35 : 0.2;

      // 八角柱（风水吉祥造型）
      const cylGeo = new THREE.CylinderGeometry(r * 0.6, r, h, 8);
      const baseColor = score >= 80 ? 0x22c55e : score >= 60 ? 0xeab308 : score >= 40 ? 0xf97316 : 0xef4444;
      const cylMat = new THREE.MeshStandardMaterial({
        color: baseColor,
        emissive: baseColor,
        emissiveIntensity: isActive ? 0.5 : 0.2,
        transparent: true,
        opacity: 0.9,
        roughness: 0.3,
        metalness: 0.4,
      });
      const cyl = new THREE.Mesh(cylGeo, cylMat);
      cyl.position.set(pos.x, pos.y + h / 2, pos.z);
      cyl.castShadow = true;
      cyl.userData = { type: 'xue', index: i, score };
      group.add(cyl);

      // 底座光圈
      const ringGeo = new THREE.RingGeometry(r * 1.2, r * 2.0, 32);
      const ringMat = new THREE.MeshBasicMaterial({
        color: baseColor, transparent: true, opacity: 0.25, side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(pos.x, pos.y + 0.05, pos.z);
      group.add(ring);

      // B1200：活跃候选穴红色发光脉冲环（参考图「候选穴红色圆环高亮」对标；
      // scale 呼吸由 renderFrame 推进，配合既有金色顶球双重高亮）
      if (isActive) {
        const pulseGeo = new THREE.RingGeometry(r * 2.2, r * 2.9, 40);
        const pulseMat = new THREE.MeshBasicMaterial({
          color: 0xef4444, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false,
        });
        const pulse = new THREE.Mesh(pulseGeo, pulseMat);
        pulse.rotation.x = -Math.PI / 2;
        pulse.position.set(pos.x, pos.y + 0.08, pos.z);
        pulse.userData = { type: 'xue_pulse_ring', index: i };
        group.add(pulse);
        this.xuePulseRings.push(pulse);
      }

      // 顶部发光球（活跃穴位）
      if (isActive) {
        const sphereGeo = new THREE.SphereGeometry(r * 0.5, 16, 16);
        const sphereMat = new THREE.MeshBasicMaterial({
          color: 0xffd700, transparent: true, opacity: 0.8,
        });
        const sphere = new THREE.Mesh(sphereGeo, sphereMat);
        sphere.position.set(pos.x, pos.y + h + r * 0.5, pos.z);
        sphere.userData = { type: 'xue_glow', index: i };
        group.add(sphere);
      }
    }
  }

  // ─── 四象方位 ────────────────────────────

  private buildFourSymbols(): void {
    const { fourSymbols, xuePoints, activeXueIndex, facing } = this.config;
    if (!fourSymbols) return;
    const group = this.layers.get('fourSymbols')!;

    // 以活跃穴位为中心
    const xue = xuePoints[activeXueIndex];
    if (!xue?.coordinates) return;
    const center = this.latlngToScene(xue.coordinates[0], xue.coordinates[1]);
    const dist = this.terrainWidth * 0.2; // 四象标记距离

    const facingRad = (facing ?? 180) * Math.PI / 180;

    // 四象配置：前(朱雀)后(玄武)左(青龙)右(白虎)
    const symbols: { name: string; key: 'qinglong' | 'baihu' | 'zhuque' | 'xuanwu'; color: number; angleOffset: number }[] = [
      { name: '朱雀', key: 'zhuque', color: COLOR.zhuque, angleOffset: 0 },
      { name: '玄武', key: 'xuanwu', color: COLOR.xuanwu, angleOffset: Math.PI },
      { name: '青龙', key: 'qinglong', color: COLOR.qinglong, angleOffset: -Math.PI / 2 },
      { name: '白虎', key: 'baihu', color: COLOR.baihu, angleOffset: Math.PI / 2 },
    ];

    for (const sym of symbols) {
      const data: SymbolFeature = fourSymbols[sym.key];
      if (!data) continue;
      const score = data.score ?? 0;
      const angle = facingRad + sym.angleOffset;

      const x = center.x + dist * Math.sin(angle);
      const z = center.z - dist * Math.cos(angle);
      // B1232：贴地修复——标记位置反算地理坐标后采样该处地形高程（旧用穴位点高程+0.5，
      //   山坡场景悬空/入地，夸张模式下放大；与 B1229 箭头悬空同根因）
      const markGeo = sceneToGeo(x, z, this.config.dem.bbox as [number, number, number, number], this.config.terrainScale);
      const markGround = this.latlngToScene(markGeo.lat, markGeo.lng);
      const y = markGround.y + 0.5;

      // 锥形方向指示器 (高度 = 评分)
      const h = 0.8 + (score / 100) * 1.5;
      const coneGeo = new THREE.ConeGeometry(0.3, h, 6);
      const coneMat = new THREE.MeshStandardMaterial({
        color: sym.color,
        emissive: sym.color,
        emissiveIntensity: 0.2,
        transparent: true,
        opacity: 0.75,
        roughness: 0.5,
      });
      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.position.set(x, y + h / 2, z);
      cone.userData = { type: 'fourSymbol', name: sym.name, score };
      group.add(cone);

      // B1206：四神发光球体（用户参考图对标「青龙白虎朱雀玄武球体」）——
      // 评分驱动半径/发光强度；锥体保留为朝向指示，球体为基准图形态主视觉，点击同弹四神详情
      const sr = 0.22 + (score / 100) * 0.28;
      const sphereGeo = new THREE.SphereGeometry(sr, 16, 12);
      const sphereMat = new THREE.MeshStandardMaterial({
        color: sym.color, emissive: sym.color,
        emissiveIntensity: 0.35 + (score / 100) * 0.4,
        transparent: true, opacity: 0.9, roughness: 0.35,
      });
      const sphere = new THREE.Mesh(sphereGeo, sphereMat);
      sphere.position.set(x, y + h + sr + 0.1, z);
      sphere.userData = { type: 'fourSymbol', name: sym.name, score };
      group.add(sphere);

      // 四象扇区低多边形色块罩（90°扇面，透明度 0.15，藏风聚水方位表达）
      // CircleGeometry 在 XY 平面，rotateX(-π/2) 后 t 角对应场景方位 β = π/2 - t
      const sectorGeo = new THREE.CircleGeometry(dist * 1.2, 10, Math.PI / 4 - angle, Math.PI / 2);
      sectorGeo.rotateX(-Math.PI / 2);
      const sectorMat = new THREE.MeshBasicMaterial({
        color: sym.color, transparent: true, opacity: 0.15,
        side: THREE.DoubleSide, depthWrite: false,
      });
      const sector = new THREE.Mesh(sectorGeo, sectorMat);
      sector.position.set(center.x, center.y + 0.15, center.z);
      sector.userData = { type: 'fourSymbol_sector', name: sym.name };
      group.add(sector);

      // 文字标签 (Sprite)
      const label = this.createTextSprite(`${sym.name}\n${score}分`, sym.color);
      label.position.set(x, y + h + 0.6, z);
      label.scale.set(2, 0.8, 1);
      group.add(label);
      this.labelSprites.push({ sprite: label, priority: 3 });

      // 连接线到中心
      const lineGeo = new THREE.BufferGeometry().setFromPoints([
        center.clone().setY(center.y + 0.3),
        new THREE.Vector3(x, y, z),
      ]);
      const lineMat = new THREE.LineBasicMaterial({
        color: sym.color, transparent: true, opacity: 0.3,
      });
      group.add(new THREE.Line(lineGeo, lineMat));
    }
  }

  // ─── R4 物理环境图层（OSM 水体/道路 + R2a 手动特征） ───

  /** 折线 → 贴地三角带缎带（道路/OSM水体/手动折线共用），点数降采样至 ≤200 */
  private buildRibbonMesh(
    path: [number, number][],
    widthScene: number,
    yOffset: number,
    material: THREE.Material,
  ): THREE.Mesh | null {
    if (!path || path.length < 2) return null;
    const stride = Math.max(1, Math.ceil(path.length / 200));
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < path.length; i += stride) {
      const [lat, lng] = path[i];
      if (typeof lat !== 'number' || typeof lng !== 'number') continue;
      const p = this.latlngToScene(lat, lng);
      p.y += yOffset;
      pts.push(p);
    }
    if (pts.length < 2) return null;
    const verts: number[] = [];
    const uvs: number[] = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i], p1 = pts[i + 1];
      const dir = p1.clone().sub(p0).setY(0);
      if (dir.lengthSq() < 1e-10) continue;
      dir.normalize();
      const perp = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(widthScene / 2);
      const a = p0.clone().add(perp), b = p0.clone().sub(perp);
      const c = p1.clone().add(perp), d = p1.clone().sub(perp);
      const t0 = i / (pts.length - 1), t1 = (i + 1) / (pts.length - 1);
      verts.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
      verts.push(b.x, b.y, b.z, d.x, d.y, d.z, c.x, c.y, c.z);
      uvs.push(0, t0, 1, t0, 0, t1, 1, t0, 1, t1, 0, t1);
    }
    if (verts.length === 0) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, material);
  }

  /** R4：OSM 水体几何 → 蓝色半透明贴地缎带（并入 water 图层，与既有水系开关联动） */
  private buildOSMWater(): void {
    const group = this.layers.get('water')!;
    const { osmWaterBodies } = this.config;
    if (!osmWaterBodies.length) {
      // B1200：OSM 水系矢量缺失时诚实提示（用户反馈「真实大河未被标识」常因矢量数据为空——卫星底图的河非系统标注）
      console.warn('[B1200] OSM 水系矢量数据为空：启用 B1343 DEM 水文提取兑底（不再死路）');
      // B1343：结构性兑底——OSM 缺数据区域直接从 DEM 提取水系（填洼→D8→汇流累积→阈值矢量化）
      this.buildDEMStreamFallback();
      return;
    }
    // B1200：水系视觉增强（用户反馈「真实大河清晰可见却未被高亮为水脉」）——
    // 宽度按场景比例放大 + 发光强度提升 + 大河外圈光晕带（半透明宽缎带垫底）
    // B2759：waterScale 钳 30——旧 terrainWidth*0.02 在 20km 级大场景=400m，OSM 面片/DEM
    //   兑底 Tube 半径数百米级 → 蓝色巨管连片盖山（B2758 实机复验截图实证）；spec② 半径
    //   物理量级 6-15m，钳 30 保 B1846 细场景校准观感（细场景 scale 60-100 → 钳后 24-36m
    //   仍清晰）并根除大场景巨管。
    // B2759：waterScale 钳 30；B3304：再加「物理 150m / 场景宽 3.5%」上限——
    // 20km 祖山场景旧值 river 宽 6.8 场景单位（≈680m）→ 缎带+光晕连片盖山，本轮压到 2.5u（250m）。
    const maxWidthUnits = waterRibbonMaxWidthUnits(this.terrainWidth, this.config.terrainScale);
    const waterScale = effectiveWaterScale(Math.max(1, Math.min(30, this.terrainWidth * 0.02)), maxWidthUnits);
    // B1229：水系再增强（用户对标参考图「蓝色宽带河流必须比龙脉醒目」）
    // B3304：透明度回到 spec② 带内（0.8→0.72），光晕 3.4→2.2 倍、透明 0.2→0.12
    /**
     * B4343 —— **有真实河宽（OSM `width`）就按真实宽度**，没有才用示意宽度。
     *
     * 换算：场景单位 1 ≈ `waterScale` 米（`waterScale` 由 terrainScale 推得），
     * 因此 `widthM / waterScale` 是"该河宽对应的场景单位"，再乘 4（B2759/B3304 的历史观感系数），
     * 夹在 [0.25, 2.5] 防极端值（`width=5000` 或 `width=1` 都不该把缎带画成怪形）。
     * 说明：OSM 的 `width` 只在**部分**河道上有值，缺失时回退到"类型 + 距离"的示意宽度（诚实）。
     */
    const widthOf = (t?: string, widthM?: number): number =>
      widthM !== undefined
        ? Math.max(0.25, Math.min(2.5, (widthM / Math.max(1, waterScale)) * 4))
        : (t === 'river' ? 1.7 : (t === 'canal' || t === 'reservoir' || t === 'lake') ? 1.0 : 0.6) * waterScale * 0.55;   // B4339b：整体减宽 45% // B1846：1.6/0.9/0.5→1.7/1.0/0.6（实机回调）；B2454 修复：行内注释曾吞 `* waterScale` 导致尺度因子失效，移至注释尾恢复
    const mat = new THREE.MeshStandardMaterial({
      color: COLOR.water, emissive: COLOR.waterGlow, emissiveIntensity: 0.7,
      transparent: true, opacity: 0.5, side: THREE.DoubleSide, roughness: 0.2, metalness: 0.1, // B4339b：0.72→0.5（让卫星贴图透出来）
    });
    const haloMat = new THREE.MeshBasicMaterial({
      color: COLOR.waterGlow, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false,
    });
    /**
     * B3795：**OSM 水体按材质合批**（≤20 条各一个 Mesh → 主体 1 + 光晕 1）。
     *
     * 依据（三条都成立才动手）：
     *  ① 几何差异只在"路径 + 宽度"上，宽度在 `buildRibbonMesh` 内部就烘进顶点，材质相同；
     *  ② `userData.name` **没有任何读者**——`raycastAt` 没有 `osm_water` 分支，
     *     前端也没有 `selectedInfo.type === 'osm_water'`（全仓只在此处写入、从未读取）；
     *  ③ 光晕同样共用 `haloMat`。
     * 所以把顶点搬进两个 bucket（主体/光晕），各建一个 Mesh 即可，观感不变；
     * 名称仍保留在 `userData.names` 里，调试时能看出"这条大河在不在"。
     */
    const osmPos: number[] = [];
    const osmHaloPos: number[] = [];
    const osmNames: string[] = [];
    /**
     * B4588 —— OSM 水体**不再只画 20 条**（西湖实测 62 条 ⇒ 42 条静默不见，用户看到的就是"3D 元素不完整"）。
     * 合批早已是"两组 bucket 各一个 Mesh"，条数增加**不增加 draw call**；
     * 上限抬到 120 只为防极端密集城区失控，且**丢弃数必须可见**（B4503 口径）。
     */
    // B4591：实测（明孝陵 40km）OSM 水体 795 条 —— 上限 120 仍丢 675 条 ⇒ 抬到 800（合批不增 draw call）
    const OSM_WATER_MAX = 800;
    const waterKept = Math.min(OSM_WATER_MAX, osmWaterBodies.length);
    this.layerCounters.waterOsmBodies = waterKept;
    this.layerCounters.waterOsmDropped = Math.max(0, osmWaterBodies.length - waterKept);
    const collect = (mesh: THREE.Mesh | null, into: number[]): void => {
      if (!mesh) return;
      const posAttr = mesh.geometry.getAttribute('position');
      for (let i = 0; i < posAttr.count; i++) into.push(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i));
      mesh.geometry.dispose();
    };
    for (const wb of osmWaterBodies.slice(0, OSM_WATER_MAX)) {
      collect(this.buildRibbonMesh(wb.coordinates, widthOf(wb.type, wb.widthM), 0.03, mat), osmPos);   // B4343：优先真实河宽
      osmNames.push(String(wb.name ?? ''));
      if (wb.type === 'river') {
        // B1571：光晕也在水系层（道路之后）
        collect(this.buildRibbonMesh(wb.coordinates, widthOf('river') * 2.2, 0.02, haloMat), osmHaloPos);
      }
    }
    if (osmPos.length >= 9) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(osmPos, 3));
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = 2; // B1571：水系层在道路之后（spec②）
      mesh.userData = { type: 'osm_water_batch', count: osmNames.length, names: osmNames.slice(0, 40) };
      this.layerCounters.waterOsmBatchMeshes = (this.layerCounters.waterOsmBatchMeshes ?? 0) + 1;
      group.add(mesh);
    }
    if (osmHaloPos.length >= 9) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(osmHaloPos, 3));
      const mesh = new THREE.Mesh(geo, haloMat);
      mesh.renderOrder = 2;
      mesh.userData = { type: 'osm_water_halo_batch', count: osmNames.length };
      group.add(mesh);
    }
    // B1192：GIS 水系流向动态化——沿 OSM 河流/渠线生成顺流粒子，方向按 DEM 高程（高→低）定向。
    // 诚实化：OSM 矢量不含流向属性，方向为 DEM 坡度推定；首尾高差 < 0.5m 标 direction:'undetermined'
    // （粒子仍按线序行进，拾取信息如实标注，不作流向结论）。
    this.buildOsmWaterFlow(osmWaterBodies.slice(0, OSM_WATER_MAX));
  }

  /** B1192：OSM 水系顺流粒子（DEM 坡度定向；独立管线，与 hydrology 水滴重建互不影响） */
  /** B1515：单图层构建防崩（失败降级空图层 + 错误日志，地形/相机照常渲染，杜绝全黑） */
  private safeBuild(step: string, fn: () => void): void {
    try { fn(); } catch (err) {
      logger.error('Yin3D', `[B1515] ${step} 构建失败（降级为空图层，不阻塞初始化）:`, err);
    }
  }

  private buildOsmWaterFlow(wbs: { coordinates: Array<{ lat: number; lng: number } | number[]>; type?: string; name?: string }[]): void {
    // 重建防护：清旧粒子（防初始化 + 增量更新两路调用重复堆积）
    if (this.osmFlowBatch) {
      this.osmFlowBatch.parent?.remove(this.osmFlowBatch);
      this.osmFlowBatch.geometry.dispose();
      const mat = this.osmFlowBatch.material as THREE.Material | THREE.Material[];
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose()); else mat.dispose();
      this.osmFlowBatch = null;
    }
    this.osmFlowDroplets = [];
    this.osmFlowPaths = [];
    const group = this.layers.get('water')!;
    const { dem } = this.config;
    let directed = 0;
    let undetermined = 0;
    for (const wb of wbs) {
      const raw = wb.coordinates as unknown as unknown[]; // [lat,lng] 元组或 {lat,lng} 对象（B1343 兑底链为对象格式）
      if (!Array.isArray(raw) || raw.length < 6) continue;
      // 场景坐标折线（抽样≤160 点控粒子规模）+ 原始经纬度（DEM 采样用，不经场景逆变换）
      const stride = Math.max(1, Math.ceil(raw.length / 160));
      const pts: THREE.Vector3[] = [];
      const lls: Array<[number, number]> = []; // [lat, lng]
      for (let i = 0; i < raw.length; i += stride) {
        const norm = normalizeWaterBodyPoint(raw[i]);
        if (!norm) continue;
        const [lat, lng] = norm;
        pts.push(this.latlngToScene(lat, lng, 2.5));
        lls.push([lat, lng]);
      }
      if (pts.length < 2) continue;
      // DEM 定向：首尾各 10% 线段平均高程，高处→低处为流向；高差不足 0.5m 视为未定
      const headN = Math.max(1, Math.floor(pts.length / 10));
      const elevAt = (ll: [number, number]): number => {
        const [lat, lng] = ll;
        const c = Math.round((lng - dem.bbox[0]) / (dem.bbox[2] - dem.bbox[0]) * (dem.width - 1));
        const r = Math.round((dem.bbox[3] - lat) / (dem.bbox[3] - dem.bbox[1]) * (dem.height - 1));
        return getElevation(dem, c, r);
      };
      let headElev = 0;
      let tailElev = 0;
      for (let i = 0; i < headN; i++) { headElev += elevAt(lls[i]); tailElev += elevAt(lls[lls.length - 1 - i]); }
      headElev /= headN; tailElev /= headN;
      const drop = headElev - tailElev;
      const determined = Number.isFinite(drop) && Math.abs(drop) >= 0.5;
      if (determined) {
        if (drop < 0) { pts.reverse(); lls.reverse(); } // 首低尾高 → 翻转为顺坡向
        directed++;
      } else {
        undetermined++;
      }
      // 弧长参数化（与 hydrology 水滴同口径）
      const cum: number[] = [0];
      for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
      const total = cum[cum.length - 1];
      if (total < 1e-6) continue;
      const pathIndex = this.osmFlowPaths.length;
      this.osmFlowPaths.push({ points: pts, cum, total });
      // 粒子：沿线路径每 ~4 场景单位 1 颗（上限 24 颗/线），速度按 DEM 坡度 v = clamp(0.6·√S, 0.05, 2)
      const count = Math.min(24, Math.max(2, Math.round(total / 4)));
      const dropPerMeter = Math.abs(drop) / Math.max(1e-6, total * this.metersPerSceneUnit());
      // 速度健壮性：DEM 采样异常（线越界/NaN）时回退中性速度，粒子仍行进（诚实：undetermined 线不作速度结论）
      const speed = Number.isFinite(dropPerMeter)
        ? Math.min(2, Math.max(0.05, 0.6 * Math.sqrt(dropPerMeter)))
        : 0.3;
      // B1195：雨强倍率——暴雨顺流更急、小雨缓滞；iNorm 与 B1149 水带宽度/B1191 热力透明度同口径（intensity/80）
      const rainNorm = Math.min(1, Math.max(0, ((this.config.hydrologyFlow as unknown as { intensityMmPerHour?: number } | null)?.intensityMmPerHour ?? 30) / 80));
      const rainScale = 0.7 + 0.6 * rainNorm;
      for (let k = 0; k < count; k++) {
        this.osmFlowDroplets.push({
          path: pathIndex, u: k / count, speedPerSec: speed * 0.15 * rainScale,
          direction: determined ? 'downhill' : 'undetermined', name: wb.name,
        });
      }
    }
    // B3746：所有水滴合成**一个 InstancedMesh**（共享几何/材质；位置逐实例）
    if (this.osmFlowDroplets.length > 0) {
      const geo = new THREE.SphereGeometry(0.045, 6, 6);
      const matDrop = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.85 });
      const batch = new THREE.InstancedMesh(geo, matDrop, this.osmFlowDroplets.length);
      batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      batch.frustumCulled = false;
      batch.userData = { type: 'osm_water_flow' };
      this.osmFlowBatch = batch;
      group.add(batch);
      for (let i = 0; i < this.osmFlowDroplets.length; i += 1) this.placeOsmDroplet(i);
      batch.instanceMatrix.needsUpdate = true;
    }
    if (directed + undetermined > 0) {
      logger.debug('Yin3D', `OSM 水系顺流粒子：定向 ${directed} 条 / 未定 ${undetermined} 条（DEM 坡度推定）`);
    }
  }

  /** B1343：DEM 水文提取兑底是否启用（UI 提示/锁断言用） */
  demStreamFallbackUsed = false;

  /** B1346：导出 DEM 提取水系为 GeoJSON（外部 GIS 验证）；未启用兑底时返回 null */
  exportDEMStreamGeoJSON(): string | null {
    if (!this.demStreamResult) return null;
    return streamsToGeoJSON(this.demStreamResult);
  }

  /** B1346：最近一次 DEM 提取结果（导出用） */
  private demStreamResult: ReturnType<typeof extractDEMStreams> | null = null;

  /**
   * B1343：DEM 水文提取兑底（OSM 缺数据的结构性解决，非调参）。
   * 流水线：填洼（Priority-Flood）→ D8 流向 → 汇流累积 → 阈值(300)矢量化；
   * 渲染：TubeGeometry 蓝色宽带（0x00bfff，opacity 0.7，半径按汇流分级主干更宽；B1569 对齐规格②色带）
   * + 顺流粒子（复用 B1192 管线：DEM 坡度定向/雨强联动/B1342 总控调速全覆盖）。
   */
  private buildDEMStreamFallback(): void {
    const group = this.layers.get('water')!;
    const { dem } = this.config;
    if (dem.width < 16 || dem.height < 16) return; // 过小 DEM 无水文意义
    const ext = extractDEMStreamsCached(dem, { threshold: 300, maxDim: 400 }); // B1346：缓存（重建链免重算）
    if (ext.lines.length === 0) {
      logger.debug('Yin3D', 'B1343 DEM 水文提取：阈值内无显著汇流线（诚实不出水系）');
      return;
    }
    // B2759：waterScale 钳 30——旧 terrainWidth*0.02 在 20km 级大场景=400m，OSM 面片/DEM
    //   兑底 Tube 半径数百米级 → 蓝色巨管连片盖山（B2758 实机复验截图实证）；spec② 半径
    //   物理量级 6-15m，钳 30 保 B1846 细场景校准观感（细场景 scale 60-100 → 钳后 24-36m
    //   仍清晰）并根除大场景巨管。
    // B3304：同源上限——DEM 兑底管半径在 20km 场景旧值 3.2~8u（320~800m 半径）严重盖山，
    // 以 maxWidthUnits/2 为半径上限并等比折算（保汇流分级），半径语义 = 缎带半宽。
    const maxWidthUnits = waterRibbonMaxWidthUnits(this.terrainWidth, this.config.terrainScale);
    // 管半径上限 = maxWidthUnits/2（直径不超缎带上限）；系数上界 2.0 → 尺度上限 maxWidthUnits/4
    const waterScale = Math.min(
      Math.max(1, Math.min(30, this.terrainWidth * 0.02)),
      maxWidthUnits / 4,
    );
    const maxAcc = Math.max(...ext.lines.map((l) => l.accumulation), 1);
    const tubeMat = new THREE.MeshStandardMaterial({
      color: 0x00bfff, emissive: 0x0099ee, emissiveIntensity: 0.45, // B1569：对齐规格②水色带
      transparent: true, opacity: 0.7, side: THREE.DoubleSide, roughness: 0.2, metalness: 0.1,
    });
    const fallbackBodies: { coordinates: Array<{ lat: number; lng: number }>; type: string; name: string }[] = [];
    /**
     * B3839：**DEM 兑底水系合批**（实测该场景 `water` 层里 `dem_stream` 有 **52 个 TubeGeometry**）。
     * 判据三条：①每条管共用同一份 `tubeMat`；②几何差异只在"路径 + 半径"（半径已烘进顶点）；
     * ③`dem_stream` 的 userData **全仓无读者**（raycast 没有该分支，`fallbackBodies` 走的是另一条数据通道）。
     * ⇒ 顶点拼接成一个 Mesh（`toNonIndexed` 后 concat），条数记进 `userData.count` 备查。
     */
    const streamPos: number[] = [];
    let streamTubes = 0;
    for (const line of ext.lines) {
      if (line.points.length < 3) continue;
      const pts = line.points.map((p) => this.latlngToScene(p.lat, p.lng, 0)); // B1846：0.05→0 贴地半嵌（防浮空）
      const curve = new THREE.CatmullRomCurve3(pts);
      const radius = (0.8 + 1.2 * Math.min(1, line.accumulation / maxAcc)) * waterScale; // B1846：0.55/1.05→0.8/1.2（实机回调：1.1/1.6 过宽覆盖地形）
      const tubeGeo = new THREE.TubeGeometry(curve, Math.min(128, pts.length * 4), radius, 8, false);
      const nonIdx = tubeGeo.index ? tubeGeo.toNonIndexed() : tubeGeo;
      const posAttr = nonIdx.getAttribute('position');
      for (let i = 0; i < posAttr.count; i++) streamPos.push(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i));
      if (nonIdx !== tubeGeo) nonIdx.dispose();
      tubeGeo.dispose();
      streamTubes += 1;
      fallbackBodies.push({
        coordinates: line.points.map((p) => ({ lat: p.lat, lng: p.lng })),
        type: 'river',
        name: 'DEM提取水系',
      });
    }
    // B3839：所有 DEM 兑底水系管合成一个 Mesh（观感参数不变：同一份 tubeMat / renderOrder=2）
    if (streamPos.length >= 9) {
      const merged = new THREE.BufferGeometry();
      merged.setAttribute('position', new THREE.Float32BufferAttribute(streamPos, 3));
      merged.computeVertexNormals();
      const mesh = new THREE.Mesh(merged, tubeMat);
      mesh.renderOrder = 2; // B1571：水系层（spec②）
      mesh.userData = { type: 'dem_stream_batch', count: streamTubes, name: 'DEM提取水系' };
      group.add(mesh);
    }
    this.layerCounters.demStreamTubes = streamTubes;
    this.layerCounters.demStreamMeshes = streamPos.length >= 9 ? 1 : 0;
    // 顺流粒子：复用 B1192 管线（DEM 坡度定向/雨强联动）
    this.demStreamResult = ext; // B1346：留存供 GeoJSON 导出
    this.buildOsmWaterFlow(fallbackBodies);
    this.demStreamFallbackUsed = true;
    logger.info('Yin3D', `B1343 DEM 水文提取兑底：${ext.lines.length} 条水系线（阈值 ${ext.threshold}），Tube 宽带 + 顺流粒子`);
  }

  /** 场景单位 → 米换算（B1192 坡度估算用；与 terrainScale 映射一致） */
  private metersPerSceneUnit(): number {
    const { dem, terrainScale } = this.config;
    const latSpan = dem.bbox[3] - dem.bbox[1];
    const meters = latSpan * 111000;
    const pN = this.latlngToScene(dem.bbox[3], dem.bbox[0]);
    const pS = this.latlngToScene(dem.bbox[1], dem.bbox[0]);
    const span = Math.abs(pN.z - pS.z);
    return span > 1e-6 ? meters / span : 1;
  }

  /** R4：OSM 道路 → 灰色贴地缎带（宽度按道路等级） */
  private buildRoads(): void {
    const group = this.layers.get('roads')!;
    const { osmRoads } = this.config;
    if (!osmRoads.length) return;
    // B1028：山路/步道（OSM track/path/footway…）单独渲染 —— 细虚线、暖褐色、低不透明度，
    //   与机动车道路的贴地缎带明确区分；风水上「山路/樵道」常为龙脉行度与入山路径的参考。
    const trailRoads = osmRoads.filter((r) => r.isTrail);
    if (trailRoads.length) {
      const trailMat = new THREE.LineDashedMaterial({
        color: 0xa16207, // 暖褐（土路观感）
        dashSize: 1.2,
        gapSize: 1.0,
        transparent: true,
        opacity: 0.5,
      });
      /**
       * B3784：**每条山路一个 `THREE.Line`** = 每条一次 draw call（实测 roads 图层 151 个对象里
       * 山路占 43 条）。虚线不需要每线一个对象——`LineSegments` + 逐顶点 `lineDistance`
       * 就能保持"每条线各自从 0 开始排虚线"，观感与原来一致。
       * （山路本来就不参与点击拾取：raycast 只认 `type:'road'`。）
       */
      const trailPos: number[] = [];
      const trailDist: number[] = [];
      let trailKept = 0;
      for (const r of trailRoads) {
        const pts: THREE.Vector3[] = [];
        const stride = Math.max(1, Math.ceil(r.coordinates.length / 160));
        for (let i = 0; i < r.coordinates.length; i += stride) {
          const [lat, lng] = r.coordinates[i];
          if (typeof lat !== 'number' || typeof lng !== 'number') continue;
          const p = this.latlngToScene(lat, lng);
          p.y += 0.35; // 略抬，避免与地形 z-fighting
          pts.push(p);
        }
        if (pts.length < 2) continue;
        let cum = 0;
        for (let i = 0; i < pts.length - 1; i++) {
          const d = pts[i].distanceTo(pts[i + 1]);
          trailPos.push(pts[i].x, pts[i].y, pts[i].z, pts[i + 1].x, pts[i + 1].y, pts[i + 1].z);
          // 每段两端的弧长：虚线相位按"本线"累计（与原逐线 computeLineDistances 等价）
          trailDist.push(cum, cum + d);
          cum += d;
        }
        trailKept += 1;
      }
      if (trailPos.length >= 6) {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(trailPos, 3));
        geo.setAttribute('lineDistance', new THREE.Float32BufferAttribute(trailDist, 1));
        const line = new THREE.LineSegments(geo, trailMat);
        line.renderOrder = 1; // B1571：道路层在标注之前（spec②）
        line.userData = { type: 'mountain_trail_batch', count: trailKept };
        group.add(line);
      }
      this.layerCounters.roadsTrailIn = trailRoads.length;
    this.layerCounters.roadsTrailKept = trailKept;
    this.layerCounters.roadsTrailSkipped = Math.max(0, trailRoads.length - trailKept);
    logger.debug('Yin3D', `山路图层：${trailKept} 条（虚线褐色，合批 1 次调用）`);
    }
    const vehicleRoads = osmRoads.filter((r) => !r.isTrail);
    // B1200：道路视觉增强（用户反馈「道路完全没有标识」）——宽度按场景比例放大
    const roadScale = Math.max(1, this.terrainWidth * 0.012);
    const widthOf = (t?: string): number =>
      ((t === 'motorway' || t === 'trunk') ? 0.8 : t === 'primary' ? 0.6 : t === 'secondary' ? 0.45 : 0.32) * roadScale;
    const mat = new THREE.MeshStandardMaterial({
      color: 0x9aa3b2, transparent: true, opacity: 0.85, side: THREE.DoubleSide, roughness: 0.9, metalness: 0.05,
      emissive: 0x3a4150, emissiveIntensity: 0.55, // B1208：0.35→0.55 二轮增亮（用户反馈道路仍几乎无标识）
    });
    /**
     * B3805：**车行道路按材质合批，并用 `faceIndex` 段表保住"按 name 出详情"**（B3796 同一手法）。
     *
     * 实测 roads 图层 61 个对象里，车行缎带 ≤30 条，每条一个 Mesh 却共用同一份 `mat`；
     * 拾取只用到 `name`（`raycastAt` 返回 `{type:'road', data:ud}` → 面板「道路详情」）。
     * 所以：顶点按顺序累加，每段记 `[faceStart, faceEnd]` + 原始 `{name}`；
     * 命中后二分回填，面板拿到的字段与合批前一致。
     */
    const roadPos: number[] = [];
    const roadSegments: Array<{ faceStart: number; faceEnd: number; data: { name?: string; highway?: string } }> = [];
    let roadFaces = 0;
    let roadKept = 0;
    // B1208：主干道中点名称标签（最多 8 条，避免遮挡）——关键地理要素标识二轮补全
    let roadLabeled = 0;
    /**
     * B4589 —— 车行道路此上限 30，而真实地块（西湖 3km）**461 条** ⇒ 431 条静默不画（同 B4588 的"水体 20"）。
     * 合批已是"一个 Mesh"，条数增加只增加顶点；上限抬到 **400** 并**透出丢弃数**（B4503 口径）。
     */
    const ROAD_VEHICLE_MAX = 1500;   // B4592：关林城区实测 1266 条（400 时 dropped 866）
    const roadsKeptCap = Math.min(ROAD_VEHICLE_MAX, vehicleRoads.length);
    for (const road of vehicleRoads.slice(0, ROAD_VEHICLE_MAX)) {
      const mesh = this.buildRibbonMesh(road.coordinates, widthOf(road.type), 0.06, mat);
      if (mesh) {
        const posAttr = mesh.geometry.getAttribute('position');
        const tris = posAttr.count / 3;
        if (tris >= 1) {
          roadSegments.push({
            faceStart: roadFaces,
            faceEnd: roadFaces + tris - 1,
            data: { name: road.name, highway: road.type },
          });
          for (let i = 0; i < posAttr.count; i++) roadPos.push(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i));
          roadFaces += tris;
          roadKept += 1;
        }
        mesh.geometry.dispose();
      }
      if (roadLabeled < 8 && road.name && road.coordinates.length >= 2
        && (road.type === 'motorway' || road.type === 'trunk' || road.type === 'primary')) {
        const mid = road.coordinates[Math.floor(road.coordinates.length / 2)];
        const p = this.latlngToScene(mid[0], mid[1], 1.2);
        const sp = this.makeTextSprite(`🛣 ${road.name}`, { color: '#e2e8f0', bg: 'rgba(2,6,23,0.7)', scale: 0.62 });
        if (sp) {
          sp.position.set(p.x, p.y + 0.4, p.z);
          sp.userData = { type: 'road_label', name: road.name };
          group.add(sp);
          roadLabeled++;
        }
      }
    }
    if (roadPos.length >= 9) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(roadPos, 3));
      geo.computeVertexNormals();
      const batch = new THREE.Mesh(geo, mat);
      batch.renderOrder = 1; // B1571：道路层在标注之前（spec②）
      batch.userData = { type: 'road_batch', segments: roadSegments, count: roadKept };
      group.add(batch);
    }
    this.layerCounters.roadsVehicleIn = roadsKeptCap;
    this.layerCounters.roadsVehicleDropped = Math.max(0, vehicleRoads.length - roadsKeptCap);
    this.layerCounters.roadsVehicleKept = roadKept;
    this.layerCounters.roadsVehicleMeshes = roadPos.length >= 9 ? 1 : 0;
  }

  /**
   * B1573：OSM 桥/塔/铁路 3D 落图（寻龙点穴优化 3.1 抓取后此前仅透传零消费的前端显示遗漏）。
   * - 塔（尖射/逼压/电磁/风煞源）：红色警示柱 + 标注「🗼 {名}」，renderOrder=1（地物层）；
   * - 桥（截气/渡水跨断）：青色跨线 + 标注「🌉 {名}」，renderOrder=1；
   * - 铁路（重罚路，动态切割龙脉）：深灰虚线，renderOrder=1（不加标注防拥挤）。
   * 全部挂 roads 图层（可随道路开关隐藏）；Y 经 latlngToScene 严格采样地形高程。
   * 诚实化：塔/桥/铁路是否成煞须结合方位距离与朝向，此处仅做地物可视化，不作凶吉结论（结论在面板文字判据）。
   */
  private buildOsmStructures(): void {
    const group = this.layers.get('roads')!;
    const st = this.config.osmStructures;
    if (!st) return;
    /**
     * B3818：**通信塔等构筑物改为 InstancedMesh**（实测 roads 图层里 `osm_tower` 有 30 个对象，
     * 每个都是"一个 Cylinder + 一个 MeshStandardMaterial"）。
     *
     * 判据：`osm_tower` 的 userData **全仓无读者**（`raycastAt` 没有这个分支、前端也没有对应面板），
     * 所以合并不会丢交互；名称/类型仍留在 `userData.names` 里，调试时能核对。
     * 标签 sprite 不合并（每张纹理文字不同）。
     */
    const towerSpecs: Array<{ x: number; y: number; z: number; h: number }> = [];
    const towerNames: string[] = [];
    let towerN = 0;
    // B4503：**截断必须可见**（此前 `.slice(0,30)` 静默丢弃，用户看到的就是"3D 上塔不全"）
    const towersAll = st.towers ?? [];
    const TOWER_CAP = 300;
    this.layerCounters.osmTowersIn = towersAll.length;
    this.layerCounters.osmTowersTruncated = Math.max(0, towersAll.length - TOWER_CAP);
    for (const tw of towersAll.slice(0, TOWER_CAP)) {
      const [lat, lng] = tw.position;
      if (typeof lat !== 'number' || typeof lng !== 'number') continue;
      const base = this.latlngToScene(lat, lng, 0);
      const h = 6;
      towerSpecs.push({ x: base.x, y: base.y, z: base.z, h });
      towerNames.push(String(tw.name || tw.towerType || 'tower'));
      if (towerN < 10) {
        const sp = this.makeTextSprite(`🗼 ${tw.name || tw.towerType}`, { color: '#fca5a5', bg: 'rgba(69,10,10,0.82)', scale: 0.6 });
        if (sp) {
          sp.position.set(base.x, base.y + h + 1.2, base.z);
          sp.userData = { type: 'osm_tower_label', name: tw.name };
          group.add(sp);
        }
      }
      towerN++;
    }
    if (towerSpecs.length > 0) {
      const towerGeo = new THREE.CylinderGeometry(0.4, 0.4, 1, 6);
      const towerMat = new THREE.MeshStandardMaterial({
        color: 0xef4444, transparent: true, opacity: 0.85,
        emissive: 0x7f1d1d, emissiveIntensity: 0.6, roughness: 0.7,
      });
      const inst = new THREE.InstancedMesh(towerGeo, towerMat, towerSpecs.length);
      inst.frustumCulled = false;
      const m4 = new THREE.Matrix4();
      towerSpecs.forEach((sp, i) => {
        m4.makeScale(1, sp.h, 1);
        m4.setPosition(sp.x, sp.y + sp.h / 2, sp.z);
        inst.setMatrixAt(i, m4);
      });
      inst.instanceMatrix.needsUpdate = true;
      inst.renderOrder = 1;
      inst.userData = { type: 'osm_tower_batch', count: towerSpecs.length, names: towerNames.slice(0, 40) };
      group.add(inst);
    }
    this.layerCounters.roadsTowersIn = towerSpecs.length;
    this.layerCounters.roadsTowerMeshes = towerSpecs.length > 0 ? 1 : 0;
    /**
     * B4503 —— 桥 / 铁路此前是"每座一条 `THREE.Line`"且**各 cap 20**（`.slice(0,20)`），
     * 用户反馈"3D 上的线不完整"就来自这里：报告里 40 座桥，屏幕上 20 条，且**没有任何提示**。
     * 现在：①合并成**每类一个 `LineSegments`**（draw call 从 N 降到 1，才有余量放宽上限）；
     * ②上限提到 500 并把**截断数**记进 counters；③名称/类型/距离仍逐段留在 `userData.per[]`
     *（与 B3796/B3805 的段表回填同一套做法，供以后拾取）。
     */
    const bridgePer: Array<{ name: string; distance?: number }> = [];
    const bridgePos: number[] = [];
    const railPer: Array<{ name: string; railType?: string; distance?: number }> = [];
    const railPos: number[] = [];
    const bridgesAll = st.bridges ?? [];
    const railwaysAll = st.railways ?? [];
    const LINE_CAP = 500;
    this.layerCounters.osmBridgesIn = bridgesAll.length;
    this.layerCounters.osmRailwaysIn = railwaysAll.length;
    this.layerCounters.osmBridgesTruncated = Math.max(0, bridgesAll.length - LINE_CAP);
    this.layerCounters.osmRailwaysTruncated = Math.max(0, railwaysAll.length - LINE_CAP);

    let bridgeDropped = 0;
    let bridgeN = 0;
    let bridgeSinglePoint = 0;
    for (const br of bridgesAll.slice(0, LINE_CAP)) {
      const stride = Math.max(1, Math.ceil(br.coordinates.length / 80));
      let prev: THREE.Vector3 | null = null;
      let segs = 0;
      let single: THREE.Vector3 | null = null;
      for (let i = 0; i < br.coordinates.length; i += stride) {
        const [lat, lng] = br.coordinates[i];
        if (typeof lat !== 'number' || typeof lng !== 'number') { prev = null; continue; }
        const p = this.latlngToScene(lat, lng);
        p.y += 0.5;
        if (prev) {
          bridgePos.push(prev.x, prev.y, prev.z, p.x, p.y, p.z);
          bridgePer.push({ name: br.name, distance: br.distance });
          segs += 1;
        } else {
          single = p;
        }
        prev = p;
      }
      if (segs) bridgeN += 1;   // B4503c：**逐桥**计数（此前按名字去重，"同名两桥"会被算成一条）
      if (!segs) {
        /**
         * B4503b —— 实测 `秦始皇陵` 场景 `osmBridgesIn 4 / Drawn 3`：报告里有一条桥**只有一个坐标点**，
         * 既不能成线、也没有任何提示（"少一条"只有对比计数才看得见）。
         * 处置：**用一个小标记点代替**（至少位置可见），并单独计数 `osmBridgesSinglePoint`；
         * 连一个有效点都没有才计入 `osmBridgesDropped`。
         */
        if (single) {
          const marker = new THREE.Mesh(
            new THREE.SphereGeometry(1.2, 8, 6),
            new THREE.MeshBasicMaterial({ color: 0x00bfff, transparent: true, opacity: 0.85 }),
          );
          marker.position.set(single.x, single.y + 0.5, single.z);
          marker.userData = { type: 'osm_bridge_point', name: br.name };
          group.add(marker);
          bridgeN += 1;
          bridgeSinglePoint += 1;
        } else {
          bridgeDropped += 1;
        }
        continue;
      }
      /**
      /**
       * B4641 —— 桥标签原判据是 `bridgePer.length <= 6`，城区 161 座时**一个标签都不给**（用户："缺失标识"）。
       * 改为：**本座桥若在"最近 8 座"里就给标签**。索引用 `bridgePos.length / 6 - 1`（刚推入的那座），
       * 不能用 `bridgePer.length - 1` —— 两者在"单点桥/被丢桥"时不相等（首版就是这么一条标签都出不来）。
       */
      {
        const lineIdx = bridgePos.length / 6 - 1;
        if (lineIdx >= 0) {
          const nearest = bridgePer
            .map((b, i) => ({ i, d: Number.isFinite(Number(b.distance)) ? Number(b.distance) : Number.POSITIVE_INFINITY }))
            .sort((a, b) => a.d - b.d)
            .slice(0, 8)
            .map((x) => x.i);
          const thisIdx = bridgePer.length - 1;
          if (nearest.includes(thisIdx)) {
            const sp = this.makeTextSprite(`🌉 ${br.name || '桥'}`, { color: '#7dd3fc', bg: 'rgba(2,6,23,0.78)', scale: 0.58 });
            if (sp) {
              sp.position.set(bridgePos[lineIdx * 6], bridgePos[lineIdx * 6 + 1] + 1.6, bridgePos[lineIdx * 6 + 2]);
              sp.userData = { type: 'osm_bridge_label', name: br.name };
              group.add(sp);
              this.layerCounters.osmBridgeLabels = (this.layerCounters.osmBridgeLabels ?? 0) + 1;
            }
          }
        }
      }
    }
    // （bridgeN 已在循环内逐桥累加；此处不再按名字去重）
    if (bridgePos.length) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(bridgePos, 3));
      const batch = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0x00bfff, transparent: true, opacity: 0.85 }));
      batch.renderOrder = 1;
      batch.userData = { type: 'osm_bridge_batch', count: bridgePer.length, per: bridgePer.slice(0, 500) };
      group.add(batch);
    }
    this.layerCounters.osmBridgesDrawn = bridgeN;
    this.layerCounters.osmBridgesDropped = bridgeDropped;
    this.layerCounters.osmBridgesSinglePoint = bridgeSinglePoint;

    let railN = 0;
    for (const rw of railwaysAll.slice(0, LINE_CAP)) {
      const stride = Math.max(1, Math.ceil(rw.coordinates.length / 160));
      let prev: THREE.Vector3 | null = null;
      let segs = 0;
      for (let i = 0; i < rw.coordinates.length; i += stride) {
        const [lat, lng] = rw.coordinates[i];
        if (typeof lat !== 'number' || typeof lng !== 'number') { prev = null; continue; }
        const p = this.latlngToScene(lat, lng);
        p.y += 0.4;
        if (prev) {
          railPos.push(prev.x, prev.y, prev.z, p.x, p.y, p.z);
          railPer.push({ name: rw.name, railType: rw.railType, distance: rw.distance });
          segs += 1;
        }
        prev = p;
      }
      if (!segs) continue;
      railN += 1;   // B4503c：逐条计数
      // B4641：铁路此前**完全没有文字标识**；只给前 4 条加标签（防拥挤）
      if (railN <= 4) {
        const sp = this.makeTextSprite(`🚆 ${rw.name || rw.railType || '铁路'}`, { color: '#cbd5e1', bg: 'rgba(2,6,23,0.72)', scale: 0.5 });
        if (sp) {
          sp.position.set(railPos[0], railPos[1] + 1.0, railPos[2]);
          sp.userData = { type: 'osm_railway_label', name: rw.name };
          group.add(sp);
          this.layerCounters.osmRailwayLabels = (this.layerCounters.osmRailwayLabels ?? 0) + 1;
        }
      }
    }
    if (railPos.length) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(railPos, 3));
      // B4503 修正：铁路**必须保持虚线**（B1573 的观感约定：桥=青实线、铁路=灰虚线），
      // 合批后仍用 LineDashedMaterial + computeLineDistances（LineSegments 逐段算距离）
      const batch = new THREE.LineSegments(geo, new THREE.LineDashedMaterial({
        color: 0x6b7280, dashSize: 2.0, gapSize: 1.2, transparent: true, opacity: 0.7,
      }));
      batch.computeLineDistances();
      batch.renderOrder = 1;
      batch.userData = { type: 'osm_railway_batch', count: railPer.length, per: railPer.slice(0, 500) };
      group.add(batch);
    }
    this.layerCounters.osmRailwaysDrawn = railN;

    /**
     * B4513 —— **高建筑盒体**（`details.osmBuildings` → 3D）。
     *
     * 现状：这批人工地物只在 2D 清单里（"🏢 高建筑 N 条"），3D 里**一根柱子都没有**，
     * 而它正是"逼压/尖射"判据的来源（B3286）——用户说的"3D 元素不完整"包含这一块。
     * 画法：中心点起一个盒体（宽 8m 量级、高按 `height`，缺省 20m），用 `InstancedMesh` 合批（draw call 1）。
     * 高度来源如实透出（`heightSource`），不推算成"精确米数"。
     */
    const buildingsAll = this.config.osmBuildings ?? [];
    const BLD_CAP = 300;
    this.layerCounters.osmBuildingsIn = buildingsAll.length;
    this.layerCounters.osmBuildingsTruncated = Math.max(0, buildingsAll.length - BLD_CAP);
    const bldSpecs: Array<{ x: number; y: number; z: number; h: number }> = [];
    for (const b of buildingsAll.slice(0, BLD_CAP)) {
      const c = b?.center;
      if (!Array.isArray(c) || typeof c[0] !== 'number' || typeof c[1] !== 'number') continue;
      const base = this.latlngToScene(c[0], c[1], 0);
      // 高度：有实测/推算就用，缺省按 20m（会在面板标注"估值"，不在 3D 里假装精确）
      const hMeters = typeof b.height === 'number' && Number.isFinite(b.height) && b.height > 0 ? b.height : 20;
      const h = Math.max(2, Math.min(120, hMeters)) * 0.6;   // 场景单位换算（与塔 6 单位≈10m 同比例量级）
      bldSpecs.push({ x: base.x, y: base.y, z: base.z, h });
    }
    if (bldSpecs.length > 0) {
      const geo = new THREE.BoxGeometry(3, 1, 3);
      const mat = new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.55 });
      const inst = new THREE.InstancedMesh(geo, mat, bldSpecs.length);
      inst.frustumCulled = false;
      const m4 = new THREE.Matrix4();
      bldSpecs.forEach((sp, i) => {
        m4.makeScale(1, sp.h, 1);
        m4.setPosition(sp.x, sp.y + sp.h / 2, sp.z);
        inst.setMatrixAt(i, m4);
      });
      inst.instanceMatrix.needsUpdate = true;
      inst.renderOrder = 1;
      inst.userData = { type: 'osm_building_batch', count: bldSpecs.length };
      group.add(inst);
    }
    this.layerCounters.osmBuildingsDrawn = bldSpecs.length;
    this.layerCounters.osmBuildingMeshes = bldSpecs.length > 0 ? 1 : 0;

    if (towerN || bridgeN || railN) {
      logger.debug('Yin3D', `[B1573] 桥/塔/铁路 3D 落图：塔 ${towerN} 桥 ${bridgeN} 铁路 ${railN}`);
    }
  }

  /** R4：R2a 手动外环境特征同步入 3D（山体轮廓线/煞位锥体+箭头/高楼盒体/目标金球/生气点绿球/水路缎带） */
  /**
   * B4372 —— **形家要素图层**（`details.xingjiaElements` → 3D）。
   *
   * 由来：`layers.get('xingjia')` 此前 **0 处写入**，而 UI 状态里已经有 `xingjia: false` 这个键 ——
   * 打开开关也什么都看不到（B4371 给它补了按钮，本批补内容，否则就是"假开关"）。
   *
   * 画法：按 `geometry{lat,lng,radiusKm}` 在贴地处画一个**圆环**（半径按 km→场景单位换算），
   * 颜色按类型区分、透明度随 score（置信度）变化；计数进 `layerCounters.xingjiaDrawn`。
   * 不画文字标签：形家要素已有 2D 面板清单，3D 里位置比名字更重要（也避免标签遮挡贴图）。
   */
  private buildXingjia(): void {
    const group = this.layers.get('xingjia')!;
    const items = this.config.xingjiaElements ?? [];
    const specs = xingjiaRingSpecs(items, this.config.dem.bbox, this.terrainWidth);   // B4372：几何走纯函数（可单测）
    const COLOR: Record<string, number> = {
      mountain_shape: 0xfbbf24,   // 穴星山形（金星/木星…）→ 琥珀
      xue_star: 0xf472b6,        // 穴星 → 粉
      chan_yi_sha: 0x22d3ee,     // 蝉翼砂 → 青
      qiu_yan: 0xa78bfa,         // 球檐 → 紫
    };
    specs.forEach((sp, i) => {
      const el = items[i] ?? {};
      const center = this.latlngToScene(sp.lat, sp.lng, 1.2);
      const color = COLOR[String(el.type ?? '')] ?? 0x94a3b8;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(Math.max(1, sp.radiusScene * 0.92), sp.radiusScene, 40),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: sp.opacity, side: THREE.DoubleSide, depthWrite: false }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.copy(center);
      ring.userData = { type: 'xingjia_ring', id: el.id ?? '', kind: el.type ?? '', label: el.label ?? '' };
      ring.renderOrder = 4;
      group.add(ring);
    });
    this.layerCounters.xingjiaDrawn = specs.length;
    this.layerCounters.xingjiaInputs = items.length;
  }

  private buildEnvFeatures(): void {
    const group = this.layers.get('envFeatures')!;
    const { envFeatures } = this.config;
    for (const f of envFeatures) {
      if (!f.enabled || !f.points?.length) continue;
      if (f.type === 'mountain' && f.points.length >= 3) {
        // 山体多边形 → 局部地形隆起提示轮廓线（琥珀色闭合发光线）
        const pts = f.points.map(([la, ln]) => this.latlngToScene(la, ln, 0.3));
        pts.push(pts[0].clone());
        const geo = new THREE.BufferGeometry().setFromPoints(pts);
        const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xb45309, transparent: true, opacity: 0.9 }));
        line.userData = { type: 'env_mountain', id: f.id };
        group.add(line);
      } else if ((f.type === 'water' || f.type === 'road' || f.type === 'reverse_bow') && f.points.length >= 2) {
        const color = f.type === 'water' ? COLOR.water : f.type === 'road' ? 0x94a3b8 : 0xef4444;
        const mat = new THREE.MeshStandardMaterial({
          color, emissive: color, emissiveIntensity: f.type === 'reverse_bow' ? 0.5 : 0.2,
          transparent: true, opacity: 0.6, side: THREE.DoubleSide, roughness: 0.5,
        });
        const mesh = this.buildRibbonMesh(f.points, f.type === 'reverse_bow' ? 0.3 : 0.25, 0.1, mat);
        if (mesh) { mesh.userData = { type: `env_${f.type}`, id: f.id }; group.add(mesh); }
      } else if (f.type === 'building') {
        // 高楼简模：视觉映射高度（20m ≈ +1 场景单位，封顶 3）
        const pos = this.latlngToScene(f.points[0][0], f.points[0][1]);
        const h = 0.5 + Math.min(2.5, (f.height ?? 20) / 20);
        const box = new THREE.Mesh(
          new THREE.BoxGeometry(0.5, h, 0.5),
          new THREE.MeshStandardMaterial({ color: 0x64748b, transparent: true, opacity: 0.85, roughness: 0.8 }),
        );
        box.position.set(pos.x, pos.y + h / 2, pos.z);
        box.userData = { type: 'env_building', id: f.id };
        group.add(box);
      } else if (f.type === 'sharp_sha') {
        // 煞位：红色锥体 + 朝向箭头（正北 0° 顺时针 → 场景北为 -z）
        const pos = this.latlngToScene(f.points[0][0], f.points[0][1]);
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry(0.25, 0.9, 6),
          new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0xdc2626, emissiveIntensity: 0.6, transparent: true, opacity: 0.9 }),
        );
        cone.position.set(pos.x, pos.y + 0.45, pos.z);
        cone.userData = { type: 'env_sha', id: f.id };
        group.add(cone);
        const rad = ((f.direction ?? 0) * Math.PI) / 180;
        const dir = new THREE.Vector3(Math.sin(rad), 0, -Math.cos(rad));
        const arrow = new THREE.ArrowHelper(dir, new THREE.Vector3(pos.x, pos.y + 0.9, pos.z), 1.2, 0xef4444, 0.35, 0.2);
        group.add(arrow);
      } else if (f.type === 'target' || f.type === 'energy_boost') {
        const pos = this.latlngToScene(f.points[0][0], f.points[0][1]);
        const color = f.type === 'target' ? 0xffd700 : 0x22c55e;
        const marker = new THREE.Mesh(
          new THREE.SphereGeometry(0.2, 12, 12),
          new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 }),
        );
        marker.position.set(pos.x, pos.y + 0.4, pos.z);
        marker.userData = { type: `env_${f.type}`, id: f.id };
        group.add(marker);
      }
    }
  }

  // ─── 水系 ────────────────────────────────

  // ─── B1027：洼地积水面 ────────────────────

  /**
   * 洼地积水图层：为每个汇水盆地绘制**溢流水位面**（fill-to-spill 水位）与洼心标记。
   *
   * 表达口径（与 `detectDepressions` 一致）：
   * - 积水面高度 = 该盆地 `spillElev`（溢流高程）——即「水面涨到要溢出」的极限水位，
   *   是**上限**而非实时水位（真实水位取决于降雨/排水，本引擎不做水量平衡）；
   * - 水面片按盆地**逐格**构建（每格一个四边形，抬到水位高度），并做**边缘收缩**
   *   （只保留四邻也在盆地内的格），避免锯齿外溢到盆地外；
   * - 洼心处放标记柱，高度/颜色按最大淤积深度分级。
   */
  /**
   * B1050：DEM **山脊/山谷骨架线**图层。
   * 数据来源：`config.ridgeValleyLines`（`extractRidgeValleyLines` 产出）——
   *   · 脊线（ridge）：金色脊带（宽度按 TPI 强度分级）——龙脉走向的**真实地形对偶**；
   *   · 谷线（valley）：青色细谷带——汇水骨架（与 hydrology 径流同源同向）。
   * 骨架线**抬高悬浮**于地形之上（ridge +4m / valley +2.5m），不遮挡地形细节。
   * advisory-only：仅显示/比对，不参与评分（红线 4）。
   */
  private buildRidgeValley(): void {
    const group = this.layers.get('ridgeValley')!;
    while (group.children.length) {
      const c = group.children.pop() as THREE.Object3D;
      const anyC = c as unknown as { geometry?: THREE.BufferGeometry; material?: THREE.Material | THREE.Material[] };
      anyC.geometry?.dispose();
      if (Array.isArray(anyC.material)) anyC.material.forEach((m) => m.dispose());
      else anyC.material?.dispose();
    }

    const rv = this.config.ridgeValleyLines as unknown as { ridges?: RidgeValleyLine[]; valleys?: RidgeValleyLine[] } | null;
    if (!rv) return;

    /**
     * B3817：**脊/谷带按"模式 + 颜色档"合批**（实测 19 个对象：12 脊 + 7 谷）。
     *
     * 难点不在几何（同一套 ribbon），而在**谷线的汇流动画方向是逐线不同的**：
     * 原来靠 `dirSign` 拼进 shader 字面量 ⇒ 每条线一个材质。合成一个 Mesh 后，
     * 方向改为**逐顶点属性 `aDir`（+1 / -1）**，顶点着色器透传给片元：
     *   `float vd = abs(fract(vTu + vDir * uValleyFlow * 0.14) - 0.5);`
     * 与原来 `vTu ${dirSign} uValleyFlow*0.14` 等价（vDir=-1 即减）。
     * 相位 uniform 本来就是共享的（`rvValleyFlowUniform` / `rvDivideFlowUniform`），不受合批影响。
     */
    interface RvBucket {
      verts: number[]; uvs: number[]; dirs: number[];
      color: number; opacity: number; mode: 'divide' | 'downstream' | 'none';
      lines: number;
    }
    const rvBuckets = new Map<string, RvBucket>();
    // 计数器按"每次重建从 0 开始"（build* 会被反复调用，累加会涨假数）
    this.layerCounters.ridgeValleyRidges = 0;
    this.layerCounters.ridgeValleyValleys = 0;

    const buildRibbon = (
      line: RidgeValleyLine, color: number, baseWidth: number, opacity: number, lift: number, type: string,
      flow?: { mode: 'divide' | 'downstream' },
    ): void => {
      const pts = line.coords.map(([lng, lat]) => this.latlngToScene(lat, lng, lift));
      if (pts.length < 2) return;
      const w = baseWidth * Math.min(2.2, 0.7 + line.strength / 40); // 强度 → 宽度（有上限）
      const verts: number[] = [];
      const uvs: number[] = [];
      const lastIdx = pts.length - 1;
      for (let i = 0; i < lastIdx; i++) {
        const p0 = pts[i]; const p1 = pts[i + 1];
        const dir = p1.clone().sub(p0);
        if (dir.lengthSq() < 1e-10) continue;
        dir.normalize();
        const perp = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(w);
        const a = p0.clone().add(perp); const b = p0.clone().sub(perp);
        const c2 = p1.clone().add(perp); const d = p1.clone().sub(perp);
        // B1214：沿程归一化 u（0=起点 1=终点），供分水/汇流相位 shader 采样
        const u0 = i / lastIdx;
        const u1 = (i + 1) / lastIdx;
        verts.push(a.x, a.y, a.z, b.x, b.y, b.z, c2.x, c2.y, c2.z);
        verts.push(b.x, b.y, b.z, d.x, d.y, d.z, c2.x, c2.y, c2.z);
        uvs.push(u0, 0, u0, 1, u1, 0);
        uvs.push(u0, 1, u1, 1, u1, 0);
      }
      if (verts.length < 9) return;
      // 汇流方向：elevations 低端为下游（汇口）；下游在 +u 侧用 -1，反之 +1
      const dirSign = (line.elevations?.length ?? 0) >= 2 && (line.elevations[0] < line.elevations[line.elevations.length - 1]) ? -1 : 1;
      const key = (flow?.mode ?? 'none') + ':' + color;
      let bucket = rvBuckets.get(key);
      if (!bucket) {
        bucket = { verts: [], uvs: [], dirs: [], color, opacity, mode: flow?.mode ?? 'none', lines: 0 };
        rvBuckets.set(key, bucket);
      }
      for (const v of verts) bucket.verts.push(v);
      for (const u of uvs) bucket.uvs.push(u);
      const vCount = verts.length / 3;
      for (let i = 0; i < vCount; i++) bucket.dirs.push(flow ? dirSign : 0);
      bucket.lines += 1;
      if (type === 'ridge_valley_ridge') this.layerCounters.ridgeValleyRidges = (this.layerCounters.ridgeValleyRidges ?? 0) + 1;
      else this.layerCounters.ridgeValleyValleys = (this.layerCounters.ridgeValleyValleys ?? 0) + 1;
    };

    // 脊线：金色（龙脉骨架），TPI 强度 → 宽度/透明度；B1214 分水双端波前（水沿脊向两侧分流）
    for (const ridge of rv.ridges ?? []) {
      const strong = ridge.strength >= 6;
      buildRibbon(ridge, strong ? 0xd97706 : 0xb45309, 0.10, strong ? 0.55 : 0.40, 4, 'ridge_valley_ridge', { mode: 'divide' });
    }
    // 谷线：青色（汇水骨架），累积格数 → 宽度/透明度；B1214 汇流下坡推进（溪→河链路动态）
    for (const valley of rv.valleys ?? []) {
      const strong = valley.strength >= 120;
      buildRibbon(valley, strong ? 0x22d3ee : 0x0e7490, 0.08, strong ? 0.45 : 0.32, 2.5, 'ridge_valley_valley', { mode: 'downstream' });
    }

    // B3817：每个桶一个 Mesh（≤4）；谷线用逐顶点 aDir 代替逐线材质
    let rvMeshes = 0;
    for (const bucket of rvBuckets.values()) {
      if (bucket.verts.length < 9) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(bucket.verts, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(bucket.uvs, 2));
      geo.setAttribute('aDir', new THREE.Float32BufferAttribute(bucket.dirs, 1));
      geo.computeVertexNormals();
      const mat = new THREE.MeshBasicMaterial({ color: bucket.color, transparent: true, opacity: bucket.opacity, side: THREE.DoubleSide, depthWrite: false });
      if (bucket.mode === 'divide') {
        if (!this.rvDivideFlowUniform) this.rvDivideFlowUniform = { value: 0 };
        const uDivideFlow = this.rvDivideFlowUniform;
        mat.onBeforeCompile = (shader) => {
          shader.uniforms.uDivideFlow = uDivideFlow;
          shader.vertexShader = shader.vertexShader
            .replace('#include <common>', '#include <common>\nvarying float vTu;')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTu = uv.x;');
          shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', '#include <common>\nuniform float uDivideFlow;\nvarying float vTu;')
            .replace('#include <dithering_fragment>', [
              '#include <dithering_fragment>',
              'float rd = abs(abs(vTu - 0.5) - fract(uDivideFlow) * 0.6);',
              'gl_FragColor.rgb += vec3(1.0, 0.82, 0.45) * exp(-rd * rd * 260.0) * 0.9;',
            ].join('\n'));
        };
      } else if (bucket.mode === 'downstream') {
        if (!this.rvValleyFlowUniform) this.rvValleyFlowUniform = { value: 0 };
        const uValleyFlow = this.rvValleyFlowUniform;
        mat.onBeforeCompile = (shader) => {
          shader.uniforms.uValleyFlow = uValleyFlow;
          shader.vertexShader = shader.vertexShader
            .replace('#include <common>', '#include <common>\nattribute float aDir;\nvarying float vTu;\nvarying float vDir;')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTu = uv.x;\nvDir = aDir;');
          shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', '#include <common>\nuniform float uValleyFlow;\nvarying float vTu;\nvarying float vDir;')
            .replace('#include <dithering_fragment>', [
              '#include <dithering_fragment>',
              'float vd = abs(fract(vTu + vDir * uValleyFlow * 0.14) - 0.5);',
              'gl_FragColor.rgb += vec3(0.45, 0.85, 1.0) * exp(-vd * vd * 110.0) * 0.7;',
            ].join('\n'));
        };
      }
      const mesh = new THREE.Mesh(geo, mat);
      mesh.userData = { type: 'ridge_valley_batch', mode: bucket.mode, color: bucket.color, lines: bucket.lines };
      group.add(mesh);
      rvMeshes += 1;
    }
    this.layerCounters.ridgeValleyMeshes = rvMeshes;
    this.layerCounters.ridgeValleyRidgesIn = rv.ridges?.length ?? 0;
    this.layerCounters.ridgeValleyValleysIn = rv.valleys?.length ?? 0;
  }

  private buildDepressions(): void {
    const group = this.layers.get('depressions')!;
    while (group.children.length) {
      const c = group.children.pop() as THREE.Object3D;
      const anyC = c as unknown as { geometry?: THREE.BufferGeometry; material?: THREE.Material | THREE.Material[] };
      anyC.geometry?.dispose();
      if (Array.isArray(anyC.material)) anyC.material.forEach((m) => m.dispose());
      else anyC.material?.dispose();
    }

    const dep = this.config.depressions as unknown as DepressionResult | null;
    if (!dep || !dep.basins?.length) return;
    const dem = this.config.dem;
    // B1132：积满时间随当前雨情（config.hydrologyFlow）联动；无水文数据则省略（诚实）
    const flow = this.config.hydrologyFlow as unknown as RainfallRunoffResult | null;
    const fillByBasin = flow && flow.peakFlowM3s?.length
      ? estimateBasinFillTimes(dep, flow, dem)
      : null;
    const { width, height } = dem;

    const colorOfDepth = (d: number): number =>
      d >= 20 ? 0x1d4ed8 : d >= 8 ? 0x0369a1 : d >= 3 ? 0x0891b2 : 0x22d3ee;

    /**
     * B3796：**洼地水面按深度色类合批 + 柱子实例化**，同时**保住拾取**（B1135 的洼地面板不可丢）。
     *
     * 原来每个盆地 1 个水面 Mesh + 1 个洼心柱 = 48 个对象（`depressions 24` 的对象数被打包统计）。
     * 水面片几何各自独立、材质只随「深度色阶（4 档）」变化 ⇒ 同色合并为一个 Mesh；
     * 拾取靠 `faceIndex`：每个盆地在合并几何里占据一段连续三角形，
     * `userData.segments = [{faceStart, faceEnd, data}]`，命中后二分回填**与原来完全相同的 data**。
     * 柱子本来就不参与拾取（`raycastAt` 无 `depression_sink` 分支）⇒ 直接 InstancedMesh。
     */
    /**
     * B4590 —— 洼地上限 24（同 B4588/B4589 的"整数上限"族）。
     * 真实山地 DEM 的汇流盆地可达数十个；合批早已是"按深度色类几个 Mesh + 柱实例化"，条数不增 draw call。
     * 上限抬到 **60** 并**透出丢弃数**。
     */
    // B4591：实测（明孝陵）洼地 136 个 —— 上限 60 丢 76 个 ⇒ 抬到 200（柱已实例化 / 水面按色类合批）
    const BASIN_MAX = 200;
    const basins = dep.basins.slice(0, BASIN_MAX);
    this.layerCounters.depressionBasinsDropped = Math.max(0, dep.basins.length - basins.length);
    this.layerCounters.depressionBasinsIn = basins.length; // B3811：输入盆地数（与"画出几个水面 Mesh"配对）
    interface DepSegment { faceStart: number; faceEnd: number; data: Record<string, unknown> }
    const waterBuckets = new Map<number, { verts: number[]; faces: number; segments: DepSegment[] }>();
    // B3798：**先量后改**——统计"边缘收缩"丢掉了多少格、最终有没有水面
    let cellQuadsKept = 0;
    let cellQuadsSkipped = 0;
    // B3797：记录盆地中心经纬度 —— 让"点中洼地能弹面板"可以被**端到端验证**（探针把经纬度投影成屏幕点再点）
    this.depressionBasinCenters = [];
    // B3800：**水面采样点**——用第一个被保留的格子中心（洼心格可能正好是被丢掉的孤立格，
    // 拿它当点击目标会得到"点不中"的假结论。探针点这个点才能验证水面拾取链路）
    let sampleForBasin: { lat: number; lng: number } | null = null;
    this.depressionWaterProbes = [];
    const pillarSpecs: Array<{ x: number; z: number; yBase: number; h: number; color: number; data: Record<string, unknown> }> = [];
    for (const b of basins) {
      sampleForBasin = null;
      const inBasin = new Set(b.cells);
      const verts: number[] = [];
      const cellArea = dem.resolution;
      for (const idx of b.cells) {
        const c = idx % width;
        const r = Math.floor(idx / width);
        /**
         * B3799：**边缘收缩的口径错了，导致这一层从来没画出来过**。
         *
         * 原规则：四邻**全部**在盆地内才画。实测（秦始皇陵 2km，`getDepressionStats()`）
         * `waterQuadsKept 0 / waterQuadsSkipped 3493 / waterMeshes 0` —— 不是"盆地小"，
         * 而是 D8 汇流盆地本质上是**一格宽的汇水路径**，路径上的格子四邻必然有盆地外的格子
         * ⇒ 100% 被丢。B1027 的"洼地积水面"于是长期不可见，B1135 的洼地面板也因此不可达。
         *
         * 新规则：**至少 1 个四邻在盆地内**（只丢掉孤立单格），并把四邻计数记进统计。
         * 每个四边形的大小恰好是**一个 DEM 格**（`halfScene = 格宽/2`），所以"溢出盆地"最多一格，
         * 与"画不出来"相比是可接受的取舍；同时保留 `waterQuadsSkipped` 供核对。
         */
        const nbs = [
          r * width + (c - 1), r * width + (c + 1),
          (r - 1) * width + c, (r + 1) * width + c,
        ];
        const insideNeighbors = nbs.filter((n) => inBasin.has(n)).length;
        if (insideNeighbors === 0) { cellQuadsSkipped += 1; continue; }
        if (!sampleForBasin) {
          sampleForBasin = {
            lat: dem.bbox[3] - ((r + 0.5) / height) * (dem.bbox[3] - dem.bbox[1]),
            lng: dem.bbox[0] + ((c + 0.5) / width) * (dem.bbox[2] - dem.bbox[0]),
          };
        }
        // 四角（场景坐标）抬到溢流水位
        // 两个三角形（左下/右下/右上、左下/右上/左上）
        const p00 = this.latlngToScene(
          dem.bbox[3] - ((r + 0.5) / height) * (dem.bbox[3] - dem.bbox[1]),
          dem.bbox[0] + ((c + 0.5) / width) * (dem.bbox[2] - dem.bbox[0]),
          0,
        );
        // 以场景尺度推算半格尺寸（米 → 场景单位）
        const halfScene = (cellArea * this.config.terrainScale) / 2;
        const elevY = this.projectElevationAt(b.spillElev);
        const A = new THREE.Vector3(p00.x - halfScene, elevY, p00.z - halfScene);
        const B = new THREE.Vector3(p00.x + halfScene, elevY, p00.z - halfScene);
        const C = new THREE.Vector3(p00.x + halfScene, elevY, p00.z + halfScene);
        const D = new THREE.Vector3(p00.x - halfScene, elevY, p00.z + halfScene);
        verts.push(A.x, A.y, A.z, B.x, B.y, B.z, C.x, C.y, C.z);
        verts.push(A.x, A.y, A.z, C.x, C.y, C.z, D.x, D.y, D.z);
        cellQuadsKept += 1;
      }
      if (verts.length >= 9) {
        const fill = fillByBasin?.find((f) => f.basinId === b.id);
        const depthColor = colorOfDepth(b.maxDepth);
        let bucket = waterBuckets.get(depthColor);
        if (!bucket) { bucket = { verts: [], faces: 0, segments: [] }; waterBuckets.set(depthColor, bucket); }
        const tris = verts.length / 9; // 每 3 个顶点 1 三角形（非索引几何）
        const seg: DepSegment = {
          faceStart: bucket.faces,
          faceEnd: bucket.faces + tris - 1,
          data: {
            basinId: b.id, depth: b.maxDepth, areaKm2: b.areaKm2,
            ...(fill ? {
              fillTimeMin: fill.fillTimeMin,
              inflowM3s: fill.inflowM3s,
              capacityM3: fill.capacityM3,
              // 诚实标注：稳态近似（未建模下渗/蒸发/出流），随雨强情景反比变化
              fillBasis: 'B1132 稳态近似 t=V/Q（理性公式汇入，未建模下渗/蒸发/出流）',
            } : {}),
          },
        };
        bucket.segments.push(seg);
        for (const v of verts) bucket.verts.push(v);
        bucket.faces += tris;
      }

      // 洼心标记柱
      const sinkLat = dem.bbox[3] - ((b.sink.row + 0.5) / height) * (dem.bbox[3] - dem.bbox[1]);
      this.depressionBasinCenters.push({
        basinId: b.id,
        lat: sinkLat,
        lng: dem.bbox[0] + ((b.sink.col + 0.5) / width) * (dem.bbox[2] - dem.bbox[0]),
        ...(sampleForBasin ? { waterLat: (sampleForBasin as { lat: number }).lat, waterLng: (sampleForBasin as { lng: number }).lng } : {}),
      });
      if (sampleForBasin) {
        this.depressionWaterProbes.push({
          basinId: b.id,
          lat: (sampleForBasin as { lat: number }).lat,
          lng: (sampleForBasin as { lng: number }).lng,
          spillElev: b.spillElev,
        });
      }
      const sinkLng = dem.bbox[0] + ((b.sink.col + 0.5) / width) * (dem.bbox[2] - dem.bbox[0]);
      const base = this.latlngToScene(sinkLat, sinkLng, 0);
      const topY = this.projectElevationAt(b.spillElev);
      // B4595：深盆地柱会变成"细长尖刺"（截图为证）——视觉夹取到地形宽度 6%，只夹显示不改数据
      const rawH = topY - base.y;
      // B4596c：实测柱高 4.5% × 40km ≈ 1.8km、半径仅 0.05 ⇒ 就是截图里那片"竖直尖刺"；夹到 1.2% 并加粗
      const hCap = this.terrainWidth * 0.012;
      const h = Math.max(0.15, Math.min(rawH, hCap));
      if (rawH > hCap) { this.pillarHeightClamped = (this.pillarHeightClamped ?? 0) + 1; }
      // B3796：柱子只收集参数，循环外一次性实例化（原来每盆地一个 Mesh + 一个材质）
      pillarSpecs.push({
        x: base.x, z: base.z, yBase: base.y, h, color: colorOfDepth(b.maxDepth),
        // B3798：柱子**可以**拾取（原来没人处理 `depression_sink`，导致 B1135 的洼地面板在无水面时不可达）。
        // 数据与水面同一份字段，命中后按 instanceId 还原。
        data: {
          basinId: b.id, depth: b.maxDepth, areaKm2: b.areaKm2,
          ...(fillByBasin?.find((f) => f.basinId === b.id) ? {
            fillTimeMin: fillByBasin.find((f) => f.basinId === b.id)!.fillTimeMin,
            inflowM3s: fillByBasin.find((f) => f.basinId === b.id)!.inflowM3s,
            capacityM3: fillByBasin.find((f) => f.basinId === b.id)!.capacityM3,
            fillBasis: 'B1132 稳态近似 t=V/Q（理性公式汇入，未建模下渗/蒸发/出流）',
          } : {}),
          pickedVia: 'sink',
        },
      });
    }

    // B3796：每类深度色一个水面 Mesh（段表用于拾取）
    for (const [depthColor, bucket] of waterBuckets) {
      if (bucket.verts.length < 9) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(bucket.verts, 3));
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
        color: depthColor,
        emissive: depthColor,
        emissiveIntensity: 0.22,
        transparent: true,
        opacity: 0.55,
        roughness: 0.05,
        metalness: 0.35,
        side: THREE.DoubleSide,
        depthWrite: false,
      }));
      mesh.userData = { type: 'depression_water_batch', segments: bucket.segments };
      group.add(mesh);
    }

    // B3796：洼心柱一次画完（位置/高度/颜色逐实例）
    if (pillarSpecs.length > 0) {
      // B4596c：半径 0.05→0.09（细柱在总览下就是一根刺）
      const pillarGeo = new THREE.CylinderGeometry(0.09, 0.09, 1, 10);
      const pillarMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.8 });
      const inst = new THREE.InstancedMesh(pillarGeo, pillarMat, pillarSpecs.length);
      inst.frustumCulled = false;
      const m4 = new THREE.Matrix4();
      const color = new THREE.Color();
      pillarSpecs.forEach((sp, i) => {
        m4.makeScale(1, sp.h, 1);
        m4.setPosition(sp.x, sp.yBase + sp.h / 2, sp.z);
        inst.setMatrixAt(i, m4);
        inst.setColorAt(i, color.setHex(sp.color));
      });
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.userData = {
        type: 'depression_sink_batch', count: pillarSpecs.length,
        per: pillarSpecs.map((sp) => sp.data),
      };
      group.add(inst);
    }
    this.depressionStats = {
      basins: basins.length,   // B4595：不再回退成旧上限 24
      waterQuadsKept: cellQuadsKept,
      waterQuadsSkipped: cellQuadsSkipped,
      waterMeshes: waterBuckets.size,
      pillars: pillarSpecs.length,
    };
    logger.debug('Yin3D', `洼地图层：${basins.length} 个盆地（共 ${dep.basins.length}；水面格 保留 ${cellQuadsKept} / 收缩丢弃 ${cellQuadsSkipped}；柱高夹取 ${this.pillarHeightClamped ?? 0}）`);
  }

  /** 高程 → 场景 y（与 buildTerrain 同口径） */
  /**
   * B3788：**缺块矩形的细分网格**（纯函数，导出供单测）。
   *
   * 输入 `rects`：归一化 `[u0,v0,u1,v1]`（v 从南算），`bbox`：`[w,s,e,n]`。
   * 输出：每个格子四个角的 `[lat,lng]`（`c00,c10,c11,c01` 顺序），供调用方投影到场景。
   * 越界与退化矩形（宽或高为 0）直接丢弃 —— 缺块图不该因为服务端脏数据画出奇怪形状。
   */
  private coverageGapCells(rects: number[][], subdiv: number): Array<Array<[number, number]>> {
    const dem = this.config.dem;
    const [w, s, e, n] = dem.bbox;
    const dW = e - w, dN = n - s;
    if (!(dW > 0) || !(dN > 0)) return [];
    const N = Math.max(1, Math.min(16, Math.floor(subdiv)));
    const cells: Array<Array<[number, number]>> = [];
    for (const r of rects) {
      if (!Array.isArray(r) || r.length < 4) continue;
      const u0 = Math.max(0, Math.min(1, Number(r[0])));
      const v0 = Math.max(0, Math.min(1, Number(r[1])));
      const u1 = Math.max(0, Math.min(1, Number(r[2])));
      const v1 = Math.max(0, Math.min(1, Number(r[3])));
      if (!(u1 > u0) || !(v1 > v0)) continue;
      for (let i = 0; i < N; i++) {
        for (let j = 0; j < N; j++) {
          const ua = u0 + (u1 - u0) * (i / N), ub = u0 + (u1 - u0) * ((i + 1) / N);
          const va = v0 + (v1 - v0) * (j / N), vb = v0 + (v1 - v0) * ((j + 1) / N);
          const lngA = w + ua * dW, lngB = w + ub * dW;
          const latA = s + va * dN, latB = s + vb * dN;
          cells.push([[latA, lngA], [latA, lngB], [latB, lngB], [latB, lngA]]);
        }
      }
    }
    return cells;
  }

  /**
   * B3788：**DEM 缺块区域高亮**。
   *
   * 由来：服务端早就如实回报 `coverage.complete=false`（B3604/B3777），结果面板也加了文字提示，
   * 但 3D 视图里**看不出来洞在哪** —— 用户看到"龙脉断了一截"，无法判断是地形判断不出来，
   * 还是数据根本没取到。文字要说，图也要说。
   *
   * `failedRects` 由服务端给出（归一化 `[u0,v0,u1,v1]`，v 从南算，缓存命中时也带）。
   * 画法：每块按 6×6 细分贴地铺一层半透明琥珀面（`depthWrite:false`），
   * 压在所有要素之上（`renderOrder=4`）—— 它是"数据可信度"提示，不是地形装饰。
   */
  private buildCoverageGaps(): void {
    const group = this.layers.get('terrain')!;
    // 幂等：重建/更新时先清掉上一批（避免 dem 更新后残留旧缺块框）
    for (let i = group.children.length - 1; i >= 0; i--) {
      const c = group.children[i] as unknown as { userData?: { type?: string }; geometry?: THREE.BufferGeometry; material?: THREE.Material };
      if (c.userData?.type !== 'coverage_gap_batch') continue;
      group.remove(c as unknown as THREE.Object3D);
      c.geometry?.dispose();
      c.material?.dispose();
    }
    this.coverageGapRects = 0;

    const rects = this.config.dem.metadata?.partialCoverage?.failedRects ?? [];
    if (rects.length === 0) return;
    // 每块 6×6 细分：足够贴合起伏，又不至于把缺块画成"新地形"
    const cells = this.coverageGapCells(rects, 6);
    if (cells.length === 0) return;
    const pos: number[] = [];
    for (const [c00, c10, c11, c01] of cells) {
      const p00 = this.latlngToScene(c00[0], c00[1], 2);
      const p10 = this.latlngToScene(c10[0], c10[1], 2);
      const p11 = this.latlngToScene(c11[0], c11[1], 2);
      const p01 = this.latlngToScene(c01[0], c01[1], 2);
      pos.push(p00.x, p00.y, p00.z, p10.x, p10.y, p10.z, p11.x, p11.y, p11.z);
      pos.push(p00.x, p00.y, p00.z, p11.x, p11.y, p11.z, p01.x, p01.y, p01.z);
    }
    const drawn = rects.filter((r) => Array.isArray(r) && r.length >= 4 && Number(r[2]) > Number(r[0]) && Number(r[3]) > Number(r[1])).length;
    if (pos.length < 9) return;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
      color: 0xf59e0b, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide,
    }));
    mesh.renderOrder = 4;
    mesh.userData = { type: 'coverage_gap_batch', rects: drawn };
    group.add(mesh);
    this.coverageGapRects = drawn;
    logger.debug('Yin3D', `DEM 缺块高亮：${drawn} 块（地形不完整，龙脉/水系可能断线）`);
  }

  private projectElevationAt(elev: number): number {
    return projectElevationY(elev, this.elevMin, this.elevMax, this.config.exaggeration, this.terrainWidth);
  }

  // ─── B1027：地形风场流线 ──────────────────

  /**
   * 地形风场图层：沿风向布置若干**流线**（迎风坡加速→暖色、背风风影→冷色），
   * 并在流线上放**流动粒子**（复用流向滴水的弧长参数化机制）。
   *
   * 表达口径（与 `computeWindExposure` 一致）：倍率为**地形暴露度经验值**（非 CFD）。
   * 流线起点取上风侧边界等距分布（自网格最上风边进入），条数由 `windStreamlineCount` 限制。
   */
  /**
   * B3848：**流向场缓存**（按 DEM 内容键）。`computeFlowDirectionField` 是 DEM 的纯函数，
   * 而一次 3D 打开会 `updateTerrain` 多次、每次都会重建水文层 ⇒ 不缓存就每次重扫整幅网格。
   * 只留一格（同 B1353 的 DEM 水系单槽）：内存可控，且换地形时自然重建。
   */
  private flowFieldCache: { key: string; field: ReturnType<typeof computeFlowDirectionField> } | null = null;
  /** B3850c：箭头场"平坦格占比 → 步长"判定的缓存（DEM 纯函数，同一份网格只算一次） */
  private flatRatioCache: { key: string; stepEff: number } | null = null;
  private hydroFlowFieldFor(dem: DEMGrid): ReturnType<typeof computeFlowDirectionField> {
    const key = demContentKey(dem);
    if (this.flowFieldCache && this.flowFieldCache.key === key) {
      this.layerCounters.flowFieldHits = (this.layerCounters.flowFieldHits ?? 0) + 1;
      return this.flowFieldCache.field;
    }
    const field = computeFlowDirectionField(dem);
    this.layerCounters.flowFieldComputes = (this.layerCounters.flowFieldComputes ?? 0) + 1;
    this.flowFieldCache = { key, field };
    return field;
  }

  /**
   * B3847：**流线条数单一真源**（默认 10 + 夹取 1..40）。
   * 原来默认值在构造与 `buildWindField` 两处各写一遍（`b1569` 锁用"出现 2 次"来保证一致）；
   * B3847 的"按层输入签名"又需要读到同一个目标值 ⇒ 三处写死就没法保证一致，收敛成一个方法，锁改判"两处都调它"。
   */
  private windStreamlineTarget(): number {
    return Math.max(1, Math.min(40, this.config.windStreamlineCount ?? 10));
  }


  // ═══════════════════════════════════════════════════════════════
  // B4337 —— nullschool 式流动尾迹（水流 + 风场）
  //
  // 用户反馈：风场"没有方向性/流动性"、箭头不好看，且叠加物太多**看不到卫星贴图**。
  // 参考 earth.nullschool.net 的做法：粒子沿矢量场对流、画成**短尾迹**、低透明度叠加、按速度着色。
  // 实现要点：
  //  - 每条尾迹 = 一个线段（上一位置 ← 当前位置），全部装进**一个** `LineSegments`（1 个 draw call）；
  //  - 每帧只改 position/color 两个属性（不新建几何、不新建材质）；
  //  - 启用尾迹时**隐藏静态风场粒子与箭头层**（`windField` / `qiArrows`）——这是"看不到底图"的直接原因。
  // ═══════════════════════════════════════════════════════════════
  private flowTrails: Array<{
    key: 'water' | 'wind';
    state: FlowTrailState;
    lines: THREE.LineSegments;
    pos: Float32Array;
    col: Float32Array;
    speedAt: ((c: number, r: number) => number) | null;
  }> = [];
  private flowTrailRespawns = 0;

  /** 是否启用流动尾迹（默认开；`FLOW_TRAILS=0` 或 config 可关） */
  private flowTrailsEnabled(): boolean {
    const cfg = (this.config as unknown as { flowTrails?: boolean }).flowTrails;
    if (cfg === false) return false;
    return true;
  }

  private buildFlowTrails(): void {
    const group = this.layers.get('flowTrails') ?? this.layers.get('windField');
    if (!group) return;
    /**
     * B5660（复审 PERF-01）：**尾迹不可见时别取流场**。
     * 旧实现无论 visible 都跑 `computeFlowDirectionField`（隐藏层也烧 CPU/内存）。
     * 首次打开时由 `setLayerVisible('flowTrails', true)` 触发补齐。
     */
    if (!group.visible) {
      for (const t of this.flowTrails) {
        t.lines.geometry.dispose();
        (t.lines.material as THREE.Material).dispose();
        group.remove(t.lines);
      }
      this.flowTrails = [];
      return;
    }
    // 清旧
    for (const t of this.flowTrails) {
      t.lines.geometry.dispose();
      (t.lines.material as THREE.Material).dispose();
      group.remove(t.lines);
    }
    this.flowTrails = [];
    if (!this.flowTrailsEnabled()) return;

    const dem = this.config.dem;
    const width = dem.width, height = dem.height;
    const wind = this.config.windField as unknown as WindFieldResult | null;
    const flowField = this.hydroFlowFieldFor(dem);

    /**
     * B4364 —— **粒子数按"跨度"补偿**（用户反馈：20km 视野下尾迹太稀）。
     *
     * 原来按**格子数**给（`width*height*0.02`）：2km 与 20km 的 DEM 都是 176–198 格，
     * 所以粒子数几乎不变，但每格代表的实际米数差 10 倍 ⇒ **世界空间密度骤降**，看上去"稀"。
     *
     * 处置：以 2km 为基准，按跨度线性补偿（上限 2.5×，总粒子数硬上限 3200 保护帧率），
     * 尾迹寿命同步拉长（1.0–1.6×）让远处的轨迹连续；两个补偿系数都进 `layerCounters` 供自证。
     */
    const { spanKm, densityMul, lifeMul } = flowTrailScale(this.config.dem.bbox);
    this.layerCounters.flowTrailSpanKm = Math.round(spanKm * 10) / 10;
    this.layerCounters.flowTrailDensityMul = Math.round(densityMul * 100) / 100;

    // ── 水流尾迹：沿 D8 汇流方向 ──
    const waterCount = Math.min(3200, Math.round(Math.max(200, Math.min(1600, width * height * 0.02)) * densityMul));
    const waterState = createFlowTrails({ count: waterCount, width, height, speedCellsPerSec: 5, maxAgeSec: 2.0 * lifeMul });
    const water = this.makeTrailLines(waterState.xs.length, 0x38bdf8);
    group.add(water.lines);
    this.flowTrails.push({
      key: 'water', state: waterState, lines: water.lines, pos: water.pos, col: water.col, speedAt: null,
    });

    // ── 风场尾迹：统一风向 × 地形加速/风影 ──
    if (wind) {
      const windCount = Math.min(2400, Math.round(Math.max(150, Math.min(1200, width * height * 0.015)) * densityMul));
      const windState = createFlowTrails({ count: windCount, width, height, speedCellsPerSec: 7, maxAgeSec: 1.8 * lifeMul });
      const w = this.makeTrailLines(windState.xs.length, 0xa5f3fc);
      group.add(w.lines);
      this.flowTrails.push({
        key: 'wind', state: windState, lines: w.lines, pos: w.pos, col: w.col,
        speedAt: (c, r) => {
          const idx = r * width + c;
          const s = wind.speedRatio?.[idx];
          return Number.isFinite(s) && s > 0 ? Math.max(0.25, Math.min(2.5, s)) : 1;
        },
      });
    }
    this.layerCounters.flowTrailParticles = this.flowTrails.reduce((s, t) => s + t.state.xs.length, 0);
    this.layerCounters.flowTrailSegments = this.layerCounters.flowTrailParticles;
    /**
     * B4378 —— **风/水分开计数**（用户反馈的是"**风**的粒子"）。
     * 合并计数（`flowTrailParticles = 水 + 风`）看不出"风这一路是不是空的"——
     * 而 `flowTrails` 里 `wind` 只在 `config.windField` 存在时才创建，缺风场数据会**静默少一半**。
     */
    this.layerCounters.flowTrailWaterParticles =
      this.flowTrails.filter((t) => t.key === 'water').reduce((s, t) => s + t.state.xs.length, 0);
    this.layerCounters.flowTrailWindParticles =
      this.flowTrails.filter((t) => t.key === 'wind').reduce((s, t) => s + t.state.xs.length, 0);

    this.applyHideStaticFlow();
  }

  /**
   * B5660（复审 VIS-01）—— **启用尾迹时隐藏静态风场/箭头**，但**用户显式开启的不隐藏**。
   * 抽成方法便于单测（`null`=从未手动操作 ⇒ 维持旧行为）。
   */
  private applyHideStaticFlow(): void {
    const hideStatic = (this.config as unknown as { hideStaticFlow?: boolean }).hideStaticFlow !== false;
    if (!hideStatic) return;
    const wf = this.layers.get('windField');
    const qa = this.layers.get('qiArrows');
    if (wf && wf.visible && this.windFieldUserRequested !== true) {
      wf.visible = false;
      this.layerCounters.windFieldHidden = 1;
    }
    if (qa && qa.visible && this.qiArrowsUserRequested !== true) {
      qa.visible = false;
      this.layerCounters.qiArrowsHidden = 1;
    }
  }

  /** 建一条尾迹线（2 顶点/粒子，顶点色） */
  private makeTrailLines(count: number, colorHex: number): { lines: THREE.LineSegments; pos: Float32Array; col: Float32Array } {
    const pos = new Float32Array(count * 6);       // 每粒子 2 个顶点 × xyz
    const col = new Float32Array(count * 6);       // 每顶点 RGB
    const c0 = new THREE.Color(colorHex);
    for (let i = 0; i < count; i++) {
      col[i * 6 + 0] = c0.r; col[i * 6 + 1] = c0.g; col[i * 6 + 2] = c0.b;
      col[i * 6 + 3] = c0.r; col[i * 6 + 4] = c0.g; col[i * 6 + 5] = c0.b;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.LineBasicMaterial({
      vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const lines = new THREE.LineSegments(geo, mat);
    lines.frustumCulled = false;
    lines.userData = { type: 'flow_trail_lines', count };
    lines.renderOrder = 3;
    return { lines, pos, col };
  }

  /** 每帧推进（只在层可见且启用时） */
  private updateFlowTrails(now: number): void {
    if (this.flowTrails.length === 0) return;
    // B5660（PERF-01）：隐藏层不推进、也不取流场（旧实现注释说"只在可见时"，实际没判）
    const trailGroup = this.layers.get('flowTrails');
    if (trailGroup && !trailGroup.visible) return;
    const dem = this.config.dem;
    const width = dem.width, height = dem.height;
    const last = (this as unknown as { __flowTrailLast?: number }).__flowTrailLast ?? now;
    const dtSec = Math.max(0, Math.min(0.12, (now - last) / 1000));
    (this as unknown as { __flowTrailLast?: number }).__flowTrailLast = now;
    if (dtSec <= 0) return;

    const flowField = this.hydroFlowFieldFor(dem);
    const wind = this.config.windField as unknown as WindFieldResult | null;
    const bbox = dem.bbox;
    const scale = this.config.terrainScale;
    const cosLat = Math.cos((((bbox[1] + bbox[3]) / 2) * Math.PI) / 180);
    const METERS_PER_DEG_LNG = 111320;
    const xOfCol = (c: number) => (c / Math.max(1, width - 1)) * (bbox[2] - bbox[0]) * METERS_PER_DEG_LNG * cosLat * scale;
    /**
     * B5632 —— **z 方向原来带负号**（用户反馈：「粒子效果没贴合在图上，偏移出去了」）。
     *
     * 地形/龙脉/水系统一用 `geoToScene`：`z = (maxLat - lat) * 米/度 * scale` ⇒ **z 随纬度递减而增大**（北 0 → 南 depth）。
     * 这里原来写成 `-((r/(h-1)) * …)` ⇒ 粒子整片落在 **z<0（图的北侧、地形矩形之外）**，
     * 实测 419 个尾迹顶点 **100% 出界**，屏幕上就是"游离在图外的粒子"。
     */
    const zOfRow = (r: number) => ((r / Math.max(1, height - 1)) * (bbox[3] - bbox[1]) * 111320 * scale);

    for (const t of this.flowTrails) {
      const dirAt = t.key === 'water'
        ? (c: number, r: number) => {
            const dirCode = flowField.dir[r * width + c];
            if (!Number.isFinite(dirCode) || dirCode < 0) return null;
            const dc = D8_DC[dirCode], dr = D8_DR[dirCode];
            const len = Math.hypot(dc, dr) || 1;
            return { x: dc / len, y: dr / len };
          }
        : (() => {
            if (!wind) return () => null;
            const vx = wind.windVector.x, vy = wind.windVector.y;
            const len = Math.hypot(vx, vy) || 1;
            // 网格行向下 = 南，风向 y 为正=北 ⇒ 行方向取反
            const wx = vx / len, wy = -(vy / len);
            /**
             * B4384 —— **近地风绕地形**（用户反馈「风的粒子…未贴合」）。
             *
             * 实测（本批探针）：尾迹与底图对比度 ΔL 中位 **87**（看得清，不是发白），
             * 而风场方向是**单一常向量** ⇒ 20km 视野里所有粒子呈**平行直线横切山脊**，
             * 这正是"看着不像贴在地形上"的来源。
             *
             * 处置：把风向与**局部下坡方向**按坡度混合 ——
             *   `w = clamp(gradient / 60m每格, 0, 0.55)`，平地保持纯风向、陡坡最多 55% 顺着坡走。
             * 说明：这是**视觉近似**（真实近地风还要考虑压力场/粗糙度），不是物理求解；
             * 判据落在"陡处走向更贴地形"，计数 `flowTrailWindDeflected` 供自证。
             */
            const demW = width, demH = height, data = this.config.dem.data;
            const cellM = Math.max(1, (this.config.dem.resolution ?? 30));
            const at = (c: number, r: number) => {
              const cc = Math.max(0, Math.min(demW - 1, c));
              const rr = Math.max(0, Math.min(demH - 1, r));
              const v = data[rr * demW + cc];
              return Number.isFinite(v) ? v : 0;
            };
            /**
             * B4385 —— 绕流统计改为**构建期按网格算一次**。
             * 原实现在 `dirAt` 闭包里累加：那是**每粒子每帧**都跑一次，且 `let` 在闭包外 ⇒ **跨帧无限累加**，
             * "360" 这类数字既不稳定也无法解释（跑得越久越大）。网格级统计是**确定值**，可跨次比较。
             */
            {
              let steep = 0, sumDeg = 0;
              for (let r = 1; r < demH - 1; r += 1) {
                for (let c = 1; c < demW - 1; c += 1) {
                  const gx = (at(c + 1, r) - at(c - 1, r)) / (2 * cellM);
                  const gy = (at(c, r + 1) - at(c, r - 1)) / (2 * cellM);
                  const mag = Math.hypot(gx, gy);
                  if (!(mag > 0.02)) continue;
                  const wgt = Math.max(0, Math.min(0.55, mag / 0.6));
                  if (wgt <= 0.15) continue;
                  const dx = -gx / mag, dy = -gy / mag;
                  const bx = wx * (1 - wgt) + dx * wgt;
                  const by = wy * (1 - wgt) + dy * wgt;
                  const bl2 = Math.hypot(bx, by) || 1;
                  const cosA = Math.max(-1, Math.min(1, (bx / bl2) * wx + (by / bl2) * wy));
                  sumDeg += (Math.acos(cosA) * 180) / Math.PI;
                  steep += 1;
                }
              }
              this.layerCounters.flowTrailWindSteepCells = steep;
              this.layerCounters.flowTrailWindDeflectDegAvg = steep > 0 ? Math.round((sumDeg / steep) * 10) / 10 : 0;
            }
            return (c: number, r: number) => {
              const ci = Math.round(c), ri = Math.round(r);
              // 梯度（向东/向南为正），再取下坡方向 = -grad
              const gx = (at(ci + 1, ri) - at(ci - 1, ri)) / (2 * cellM);
              const gy = (at(ci, ri + 1) - at(ci, ri - 1)) / (2 * cellM);
              const mag = Math.hypot(gx, gy);
              if (!(mag > 0.02)) return { x: wx, y: wy };          // 平地：纯风向
              const wgt = Math.max(0, Math.min(0.55, mag / 0.6));   // 坡度 ~0.6(=31°) 到上限
              const dx = -gx / mag, dy = -gy / mag;                 // 下坡（行向下为正）
              const bx = wx * (1 - wgt) + dx * wgt;
              const by = wy * (1 - wgt) + dy * wgt;
              const bl = Math.hypot(bx, by) || 1;
              return { x: bx / bl, y: by / bl };
            };
          })();
      this.flowTrailRespawns += stepFlowTrails(t.state, {
        dtSec, width, height, dirAt, speedAt: t.speedAt ?? undefined,
        respawnAt: () => [Math.random() * (width - 1), Math.random() * (height - 1)],
      });
      const st = t.state;
      /**
       * B4338：**尾迹按速度着色**（nullschool 的关键观感之一；此前是单色）。
       * 色阶：慢 = 深蓝(0x1d4ed8) → 中 = 青(0x38bdf8) → 快 = 近白(0xf0f9ff)。
       * 速度来自该粒子的局部倍率（风场 = speedRatio；水流无倍率 ⇒ 用 1）。
       */
      const cSlow = { r: 0x1d / 255, g: 0x4e / 255, b: 0xd8 / 255 };
      const cFast = { r: 0xf0 / 255, g: 0xf9 / 255, b: 0xff / 255 };
      for (let i = 0; i < st.xs.length; i++) {
        const mul = t.speedAt ? t.speedAt(Math.round(st.xs[i]), Math.round(st.ys[i])) : 1;
        const f = Math.max(0, Math.min(1, (Number.isFinite(mul) ? mul : 1) / 2));
        const cr = cSlow.r + (cFast.r - cSlow.r) * f;
        const cg = cSlow.g + (cFast.g - cSlow.g) * f;
        const cb = cSlow.b + (cFast.b - cSlow.b) * f;
        t.col[i * 6 + 0] = cr; t.col[i * 6 + 1] = cg; t.col[i * 6 + 2] = cb;
        t.col[i * 6 + 3] = cr; t.col[i * 6 + 4] = cg; t.col[i * 6 + 5] = cb;
        const x0 = xOfCol(st.px[i]), z0 = zOfRow(st.py[i]);
        const x1 = xOfCol(st.xs[i]), z1 = zOfRow(st.ys[i]);
        /**
         * B4371（用户反馈"风粒子可视化与材质未贴合"）：
         * 原来抬升 **+6 场景单位**，而其它贴地图层用的是 +0.12 / +0.18 / +0.22 / +1.5
         * （`depression` 水面 +0.22、`qi arrows` +1.5）⇒ 尾迹比地表高出 4–50 倍，看上去"悬空、没贴合"。
         * 改为 **+1.5**（与气场箭头同档：既避免与地形 z-fighting，又贴着坡面走）。
         */
        const LIFT = 1.5;
        const y0 = this.sampleTerrainY(x0, z0) + LIFT, y1 = this.sampleTerrainY(x1, z1) + LIFT;
        t.pos[i * 6 + 0] = x0; t.pos[i * 6 + 1] = y0; t.pos[i * 6 + 2] = z0;
        t.pos[i * 6 + 3] = x1; t.pos[i * 6 + 4] = y1; t.pos[i * 6 + 5] = z1;
      }
      const geo = t.lines.geometry;
      (geo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      (geo.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;   // B4338：速度色阶
    }
    this.layerCounters.flowTrailRespawns = this.flowTrailRespawns;
  }

  private buildWindField(): void {
    const group = this.layers.get('windField')!;
    while (group.children.length) {
      const c = group.children.pop() as THREE.Object3D;
      const anyC = c as unknown as { geometry?: THREE.BufferGeometry; material?: THREE.Material | THREE.Material[] };
      anyC.geometry?.dispose();
      if (Array.isArray(anyC.material)) anyC.material.forEach((m) => m.dispose());
      else anyC.material?.dispose();
    }
    // 清掉风场粒子（保留水文粒子）；B3779：批量引用随之失效
    this.flowDroplets = this.flowDroplets.filter((d) => d.layer !== 'windField');
    this.windParticleBatch = null;

    const wind = this.config.windField as unknown as WindFieldResult | null;
    if (!wind) return;
    const __wt0 = performance.now(); // B3849：内部计时起点（starts 段 = 起点分布 + 风口补种 + 粒子批容量）
    const dem = this.config.dem;
    const { width, height } = dem;
    const count = this.windStreamlineTarget(); // B3847：默认值与夹取收敛到单一真源（B3298：24→10 主干流线）

    // 风向（吹向）在网格上的步进方向
    const bx = wind.windVector.x; // 东向
    const by = wind.windVector.y; // 北向
    // B3779：风场粒子批量（容量 = 流线数 × 每条上限 16；实际数量最后用 count 收口）
    const windBatch = new THREE.InstancedMesh(
      // B3298：粒子加大（0.006→0.011）并提高亮度——用户反馈「没有粒子感」
      new THREE.SphereGeometry(Math.max(0.11, this.terrainWidth * 0.011), 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xa5f3fc, transparent: true, opacity: 0.95, depthWrite: false }),
      Math.max(1, count * 16),
    );
    windBatch.frustumCulled = false;
    windBatch.userData = { type: 'wind_particle_batch', capacity: Math.max(1, count * 16) };
    group.add(windBatch);
    this.windParticleBatch = windBatch;
    let windIdx = 0;

    // 起点：上风侧边界等距分布（沿垂直风向的边）
    const starts: Array<[number, number]> = [];
    for (let i = 0; i < count; i++) {
      const f = (i + 0.5) / count;
      if (Math.abs(bx) >= Math.abs(by)) {
        // 主风向偏东西 ⇒ 起点在东西边界
        starts.push([bx > 0 ? 0.5 : width - 1.5, Math.round(f * (height - 1))]);
      } else {
        const row = by > 0 ? height - 1.5 : 0.5; // 吹向北 ⇒ 从南边入
        starts.push([Math.round(f * (width - 1)), row]);
      }
    }

    // B1569：青色系色阶（规格④「青色箭头独立图层、方向一致有主次」）——亮度分层替代原红橙蓝灰多色系
    const colorOfRatio = (r: number): number =>
      r >= 1.25 ? 0x67e8f9 : r >= 1.05 ? 0x22d3ee : r <= 0.75 ? 0x164e63 : r <= 0.95 ? 0x0e7490 : 0x155e75;

    // B1159：风口全域定位（speedMs 逐格 argmax——风最猛处即煞风口）
    let maxIdx = -1;
    let maxSpeed = 0;
    for (let i = 0; i < wind.speedMs.length; i++) {
      if (Number.isFinite(wind.speedMs[i]) && wind.speedMs[i] > maxSpeed) { maxSpeed = wind.speedMs[i]; maxIdx = i; }
    }

    // B1569：风口加密加长（规格④）——在风速极值格（风口）周边补 6 条种子线，tube 半径 ×1.5 突出主风口
    const bonusStarts: Array<[number, number]> = [];
    if (maxIdx >= 0) {
      const mr = Math.floor(maxIdx / width);
      const mc = maxIdx % width;
      const span = Math.max(3, Math.round(Math.min(width, height) * 0.06));
      for (let k = 0; k < 3; k++) { // B3298：风口补种 6→3（降低局部堆叠）
        const ang = (k / 3) * Math.PI * 2 + Math.PI / 6;
        const cc = Math.round(mc + Math.cos(ang) * span);
        const rr = Math.round(mr + Math.sin(ang) * span);
        if (cc >= 0 && cc < width && rr >= 0 && rr < height) bonusStarts.push([cc, rr]);
      }
    }

    // B1569：主循环 + 风口补种（bonus 线加粗 ×1.5，加密加长主风口）
    const allStarts: Array<{ cell: [number, number]; bonus: boolean }> = [
      ...starts.map((cell) => ({ cell, bonus: false })),
      ...bonusStarts.map((cell) => ({ cell, bonus: true })),
    ];
    /**
     * B3823：**风场流线按"共用一份材质"合批**（实测 13 条 TubeGeometry，每条 700 顶点 + 一份材质）。
     * 材质本来就相同（vertexColors + opacity 0.55）；拾取只用 `avgRatio`（面板按它判 upwind/shelter）
     * ⇒ 顶点/颜色拼接成一个 Mesh，段表按 `faceIndex` 回填 `{avgRatio}`（B3796/B3805 同一手法）。
     */
    const windPos: number[] = [];
    const windCol: number[] = [];
    const windUv: number[] = [];
    const windSegments: Array<{ faceStart: number; faceEnd: number; data: Record<string, unknown> }> = [];
    let windFaces = 0;
    this.subMark('windField', 'starts', __wt0);
    const __wt1 = performance.now();
    // B3849c：风暴露场**每条流线各算一遍整幅网格**？不——这里算一次传下去（同 B3848 的水文流向场）
    const windExposureField = computeWindExposure(dem, { windDirDeg: wind.windDirDeg, withSpeedField: true });
    let windTubes = 0;
    for (const { cell: [sc, sr], bonus } of allStarts) {
      // B1159：改用带绕流偏折+隔挡截断的追踪（转向/风止可视化）
      const prof = traceWindProfileDeflected(dem, [sc, sr], wind.windDirDeg, 80, { field: windExposureField });
      if (prof.coords.length < 2) continue;
      const points: THREE.Vector3[] = prof.coords.map(([lng, lat]) => this.latlngToScene(lat, lng, 6));
      // B1159：逐段着色（每顶点按当地 ratio 染色——隔挡段即视觉冷段，替代旧全程单色）
      // B1163：Line(1px) → TubeGeometry 管状线（用户实测反馈 1px 线近乎不可见）；
      //        逐段染色保留：tubular 段序号映射回 ratio 采样点
      const avgRatio = prof.ratio.reduce((a, b) => a + b, 0) / prof.ratio.length;
      // B3298：管径收细（0.0045→0.0022）——原粗管在总览下糊成一片，是「杂乱」主因之一
      const tubeR = Math.max(0.022, this.terrainWidth * 0.0022) * (bonus ? 1.35 : 1);
      const curve = new THREE.CatmullRomCurve3(points);
      const tubular = Math.min(140, Math.max(24, points.length * 2));
      const lineGeo = new THREE.TubeGeometry(curve, tubular, tubeR, 5, false);
      const radial = 6; // radialSegments+1
      const colors = new Float32Array(lineGeo.attributes.position.count * 3);
      const tmp = new THREE.Color();
      for (let vi = 0; vi < lineGeo.attributes.position.count; vi++) {
        const tubIdx = Math.floor(vi / radial);
        const pi = Math.min(points.length - 1, Math.round((tubIdx / tubular) * (points.length - 1)));
        tmp.setHex(colorOfRatio(prof.ratio[pi] ?? 1));
        colors[vi * 3] = tmp.r; colors[vi * 3 + 1] = tmp.g; colors[vi * 3 + 2] = tmp.b;
      }
      lineGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      {
        // B3823：TubeGeometry 是索引几何 ⇒ 先 toNonIndexed 再拼接（faceIndex 语义与合批前一致）
        const nonIdx = lineGeo.index ? lineGeo.toNonIndexed() : lineGeo;
        const posAttr2 = nonIdx.getAttribute('position');
        const colAttr2 = nonIdx.getAttribute('color');
        const uvAttr2 = nonIdx.getAttribute('uv');
        const tris = posAttr2.count / 3;
        windSegments.push({ faceStart: windFaces, faceEnd: windFaces + tris - 1, data: { avgRatio, bonus } });
        for (let i = 0; i < posAttr2.count; i++) {
          windPos.push(posAttr2.getX(i), posAttr2.getY(i), posAttr2.getZ(i));
          windCol.push(colAttr2 ? colAttr2.getX(i) : 1, colAttr2 ? colAttr2.getY(i) : 1, colAttr2 ? colAttr2.getZ(i) : 1);
          if (uvAttr2) windUv.push(uvAttr2.getX(i), uvAttr2.getY(i));
        }
        windFaces += tris;
        windTubes += 1;
        if (nonIdx !== lineGeo) nonIdx.dispose();
        lineGeo.dispose();
      }
      // B1159：风止标记（深风影截断点 = 气遇山而止的聚气候选）
      if (prof.windStopped && prof.windStopCoord) {
        const stopP = this.latlngToScene(prof.windStopCoord[1], prof.windStopCoord[0], 6);
        const stopSp = this.makeTextSprite('风止·聚气', { color: '#6ee7b7', bg: 'rgba(2,6,23,0.8)', scale: 0.8 });
        if (stopSp) {
          stopSp.position.set(stopP.x, stopP.y + 1.2, stopP.z);
          stopSp.userData = { type: 'wind_stop_marker', basis: '深风影截断（developer_note 简化绕流，非 CFD）' };
          group.add(stopSp);
        }
      }

      // 累计弧长 + 流动粒子（复用弧长参数化）
      const cum: number[] = [0];
      for (let i = 1; i < points.length; i++) cum.push(cum[i - 1] + points[i].distanceTo(points[i - 1]));
      const total = cum[cum.length - 1];
      if (!(total > 0)) continue;
      const pathIndex = this.flowPaths.length;
      this.flowPaths.push({ points, cum, total });
      // B3298：粒子密度提高（每 3.5 单位一颗、上限 16）——「粒子感」来自连续流动而非静态点
      const perPath = Math.max(4, Math.min(16, Math.round(total / 3.5)));
      for (let k = 0; k < perPath; k++) {
        if (windIdx < windBatch.count) {
          this.flowDroplets.push({
            mesh: null, batch: windBatch, index: windIdx, path: pathIndex, u: k / perPath,
            speedPerSec: 0.26 + 0.10 * Math.max(0, avgRatio - 1), // B3298：0.16→0.26 基线提速（流动感）
            layer: 'windField',
          });
          windIdx += 1;
        }
      }
    }
    this.subMark('windField', 'streamlines', __wt1);
    const __wt2 = performance.now();
    // B3779：实际粒子数收口（容量是上限；count 控制真正绘制多少个）
    windBatch.count = windIdx;
    windBatch.instanceMatrix.needsUpdate = true;
    this.applyFlowDropletPositions();
    // B1159：风口标记（全域 argmax speedMs——风最猛处即煞风口，与「风止·聚气」对偶）
    if (maxIdx >= 0) {
      const mc = maxIdx % dem.width;
      const mr = Math.floor(maxIdx / dem.width);
      const mp = this.latlngToScene(...(gridToLngLatSimple(dem, mc, mr) as [number, number]).slice().reverse() as [number, number], 6);
      const sp = this.makeTextSprite(`风口 ${maxSpeed.toFixed(1)}m/s`, { color: '#fda4af', bg: 'rgba(69,10,10,0.82)', scale: 0.8 });
      if (sp) {
        sp.position.set(mp.x, mp.y + 1.6, mp.z);
        sp.userData = { type: 'wind_gap_marker', speedMs: maxSpeed, basis: '逐格风速 argmax（地形暴露度经验口径，非 CFD）' };
        group.add(sp);
      }
    }
    // ── B1230：风场组织化青色箭头（InstancedMesh 一次 draw call）──
    // 方向=windField.windVector 全场一致（「风向必须一致、有主次」——用户对标要求）；
    // 密度：风速权重拒绝采样（风口 100% 保留、弱风区 50%）+ 风口箭头加大（0.9→2.5 倍）；
    // B1246 P3：风口邻域细网格（wStep/2，ratio≥0.85）二次采样加密 + 行程加长至 2.2；
    // 流动：shader time uniform 沿风向持续位移循环（与流线管/粒子同层 windField 开关联动）。
    // 诚实化：方向为算法风矢量（地形暴露度经验口径，非 CFD）；未做逐点绕流偏折（流线管已表达偏折）。
    {
      const wBbox = dem.bbox as [number, number, number, number];
      const lngAtW = (c: number) => wBbox[0] + ((c + 0.5) / width) * (wBbox[2] - wBbox[0]);
      const latAtW = (r: number) => wBbox[3] - ((r + 0.5) / height) * (wBbox[3] - wBbox[1]);
      const wStep = Math.max(3, Math.round(Math.sqrt(width * height) / 44));
      const wRows = Math.floor((height - 1) / wStep);
      const wCols = Math.floor((width - 1) / wStep);
      let wMax = 0;
      for (let i = 0; i < wind.speedMs.length; i++) {
        if (Number.isFinite(wind.speedMs[i]) && wind.speedMs[i] > wMax) wMax = wind.speedMs[i];
      }
      const wDx = wind.windVector.x;
      const wDz = -wind.windVector.y; // 场景 z=南（geoToScene），北向分量取负
      const wLen = Math.hypot(wDx, wDz);
      if (wLen > 1e-6) {
        const wUx = wDx / wLen;
        const wUz = wDz / wLen;
        const wYaw = Math.atan2(-wUz, wUx);
        const wQuat = new THREE.Quaternion();
        const wPos = new THREE.Vector3();
        const wScale = new THREE.Vector3(1, 1, 1);
        const wUp = new THREE.Vector3(0, 1, 0);
        const wMats: THREE.Matrix4[] = [];
        const wPhases: number[] = [];
        // B2717：穴周减速数据源（与 B1342 气场层同口径）——「藏风聚气」穴点风速应低（风止意象），
        // 风箭穴周减速上限 60%，与气场 aXueSlow 语义一致；无穴点时不减速。
        const wxueScenePts = (this.config.xuePoints ?? []).slice(0, 5)
          .map((pt) => pt.coordinates ? this.latlngToScene(pt.coordinates[0], pt.coordinates[1], 0.25) : null)
          .filter((v): v is THREE.Vector3 => v !== null);
        const wxueSlowRadius = this.terrainWidth * 0.07;
        const wxueSlowAt = (x: number, z: number): number => {
          let slow = 0;
          for (const p of wxueScenePts) {
            const d = Math.hypot(p.x - x, p.z - z);
            slow = Math.max(slow, Math.max(0, 1 - d / wxueSlowRadius));
          }
          return slow;
        };
        const wSlows: number[] = [];
        // B1246 P3：箭头装配收敛为闭包（主均匀网格 + 风口邻域细网格共用同一装配路径）
        const pushArrow = (c: number, r: number): void => {
            const sp = wind.speedMs[r * width + c];
            if (!Number.isFinite(sp)) return;
            const ratio = wMax > 0 ? sp / wMax : 0;
            // 风速权重拒绝采样（确定性哈希，禁随机——弱风 50%、风口全保留）
            const keepW = 0.5 + 0.5 * ratio;
            if ((((((c * 73856093) ^ (r * 19349663)) % 1000) + 1000) % 1000) / 1000 > keepW) return;
            const pw = this.latlngToScene(latAtW(r), lngAtW(c), 1.5);
            const sz = 0.9 + 1.6 * ratio; // 风口加大
            wQuat.setFromAxisAngle(wUp, wYaw);
            wPos.set(pw.x, pw.y + 0.8, pw.z);
            wScale.set(sz, sz, sz);
            wMats.push(new THREE.Matrix4().compose(wPos.clone(), wQuat.clone(), wScale.clone()));
            wPhases.push((((c * 2654435761) >>> 0) % 997) / 997);
            wSlows.push(wxueSlowAt(pw.x, pw.z)); // B2717：风箭穴周减速系数
          };
        for (let gr = 0; gr < wRows; gr++) {
          for (let gc = 0; gc < wCols; gc++) {
            pushArrow(gc * wStep + Math.floor(wStep / 2), gr * wStep + Math.floor(wStep / 2));
          }
        }
        // B1246 P3：风口加密——细网格（wStep/2）二次采样，仅收 ratio≥0.85 的风口邻域单元
        // （弱风区仍由主网格 50% 拒绝采样承载，总密度不变；风口区局部密度 ×4）
        const wFine = Math.max(1, Math.floor(wStep / 2));
        const fRows = Math.floor((height - 1) / wFine);
        const fCols = Math.floor((width - 1) / wFine);
        for (let gr = 0; gr < fRows; gr++) {
          for (let gc = 0; gc < fCols; gc++) {
            const c = gc * wFine + Math.floor(wFine / 2);
            const r = gr * wFine + Math.floor(wFine / 2);
            const spF = wind.speedMs[r * width + c];
            if (!Number.isFinite(spF)) continue;
            const ratioF = wMax > 0 ? spF / wMax : 0;
            if (ratioF < 0.85) continue; // B1246 P3 仅风口邻域
            pushArrow(c, r);
          }
        }
        if (wMats.length) {
          // B3298：箭头加长收窄（0.05×0.3 → 0.045×0.55）——原短锥在总览下像"点"不像"箭头"，无方向感
          const wGeo = new THREE.ConeGeometry(0.045, 0.55, 6);
          wGeo.rotateZ(-Math.PI / 2);
          wGeo.translate(0.2, 0, 0);
          const wTime = { value: 0 };
          this.windArrowTime = wTime;
          const wMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.9, depthWrite: false }); // B3298：青亮 + 0.7→0.9
          wMat.onBeforeCompile = (shader) => {
            shader.uniforms.uWindTime = wTime;
            shader.vertexShader = 'uniform float uWindTime;\nattribute float aWPhase;\nattribute float aXueSlow;\n' + shader.vertexShader
              .replace('#include <begin_vertex>', [
                '#include <begin_vertex>',
                'float wLoop = 3.0;', // B3298：行程 2.2→3.0（箭头之间拉出间隔，方向可辨）
                'float wSpd = 0.72 * (1.0 - 0.6 * aXueSlow);', // B3298：0.55→0.72 提速；B2717 穴周减速保留
                'float wPh = mod(uWindTime * wSpd + aWPhase * wLoop, wLoop);',
                'transformed.x += wPh - wLoop * 0.5;',
                // B3298：尾迹——沿行进方向按相位渐变缩放（近端大、远端小→形成流线拖尾感）
                'float wTail = 1.0 - 0.55 * (wPh / wLoop);',
                'transformed.yz *= wTail;',
              ].join('\n'));
          };
          wGeo.setAttribute('aWPhase', new THREE.InstancedBufferAttribute(new Float32Array(wPhases), 1));
          wGeo.setAttribute('aXueSlow', new THREE.InstancedBufferAttribute(new Float32Array(wSlows), 1)); // B2717：风箭穴周减速
          const wInst = new THREE.InstancedMesh(wGeo, wMat, wMats.length);
          for (let i = 0; i < wMats.length; i++) wInst.setMatrixAt(i, wMats[i]);
          wInst.instanceMatrix.needsUpdate = true;
          wInst.renderOrder = 3;
          wInst.frustumCulled = false;
          group.add(wInst);
          this.windArrowCount = wMats.length;
        }
      }
    }
    // B3823：一次画完所有流线（顶点/颜色拼接，材质共用）
    if (windPos.length >= 9) {
      const merged = new THREE.BufferGeometry();
      merged.setAttribute('position', new THREE.Float32BufferAttribute(windPos, 3));
      merged.setAttribute('color', new THREE.Float32BufferAttribute(windCol, 3));
      if (windUv.length === (windPos.length / 3) * 2) merged.setAttribute('uv', new THREE.Float32BufferAttribute(windUv, 2));
      const mesh = new THREE.Mesh(
        merged,
        new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false }), // B3298：0.85→0.55
      );
      mesh.userData = { type: 'wind_streamline_batch', tubeCount: windTubes, segments: windSegments };
      group.add(mesh);
    }
    this.layerCounters.windStreamlinesIn = allStarts.length;
    this.layerCounters.windStreamlineTubes = windTubes;
    this.layerCounters.windStreamlineMeshes = windPos.length >= 9 ? 1 : 0;
    logger.debug('Yin3D', `风场图层：${allStarts.length} 条流线（含风口补种 ${bonusStarts.length}，${wind.windDirDeg}°，倍率 ${wind.minRatio}~${wind.maxRatio}）`);
    this.subMark('windField', 'markersArrows', __wt2);
  }

  // ─── B1199：气场动态箭头场（参考图「密布白色箭头向量场」对标实现） ──────────────

  /**
   * 气场箭头场：地形表面密布白色箭头，沿「最陡下降方向」（山→盆/汇流）持续流动循环。
   * 对齐用户参考图（图2/3 阴宅动态流场）核心三要素：
   *  ① 方向场预计算（DEM 高程差分一次算出，GPU 只采样——不每帧跑风水算法）；
   *  ② InstancedMesh 一次 draw call（数千箭头不掉帧）；
   *  ③ shader time uniform：箭头沿自身指向持续位移 + mod 循环（「气在流动」而非静态箭头）。
   * 诚实化：气场方向=地形最陡下降（势驱简化模型），非 CFD/真实气场测量；
   *        平坦区（无有效下降方向）不产箭头，平原气场表达由后续批次迭代。
   */
  private buildQiArrowField(): void {
    const group = this.layers.get('qiArrows')!;
    this.qiArrowTime = null;
    this.qiArrowCount = 0;
    const dem = this.config.dem;
    const { width, height, data, bbox } = dem;
    if (width < 4 || height < 4) return;

    // 网格步长：B1343 密度三轮 + B1633 密度实测算术审计修正——除数 42 时主网格 count≈D² 恒 ~1764
    // （与分辨率无关，旧注释「6000~12000」虚标；加穴周加密总 count≈2800 未达 spec① 4000 硬底线）。
    // B1633：除数 42→100 → count≈D²≈10000（129 DEM step=2 下限得 4096；513 DEM 得 10404），
    // 加穴周 halfStep 加密（~2600）→ 总量 6700~13000，达 spec①「4000→12000+」。
    // 动画为 shader uniform（GPU 侧，B1199），实例数增长零 CPU 每帧成本；InstancedMesh 单 draw call 无压力。
    const step = Math.max(2, Math.round(Math.sqrt(width * height) / 100));
    // B3850b：箭头场内部四段计时（B3850 只把 103ms 砍到 83ms ⇒ 说明主脉最近点不是大头，得再分）
    const __qa0 = performance.now();
    // B2457：低起伏自适应——先扫平坦格占比（bestDh≤0.02），平原/盆地
    // （如杭州点 99×173）按 step=2 全网格不足以达 spec① 4000 硬下限
    // （实机 3655）；flatRatio≥0.55 时改半步长 stepEff=1（网格×4 补偿），
    // 不改动 B2456 锁定的 step 公式本身（山地行为零变化）。
    let stepEff = step;
    /**
     * B3850c：**平坦度扫描是 DEM 的纯函数，按内容键缓存**。
     * 实测 `buildSubMs.qiArrows.flatScan = 15ms`，而一次 3D 打开会重建箭头场多次
     * （数据到达/夸张变化）——同一份 DEM 没必要反复扫。
     */
    const demKeyForFlat = demContentKey(dem);
    const cachedFlat = this.flatRatioCache && this.flatRatioCache.key === demKeyForFlat ? this.flatRatioCache : null;
    if (cachedFlat) {
      stepEff = cachedFlat.stepEff;
    } else if (width >= 8 && height >= 8) {
      let flatN = 0, scanN = 0;
      const scanStride = Math.max(1, Math.floor(Math.sqrt(width * height) / 128));
      for (let r = 1; r < height - 1; r += scanStride) {
        for (let c = 1; c < width - 1; c += scanStride) {
          const e0 = data[r * width + c];
          if (!Number.isFinite(e0)) continue;
          scanN++;
          let bd = 0;
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              if (dc === 0 && dr === 0) continue;
              const en = data[(r + dr) * width + (c + dc)];
              if (!Number.isFinite(en)) continue;
              const dist = (dc !== 0 && dr !== 0) ? Math.SQRT2 : 1;
              const dh = (e0 - en) / dist;
              if (dh > bd) bd = dh;
            }
          }
          if (bd <= 0.02) flatN++;
        }
      }
      if (scanN >= 16 && flatN / scanN >= 0.55) stepEff = 1;
      this.flatRatioCache = { key: demKeyForFlat, stepEff };
    }
    this.subMark('qiArrows', 'flatScan', __qa0);
    const __qa1 = performance.now();
    const cols = Math.floor((width - 1) / stepEff);
    const rows = Math.floor((height - 1) / stepEff);



    // 8 邻域最陡下降方向（ DEM 格 → 场景坐标，保坐标系一致）
    /**
     * B3851：**矩阵不再逐个 new**。原本每个箭头 `new THREE.Matrix4().compose(...)` 一次
     * （实测≈10k 个对象 + 10k 次 `setMatrixAt`），实测 `mainLoop` 段 58ms 里这不小。
     * 改成：一个复用 `mtx` → 写入预分配 `Float32Array`；实例化时整块 `set()`。
     */
    const maxArrows = Math.max(1, (cols + 2) * (rows + 2) + 8192);
    const arrowMatData = new Float32Array(maxArrows * 16);
    let arrowCount = 0;
    const mtx = new THREE.Matrix4();
    const pushArrow = () => {
      mtx.compose(pos, quat, scaleV);
      mtx.toArray(arrowMatData, arrowCount * 16);
      arrowCount += 1;
    };
    const phases: number[] = [];     // 每实例循环相位偏移（伪随机，格号哈希）
    const pos = new THREE.Vector3();
    // B2457：权重序补采候选（被拒绝采样剔除的格）——低分辨率/高权重冲突区
    // （如西安临潼 99×173）总量可能跌破 spec① 4000 硬下限，主循环后按
    // 权重降序回填至 QAC_MIN，密度语义不变（权重高者优先回归）。
    const rejected: Array<{ c: number; r: number; w: number; bestDh: number; bestDc: number; bestDr: number }> = [];
    const quat = new THREE.Quaternion();
    const scaleV = new THREE.Vector3(1, 1, 1);
    const up = new THREE.Vector3(0, 1, 0);

    // ── B1229 箭头场组织性升级（参考图：沿山势汇向穴点、龙脉两侧「气廊」、疏密有致）──
    // ① 主脉折线场景坐标（气廊密度/方向组织的数据源；buildDragonVeins 先行，curve 已就绪）
    const veinPts: THREE.Vector3[] = this.mainVeinCurve ? this.mainVeinCurve.getPoints(120) : [];
    const RVein = this.terrainWidth * 0.12; // 气廊半径
    /**
     * B3850：**主脉最近点从"每格扫 121 个点"改成"查桶"**。
     * 实测 `buildMs.qiArrows = 103ms` 是第一大头；按 10k 网格格 × 121 个脉点 ≈ **1.2M 次 hypot**。
     * 语义等价性（关键）：调用方只用两种结果——
     *   `Math.max(0, 1 - vn.d / RVein)`（d ≥ RVein 时恒 0）与 `vn.d < RVein`（否则不取脉切向）。
     * 所以只要保证「RVein 内最近点精确」，**RVein 外返回 Infinity 完全等价**。
     * 实现：桶边长 = RVein，查 3×3 桶即可覆盖半径 RVein；桶内无非空点时返回 Infinity。
     */
    const bucketSize = Math.max(1e-6, RVein);
    const veinBuckets = new Map<string, number[]>();
    const bkey = (bx: number, bz: number) => `${bx},${bz}`;
    for (let i = 0; i < veinPts.length; i++) {
      const k = bkey(Math.floor(veinPts[i].x / bucketSize), Math.floor(veinPts[i].z / bucketSize));
      const arr = veinBuckets.get(k);
      if (arr) arr.push(i); else veinBuckets.set(k, [i]);
    }
    let veinCandidatesChecked = 0; // 自证：桶索引把"每格 121 次"降到多少
    const veinNearest = (x: number, z: number): { d: number; idx: number } => {
      const bx = Math.floor(x / bucketSize);
      const bz = Math.floor(z / bucketSize);
      let d = Infinity, idx = 0;
      for (let ox = -1; ox <= 1; ox++) {
        for (let oz = -1; oz <= 1; oz++) {
          const arr = veinBuckets.get(bkey(bx + ox, bz + oz));
          if (!arr) continue;
          for (const i of arr) {
            veinCandidatesChecked += 1;
            const dd = Math.hypot(veinPts[i].x - x, veinPts[i].z - z);
            if (dd < d) { d = dd; idx = i; }
          }
        }
      }
      return { d, idx };
    };

    const lngAt = (c: number) => bbox[0] + ((c + 0.5) / width) * (bbox[2] - bbox[0]);
    const latAt = (r: number) => bbox[3] - ((r + 0.5) / height) * (bbox[3] - bbox[1]);
    /**
     * B3850：**X/Z 与 Y 分开算**。`latlngToScene()` 每次都做 `Math.cos(中心纬度)`（构建期常量）
     * + 双线性高程采样 + `projectElevationY` ×2 + 一个 Vector3；而这里每格要调 3 次，
     * 其中 `pDown` 的 **Y 根本没人用**（只取 dx/dz）。
     * 现在：X/Z 用**与 geoToScene 完全相同**的表达式（同样的乘法顺序，保证数值一致），
     * `liftScene` 是常量只算一次，Y 只在需要处采样一次。
     */
    const cosCenterLat = Math.cos(((bbox[1] + bbox[3]) / 2) * Math.PI / 180);
    const xOfCol = (c: number) => (lngAt(c) - bbox[0]) * METERS_PER_DEG_LNG * cosCenterLat * this.config.terrainScale;
    const zOfRow = (r: number) => (bbox[3] - latAt(r)) * METERS_PER_DEG_LAT * this.config.terrainScale;
    const qiLiftScene = projectElevationY(0.25, 0, Math.max(1, this.elevMax - this.elevMin), this.config.exaggeration, this.terrainWidth);
    const sceneYAt = (r: number, c: number): number => {
      const elev = sampleElevationAt(dem, latAt(r), lngAt(c), this.elevMin);
      return projectElevationY(elev, this.elevMin, this.elevMax, this.config.exaggeration, this.terrainWidth) + qiLiftScene;
    };

    // B1342 ①穴周减速数据源：穴点场景坐标（主循环逐箭头算邻近度；spec⑤「穴点附近流速减慢+密度增加」）
    const xueScenePts = (this.config.xuePoints ?? []).slice(0, 5)
      .map((pt) => pt.coordinates ? this.latlngToScene(pt.coordinates[0], pt.coordinates[1], 0.25) : null)
      .filter((v): v is THREE.Vector3 => v !== null);
    const xueSlowRadius = this.terrainWidth * 0.07;
    const xueSlowAt = (x: number, z: number): number => {
      let slow = 0;
      for (const p of xueScenePts) {
        const d = Math.hypot(p.x - x, p.z - z);
        slow = Math.max(slow, Math.max(0, 1 - d / xueSlowRadius));
      }
      return slow; // 0=远离穴（原速）→ 1=穴心（减速上限）
    };
    const slows: number[] = []; // B1342：每实例穴周减速系数（aXueSlow attribute）

    for (let gr = 0; gr < rows; gr++) {
      for (let gc = 0; gc < cols; gc++) {
        const c = gc * stepEff + Math.floor(stepEff / 2);
        const r = gr * stepEff + Math.floor(stepEff / 2);
        const idx = r * width + c;
        const e0 = data[idx];
        if (!Number.isFinite(e0)) continue;
        // 8 邻最陡下降（含对角距离修正：正交 1×res、对角 √2×res）
        let bestDh = 0;
        let bestDc = 0;
        let bestDr = 0;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dc === 0 && dr === 0) continue;
            const nr = r + dr;
            const nc = c + dc;
            if (nr < 0 || nr >= height || nc < 0 || nc >= width) continue;
            const en = data[nr * width + nc];
            if (!Number.isFinite(en)) continue;
            const dist = (dc !== 0 && dr !== 0) ? Math.SQRT2 : 1;
            const dh = (e0 - en) / dist; // 单位距离下降量
            if (dh > bestDh) { bestDh = dh; bestDc = dc; bestDr = dr; }
          }
        }
        // B2457：平坦/洼底（bestDh≤0.02）不再跳过——此前全跳过致平坦地形
        // （盆地/平原墓区）主网格大幅缩水，杭州点实机 2855 跌破 spec① 4000 硬下限。
        // 平坦格取确定性伪随机角向（格号哈希；势场无梯度时不作流向断言，
        // 诚实注记：仅为全地形覆盖与动画连续性的基流方向）；
        // 其 slopeFactor=1（无坡度降权），拒绝采样仍生效。
        if (bestDh <= 0.02) {
          const ha = (((((c * 92837111) ^ (r * 689287499)) % 6283185) + 6283185) % 6283185) / 1000000;
          const fx = xOfCol(c);
          const fz = zOfRow(r);
          quat.setFromAxisAngle(up, ha);
          pos.set(fx, sceneYAt(r, c) - qiLiftScene + 1.5, fz); // B3850c：同上
          const sFlat = 1.6; // 平坦格：中性长度（无坡度强度信息）
          scaleV.set(sFlat, sFlat, sFlat);
          // B3850：compose 直接吃当前值，不保留引用 ⇒ 不必 clone（原来每箭头 3 次 clone + 1 次 Matrix4）
          pushArrow();
          phases.push((((c * 73856093) ^ (r * 19349663)) % 1000 + 1000) % 1000 / 1000);
          slows.push(xueSlowAt(fx, fz));
          continue;
        }

        // 格 → 场景（与其它图层同一投影；B3850：XZ 走预计算，Y 只采样一次）
        const sxp = xOfCol(c);
        const szp = zOfRow(r);
        let dx = xOfCol(c + bestDc) - sxp;
        let dz = zOfRow(r + bestDr) - szp;
        const len = Math.hypot(dx, dz);
        if (len < 1e-6) continue;
        dx /= len; dz /= len;

        // B1229 ②组织性：主脉气廊（近脉加密）× 坡度降权（陡脊稀疏）× 确定性拒绝采样
        const vn = veinNearest(sxp, szp);
        const veinFactor = 1 + 1.8 * Math.max(0, 1 - vn.d / RVein);
        // bestDh 为米/格距（0.02~20 量级）：8 m/格 已属陡脊，≥8 时降权至下限 0.25
        // B2456：降权 3→2（极限保留 1/3，仍落 spec①「陡坡/开阔 ×0.3-0.6」带内）
        // —— B1764 陡坡降密后中分辨率 DEM 实机 9725 跌破 12000 硬指标，本轮回收
        const slopeFactor = 1 / (1 + 2 * Math.min(1, bestDh / 8));
        const keep = (((((c * 73856093) ^ (r * 19349663)) % 1000) + 1000) % 1000) / 1000;
        if (keep > veinFactor * slopeFactor) {
          rejected.push({ c, r, w: keep, bestDh, bestDc, bestDr });
          continue; // 权重拒绝采样（确定性哈希，禁均匀撒点）；B2457 候选补采池
        }

        // B1229 ③方向组织：气廊内箭头方向混合脉切向（气随脉行），远脉处纯势驱
        let mixVx = 0, mixVz = 0;
        if (veinPts.length >= 2 && vn.d < RVein) {
          const i0 = Math.max(0, Math.min(veinPts.length - 2, vn.idx));
          let vx = veinPts[i0 + 1].x - veinPts[i0].x;
          let vz = veinPts[i0 + 1].z - veinPts[i0].z;
          // 取与势向同向的切向（避免逆流箭头）
          if (vx * dx + vz * dz < 0) { vx = -vx; vz = -vz; }
          const vl = Math.hypot(vx, vz) || 1;
          const wMix = 0.35 * (1 - vn.d / RVein);
          mixVx = vx / vl * wMix;
          mixVz = vz / vl * wMix;
        }
        let dxm = dx * (1 - Math.hypot(mixVx, mixVz)) + mixVx;
        let dzm = dz * (1 - Math.hypot(mixVx, mixVz)) + mixVz;
        const ml = Math.hypot(dxm, dzm);
        if (ml < 1e-6) { dxm = dx; dzm = dz; }
        dx = dxm / (ml < 1e-6 ? 1 : ml);
        dz = dzm / (ml < 1e-6 ? 1 : ml);

        // 强度→箭头长度（下降越陡气越强；对数压缩防极端）
        // B1343：基准 0.8→1.15、上限 2.2→2.8（用户三轮反馈「箭头小如白点无方向感」——
        // 配合几何加长后典型箭长 ≈0.8~2.0 场景单位，方向可辨）
        const s = Math.min(3.2, 1.6 + 0.55 * Math.log2(1 + bestDh * 20)); // B1846：基准 1.15→1.6 上限 2.8→3.2

        // 几何预置指向 +X：绕 Y 旋转让 +X 指向 (dx, dz)
        const yaw = Math.atan2(-dz, dx);
        quat.setFromAxisAngle(up, yaw);
        pos.set(sxp, sceneYAt(r, c) - qiLiftScene + 1.5, szp); // B3850c：同公式，省一次 sceneToGeo（含 trig）
        scaleV.set(s, s, s);
        pushArrow(); // B3850：compose 不保留引用，免 clone
        // 相位：格号哈希 → [0,1)
        phases.push((((c * 73856093) ^ (r * 19349663)) % 1000 + 1000) % 1000 / 1000);
        slows.push(xueSlowAt(sxp, szp)); // B1342：主网格箭头按穴周邻近度减速
      }
    }
    this.subMark('qiArrows', 'mainLoop', __qa1);
    const __qa2 = performance.now();
    // ── B1201 后半：穴周箭头加密汇聚（参考图「穴点附近箭头密度提高、气场向穴汇聚」）──
    // 独立追加段（不改动上方主循环，防破坏既有锁定行为）：
    //  密度：半步长采样（密度×4）；方向：最陡下降 55% + 指向穴心 45% 混合（「气汇聚于穴」）
    const xuePts = (this.config.xuePoints ?? []).slice(0, 5);
    const halfStep = Math.max(1, Math.floor(step / 2));
    for (const pt of xuePts) {
      if (!pt.coordinates) continue;
      const latX = pt.coordinates[0];
      const lngX = pt.coordinates[1];
      const cX = Math.round(((lngX - bbox[0]) / (bbox[2] - bbox[0])) * width - 0.5);
      const rX = Math.round(((bbox[3] - latX) / (bbox[3] - bbox[1])) * height - 0.5);
      if (cX < 0 || cX >= width || rX < 0 || rX >= height) continue;
      // B2456：穴周加密半径 9%→12% 地图宽（spec①「穴点附近 ×1.8-3.0」加密面扩容）
      const R = Math.max(step * 2, Math.round(Math.min(width, height) * 0.12));
      const pXue = this.latlngToScene(latX, lngX, 0.25);
      for (let r = Math.max(1, rX - R); r <= Math.min(height - 2, rX + R); r += halfStep) {
        for (let c = Math.max(1, cX - R); c <= Math.min(width - 2, cX + R); c += halfStep) {
          const e0 = data[r * width + c];
          if (!Number.isFinite(e0)) continue;
          let bestDh = 0;
          let bestDc = 0;
          let bestDr = 0;
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              if (dc === 0 && dr === 0) continue;
              const nr = r + dr;
              const nc = c + dc;
              if (nr < 0 || nr >= height || nc < 0 || nc >= width) continue;
              const en = data[nr * width + nc];
              if (!Number.isFinite(en)) continue;
              const dist = (dc !== 0 && dr !== 0) ? Math.SQRT2 : 1;
              const dh = (e0 - en) / dist;
              if (dh > bestDh) { bestDh = dh; bestDc = dc; bestDr = dr; }
            }
          }
          // B2457：穴周平坦格不跳过——直接全向心（汇聚感在平坦穴区同样成立）
          if (bestDh <= 0.02) {
            const pSelfF = this.latlngToScene(latAt(r), lngAt(c), 0.25);
            const txF = pXue.x - pSelfF.x;
            const tzF = pXue.z - pSelfF.z;
            const tlF = Math.hypot(txF, tzF);
            if (tlF > 1e-6) {
              quat.setFromAxisAngle(up, Math.atan2(tzF / tlF, txF / tlF));
              pos.set(pSelfF.x, this.sampleTerrainY(pSelfF.x, pSelfF.z) + 1.5, pSelfF.z);
              scaleV.set(1.6, 1.6, 1.6);
              pushArrow();
              phases.push((((c * 73856093) ^ (r * 19349663)) % 1000 + 1000) % 1000 / 1000);
              slows.push(1);
            }
            continue;
          }
          // B1764 陡坡降密（spec①「陡坡/开阔 ×0.3-0.6」）：bestDh>1.5 米/格 陡坡确定性保留 40%
          if (bestDh > 1.5 && (r * 31 + c * 17) % 5 >= 2) continue;
          // B3850：XZ 走预计算（Y 只采样一次）
          const sxp2 = xOfCol(c);
          const szp2 = zOfRow(r);
          const dx0 = xOfCol(c + bestDc) - sxp2;
          const dz0 = zOfRow(r + bestDr) - szp2;
          // 向心混合（0.45）：气场向穴汇聚
          let tx = pXue.x - sxp2;
          let tz = pXue.z - szp2;
          const tl = Math.hypot(tx, tz) || 1;
          tx /= tl; tz /= tl;
          let mx = dx0 * 0.55 + tx * 0.45;
          let mz = dz0 * 0.55 + tz * 0.45;
          const ml = Math.hypot(mx, mz);
          if (ml < 1e-6) continue;
          mx /= ml; mz /= ml;
          const s2 = Math.min(3.2, 1.6 + 0.55 * Math.log2(1 + bestDh * 20)); // B1846 同上
          const yaw2 = Math.atan2(-mz, mx);
          quat.setFromAxisAngle(up, yaw2);
          pos.set(sxp2, sceneYAt(r, c) - qiLiftScene + 1.5, szp2); // B3850c：同上
          scaleV.set(s2, s2, s2);
          pushArrow(); // B3850：免 clone
          phases.push((((c * 73856093) ^ (r * 19349663)) % 1000 + 1000) % 1000 / 1000);
          slows.push(1); // B1342：穴周加密段箭头全程减速（spec⑤ 汇聚感）
        }
      }
    }

    // ── B2457：权重序补采至硬下限（spec① 4000）——rejected 按权重升序
    // 取回填（w 小=权重因子高被保留概率大，w 大=先被拒），
    // 方向/强度/减速语义与主循环逐字段一致（bestDh/bestDc/bestDr 已算好）。
    const QAC_MIN = 4000;
    if (arrowCount < QAC_MIN && rejected.length > 0) {
      /**
       * B3851：**权重序不用整体 `sort`**。实测 `buildSubMs.qiArrows.backfill = 26ms`，
       * 而 `rejected` 可能有数万条。关键事实：`rejected[].w` 来自 `(((hash % 1000)+1000)%1000)/1000`
       * ⇒ 只有 **1000 个离散值**。用计数排序（桶内保持原数组顺序）与"稳定 sort 后取前 need 个"
       * **逐条等价**，复杂度 O(n) 而非 O(n log n)。
       */
      const BUCKETS = 1000;
      const bucketOf = (w: number): number => {
        const b = Math.round(w * BUCKETS);
        return b < 0 ? 0 : b > BUCKETS - 1 ? BUCKETS - 1 : b;
      };
      const counts = new Int32Array(BUCKETS);
      for (const rj of rejected) counts[bucketOf(rj.w)] += 1;
      const starts = new Int32Array(BUCKETS);
      let acc = 0;
      for (let bkt = 0; bkt < BUCKETS; bkt++) { starts[bkt] = acc; acc += counts[bkt]; }
      const order = new Int32Array(rejected.length);
      for (let i = 0; i < rejected.length; i++) order[starts[bucketOf(rejected[i].w)]++] = i;
      const need = Math.min(QAC_MIN - arrowCount, rejected.length);
      for (let k = 0; k < need; k++) {
        const rej = rejected[order[k]];
        const c = rej.c, r = rej.r;
        // B3850：XZ 走预计算
        const sxp3 = xOfCol(c);
        const szp3 = zOfRow(r);
        let dx = xOfCol(c + rej.bestDc) - sxp3;
        let dz = zOfRow(r + rej.bestDr) - szp3;
        const len = Math.hypot(dx, dz);
        if (len < 1e-6) continue;
        dx /= len; dz /= len;
        const vn = veinNearest(sxp3, szp3);
        let mixVx = 0, mixVz = 0;
        if (veinPts.length >= 2 && vn.d < RVein) {
          const i0 = Math.max(0, Math.min(veinPts.length - 2, vn.idx));
          let vx = veinPts[i0 + 1].x - veinPts[i0].x;
          let vz = veinPts[i0 + 1].z - veinPts[i0].z;
          if (vx * dx + vz * dz < 0) { vx = -vx; vz = -vz; }
          const vl = Math.hypot(vx, vz) || 1;
          const wMix = 0.35 * (1 - vn.d / RVein);
          mixVx = vx / vl * wMix;
          mixVz = vz / vl * wMix;
        }
        let dxm = dx * (1 - Math.hypot(mixVx, mixVz)) + mixVx;
        let dzm = dz * (1 - Math.hypot(mixVx, mixVz)) + mixVz;
        const ml = Math.hypot(dxm, dzm);
        if (ml < 1e-6) { dxm = dx; dzm = dz; }
        dx = dxm / (ml < 1e-6 ? 1 : ml);
        dz = dzm / (ml < 1e-6 ? 1 : ml);
        const s = Math.min(3.2, 1.6 + 0.55 * Math.log2(1 + rej.bestDh * 20));
        const yaw = Math.atan2(-dz, dx);
        quat.setFromAxisAngle(up, yaw);
        pos.set(sxp3, sceneYAt(rej.r, rej.c) - qiLiftScene + 1.5, szp3); // B3850c：补采段用候选格自身的 r/c
        scaleV.set(s, s, s);
        pushArrow(); // B3850：免 clone
        phases.push((((c * 73856093) ^ (r * 19349663)) % 1000 + 1000) % 1000 / 1000);
        slows.push(xueSlowAt(sxp3, szp3));
      }
    }
    this.subMark('qiArrows', 'backfill', __qa2);
    const __qa3 = performance.now();
    if (arrowCount === 0) return;

    // 几何：锥体+短杆预旋转平躺（指向局部 +X）；B1343：加长 0.22→0.5、加粗 0.055→0.085
    // （用户 spec「密集有明确方向的白色箭头」——旧几何在场景尺度下视觉退化为白点）
    const geo = new THREE.ConeGeometry(0.13, 0.85, 4); // B1846：0.085/0.5→0.13/0.85（用户对标图「箭头粗大醒目」）
    geo.rotateZ(-Math.PI / 2);
    geo.translate(0.12, 0, 0);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xf0f8ff, // B1595：0xffffff→微青白 #f0f8ff（spec① 字面色值，冷调在暗场景中更贴近参考图气场箭头）
      transparent: true,
      opacity: 0.8, // B1846：0.72→0.8（0.65~0.85 带内上限；B1244 原注水系与标注）
      depthWrite: false,
    });
    // B1199 核心：shader 注入 time uniform——实例沿局部 +X（=流向）持续位移 + mod 循环，
    // 相位正弦缩放制造脉冲流动感（箭头沿方向移动并在尾端重生于头部）
    // time uniform 在构建期创建（jsdom/无 WebGL 下 onBeforeCompile 不触发，renderFrame 推进仍安全）
    const qiTime = { value: 0 };
    this.qiArrowTime = qiTime;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uQiTime = qiTime;
      shader.vertexShader = 'uniform float uQiTime;\nattribute float aPhase;\nattribute float aXueSlow;\n' + shader.vertexShader
        .replace('#include <begin_vertex>', [
          '#include <begin_vertex>',
          'float qiLoop = 3.2;', // B1343：循环行程随箭长同步 2.2→3.2（≈4~5×典型箭长，spec「循环长度=箭长×5」）
          'float qiSpd = 0.9 + 0.5 * fract(aPhase * 7.31);', // B1343：速度提档 0.4~0.75→0.9~1.4 场景单位/秒（用户 spec「流速必须肉眼可见」）
          'qiSpd *= 1.0 - 0.6 * aXueSlow;', // B1342 ②：穴周减速 60% 上限（spec⑤「穴点附近箭头速度减慢形成汇聚」）
          'float qiPh = mod(uQiTime * qiSpd + aPhase * qiLoop, qiLoop);',
          'float qiPulse = sin(3.14159265 * qiPh / qiLoop);',
          'transformed *= (0.65 + 0.85 * qiPulse);',
          'transformed.x += qiPh - qiLoop * 0.5;',
          // B1345：低频方向微扰动（对标矩阵阴宅 #12）——逐实例相位错开的缓慢幅摇（±0.12rad，
          // 周期约 15.7s），确定性无随机；方向场主体仍为预计算最陡下降，扰动仅视觉呼吸
          'float qWob = 0.12 * sin(uQiTime * 0.4 + aPhase * 6.2832);',
          'float qCw = cos(qWob);',
          'float qSw = sin(qWob);',
          'transformed.xz = mat2(qCw, -qSw, qSw, qCw) * transformed.xz;',
        ].join('\n'));
    };
    geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(new Float32Array(phases), 1));
    geo.setAttribute('aXueSlow', new THREE.InstancedBufferAttribute(new Float32Array(slows), 1)); // B1342：穴周减速系数
    const inst = new THREE.InstancedMesh(geo, mat, arrowCount);
    // B3851：整块拷贝（原来逐条 setMatrixAt + 每个箭头一个 Matrix4 对象）
    (inst.instanceMatrix.array as Float32Array).set(arrowMatData.subarray(0, arrowCount * 16));
    inst.instanceMatrix.needsUpdate = true;
    inst.count = arrowCount;
    inst.renderOrder = 3;
    inst.frustumCulled = false;
    group.add(inst);
    this.qiArrowCount = arrowCount;
    this.subMark('qiArrows', 'instancing', __qa3);
    this.layerCounters.qiArrowVeinCandidates = veinCandidatesChecked; // B3850：桶索引命中的候选点数（原本每格 121）
    logger.debug('Yin3D', `气场箭头场：${arrowCount} 箭头（步长 ${step} 格，最陡下降方向场）`);
  }


  // ─── B1026：DEM 水文动态流向 ──────────────

  /**
   * 水文动态流向图层。
   *
   * 数据来源：`config.hydrologyFlow`（`simulateRainfallRunoff` 产出）——
   * 取流量分级较高（主/次河道级）的格作为径流**种子**，沿 D8 流向追踪路径，
   * 生成「半透明流向带 + 沿路径行进的水滴」⇒ 直观表达**水往哪流、哪里汇流**。
   *
   * 设计取舍：
   * - 不在此处重算汇流（大网格主线程开销大）⇒ 由调用方（worker/上层）算好传入；
   * - 种子做**邻域去重**，避免同一河道生成多条重叠路径；
   * - 水滴用实例化前的普通 Mesh（条数受 `hydrologyMaxPaths` 限制，量级可控）。
   */
  private buildHydrologyFlow(): void {
    const group = this.layers.get('hydrology')!;
    // 清空旧内容（增量重建）
    while (group.children.length) {
      const c = group.children.pop() as THREE.Object3D;
      const anyC = c as unknown as { geometry?: THREE.BufferGeometry; material?: THREE.Material | THREE.Material[] };
      anyC.geometry?.dispose();
      if (Array.isArray(anyC.material)) anyC.material.forEach((m) => m.dispose());
      else anyC.material?.dispose();
    }
    this.flowPaths = [];
    this.flowDroplets = [];
    // B3804：水文层"输入 / 画出"成对计数
    // 输入口径 = 候选汇流格数（`candidates`，引擎内部按峰值流量筛出来的种子池）与种子数（`seeds`），
    // 输出口径 = 实际生成的路径 / 水滴。**没有水文数据**时两者都是 0（空着是正常的）。
    {
      const hf = this.config.hydrologyFlow as unknown as { peakFlowM3s?: ArrayLike<number> } | null;
      let nonZero = 0;
      const arr = hf?.peakFlowM3s;
      if (arr && arr.length) for (let i = 0; i < arr.length; i++) if (arr[i] > 0) nonZero += 1;
      this.layerCounters.hydrologyCellsWithFlow = nonZero;
    }
    // B1158：雨幕随水文数据一并重建（同源情景强度；独立 Group 便于可见性耦合）
    this.disposeGroup('rain');
    this.buildRainCurtain();
    // B1160：脉旁之水（水随龙行）——不依赖雨情情景，纯地形 D8 汇流，提前于早退前建
    this.buildVeinWaterCompanions();
    /**
     * B3783：水文水滴批量容器——实测 `hydrology` 图层 43 个对象（每颗水滴一个 SphereGeometry+Mesh）。
     * 水滴只在半径（按流 class/雨强）与颜色上不同 ⇒ 用**单位球 + 每实例缩放/颜色**一次画完。
     * 拾取信息（B1147 的 flowClass/velocityMs/travelMin）随 `per[]` 保留，命中时按 `instanceId` 取回。
     */
    const hydroDropSpecs: {
      path: number; u: number; speedPerSec: number; radius: number; color: number;
      info: { flowClass: number; velocityMs?: number; travelMin?: number };
    }[] = [];

    const flow = this.config.hydrologyFlow as unknown as RainfallRunoffResult | null;
    if (!flow || !flow.flowClass || !flow.peakFlowM3s || !flow.peakFlowM3s.length) return;

    const dem = this.config.dem;
    const { width, height } = dem;
    const maxPaths = Math.max(1, this.config.hydrologyMaxPaths ?? 24);
    /**
     * B3848：**流向场只算一次**。
     * `traceFlowPath(dem, seed, maxSteps)` 的不传 `opts.field` 版本内部会 `computeFlowDirectionField(dem)`
     * ——那是**整幅网格**的一遍扫描（176×176 = 31k 格）。这里每个种子追一次、追不到还要上溯两跳，
     * 最多 24×3 = 72 次 ⇒ 72 遍全网格扫描，正是 `buildMs.hydrology` 198–208ms 的来源
     * （B1163 已经加了这个复入口，只是调用点没用上）。
     */
    const hydroFlowField = this.hydroFlowFieldFor(dem);

    // ① 取分级 ≥3（次河道级及以上）的格，按峰值流量降序
    const candidates: number[] = [];
    for (let i = 0; i < flow.flowClass.length; i++) {
      if (flow.flowClass[i] >= 3 && Number.isFinite(flow.peakFlowM3s[i])) candidates.push(i);
    }
    candidates.sort((a, b) => flow.peakFlowM3s[b] - flow.peakFlowM3s[a]);

    // ② 邻域去重（同一河道只保一条主干路径）
    const minSep = Math.max(2, Math.round(Math.min(width, height) / 24));
    const taken: Array<[number, number]> = [];
    const seeds: number[] = [];
    for (const idx of candidates) {
      const c = idx % width;
      const r = Math.floor(idx / width);
      if (taken.some(([tc, tr]) => Math.abs(tc - c) <= minSep && Math.abs(tr - r) <= minSep)) continue;
      taken.push([c, r]);
      seeds.push(idx);
      if (seeds.length >= maxPaths) break;
    }

    // B3804：种子池 = "输入路径数"（去重后的候选数），与最终 flowPaths 条数对照
    this.layerCounters.hydrologySeeds = seeds.length;
    this.layerCounters.hydrologyCandidates = candidates.length;

    const colorOfClass = (cls: number): number =>
      cls >= 5 ? 0x06b6d4 : cls >= 4 ? 0x0ea5e9 : 0x38bdf8;

    /**
     * B3815：**水流带按流 class 合批，用 `faceIndex` 段表保住拾取**（B3796/B3805 同一手法）。
     *
     * 背景：B3814 修好"种子点落在洼心、一追就停"之后，画出来的水带从 8 条变成 27 条
     * ⇒ hydrology 图层对象从 20 涨到 39、draw call 从 270 涨到 313。
     * 每条水带一个 Mesh 却只有 **3 种材质**（按 `flowClass` 分档的 color/opacity），
     * 而拾取只用 `flowClass / velocityMs / travelMin`（面板「水系详情」）⇒ 段表回填即可。
     */
    const ribbonBuckets = new Map<number, { verts: number[]; faces: number; segments: Array<{ faceStart: number; faceEnd: number; data: Record<string, unknown> }> }>();

    // B3814：**种子 → 水带是哪里丢的**（B3804 的 24 种子 → 8 条水带，要先知道丢在哪里）
    let seedDroppedShort = 0;
    let seedDrawn = 0;
    let seedRecovered = 0;
    /**
     * B3814：**种子点常常就是"坑"**——它们是"汇流累积最大"的格子，也就是 D8 里没有更低邻居的洼心，
     * 从洼心往下游追一步就停（`trace.coords.length < 2`）。实测 24 个种子里 **19 个**是这样丢的，
     * 结果"数据里 17,078 个有流量的格子，画出来只有 8 条水带"。
     *
     * 处置：若从种子起追不到，就**上溯最多两跳**（取 8 邻中高程最高的格子，平局取流量更大的），
     * 从上游再往下追——这样画出来的是"往下游走的那段沟"，而不是"洼心一个点"。
     * 上溯成功数记 `hydrologySeedsRecovered`，失败数仍计入 `hydrologySeedsDroppedShort`。
     */
    const upstreamOf = (idx: number): number | null => {
      const c = idx % width;
      const r = Math.floor(idx / width);
      let best = -1;
      let bestElev = -Infinity;
      let bestFlow = -1;
      for (let d = 0; d < 8; d++) {
        const nc = c + D8_DC[d];
        const nr = r + D8_DR[d];
        if (nc < 0 || nc >= width || nr < 0 || nr >= height) continue;
        const ni = nr * width + nc;
        const e = dem.data[ni];
        if (!Number.isFinite(e)) continue;
        const f = flow.peakFlowM3s?.[ni] ?? 0;
        if (e > bestElev || (e === bestElev && f > bestFlow)) { best = ni; bestElev = e; bestFlow = f; }
      }
      return best >= 0 ? best : null;
    };
    for (const seedIdx of seeds) {
      let trace = traceFlowPath(dem, seedIdx, 1200, { field: hydroFlowField });
      if (trace.coords.length < 2) {
        let cur = seedIdx;
        for (let hop = 0; hop < 2 && trace.coords.length < 2; hop++) {
          const up = upstreamOf(cur);
          if (up == null) break;
          cur = up;
          trace = traceFlowPath(dem, cur, 1200, { field: hydroFlowField });
        }
        if (trace.coords.length >= 2) seedRecovered += 1;
      }
      if (trace.coords.length < 2) { seedDroppedShort += 1; continue; }
      seedDrawn += 1;
      const cls = flow.flowClass[seedIdx] ?? 3;
      const color = colorOfClass(cls);
      // B1147：流速/汇流时间提前计算（水带与水滴拾取信息共用）
      const vSeedB1147 = flow.cellVelocityMs?.[seedIdx] ?? 0;
      const tSeedB1147 = flow.timeOfConcentrationMin?.[seedIdx] ?? 0;
      // B1149：雨强归一提前计算（水带宽度与水滴数量/尺寸共用——雨大水多带宽滴大）
      const iNorm = Math.min(1, Math.max(0, (flow.intensityMmPerHour ?? 30) / 80));

      /**
       * B4597 —— 水文折线里混进了 bbox 之外 / 高程异常的点：截图（明孝陵，仅开 hydrology 层）里
       * 那一束"竖直尖刺"就是相邻两点高差极大的线段（低处 → 山脊/0 高程）。
       * 处置：①丢弃 bbox 外的点（计 hydrologyPointsOutOfBbox）；
       *       ②相邻点高差 > 地形高度 25% 的线段跳过（计 hydrologySegmentsSpikeDropped）。
       * 只影响画线，不动 flowPaths 数据（面板/统计仍用原值）。
       */
      const bbox = this.config.dem?.bbox;
      const yLimit = (this.terrainWidth ?? 0) * 0.06;   // 用平面宽度做量纲（高差 > 6% 地形宽即判异常）
      let outOfBox = 0;
      const scenePts: THREE.Vector3[] = [];
      for (const [lng, lat] of trace.coords as Array<[number, number]>) {
        if (Array.isArray(bbox) && (lng < bbox[0] || lng > bbox[2] || lat < bbox[1] || lat > bbox[3])) { outOfBox += 1; continue; }
        const p = this.latlngToScene(lat, lng, 2.5);
        const prev = scenePts[scenePts.length - 1];
        if (prev && yLimit > 0 && Math.abs(p.y - prev.y) > yLimit) { this.hydroSpikeDropped = (this.hydroSpikeDropped ?? 0) + 1; continue; }
        scenePts.push(p);
      }
      if (outOfBox > 0) this.hydroPointsOutOfBbox = (this.hydroPointsOutOfBbox ?? 0) + outOfBox;
      const points: THREE.Vector3[] = scenePts;

      // ③ 半透明流向带（细，避免压住地形细节）——B1149：宽度随雨强联动（0.8+0.4·iNorm，
      //    与水滴尺寸系数同口径：稳态下流速不随雨强（理性公式线性），但过水断面随雨强增大，
      //    视觉上雨大带宽、雨小带窄，物理口径诚实）
      /** B4639：本条的"陡坡段"顶点单独收集（开关开启时用更低透明度绘制） */
      const steepVerts: number[] = [];
      const ribbonVerts: number[] = [];
      const ribbonWidth = (0.06 + 0.02 * cls) * (0.8 + 0.4 * iNorm);
      for (let i = 0; i < points.length - 1; i++) {
        const p0 = points[i];
        const p1 = points[i + 1];
        const dir = p1.clone().sub(p0);
        if (dir.lengthSq() < 1e-10) continue;
        // B4623b：水文折线的**陡坡段计数**（首版误插到"脉旁之水"循环里，那里不跑所以计数恒 0）
        {
          const dy = Math.abs(p1.y - p0.y);
          const horiz = Math.hypot(p1.x - p0.x, p1.z - p0.z);
          if (horiz > 1e-6) {
            this.hydroSegments = (this.hydroSegments ?? 0) + 1;
            if (dy / horiz > 1) this.hydroSteepSegments = (this.hydroSteepSegments ?? 0) + 1;
            if (dy / horiz > this.hydroMaxSlope) this.hydroMaxSlope = dy / horiz;
          }
        }
        dir.normalize();
        const perp = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(ribbonWidth);
        const a = p0.clone().add(perp);
        const b = p0.clone().sub(perp);
        const c = p1.clone().add(perp);
        const d = p1.clone().sub(perp);
        const __steep = this.config.hydrologySteepFade === true && (Math.abs(p1.y - p0.y) / Math.max(1e-6, Math.hypot(p1.x - p0.x, p1.z - p0.z))) > 1;
        const __target = __steep ? steepVerts : ribbonVerts;
        __target.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
        __target.push(b.x, b.y, b.z, d.x, d.y, d.z, c.x, c.y, c.z);
      }
      if (steepVerts.length >= 9) {
        // B4639：陡坡段单独成桶（class+100 标记），绘制时透明度减半
        const bucket = ribbonBuckets.get(cls + 100) ?? { verts: [], faces: 0, segments: [] };
        const tris = steepVerts.length / 9;
        bucket.segments.push({ faceStart: bucket.faces, faceEnd: bucket.faces + tris - 1, data: { flowClass: cls, steep: true } });
        bucket.faces += tris;
        for (const v of steepVerts) bucket.verts.push(v);
        ribbonBuckets.set(cls + 100, bucket);
        this.layerCounters.hydrologySteepSegmentsFaded = (this.layerCounters.hydrologySteepSegmentsFaded ?? 0) + 1;
      }
      if (ribbonVerts.length >= 9) {
        const bucket = ribbonBuckets.get(cls) ?? { verts: [], faces: 0, segments: [] };
        const tris = ribbonVerts.length / 9;
        bucket.segments.push({
          faceStart: bucket.faces,
          faceEnd: bucket.faces + tris - 1,
          // B1147：拾取信息富化（流速/汇流时间供点击面板）——原样搬进段表
          data: {
            flowClass: cls,
            velocityMs: Number.isFinite(vSeedB1147) ? vSeedB1147 : undefined,
            travelMin: Number.isFinite(tSeedB1147) ? tSeedB1147 : undefined,
          },
        });
        for (const v of ribbonVerts) bucket.verts.push(v);
        bucket.faces += tris;
        ribbonBuckets.set(cls, bucket);
      }

      // ④ 累计弧长（供等速 u 参数化）
      const cum: number[] = [0];
      for (let i = 1; i < points.length; i++) {
        cum.push(cum[i - 1] + points[i].distanceTo(points[i - 1]));
      }
      const total = cum[cum.length - 1];
      if (!(total > 0)) continue;
      const pathIndex = this.flowPaths.length;
      this.flowPaths.push({ points, cum, total });

      // ⑤ 沿路径布置水滴（个数随长度×雨强；速度随**坡度流速模型** v=clamp(k·√S)——B1131：
      //    速度由分级常量改为物理流速归一（种子格 cellVelocityMs/3ms 钳制映射），
      //    陡坡河道水滴明显快于缓坡，物理口径诚实；稳态模型流速不随雨强（理性公式线性））
      // B1133：①数量/大小随雨强联动（i≥80mm/h 满档——体积口径：雨大水多滴多滴大，
      //        与流速不变的稳态物理不矛盾）；②错峰相位：按种子格汇流时间/maxTravel
      //        平移初相，下游路径水滴视觉上**晚到**，与汇流到达顺序一致。
      const count = Math.max(3, Math.min(16, Math.round((total / 6) * (0.6 + 0.8 * iNorm))));
      const vSeed = vSeedB1147;
      const speedNorm = Number.isFinite(vSeed) && vSeed > 0 ? Math.min(1, Math.max(0.15, vSeed / 3)) : 0.5;
      const speedPerSec = 0.06 + 0.24 * speedNorm; // 每秒推进的归一化弧长
      const tSeed = tSeedB1147;
      const pathPhase = flow.maxTravelMin > 0 && Number.isFinite(tSeed)
        ? (tSeed / flow.maxTravelMin) % 1
        : 0;
      for (let k = 0; k < count; k++) {
        const u = ((k / count) + pathPhase) % 1;
        // B1163：放大 1.6×（用户实测反馈总览视角下粒子不可辨——亚像素问题）
        const radius = (0.088 + 0.019 * cls) * (0.8 + 0.4 * iNorm);
        // B3783：水滴改成 InstancedMesh（实测 hydrology 图层 43 个对象，每颗一个 Mesh）
        hydroDropSpecs.push({
          path: pathIndex, u, speedPerSec, radius, color,
          info: {
            flowClass: cls,
            velocityMs: Number.isFinite(vSeed) ? vSeed : undefined,
            travelMin: Number.isFinite(tSeed) ? tSeed : undefined,
          },
        });
      }
    }

    // B3783：水文水滴一次实例化（单位球 + 每实例缩放/颜色），拾取信息随 per[] 保留
    if (hydroDropSpecs.length > 0) {
      const batch = new THREE.InstancedMesh(
        new THREE.SphereGeometry(1, 8, 6),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 }),
        hydroDropSpecs.length,
      );
      batch.frustumCulled = false;
      batch.userData = {
        type: 'hydrology_droplet_batch',
        per: hydroDropSpecs.map((d) => d.info),
      };
      group.add(batch);
      const c = new THREE.Color();
      hydroDropSpecs.forEach((d, i) => {
        batch.setColorAt(i, c.setHex(d.color));
        this.flowDroplets.push({
          mesh: null, batch, index: i, scale: d.radius,
          path: d.path, u: d.u, speedPerSec: d.speedPerSec, layer: 'hydrology',
        });
      });
      if (batch.instanceColor) batch.instanceColor.needsUpdate = true;
    }

    // B1031：DEM 汇流**水口**标注（水口＝收水关拦之要，形法尤重）
    const gate = this.config.waterGateEstimate as unknown as WaterGateEstimate | null;
    if (gate?.outlet) {
      const [lng, lat] = gate.outlet.coord;
      const p = this.latlngToScene(lat, lng, 1.5);
      const marker = new THREE.Mesh(
        new THREE.ConeGeometry(0.22, 0.7, 10),
        new THREE.MeshBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.85 }),
      );
      marker.position.copy(p);
      marker.userData = { type: 'water_gate_marker', bearingDeg: gate.bearingDeg, areaKm2: gate.areaKm2 };
      group.add(marker);
      // B1208：水口发光圆环垫底（用户反馈「加圆形图标」）——锥体保留，环体增强可见性与点击热区
      const gateRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.55, 0.07, 8, 32),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.75 }),
      );
      gateRing.rotation.x = -Math.PI / 2;
      gateRing.position.set(p.x, p.y - 1.2, p.z);
      gateRing.userData = { type: 'water_gate_marker', bearingDeg: gate.bearingDeg, areaKm2: gate.areaKm2 };
      group.add(gateRing);
      const dir8 = ['正北', '东北', '正东', '东南', '正南', '西南', '正西', '西北'][
        Math.round((((gate.bearingDeg % 360) + 360) % 360) / 45) % 8
      ];
      // B1032：标签追加**双口径互参**判读（形法口径 ⇔ DEM 汇流口径；分岐时如实提示核验）
      // B1956：crossnote 可能含超长互检全文（如实测 8733583m 间距口径），3D 场景标签截断为前 24 字加省略号，完整文仍经数据链下发
      const crossNote = String(this.config.waterGateCrossNote ?? '').trim();
      const CROSS_NOTE_MAX_3D = 24;
      const crossNoteFor3D =
        crossNote.length > CROSS_NOTE_MAX_3D
          ? crossNote.replace(/[*]{2}/g, '').slice(0, CROSS_NOTE_MAX_3D) + '…'
          : crossNote.replace(/[*]{2}/g, '');
      const labelText = crossNoteFor3D
        ? `水口 ${dir8} · 汇水 ${gate.areaKm2.toFixed(2)}km² ｜ ${crossNoteFor3D}`
        : `水口 ${dir8} · 汇水 ${gate.areaKm2.toFixed(2)}km²（DEM汇流推测）`;
      const sp = this.makeTextSprite(labelText, { color: '#7dd3fc', bg: 'rgba(2,6,23,0.78)', scale: 1.0 });
      if (sp) {
        sp.position.set(p.x, p.y + 0.8, p.z);
        sp.userData = { type: 'water_gate_label', bearingDeg: gate.bearingDeg };
        group.add(sp);
      }
    }

    // B1036：形法标注（龙水交会 / 峡中水法等）——与 B1030 标签体系共用 makeTextSprite
    const anns = this.config.fengshuiAnnotations ?? [];
    if (anns.length) {
      const groupAnn = this.layers.get('dragonVeins')!;
      const COLOR_OF_TONE: Record<string, string> = {
        good: '#86efac', caution: '#fcd34d', bad: '#fca5a5', neutral: '#cbd5e1',
      };
      for (const ann of anns.slice(0, 40)) {
        if (!ann?.pos || !ann?.text) continue;
        const p = this.latlngToScene(ann.pos[0], ann.pos[1], 4);
        const sp = this.makeTextSprite(ann.text, {
          color: COLOR_OF_TONE[ann.tone ?? 'neutral'] ?? '#cbd5e1',
          bg: 'rgba(2,6,23,0.74)',
          scale: 0.85,
        });
        if (!sp) continue;
        sp.position.set(p.x, p.y + 0.5, p.z);
        sp.userData = { type: 'fengshui_annotation', tone: ann.tone ?? 'neutral' };
        groupAnn.add(sp);
        // B1066：detail 副行（如雨季水情复核提示），小字号、主行下方
        if (ann.detail) {
          const sp2 = this.makeTextSprite(ann.detail, {
            color: '#fcd34d', bg: 'rgba(2,6,23,0.74)', scale: 0.62,
          });
          if (sp2) {
            sp2.position.set(p.x, p.y + 0.15, p.z);
            sp2.userData = { type: 'fengshui_annotation', tone: 'caution' };
            groupAnn.add(sp2);
          }
        }
      }
      logger.debug('Yin3D', `形法标注：${Math.min(40, anns.length)} 条`);
    }

    this.applyFlowDropletPositions();
    // B3804：画出多少（批量后仍是 1 个 Mesh，但 count 是真实粒子数）
    // B3815：每类流 class 一个 Mesh（段表用于拾取）
    let ribbonMeshes = 0;
    for (const [cls, bucket] of ribbonBuckets) {
      if (bucket.verts.length < 9) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(bucket.verts, 3));
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
        color: colorOfClass(cls),
        transparent: true,
        // B4639：陡坡桶（class>=100）透明度减半
        opacity: cls >= 100 ? ((cls - 100) >= 5 ? 0.21 : (cls - 100) >= 4 ? 0.17 : 0.13) : cls >= 5 ? 0.42 : cls >= 4 ? 0.34 : 0.26,
        side: THREE.DoubleSide,
        depthWrite: false,
      }));
      mesh.userData = { type: 'hydrology_ribbon_batch', flowClass: cls, segments: bucket.segments };
      group.add(mesh);
      ribbonMeshes += 1;
    }
    this.layerCounters.hydrologyRibbonMeshes = ribbonMeshes;
    this.layerCounters.hydrologySeedsRecovered = seedRecovered;
    this.layerCounters.hydrologySeedsDroppedShort = seedDroppedShort;
    this.layerCounters.hydrologySeedsDrawn = seedDrawn;
    this.layerCounters.hydrologyRibbons = this.flowPaths.length;
    this.layerCounters.hydrologyDroplets = this.flowDroplets.length;
    this.layerCounters.hydrologyPointsOutOfBbox = this.hydroPointsOutOfBbox ?? 0;   // B4597
    this.layerCounters.hydrologySegmentsSpikeDropped = this.hydroSpikeDropped ?? 0;  // B4597
    this.layerCounters.hydrologySegments = this.hydroSegments ?? 0;                          // B4623
    this.layerCounters.hydrologySteepSegments = this.hydroSteepSegments ?? 0;                // B4623
    this.layerCounters.hydrologyMaxSlopeX10 = Math.round((this.hydroMaxSlope ?? 0) * 10);     // B4623

    logger.debug('Yin3D', `水文流向图层：${this.flowPaths.length} 条路径 / ${this.flowDroplets.length} 水滴`);
  }

  /** 按当前 u 摆放水滴（弧长参数化 + 朝向切线） */
  /**
   * B1160：水随龙行（脉旁之水）——「聚水」状态本体可视化（用户定案）。
   *
   * 口径（诚实化）：龙脉骨架每 ~1/12 取样，取脉线侧旁显著低格（比脉点低 ≥1m 的 8 邻域最低格）
   * 为种子，沿 D8 汇流追踪下行（traceFlowPath，与径流同口径）——脉在脊上水在旁，贴脉而走；
   * 终点为洼地（未出网格）⇒「聚水·汇」标记（水聚于此，窝钳之证）；出网格 ⇒ 去水。
   * developer_note：D8 经验汇流，非流体力学；种子抽样非连续场，水线为示意骨架。
   */
  private buildVeinWaterCompanions(): void {
    const group = this.layers.get('hydrology')!;
    const dem = this.config.dem;
    // 大网格保护（与 Scene 侧 memo 的 25 万格上限同口径——D8 汇流开销大，超限诚实跳过）
    if (dem.width * dem.height > 250000) return;
    const { width, height, data } = dem;
    // B1163：全批种子**共享一次**流向场（原逐种子重算 computeFlowDirectionField 在大网格下冻结主线程）
    const flowField = computeFlowDirectionField(dem);
    const [minLng, minLat, maxLng, maxLat] = dem.bbox;
    const lngSpan = maxLng - minLng;
    const latSpan = maxLat - minLat;
    const veins = (this.config.dragonVeins ?? [])
      .filter((v) => v.path && v.path.length >= 8 && v.level !== 'sand')
      .slice(0, 6);
    let poolMarkers = 0;
    // B3816：脉旁之水的成对计数（输入脉数 / 侧旁格尝试 / 追成功 / 追失败 / 画出的线）
    let sideCells = 0;
    let sideTraced = 0;
    let sideDropped = 0;
    this.layerCounters.veinWaterVeinsIn = veins.length;
    for (const vein of veins) {
      const stepN = Math.max(2, Math.floor(vein.path.length / 12));
      const linePts: THREE.Vector3[] = [];
      let endCoord: [number, number] | null = null;
      let endReachedEdge = false;
      for (let i = 2; i < vein.path.length - 2; i += stepN) {
        const [vLat, vLng] = vein.path[i];
        const c0 = Math.min(width - 1, Math.max(0, Math.round(((vLng - minLng) / lngSpan) * width - 0.5)));
        const r0 = Math.min(height - 1, Math.max(0, Math.round(((maxLat - vLat) / latSpan) * height - 0.5)));
        const e0 = data[r0 * width + c0];
        if (!Number.isFinite(e0)) continue;
        // 侧旁低格（8 邻域最低且比脉点低 ≥1m；无则跳过——脉线过鞍部时不强造水）
        let best = -1;
        let bestE = e0 - 1;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const rr = r0 + dr, cc = c0 + dc;
            if (cc < 0 || cc >= width || rr < 0 || rr >= height) continue;
            const ee = data[rr * width + cc];
            if (Number.isFinite(ee) && ee < bestE) { bestE = ee; best = rr * width + cc; }
          }
        }
        if (best < 0) continue;
        sideCells += 1;
        const tr = traceFlowPath(dem, best, 2000, { field: flowField });
        if (tr.coords.length < 2) { sideDropped += 1; continue; }
        sideTraced += 1;
        for (const [lng, lat] of tr.coords) {
          const p = this.latlngToScene(lat, lng, 0.6);
          const last = linePts[linePts.length - 1];
          if (!last || last.distanceTo(p) > 0.01) linePts.push(p);
        }
        endCoord = tr.coords[tr.coords.length - 1];
        endReachedEdge = tr.reachedEdge;
      }
      if (linePts.length < 2) continue;
      // B1163：1px Line → TubeGeometry 管状水线（用户实测反馈细线不可见）
      const vTubeR = Math.max(0.04, this.terrainWidth * 0.004);
      const vCurve = new THREE.CatmullRomCurve3(linePts);
      const vTubular = Math.min(120, Math.max(16, linePts.length * 2));
      const geo = new THREE.TubeGeometry(vCurve, vTubular, vTubeR, 5, false);
      const line = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.75 }));
      line.userData = { type: 'vein_water_companion', veinLevel: vein.level, basis: '脉旁低格 D8 汇流（经验口径，同水文径流）' };
      group.add(line);
      // 水滴：每脉 3 粒沿伴随水线行进（速度缓于主径流——坡面细流）
      const cum: number[] = [0];
      for (let i = 1; i < linePts.length; i++) cum.push(cum[i - 1] + linePts[i].distanceTo(linePts[i - 1]));
      const total = cum[cum.length - 1];
      if (total > 0) {
        const pathIndex = this.flowPaths.length;
        this.flowPaths.push({ points: linePts, cum, total });
        for (let k = 0; k < 3; k++) {
          const mesh = new THREE.Mesh(
            new THREE.SphereGeometry(Math.max(0.065, this.terrainWidth * 0.0055), 6, 4),
            new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 }),
          );
          mesh.userData = { type: 'vein_water_droplet' };
          group.add(mesh);
          this.flowDroplets.push({ mesh, path: pathIndex, u: k / 3, speedPerSec: 0.13, layer: 'hydrology' });
        }
      }
      // 聚水口标记：主脉 D8 终点为洼地（未出网格）⇒ 水聚于此（限 3 个防杂乱）
      if (vein.level === 'main' && endCoord && !endReachedEdge && poolMarkers < 3) {
        const p = this.latlngToScene(endCoord[1], endCoord[0], 1.0);
        const sp = this.makeTextSprite('聚水·汇', { color: '#7dd3fc', bg: 'rgba(2,6,23,0.8)', scale: 0.85 });
        if (sp) {
          sp.position.set(p.x, p.y + 1.0, p.z);
          sp.userData = { type: 'vein_water_pool_marker', basis: 'D8 汇流洼地（经验口径）' };
          group.add(sp);
          poolMarkers++;
        }
      }
    }
    // B3816：把"输入脉 → 侧旁格 → 追成功/失败 → 聚水口"全部落数（先量后改）
    this.layerCounters.veinWaterSideCells = sideCells;
    this.layerCounters.veinWaterSideTraced = sideTraced;
    this.layerCounters.veinWaterSideDropped = sideDropped;
    this.layerCounters.veinWaterPoolMarkers = poolMarkers;
  }

  /**
   * B1192：OSM 水系顺流粒子推进（跟 water 图层可见性；帧率无关，同 hydrology 口径）。
   * 坡度定速：v = clamp(0.6·√S, 0.05, 2) m/s → 场景进度 0.15 系数（视觉速度校准）。
   */
  private updateOsmFlowAnimation(nowMs: number): void {
    if (this.osmFlowDroplets.length === 0) return;
    const dt = this.flowLastMs > 0 ? Math.min(0.25, (nowMs - this.flowLastMs) / 1000) : 0;
    if (dt <= 0) return;
    if (!this.layers.get('water')?.visible) return;
    for (let i = 0; i < this.osmFlowDroplets.length; i += 1) {
      const d = this.osmFlowDroplets[i];
      d.u += d.speedPerSec * dt * (this.flowSpeedScale || 1) * (this.layerSpeedWater || 1); // B1342 总控 + B1570 水流层倍率
      if (d.u >= 1) d.u -= Math.floor(d.u);
      this.placeOsmDroplet(i);
    }
    if (this.osmFlowBatch) this.osmFlowBatch.instanceMatrix.needsUpdate = true;
  }

  /**
   * B3746：把第 `i` 颗水滴按当前 `u` 落到路径上（写进 InstancedMesh 的实例矩阵）。
   * 与旧实现同一套「弧长参数化 + 二分查区间 + 线性插值」，只是结果写矩阵而不是 mesh.position。
   */
  private placeOsmDroplet(i: number): void {
    const batch = this.osmFlowBatch;
    const d = this.osmFlowDroplets[i];
    if (!batch || !d) return;
    const path = this.osmFlowPaths[d.path];
    if (!path) return;
    const target = d.u * path.total;
    let lo = 0;
    let hi = path.cum.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (path.cum[mid] <= target) lo = mid;
      else hi = mid;
    }
    const segLen = path.cum[hi] - path.cum[lo];
    const t = segLen > 0 ? (target - path.cum[lo]) / segLen : 0;
    const pos = path.points[lo].clone().lerp(path.points[hi], t);
    // 延迟创建：有些集成测试用"裸引擎"（不经构造函数），字段可能是 undefined
    const dummy = (this.osmFlowDummy ??= new THREE.Object3D());
    dummy.position.copy(pos);
    dummy.updateMatrix();
    batch.setMatrixAt(i, dummy.matrix);
  }

  private applyFlowDropletPositions(): void {
    const m4 = this.flowMatrix ?? (this.flowMatrix = new THREE.Matrix4());
    const dirty = new Set<THREE.InstancedMesh>();
    for (const d of this.flowDroplets) {
      const path = this.flowPaths[d.path];
      if (!path) continue;
      const target = d.u * path.total;
      // 二分查弧长区间
      let lo = 0;
      let hi = path.cum.length - 1;
      while (lo < hi - 1) {
        const mid = (lo + hi) >> 1;
        if (path.cum[mid] <= target) lo = mid;
        else hi = mid;
      }
      const segLen = path.cum[hi] - path.cum[lo];
      const t = segLen > 0 ? (target - path.cum[lo]) / segLen : 0;
      const p = path.points[lo].clone().lerp(path.points[hi], t);
      if (d.batch && d.index !== undefined) {
        if (d.scale && d.scale !== 1) {
          // B3783：水滴按 class/雨强缩放（原来是给每颗建不同半径的几何）
          m4.makeScale(d.scale, d.scale, d.scale);
          m4.setPosition(p.x, p.y, p.z);
        } else {
          m4.makeTranslation(p.x, p.y, p.z);
        }
        d.batch.setMatrixAt(d.index, m4);
        dirty.add(d.batch);
      } else {
        d.mesh?.position.copy(p);
      }
    }
    for (const b of dirty) b.instanceMatrix.needsUpdate = true;
  }

  /**
   * 水文流向动画推进（按真实时间增量，帧率无关）。
   * 仅当 hydrology 图层可见时推进；隐藏时保持当前位置（不做无效计算）。
   */  private updateFlowAnimation(nowMs: number): void {
    if (this.flowDroplets.length === 0) {
      this.flowLastMs = nowMs;
      return;
    }
    const dt = this.flowLastMs > 0 ? Math.min(0.25, (nowMs - this.flowLastMs) / 1000) : 0;
    this.flowLastMs = nowMs;
    if (dt <= 0) return;
    // B1027：水滴分属 hydrology / windField 两图层，各自按**自身图层可见性**推进
    const visible: Record<'hydrology' | 'windField', boolean> = {
      hydrology: !!this.layers.get('hydrology')?.visible,
      windField: !!this.layers.get('windField')?.visible,
    };
    let advanced = false;
    for (const d of this.flowDroplets) {
      if (!visible[d.layer]) continue;
      d.u += d.speedPerSec * dt * (this.flowSpeedScale || 1) * (this.layerSpeedWater || 1); // B1342 总控 + B1570 水流层倍率
      if (d.u >= 1) d.u -= Math.floor(d.u);
      advanced = true;
    }
    if (advanced) this.applyFlowDropletPositions();
  }

  /**
   * B1158：雨幕图层（雨天情景可视化闭环）。
   * 物理口径（developer_note 简化模型，非气象预报）：
   *  - 雨滴数 ∝ 雨强 iNorm = min(1, intensity/150)（B1149 水带同口径）；
   *  - 终速单值 9 m/s（中雨滴末速量级）；
   *  - 风驱偏斜：水平风速全量传递（下落 ~1s 内达风速平衡的线性简化），
   *    风向取「吹向」= 情景来向 +180°，与 B1027 风场流线同一情景源；
   *  - 落地判定用出生点地面高程（1-2s 内偏移 ≤10m，高程变化对可视化可忽略，诚实简化）。
   */
  private buildRainCurtain(): void {
    const group = this.layers.get('rain')!;
    this.disposeRainResources();
    const flow = this.config.hydrologyFlow as unknown as RainfallRunoffResult | null;
    if (!flow || !Number.isFinite(flow.intensityMmPerHour) || flow.intensityMmPerHour <= 0) return;
    const intensity = flow.intensityMmPerHour;
    const iNorm = Math.min(1, intensity / 150);
    const dem = this.config.dem;
    const { bbox } = dem;
    const { exaggeration, terrainScale } = this.config;
    const relief = Math.max(1, this.elevMax - this.elevMin);
    // 下落 12m 与终速 9m/s（米→场景 y 投影与地形同律）
    const spawnLift = projectElevationY(12, 0, relief, exaggeration, this.terrainWidth);
    const fallPerSec = projectElevationY(9, 0, relief, exaggeration, this.terrainWidth);
    // 风驱偏斜（B1027 情景源）：吹向 = 来向 + 180°；水平 1m = terrainScale 场景单位
    let driftX = 0;
    let driftZ = 0;
    const wind = this.config.windField as unknown as WindFieldResult | null;
    if (wind && Number.isFinite(wind.windSpeedMs) && wind.windSpeedMs > 0) {
      // 诚实简化：用情景参考风速做均匀雨驱偏斜（不逐格采样 speedMs——雨滴目视化非受力求解）
      const toward = ((wind.windDirDeg + 180) % 360) * Math.PI / 180;
      driftX = wind.windSpeedMs * Math.sin(toward) * terrainScale;
      driftZ = -wind.windSpeedMs * Math.cos(toward) * terrainScale;
    }
    // 共享几何/材质（雨滴细长条：~0.5m 长度在场景中拉伸为竖条）
    const geo = new THREE.BoxGeometry(terrainScale * 0.02, Math.max(0.004, terrainScale * 0.5), terrainScale * 0.02);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x9db8d9,
      transparent: true,
      opacity: 0.28 + 0.25 * iNorm,
      depthWrite: false,
    });
    this.rainDropGeo = geo;
    this.rainDropMat = mat;
    const count = Math.round(60 + 340 * iNorm);
    // bbox 内收缩 5% 边缘随机出生
    const latSpan = bbox[3] - bbox[1];
    const lngSpan = bbox[2] - bbox[0];
    const topY = spawnLift;
    // B3778：一次 draw call 画完全部雨滴（几何/材质仍是共享的那一对）
    const batch = new THREE.InstancedMesh(geo, mat, count);
    batch.userData = { type: 'rain_batch', count };
    batch.frustumCulled = false;
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < count; i++) {
      const lat = bbox[1] + (0.05 + Math.random() * 0.9) * latSpan;
      const lng = bbox[0] + (0.05 + Math.random() * 0.9) * lngSpan;
      const p = this.latlngToScene(lat, lng);
      const y0 = p.y + topY * (0.3 + Math.random() * 0.7);
      m4.makeTranslation(p.x, y0, p.z);
      batch.setMatrixAt(i, m4);
      this.rainDrops.push({ index: i, x0: p.x, z0: p.z, t: 0, groundY: p.y, topY, fallPerSec, driftX, driftZ });
    }
    batch.instanceMatrix.needsUpdate = true;
    group.add(batch);
    this.rainBatch = batch;
    group.visible = !!this.layers.get('hydrology')?.visible;
    logger.debug('Yin3D', `雨幕图层：${count} 雨滴（雨强 ${intensity}mm/h，风驱 ${wind ? wind.windSpeedMs + 'm/s' : '无风'}）`);
  }

  /** B1158：雨幕动画推进（帧率无关；按时间累计位置，落地即重生） */
  private updateRainCurtain(nowMs: number): void {
    const group = this.layers.get('rain');
    if (!group || !group.visible || this.rainDrops.length === 0) return;
    const dt = this.rainLastMs > 0 ? Math.min(0.25, (nowMs - this.rainLastMs) / 1000) : 0;
    this.rainLastMs = nowMs;
    if (dt <= 0) return;
    const batch = this.rainBatch;
    if (!batch) return;
    const m4 = this.rainMatrix ?? (this.rainMatrix = new THREE.Matrix4());
    for (const d of this.rainDrops) {
      d.t += dt;
      const y = d.topY - d.fallPerSec * d.t;
      if (y <= d.groundY) {
        // 落地重生：重置时间（出生高度保留出生时的随机相位感）
        d.t = 0;
        m4.makeTranslation(d.x0, d.groundY + d.topY, d.z0);
        batch.setMatrixAt(d.index, m4);
        continue;
      }
      m4.makeTranslation(d.x0 + d.driftX * d.t, y, d.z0 + d.driftZ * d.t);
      batch.setMatrixAt(d.index, m4);
    }
    batch.instanceMatrix.needsUpdate = true;
  }

  /** B1158：释放雨幕 GPU 资源（重建/释放前调用） */
  private disposeRainResources(): void {
    this.rainDrops = [];
    this.rainBatch = null;   // B3778：随 group 一起被清（几何/材质在下面单独 dispose）
    this.rainDropGeo?.dispose();
    this.rainDropGeo = null;
    this.rainDropMat?.dispose();
    this.rainDropMat = null;
  }

  /**
   * B1030：3D 文本标签（canvas → CanvasTexture → Sprite）。
   * 用于水域/道路**走向**等短文本标注；`billboard` 由 Sprite 天然朝相机。
   */
  private makeTextSprite(
    text: string,
    opts: { color?: string; bg?: string; scale?: number; yOffset?: number } = {},
  ): THREE.Sprite | null {
    if (typeof document === 'undefined') return null;
    const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
    const padX = 12;
    const fontSize = 22;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.font = `${fontSize}px sans-serif`;
    const w = Math.ceil(ctx.measureText(text).width) + padX * 2;
    const h = fontSize + padX;
    canvas.width = Math.ceil(w * dpr);
    canvas.height = Math.ceil(h * dpr);
    const c2 = canvas.getContext('2d')!;
    c2.scale(dpr, dpr);
    c2.font = `${fontSize}px sans-serif`;
    c2.fillStyle = opts.bg ?? 'rgba(2,6,23,0.72)';
    c2.fillRect(0, 0, w, h);
    c2.fillStyle = opts.color ?? '#e2e8f0';
    c2.textBaseline = 'middle';
    c2.fillText(text, padX, h / 2);
    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sp = new THREE.Sprite(mat);
    const k = opts.scale ?? 1;
    sp.scale.set((w / 12) * k, (h / 12) * k, 1);
    sp.center.set(0.5, 0);
    sp.renderOrder = 4; // B1571：标注层最后渲染（spec②：地形→道路→水系→箭头→标注）
    return sp;
  }

  private buildWater(): void {
    const group = this.layers.get('water')!;
    const { waterFeatures } = this.config;
    // B3780：**流向箭头合批**——原本每条水系 2 个箭头 Mesh（实测 water 图层 100 个对象），
    // 箭头几何/不透明度完全相同、只有颜色不同 → 收进一个 InstancedMesh（+instanceColor）。
    const arrowSpecs: { pos: THREE.Vector3; quat: THREE.Quaternion; color: number }[] = [];
    /**
     * B3785：**水面带按材质类别合并**。实测 water 图层 61 个对象 ≈ 水面带 + 光晕带 + 箭头；
     * 每条水面带一个 Mesh（几何各自、材质只有「来水/去水/推测」几类）。
     * 水面带**不参与点击拾取**（`raycastAt` 只认 vein_water/hydrology/wind/road 等），
     * 所以按类别把顶点拼进同一 BufferGeometry，画法不变、调用数从 N 降到 ≤3。
     */
    const bandGroups = new Map<string, { verts: number[]; uvs: number[]; color: number; emissive: number; opacity: number; roughness: number; metalness: number }>();
    /**
     * B3787：光晕带按「来水/去水/推测」三类累加顶点（颜色不同、透明度相同 0.16）。
     * 光晕**不参与拾取**（`raycastAt` 没有 water_halo 分支），合并无功能损失。
     * `haloProbeMat` 只用于让 `buildRibbonMesh` 产几何（材质随后丢弃，几何被搬进 bucket）。
     */
    const haloBuckets = new Map<string, { positions: number[]; color: number }>();
    const haloProbeMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });

      /** B4336：来去水标签的去重/限流状态（**必须在循环外**，否则每条水系都会重置） */
      const waterLabelSeen = new Set<string>();
      const waterLabelCounts = { in: 0, out: 0 };
    for (const wf of waterFeatures) {
      if (!wf.path || wf.path.length < 2) continue;

      const points: THREE.Vector3[] = [];
      // B3744：水系同样按 DEM 网格加密（长直段跨谷时会悬空/入土 → "水与地形贴合差"）
      // B3745：再吸附到谷底。实测该场景来水线高程分位只有 0.527（与随机线无异），
      // 因为它本来是「从水口方向拉出的直线」，并没有跟着地形排水走。
      const waterPath = snapPathToValley(
        densifyPathForDem(
          wf.path as Array<[number, number]>,
          this.config.dem.bbox as [number, number, number, number],
          this.config.dem.width,
          this.config.dem.height,
        ),
        this.config.dem,
        { searchCells: 3, iterations: 3, maxShiftCells: 12, gradientSteps: 14 },
      );
      for (const [lat, lng] of waterPath) {
        const p = this.latlngToScene(lat, lng);
        p.y -= 0.05; // 水面略低于地形
        points.push(p);
      }

      // 宽带面片模拟水面（使用 BufferGeometry 构建三角带）
      // B1208：宽度按汇水量分级（distance 降序首条≈主河道）；主水面 + 宽光晕双层，解决「真实河道几乎不可见」
      const maxDist = Math.max(1, ...waterFeatures.map((w) => w.distance || 0));
      /**
       * B4339 —— **宽带面片按"近场/远场"分档收窄**（用户：叠加物太多看不到卫星贴图；水系也显得过宽不准确）。
       *
       * 现状：宽度按 `distance/maxDist` 归一化 ⇒ 远场大河被画成**最宽**的缎带，铺满画面。
       * 但远场水系只参与"格局"，不需要按河宽写实：近场（≤ `WATER_BAND_NEAR_M`，默认 3000m）保持原宽度，
       * 远场收窄到 35%，让影像透出来。
       */
      const nearLimit = Number(process.env.WATER_BAND_NEAR_M ?? 3000);
      const distFactor = (wf.distance || 0) <= nearLimit ? 1 : 0.35;
      // B4339b：整体再减宽 45%（用户：缎带过宽、遮住影像，且'不像真实河宽'）
      /**
       * B4340 —— **推演水（DEM 提取）必须视觉上区别于实测水**（用户："水系不准确"）。
       *
       * `dem_inferred` 是 DEM 汇流推出来的"疑似水系"，不是测绘河道；此前除颜色略浅外**宽度一样**，
       * 看起来就像真实河流。现在：推演水再收窄到 45%，opacity 更低（见 bandGroup 分支），
       * 并把条数写进 `waterInferredBands`（自证"画了几条推演水"）。
       */
      /**
       * B4340b —— 判来源**必须用报告里的显式字段** `source`（`'osm' | 'dem_inferred'`），
       * 不能用 `name` 里有没有 "OSM/实测" 去猜：首版就是这么写的，结果**82 条全被判成推演水**
       * （`waterInferredBands 82 / waterMeasuredBands null`）。缺 `source` 时按推演处理（诚实默认）。
       */
      const isInferredBand = (wf as { source?: string }).source !== 'osm';
      if (isInferredBand) {
        this.layerCounters.waterInferredBands = (this.layerCounters.waterInferredBands ?? 0) + 1;
      } else {
        this.layerCounters.waterMeasuredBands = (this.layerCounters.waterMeasuredBands ?? 0) + 1;
      }
      const widthM = (0.55 + 0.85 * Math.min(1, (wf.distance || 0) / maxDist)) * distFactor * 0.55
        * (isInferredBand ? 0.45 : 1);
      const verts: number[] = [];
      const uvs: number[] = [];
      for (let i = 0; i < points.length - 1; i++) {
        const p0 = points[i];
        const p1 = points[i + 1];
        const dir = p1.clone().sub(p0).normalize();
        /**
         * B4342 —— **沿路径渐变收窄**（去掉"等宽管道感"）。
         * 用户：水系贴合不好/不准确。等宽缎带看起来像"塑料管"；真实河道沿程有宽窄。
         * 现在按路径进度做 0.55→1.0→0.55 的平滑收放（两端更细），观感接近河道而非管道。
         */
        const taper = 0.55 + 0.45 * Math.sin((Math.PI * (i + 0.5)) / Math.max(1, points.length - 1));
        const perp = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(widthM * taper);

        const a = p0.clone().add(perp);
        const b = p0.clone().sub(perp);
        const c = p1.clone().add(perp);
        const d = p1.clone().sub(perp);
        const t0 = i / (points.length - 1);
        const t1 = (i + 1) / (points.length - 1);

        verts.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
        verts.push(b.x, b.y, b.z, d.x, d.y, d.z, c.x, c.y, c.z);
        uvs.push(0, t0, 1, t0, 0, t1, 1, t0, 1, t1, 0, t1);
      }

      // 来水青色 / 去水蓝灰色（藏风聚水表达：收水方向一目了然）
      const isIncoming = wf.flowType === '来水';
      const isOutgoing = wf.flowType === '去水';
      const waterColor = isIncoming ? 0x22d3ee : isOutgoing ? 0x64748b : COLOR.water;
      const waterEmissive = isIncoming ? 0x67e8f9 : isOutgoing ? 0x94a3b8 : COLOR.waterGlow;

      // B1030：**来源区分**——DEM 地形推算水系（名称含「推测」）为**谷线推测，未必有水**，
      //   故弱化渲染（更透明）以示与实测水系之别（诚实化）。
      //   判定口径：`buildWater()` 渲染的来水/去水均为**地形推算**（OSM 实测水体由
      //   `buildOSMWater()` 单独渲染）⇒ 默认即「推测」，除非名称显式标注为实测。
      const isInferred = !/OSM|实测/.test(String((wf as { name?: string }).name ?? ''));
      // B3785：按「推测 / 来水 / 去水 / 其它」四类归并（材质参数只依赖这几个维度）
      const bandKey = isInferred ? 'inferred' : isIncoming ? 'incoming' : isOutgoing ? 'outgoing' : 'default';
      let bandGroup = bandGroups.get(bandKey);
      if (!bandGroup) {
        bandGroup = {
          verts: [], uvs: [],
          color: isInferred ? 0x38bdf8 : waterColor,
          emissive: waterEmissive,
          opacity: isInferred ? 0.5 : 0.72,
          roughness: isInferred ? 0.35 : 0.1,
          metalness: 0.3,
        };
        bandGroups.set(bandKey, bandGroup);
      }
      for (const v of verts) bandGroup.verts.push(v);
      for (const v of uvs) bandGroup.uvs.push(v);

      this.waterRenderPaths.push({ flowType: wf.flowType, path: waterPath });

      // B1208：宽光晕带（半透明垫底，对标 OSM 大河 halo；让 DEM 推测水系在卫星影像上也读得出来）
      // B3787：光晕同样只按「来水/去水/推测」三类材质区分、且**不可拾取** ⇒ 顶点按类累加，
      // 循环结束后每类一个 Mesh（原来是每条水面带配一个光晕 Mesh）。
      {
        const halo = this.buildRibbonMesh(waterPath, widthM * 2.4, 0.02, haloProbeMat);
        if (halo) {
          const posAttr = halo.geometry.getAttribute('position');
          const haloKey = isIncoming ? 'incoming' : isOutgoing ? 'outgoing' : 'default';
          let bucket = haloBuckets.get(haloKey);
          if (!bucket) {
            bucket = { positions: [], color: isIncoming ? 0x22d3ee : isOutgoing ? 0x64748b : 0x38bdf8 };
            haloBuckets.set(haloKey, bucket);
          }
          for (let i = 0; i < posAttr.count; i++) {
            bucket.positions.push(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i));
          }
          halo.geometry.dispose();
        }
      }

      // 流向箭头（中点与 3/4 处各一个，沿路径行进方向）——B3780：只收集参数，循环结束后统一实例化
      for (const frac of [0.5, 0.75]) {
        const idx = Math.min(Math.floor(points.length * frac), points.length - 2);
        const dir = points[idx + 1].clone().sub(points[idx]);
        if (dir.lengthSq() < 1e-8) continue;
        dir.normalize();
        const pos = points[idx].clone().add(dir.clone().multiplyScalar(0.2));
        pos.y += 0.12;
        arrowSpecs.push({
          pos,
          quat: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir),
          color: waterColor,
        });
      }

      /**
       * B4336 —— **来去水标签从"每条一个"改成"近场 + 按走向去重 + 限条数"**。
       *
       * 现场（用户反馈）：寻龙视图里来去水标识太多、混乱；实测 3D 自证 `water_bearing_label` **82 个**
       * （水系取数半径跟随寻龙范围后，水系从 19 条涨到 81 条 ⇒ 标签跟着爆炸，此前长期是 20 个）。
       * 判据：① 只标近场（≤ `WATER_LABEL_MAX_M`，默认 3000m —— 远场水系只参与格局，不需要逐个标）；
       *       ② 同「来水/去水 + 走向」只留最近的一条；③ 每个 flowType 最多 `WATER_LABEL_PER_TYPE`（默认 6）条。
       * 目标：标签总数 ≤ 12（2 类 × 6），且都是近场、互不重复。
       */
      const waterLabelMaxM = Number(process.env.WATER_LABEL_MAX_M ?? 3000);
      const waterLabelPerType = Number(process.env.WATER_LABEL_PER_TYPE ?? 6);
      const bearingLabel = polylineBearingLabel(wf.path as Array<[number, number]>);
      const near = typeof wf.distance === 'number' && wf.distance <= waterLabelMaxM;
      const labelKey = `${wf.flowType || '水道'}|${bearingLabel || ''}`;
      const perTypeCount = wf.flowType === '来水' ? waterLabelCounts.in : waterLabelCounts.out;
      const shouldLabel = !!bearingLabel && near
        && !waterLabelSeen.has(labelKey)
        && perTypeCount < waterLabelPerType;
      if (shouldLabel) {
        waterLabelSeen.add(labelKey);
        // B4336：自证计数（探针可直接读「画了几个来去水标签」，不必靠 Top5 猜）
        this.layerCounters.waterBearingLabels = (this.layerCounters.waterBearingLabels ?? 0) + 1;
        if (wf.flowType === '来水') waterLabelCounts.in += 1; else waterLabelCounts.out += 1;
      }
      if (shouldLabel && bearingLabel) {
        const mid = points[Math.floor(points.length / 2)];
        const sp = this.makeTextSprite(
          `${wf.flowType || '水道'} ${bearingLabel}${isInferred ? '（推测）' : ''}`,
          { color: isInferred ? '#7dd3fc' : '#a5f3fc', bg: 'rgba(2,6,23,0.7)', scale: 0.9 },
        );
        if (sp) {
          sp.position.set(mid.x, mid.y + 0.6, mid.z);
          sp.userData = { type: 'water_bearing_label', flowType: wf.flowType, inferred: isInferred };
          group.add(sp);
        }
      }
    }

    // B3787：每类一个光晕带 Mesh（原来每条水面带一个）
    for (const [key, b] of haloBuckets) {
      if (b.positions.length < 9) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(b.positions, 3));
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
        color: b.color, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide,
      }));
      mesh.renderOrder = 2;
      mesh.userData = { type: 'water_halo_batch', band: key, verts: b.positions.length / 3 };
      group.add(mesh);
    }
    haloProbeMat.dispose();

    // B3785：每类一个水面带 Mesh（原来每条一个）
    for (const [key, g] of bandGroups) {
      if (g.verts.length < 9) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(g.verts, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(g.uvs, 2));
      geo.computeVertexNormals();
      const mat = new THREE.MeshStandardMaterial({
        color: g.color,
        emissive: g.emissive,
        emissiveIntensity: key === 'inferred' ? 0.22 : 0.35,
        transparent: true,
        opacity: g.opacity,
        roughness: g.roughness,
        metalness: g.metalness,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = 2; // B1571：水系层（spec②）
      mesh.userData = { type: 'water_band_batch', band: key, verts: g.verts.length / 3 };
      group.add(mesh);
    }

    // B3780：一次 draw call 画完全部流向箭头（几何共用，颜色走 instanceColor）
    if (arrowSpecs.length > 0) {
      const arrowBatch = new THREE.InstancedMesh(
        new THREE.ConeGeometry(0.14, 0.4, 8),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 }),
        arrowSpecs.length,
      );
      arrowBatch.frustumCulled = false;
      const m4 = new THREE.Matrix4();
      const c = new THREE.Color();
      arrowSpecs.forEach((a, i) => {
        m4.compose(a.pos, a.quat, new THREE.Vector3(1, 1, 1));
        arrowBatch.setMatrixAt(i, m4);
        arrowBatch.setColorAt(i, c.setHex(a.color));
      });
      arrowBatch.instanceMatrix.needsUpdate = true;
      if (arrowBatch.instanceColor) arrowBatch.instanceColor.needsUpdate = true;
      arrowBatch.renderOrder = 2;
      arrowBatch.userData = { type: 'water_arrow_batch', count: arrowSpecs.length };
      group.add(arrowBatch);
    }
  }

  // ─── 罗盘 ────────────────────────────────

  /** 专业罗盘盘面参数：离屏 canvas 边长（二级分辨率：近看高清防文字模糊） */
  private static readonly COMPASS_TEX_LO = 1024;
  private static readonly COMPASS_TEX_HI = 2048;

  /** G62：层数截取（显示最外 N 层，与 2D numLayers 语义一致；缺省全 33 层） */
  private compassCustomLayers(): LuopanLayer[] | undefined {
    const n = this.config.compassLayers;
    if (n == null || !Number.isFinite(n)) return undefined;
    const N = Math.max(1, Math.min(33, Math.round(n)));
    return LUOPAN_33_LAYERS.filter(l => l.id >= 34 - N);
  }

  /** 离屏绘制 33 层专业罗盘到盘面纹理（复用 luopan_canvas_core，外接圆外透明） */
  private paintCompassDial(canvas: HTMLCanvasElement, texSize: number): void {
    const facing = this.config.facing ?? 180;
    const sittingDeg = (facing + 180) % 360;
    canvas.width = texSize;
    canvas.height = texSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    // 逻辑尺寸固定 1024，高分辨率时等比放大（字体/环宽不变，像素密度翻倍）
    const logical = YinTerrain3DEngine.COMPASS_TEX_LO;
    const scale = texSize / logical;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    renderLuopan(ctx, {
      size: logical,
      zoom: 1.6, // 中等缩放：显示核心+内层+中层盘面，24山文字可读
      degree: facing,
      sitting: degreeToMountain(sittingDeg),
      facing: degreeToMountain(facing),
      background: 'transparent',
      layers: this.compassCustomLayers(),
      theme: this.config.compassTheme ?? LUOPAN_THEME_DEFAULT,
    });
  }

  /**
   * 专业 3D 罗盘（阶段1-9）：离屏 canvas 绘 33 层盘面 → CanvasTexture 贴穴位处水平圆盘，
   * 盘面固定北对齐场景 -z，朝向变化仅旋转指针组/重烘纹理，不重建几何；
   * 相机拉近时升二级分辨率重绘防文字模糊（updateCompassLOD）。
   */
  private buildCompass(): void {
    const group = this.layers.get('compass')!;
    this.compassDial = null;
    const { xuePoints, activeXueIndex, facing } = this.config;
    const xue = xuePoints[activeXueIndex];
    if (!xue?.coordinates) return;

    const center = this.latlngToScene(xue.coordinates[0], xue.coordinates[1]);
    const radius = this.terrainWidth * 0.12;

    // 盘面：离屏绘制 → CanvasTexture 贴圆盘（北=画布上方 → rotateX(-90°) 后映射到 -z，即场景北）
    const canvas = document.createElement('canvas');
    this.paintCompassDial(canvas, YinTerrain3DEngine.COMPASS_TEX_LO);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy?.() ?? 1);

    const dialGeo = new THREE.CircleGeometry(radius, 96);
    dialGeo.rotateX(-Math.PI / 2);
    const dialMat = new THREE.MeshBasicMaterial({
      map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      opacity: this.config.compassOpacity ?? 1, // G62：与 2D luopanOpacity 同源
    });
    const dial = new THREE.Mesh(dialGeo, dialMat);
    dial.position.set(center.x, center.y + 0.25, center.z);
    dial.renderOrder = 3;
    dial.scale.setScalar(this.config.compassSizeScale ?? 1); // G62：与 2D luopanSize 同源
    dial.userData = { type: 'compass_dial' };
    group.add(dial);

    // 朝向指针组：箭杆+箭头，绕盘心 y 轴旋转即改朝向（不重建几何）
    const arrow = new THREE.Group();
    const shaftGeo = new THREE.CylinderGeometry(0.03, 0.03, radius * 1.05, 6);
    shaftGeo.rotateX(Math.PI / 2);
    shaftGeo.translate(0, 0, -radius * 0.525); // 沿 -z（北）伸出，旋转前指向 0°
    const shaft = new THREE.Mesh(shaftGeo, new THREE.MeshBasicMaterial({
      color: 0xff4444, transparent: true, opacity: 0.85,
    }));
    arrow.add(shaft);
    const tipGeo = new THREE.ConeGeometry(0.12, 0.4, 8);
    tipGeo.rotateX(-Math.PI / 2);
    tipGeo.translate(0, 0, -radius * 1.1);
    const tip = new THREE.Mesh(tipGeo, new THREE.MeshBasicMaterial({
      color: 0xff4444, transparent: true, opacity: 0.9,
    }));
    arrow.add(tip);
    arrow.position.set(center.x, center.y + 0.32, center.z);
    arrow.scale.setScalar(this.config.compassSizeScale ?? 1); // G62：与 2D luopanSize 同源
    // 场景北= -z；罗盘角度顺时针为正 → 绕 y 轴取负旋转
    arrow.rotation.y = -((facing ?? 180) * Math.PI) / 180;
    arrow.userData = { type: 'compass_arrow' };
    group.add(arrow);

    this.compassDial = { canvas, tex, mesh: dial, arrow, hiRes: false };
  }

  /** 朝向变更（手动修正/重算）：仅旋转指针 + 重烘盘面纹理，不重建几何 */
  setFacing(degree: number): void {
    const normalized = ((degree % 360) + 360) % 360;
    if (Math.abs(normalized - (this.config.facing ?? 180)) < 1e-3) return;
    this.config.facing = normalized;
    if (this.compassDial) {
      this.compassDial.arrow.rotation.y = -(normalized * Math.PI) / 180;
      this.paintCompassDial(
        this.compassDial.canvas,
        this.compassDial.hiRes ? YinTerrain3DEngine.COMPASS_TEX_HI : YinTerrain3DEngine.COMPASS_TEX_LO,
      );
      this.compassDial.tex.needsUpdate = true;
    }
    this.invalidate();
    logger.debug('Yin3D', `罗盘朝向更新 → ${normalized.toFixed(1)}°`);
  }

  /** G62：罗盘参数运行时更新（层数重烘纹理 / 透明度材质 / 尺寸比例缩放，免重建几何） */
  setCompassParams(params: { layers?: number; opacity?: number; sizeScale?: number }): void {
    const { layers, opacity, sizeScale } = params;
    let changed = false;
    if (layers != null && layers !== this.config.compassLayers) { this.config.compassLayers = layers; changed = true; }
    if (opacity != null && opacity !== this.config.compassOpacity) { this.config.compassOpacity = opacity; changed = true; }
    if (sizeScale != null && sizeScale !== this.config.compassSizeScale) { this.config.compassSizeScale = sizeScale; changed = true; }
    if (!changed || !this.compassDial) return;
    if (layers != null) {
      // 层数变化：重烘盘面纹理（沿用当前 LOD 分辨率）
      this.paintCompassDial(
        this.compassDial.canvas,
        this.compassDial.hiRes ? YinTerrain3DEngine.COMPASS_TEX_HI : YinTerrain3DEngine.COMPASS_TEX_LO,
      );
      this.compassDial.tex.needsUpdate = true;
    }
    if (opacity != null) {
      (this.compassDial.mesh.material as THREE.MeshBasicMaterial).opacity = opacity;
    }
    if (sizeScale != null) {
      this.compassDial.mesh.scale.setScalar(sizeScale);
      this.compassDial.arrow.scale.setScalar(sizeScale);
    }
    this.invalidate();
  }

  /** 罗盘二级分辨率：相机近看升 2048 防文字模糊，拉远降回 1024（每 15 帧检查一次） */
  private updateCompassLOD(): void {
    if (!this.compassDial) return;
    const g = this.layers.get('compass');
    if (!g || !g.visible) return;
    this.compassLodTick = (this.compassLodTick + 1) % 15;
    if (this.compassLodTick !== 0) return;
    const dist = this.camera.position.distanceTo(this.compassDial.mesh.position);
    const wantHi = dist < this.terrainWidth * 0.6;
    if (wantHi === this.compassDial.hiRes) return;
    this.compassDial.hiRes = wantHi;
    this.paintCompassDial(
      this.compassDial.canvas,
      wantHi ? YinTerrain3DEngine.COMPASS_TEX_HI : YinTerrain3DEngine.COMPASS_TEX_LO,
    );
    this.compassDial.tex.needsUpdate = true;
  }

  /** 旧版线框罗盘（24山分割线+8方位标签），由 compassClassic 图层开关保留（天然回滚） */
  private buildCompassClassic(): void {
    const group = this.layers.get('compassClassic')!;
    const { xuePoints, activeXueIndex, facing } = this.config;
    const xue = xuePoints[activeXueIndex];
    if (!xue?.coordinates) return;

    const center = this.latlngToScene(xue.coordinates[0], xue.coordinates[1]);
    const radius = this.terrainWidth * 0.12;

    const MOUNTAINS_24 = [
      '壬','子','癸','丑','艮','寅','甲','卯','乙','辰','巽','巳',
      '丙','午','丁','未','坤','申','庚','酉','辛','戌','乾','亥',
    ];

    /**
     * B3820：**24 山分割线合批**（实测 compassClassic 层 25 个 Line 对象 = 24 条分割线 + 1 个外圈）。
     * 分割线只有两种材质（主山向 / 细分），且罗盘线**不参与拾取**（`raycastAt` 无 compassClassic 分支）
     * ⇒ 同类顶点拼进 `LineSegments`，24 条 → 2 条。
     */
    const dividerPos: Record<'major' | 'minor', number[]> = { major: [], minor: [] };
    for (let i = 0; i < 24; i++) {
      const angle = i * 15 * Math.PI / 180;
      const isMajor = i % 3 === 0;
      dividerPos[isMajor ? 'major' : 'minor'].push(
        center.x, center.y + 0.2, center.z,
        center.x + radius * Math.sin(angle),
        center.y + 0.2,
        center.z - radius * Math.cos(angle),
      );

      // 方位名标签（每3个标一个）
      if (isMajor) {
        const idx8 = Math.floor(i / 3);
        const dirs8 = ['北','艮','东','巽','南','坤','西','乾'];
        const label = this.createTextSprite(dirs8[idx8], COLOR.compass);
        const lx = center.x + (radius + 0.8) * Math.sin(angle);
        const lz = center.z - (radius + 0.8) * Math.cos(angle);
        label.position.set(lx, center.y + 0.5, lz);
        label.scale.set(1.2, 0.5, 1);
        group.add(label);
      }
    }

    // B3820：两条 LineSegments 画完 24 山分割线（主 / 次）
    for (const kind of ['major', 'minor'] as const) {
      const arr = dividerPos[kind];
      if (arr.length < 6) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
      const line = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({
        color: kind === 'major' ? COLOR.compass : 0x888888,
        transparent: true,
        opacity: kind === 'major' ? 0.6 : 0.25,
      }));
      line.userData = { type: 'compass_divider_batch', kind, segments: arr.length / 6 };
      group.add(line);
    }

    // 外圈
    const circlePoints: THREE.Vector3[] = [];
    for (let deg = 0; deg <= 360; deg += 5) {
      const rad = deg * Math.PI / 180;
      circlePoints.push(new THREE.Vector3(
        center.x + radius * Math.sin(rad),
        center.y + 0.2,
        center.z - radius * Math.cos(rad),
      ));
    }
    const circleGeo = new THREE.BufferGeometry().setFromPoints(circlePoints);
    const circleMat = new THREE.LineBasicMaterial({ color: COLOR.compass, transparent: true, opacity: 0.5 });
    group.add(new THREE.Line(circleGeo, circleMat));

    // 朝向指示箭头
    if (facing != null) {
      const arrowAngle = facing * Math.PI / 180;
      const arrowLen = radius * 1.1;
      const arrowGeo = new THREE.ConeGeometry(0.2, 0.6, 6);
      const arrowMat = new THREE.MeshBasicMaterial({ color: 0xff4444, transparent: true, opacity: 0.8 });
      const arrow = new THREE.Mesh(arrowGeo, arrowMat);
      arrow.position.set(
        center.x + arrowLen * Math.sin(arrowAngle),
        center.y + 0.6,
        center.z - arrowLen * Math.cos(arrowAngle),
      );
      group.add(arrow);
    }
  }

  // ─── 龙气粒子 ────────────────────────────

  private buildQiParticles(): void {
    const group = this.layers.get('qiParticles')!;
    if (this.qiPaths.length === 0) return;

    // B1228 粒子密度形法调制（此前每条脉固定 60 粒等距撒放，密度与规则无关）：
    // ① 长度权重：弧长长的脉气行更盛（干龙长远）；
    // ② 脉级权重：主脉 1.0 / 支脉 0.55（气随脉级递减）；
    // ③ 转折加密：局部转角大处（过峡/束咽/转向）气聚驻留 → 粒子按「1+3×转角率」权重 CDF 非均匀撒放。
    // 总规模与旧实现一致（60×脉数），只重分配不增量，防性能回退。
    const perPathBudget = 60;
    const totalParticlesBudget = this.qiPaths.length * perPathBudget;

    // 逐路径权重与转角权重表
    const lenWeights: number[] = [];
    const turnWeights: Float32Array[] = [];
    for (let pi = 0; pi < this.qiPaths.length; pi++) {
      const path = this.qiPaths[pi];
      const meta = this.qiPathMeta[pi];
      lenWeights.push((meta?.curveLength ?? 1) * (meta?.level === 'main' ? 1.0 : 0.55));
      const n = path.length;
      const tw = new Float32Array(n);
      for (let j = 0; j < n; j++) {
        if (j === 0 || j === n - 1) { tw[j] = 1; continue; }
        const dx1 = path[j].x - path[j - 1].x, dz1 = path[j].z - path[j - 1].z;
        const dx2 = path[j + 1].x - path[j].x, dz2 = path[j + 1].z - path[j].z;
        const l1 = Math.hypot(dx1, dz1), l2 = Math.hypot(dx2, dz2);
        if (l1 < 1e-6 || l2 < 1e-6) { tw[j] = 1; continue; }
        const cosA = (dx1 * dx2 + dz1 * dz2) / (l1 * l2);
        const theta = Math.acos(Math.max(-1, Math.min(1, cosA))); // 0..π
        tw[j] = 1 + 3 * (theta / Math.PI); // 转向越大权重越高（气聚转折）
      }
      turnWeights.push(tw);
    }
    const sumW = lenWeights.reduce((a, b) => a + b, 0) || 1;
    // 配额分配（每脉保底 12 粒）
    this.qiPathCounts = lenWeights.map(w => Math.max(12, Math.round(totalParticlesBudget * w / sumW)));
    this.qiPathOffsets = [];
    let acc = 0;
    for (const c of this.qiPathCounts) { this.qiPathOffsets.push(acc); acc += c; }
    const totalParticles = acc;

    const positions = new Float32Array(totalParticles * 3);
    const colors = new Float32Array(totalParticles * 3);
    const progress = new Float32Array(totalParticles);

    let pIdx = 0;
    for (let pi = 0; pi < this.qiPaths.length; pi++) {
      const path = this.qiPaths[pi];
      const tw = turnWeights[pi];
      const quota = this.qiPathCounts[pi];
      // 转角权重 CDF → 非均匀采样 t（转折/过峡处加密）
      const cdf = new Float32Array(tw.length);
      let csum = 0;
      for (let j = 0; j < tw.length; j++) { csum += tw[j]; cdf[j] = csum; }
      const totalW = csum || 1;
      for (let j = 0; j < quota; j++) {
        // 均匀 [0,1) 反演 CDF → 按权重取 t（确定性：均匀分位采样防随机抖动）
        const target = ((j + 0.5) / quota) * totalW;
        let lo = 0, hi = cdf.length - 1;
        while (lo < hi) { const mid = (lo + hi) >> 1; if (cdf[mid] < target) lo = mid + 1; else hi = mid; }
        const t = lo / (path.length - 1);
        const pt = path[lo];
        positions[pIdx * 3] = pt.x;
        positions[pIdx * 3 + 1] = pt.y + 0.3;
        positions[pIdx * 3 + 2] = pt.z;
        // 颜色：金→红渐变
        const c = new THREE.Color().setHSL(0.08 - t * 0.05, 0.9, 0.6);
        colors[pIdx * 3] = c.r;
        colors[pIdx * 3 + 1] = c.g;
        colors[pIdx * 3 + 2] = c.b;
        progress[pIdx] = t;
        pIdx++;
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.12,
      vertexColors: true,
      transparent: true,
      opacity: 0.7,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.qiParticles = new THREE.Points(geo, mat);
    this.qiPositions = positions;
    this.qiProgress = progress;
    group.add(this.qiParticles);
  }

  // ─── P1 地标增强：祖山链/案朝山/明堂/水口 ───


  /**
   * B4027 — 浮层咨询标注（advisory-only）。
   *
   * 三类标记，全部**只摆点不判断**：
   * - `waterConfluence`：水交则龙止的结穴候选（青色八面体 + 序号标签）；
   * - `twoWatersRidge`：两水夹一脊的脊线（绿色细管，最多 3 条）；
   * - `flatlandMound`：平中一突的微隆（琥珀色小立柱，按 prominence 调高）。
   *
   * 计数进 `layerCounters`（`advisoryMarksDrawn` / `advisoryMarksInput`），
   * 这样「算出来了但 3D 没画」能被自证面发现（B3803 判据：输入 > 0 而产出 = 0 ⇒ 报）。
   */
  private buildAdvisoryMarks(): void {
    const cfg = this.config.advisoryMarks;
    const group = this.layers.get('landmarks')!;
    const wc = Array.isArray(cfg?.waterConfluence) ? cfg!.waterConfluence! : [];
    const tw = Array.isArray(cfg?.twoWatersRidge) ? cfg!.twoWatersRidge! : [];
    const fm = Array.isArray(cfg?.flatlandMound) ? cfg!.flatlandMound! : [];
    /**
     * 计数口径（B4027 实测后修正）：**input 只记"打算画的数量"（已按渲染上限截断）**，
     * 被上限裁掉的单独记 `advisoryMarksTruncated`，坐标非法跳过的记 `advisoryMarksSkipped`。
     * 否则 input 永远大于 drawn，读者会以为"丢了几个"（B3798/B3811 同族：输入/产出必须配平）。
     *
     * 上限（避免 3D 堆叠）：水交 8 点 / 夹脊 3 条 / 平中一突 8 个。
     */
    const WC_MAX = 8, TW_MAX = 3, FM_MAX = 8;
    const wcTake = Math.min(wc.length, WC_MAX);
    const twTake = Math.min(tw.length, TW_MAX);
    const fmTake = Math.min(fm.length, FM_MAX);
    this.layerCounters.advisoryMarksInput = wcTake + twTake + fmTake;
    this.layerCounters.advisoryMarksTruncated = (wc.length - wcTake) + (tw.length - twTake) + (fm.length - fmTake);
    let drawn = 0;

    // ① 水交则龙止（最多 8 个点，避免 3D 里堆成一片）
    for (let i = 0; i < wcTake; i += 1) {
      const p = wc[i]?.position;
      if (!Array.isArray(p) || p.length !== 2) continue;
      const pos = this.latlngToScene(p[0], p[1], 1.2);
      const geo = new THREE.OctahedronGeometry(0.9, 0);
      const mat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(pos);
      mesh.userData = { type: 'advisory_water_confluence', index: i, score: wc[i]?.score };
      group.add(mesh);
      drawn += 1;
    }

    // ② 两水夹一脊（最多 3 条脊线）
    for (let i = 0; i < twTake; i += 1) {
      const path = tw[i];
      if (!Array.isArray(path) || path.length < 2) continue;
      const pts = path
        .filter((q) => Array.isArray(q) && q.length === 2)
        .map((q) => this.latlngToScene(q[0], q[1], 1.0));
      if (pts.length < 2) continue;
      const curve = new THREE.CatmullRomCurve3(pts);
      const geo = new THREE.TubeGeometry(curve, Math.min(64, pts.length * 4), 0.35, 5, false);
      const mat = new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.7 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.userData = { type: 'advisory_two_waters_ridge', index: i };
      group.add(mesh);
      drawn += 1;
    }

    // ③ 平中一突（最多 8 个，柱高按 prominence 收口）
    for (let i = 0; i < fmTake; i += 1) {
      const p = fm[i]?.position;
      if (!Array.isArray(p) || p.length !== 2) continue;
      const prom = Number(fm[i]?.prominence ?? 0);
      const h = Math.max(0.8, Math.min(4, prom * 0.8));
      const pos = this.latlngToScene(p[0], p[1], 0);
      const geo = new THREE.CylinderGeometry(0.5, 0.7, h, 6);
      const mat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.8 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(pos);
      mesh.position.y += h / 2;
      mesh.userData = { type: 'advisory_flatland_mound', index: i, prominence: prom };
      group.add(mesh);
      drawn += 1;
    }

    this.layerCounters.advisoryMarksDrawn = drawn;
    // 配平：input = drawn + skipped（skipped = 坐标非法/路径点数不足）
    this.layerCounters.advisoryMarksSkipped = Math.max(0, (this.layerCounters.advisoryMarksInput ?? 0) - drawn);
  }

  private buildLandmarks(): void {
    // B4027：浮层咨询标注（4 个古籍判据在 3D 里的可见化；advisory-only，不参与评分）
    this.buildAdvisoryMarks();
    const group = this.layers.get('landmarks')!;
    const { ancestorChain, tableMountain, facingMountain, leShan, guiShan, qinXing, mountainLayers, mountainLayersBasis, mingTangCenter, mingTangArea, waterGate, xuePoints, activeXueIndex, facing } = this.config;

    // B3804：地标层"输入 / 画出"成对计数（对象数 > 0 也可能是"只有一半画出来"）
    {
      const chainIn = Array.isArray(ancestorChain) ? ancestorChain.filter((n) => n?.position).length : 0;
      const marksIn = [tableMountain, facingMountain, leShan, guiShan, qinXing, mingTangCenter, waterGate]
        .filter((x) => !!x).length;
      this.layerCounters.landmarksInputs = chainIn + marksIn;
    }

    // 1. 祖山链标记（祖山/少祖山/父山：旗帜柱 + 标签）
    const chainColors: Record<string, number> = { '祖山': 0x9333ea, '少祖山': 0xc084fc, '父山': 0xf0abfc };
    // B1826：updateTerrain Object.assign 可将 undefined 传入（details.ancestorChain
    // 为空时 YinMapView 透传 undefined），for..of undefined 崩 → 整个 3D 场景挂。
    const chainList = Array.isArray(ancestorChain) ? ancestorChain : [];
    for (const node of chainList) {
      if (!node?.position) continue;
      const pos = this.latlngToScene(node.position.lat, node.position.lng);
      const color = chainColors[node.type] ?? 0x9333ea;

      // 旗杆
      const poleH = 2.2;
      const poleGeo = new THREE.CylinderGeometry(0.04, 0.04, poleH, 6);
      const poleMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.4, metalness: 0.6 });
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.set(pos.x, pos.y + poleH / 2, pos.z);
      pole.userData = { type: 'ancestor_pole', nodeType: node.type }; // B3821：先能命名，才能统计
      group.add(pole);

      // 三角旗帜
      const flagShape = new THREE.Shape();
      flagShape.moveTo(0, 0);
      flagShape.lineTo(0.9, -0.22);
      flagShape.lineTo(0, -0.44);
      flagShape.closePath();
      const flagGeo = new THREE.ShapeGeometry(flagShape);
      const flagMat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.9 });
      const flag = new THREE.Mesh(flagGeo, flagMat);
      flag.position.set(pos.x, pos.y + poleH, pos.z);
      flag.userData = { type: 'ancestor_flag' };
      group.add(flag);

      // 山峰发光圆环（底座）
      const haloGeo = new THREE.RingGeometry(0.4, 0.7, 24);
      const haloMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.3, side: THREE.DoubleSide });
      const halo = new THREE.Mesh(haloGeo, haloMat);
      halo.rotation.x = -Math.PI / 2;
      halo.position.set(pos.x, pos.y + 0.06, pos.z);
      halo.userData = { type: 'ancestor_halo', nodeType: node.type };
      group.add(halo);

      const label = this.createTextSprite(`${node.type}\n${Math.round(node.elevation)}m`, color);
      label.position.set(pos.x, pos.y + poleH + 0.7, pos.z);
      label.scale.set(2.2, 0.9, 1);
      label.userData = { type: 'ancestor_label', nodeType: node.type }; // B3821
      group.add(label);
      this.labelSprites.push({ sprite: label, priority: 1 });
    }

    // 2. 案山/朝山高亮（发光圆盘 + 标签）
    const highlightMountain = (m: LandmarkMountain | null, name: string, color: number) => {
      if (!m?.position) return;
      const pos = this.latlngToScene(m.position[0], m.position[1]);
      // 脉动双层圆环
      for (const [inner, outer, op] of [[0.5, 0.9, 0.45], [1.0, 1.3, 0.2]] as const) {
        const rGeo = new THREE.RingGeometry(inner, outer, 32);
        const rMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, side: THREE.DoubleSide });
        const r = new THREE.Mesh(rGeo, rMat);
        r.rotation.x = -Math.PI / 2;
        r.position.set(pos.x, pos.y + 0.08, pos.z);
        r.userData = { type: 'mountain_halo' };
        group.add(r);
      }
      // 顶部光柱（提升辨识度）
      const beamGeo = new THREE.CylinderGeometry(0.06, 0.18, 3.0, 8, 1, true);
      const beamMat = new THREE.MeshBasicMaterial({
        color, transparent: true, opacity: 0.25, side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending, depthWrite: false,
      });
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(pos.x, pos.y + 1.5, pos.z);
      beam.userData = { type: 'mountain_beam', name }; // B3821：先能命名，才能统计
      group.add(beam);

      const label = this.createTextSprite(`${name}${m.name ? '\n' + m.name : ''}`, color);
      label.position.set(pos.x, pos.y + 3.4, pos.z);
      label.scale.set(2, 0.8, 1);
      label.userData = { type: 'mountain_label', name }; // B3821
      group.add(label);
      this.labelSprites.push({ sprite: label, priority: 1 });
    };
    highlightMountain(tableMountain, '案山', 0x10b981);
    highlightMountain(facingMountain, '朝山', 0x06b6d4);
    // 乐山/鬼山/禽星（阶段五批3 补齐：与案朝山同机制，不同色区分）
    highlightMountain(leShan, '乐山', 0xa78bfa);
    highlightMountain(guiShan, '鬼山', 0xfbbf24);
    highlightMountain(qinXing, '禽星', 0x38bdf8);
    /**
     * B4735 —— **朝案三档全空时也要有图形**（2D 在 B4730 已经这么做，3D 仍然一片空白）。
     * 在穴场放一枚紫环 + 标签「朝案山：近案/中案/远朝 未检出」，写明扇区与门限由报告 basis 提供。
     */
    if ((mountainLayers ?? []).length === 0 && mountainLayersBasis) {
      const xue = xuePoints?.[activeXueIndex ?? 0] ?? xuePoints?.[0];
      if (xue?.coordinates) {
        const pos = this.latlngToScene(xue.coordinates[0], xue.coordinates[1]);
        const missing = Array.isArray(mountainLayersBasis.missingTypes) && mountainLayersBasis.missingTypes.length
          ? mountainLayersBasis.missingTypes.join('/') : '近案/中案/远朝';
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.5, 0.72, 28),
          new THREE.MeshBasicMaterial({ color: 0x9c27b0, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false }),
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(pos.x, pos.y + 0.12, pos.z);
        ring.userData = { type: 'mountain_layers_unresolved' };
        group.add(ring);
        const label = this.createTextSprite(`朝案山：${missing} 未检出`, 0x9c27b0);
        label.position.set(pos.x, pos.y + 1.7, pos.z);
        label.scale.set(2.3, 0.62, 1);
        label.userData = { type: 'mountain_layers_unresolved_label' };
        group.add(label);
        this.layerCounters.mountainLayersUnresolvedMarks = (this.layerCounters.mountainLayersUnresolvedMarks ?? 0) + 1;
      }
    }

    // 三层山层标注（近/中/远：低饱和单环 + 标签，避免与案朝山抢视觉）
    const layerColors: Record<string, number> = { near: 0xfcd34d, mid: 0xfdba74, far: 0x94a3b8 };
    for (const layer of mountainLayers ?? []) {
      if (!layer?.position) continue;
      const pos = this.latlngToScene(layer.position[0], layer.position[1]);
      const color = layerColors[layer.type] ?? 0x94a3b8;
      const rGeo = new THREE.RingGeometry(0.35, 0.55, 24);
      const rMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.28, side: THREE.DoubleSide });
      const ring = new THREE.Mesh(rGeo, rMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(pos.x, pos.y + 0.07, pos.z);
      ring.userData = { type: 'mountain_layer' };
      group.add(ring);
      const label = this.createTextSprite(`${layer.name}\n${Math.round(layer.distance)}m`, color);
      label.position.set(pos.x, pos.y + 1.6, pos.z);
      label.scale.set(1.7, 0.65, 1);
      label.userData = { type: 'mountain_layer_label', layerType: layer.type }; // B3821
      group.add(label);
      this.labelSprites.push({ sprite: label, priority: 2 });
    }

    // 3. 明堂区域半透明面片（穴前开阔之地）
    const xue = xuePoints[activeXueIndex];
    if (xue?.coordinates) {
      const xuePos = this.latlngToScene(xue.coordinates[0], xue.coordinates[1]);
      let mtPos: THREE.Vector3;
      if (mingTangCenter) {
        mtPos = this.latlngToScene(mingTangCenter[0], mingTangCenter[1]);
      } else {
        // 缺省：穴前朝向方向偏移
        const rad = (facing ?? 180) * Math.PI / 180;
        const d = this.terrainWidth * 0.1;
        mtPos = new THREE.Vector3(xuePos.x + d * Math.sin(rad), xuePos.y, xuePos.z - d * Math.cos(rad));
      }
      // 面积→场景半径（粗略映射，限幅）
      const radiusScene = mingTangArea > 0
        ? Math.min(Math.sqrt(mingTangArea / Math.PI) * this.config.terrainScale, this.terrainWidth * 0.15)
        : this.terrainWidth * 0.08;
      const mtGeo = new THREE.CircleGeometry(Math.max(radiusScene, 0.8), 40);
      const mtMat = new THREE.MeshBasicMaterial({
        color: 0xfbbf24, transparent: true, opacity: 0.16,
        side: THREE.DoubleSide, depthWrite: false,
      });
      const mt = new THREE.Mesh(mtGeo, mtMat);
      mt.rotation.x = -Math.PI / 2;
      mt.position.set(mtPos.x, mtPos.y + 0.1, mtPos.z);
      mt.userData = { type: 'mingtang' };
      group.add(mt);

      // 明堂边缘线
      const edgeGeo = new THREE.RingGeometry(Math.max(radiusScene, 0.8) * 0.97, Math.max(radiusScene, 0.8), 40);
      const edgeMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.5, side: THREE.DoubleSide });
      const edge = new THREE.Mesh(edgeGeo, edgeMat);
      edge.rotation.x = -Math.PI / 2;
      edge.position.set(mtPos.x, mtPos.y + 0.11, mtPos.z);
      edge.userData = { type: 'mingtang_edge' };
      group.add(edge);

      const mtLabel = this.createTextSprite('明堂', 0xfbbf24);
      mtLabel.position.set(mtPos.x, mtPos.y + 0.9, mtPos.z);
      mtLabel.scale.set(1.4, 0.6, 1);
      mtLabel.userData = { type: 'mingtang_label' };
      group.add(mtLabel);
      this.labelSprites.push({ sprite: mtLabel, priority: 2 });

      // 藏风聚水：明堂半透明聚气罩（浅金色圆顶）
      const domeR = Math.max(radiusScene, 0.8);
      const domeGeo = new THREE.SphereGeometry(domeR, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2);
      const domeMat = new THREE.MeshBasicMaterial({
        color: 0xfde68a, transparent: true, opacity: 0.1,
        side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
      });
      const dome = new THREE.Mesh(domeGeo, domeMat);
      dome.position.set(mtPos.x, mtPos.y + 0.1, mtPos.z);
      dome.userData = { type: 'mingtang_dome' };
      group.add(dome);
    }

    // 4. 水口锁定指示器（双环扭结 + 锁/开状态）
    if (waterGate?.position) {
      const pos = this.latlngToScene(waterGate.position[0], waterGate.position[1]);
      const gateColor = waterGate.isLocked ? 0x22c55e : 0xef4444;
      // 交叉双环（象征水口关锁）
      for (const rot of [Math.PI / 4, -Math.PI / 4]) {
        const torGeo = new THREE.TorusGeometry(0.5, 0.06, 8, 24);
        const torMat = new THREE.MeshStandardMaterial({
          color: gateColor, emissive: gateColor, emissiveIntensity: 0.4,
          transparent: true, opacity: 0.85,
        });
        const tor = new THREE.Mesh(torGeo, torMat);
        tor.position.set(pos.x, pos.y + 0.8, pos.z);
        tor.rotation.y = rot;
        tor.userData = { type: 'watergate_ring' };
        group.add(tor);
      }
      const gLabel = this.createTextSprite(
        waterGate.isLocked ? '水口 🔒关锁' : '水口 ⚠未锁', gateColor,
      );
      gLabel.position.set(pos.x, pos.y + 1.9, pos.z);
      gLabel.scale.set(2.4, 0.9, 1);
      gLabel.userData = { type: 'watergate_label', locked: !!waterGate.isLocked };
      group.add(gLabel);
      this.labelSprites.push({ sprite: gLabel, priority: 2 });
    }

    // 5. 寻龙要素（过峡✖/束气●/入首绿线/护砂/帐/唇）——全静态低模，无逐帧动画
    this.buildDragonFeatureMarks(group);

    /**
     * B3821：**兜底命名**——本层里凡是没设 `userData.type` 的对象，统一标成 `landmark_untyped`
     * 并把数量记进 `landmarksUntyped`。
     * 理由：直方图 Top1 长期是 `landmarks Mesh 15`（连"是什么"都说不出来），逐个补名容易再漏；
     * 兜底之后"未命名数"变成一个**会变化的数**：以后谁新加对象忘了命名，这个数会涨，一眼就能看到。
     */
    let untyped = 0;
    group.traverse((o) => {
      const anyO = o as unknown as { userData?: Record<string, unknown>; type?: string; isGroup?: boolean; parent?: { userData?: Record<string, unknown> } };
      if (anyO.isGroup) return;
      if (!anyO.userData) anyO.userData = {};
      if (anyO.userData.type) return;
      // B3822：先向上找最近的有名祖先（深要素的子组如 `deep_marks/出脉`），继承它的 type/section；
      // 找不到才落到 `landmark_untyped`——这样"未命名"只剩真正无归属的对象。
      let cur: typeof anyO | undefined = anyO;
      let inherited: Record<string, unknown> | null = null;
      while (cur && !inherited) {
        const p = cur.parent as typeof anyO | undefined;
        if (!p || p === (group as unknown as typeof anyO)) break;
        if (p.userData?.type) inherited = p.userData;
        cur = p;
      }
      if (inherited) {
        anyO.userData.type = inherited.type;
        if (inherited.section) anyO.userData.section = inherited.section;
        anyO.userData.inherited = true;
      } else {
        anyO.userData.type = 'landmark_untyped';
        untyped += 1;
      }
      anyO.userData.renderType = anyO.type;
    });
    this.layerCounters.landmarksUntyped = untyped;
  }

  /**
   * 寻龙要素标注（对齐 2D TerrainMap 的 7 要素序列，祖山链旗帜已在上方渲染）：
   * 过峡=✖交叉杆、束气=●聚气球、入首=绿色路径线、护砂=半透明锥列、
   * 帐=扇形展开面、唇=穴前明堂前缘弧线。
   * 性能约束：每要素 ≤200 三角形静态 mesh，标签走 labelSprites LOD。
   */
  private buildDragonFeatureMarks(group: THREE.Group): void {
    const df = this.config.dragonFeatures;
    if (!df) return;
    const facing = this.config.facing ?? 180;

    // 过峡：✖ 交叉双杆（龙脉跌断再起处）
    // B1818：gorgeMorphs 形态细分多点多色（对齐 2D TerrainMap MORPH_COLORS），
    // 无细分时回退单点 df.gorge。上限 5 点（与 2D slice(0,5) 同口径）防过载。
    // B1822：每形态点 userData（type:'gorge_morph'，含 morph/elevDiff/waistRatio/desc）
    // + raycastAt 拦截，3D 点击弹出与 2D bindPopup 同源详情（R15-T1.3 desc）。
    const MORPH_COLORS_3D: Record<string, number> = {
      蜂腰: 0xff00ff, 鹤膝: 0xff69b4, 串珠: 0xdda0dd, 崩洪: 0xff4500, 一般: 0xff00ff,
    };
    const gorgeMorphList = (df.gorgeMorphs ?? []).filter(g => g && Array.isArray(g.pos)).slice(0, 5);
    // B1824：第三级回退（对齐 2D TerrainMap 同源口径）——df.gorgeMorphs/df.gorge 皆空时
    // 消费 vein.gorges（dragon_vein detectMultipleGorges 逐脉产出），主脉距穴最近 3/
    // 支脉砂脉最近 1（2D 同收敛），否则 API 无 DEM 上传场景 3D 无过峡标记可点（2D/3D 不同源）。
    let fallbackGorges: Array<{ pos: [number, number]; elevDiff?: number }> = [];
    const activeIdx = this.config.activeXueIndex ?? 0;
    if (gorgeMorphList.length === 0 && !df.gorge) {
      const xue0 = this.config.xuePoints?.[activeIdx]?.coordinates
        ?? (this.config.xuePoints?.[activeIdx] as { position?: [number, number] } | undefined)?.position;
      const perVein = (this.config.dragonVeins ?? [])
        .map(v => {
          const gs = Array.isArray((v as { gorges?: [number, number][] }).gorges)
            ? (v as { gorges?: [number, number][] }).gorges! : [];
          const maxPer = v.level === 'main' ? 3 : 1;
          const sorted = xue0
            ? [...gs].sort((a, b) => this.approxLatLngDistSq(a, xue0) - this.approxLatLngDistSq(b, xue0)).slice(0, maxPer)
            : gs.slice(0, maxPer);
          return sorted;
        })
        .flat();
      fallbackGorges = perVein.slice(0, 5).map(pos => ({ pos }));
    }
    const gorgeFallbackList = fallbackGorges;
    if (gorgeFallbackList.length > 0) {
      for (let gi = 0; gi < gorgeFallbackList.length; gi++) {
        const g = gorgeFallbackList[gi];
        const pos = this.latlngToScene(g.pos[0], g.pos[1]);
        const color = 0xf97316;
        const barMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 });
        for (const rot of [Math.PI / 4, -Math.PI / 4]) {
          const bar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 0.1), barMat);
          bar.position.set(pos.x, pos.y + 0.6, pos.z);
          bar.rotation.z = rot;
          const proxy = new THREE.Mesh(
            new THREE.CylinderGeometry(0.55, 0.55, 1.6, 8),
            new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
          );
          proxy.position.set(pos.x, pos.y + 0.8, pos.z);
          proxy.userData = { type: 'gorge_morph', index: gi, morph: undefined, elevDiff: g.elevDiff, waistRatio: undefined, desc: undefined };
          group.add(proxy);
          bar.userData = proxy.userData;
          group.add(bar);
        }
        const label = this.createTextSprite('过峡', 0xf97316);
        label.position.set(pos.x, pos.y + 1.5, pos.z);
        label.scale.set(1.4, 0.6, 1);
        label.userData = { type: 'feature_label', feature: '过峡' }; // B3822
        group.add(label);
        this.labelSprites.push({ sprite: label, priority: 2 });
      }
    }
    if (gorgeMorphList.length > 0) {
      for (let gi = 0; gi < gorgeMorphList.length; gi++) {
        const g = gorgeMorphList[gi];
        const pos = this.latlngToScene(g.pos[0], g.pos[1]);
        const color = MORPH_COLORS_3D[g.morph] ?? 0xff00ff;
        const barMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 });
        for (const rot of [Math.PI / 4, -Math.PI / 4]) {
          const bar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 0.1), barMat);
          bar.position.set(pos.x, pos.y + 0.6, pos.z);
          bar.rotation.z = rot;
          // B1822：点击拾取载体；B1824 实机复检：0.1 细杆 raycast 命中为 0（101 点网格
          // 全 miss），加透明拾取代理柱（r=0.55 h=1.6）保证实机可点，视觉零变化
          const proxy = new THREE.Mesh(
            new THREE.CylinderGeometry(0.55, 0.55, 1.6, 8),
            new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
          );
          proxy.position.set(pos.x, pos.y + 0.8, pos.z);
          proxy.userData = { type: 'gorge_morph', index: gi, morph: g.morph, elevDiff: g.elevDiff, waistRatio: g.waistRatio, desc: g.desc };
          group.add(proxy);
          bar.userData = proxy.userData;
          group.add(bar);
        }
        const label = this.createTextSprite(`过峡·${g.morph}`, color);
        label.position.set(pos.x, pos.y + 1.5, pos.z);
        label.scale.set(1.6, 0.65, 1);
        label.userData = { type: 'feature_label', feature: '过峡' }; // B3822
        group.add(label);
        this.labelSprites.push({ sprite: label, priority: 2 });
      }
    } else if (df.gorge) {
      const pos = this.latlngToScene(df.gorge[0], df.gorge[1]);
      const barMat = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.9 });
      for (const rot of [Math.PI / 4, -Math.PI / 4]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 0.1), barMat);
        bar.position.set(pos.x, pos.y + 0.6, pos.z);
        bar.rotation.z = rot;
        bar.userData = { type: 'feature_guoxia_bar' }; // B3821
        group.add(bar);
      }
      const label = this.createTextSprite('过峡', 0xf97316);
      label.position.set(pos.x, pos.y + 1.5, pos.z);
      label.scale.set(1.4, 0.6, 1);
      label.userData = { type: 'feature_label', feature: '过峡' }; // B3821
      group.add(label);
      this.labelSprites.push({ sprite: label, priority: 2 });
    }

    // 束气：● 聚气球（龙脉入首前收束处）
    if (df.constriction) {
      const pos = this.latlngToScene(df.constriction[0], df.constriction[1]);
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 12, 8),
        new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x22d3ee, emissiveIntensity: 0.5 }),
      );
      ball.position.set(pos.x, pos.y + 0.4, pos.z);
      ball.userData = { type: 'feature_shuqi_ball' }; // B3821
      group.add(ball);
      const label = this.createTextSprite('束气', 0x22d3ee);
      label.position.set(pos.x, pos.y + 1.2, pos.z);
      label.scale.set(1.4, 0.6, 1);
      label.userData = { type: 'feature_label', feature: '束气' }; // B3821
      group.add(label);
      this.labelSprites.push({ sprite: label, priority: 2 });
    }

    // 入首：穴后入首段路径线（R15-T1.4 按入首五格着色：直#00FF00/横#FFFF00/飞#FF8800/游#FF00FF/回#FFD700；缺省绿色）
    if (df.approach && df.approach.length >= 2) {
      const sub = this.deepMarkSubGroup('入首', group);
      const AP_COLORS_3D: Record<string, number> = { 直入: 0x00ff00, 横入: 0xffff00, 飞入: 0xff8800, 游入: 0xff00ff, 回入: 0xffd700 };
      const apColor = df.approachPattern ? (AP_COLORS_3D[df.approachPattern.pattern] ?? 0x22c55e) : 0x22c55e;
      const pts = df.approach.map(([la, ln]) => this.latlngToScene(la, ln, 0.3));
      const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
      const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: apColor, transparent: true, opacity: 0.95 }));
      sub.add(line);
      const mid = pts[Math.floor(pts.length / 2)];
      const label = this.createTextSprite(df.approachPattern ? `${df.approachPattern.pattern}` : '入首', apColor);
      label.position.set(mid.x, mid.y + 0.9, mid.z);
      label.scale.set(1.4, 0.6, 1);
      sub.add(label);
      this.labelSprites.push({ sprite: label, priority: 2 });
    }

    // 护砂：穴两侧护卫砂体（半透明低模锥列，上限 8 座防过载）
    if (df.fortress && df.fortress.length > 0) {
      const sandMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.35, depthWrite: false });
      let firstPos: THREE.Vector3 | null = null;
      for (const [la, ln] of df.fortress.slice(0, 8)) {
        const pos = this.latlngToScene(la, ln);
        if (!firstPos) firstPos = pos;
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.9, 6), sandMat);
        cone.position.set(pos.x, pos.y + 0.45, pos.z);
        cone.userData = { type: 'feature_husha_cone' }; // B3821：先能命名，才能统计
        group.add(cone);
      }
      if (firstPos) {
        const label = this.createTextSprite('护砂', 0x94a3b8);
        label.position.set(firstPos.x, firstPos.y + 1.7, firstPos.z);
        label.scale.set(1.4, 0.6, 1);
        label.userData = { type: 'feature_label', feature: '护砂' }; // B3821
        group.add(label);
        this.labelSprites.push({ sprite: label, priority: 2 });
      }
    }

    // 帐：少祖山开帐扇形面（120°，扇心朝穴位朝向）
    /**
     * B4717 —— `curtainSpread` 恒空（B4705–B4709 实测 8/8）⇒ 3D 的「帐」从来不画。
     * 用面板同源 `dragonClassification.kaizhang[].position` 画一个**贴地环 + 标签**（最多 3 处），
     * 与 2D 序列「开帐」同源；判据/评分不变（advisory 可视化）。
     */
    // B4718：输入计数（与 kaizhangRings 配对，供自证面判"有输入却 0 画出"）
    this.layerCounters.kaizhangPointsIn = this.config.kaizhangPoints?.length ?? 0;
    if (!df.curtainSpread && (this.config.kaizhangPoints?.length ?? 0) > 0) {
      const grp = this.layers.get('landmarks');
      (this.config.kaizhangPoints ?? []).slice(0, 3).forEach((pt) => {
        if (!grp) return;
        const pos = this.latlngToScene(pt[0], pt[1]);
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.32, 0.42, 24),
          new THREE.MeshBasicMaterial({ color: 0x9370db, transparent: true, opacity: 0.75, side: THREE.DoubleSide }),
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(pos.x, pos.y + 0.15, pos.z);
        ring.userData = { type: 'kaizhang_ring' };
        grp.add(ring);
        const label = this.makeTextSprite('开帐', { color: '#d8b4fe', bg: 'rgba(2,6,23,0.7)', scale: 0.85 });
        if (label) {
          label.position.set(pos.x, pos.y + 0.8, pos.z);
          label.userData = { type: 'kaizhang_label' };
          grp.add(label);
        }
        this.layerCounters.kaizhangRings = (this.layerCounters.kaizhangRings ?? 0) + 1;
      });
    }

    if (df.curtainSpread) {
      const csPos = Array.isArray(df.curtainSpread) ? df.curtainSpread : df.curtainSpread.pos;
      const pos = this.latlngToScene(csPos[0], csPos[1]);
      // 场景 XZ 平面角度换算：几何 θ 经 rotation.x=-π/2 映射为 (cosθ, 0, -sinθ)，θ = 90°-朝向
      const thetaMid = (90 - facing) * Math.PI / 180;
      const fan = new THREE.Mesh(
        new THREE.CircleGeometry(1.6, 16, thetaMid - Math.PI / 3, Math.PI * 2 / 3),
        new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }),
      );
      fan.rotation.x = -Math.PI / 2;
      fan.position.set(pos.x, pos.y + 0.15, pos.z);
      fan.userData = { type: 'feature_zhang_fan' }; // B3821
      group.add(fan);
      const label = this.createTextSprite('帐', 0xa855f7);
      label.position.set(pos.x, pos.y + 1.1, pos.z);
      label.scale.set(1.2, 0.55, 1);
      label.userData = { type: 'feature_label', feature: 'zhang' }; // B3822
      group.add(label);
      this.labelSprites.push({ sprite: label, priority: 2 });
    }

    // 唇：穴前明堂前缘弧线（唇托，沿朝向方向偏出 120° 弧）
    const xueForLip = this.config.xuePoints[this.config.activeXueIndex];
    if (xueForLip?.coordinates) {
      const xp = this.latlngToScene(xueForLip.coordinates[0], xueForLip.coordinates[1]);
      const rad = facing * Math.PI / 180;
      const thetaMid = (90 - facing) * Math.PI / 180;
      const lipR = 1.1;
      const lipGeo = new THREE.RingGeometry(lipR * 0.92, lipR, 24, 1, thetaMid - Math.PI / 3, Math.PI * 2 / 3);
      const lipMat = new THREE.MeshBasicMaterial({ color: 0xfb7185, transparent: true, opacity: 0.75, side: THREE.DoubleSide });
      const lip = new THREE.Mesh(lipGeo, lipMat);
      lip.rotation.x = -Math.PI / 2;
      const lipDist = 0.9;
      lip.position.set(xp.x + Math.sin(rad) * lipDist, xp.y + 0.12, xp.z - Math.cos(rad) * lipDist);
      lip.userData = { type: 'feature_chun_lip' }; // B3821
      group.add(lip);
      const label = this.createTextSprite('唇', 0xfb7185);
      label.userData = { type: 'feature_label', feature: 'chun' }; // B3822
      label.position.set(lip.position.x, lip.position.y + 0.8, lip.position.z);
      label.scale.set(1.2, 0.55, 1);
      group.add(label);
      this.labelSprites.push({ sprite: label, priority: 2 });
    }

    // R15-T1.9：1.4-1.8 寻龙深化要素 3D 等价物（出脉箭头/星峰徽章/龙格色带/三落箭头/七要圆点/水口砂/官鬼禽曜）
    this.buildDragonDeepMarks(group);
  }

  /**
   * R15-T1.9 寻龙深化要素 3D 渲染（对齐 2D renderDragonDeepFeatures，labelSprites LOD）：
   * 出脉三格方向箭头、星峰九星徽章（吉绿/凶红 + 五星色点）、龙之四格主脉色带、
   * 三势三落落脉箭头、龙法七要 7 圆点列、水口砂六类、官鬼禽曜四类。
   * 性能约束：每要素 ≤200 三角形静态 mesh；小标记统一用 6 段球/锥。
   * S13h：每类要素独立子组（key 与 YinToolbar 寻龙深化组同名），setDeepMarkLayers 运行时开关。
   */
  /** S13h：创建寻龙深化要素子组（key 与 YinToolbar 寻龙深化组同名；关=false 时组仍存在仅不可见，
   *  与 2D getGroup 语义一致——setDeepMarkLayers 运行时切换 visible 免重建） */
  private deepMarkSubGroup(key: string, group: THREE.Group): THREE.Group {
    const sub = new THREE.Group();
    // B3822：子组自己带 type/section —— 组内对象靠"继承祖先"被统计，不必逐件命名
    sub.userData = { type: 'deep_marks', section: key };
    sub.visible = this.config.deepMarksLayers[key] !== false;
    group.add(sub);
    this.deepMarkGroups.set(key, sub);
    return sub;
  }
  private buildDragonDeepMarks(group: THREE.Group): void {
    const df = this.config.dragonFeatures;
    if (!df) return;
    const xue = this.config.xuePoints[this.config.activeXueIndex];

    /**
     * B5633 —— **剥换（bohuan）3D 缺口**（四视图矩阵：2D 有、3D 寻龙无）。
     * 数据早已在 `dragonFeatures.bohuan` 里（`detectBohuan` 台阶跌落点），只是 3D 没消费。
     * 画法：贴地圆环 + 「剥换 −Nm」标签（与过峡/深标同机制：不进 labelSprites 就会被按需渲染吃掉字号）。
     */
    const bohuan = (df as unknown as { bohuan?: Array<{ position?: [number, number]; drop?: number; confidence?: number }> }).bohuan;
    if (Array.isArray(bohuan) && bohuan.length > 0) {
      const sub = this.deepMarkSubGroup('剥换', group);
      for (const b of bohuan) {
        if (!b?.position || !Number.isFinite(b.position[0]) || !Number.isFinite(b.position[1])) continue;
        const p = this.latlngToScene(b.position[0], b.position[1]);
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.22, 0.32, 18),
          new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }),
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(p.x, p.y + 0.12, p.z);
        ring.userData = { type: 'deep_marks:剥换' };
        sub.add(ring);
        const lbl = this.createTextSprite(`剥换 −${Math.round(b.drop ?? 0)}m`, 0xc084fc);
        lbl.position.set(p.x, p.y + 1.1, p.z);
        lbl.scale.set(1.9, 0.68, 1);
        lbl.userData = { type: 'deep_marks:剥换' };
        sub.add(lbl);
        this.labelSprites.push({ sprite: lbl, priority: 2 });
      }
      this.layerCounters.bohuanDrawn = bohuan.length;
    }

    /**
     * B4743 —— 3D 出脉"未检出"也要有图形（2D 在 B4732b 已做）：
     * 出脉箭头起点是开帐两翼，`curtainSpread` 恒空时该层完全空白。
     */
    if (!df.curtainSpread && xue?.coordinates) {
      const sub = this.deepMarkSubGroup('出脉', group);
      const pos = this.latlngToScene(xue.coordinates[0], xue.coordinates[1], 0.4);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.28, 0.36, 16),
        new THREE.MeshBasicMaterial({ color: 0x9370db, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(pos.x, pos.y + 0.16, pos.z);
      ring.userData = { type: 'chumai_unresolved' };
      sub.add(ring);
      const label = this.createTextSprite('出脉未检出（无开帐两翼）', 0x9370db);
      label.position.set(pos.x, pos.y + 1.45, pos.z);
      label.scale.set(2.5, 0.58, 1);
      sub.add(label);
      this.labelSprites.push({ sprite: label, priority: 3 });
      this.layerCounters.chumaiUnresolvedMarks = (this.layerCounters.chumaiUnresolvedMarks ?? 0) + 1;
    }

    // 1. 出脉三格：开帐处方向箭头（沿 exitBearing）+ 格名标签（中出/左出/右出）
    if (df.curtainSpread && !Array.isArray(df.curtainSpread)) {
      const sub = this.deepMarkSubGroup('出脉', group);
      const cs = df.curtainSpread;
      const pos = this.latlngToScene(cs.pos[0], cs.pos[1]);
      if (cs.exitBearing != null) {
        const rad = cs.exitBearing * Math.PI / 180;
        // 场景 XZ 映射：θ=90°-方位角，X=cosθ，Z=-sinθ
        const theta = (90 - cs.exitBearing) * Math.PI / 180;
        const arrowLen = 0.9;
        const end = new THREE.Vector3(pos.x + Math.cos(theta) * arrowLen, pos.y + 0.2, pos.z - Math.sin(theta) * arrowLen);
        const dir = end.clone().sub(pos).normalize();
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry(0.09, 0.22, 6),
          new THREE.MeshBasicMaterial({ color: 0x9370db, transparent: true, opacity: 0.95 }),
        );
        cone.position.copy(pos).addScaledVector(dir, arrowLen);
        cone.rotation.x = Math.PI / 2 - Math.asin(dir.y);
        cone.rotation.z = -Math.atan2(dir.x, -dir.z);
        sub.add(cone);
        const label = this.createTextSprite(`出脉·${cs.aspect}`, 0x9370db);
        label.position.set(end.x, end.y + 0.55, end.z);
        label.scale.set(1.6, 0.65, 1);
        sub.add(label);
        this.labelSprites.push({ sprite: label, priority: 2 });
      } else {
        const label = this.createTextSprite(`出脉·${cs.aspect}`, 0x9370db);
        label.position.set(pos.x, pos.y + 1.4, pos.z);
        label.scale.set(1.6, 0.65, 1);
        sub.add(label);
        this.labelSprites.push({ sprite: label, priority: 2 });
      }
    }

    // 2. 星峰九星徽章：祖山/少祖山/父山/朝山/案山 五角色（吉星绿框球 + 五星色点，popup 由 2D 承担）
    const subXing = this.deepMarkSubGroup('星峰', group);
    const WX_COLORS_3D: Record<string, number> = { 金: 0xe8c4a0, 木: 0x4caf50, 水: 0x2196f3, 火: 0xf44336, 土: 0xa1887f };
    for (const pk of df.starPeaks ?? []) {
      const pos = this.latlngToScene(pk.pos[0], pk.pos[1]);
      const starMat = new THREE.MeshBasicMaterial({
        color: pk.auspicious ? 0x22c55e : 0xef4444,
        transparent: true, opacity: 0.85, depthWrite: false,
      });
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), starMat);
      ball.position.set(pos.x, pos.y + 0.9, pos.z);
      subXing.add(ball);
      const wxColor = WX_COLORS_3D[pk.wuxing] ?? 0x888888;
      const dot = new THREE.Mesh(
        new THREE.SphereGeometry(0.07, 6, 4),
        new THREE.MeshBasicMaterial({ color: wxColor }),
      );
      dot.position.set(pos.x + 0.3, pos.y + 0.9, pos.z);
      subXing.add(dot);
      const label = this.createTextSprite(`${pk.peakType}·${pk.star}`, pk.auspicious ? 0x22c55e : 0xef4444);
      label.position.set(pos.x, pos.y + 1.7, pos.z);
      label.scale.set(1.9, 0.7, 1);
      subXing.add(label);
      this.labelSprites.push({ sprite: label, priority: 2 });
    }

    // 3. 龙之四格：主脉中段半透明色带（按格色，梧桐/芍药/蒹葭/杨柳）
    if (df.dragonPattern) {
      const sub = this.deepMarkSubGroup('龙格', group);
      const DP_COLORS_3D: Record<string, number> = { 梧桐: 0x22c55e, 芍药: 0xec4899, 蒹葭: 0xa16207, 杨柳: 0xeab308 };
      const mainPath = (this.config.dragonVeins ?? []).find(v => v.level === 'main' && v.path.length > 1)?.path;
      if (mainPath && mainPath.length > 1) {
        const mid = mainPath[Math.floor(mainPath.length / 2)];
        const pos = this.latlngToScene(mid[0], mid[1], 0.4);
        const color = DP_COLORS_3D[df.dragonPattern.pattern] ?? 0x22c55e;
        const band = new THREE.Mesh(
          new THREE.CylinderGeometry(0.35, 0.35, 0.12, 10),
          new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5, depthWrite: false }),
        );
        band.position.set(pos.x, pos.y + 0.35, pos.z);
        sub.add(band);
        const label = this.createTextSprite(`龙格·${df.dragonPattern.pattern}`, color);
        label.position.set(pos.x, pos.y + 1.1, pos.z);
        label.scale.set(1.8, 0.7, 1);
        sub.add(label);
        this.labelSprites.push({ sprite: label, priority: 2 });
      }
    }

    /**
     * B4734 —— **3D 同族收口**：2D 已在 B4731 给"龙格未定"画标记，3D 仍是"判据不成立就什么都不画"。
     * 未定时在主脉中点放一枚灰环 + 标签，popup 语义由标签承载（判据：沿主脉检出左右枝脚 ≥2）。
     */
    if (!df.dragonPattern) {
      const mainPath = (this.config.dragonVeins ?? []).find(v => v.level === 'main' && v.path.length > 1)?.path;
      if (mainPath && mainPath.length > 1) {
        const sub = this.deepMarkSubGroup('龙格', group);
        const mid = mainPath[Math.floor(mainPath.length / 2)];
        const pos = this.latlngToScene(mid[0], mid[1], 0.4);
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.32, 0.44, 20),
          new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(pos.x, pos.y + 0.3, pos.z);
        ring.userData.type = 'longge_unresolved';
        sub.add(ring);
        const label = this.createTextSprite('龙格·未定（枝脚样本不足）', 0x94a3b8);
        label.position.set(pos.x, pos.y + 1.0, pos.z);
        label.scale.set(2.4, 0.62, 1);
        sub.add(label);
        this.labelSprites.push({ sprite: label, priority: 3 });
        this.layerCounters.longgeUnresolvedMarks = (this.layerCounters.longgeUnresolvedMarks ?? 0) + 1;
      }
    }

    // 4. 三势三落：穴位前落脉箭头（中落绿/左落蓝/右落橙）+ 标签
    if (df.sanShiSanLuo && xue?.coordinates) {
      const sub = this.deepMarkSubGroup('三落', group);
      const LUO_COLORS_3D: Record<string, number> = { 中落: 0x22c55e, 左落: 0x3b82f6, 右落: 0xf59e0b };
      const color = LUO_COLORS_3D[df.sanShiSanLuo.sanLuo] ?? 0x22c55e;
      const ap = df.approach;
      if (ap && ap.length > 1) {
        const a0 = ap[ap.length - 2];
        const a1 = ap[ap.length - 1];
        const p0 = this.latlngToScene(a0[0], a0[1]);
        const p1 = this.latlngToScene(a1[0], a1[1]);
        const dir = p1.clone().sub(p0).normalize();
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry(0.1, 0.24, 6),
          new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 }),
        );
        const tip = p1.clone().addScaledVector(dir, 0.35);
        cone.position.copy(tip);
        cone.lookAt(tip.clone().add(dir));
        sub.add(cone);
        const label = this.createTextSprite(df.sanShiSanLuo.sanLuo, color);
        label.position.set(tip.x, tip.y + 0.6, tip.z);
        label.scale.set(1.4, 0.6, 1);
        sub.add(label);
        this.labelSprites.push({ sprite: label, priority: 2 });
      }
    }

    // 5. 龙法七要：结穴旁 7 小圆点列（绿=得/红=失，hover 依据由 2D popup 承担）
    if (df.sevenEssentials && xue?.coordinates) {
      const sub = this.deepMarkSubGroup('七要', group);
      const base = this.latlngToScene(xue.coordinates[0] + 0.0012, xue.coordinates[1] + 0.0022);
      df.sevenEssentials.items.forEach((it, idx) => {
        const dot = new THREE.Mesh(
          new THREE.SphereGeometry(0.07, 6, 4),
          new THREE.MeshBasicMaterial({ color: it.ok ? 0x4caf50 : 0xf44336, depthWrite: false }),
        );
        dot.position.set(base.x + 0.5, base.y + 0.35 + idx * 0.16, base.z);
        sub.add(dot);
      });
      const seLabel = this.createTextSprite(
        `七要 ${df.sevenEssentials.passedCount}/${df.sevenEssentials.total}${df.sevenEssentials.passed ? ' 得' : ' 失'}`,
        df.sevenEssentials.passed ? 0x4caf50 : 0xf44336,
      );
      seLabel.position.set(base.x + 0.5, base.y + 1.6, base.z);
      seLabel.scale.set(1.8, 0.7, 1);
      sub.add(seLabel);
      this.labelSprites.push({ sprite: seLabel, priority: 2 });
    }

    // 6. 水口砂六类（罗星/罗城/华表/北辰/捍门/鱼袋）彩色圆点 + 类名标签
    const subSand = this.deepMarkSubGroup('水口砂', group);
    const SAND_COLORS_3D: Record<string, number> = {
      '罗星': 0x00bfff, '罗城': 0x87ceeb, '华表': 0x4169e1, '北辰': 0x000080, '捍门': 0x4682b4, '鱼袋': 0x5f9ea0,
    };
    for (const s of df.waterMouthSands ?? []) {
      const pos = this.latlngToScene(s.pos[0], s.pos[1]);
      const color = SAND_COLORS_3D[s.type] ?? 0x00bfff;
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(0.13, 6, 5),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 }),
      );
      ball.position.set(pos.x, pos.y + 0.55, pos.z);
      subSand.add(ball);
      const label = this.createTextSprite(s.type, color);
      label.position.set(pos.x, pos.y + 1.15, pos.z);
      label.scale.set(1.3, 0.55, 1);
      subSand.add(label);
      this.labelSprites.push({ sprite: label, priority: 2 });
    }

    /**
     * B4738 —— 3D 官鬼禽曜"未检出"也要有图形（2D 在 B4732 已做）。
     */
    if ((df.guanGuiQinYao ?? []).length === 0 && xue?.coordinates) {
      const sub = this.deepMarkSubGroup('官鬼禽曜', group);
      const pos = this.latlngToScene(xue.coordinates[0], xue.coordinates[1], 0.4);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.4, 0.52, 18),
        new THREE.MeshBasicMaterial({ color: 0xc71585, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(pos.x, pos.y + 0.18, pos.z);
      ring.userData = { type: 'guangui_unresolved' };
      sub.add(ring);
      const label = this.createTextSprite('官鬼禽曜未检出', 0xc71585);
      label.position.set(pos.x, pos.y + 1.3, pos.z);
      label.scale.set(2.0, 0.58, 1);
      sub.add(label);
      this.labelSprites.push({ sprite: label, priority: 3 });
      this.layerCounters.guanguiUnresolvedMarks = (this.layerCounters.guanguiUnresolvedMarks ?? 0) + 1;
    }

    // 7. 官鬼禽曜四类（官星/鬼星/禽星/曜星）彩色圆点 + 类名标签
    const subGG = this.deepMarkSubGroup('官鬼禽曜', group);
    const GUIGUAN_COLORS_3D: Record<string, number> = { '官星': 0xffb6c1, '鬼星': 0xc71585, '禽星': 0x20b2aa, '曜星': 0xff69b4 };
    for (const g of df.guanGuiQinYao ?? []) {
      const pos = this.latlngToScene(g.pos[0], g.pos[1]);
      const color = GUIGUAN_COLORS_3D[g.kind] ?? 0xff69b4;
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(0.12, 6, 5),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 }),
      );
      ball.position.set(pos.x, pos.y + 0.5, pos.z);
      subGG.add(ball);
      const label = this.createTextSprite(g.kind, color);
      label.position.set(pos.x, pos.y + 1.1, pos.z);
      label.scale.set(1.3, 0.55, 1);
      subGG.add(label);
      this.labelSprites.push({ sprite: label, priority: 2 });
    }
  }

  // ─── A2 气场可视化：穴位能量场热力面 + 同心扩散环 ───

  /**
   * 气场强度场：以各穴位为源的高斯叠加能量场，
   * 投影到贴地半透明网格（顶点着色 紫→蓝→青→金），
   * 另加活跃穴位同心扩散环动画（气场往外辐射）。
   */
  private buildQiField(): void {
    const group = this.layers.get('qiField')!;
    const { xuePoints, activeXueIndex } = this.config;
    if (xuePoints.length === 0) return;

    // 穴位场源（场强 = 评分，衰减半径随地形尺度）
    const sources: { pos: THREE.Vector3; strength: number }[] = [];
    for (const pt of xuePoints) {
      if (!pt.coordinates) continue;
      sources.push({
        pos: this.latlngToScene(pt.coordinates[0], pt.coordinates[1]),
        strength: (pt.score || 50) / 100,
      });
    }
    if (sources.length === 0) return;

    const sigma = this.terrainWidth * 0.12; // 高斯衰减半径
    const seg = 96;
    const geo = new THREE.PlaneGeometry(this.terrainWidth, this.terrainDepth, seg, seg);
    geo.rotateX(-Math.PI / 2);
    const positions = geo.attributes.position;
    const colors = new Float32Array(positions.count * 3);

    for (let i = 0; i < positions.count; i++) {
      const wx = positions.getX(i) + this.terrainWidth / 2;
      const wz = positions.getZ(i) + this.terrainDepth / 2;
      // 高斯叠加
      let energy = 0;
      for (const s of sources) {
        const dx = wx - s.pos.x, dz = wz - s.pos.z;
        energy += s.strength * Math.exp(-(dx * dx + dz * dz) / (2 * sigma * sigma));
      }
      energy = Math.min(energy, 1);
      // 色带：低→紫蓝，中→青绿，高→金黄
      const col = new THREE.Color().setHSL(0.72 - energy * 0.58, 0.85, 0.35 + energy * 0.3);
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
      // 贴地：采样地形高度 + 抬升
      positions.setY(i, this.sampleTerrainY(wx, wz) + 0.22);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, opacity: 0.38,
      depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    this.qiFieldMesh = new THREE.Mesh(geo, mat);
    this.qiFieldMesh.position.set(this.terrainWidth / 2, 0, this.terrainDepth / 2);
    this.qiFieldMesh.userData = { type: 'qi_field' };
    group.add(this.qiFieldMesh);

    // 活跃穴位同心扩散环（3 层，动画中循环向外扩散）
    this.qiFieldRings = [];
    const active = xuePoints[activeXueIndex];
    if (active?.coordinates) {
      const c = this.latlngToScene(active.coordinates[0], active.coordinates[1]);
      for (let k = 0; k < 3; k++) {
        const rGeo = new THREE.RingGeometry(0.6, 0.72, 40);
        const rMat = new THREE.MeshBasicMaterial({
          color: 0xfbbf24, transparent: true, opacity: 0.5,
          side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
        });
        const ring = new THREE.Mesh(rGeo, rMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(c.x, c.y + 0.25, c.z);
        ring.userData = { type: 'qi_ring', phase: k / 3 };
        group.add(ring);
        this.qiFieldRings.push(ring);
      }
    }
    logger.debug('Yin3D', `气场图层构建完成: 场源${sources.length}个`);
  }

  // ─── 穴场吉凶热力贴图（1c：xueHeatmap 落图） ───

  /** 热力色带：t∈[0,1] 蓝→青→绿→黄→红 */
  private heatColor(t: number): [number, number, number] {
    const stops: [number, [number, number, number]][] = [
      [0.0, [37, 99, 235]], [0.25, [34, 211, 238]], [0.5, [34, 197, 94]],
      [0.75, [250, 204, 21]], [1.0, [239, 68, 68]],
    ];
    for (let i = 1; i < stops.length; i++) {
      if (t <= stops[i][0]) {
        const [t0, c0] = stops[i - 1];
        const [t1, c1] = stops[i];
        const k = (t - t0) / Math.max(1e-6, t1 - t0);
        return [
          Math.round(c0[0] + (c1[0] - c0[0]) * k),
          Math.round(c0[1] + (c1[1] - c0[1]) * k),
          Math.round(c0[2] + (c1[2] - c0[2]) * k),
        ];
      }
    }
    return stops[stops.length - 1][1];
  }

  /**
   * 穴场吉凶热力网格 → Canvas 色带纹理贴地叠加
   * grid 行主序 row0=北侧，与 Canvas 图像坐标一致可直接绘制；NaN 透明。
   */
  private buildXueHeatmapOverlay(): void {
    const group = this.layers.get('xueHeatmap')!;
    const hm = this.config.xueHeatmap;
    if (!hm || !hm.grid || hm.validCount <= 0 || hm.cols < 2 || hm.rows < 2) return;

    const { grid, cols, rows, bounds, min, max } = hm;
    const canvas = document.createElement('canvas');
    canvas.width = cols;
    canvas.height = rows;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const img = ctx.createImageData(cols, rows);
    const range = Math.max(1e-6, max - min);
    for (let i = 0; i < grid.length && i < cols * rows; i++) {
      const v = grid[i];
      const o = i * 4;
      if (isNaN(v)) { img.data[o + 3] = 0; continue; }
      const t = Math.max(0, Math.min(1, (v - min) / range));
      const c = this.heatColor(t);
      img.data[o] = c[0];
      img.data[o + 1] = c[1];
      img.data[o + 2] = c[2];
      img.data[o + 3] = Math.round(80 + t * 120); // 吉处更醒目
    }
    ctx.putImageData(img, 0, 0);

    const tex = new THREE.CanvasTexture(canvas);
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.colorSpace = THREE.SRGBColorSpace;

    // 贴地网格：按 bounds 范围放置（geoToScene 统一映射），顶点采样地形高度 +0.18 悬浮
    const { dem, terrainScale } = this.config;
    const pNW = geoToScene(bounds[3], bounds[0], dem.bbox, terrainScale);
    const pSE = geoToScene(bounds[1], bounds[2], dem.bbox, terrainScale);
    const w = pSE.x - pNW.x;
    const d = pSE.z - pNW.z;
    if (w <= 1e-6 || d <= 1e-6) return;
    const cx = (pNW.x + pSE.x) / 2;
    const cz = (pNW.z + pSE.z) / 2;

    const seg = 96;
    const geo = new THREE.PlaneGeometry(w, d, seg, seg);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const wx = cx + pos.getX(i);
      const wz = cz + pos.getZ(i);
      pos.setY(i, this.sampleTerrainY(wx, wz) + 0.18);
    }
    pos.needsUpdate = true;

    const mat = new THREE.MeshBasicMaterial({
      map: tex, transparent: true, opacity: 0.85,
      depthWrite: false, side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(cx, 0, cz);
    mesh.renderOrder = 2;
    mesh.userData = { type: 'xue_heatmap' };
    group.add(mesh);
    logger.debug('Yin3D', `穴场热力贴图构建完成: ${cols}×${rows} 有效${hm.validCount}点`);
  }

  // ─── B1191：径流汇流热力贴地色带（汇水强度 + 洼地阻挡点） ───

  /** 汇流热力色带：t∈[0,1] 浅蓝→青蓝→深蓝（水色系，与穴场吉凶彩虹带区分） */
  private runoffColor(t: number): [number, number, number] {
    const stops: [number, [number, number, number]][] = [
      [0.0, [125, 211, 252]], [0.35, [56, 189, 248]],
      [0.7, [2, 132, 199]], [1.0, [12, 74, 110]],
    ];
    for (let i = 1; i < stops.length; i++) {
      if (t <= stops[i][0]) {
        const [t0, c0] = stops[i - 1];
        const [t1, c1] = stops[i];
        const k = (t - t0) / Math.max(1e-6, t1 - t0);
        return [
          Math.round(c0[0] + (c1[0] - c0[0]) * k),
          Math.round(c0[1] + (c1[1] - c0[1]) * k),
          Math.round(c0[2] + (c1[2] - c0[2]) * k),
        ];
      }
    }
    return stops[stops.length - 1][1];
  }

  /**
   * 径流汇流热力贴地叠加（B1191）。
   * 数据源：config.hydrologyFlow.cellAreaM2（D8 汇水面积，模拟降雨汇流产出）——
   *   对数归一化后逐格上色：颜色越深汇流越强（水流汇聚通道一目了然）；
   * 阻挡标注：config.depressions.basinIdOf 内的洼地格以橙红色覆盖（水流被地形拦阻、
   *   落雨后积聚处），供「地势解决水流问题」的选址判读。
   * 诚实化：简化模型（B1025 理性公式 + D8），非水文实测；仅供相对比较。
   */
  private buildRunoffHeatmapOverlay(): void {
    const group = this.layers.get('runoffHeatmap')!;
    const flow = this.config.hydrologyFlow as unknown as
      { cellAreaM2?: Float32Array } | null;
    const dep = this.config.depressions as unknown as
      { basinIdOf?: Int32Array } | null;
    if (!flow?.cellAreaM2?.length) return;
    const { dem, terrainScale } = this.config;
    const { width, height } = dem;
    if (width < 2 || height < 2) return;

    const areas = flow.cellAreaM2;
    if (areas.length < width * height) return;
    const basinIdOf = dep?.basinIdOf;

    // 对数归一化：汇水面积跨度可达多个量级
    let aMin = Infinity;
    let aMax = -Infinity;
    for (let i = 0; i < width * height; i++) {
      const a = areas[i];
      if (!Number.isFinite(a) || a <= 0) continue;
      const l = Math.log10(a);
      if (l < aMin) aMin = l;
      if (l > aMax) aMax = l;
    }
    if (!Number.isFinite(aMin) || aMax - aMin < 1e-6) return;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const img = ctx.createImageData(width, height);
    for (let i = 0; i < width * height; i++) {
      const o = i * 4;
      const a = areas[i];
      const blocked = basinIdOf ? basinIdOf[i] >= 0 : false;
      if (blocked) {
        // 洼地阻挡格：橙红高亮（水流拦阻/积聚处）
        img.data[o] = 249;
        img.data[o + 1] = 115;
        img.data[o + 2] = 22;
        img.data[o + 3] = 170;
        continue;
      }
      if (!Number.isFinite(a) || a <= 0) { img.data[o + 3] = 0; continue; }
      const t = Math.max(0, Math.min(1, (Math.log10(a) - aMin) / (aMax - aMin)));
      const c = this.runoffColor(t);
      img.data[o] = c[0];
      img.data[o + 1] = c[1];
      img.data[o + 2] = c[2];
      img.data[o + 3] = Math.round(30 + t * 150); // 主河道醒目，坡面淡显
    }
    ctx.putImageData(img, 0, 0);

    const tex = new THREE.CanvasTexture(canvas);
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.colorSpace = THREE.SRGBColorSpace;

    // 贴地：覆盖整个 DEM bbox（canvas row0=北，与 xueHeatmap 同约定）
    const bbox = dem.bbox;
    const pNW = geoToScene(bbox[3], bbox[0], bbox, terrainScale);
    const pSE = geoToScene(bbox[1], bbox[2], bbox, terrainScale);
    const w = pSE.x - pNW.x;
    const d = pSE.z - pNW.z;
    if (w <= 1e-6 || d <= 1e-6) return;
    const cx = (pNW.x + pSE.x) / 2;
    const cz = (pNW.z + pSE.z) / 2;

    const seg = 128;
    const geo = new THREE.PlaneGeometry(w, d, seg, seg);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      pos.setY(i, this.sampleTerrainY(cx + pos.getX(i), cz + pos.getZ(i)) + 0.12);
    }
    pos.needsUpdate = true;

    const mat = new THREE.MeshBasicMaterial({
      map: tex, transparent: true,
      // B1195：整体透明度随雨强联动（小雨淡显不淹没地形，暴雨浓显汇流通道）——
      // iNorm = min(1, intensity/80) 与 B1149 水带宽度同口径；0.55 下限保证小雨时通道仍可辨
      opacity: 0.55 + 0.35 * Math.min(1, Math.max(0, (this.config.hydrologyFlow as unknown as { intensityMmPerHour?: number } | null)?.intensityMmPerHour ?? 30) / 80),
      depthWrite: false, side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(cx, 0, cz);
    mesh.renderOrder = 2;
    mesh.userData = {
      type: 'runoff_heatmap',
      // B1195：诚实标注当前渲染用的雨强（mm/h），供拾取面板展示
      rainIntensityMmPerHour: (this.config.hydrologyFlow as unknown as { intensityMmPerHour?: number } | null)?.intensityMmPerHour ?? 30,
    };
    group.add(mesh);
    logger.debug('Yin3D', `径流汇流热力贴图构建完成: ${width}x${height}（洼地阻挡格已橙红标注）`);
  }

  /** 采样场景坐标处的地形高度（与 buildTerrain 同映射，双线性） */
  private sampleTerrainY(wx: number, wz: number): number {
    const { dem, terrainScale, exaggeration } = this.config;
    // M7：场景坐标 → 经纬度 → 统一双线性采样（sampleElevationAt 公共化；旧私有 bilinearElevation 已删）
    const { lat, lng } = sceneToGeo(wx, wz, dem.bbox, terrainScale);
    const elev = sampleElevationAt(dem, lat, lng, this.elevMin);
    return ((elev - this.elevMin) / Math.max(1, this.elevMax - this.elevMin))
      * exaggeration * (this.terrainWidth * 0.15);
  }

  /** 气场扩散环动画（往外扩张 + 淡出循环） */
  private updateQiFieldRings(): void {
    const group = this.layers.get('qiField');
    if (!group || !group.visible || this.qiFieldRings.length === 0) return;
    const time = Date.now() * 0.0004;
    const maxR = this.terrainWidth * 0.18;
    for (const ring of this.qiFieldRings) {
      const t = (time + ring.userData.phase) % 1;
      const s = 1 + t * (maxR / 0.66);
      ring.scale.set(s, s, 1);
      (ring.material as THREE.MeshBasicMaterial).opacity = 0.5 * (1 - t);
    }
  }

  /**
   * Sprite 标签防重叠：相机距离 LOD + 屏幕投影近距聚合（每 15 帧执行一次）
   *
   * B5631：新增「标签去重」开关（`config.labelDedupe === false` ⇒ 一律常显），
   * 并把**被隐藏的标签数进自证面**（`labelsTotal / labelsHiddenFar / labelsHiddenCollision`）——
   * 否则"标签怎么少了"永远只能靠肉眼数。
   */
  private updateLabelLOD(): void {
    // B5632：标记尺寸与"有没有注册标签"无关 —— 必须在早退之前（否则没注册标签的层永远亚像素）
    this.labelLodTick = (this.labelLodTick + 1) % 15;
    if (this.labelLodTick !== 0) return;
    this.applyMarkerMinSize();
    if (this.labelSprites.length === 0) return;

    const total = this.labelSprites.length;
    this.layerCounters.labelsTotal = total;

    /**
     * B5632 —— **标签屏幕最小尺寸**（用户反馈「很多阴宅要素不可见」）。
     *
     * 实测（秦始皇陵，总览视角 40km）：深标标签的**屏幕高度只有 0.3–0.9px**
     * （七要 0.3 / 星峰 0.9 / 三落 0.8 / 出脉 4.7），四象符号 2.3px ——
     * 对象在、`visible=true`、自证面 `emptyIntended` 也不会报，因为**判据只数对象**。
     * 现在按距离反算世界尺寸，保证标签不低于 `MIN_LABEL_PX`（最多放大 6 倍，避免遮挡）。
     */
    this.applyLabelMinSize();

    if (this.config.labelDedupe === false) {
      // 显式关掉去重 ⇒ 全部显示（2D 同义：B4754「关掉可看全部标签」）；字号已由 applyLabelMinSize 统一处理
      for (const item of this.labelSprites) item.sprite.visible = true;
      this.layerCounters.labelsHiddenFar = 0;
      this.layerCounters.labelsHiddenCollision = 0;
      this.layerCounters.labelsVisible = total;
      return;
    }

    const farDist = this.terrainWidth * 1.6;
    /**
     * B5632 —— **屏幕最小字号**（用户反馈「祖山/父母山/明堂/四象/过峡/曜星/鬼星…不可见」）。
     *
     * 实测（秦始皇陵，默认 40km 视角）：标签的**屏幕高度**是
     * `七要 0.3px`／`三落 0.8px`／`星峰 0.9px`／`四象 2.3px`／`明堂 2.5px` —— 不是没画，是**比一个像素还小**。
     * 标签是 `createTextSprite()` 的固定世界尺寸（≈2 单位），相机拉远就必然缩到看不见。
     *
     * 做法：给每个 Sprite 记住"原始世界尺寸"，按相机距离补到**至少 13px 高**（上限 6 倍，
     * 免得近景变成巨幅招牌）；这正是地图标签的常规做法（屏幕恒定字号）。
     */
    const candidates: { sprite: THREE.Sprite; priority: number; ndc: THREE.Vector3 }[] = [];
    let hiddenFar = 0;
    for (const item of this.labelSprites) {
      // 远距 LOD：低优先级标签在相机拉远后隐藏（四象级始终保留）
      const d = this.camera.position.distanceTo(item.sprite.position);
      if (item.priority < 3 && d > farDist) {
        item.sprite.visible = false;
        hiddenFar += 1;
        continue;
      }
      item.sprite.visible = true;
      candidates.push({ ...item, ndc: item.sprite.position.clone().project(this.camera) });
    }
    // 投影聚合：屏幕近距标签只保留优先级高者（同级保留先注册者）
    candidates.sort((a, b) => b.priority - a.priority);
    let hiddenCollision = 0;
    for (let i = 0; i < candidates.length; i++) {
      if (!candidates[i].sprite.visible) continue;
      for (let j = i + 1; j < candidates.length; j++) {
        if (!candidates[j].sprite.visible) continue;
        const dx = candidates[i].ndc.x - candidates[j].ndc.x;
        const dy = candidates[i].ndc.y - candidates[j].ndc.y;
        if (Math.sqrt(dx * dx + dy * dy) < 0.09) { candidates[j].sprite.visible = false; hiddenCollision += 1; }
      }
    }
    this.layerCounters.labelsHiddenFar = hiddenFar;
    this.layerCounters.labelsHiddenCollision = hiddenCollision;
    this.layerCounters.labelsVisible = total - hiddenFar - hiddenCollision;
  }

  /**
   * B5632：按距离把标签撑到最小可读尺寸（屏幕 13px 高，最多放大 6×）。
   * 基准尺寸在**第一次**处理时存进 `sprite.userData.baseScale`（之后只按基准缩放，不会累积放大）。
   */
  private applyLabelMinSize(): void {
    const size = this.renderer.getSize(new THREE.Vector2());
    if (!(size.y > 0)) return;
    const fovRad = (this.camera.fov * Math.PI) / 180;
    const MIN_LABEL_PX = 13;
    const MAX_GROW = 6;
    for (const item of this.labelSprites) {
      const sprite = item.sprite;
      const ud = sprite.userData as { baseScale?: { x: number; y: number } };
      if (!ud.baseScale) ud.baseScale = { x: sprite.scale.x, y: sprite.scale.y };
      const base = ud.baseScale;
      if (!(base.y > 0)) continue;
      const d = this.camera.position.distanceTo(sprite.position);
      const worldPerPx = (2 * d * Math.tan(fovRad / 2)) / size.y;
      const needY = MIN_LABEL_PX * worldPerPx;
      const k = Math.max(1, Math.min(MAX_GROW, needY / base.y));
      sprite.scale.set(base.x * k, base.y * k, 1);
    }
    this.layerCounters.labelsMinPxTarget = MIN_LABEL_PX;
  }

  /**
   * B5634 —— **理气三件套**：砂体朝向 / 禄马贵人 / 黄泉（四视图矩阵里 3D 寻龙缺的三项）。
   * 数据早就算好：`xueSandOrientation`（无坐标，只做穴旁文字）/ `luMaGuiRen`（24 山方位）/ `huangQuan`（禁向）。
   */
  private buildLiqiDirections(): void {
    const group = this.layers.get('landmarks');
    const xue = this.config.xuePoints[this.config.activeXueIndex];
    if (!group || !xue?.coordinates) return;
    const sub = this.deepMarkSubGroup('理气', group);

    const center = this.latlngToScene(xue.coordinates[0], xue.coordinates[1]);
    const radius = Math.max(6, this.terrainWidth * 0.09);
    let rays = 0;

    const drawRay = (angleDeg: number, color: number, label: string, dashed = false) => {
      if (!Number.isFinite(angleDeg)) return;
      const rad = (angleDeg * Math.PI) / 180;
      // 场景约定（geoToScene）：z = (maxLat-lat)*… ⇒ 北 = -z；方位角顺时针 ⇒ x = sin, z = -cos
      const dx = Math.sin(rad), dz = -Math.cos(rad);
      const y0 = this.sampleTerrainY(center.x, center.z) + 0.6;
      const ex = center.x + dx * radius, ez = center.z + dz * radius;
      const y1 = this.sampleTerrainY(ex, ez) + 0.6;
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(center.x, y0, center.z),
        new THREE.Vector3(ex, y1, ez),
      ]);
      const mat = dashed
        ? new THREE.LineDashedMaterial({ color, dashSize: 1.2, gapSize: 0.8, transparent: true, opacity: 0.9 })
        : new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.85 });
      const line = new THREE.Line(geo, mat);
      if (dashed) line.computeLineDistances();
      line.userData = { type: dashed ? 'huangquan_ray' : 'liqi_ray' };
      sub.add(line);

      const lbl = this.createTextSprite(label, color);
      lbl.position.set(center.x + dx * radius * 0.82, (y0 + y1) / 2 + 1.2, center.z + dz * radius * 0.82);
      lbl.scale.set(1.8, 0.62, 1);
      lbl.userData = { type: 'liqi_label' };
      sub.add(lbl);
      this.labelSprites.push({ sprite: lbl, priority: 2 });
      rays += 1;
    };

    const lmg = this.config.luMaGuiRen;
    if (lmg?.lu) drawRay(Number(lmg.lu.angle ?? NaN), 0x22d3ee, `禄·${lmg.lu.dir ?? ''}`);
    if (lmg?.ma) drawRay(Number(lmg.ma.angle ?? NaN), 0xfbbf24, `马·${lmg.ma.dir ?? ''}`);
    for (const g of lmg?.gui ?? []) if (g) drawRay(Number(g.angle ?? NaN), 0xa78bfa, `贵·${g.dir ?? ''}`);
    const hq = this.config.huangQuan;
    if (hq?.forbidden && Number.isFinite(hq.angle)) {
      drawRay(Number(hq.angle), 0xef4444, `黄泉·${hq.forbidden}`, true);
      this.layerCounters.huangQuanDrawn = 1;
    }
    this.layerCounters.liqiRaysDrawn = rays;

    // 砂体朝向：只有高低对比、没有坐标 ⇒ 穴旁一行文字（不臆造位置）
    const so = this.config.sandOrientation;
    if (so) {
      const q = so.qinglong?.type ?? '—';
      const b = so.baihu?.type ?? '—';
      const d = Math.round(Number(so.delta ?? 0));
      const lbl = this.createTextSprite(`砂体 青龙${q} / 白虎${b}（Δ${d}）`, 0x84cc16);
      lbl.position.set(center.x, this.sampleTerrainY(center.x, center.z) + 2.2, center.z);
      lbl.scale.set(2.6, 0.62, 1);
      lbl.userData = { type: 'sand_orientation_label' };
      sub.add(lbl);
      this.labelSprites.push({ sprite: lbl, priority: 2 });
      this.layerCounters.sandOrientationLabels = 1;
    }
  }

  /**
   * B5632 —— **标记类几何的屏幕最小值**（用户反馈「四象/深标/过峡…不可见」）。
   *
   * 实测（秦始皇陵总览）：文本标签已补到 13px，但**标记本体**仍是亚像素 ——
   * `deep_marks:七要 0.3px` / `星峰 0.9px` / `三落 0.8px` / `四象 2.3px` / `水口圆环 2.2px`。
   * 判据只看「对象数」，所以"有对象但比一个像素还小"从来不会被报出来。
   *
   * 做法：只对**小几何**（包围球半径 ≤2 场景单位 = 标记/圆环/小球，不动地形/管道/面）按距离补偿，
   * 保证不低于 ~6px；上限 8 倍（近景不会变成巨球）。基准缩放记在 `userData.baseScale`。
   */
  private applyMarkerMinSize(minPx = 6): void {
    const size = this.renderer.getSize(new THREE.Vector2());
    if (!(size.y > 0)) return;
    const fovRad = (this.camera.fov * Math.PI) / 180;
    const pos = new THREE.Vector3();
    let scaled = 0;
    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      const geo = mesh.geometry as THREE.BufferGeometry | undefined;
      if (!geo) return;
      if (!geo.boundingSphere) { try { geo.computeBoundingSphere(); } catch { return; } }
      const r = geo.boundingSphere?.radius ?? 0;
      if (!(r > 0) || r > 2) return;           // 只处理"标记类"小几何
      const ud = mesh.userData as { baseScale?: number };
      if (ud.baseScale === undefined) ud.baseScale = mesh.scale.x || 1;
      const base = ud.baseScale || 1;
      mesh.getWorldPosition(pos);
      const d = this.camera.position.distanceTo(pos);
      const worldPerPx = (2 * d * Math.tan(fovRad / 2)) / size.y;
      const need = (minPx * worldPerPx) / (2 * r);
      // 上限 24×：最小的标记是 `SphereGeometry(0.07)`（七要点），8× 之后仍只有 ~2px
      const k = Math.max(base, Math.min(base * 24, need));
      if (k > base * 1.01) scaled += 1;
      mesh.scale.setScalar(k);
    });
    this.layerCounters.markersScaledUp = scaled;
    this.layerCounters.markersMinPxTarget = minPx;
  }

  /** 龙脉管道距离 LOD（T7.2）：远景 0.5× 半径 / 近景 1.0× / 中间线性过渡（每 15 帧） */
  private updateVeinLOD(): void {
    if (this.veinLodMeshes.length === 0) return;
    this.veinLodTick = (this.veinLodTick + 1) % 15;
    if (this.veinLodTick !== 0) return;

    const farDist = this.terrainWidth * 1.6;
    for (const item of this.veinLodMeshes) {
      const aRadius = item.mesh.geometry.getAttribute('aRadius') as THREE.BufferAttribute | null;
      if (!aRadius) continue;
      // 整管同一缩放（顶点半径 attribute 共享材质沿法线位移，免重建管道）
      const r = item.baseRadius * computeVeinLodScale(this.camera.position.distanceTo(item.center), farDist);
      for (let i = 0; i < aRadius.count; i++) aRadius.setX(i, r);
      aRadius.needsUpdate = true;
    }
  }

  // ─── 文字 Sprite ──────────────────────────

  private createTextSprite(text: string, color: number): THREE.Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, 256, 128);
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // 描边
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.lineWidth = 4;
    const lines = text.split('\n');
    const lineH = 36;
    const startY = 64 - ((lines.length - 1) * lineH) / 2;
    lines.forEach((line, i) => {
      ctx.strokeText(line, 128, startY + i * lineH);
    });
    // 填充
    const hex = '#' + new THREE.Color(color).getHexString();
    ctx.fillStyle = hex;
    lines.forEach((line, i) => {
      ctx.fillText(line, 128, startY + i * lineH);
    });

    const tex = new THREE.CanvasTexture(canvas);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
    return new THREE.Sprite(mat);
  }

  // ═══════════════════════════════════════
  // 相机预设（多角度视角 + 平滑飞行）
  // ═══════════════════════════════════════

  /** 平滑飞行到目标相机位置（缓动插值，默认 1.2s） */
  flyTo(camPos: THREE.Vector3, target: THREE.Vector3, duration = 1200): void {
    this.camAnim = {
      fromPos: this.camera.position.clone(),
      toPos: camPos.clone(),
      fromTarget: this.controls.target.clone(),
      toTarget: target.clone(),
      start: performance.now(),
      duration,
    };
    this.invalidate();
  }

  setOverviewCamera(animated = false): void {
    const sw = this.terrainWidth;
    const sd = this.terrainDepth;
    const cx = sw / 2;
    const cz = sd / 2;
    const dist = Math.max(sw, sd) * 1.35; // B1846：0.8→1.35（两轮实机递进：0.95 仍偏近，全局俯瞰需 1.35×）
    const pos = new THREE.Vector3(cx + dist * 0.25, dist * 0.7, cz + dist * 0.3); // B1846：0.3/0.5/0.4→0.25/0.7/0.3（俯角 29°→61°，对标参考图高空斜俯瞰）
    const tgt = new THREE.Vector3(cx, 0, cz);
    if (animated) { this.flyTo(pos, tgt); return; }
    this.camera.position.copy(pos);
    this.camera.lookAt(tgt);
    this.controls.target.copy(tgt);
  }

  focusOnXue(index: number): void {
    const { xuePoints } = this.config;
    const xue = xuePoints[index];
    if (!xue?.coordinates) return;
    const pos = this.latlngToScene(xue.coordinates[0], xue.coordinates[1]);
    const offset = this.terrainWidth * 0.15;
    this.camera.position.set(pos.x + offset, pos.y + offset * 0.8, pos.z + offset);
    this.camera.lookAt(pos);
    this.controls.target.copy(pos);
  }

  /**
   * R7 报告截图：按预设相机角度渲染一帧并返回 PNG data URI。
   * angle: 'overview'（默认俯瞰）/ 'top'（正俯视）/ 'front'（正视）/ 'side'（侧视，龙脉方向）。
   * 依赖 WebGLRenderer 的 preserveDrawingBuffer:true（构造时已设）。
   * 截图后恢复原相机位姿，不影响交互视角。
   */
  captureSnapshot(angle: string = 'overview'): string {
    const sw = this.terrainWidth;
    const sd = this.terrainDepth;
    const cx = sw / 2;
    const cz = sd / 2;
    const dist = Math.max(sw, sd) * 0.8;
    const tgt = new THREE.Vector3(cx, 0, cz);

    // 保存当前位姿
    const prevPos = this.camera.position.clone();
    const prevTarget = this.controls.target.clone();

    let pos: THREE.Vector3;
    switch (angle) {
      case 'top':
        pos = new THREE.Vector3(cx, dist * 1.1, cz + 0.01);
        break;
      case 'front':
        pos = new THREE.Vector3(cx, dist * 0.35, cz + dist * 0.9);
        break;
      case 'side':
        pos = new THREE.Vector3(cx + dist * 0.9, dist * 0.35, cz);
        break;
      case 'overview':
      default:
        pos = new THREE.Vector3(cx + dist * 0.3, dist * 0.5, cz + dist * 0.4);
        break;
    }

    this.camera.position.copy(pos);
    this.camera.lookAt(tgt);
    this.camera.updateMatrixWorld(true);

    let dataUrl = '';
    try {
      this.renderer.render(this.scene, this.camera);
      dataUrl = this.renderer.domElement.toDataURL('image/png');
    } catch {
      dataUrl = '';
    }

    // 恢复交互视角
    this.camera.position.copy(prevPos);
    this.camera.lookAt(prevTarget);
    this.controls.target.copy(prevTarget);
    this.camera.updateMatrixWorld(true);
    this.invalidate();

    return dataUrl;
  }

  /** P2 联动：平滑飞向指定穴位（卡片点击时调用） */
  flyToXue(index: number): void {
    const { xuePoints } = this.config;
    const xue = xuePoints[index];
    if (!xue?.coordinates) return;
    const pos = this.latlngToScene(xue.coordinates[0], xue.coordinates[1]);
    const offset = this.terrainWidth * 0.15;
    this.flyTo(
      new THREE.Vector3(pos.x + offset, pos.y + offset * 0.8, pos.z + offset),
      pos, 1200,
    );
    logger.debug('Yin3D', `flyTo 穴位 #${index + 1}`);
  }

  /** P2 联动：切换活跃穴位（重建穴位/四象/罗盘/地标图层高亮） */
  setActiveXue(index: number): void {
    if (index === this.config.activeXueIndex) return;
    if (index < 0 || index >= this.config.xuePoints.length) return;
    this.config.activeXueIndex = index;
    // 重建依赖活跃穴位的图层
    this.qiFieldRings = [];
    this.qiFieldMesh = null;
    // P2-C4：重建图层时清理标签精灵引用（旧 Sprite 已 dispose/移除，残留数组导致
    // updateLabelLOD 每 15 帧继续对陈旧精灵做投影/聚合计算，CPU + 内存随切穴累积）
    this.labelSprites = [];
    for (const layerName of ['xuePoints', 'fourSymbols', 'compass', 'compassClassic', 'landmarks', 'qiField'] as YinLayerType[]) {
      this.disposeGroup(layerName);
    }
    this.buildXuePoints();
    this.buildFourSymbols();
    this.buildCompass();
    this.buildCompassClassic();
    this.buildLandmarks();
    this.buildQiField();
    this.invalidate();
    logger.info('Yin3D', `切换活跃穴位 → #${index + 1}`);
  }

  /** 释放并清空一个图层组的全部 GPU 资源（保留 Group 本身与可见性） */
  private disposeGroup(name: YinLayerType): void {
    const g = this.layers.get(name);
    if (!g) return;
    g.traverse((obj: any) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m: any) => this.disposeMat(m));
        else this.disposeMat(obj.material);
      }
    });
    g.clear();
  }

  /**
   * DEM/分析数据变更时增量更新：仅重建地形网格与依赖对象，
   * 保留 renderer/scene/相机/控制器（不再整引擎销毁重建）
   */
  updateTerrain(dem: DEMGrid, updates?: Partial<Pick<YinTerrain3DConfig,
    'dragonVeins' | 'xuePoints' | 'fourSymbols' | 'waterFeatures' | 'facing' | 'activeXueIndex' |
    'ancestorChain' | 'tableMountain' | 'facingMountain' | 'leShan' | 'guiShan' | 'qinXing' | 'mountainLayers' | 'mountainLayersBasis' | 'mingTangCenter' | 'mingTangArea' |
    'waterGate' | 'dragonFeatures' | 'xueHeatmap' | 'exaggeration' | 'hydrologySteepFade' |   // B4639
    'osmWaterBodies' | 'osmRoads' | 'osmBuildings' | 'osmStructures' | 'envFeatures' | 'xingjiaElements' | 'deepMarksLayers' |   // B4372 / B4513（高建筑随报告刷新）
    // B4027：浮层咨询标注（报告更新时随之刷新）
    'advisoryMarks' | 'kaizhangPoints' |
    // B4720：报告/派生数据也要能随更新刷新（此前只在构造器传 ⇒ 报告晚到时永远不画）
    'osmBuildings' | 'fengshuiAnnotations' | 'waterGateEstimate' | 'waterGateCrossNote' |
    'wrappingRidges' | 'ridgeValleyLines' | 'depressions' |
    // B5634：理气三件套随报告刷新（切穴/报告晚到）
    'sandOrientation' | 'luMaGuiRen' | 'huangQuan'>>): void {
    // B3681: optional perf mark — "how many scene rebuilds during analysis" is a measurable question
    const updT0 = performance.now();
    this.terrainUpdateCount += 1;
    /**
     * B3845：**DEM 没变就别重建地形**。
     * 实测（`probe_b3637_yin3d_phases.mjs`）一次 3D 打开会 `updateTerrain` 两次：
     * `#1 679ms` →（DEM 水系异步到达触发指纹变化）→ `#2 812ms`。
     * 第二次的 DEM 是**同一个对象**（组件 state 未变），却把地形网格/贴图/UV 整块重建了一遍。
     * 这里记下"上一份 DEM 与夸张系数"：两者都没变 ⇒ 保留 `terrain` 层，只重建依赖要素的图层。
     * 代价/边界：`terrain` 层若被代码单独重建过（例如覆盖率缺块补丁），仍以本判定为准——
     * 缺块补丁在 `buildTerrain` 内随地形一起重建，所以"DEM 未变"时它也已经是最新的。
     */
    const prevDem = this.lastBuiltDem;
    const demKey = demContentKey(dem);
    // 引用相同（组件复用同一对象）或**内容相同**（hook 新建了等价对象）都算"DEM 未变"
    const demUnchanged = dem === prevDem || (demKey !== '' && demKey === this.lastBuiltDemKey);
    this.lastBuiltDem = dem;
    this.lastBuiltDemKey = demKey;
    this.stopDragonTraceAnimation();
    this.camAnim = null;
    this.config.dem = dem;
    // 垂直夸张：显式传值=手动覆盖；未传/传 undefined 且非手动态 → 随新 DEM 起伏度自适应重算
    if (updates && 'exaggeration' in updates) {
      if (updates.exaggeration == null) delete (updates as Record<string, unknown>).exaggeration;
      else this.exaggerationManual = true;
    }
    // B1826：undefined 值键不覆盖（Object.assign 会把初始化兜底 [] / null 冲掉，
    // 后续 buildLandmarks 等消费端再遭 undefined 崩溃——源头双保险）
    if (updates) {
      for (const k of Object.keys(updates) as (keyof typeof updates)[]) {
        if (updates[k] === undefined) delete (updates as Record<string, unknown>)[k];
      }
      Object.assign(this.config, updates);
    }
    const prevExaggeration = this.config.exaggeration;
    if (!this.exaggerationManual) {
      this.config.exaggeration = adaptiveExaggeration(computeDEMRelief(dem));
    }
    const exaggerationChanged = Math.abs(this.config.exaggeration - prevExaggeration) > 1e-6;
    const skipTerrainRebuild = demUnchanged && !exaggerationChanged;
    // 清空全部要素图层（保留图层可见性设置）
    const layerNames: YinLayerType[] = ['terrain', 'dragonVeins', 'xuePoints', 'fourSymbols',
      'water', 'compass', 'compassClassic', 'qiParticles', 'mountains', 'gorges', 'landmarks', 'qiField', 'xueHeatmap',
      'roads', 'envFeatures',
      // B1229：箭头场 Y 坐标随夸张系数烘焙——增量更新必须同步重建，否则夸张变化后箭头悬空
      'qiArrows'];
    for (const n of layerNames) {
      // B3845：DEM 与夸张都没变时，地形（网格/贴图/UV/缺块补丁）保持原样
      if (skipTerrainRebuild && n === 'terrain') continue;
      this.disposeGroup(n);
    }
    this.labelSprites = [];
    // S13h：landmarks 重建会重新注册子组，清空引用防泄漏（子组几何已随 disposeGroup 释放）
    this.deepMarkGroups.clear();
    this.qiFieldRings = [];
    this.qiFieldMesh = null;
    this.compassDial = null;
    this.qiParticles = null;
    this.qiPositions = null;
    this.qiProgress = null;
    this.qiPaths = [];
    this.qiPathMeta = [];
    this.qiPathCounts = [];
    this.qiPathOffsets = [];
    this.mainVeinCurve = null;
    if (!skipTerrainRebuild) this.terrainMesh = null;
    this.veinMaterials = {}; // 共享材质已 dispose，重建时重新创建
    // 重建全部要素
    // B3846：**逐图层耗时分解**（`getLayerStats().buildMs`）。为什么需要：B3845 让地形在 DEM 未变时跳过，
    // 但 `updateTerrain #2` 仍是 809ms —— 说明大头在要素层链路；不看分解就只能靠猜下一个优化谁。
    this.buildMs = {};
    this.buildSubMs = {};
    /**
     * 逐层计时**不改调用文本**：用 `tb = now(); this.buildX(); mark('x', tb);` 三连。
     * 为什么不写成 `timeBuild('x', () => this.buildX())`：全仓有 8 个锁在断言
     * `this.buildXxx();` 字面量与**调用顺序**（b1030/b1191/b1199/b1229×2/b1244/b1255/b1573）——
     * 包一层就等于把"重建链里有这层、且顺序正确"这件事从锁里抹掉了。
     */
    let tb = performance.now();
    const mark = (name: string, t0: number) => {
      this.buildMs[name] = Math.round(performance.now() - t0);
    };
    if (skipTerrainRebuild) {
      // 用 perfTrace 而不是 logger.info：生产构建里 logger.info 被抑制（实测 `DEM 增量更新完成` 一行都看不到），
      // 而"跳过地形重建"这件事必须能在线上日志里被看见。
      perfTrace('Yin3D', `updateTerrain #${this.terrainUpdateCount} 地形未变 → 跳过 terrain 重建`);
      this.terrainSkipCount += 1;
    } else {
      tb = performance.now();
      this.buildTerrain();
      mark('terrain', tb);
    }
    tb = performance.now();
    this.buildDragonVeins();
    mark('dragonVeins', tb);
    tb = performance.now();
    this.buildXuePoints();
    mark('xuePoints', tb);
    tb = performance.now();
    this.buildFourSymbols();
    mark('fourSymbols', tb);
    tb = performance.now();
    this.buildWater();
    mark('water', tb);
    tb = performance.now();
    this.buildOSMWater();
    mark('osmWater', tb);
    tb = performance.now();
    this.buildRoads();
    mark('roads', tb);
    tb = performance.now();
    this.buildOsmStructures(); // B1573：updateConfig 重建链同步（夸张/地形变化后桥塔铁路 Y 重采样）
    mark('osmStructures', tb);
    tb = performance.now();
    this.buildRidgeValley(); // B1246：脊谷骨架线 Y 随夸张烘焙——此前增量重建链缺失，夸张变化后悬空/穿地
    mark('ridgeValley', tb);
    tb = performance.now();
    this.buildEnvFeatures();
    mark('envFeatures', tb);
    tb = performance.now();
    /**
     * B4374 —— **报告到达走的是 updateTerrain 链，不是构造链**。
     * 现场：UI 打开 3D 时报告还没到，`buildXingjia` 在构造期读到空数组；
     * 报告到达后 `updateTerrain` 里**没有调用 `buildXingjia`** ⇒ 形家层永远是空的
     * （真机：响应里 `xingjiaElements 4/5`，而 `layerCounters.xingjiaInputs` 恒为 0）。
     */
    this.buildXingjia();
    mark('xingjia', tb);
    tb = performance.now();
    /**
     * B4375 —— **同族补齐**：`buildCoverageGaps`（DEM 缺块高亮）与 `buildFlowTrails`（尾迹）
     * 此前**只在构造期**调用 ⇒ 报告/DEM 到达后（走 updateTerrain）不会重建：
     *   · 缺块高亮会停留在"构造时那批 DEM"的缺口（换地块后错位）；
     *   · 尾迹的数量/密度/寿命按 bbox 算，构造时 bbox 可能还不是最终地块 ⇒ 跑起来是旧规格。
     */
    this.buildCoverageGaps();
    mark('coverageGaps', tb);
    tb = performance.now();
    this.buildFlowTrails();
    mark('flowTrails', tb);
    tb = performance.now();
    this.buildHydrologyFlow();
    mark('hydrology', tb);
    tb = performance.now();
    this.buildDepressions();
    mark('depressions', tb);
    tb = performance.now();
    this.buildWindField();
    mark('windField', tb);
    tb = performance.now();
    this.buildCompass();
    mark('compass', tb);
    tb = performance.now();
    this.buildCompassClassic();
    mark('compassClassic', tb);
    tb = performance.now();
    this.buildQiParticles();
    mark('qiParticles', tb);
    tb = performance.now();
    this.buildLandmarks();
    mark('landmarks', tb);
    tb = performance.now();
    this.buildLiqiDirections();   // B5634：砂体朝向/禄马贵人/黄泉（3D 寻龙缺的三项）
    mark('liqi', tb);
    tb = performance.now();
    this.buildLiqiDirections();   // B5634：砂体朝向/禄马贵人/黄泉（3D 寻龙缺的三项）
    mark('liqi', tb);
    tb = performance.now();
    this.buildQiField();
    mark('qiField', tb);
    tb = performance.now();
    this.buildXueHeatmapOverlay();
    mark('xueHeatmap', tb);
    tb = performance.now();
    this.buildRunoffHeatmapOverlay();
    mark('runoffHeatmap', tb);
    tb = performance.now();
    this.buildQiArrowField(); // B1229：箭头场随夸张/DEM 增量更新重建贴地（此前缺失→夸张变化后悬空）
    mark('qiArrows', tb);
    // P2-C3：增量更新（夸张滑杆/数据刷新）保留当前相机——仅当 DEM 范围变化才重置视角
    // （调用方在 DEM 变更场景显式调用 setOverviewCamera；此处不强制飞回总览，避免调夸张时丢失观察视角）
    // 阶段六分帧：terrainMesh 异步完成，此处仅按 DEM key 判定，不依赖 terrainMesh 存在
    if (this.cameraSeenTerrain !== this.terrainKey()) {
      this.setOverviewCamera(true);
      this.cameraSeenTerrain = this.terrainKey();
    }
    // B5632：同构造期——增量重建后也要立刻补字号/标记尺寸（否则新对象停在亚像素）
    this.applyLabelMinSize();
    this.applyMarkerMinSize();
    this.invalidate();
    logger.info('Yin3D', 'DEM 增量更新完成（引擎未销毁）');
    perfTrace('Yin3D', `updateTerrain #${this.terrainUpdateCount} ${Math.round(performance.now() - updT0)}ms`);
  }

  /** P2-C3：地形标识（bbox+尺寸），相机已对准当前地形则更新时不重置视角 */
  private terrainKey(): string {
    const d = this.config.dem;
    return d ? `${d.bbox?.[0]?.toFixed(4)}|${d.bbox?.[1]?.toFixed(4)}|${d.width}x${d.height}` : '';
  }
  private cameraSeenTerrain = '';

  /** 动态调整龙脉线宽比例：只更新共享材质 uniform，禁止重建管道 */
  setDragonLineScale(scale: number): void {
    const clamped = Math.max(0.2, Math.min(3, scale));
    if (Math.abs(clamped - this.config.dragonLineScale) < 1e-3) return;
    this.config.dragonLineScale = clamped;
    this.veinScaleUniform.value = clamped;
    this.invalidate();
  }

  /** R4：手动覆盖垂直夸张倍数（UI 滑杆）→ 整场重建（地形 Y 与全要素落位均依赖该值） */
  setExaggeration(v: number): void {
    const clamped = Math.max(0.5, Math.min(4, v));
    if (Math.abs(clamped - this.config.exaggeration) < 1e-3) return;
    this.exaggerationManual = true;
    this.updateTerrain(this.config.dem, { exaggeration: clamped });
  }

  /** 当前垂直夸张倍数（自适应或手动值，供 UI 显示） */
  /**
   * B4639 —— 运行时开关：**淡化陡坡水文水带**（默认关）。
   * 只重建水文层（buildHydrologyFlow），不动地形/相机。
   */
  setHydrologySteepFade(enabled: boolean): void {
    const next = enabled === true;
    if (this.config.hydrologySteepFade === next) return;
    this.config.hydrologySteepFade = next;
    const layer = this.layers.get('hydrology');
    if (layer) { for (const child of [...layer.children]) layer.remove(child); }
    this.safeBuild('hydrologyFlow', () => this.buildHydrologyFlow());
    this.invalidate();
  }

  getExaggeration(): number {
    return this.config.exaggeration;
  }

  /**
   * R15-T1.10：运行时切换卫星影像贴图（默认开启）。
   * 开启时异步拉取 ArcGIS 瓦片合成 CanvasTexture 应用为地形 map；
   * 关闭时移除 map 恢复顶点着色（geo color attribute 在 buildTerrain 已写入，无需重建）。
   */
  /**
   * B1132：运行时更新水文/风场数据（雨情/风情景切换）——**选择性重建**，
   * 不动地形/龙脉/穴位等其他图层（此前情景只改 React memo，引擎收不到 ⇒ 图层不刷新）。
   * 顺序约束：buildHydrologyFlow 内部会整体清空 flowDroplets，必须先水文后风场重建。
   */
  updateFlowField(
    flow?: RainfallRunoffResult | null,
    wind?: WindFieldResult | null,
  ): void {
    if (flow !== undefined) (this.config as { hydrologyFlow?: RainfallRunoffResult | null }).hydrologyFlow = flow ?? null;
    if (wind !== undefined) (this.config as { windField?: WindFieldResult | null }).windField = wind ?? null;
    this.disposeGroup('hydrology');
    this.disposeGroup('windField');
    this.disposeGroup('depressions');
    this.buildHydrologyFlow();
    this.buildWindField();
    this.buildDepressions();
    this.invalidate();
    logger.info('Yin3D', '水文/风场/洼地图层已按情景数据更新（B1132 选择性重建）');
  }

  /**
   * B3741：把 `satUvRect` 写进地形 UV 属性。
   *
   * 地形网格铺在 DEM bbox 上，顶点局部坐标从 -W/2..W/2（X，西→东）、-D/2..D/2（Z，北→南），
   * 而纹理画布覆盖瓦片对齐 bbox → 顶点 UV 必须落到"画布中的 DEM 子矩形"。
   * `satUvRect === null`（正射导入/无贴图）时恢复 0..1。
   */
  private applySatelliteUvToTerrain(): void {
    const mesh = this.terrainMesh;
    if (!mesh) return;
    this.satUvApplyCount += 1;
    if (this.satUvRect) this.satUvApplyWithRect += 1;
    const geo = mesh.geometry as THREE.BufferGeometry;
    const uv = geo.getAttribute('uv') as THREE.BufferAttribute | undefined;
    const pos = geo.getAttribute('position') as THREE.BufferAttribute | undefined;
    if (!uv || !pos) return;
    const rect = this.satUvRect;
    const w = this.terrainWidth || 1;
    const d = this.terrainDepth || 1;
    for (let i = 0; i < pos.count; i += 1) {
      // 归一化：nx 0=西 → 1=东；nz 0=北 → 1=南
      const nx = (pos.getX(i) + w / 2) / w;
      const nz = (pos.getZ(i) + d / 2) / d;
      if (!rect) { uv.setXY(i, nx, 1 - nz); continue; }
      const u = rect.u0 + nx * (rect.u1 - rect.u0);
      // v 向北增大：nz=0（北）对应 v1
      const v = rect.v1 - nz * (rect.v1 - rect.v0);
      uv.setXY(i, u, v);
    }
    uv.needsUpdate = true;
  }

  /**
   * B3630：调整影像配准偏移（米）并**立即重贴**。
   * 因为瓦片已进内存/IDB 缓存，重贴不再走网络（实测缓存命中时是毫秒级重建）。
   */
  setSatelliteOffsetMeters(dx: number, dy: number): void {
    this.config.satelliteOffsetMeters = { dx, dy };
    if (!this.config.satelliteOverlay || !this.terrainMesh) return;
    const token = ++this.satTexBuildToken;
    void this.buildSatelliteTexture().then((tex) => {
      if (token !== this.satTexBuildToken) return;   // 过期构建丢弃
      if (!this.config.satelliteOverlay || !this.terrainMesh) return;
      const m = this.terrainMesh.material as THREE.MeshStandardMaterial;
      if (this.satTex && this.satTex !== tex) this.satTex.dispose();
      m.map = tex;
      m.vertexColors = false;
      m.needsUpdate = true;
      this.satTex = tex;
      this.applySatelliteUvToTerrain();   // B3741：偏移改变会换 rect，UV 必须跟着重算
      this.invalidate();
      logger.info('Yin3D', `影像配准偏移已应用：东 ${dx}m / 北 ${dy}m`);
    }).catch(() => {
      logger.warn('Yin3D', '影像配准重贴失败（保留原贴图）');
    });
  }

  /** 当前配准偏移（米） */
  getSatelliteOffsetMeters(): { dx: number; dy: number } {
    const off = this.config.satelliteOffsetMeters;
    return { dx: off?.dx ?? 0, dy: off?.dy ?? 0 };
  }

  setSatelliteOverlay(enabled: boolean): void {
    const cfg = this.config;
    if (cfg.satelliteOverlay === enabled) return;
    cfg.satelliteOverlay = enabled;
    if (!this.terrainMesh) return;
    const mat = this.terrainMesh.material as THREE.MeshStandardMaterial;
    if (enabled) {
      const applyTex = (tex: THREE.CanvasTexture | null) => {
        if (!cfg.satelliteOverlay) return; // 拉取期间被关闭 → 丢弃过期回调，防贴图复活
        if (tex && this.terrainMesh) {
          const m = this.terrainMesh.material as THREE.MeshStandardMaterial;
          m.map = tex;
          m.vertexColors = false;
          m.needsUpdate = true;
          this.applySatelliteUvToTerrain();   // B3741
          this.satTex = tex;
          this.applySatelliteUvToTerrain();   // B3741
          this.invalidate();
          logger.info('Yin3D', '卫星影像贴图已应用（运行时开启）');
        }
      };
      if (this.satTex) {
        applyTex(this.satTex);
      } else {
        this.buildSatelliteTexture().then(applyTex).catch(() => {
          logger.warn('Yin3D', '卫星影像获取失败，保留顶点着色');
        });
      }
    } else {
      mat.map = null;
      mat.vertexColors = true;
      mat.needsUpdate = true;
      this.invalidate();
      logger.info('Yin3D', '卫星影像贴图已关闭，恢复顶点着色');
    }
  }

  setTopView(animated = false): void {
    const cx = this.terrainWidth / 2;
    const cz = this.terrainDepth / 2;
    const h = Math.max(this.terrainWidth, this.terrainDepth) * 0.9;
    const pos = new THREE.Vector3(cx, h, cz);
    const tgt = new THREE.Vector3(cx, 0, cz);
    if (animated) { this.flyTo(pos, tgt); return; }
    this.camera.position.copy(pos);
    this.camera.lookAt(tgt);
    this.controls.target.copy(tgt);
  }

  /** 多角度侧视：从东/南/西/北四个方向低角度观察地形（平滑飞行） */
  setSideView(direction: 'east' | 'south' | 'west' | 'north'): void {
    const cx = this.terrainWidth / 2;
    const cz = this.terrainDepth / 2;
    const dist = Math.max(this.terrainWidth, this.terrainDepth) * 0.85;
    const h = dist * 0.28; // 低角度，突出山势起伏
    const offsets: Record<string, [number, number]> = {
      east: [dist, 0],   // 从东向西看
      south: [0, dist],  // 从南向北看
      west: [-dist, 0],
      north: [0, -dist],
    };
    const [ox, oz] = offsets[direction];
    this.flyTo(
      new THREE.Vector3(cx + ox, h, cz + oz),
      new THREE.Vector3(cx, this.terrainWidth * 0.03, cz),
      1000,
    );
  }

  setDragonTraceView(): void {
    // 沿主龙脉方向俯瞰（B1436：相机高度锁到夸张后峰顶之上，NaN 回退总览）
    const { dragonVeins, exaggeration } = this.config;
    const main = dragonVeins.find(v => v.level === 'main') || dragonVeins[0];
    if (!main?.path || main.path.length < 2) { this.setOverviewCamera(); return; }
    const pose = dragonTraceCameraPose(
      main.path,
      (lat, lng) => {
        const v = this.latlngToScene(lat, lng);
        return { x: v.x, y: v.y, z: v.z };
      },
      exaggeration,
      this.terrainWidth,
    );
    if (!pose) { this.setOverviewCamera(); return; }
    this.flyTo(
      new THREE.Vector3(pose.camPos.x, pose.camPos.y, pose.camPos.z),
      new THREE.Vector3(pose.target.x, pose.target.y, pose.target.z),
      1000,
    );
  }

  // ═══════════════════════════════════════
  // P3 龙脉追踪动画（从祖山到穴位逐段绘制）
  // ═══════════════════════════════════════

  /**
   * 播放龙脉追踪动画：
   * - 主脉亮金色管道从起点（祖山侧）逐段展开到穴位
   * - 龙头发光球沿曲线前行，相机跟随
   * - 显示龙形态描述标签（行龙/卧龙/回龙）
   */
  playDragonTraceAnimation(followCamera = true): void {
    if (!this.mainVeinCurve) {
      logger.warn('Yin3D', '无主龙脉曲线，无法播放追踪动画');
      return;
    }
    this.stopDragonTraceAnimation();

    const group = this.layers.get('dragonVeins')!;
    const curve = this.mainVeinCurve;

    // 亮金色追踪管道（叠在主脉上方，稍粗）
    const tubeGeo = new THREE.TubeGeometry(curve, 160, 0.3, 8, false);
    const tubeMat = new THREE.MeshBasicMaterial({
      color: 0xffd700, transparent: true, opacity: 0.9,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const tube = new THREE.Mesh(tubeGeo, tubeMat);
    const totalIndices = tubeGeo.index ? tubeGeo.index.count : 0;
    tubeGeo.setDrawRange(0, 0);
    group.add(tube);

    // 龙头发光球
    const headGeo = new THREE.SphereGeometry(0.45, 16, 16);
    const headMat = new THREE.MeshBasicMaterial({
      color: 0xffe066, transparent: true, opacity: 0.95,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const head = new THREE.Mesh(headGeo, headMat);
    const startPt = curve.getPoint(0);
    head.position.copy(startPt);
    group.add(head);

    // 龙形态标签（跟随龙头）
    const label = this.createTextSprite(`→ ${this.dragonForm}`, 0xffd700);
    label.position.copy(startPt).add(new THREE.Vector3(0, 1.4, 0));
    label.scale.set(2.4, 1, 1);
    group.add(label);

    // 途经驻留点：过峡投影到主脉曲线（近脉阈值内），末端穴位驻留由绕穴环视承担
    const stops: { t: number; pos: THREE.Vector3 }[] = [];
    if (this.gorgePositions.length > 0) {
      const samples: THREE.Vector3[] = [];
      for (let i = 0; i <= 200; i++) samples.push(curve.getPoint(i / 200));
      // B1828：nearTh 从 terrainWidth*0.04 提至 0.06（动画层驻留参数，非检测算法）——
      // 两段式重跑 pass2 主脉几何抖动会使回填的 pass1 gorges 投影距离超 4% 阈值，
      // 驻留点落空导致「过峡·束气」驻留不触发；放宽至 6% 恢复驻留可达性。
      const nearTh = Math.max(1.5, this.terrainWidth * 0.06);
      for (const gp of this.gorgePositions) {
        let bestT = -1, bestD = Infinity;
        for (let i = 0; i <= 200; i++) {
          const d = samples[i].distanceTo(gp);
          if (d < bestD) { bestD = d; bestT = i / 200; }
        }
        if (bestD <= nearTh && bestT > 0.02 && bestT < 0.98) stops.push({ t: bestT, pos: gp.clone() });
      }
      stops.sort((a, b) => a.t - b.t);
    }

    this.dragonTrace = {
      tube, curve, totalIndices, head, label,
      progress: 0, playing: true, followCamera,
      stops, nextStop: 0, dwellUntil: 0,
      phase: 'trace', orbitStart: 0, orbitFrom: null, extras: [],
    };
    this.invalidate();
    logger.info('Yin3D', `龙脉追踪动画开始（形态：${this.dragonForm}，驻留点${stops.length}个）`);
  }

  /** 停止并移除追踪动画对象（含驻留高亮/摘要标签等临时对象） */
  stopDragonTraceAnimation(): void {
    if (!this.dragonTrace) return;
    const group = this.layers.get('dragonVeins')!;
    const { tube, head, label, extras } = this.dragonTrace;
    for (const obj of [tube, head, label, ...extras]) {
      if (!obj) continue;
      obj.parent?.remove(obj);
      group.remove(obj);
      (obj as any).geometry?.dispose();
      const m = (obj as any).material;
      if (m) this.disposeMat(m);
    }
    this.dragonTrace = null;
    this.invalidate();
  }

  /** 是否正在播放追踪动画 */
  isDragonTracePlaying(): boolean {
    return this.dragonTrace?.playing ?? false;
  }

  private updateDragonTrace(): void {
    const dt = this.dragonTrace;
    if (!dt || !dt.playing) return;
    const now = performance.now();
    const group = this.layers.get('dragonVeins')!;

    // ── 收尾：入首结穴后相机绕穴 360° 环视（平滑接入） ──
    if (dt.phase === 'orbit') {
      const ORBIT_MS = 4200;
      const k = Math.min(1, (now - dt.orbitStart) / ORBIT_MS);
      const ease = k < 0.15 ? k / 0.15 : 1; // 前 15% 淡入接管相机
      const endPt = dt.curve.getPoint(1);
      const r = Math.max(3, this.terrainWidth * 0.14);
      const ang = k * Math.PI * 2 - Math.PI / 2;
      const orbitPos = new THREE.Vector3(
        endPt.x + Math.cos(ang) * r,
        endPt.y + r * 0.55,
        endPt.z + Math.sin(ang) * r,
      );
      if (dt.orbitFrom && ease < 1) this.camera.position.lerpVectors(dt.orbitFrom, orbitPos, ease);
      else this.camera.position.copy(orbitPos);
      this.controls.target.lerp(endPt, 0.2);
      // 龙头驻穴脉动
      const pulse = 1 + Math.sin(now * 0.008) * 0.25;
      dt.head.scale.set(pulse, pulse, pulse);
      if (k >= 1) {
        dt.playing = false;
        setTimeout(() => this.stopDragonTraceAnimation(), 1500);
      }
      return;
    }

    // ── 驻留：过峡短暂停留，龙头原地脉动 ──
    if (now < dt.dwellUntil) {
      const pulse = 1 + Math.sin(now * 0.012) * 0.35;
      dt.head.scale.set(pulse, pulse, pulse);
      return;
    }

    dt.progress += 0.0035; // 约 4.8s 走完全程

    // 途经过峡：驻留 700ms + 高亮光环 + 浮动标签
    if (dt.nextStop < dt.stops.length && dt.progress >= dt.stops[dt.nextStop].t) {
      const stop = dt.stops[dt.nextStop];
      dt.nextStop++;
      dt.dwellUntil = now + 700;
      const hlGeo = new THREE.RingGeometry(0.5, 0.85, 32);
      const hlMat = new THREE.MeshBasicMaterial({
        color: 0xffe066, transparent: true, opacity: 0.85,
        side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
      });
      const hl = new THREE.Mesh(hlGeo, hlMat);
      hl.rotation.x = -Math.PI / 2;
      hl.position.copy(stop.pos).add(new THREE.Vector3(0, 0.15, 0));
      group.add(hl);
      dt.extras.push(hl);
      const tag = this.createTextSprite('过峡·束气', 0xffd700);
      tag.position.copy(stop.pos).add(new THREE.Vector3(0, 1.6, 0));
      tag.scale.set(2, 0.8, 1);
      group.add(tag);
      dt.extras.push(tag);
    }

    if (dt.progress >= 1) {
      dt.progress = 1;
      // 入首结穴：切换绕穴环视收尾 + 弹出穴情摘要
      dt.phase = 'orbit';
      dt.orbitStart = now;
      dt.orbitFrom = this.camera.position.clone();
      const { xuePoints, activeXueIndex } = this.config;
      const xue = xuePoints[activeXueIndex];
      const summary = xue
        ? `结穴 · 穴位#${activeXueIndex + 1} ${Math.round(xue.score || 0)}分`
        : '结穴';
      const tag = this.createTextSprite(summary, 0xffe066);
      const endPt = dt.curve.getPoint(1);
      tag.position.copy(endPt).add(new THREE.Vector3(0, 2.2, 0));
      tag.scale.set(3.2, 1.3, 1);
      group.add(tag);
      dt.extras.push(tag);
    }

    // 管道逐段展开
    (dt.tube.geometry as THREE.TubeGeometry).setDrawRange(0, Math.floor(dt.totalIndices * dt.progress));

    // 龙头位置 + 脉动
    const t = Math.min(dt.progress, 0.999);
    const pt = dt.curve.getPoint(t);
    dt.head.position.copy(pt);
    const pulse = 1 + Math.sin(now * 0.008) * 0.25;
    dt.head.scale.set(pulse, pulse, pulse);
    if (dt.label) dt.label.position.copy(pt).add(new THREE.Vector3(0, 1.4, 0));

    // 相机前瞻平滑跟随（lookAhead 缓动，在龙头后上方）
    if (dt.followCamera && !this.camAnim) {
      const ahead = dt.curve.getPoint(Math.min(t + 0.05, 1));
      const back = pt.clone().sub(ahead).normalize().multiplyScalar(this.terrainWidth * 0.12);
      const camTarget = pt.clone().add(back).add(new THREE.Vector3(0, this.terrainWidth * 0.08, 0));
      this.camera.position.lerp(camTarget, 0.04);
      this.controls.target.lerp(pt, 0.08);
    }
  }

  // ═══════════════════════════════════════
  // 图层控制
  // ═══════════════════════════════════════

  setLayerVisible(layer: YinLayerType, visible: boolean): void {
    // B5645（GPU-04）：气粒子的"用户意图"与"画质生效值"分开存
    if (layer === 'qiParticles') this.qiUserRequested = visible;
    // B5660（VIS-01）：箭头/风场的显式意图，重建时不许被 hideStatic 覆盖
    if (layer === 'qiArrows') this.qiArrowsUserRequested = visible;
    if (layer === 'windField') this.windFieldUserRequested = visible;
    const g = this.layers.get(layer);
    if (g) {
      g.visible = layer === 'qiParticles' ? (visible && this.qualityLevel > 0) : visible;
      /**
       * B5660（PERF-01 的另一半）：隐藏时不构建，**显式打开时补建**（否则永远没有尾迹）。
       */
      if (layer === 'flowTrails' && visible && this.flowTrails.length === 0 && this.config.dem) {
        try { this.buildFlowTrails(); } catch { /* 构建失败不阻塞开关 */ }
      }
      this.invalidate();
    }
    // B1158：雨幕随水文图层同开同关（雨幕是径流情景的空中来源可视化，不独立开关）
    if (layer === 'hydrology') {
      const rain = this.layers.get('rain');
      if (rain) { rain.visible = visible; this.invalidate(); }
    }
  }

  /**
   * B5631 —— **标签去重开关**（与 2D `layers['标注去重']` 同源）。
   * false ⇒ 所有 Sprite 标签常显（B4754 在 2D 已承诺"关掉可看全部标签"，3D 此前读不到这个开关）。
   */
  setLabelDedupe(enabled: boolean): void {
    if (this.config.labelDedupe === enabled) return;
    this.config.labelDedupe = enabled;
    this.labelLodTick = 14;      // 下一帧就重算（否则要等满 15 帧）
    this.invalidate();
  }

  /** S13h：寻龙深化要素开关（key 与 YinToolbar 寻龙深化组同名），运行时切换 visible 免重建 */
  setDeepMarkLayers(layers: Record<string, boolean>): void {
    this.config.deepMarksLayers = { ...this.config.deepMarksLayers, ...layers };
    for (const [key, visible] of Object.entries(layers)) {
      const g = this.deepMarkGroups.get(key);
      if (g) { g.visible = visible; }
    }
    this.invalidate();
  }

  getLayerVisible(layer: YinLayerType): boolean {
    // B5645（GPU-04）：读"用户请求"，不是"当前画质允许的生效值"
    if (layer === 'qiParticles') return this.qiUserRequested;
    return this.layers.get(layer)?.visible ?? false;
  }

  // ═══════════════════════════════════════
  // 渲染循环（按需渲染：静止 0 rAF，交互/动画期间连续出帧）
  // ═══════════════════════════════════════

  /**
   * B3644 — **降载渲染**：贴图构建/瓦片下载期间把出帧压到 ~10fps。
   *
   * 依据（B3641 CPU profile，13.3s 分析窗口）：`C @ three-vendor` 1,716ms +
   * engine-fengshui 打包函数 ~2.6s + `renderBufferDirect` 254ms —— 3D 在**持续 60fps 渲染**，
   * 与瓦片取图/解码抢主线程（同一批 36 块：页面内直取 457ms，却在分析期要 5–12s）。
   * 与其改动画观感（产品取舍），不如只在"本来就在等图"的那段时间降载 —— 用户此刻看到的是
   * 一张还在拼的贴图，60fps 毫无收益。构建结束立即恢复。
   */
  private renderFpsCapMs = 0;
  private lastRenderAt = 0;

  /** 设置出帧下限间隔（ms；0 = 不限制）。返回旧值，便于调用方成对恢复 */
  setRenderFpsCap(ms: number): number {
    const prev = this.renderFpsCapMs;
    this.renderFpsCapMs = Math.max(0, ms);
    if (this.renderFpsCapMs === 0) this.invalidate(); // 恢复时立刻补一帧
    return prev;
  }

  /** 请求渲染一帧（多次调用合并；连续动画由 renderFrame 自续） */
  invalidate = (): void => {
    if (this.renderRequested) return;
    this.renderRequested = true;
    this.animationId = requestAnimationFrame(this.renderFrame);
  };

  /** 是否存在需要连续出帧的动画（装饰性脉动不驱动连续渲染，仅在出帧时顺带更新） */
  private hasContinuousAnimation(): boolean {
    if (this.camAnim || this.dragonTrace?.playing) return true;
    const qiVisible = !!(this.qiParticles && this.layers.get('qiParticles')?.visible);
    const qiFieldVisible = !!(this.qiFieldRings.length && this.layers.get('qiField')?.visible);
    // B1199：气场箭头场可见 ⇒ 连续出帧（shader time 推进）
    const qiArrowsVisible = !!this.qiArrowTime && !!this.layers.get('qiArrows')?.visible;
    // B1026/B1027：水文流向或风场可见且有粒子 ⇒ 需连续出帧（粒子行进）
    const streamFlowing = this.flowDroplets.length > 0
      && (!!this.layers.get('hydrology')?.visible || !!this.layers.get('windField')?.visible);
    // B1158：雨幕可见且有雨滴 ⇒ 需连续出帧（下落动画）
    const rainFlowing = this.rainDrops.length > 0 && !!this.layers.get('rain')?.visible;
    return qiVisible || qiFieldVisible || qiArrowsVisible || streamFlowing || rainFlowing;
  }

  private renderFrame = (): void => {
    this.renderRequested = false;
    if (this.paused) return;
    // B3644：降载期（贴图构建中）按最小间隔出帧；用 setTimeout 而不是 rAF 直接跳过，
    // 避免"跳过一帧后无人再.request"导致动画卡死
    const delay = frameDelayMs(performance.now(), this.lastRenderAt, this.renderFpsCapMs);
    if (delay > 0) {
      window.setTimeout(() => this.invalidate(), delay);
      return;
    }
    this.lastRenderAt = performance.now();

    // ── FPS 采样：每 60 帧评估一次，低于阈值逐级降质 ──
    const now = performance.now();
    if (this.lastFrameTime > 0) {
      const delta = now - this.lastFrameTime;
      // 按需渲染空闲后的首帧：帧隔过大不计入采样（避免误判低帧降质）
      if (delta > 250) { this.fpsAccum = 0; this.fpsFrames = 0; }
      else { this.fpsAccum += delta; this.fpsFrames++; }
      if (this.fpsFrames >= 60) {
        const avgFps = 1000 / (this.fpsAccum / this.fpsFrames);
        if (avgFps < 22 && this.qualityLevel > 0) {
          this.qualityLevel--;
          this.applyQualityLevel();
          logger.warn('Yin3D', `帧率过低(${avgFps.toFixed(0)}fps)，自动降质至 L${this.qualityLevel}`);
        } else if (avgFps > 50 && this.qualityLevel < 2) {
          this.qualityLevel++;
          this.applyQualityLevel();
          logger.info('Yin3D', `帧率恢复(${avgFps.toFixed(0)}fps)，升质至 L${this.qualityLevel}`);
        }
        this.fpsAccum = 0;
        this.fpsFrames = 0;
      }
    }
    // B1342：总控动画时钟累积（帧率无关；倍率变更不跳变，逐帧乘性推进）
    if (this.lastFrameTime > 0) {
      const dtAnim = Math.min(0.25, (now - this.lastFrameTime) / 1000) * (this.flowSpeedScale || 1);
      this.animClock = (this.animClock || 0) + dtAnim;
      // B1570：逐图层时钟（规格⑤）——各层独立推进，互不牵连
      this.qiClock += dtAnim * (this.layerSpeedQi || 1);
      this.windClock += dtAnim * (this.layerSpeedWind || 1);
      this.dragonClock += dtAnim * (this.layerSpeedDragon || 1);
      this.waterClock += dtAnim * (this.layerSpeedWater || 1);
    }
    this.lastFrameTime = now;

    // 最低质量时动画隔帧更新（相机飞行除外，保交互流畅）
    this.frameSkip = (this.frameSkip + 1) % 2;
    const runFx = this.qualityLevel > 0 || this.frameSkip === 0;

    this.updateCameraFly();
    if (runFx) {
      this.updateQiParticles();
      this.updateFlowAnimation(now); // B1026：水文流向动画
      // B1199：气场箭头场 shader 时间推进（B1342：改用总控时钟，受 flowSpeedScale 调速）
      if (this.qiArrowTime && this.layers.get('qiArrows')?.visible) {
        this.qiArrowTime.value = this.qiClock; // B1570：气场层独立时钟
      }
      // B1230：风场青色箭头时间推进（沿风向流动循环；B1342 总控调速）
      if (this.windArrowTime && this.layers.get('windField')?.visible) {
        this.windArrowTime.value = this.windClock; // B1570：风场层独立时钟
      }
      // B1200：候选穴红色脉冲环呼吸缩放（1.0→1.22，2s 周期）
      if (this.xuePulseRings.length && this.layers.get('xuePoints')?.visible) {
        const s = 1 + 0.11 * (1 + Math.sin((now / 1000) * Math.PI));
        for (const ringMesh of this.xuePulseRings) ringMesh.scale.set(s, s, 1);
      }
      // B1201：主脉飞线扫尾时间推进（龙气行度流动感；B1342 总控调速）
      if (this.veinFlowUniform && this.layers.get('dragonVeins')?.visible) {
        this.veinFlowUniform.value = this.dragonClock; // B1570：龙脉层独立时钟
      }
      // B1210：支脉/砂脉脉冲推进（同一可见性门控；B1342 总控调速）
      if (this.veinBranchFlowUniform && this.layers.get('dragonVeins')?.visible) {
        this.veinBranchFlowUniform.value = this.animClock;
      }
      // B1214：脊线分水波前 / 谷线汇流相位推进（ridgeValley 图层可见时；B1342 总控调速）
      if (this.rvDivideFlowUniform && this.layers.get('ridgeValley')?.visible) {
        this.rvDivideFlowUniform.value = this.animClock;
      }
      if (this.rvValleyFlowUniform && this.layers.get('ridgeValley')?.visible) {
        this.rvValleyFlowUniform.value = this.animClock;
      }
      this.updateOsmFlowAnimation(now); // B1192：OSM 水系顺流粒子
      this.updateFlowTrails(now);   // B4337：nullschool 式尾迹（水流 + 风场）
      this.updateRainCurtain(now);   // B1158：雨幕下落动画
      this.updateXueGlow();
      this.updateLandmarkPulse();
      this.updateQiFieldRings();
      this.updateLabelLOD();
      this.updateVeinLOD();
      this.updateCompassLOD();
    }
    this.updateDragonTrace();
    const controlsChanged = this.controls.update();
    this.renderer.render(this.scene, this.camera);
    // 交互（阻尼未收敛）或连续动画自续下一帧；否则静止 0 rAF
    if (controlsChanged || this.hasContinuousAnimation()) this.invalidate();
  };

  /** 应用质量级别：L2 全特效 / L1 关阴影+粒子减半 / L0 降分辨率+关阴影+关粒子与动态特效 */
  private applyQualityLevel(): void {
    const level = this.qualityLevel;
    // 阴影仅 highQuality 且满质量时开启（默认模式始终无影）
    this.renderer.shadowMap.enabled = this.config.highQuality && level >= 2;
    this.renderer.setPixelRatio(
      level === 0 ? Math.min(window.devicePixelRatio, 1) : Math.min(window.devicePixelRatio, 2),
    );
    // L0：隐藏气粒子层（updateQiParticles 同步早退），升档时恢复可见——
    // B5645（GPU-04）：恢复的前提是**用户没关**（有效可见 = 用户请求 && 画质允许）
    const qiGroup = this.layers.get('qiParticles');
    if (qiGroup) qiGroup.visible = this.qiUserRequested && level > 0;
    // 阴影开关切换后需强制材质重编译
    this.scene.traverse((obj: any) => {
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m: any) => { m.needsUpdate = true; });
      }
    });
  }

  /** 相机飞行插值（easeInOutCubic） */
  private updateCameraFly(): void {
    if (!this.camAnim) return;
    const { fromPos, toPos, fromTarget, toTarget, start, duration } = this.camAnim;
    const raw = Math.min((performance.now() - start) / duration, 1);
    const t = raw < 0.5 ? 4 * raw * raw * raw : 1 - Math.pow(-2 * raw + 2, 3) / 2;
    this.camera.position.lerpVectors(fromPos, toPos, t);
    this.controls.target.lerpVectors(fromTarget, toTarget, t);
    if (raw >= 1) this.camAnim = null;
  }

  /** 地标脉动（案朝山光环呼吸 + 水口环旋转）；L0 档静态显示不动画 */
  private updateLandmarkPulse(): void {
    if (this.qualityLevel === 0) return;
    const group = this.layers.get('landmarks');
    if (!group || !group.visible) return;
    const time = Date.now() * 0.001;
    group.children.forEach((child: any) => {
      if (child.userData?.type === 'mountain_halo') {
        const s = 1 + Math.sin(time * 2) * 0.12;
        child.scale.set(s, s, 1);
      } else if (child.userData?.type === 'watergate_ring') {
        child.rotation.z = time * 0.8;
      } else if (child.userData?.type === 'mingtang') {
        child.material.opacity = 0.12 + Math.sin(time * 1.5) * 0.06;
      }
    });
  }

  private updateQiParticles(): void {
    if (!this.qiPositions || !this.qiProgress || this.qiPaths.length === 0) return;
    // L0 粒子层已隐藏，直接早退；L1 逐帧交替更新一半粒子（速度翻倍补偿）降低 CPU 开销
    if (this.qualityLevel === 0) return;
    const halfUpdate = this.qualityLevel === 1;
    const speed = halfUpdate ? 0.006 : 0.003;

    // B1228：每脉配额制（与 buildQiParticles 密度分配一致）+ 转向减速（气行至转折驻留，
    // 速度乘 (1-0.6×转角率)，过峡/束咽处粒子滞留聚集，行气不再是匀速直线流）
    const counts = this.qiPathCounts.length === this.qiPaths.length
      ? this.qiPathCounts : this.qiPaths.map(() => 60);
    const offsets = this.qiPathOffsets.length === this.qiPaths.length
      ? this.qiPathOffsets : this.qiPaths.map((_, i) => i * 60);

    for (let pi = 0; pi < this.qiPaths.length; pi++) {
      const path = this.qiPaths[pi];
      const quota = counts[pi];
      const base = offsets[pi];
      for (let j = 0; j < quota; j++) {
        const idx = base + j;
        if (halfUpdate && (idx & 1) !== this.frameSkip) continue;
        const t = this.qiProgress[idx];
        const ptIdx = Math.min(Math.floor(t * (path.length - 1)), path.length - 2);
        const a = path[ptIdx], b = path[ptIdx + 1], prev = path[Math.max(0, ptIdx - 1)];
        const dx1 = a.x - prev.x, dz1 = a.z - prev.z;
        const dx2 = b.x - a.x, dz2 = b.z - a.z;
        const l1 = Math.hypot(dx1, dz1), l2 = Math.hypot(dx2, dz2);
        let turn = 0;
        if (l1 > 1e-6 && l2 > 1e-6) {
          const cosA = (dx1 * dx2 + dz1 * dz2) / (l1 * l2);
          turn = Math.acos(Math.max(-1, Math.min(1, cosA))) / Math.PI; // 0..1
        }
        const localSpeed = speed * (1 - 0.6 * turn);
        this.qiProgress[idx] = (this.qiProgress[idx] + localSpeed) % 1;
        const pt = path[Math.min(Math.floor(this.qiProgress[idx] * (path.length - 1)), path.length - 1)];
        // 螺旋龙气：随流动进度旋转偏移（环绕路径轴），形成立体旋转尾迹；
        // 确定性三角函数替代 Math.random()，避免每帧大量随机数开销
        const spiral = this.qiProgress[idx] * Math.PI * 6;
        const radius = 0.12;
        this.qiPositions[idx * 3] = pt.x + Math.cos(spiral) * radius;
        this.qiPositions[idx * 3 + 1] = pt.y + 0.3 + Math.sin(spiral) * radius;
        this.qiPositions[idx * 3 + 2] = pt.z + Math.sin(spiral) * radius * 0.7;
      }
    }

    if (this.qiParticles) {
      (this.qiParticles.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  private updateXueGlow(): void {
    // L0 档辉光静态显示不动画，省去逐子对象遍历
    if (this.qualityLevel === 0) return;
    const group = this.layers.get('xuePoints');
    if (!group) return;
    const time = Date.now() * 0.001;
    group.children.forEach((child: any) => {
      if (child.userData?.type === 'xue_glow') {
        child.position.y += Math.sin(time * 2 + child.userData.index) * 0.002;
        const scale = 1 + Math.sin(time * 3) * 0.15;
        child.scale.set(scale, scale, scale);
      }
    });
  }

  // ═══════════════════════════════════════
  // 射线检测
  // ═══════════════════════════════════════

  raycastAt(screenX: number, screenY: number): { type: string; data: any } | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const mouse = new THREE.Vector2(
      ((screenX - rect.left) / rect.width) * 2 - 1,
      -((screenY - rect.top) / rect.height) * 2 + 1,
    );
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(mouse, this.camera);

    const xueGroup = this.layers.get('xuePoints');
    if (xueGroup) {
      const hits = raycaster.intersectObjects(xueGroup.children, true);
      for (const hit of hits) {
        if (hit.object.userData?.type === 'xue') {
          return { type: 'xue', data: hit.object.userData };
        }
      }
    }
    const fsGroup = this.layers.get('fourSymbols');
    if (fsGroup) {
      const hits = raycaster.intersectObjects(fsGroup.children, true);
      for (const hit of hits) {
        if (hit.object.userData?.type === 'fourSymbol') {
          return { type: 'fourSymbol', data: hit.object.userData };
        }
      }
    }
    // 地标要素（祖山链/案朝山/明堂/水口等）
    const lmGroup = this.layers.get('landmarks');
    if (lmGroup && lmGroup.visible) {
      const hits = raycaster.intersectObjects(lmGroup.children, true);
      for (const hit of hits) {
        const ud = hit.object.userData;
        // B1824：过峡杆/拾取代理柱实际挂在 landmarks 组（buildDragonFeatureMarks 在
        // buildLandmarks 末尾调用），B1822 的 dragonVeins 拦截永远 miss；此处先特判
        // gorge_morph 返回 gorge 类型（否则会被下方泛化分支误判成 landmark）。
        if (ud?.type === 'gorge_morph') {
          return { type: 'gorge', data: { index: ud.index, morph: ud.morph, elevDiff: ud.elevDiff, waistRatio: ud.waistRatio, desc: ud.desc } };
        }
        if (ud?.type) return { type: 'landmark', data: ud };
      }
    }
    // B1822：过峡形态细分拾取（dragonVeins 组，userData.type='gorge_morph'，优先于旧金环）
    const dvGroup = this.layers.get('dragonVeins');
    if (dvGroup) {
      const hits = raycaster.intersectObjects(dvGroup.children, true);
      for (const hit of hits) {
        const ud = hit.object.userData;
        if (ud?.type === 'gorge_morph') {
          return { type: 'gorge', data: { index: ud.index, morph: ud.morph, elevDiff: ud.elevDiff, waistRatio: ud.waistRatio, desc: ud.desc } };
        }
      }
    }
    // 过峡（InstancedMesh，instanceId 对应 gorgePositions 索引）
    const gGroup = this.layers.get('gorges');
    if (gGroup && gGroup.visible) {
      const hits = raycaster.intersectObjects(gGroup.children, true);
      for (const hit of hits) {
        if (hit.object.userData?.type === 'gorge_instanced') {
          return { type: 'gorge', data: { index: hit.instanceId ?? 0 } };
        }
      }
    }
    // B1135：洼地水面拾取（B1132 userData 含积满时间，此前不可点选 ⇒ 字段不可达）
    const depGroup = this.layers.get('depressions');
    if (depGroup && depGroup.visible) {
      const hits = raycaster.intersectObjects(depGroup.children, true);
      for (const hit of hits) {
        const ud = hit.object.userData as
          { type?: string; segments?: Array<{ faceStart: number; faceEnd: number; data: Record<string, unknown> }> } | undefined;
        // B3796：水面按深度色合批后，用 `faceIndex` 二分回填**与合批前完全相同的 data**
        if (ud?.type === 'depression_water_batch') {
          const found = findDepressionSegment(ud.segments ?? [], typeof hit.faceIndex === 'number' ? hit.faceIndex : -1);
          if (found) return { type: 'depression', data: found.data };
          continue;
        }
        if (ud?.type === 'depression_sink_batch') {
          // B3798：柱子按 instanceId 还原盆地数据（水面格常常为 0，柱子是唯一稳定可点的洼地标记）
          const per = (ud as unknown as { per?: Array<Record<string, unknown>> }).per ?? [];
          const idx = typeof hit.instanceId === 'number' ? hit.instanceId : -1;
          if (idx >= 0 && per[idx]) return { type: 'depression', data: per[idx] };
          continue;
        }
        if (ud?.type === 'depression_water') {
          return { type: 'depression', data: ud };
        }
      }
    }
    // B1147：水流水带/水滴拾取（流速/汇流时间/流 class ⇒ 字段不可达补全）
    const hyGroup = this.layers.get('hydrology');
    if (hyGroup && hyGroup.visible) {
      const hits = raycaster.intersectObjects(hyGroup.children, true);
      for (const hit of hits) {
        const ud = hit.object.userData;
        // B1161：脉旁之水/聚水口拾取
        if (ud?.type === 'vein_water_pool_marker') return { type: 'waterPool', data: ud };
        if (ud?.type === 'vein_water_companion' || ud?.type === 'vein_water_droplet') {
          return { type: 'veinWater', data: ud };
        }
        if (ud?.type === 'hydrology_ribbon_batch') {
          // B3815：合批后的水流带按 faceIndex 还原成与合批前同形状的 data
          const seg = findBatchSegment(
            (ud as { segments?: Array<{ faceStart: number; faceEnd: number; data: Record<string, unknown> }> }).segments ?? [],
            typeof hit.faceIndex === 'number' ? hit.faceIndex : -1,
          );
          if (seg) return { type: 'hydrology', data: { type: 'hydrology_flow_ribbon', ...seg.data } };
          continue;
        }
        if (ud?.type === 'hydrology_flow_ribbon' || ud?.type === 'hydrology_droplet') {
          return { type: 'hydrology', data: ud };
        }
        // B3783：批量水滴——按 instanceId 取回该颗的 flowClass/流速/汇流时间
        if (ud?.type === 'hydrology_droplet_batch') {
          const per = Array.isArray(ud.per) ? ud.per : [];
          const one = typeof hit.instanceId === 'number' ? per[hit.instanceId] : undefined;
          if (one) return { type: 'hydrology', data: { type: 'hydrology_droplet', ...one } };
        }
      }
    }
    // B1147：风场流线/流动粒子拾取（迎风加速/背风风影分区信息）
    const wfGroup = this.layers.get('windField');
    if (wfGroup && wfGroup.visible) {
      const hits = raycaster.intersectObjects(wfGroup.children, true);
      for (const hit of hits) {
        const ud = hit.object.userData;
        // B1161：风止/风口标记拾取（basis 同步到面板）
        if (ud?.type === 'wind_stop_marker') return { type: 'windStop', data: ud };
        if (ud?.type === 'wind_gap_marker') return { type: 'windGap', data: ud };
        if (ud?.type === 'wind_streamline_batch') {
          // B3823：合批后的流线按 faceIndex 还原 avgRatio（面板据此判 upwind/shelter）
          const seg = findBatchSegment(
            (ud as { segments?: Array<{ faceStart: number; faceEnd: number; data: Record<string, unknown> }> }).segments ?? [],
            typeof hit.faceIndex === 'number' ? hit.faceIndex : -1,
          );
          if (seg) {
            const ratio = typeof seg.data.avgRatio === 'number' ? seg.data.avgRatio : 1;
            return {
              type: 'windField',
              data: {
                zone: ratio > 1.05 ? 'upwind' : ratio < 0.85 ? 'shelter' : 'neutral',
                ratio,
                basis: 'B1159 绕流偏折比（逐段着色，合批后按面回填）',
              },
            };
          }
          continue;
        }
        if (ud?.type === 'wind_streamline' || ud?.type === 'wind_particle') {
          const ratio = typeof ud.avgRatio === 'number' ? ud.avgRatio : 1;
          return {
            type: 'windField',
            data: {
              zone: ratio > 1.05 ? 'upwind' : ratio < 0.85 ? 'shelter' : 'neutral',
              ratio,
              windSpeedMs: this.config.windField?.windSpeedMs,
              windDirDeg: this.config.windField?.windDirDeg,
              // B1213：风障溯源（诚实化——强度为类型缺省经验值非实测）
              hasObstacles: (this.config.windField as { hasObstacles?: boolean } | null)?.hasObstacles ?? false,
              obstacleKinds: (this.config.windField as { obstacleKinds?: string[] } | null)?.obstacleKinds ?? [],
            },
          };
        }
      }
    }
    // B1148：山路（B1028 虚线）/机动车道路拾取——「山路/樵道常为龙脉行度与入山路径的参考」
    const rdGroup = this.layers.get('roads');
    if (rdGroup && rdGroup.visible) {
      const hits = raycaster.intersectObjects(rdGroup.children, true);
      for (const hit of hits) {
        const ud = hit.object.userData;
        if (ud?.type === 'mountain_trail') return { type: 'trail', data: ud };
        if (ud?.type === 'road') return { type: 'road', data: ud };
        if (ud?.type === 'road_batch') {
          // B3805：合批后的车行道路按 faceIndex 还原成**与合批前同形状**的 data（面板「道路详情」不变）
          const seg = findBatchSegment(
            (ud as { segments?: Array<{ faceStart: number; faceEnd: number; data: Record<string, unknown> }> }).segments ?? [],
            typeof hit.faceIndex === 'number' ? hit.faceIndex : -1,
          );
          if (seg) return { type: 'road', data: { type: 'road', ...seg.data } };
          continue;
        }
      }
    }
    return null;
  }

  // ═══════════════════════════════════════
  // 生命周期
  // ═══════════════════════════════════════

  resize(width: number, height: number): void {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.invalidate();
  }

  dispose(): void {
    cancelAnimationFrame(this.animationId);
    this.renderRequested = false;
    // 分帧构建作废：递增 token 使挂起的顶点填充帧回调自动丢弃（并释放过期几何）
    this.terrainBuildToken++;
    this.controls.removeEventListener('change', this.invalidate);
    if (this.visibilityHandler) {
      document.removeEventListener('visibilitychange', this.visibilityHandler);
      this.visibilityHandler = null;
    }
    this.stopDragonTraceAnimation();
    this.camAnim = null;
    this.mainVeinCurve = null;
    this.qiFieldMesh = null;
    this.qiFieldRings = [];
    this.labelSprites = [];
    this.deepMarkGroups.clear();
    this.scene.traverse((obj: any) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m: any) => this.disposeMat(m));
        } else {
          this.disposeMat(obj.material);
        }
      }
    });
    if (this.satTex) { this.satTex.dispose(); this.satTex = null; }
    this.controls.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    const container = document.getElementById(this.config.containerId);
    if (container && this.renderer.domElement.parentNode === container) {
      container.removeChild(this.renderer.domElement);
    }
    this.scene.clear();
    this.layers.clear();
    this.qiParticles = null;
    this.qiPositions = null;
    this.qiProgress = null;
  }

  private disposeMat(mat: any): void {
    if (!mat) return;
    for (const prop of ['map', 'normalMap', 'emissiveMap', 'alphaMap']) {
      if (mat[prop]) mat[prop].dispose();
    }
    mat.dispose();
  }
}
