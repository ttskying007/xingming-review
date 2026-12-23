/**
 * 阴宅寻龙点穴 3D 场景 — React 组件包装
 *
 * 将 YinTerrain3DEngine 包装为 React 组件，提供：
 * - 工具栏（视角切换/图层控制）
 * - 信息面板（点击穴位/四象显示详情）
 * - 自动 resize
 * - 生命周期管理（mount/unmount 自动 dispose）
 *
 * 架构位置：src/components/visualizations/YinTerrain3DScene.tsx
 */

import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import {
  YinTerrain3DEngine,
  type YinLayerType,
  type YinTerrain3DConfig,
  type AncestorChainNode,
  type LandmarkMountain,
  type WaterGateInfo,
  type XueHeatmapLike,
  type GeoPolylineFeature,
  type EnvFeature3DLike,
} from '../../engine/fengshui/yin/yin_terrain_3d_engine';
import type { DEMGrid } from '../../engine/fengshui/yin/terrain';
import {
  simulateRainfallRunoff, detectDepressions, computeWindExposure,
  resolveWindScenario, RAIN_SCENARIOS, WIND_SCENARIOS,
  type RainScenarioId, type WindScenarioId,
  findRunoffOutlets, estimateWaterGateFromRunoff,
} from '../../engine/fengshui/yin/hydrology_flow';
import { extractRidgeValleyLines } from '../../engine/fengshui/yin/ridge_valley_lines';
import { extractWrappingRidges } from '../../engine/fengshui/yin/dragon_vein_trace'; // B1429：缠护脊线
// B1353：DEM 水系缓存跨会话预热（memory→IDB→compute；回填内存单槽供引擎同步路径免重算）
import { extractDEMStreamsCachedAsync } from '../../engine/fengshui/yin/dem_stream_extraction';
import { crosscheckDragonWithRidges } from '../../engine/fengshui/yin/dragon_ridge_crosscheck';
// B1156：本地无人机正射影像导入（File API 全本地解析，不入服务端）
import { parseOrthoGeoTiff } from '../../engine/fengshui/yin/ortho_texture';
import { crosscheckWaterWithValleys } from '../../engine/fengshui/yin/water_valley_crosscheck';
import { crosscheckDragonRidgeBearing } from '../../engine/fengshui/yin/dragon_ridge_bearing_crosscheck';
import { crosscheckTrailsWithRidges } from '../../engine/fengshui/yin/trail_ridge_crosscheck';
import { crosscheckWaterValleyBearing } from '../../engine/fengshui/yin/water_valley_bearing_crosscheck';
import { linkRainfallToWatergate } from '../../engine/fengshui/yin/rainfall_watergate_link';
import { assessSiteDrainage } from '../../engine/fengshui/yin/site_drainage_link';
import { crossCheckWaterGate } from '../../engine/fengshui/yin/water_gate_crosscheck';
import { analyzeDragonWaterMeeting, analyzeGorgeWaterRelation } from '../../engine/fengshui/yin/dragon_water_interaction';
import { analyzeOrientationWaterRelation } from '../../engine/fengshui/yin/orientation_water_relation';
import { summarizeWaterMethod, waterMethodCaution } from '../../engine/fengshui/yin/water_method_summary';
import { waterGateLockAdvisory } from '../../engine/fengshui/yin/water_gate_crosscheck';
import type { DragonVein, XuePoint, FourSymbols, WaterFeature, DragonVeinFeatures } from '../../engine/fengshui/types';
// G62b：3D 罗盘盘色主题解析（与 2D 盘色同源）
import { getLuopanTheme } from './luopan_canvas_core';

// ═══════════════════════════════════════
// Props
// ═══════════════════════════════════════

export interface YinTerrain3DSceneProps {
  dem: DEMGrid;
  dragonVeins?: DragonVein[];
  xuePoints?: XuePoint[];
  fourSymbols?: FourSymbols;
  waterFeatures?: WaterFeature[];
  facing?: number;
  activeXueIndex?: number;
  /** 高程夸张倍数（缺省按地形起伏度自适应：平原1.0/山地2.0） */
  exaggeration?: number;
  /** B4639：淡化陡坡水文水带（默认关；面板复选框控制） */
  hydrologySteepFade?: boolean;
  /** 祖山链（祖山/少祖山/父山） */
  ancestorChain?: AncestorChainNode[];
  /**
   * B4027：浮层咨询标注 —— 把 B4019/B4020/B4022 接进报告的四个古籍判据在 **3D 里也画出来**。
   * 「2D 面板有、3D 没有」等于主视图缺判据（B3856 教训）。advisory-only，不参与评分。
   */
  advisoryMarks?: {
    waterConfluence?: { position: [number, number]; score?: number }[];
    twoWatersRidge?: [number, number][][];
    flatlandMound?: { position: [number, number]; prominence?: number }[];
  };
  /** 案山 */
  tableMountain?: LandmarkMountain;
  /** 朝山 */
  facingMountain?: LandmarkMountain;
  /** 乐山（穴后辅弼峰，阶段五批3 补齐） */
  leShan?: LandmarkMountain;
  /** 鬼山（穴后托护砂） */
  guiShan?: LandmarkMountain;
  /** 禽星（水口镇砂） */
  qinXing?: LandmarkMountain;
  /** 三层山层标注（近/中/远） */
  mountainLayers?: { type: 'near' | 'mid' | 'far'; name: string; distance: number; position: [number, number] }[];
  /** B4735：朝案分层判定依据（三档全空时 3D 写出"为什么没有"） */
  mountainLayersBasis?: { facingDeg?: number; fanDeg?: number; missingTypes?: string[] } | null;
  /** 明堂中心 */
  mingTangCenter?: [number, number];
  /** 明堂面积 m² */
  mingTangArea?: number;
  /** 水口 */
  waterGate?: WaterGateInfo;
  /** 寻龙要素（过峡/束气/入首/护砂/帐），缺省不渲染 */
  dragonFeatures?: DragonVeinFeatures;
  /** B4717：开帐点（`details.dragonClassification.kaizhang[].position`）——curtainSpread 恒空时的 3D 兜底 */
  kaizhangPoints?: Array<[number, number]>;
  /** 穴场吉凶热力网格（贴地色带叠加地形） */
  xueHeatmap?: XueHeatmapLike;
  /** R4：OSM 水体几何（蓝色贴地缎带） */
  osmWaterBodies?: GeoPolylineFeature[];
  /** R4：OSM 道路几何（灰色贴地缎带） */
  osmRoads?: GeoPolylineFeature[];
  /** B4513：高建筑（details.osmBuildings）→ 3D 盒体（此前 3D 一块都没画） */
  osmBuildings?: Array<{ name?: string; height?: number | null; distance?: number; center?: [number, number]; buildingType?: string }>;
  /** B1573：OSM 桥/塔/铁路（塔=红色警示柱+标注、桥=青色跨线、铁路=深灰虚线，随道路开关） */
  osmStructures?: {
    bridges?: Array<{ name: string; bridgeType: 'road' | 'rail'; distance: number; coordinates: [number, number][] }>;
    towers?: Array<{ name: string; towerType: string; distance: number; position: [number, number] }>;
    railways?: Array<{ name: string; railType: string; distance: number; coordinates: [number, number][] }>;
  };
  /** B1246：OSM 请求失败标记（区别于合法空结果，供警示语区分「请求失败」vs「范围内无数据」） */
  osmDegraded?: boolean;
  /** B1246：失败部件明细（如「水体/道路」） */
  osmDegradedDetail?: string;
  /** R4：R2a 手动外环境特征同步入 3D */
  envFeatures?: EnvFeature3DLike[];
  /** B4372：形家要素（details.xingjiaElements）→ 3D 贴地圆环 */
  xingjiaElements?: Array<{ id?: string; type?: string; label?: string; score?: number; geometry?: { lat: number; lng: number; radiusKm?: number } }>;
  /** R6-1：卫星影像贴图（ArcGIS 瓦片合成 → 地形 mesh map；默认开启） */
  satelliteOverlay?: boolean;
  /** R6-1：增强光照（双方向光 + PCFSoft 阴影 2048） */
  enhancedLighting?: boolean;
  /** S13h：图层可见性（key 与 YinToolbar LAYER_GROUPS 严格同名，寻龙深化 8 开关 3D 同步生效） */
  layers?: Record<string, boolean>;
  /** G62：3D 罗盘显示层数（1-33，与 2D luopanLayers 同源；缺省 5 与 2D 一致） */
  luopanLayers?: number;
  /** G62：3D 罗盘透明度（0-1，与 2D luopanOpacity 同源；缺省 0.6 与 2D 一致） */
  luopanOpacity?: number;
  /** G62：3D 罗盘尺寸（px 语义同 2D luopanSize；缺省 250 与 2D 一致） */
  luopanSize?: number;
  /** G62b：3D 罗盘盘色 id（与 2D luopanColor 同源；缺省琥珀） */
  luopanColor?: string;
  /** 点击穴位回调 */
  onXueClick?: (index: number) => void;
  /** B2610：龙真伪联合裁断（B2607 引擎产出；渲染主脉中点角标） */
  dragonAuthenticity?: { verdict: '真' | '存疑' | '假'; confidence: number; evidence: string } | null;
  /** 点击四象回调 */
  onSymbolClick?: (name: string, score: number) => void;
  /** B5631：2D「标签去重」开关的回写通道（3D 图层面板里也能切） */
  onToggleLabelDedupe?: (visible: boolean) => void;
  /** B5634：理气三件套（2D/3D 地形已有，3D 寻龙此前没有） */
  sandOrientation?: { qinglong?: { type?: string; delta?: number }; baihu?: { type?: string; delta?: number }; delta?: number } | null;
  luMaGuiRen?: { lu?: { dir?: string; angle?: number }; ma?: { dir?: string; angle?: number }; gui?: Array<{ dir?: string; angle?: number }> } | null;
  huangQuan?: { forbidden?: string; angle?: number } | null;
  className?: string;
}

// ═══════════════════════════════════════
// 图层配置
// ═══════════════════════════════════════

/**
 * B5659（复审 MAP-02）—— 经纬折线的 FNV-1a 摘要（32 位足够做"指纹变了没有"）。
 * 导出供单测：**同点数换坐标必须得到不同摘要**。
 */
export function hashLatLngPath(path?: Array<[number, number]> | null): string {
  if (!path || path.length === 0) return '0';
  let h = 0x811c9dc5;
  // 坐标量化到 1e-7°（≈1cm）后再混入；非有限值折 0（`?? 0` 兜不住 NaN，显示层 NaN 闸门会红）
  const fin = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  for (const p of path) {
    const lat = Math.round(fin(p?.[0]) * 1e7);
    const lng = Math.round(fin(p?.[1]) * 1e7);
    h ^= lat & 0xffffffff;
    h = Math.imul(h, 0x01000193);
    h ^= lng & 0xffffffff;
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

const LAYER_CONFIG: { id: YinLayerType; label: string; icon: string }[] = [
  { id: 'terrain', label: '地形', icon: '⛰️' },
  { id: 'dragonVeins', label: '龙脉', icon: '🐉' },
  { id: 'xuePoints', label: '穴位', icon: '📍' },
  { id: 'fourSymbols', label: '四象', icon: '🔮' },
  { id: 'water', label: '水系', icon: '💧' },
  { id: 'compass', label: '罗盘(专业盘面/线框二选一,样式按钮在工具栏)', icon: '🧭' },
  { id: 'qiParticles', label: '龙气', icon: '✨' },
  { id: 'gorges', label: '过峡', icon: '🏔️' },
  { id: 'landmarks', label: '地标(祖山/案朝/明堂/水口)', icon: '🏷️' },
  { id: 'qiField', label: '气场(能量热力+扩散环)', icon: '🌀' },
  { id: 'xueHeatmap', label: '穴场热力(吉凶色带贴地)', icon: '🔥' },
  { id: 'hydrology', label: '水文流向(DEM降雨汇流·动态水滴)', icon: '🌊' },
  { id: 'runoffHeatmap', label: '径流汇流热力(汇水强度色带·洼地阻挡橙红)', icon: '🌡️' },
  { id: 'depressions', label: '洼地积水(溢流水位面·淤积深度)', icon: '💧' },
  { id: 'windField', label: '风场流线(迎风加速/背风风影·流动粒子)', icon: '🌬️' },
  { id: 'ridgeValley', label: '山脊山谷(DEM地形骨架·龙脉对偶)', icon: '⛰️' },
  { id: 'roads', label: '道路(OSM贴地缎带)', icon: '🛣️' },
  { id: 'envFeatures', label: '外环境标注(R2a同步:山体/煞位/高楼)', icon: '🚩' },
  /**
   * B4371（用户反馈"很多可视化没有开关"）：这 6 个图层此前只存在于 `layerVisibility` 状态里，
   * **UI 上没有对应按钮**（只能靠默认值决定看不看得见）—— 现在补上开关。
   */
  { id: 'flowTrails', label: '流动尾迹(nullschool 式：水流/风场，按速度着色)', icon: '🌪️' },
  { id: 'qiArrows', label: '气场箭头(密集箭头沿最陡下降流动，默认关以免遮贴图)', icon: '➡️' },
  { id: 'rain', label: '雨幕(雨滴下落 + 风驱偏斜)', icon: '🌧️' },
  { id: 'compassClassic', label: '罗盘(经典盘面线框)', icon: '🧭' },
  /**
   * B4372：**移除"群山"开关** —— `layers.get('mountains')` 在引擎里 **0 处写入**（山体阴影只在 2D
   * `Terrain3DView` 里实现），留一个"打开也看不到东西"的按钮比没有更糟（用户会以为功能坏了）。
   * 判据：**每个图层开关必须能对应到引擎里 >=1 处写入**（见 `b4372` 锁）。
   */
  { id: 'xingjia', label: '形家要素标注(穴星/蝉翼砂/球檐等)', icon: '📐' },
];

/**
 * B5631 —— 底部图例条目（**每条绑定一个图层**，关闭时压暗）。
 * 标签文字与旧版逐字一致（b4674/b4745/b4737 的锁按文本断言），只多了 `layer` 绑定。
 */
const LEGEND_ITEMS: { label: string; dot: string; layer: YinLayerType }[] = [
  { label: '主龙', dot: 'w-2 h-2 rounded-full bg-red-500', layer: 'dragonVeins' },
  { label: '支龙', dot: 'w-2 h-2 rounded-full bg-amber-500', layer: 'dragonVeins' },
  { label: '砂龙', dot: 'w-2 h-2 rounded-full bg-slate-400', layer: 'dragonVeins' },
  { label: '气场流动(白箭头·合成示意)', dot: 'w-2 h-2 rounded-full bg-white', layer: 'qiArrows' },
  { label: '水系', dot: 'w-2 h-2 rounded-full bg-blue-500', layer: 'water' },
  { label: '道路(土路)', dot: 'w-2 h-2 rounded-full bg-[#a16207]', layer: 'roads' },
  { label: '桥梁(截气/渡水)', dot: 'w-2 h-2 rounded-full bg-[#00bfff]', layer: 'roads' },
  { label: '候选穴(脉冲环)', dot: 'w-2 h-2 rounded-full border-2 border-red-500', layer: 'xuePoints' },
  { label: '穴位', dot: 'w-2 h-2 rounded-full bg-[#ffd700]', layer: 'xuePoints' },
  { label: '祖山链', dot: 'w-2 h-2 rounded-full bg-[#9333ea]', layer: 'landmarks' },
  { label: '案山', dot: 'w-2 h-2 rounded-full bg-emerald-500', layer: 'fourSymbols' },
  { label: '明堂', dot: 'w-2 h-2 rounded-full bg-[#fbbf24]', layer: 'landmarks' },
  { label: '径流热力', dot: 'w-2 h-2 rounded-full bg-orange-500', layer: 'runoffHeatmap' },
  { label: '风场流线', dot: 'w-2 h-2 rounded-full bg-[#7dd3fc]', layer: 'windField' },
  { label: '风向箭头(青·风口加大)', dot: 'w-2 h-2 rounded-full bg-[#67e8f9]', layer: 'windField' },
  { label: '山脊骨架', dot: 'w-2 h-2 rounded-full bg-[#d97706]', layer: 'ridgeValley' },
  { label: '山谷骨架', dot: 'w-2 h-2 rounded-full bg-[#22d3ee]', layer: 'ridgeValley' },
  { label: '洼地积水', dot: 'w-2 h-2 rounded-full bg-[#38bdf8]', layer: 'depressions' },
  { label: '形家圆环(球檐/蝉翼砂等)', dot: 'w-2 h-2 rounded-full bg-[#a78bfa]', layer: 'xingjia' },
  { label: '流动尾迹(水/风)', dot: 'w-2 h-2 rounded-full bg-[#a5f3fc]', layer: 'flowTrails' },
  { label: '龙格未定', dot: 'w-2 h-2 rounded-full border-2 border-[#94a3b8]', layer: 'landmarks' },
  { label: '朝案未检出', dot: 'w-2 h-2 rounded-full border-2 border-[#9c27b0]', layer: 'landmarks' },
];

type ViewPreset = 'overview' | 'top' | 'dragonTrace' | 'xue' | 'east' | 'south' | 'west' | 'north';

/**
 * B5631 —— 3D 图层**默认可见性**（纯数据，供「默认」按钮复位；与图例/清单同源）。
 *
 * 用户反馈「很多阴宅元素不显示/不可见」→ 实测（秦始皇陵，默认设置）：23 个图层里 **10 个默认关**
 * （罗盘、龙气、过峡、气场、穴场热力、风场、径流热力、气场箭头、形家、经典罗盘），
 * 而底部图例把这些颜色都列了出来 ⇒ **图例上有、画面上没有**。
 * 默认关的理由不变（整屏铺色/密集几何会挡住卫星贴图），但入口必须是**可读的名字**而不是只有 emoji。
 */
const DEFAULT_LAYER_VISIBILITY: Record<string, boolean> = {
  // 默认开 地形+龙脉+穴位+四象+地标(明堂/水口)+穴场热力，其余按需手动开启
  terrain: true,
  dragonVeins: true,
  xuePoints: true,
  fourSymbols: true,
  water: true, // B1208：默认开（用户二轮反馈「真实大河未被标识为水脉」——水系缎带+光晕+来去水标签默认可见）
  compass: false,
  compassClassic: false,
  qiParticles: false,
  mountains: false,
  gorges: false,
  landmarks: true,
  qiField: false,
  xueHeatmap: false,   // B4338：大片热力着色会盖住卫星贴图（用户：'完全看不到卫星材质'）⇒ 默认关，需要时手动开
  roads: true,
  envFeatures: true,
  hydrology: true, // B1026：DEM 水文动态流向（默认开，直观表达水流向）
  runoffHeatmap: false, // B4338：同上——整屏热力色带压住影像；默认关（面板里可开）
  depressions: true,   // B1027：洼地积水面（默认开）
  windField: false,    // B4337：改为默认关 —— 风的方向/流速由**流动尾迹**表达（静态流线会挡住卫星贴图）
  ridgeValley: true,   // B1050：DEM 山脊/山谷骨架（龙脉走向对偶校验，默认开）
  rain: true,          // B1158：雨幕图层（随水文图层同开同关；雨强/风驱随情景联动）
  qiArrows: false,     // B4337：改为默认关 —— 密集箭头铺满地形，用户反馈'完全看不到卫星贴图的材质'；需要时手动开
  xingjia: false,      // M2-T2.3 形家要素标注图层（默认关闭）
  flowTrails: true,    // B4337：nullschool 式流动尾迹（默认开——方向/流速靠运动表达，静态风场/箭头默认隐藏）
};

/**
 * B5665（复审 §07 向量场预设）—— 三套互斥预设 + 默认。
 *
 * 口径（与复审一致）：预设**只改图层显隐**，不改材质/光照/相机；用户手动改任意层后即"自定义"。
 * 「向量演示」里的白箭头是**合成方向**（DEM 坡降 + 向心/脉线引导），只用于示意，不参与评分；
 * 图例与面板都标「示意」，导出也不得据此宣称实测风向/流速。
 */
export type LayerPreset = 'default' | 'terrainCheck' | 'vectorDemo' | 'satelliteCheck';

export const PRESET_LABEL: Record<LayerPreset, string> = {
  default: '默认',
  terrainCheck: '地形核验',
  vectorDemo: '向量演示',
  satelliteCheck: '卫星查证',
};

const PRESET_OVERRIDES: Record<Exclude<LayerPreset, 'default'>, Partial<Record<YinLayerType, boolean>>> = {
  // 中性晕渲 + 原河岸：关掉所有装饰层与合成向量
  terrainCheck: {
    terrain: true, dragonVeins: true, xuePoints: true, water: true, fourSymbols: false,
    compass: false, compassClassic: false, qiParticles: false, qiArrows: false, qiField: false,
    mountains: false, gorges: false, landmarks: true, xueHeatmap: false, roads: false,
    envFeatures: false, hydrology: false, runoffHeatmap: false, depressions: false,
    windField: false, ridgeValley: false, rain: false, xingjia: false, flowTrails: false,
  },
  // 白箭头 + 四象/穴环：关掉压住底图的尾迹/热力/雨幕/道路辅助
  vectorDemo: {
    terrain: true, dragonVeins: true, xuePoints: true, water: true, fourSymbols: true,
    compass: false, compassClassic: false, qiParticles: false, qiArrows: true, qiField: false,
    mountains: false, gorges: false, landmarks: true, xueHeatmap: false, roads: false,
    envFeatures: false, hydrology: false, runoffHeatmap: false, depressions: false,
    windField: false, ridgeValley: false, rain: false, xingjia: false, flowTrails: false,
  },
  // 卫星查证：保留影像与尾迹，弱化其它
  satelliteCheck: {
    terrain: true, dragonVeins: true, xuePoints: true, water: true, fourSymbols: true,
    compass: false, compassClassic: false, qiParticles: false, qiArrows: false, qiField: false,
    mountains: false, gorges: false, landmarks: true, xueHeatmap: false, roads: false,
    envFeatures: false, hydrology: false, runoffHeatmap: false, depressions: false,
    windField: false, ridgeValley: false, rain: false, xingjia: false, flowTrails: true,
  },
};

/** 纯函数：给定预设返回完整可见性表（可单测；不依赖组件状态） */
export function resolvePresetLayers(preset: LayerPreset): Record<string, boolean> {
  const base: Record<string, boolean> = { ...DEFAULT_LAYER_VISIBILITY };
  if (preset === 'default') return base;
  return { ...base, ...PRESET_OVERRIDES[preset] };
}

// ═══════════════════════════════════════
// 组件
// ═══════════════════════════════════════

export default function YinTerrain3DScene({
  dem,
  dragonVeins = [],
  xuePoints = [],
  fourSymbols,
  waterFeatures = [],
  facing,
  activeXueIndex = 0,
  exaggeration,
  hydrologySteepFade,
  ancestorChain,
  advisoryMarks,
  tableMountain,
  facingMountain,
  leShan,
  guiShan,
  qinXing,
  mountainLayers,
  mountainLayersBasis,
  mingTangCenter,
  mingTangArea,
  waterGate,
  dragonFeatures,
  kaizhangPoints,
  dragonAuthenticity,
  xueHeatmap,
  osmWaterBodies,
  osmRoads,
  osmBuildings,   // B4513
  osmStructures,
  osmDegraded,
  osmDegradedDetail,
  envFeatures,
  xingjiaElements,
  satelliteOverlay = true,
  enhancedLighting = false,
  layers,
  luopanLayers = 5,
  luopanOpacity = 0.6,
  luopanSize = 250,
  luopanColor,
  onXueClick,
  onSymbolClick,
  onToggleLabelDedupe,
  sandOrientation,
  luMaGuiRen,
  huangQuan,
  className = '',
}: YinTerrain3DSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<YinTerrain3DEngine | null>(null);
  const [currentView, setCurrentView] = useState<ViewPreset>('overview');
  const [dragonForm, setDragonForm] = useState('');
  const [tracePlaying, setTracePlaying] = useState(false);

  // B1157：本地正射影像导入状态（File API 全本地解析）
  const orthoInputRef = useRef<HTMLInputElement | null>(null);
  const [orthoInfo, setOrthoInfo] = useState<{ mPerPx: number; degraded: boolean } | null>(null);
  const [orthoError, setOrthoError] = useState<string | null>(null);
  const handleOrthoFile = useCallback(async (file: File) => {
    try {
      setOrthoError(null);
      const ortho = await parseOrthoGeoTiff(await file.arrayBuffer());
      await engineRef.current?.applyOrthoTexture(ortho);
      setOrthoInfo({ mPerPx: ortho.mPerPx, degraded: ortho.degraded });
    } catch (e) {
      setOrthoInfo(null);
      setOrthoError(e instanceof Error ? e.message : '正射解析失败');
    }
  }, []);
  // R15-T1.10：卫星影像贴图开关（默认开启；切换走引擎 setSatelliteOverlay 运行时应用，免重建）
  const [satEnabled, setSatEnabled] = useState(satelliteOverlay);
  // G62：罗盘样式二选一（专业 33 层盘面 / 旧版线框），localStorage 持久化；默认专业
  const [compassStyle, setCompassStyle] = useState<'professional' | 'classic'>(() =>
    localStorage.getItem('yin_compass_style') === 'classic' ? 'classic' : 'professional',
  );
  const [layerVisibility, setLayerVisibility] = useState<Record<YinLayerType, boolean>>(() => ({ ...DEFAULT_LAYER_VISIBILITY } as Record<YinLayerType, boolean>));
  /** B5699（用户反馈）：底部图例默认**收起**（31 条图例展开时铺成多行遮住地图底部） */
  const [legendOpen, setLegendOpen] = useState(false);
  /** B5665：当前预设（手动改层后置 custom，按钮高亮同步） */
  const [layerPreset, setLayerPreset] = useState<LayerPreset | 'custom'>('default');
  /** B5631：具名图层面板开关（23 个 emoji 按钮只有悬停才知道是什么，默认关的图层必须有可读入口） */
  const [layerPanelOpen, setLayerPanelOpen] = useState(false);
  /** B5638：工具栏可收起（用户 P2："3D 工具栏占画面约 1/4"）；状态持久化 */
  const [toolbarCollapsed, setToolbarCollapsed] = useState(() => localStorage.getItem('yin3d_toolbar_collapsed') === '1');
  const toggleToolbar = (v: boolean) => {
    setToolbarCollapsed(v);
    try { localStorage.setItem('yin3d_toolbar_collapsed', v ? '1' : '0'); } catch { /* 隐私模式忽略 */ }
  };
  /**
   * B5631 —— **本场景的浮层要避开面板的 top-left/top-right 插槽**。
   *
   * 现场：阴宅面板的「数据输入」是 `OverlaySlot slot="top-left"`（宽 280 / 收起 36，zIndex 1000），
   * 而 3D 场景的工具栏（视角/动画/图层 emoji/☰）是 `absolute top-3 left-3`（无 z-index）——
   * **被面板整块盖住**：Playwright 点 ☰ 直接被 `<button role="combobox">` 拦截（pointer-events），
   * 真实用户也点不到 ⇒ 图层开不了、只看得见默认开的那几层（用户反馈"很多元素不可见"）。
   *
   * 做法：运行时量插槽矩形（随折叠/换面板自动变），把自身浮层 left/right 让开。
   */
  const [uiInset, setUiInset] = useState<{ left: number; right: number }>({ left: 0, right: 0 });
  const [selectedInfo, setSelectedInfo] = useState<{ type: string; data: any } | null>(null);
  // B1130：降雨/风场情景（默认中雨/迎面风 = 现状口径，向后兼容）
  const [rainScenarioId, setRainScenarioId] = useState<RainScenarioId>('steady');
  // B1342：动画速度总控（spec⑤ 全局流速倍率，滑条直调 engine.flowSpeedScale；ref 供引擎重建时读取）
  const [animSpeed, setAnimSpeed] = useState(1);
  const animSpeedRef = useRef(1);
  animSpeedRef.current = animSpeed;
  // B1570：逐图层动画速度状态（规格⑤；ref 供重建时传入引擎 config.layerSpeeds）
  const [layerSpeeds, setLayerSpeeds] = useState<{ water: number; qi: number; wind: number; dragon: number }>({
    water: 1, qi: 1, wind: 1, dragon: 1,
  });
  const layerSpeedsRef = useRef(layerSpeeds);
  layerSpeedsRef.current = layerSpeeds;
  const rainScenario = RAIN_SCENARIOS.find((s) => s.id === rainScenarioId) ?? RAIN_SCENARIOS[1];
  const [windScenarioId, setWindScenarioId] = useState<WindScenarioId>('facing');
  /**
   * B1026：DEM 水文分析（降雨汇流）——供「水文流向」图层使用。
   * 仅在 3D 场景挂载时计算（本组件即 3D 视图专属），按 DEM 引用缓存。
   * 大网格加保护：超过 25 万格（约 500×500）时跳过，避免主线程长阻塞。
   */
  const hydrologyFlow = useMemo(() => {
    const cells = dem?.width && dem?.height ? dem.width * dem.height : 0;
    if (cells === 0 || cells > 250000) return undefined;
    try {
      return simulateRainfallRunoff(dem, {
        intensityMmPerHour: rainScenario.intensityMmPerHour,
        durationMinutes: rainScenario.durationMinutes,
      });
    } catch {
      return undefined;
    }
  }, [dem, rainScenario]);

  /**
   * B1050：DEM 山脊/山谷骨架线——龙脉/汇水的**真实地形对偶**。
   * 与水文分析同一大网格保护（>25 万格跳过）；确定性输出，不参与评分。
   */
  const ridgeValleyLines = useMemo(() => {
    const cells = dem?.width && dem?.height ? dem.width * dem.height : 0;
    if (cells === 0 || cells > 250000) return undefined;
    try {
      return extractRidgeValleyLines(dem, { maxLines: 14 });
    } catch {
      return undefined;
    }
  }, [dem]);

  /** B1429：缠护脊线——主龙脉两侧次级山脊（与 countWrappingLayers 同口径，advisory-only）。
   *  同一大网格保护（>25 万格跳过）；主脉 path ≥3 才计算。 */
  const wrappingRidges = useMemo(() => {
    const cells = dem?.width && dem?.height ? dem.width * dem.height : 0;
    const mainVein = (dragonVeins ?? []).find((v) => v.level === 'main') ?? (dragonVeins ?? [])[0];
    if (cells === 0 || cells > 250000 || !mainVein || (mainVein.path?.length ?? 0) < 3) return undefined;
    try {
      return extractWrappingRidges(mainVein.path as [number, number][], dem, { layerLimit: 2 });
    } catch {
      return undefined;
    }
  }, [dem, dragonVeins]);

  /** B3788：DEM 缺块（服务端 coverage.complete=false）——3D 侧也要说，且要指出位置（引擎画高亮面） */
  const coverageGap = useMemo(() => {
    const pc = (dem as { metadata?: { partialCoverage?: { tilesOk: number; tilesTotal: number; failed: number; timedOut?: number; failedRects?: number[][] } } })?.metadata?.partialCoverage;
    if (!pc || !(pc.failed > 0)) return null;
    return pc;
  }, [dem]);

  /** B3414：平洋龙法/兜底脉——2D 面板已有「平洋龙法」行与低置信警示，3D 侧此前零消费（跨视图不一致） */
  const plainDragonInfo = useMemo(() => {
    const veins = dragonVeins ?? [];
    const mainVein = veins.find((v) => v.level === 'main') ?? veins[0];
    if (!mainVein?.plainDragon && !mainVein?.plainFallback) return null;
    return {
      fallback: !!mainVein.plainFallback,
      pd: mainVein.plainDragon ?? null,
    };
  }, [dragonVeins]);

  /** B1027：洼地/汇水盆地（溢流水位面用）；同样按 DEM 缓存 + 大网格守卫 */
  const depressionResult = useMemo(() => {
    const cells = dem?.width && dem?.height ? dem.width * dem.height : 0;
    if (cells === 0 || cells > 250000) return undefined;
    try {
      return detectDepressions(dem, { minDepth: 1.5 });
    } catch {
      return undefined;
    }
  }, [dem]);

  /**
   * B1031：DEM 汇流**水口**估值 —— 取汇出口（边界出流/内流洼地）中
   * 「汇水面积大且距穴近」者，作为水口候选（形法以水口为收水关拦之要）。
   * 参照点优先取当前活动穴位；无穴位时退回网格中心。
   */
  const waterGateEstimate = useMemo(() => {
    const cells = dem?.width && dem?.height ? dem.width * dem.height : 0;
    if (cells === 0 || cells > 250000) return undefined;
    try {
      const outlets = findRunoffOutlets(dem, { maxOutlets: 60 });
      if (!outlets.length) return undefined;
      let refCell: number | undefined;
      const xue = xuePoints?.[activeXueIndex];
      const ll = (xue as { position?: [number, number]; coord?: [number, number] } | undefined);
      const pos = ll?.position ?? ll?.coord;
      if (pos && dem.bbox) {
        const [lat, lng] = pos;
        const [minLng, minLat, maxLng, maxLat] = dem.bbox;
        const c = Math.round(((lng - minLng) / (maxLng - minLng)) * dem.width - 0.5);
        const r = Math.round(((maxLat - lat) / (maxLat - minLat)) * dem.height - 0.5);
        if (c >= 0 && c < dem.width && r >= 0 && r < dem.height) refCell = r * dem.width + c;
      }
      return estimateWaterGateFromRunoff(dem, outlets, refCell);
    } catch {
      return undefined;
    }
  }, [dem, xuePoints, activeXueIndex]);

  /**
   * B1032：水口**双口径互参** —— DEM 汇流口径（B1031）与既有形法/要素口径互校，
   * 结果作为判读文案附在水口标签上（方位相近则互为印证；分岐则提示实地核验）。
   */
  const waterGateCrossCheck = useMemo(() => {
    if (!dem) return undefined;
    try {
      return crossCheckWaterGate({
        demGate: waterGateEstimate
          ? { coord: waterGateEstimate.outlet.coord, bearingDeg: waterGateEstimate.bearingDeg, areaKm2: waterGateEstimate.areaKm2 }
          : null,
        osmGate: waterGate ? { position: waterGate.position, isLocked: waterGate.isLocked } : null,
      });
    } catch {
      return undefined;
    }
  }, [dem, waterGateEstimate, waterGate]);
  /**
   * B1036：**形法标注**（3D）——把 B1034 龙水交会与 B1035 峡中水法的**关系判读**
   * 挂到空间位置上（与 B1030 标签体系共用 makeTextSprite），使面板结论可在三维中定位。
   */
  const fengshuiAnnotations = useMemo(() => {
    if (!dem) return [];
    const out: Array<{ pos: [number, number]; text: string; tone: 'good' | 'caution' | 'bad' | 'neutral'; detail?: string }> = [];
    try {
      // B1051：龙脉主脉 × DEM 山脊骨架一致性（advisory-only，定位在主脉中点）
      try {
        const cc = crosscheckDragonWithRidges(dragonVeins, ridgeValleyLines?.ridges, dem);
        const mainVein = (dragonVeins ?? []).find((v) => v.level === 'main' && !v.synthetic);
        const mid = mainVein?.path?.[Math.floor((mainVein.path?.length ?? 0) / 2)];
        if (cc && mid) {
          out.push({
            pos: [mid[0], mid[1]],
            text: `龙脊对偶：${cc.level}（${Math.round(cc.onRidgeRatio * 100)}% 贴脊·均偏 ${Math.round(cc.meanDeviationM)}m）`,
            tone: cc.level === '贴合' ? 'good' : cc.level === '基本贴合' ? 'caution' : 'bad',
          });
          // B1151：偏脊段定位标注——取偏离最大的 ≤6 个采样点（超容差者），
          // 按弧长采样比例映射回主脉 path 落位（采样点 i/(N-1) → path 均匀取样），
          // 与聚合计互参：哪里偏、偏多少一目了然（供卫星影像人工复核定位）
          if (mainVein?.path?.length >= 2 && cc.deviationsM?.length) {
            const N = cc.deviationsM.length;
            const worst = cc.deviationsM
              .map((d, i) => ({ d, i }))
              .filter(({ d }) => d > cc.toleranceM)
              .sort((a, b) => b.d - a.d)
              .slice(0, 6); // trunc-ok: 3D 标注只取最差 6 个（性能配额）
            for (const { d, i } of worst) {
              const f = (i / (N - 1)) * (mainVein.path.length - 1);
              const i0 = Math.min(mainVein.path.length - 1, Math.floor(f));
              const i1 = Math.min(mainVein.path.length - 1, i0 + 1);
              const frac = f - i0;
              const lng = mainVein.path[i0][0] + (mainVein.path[i1][0] - mainVein.path[i0][0]) * frac;
              const lat = mainVein.path[i0][1] + (mainVein.path[i1][1] - mainVein.path[i0][1]) * frac;
              out.push({
                pos: [lng, lat],
                text: `偏脊 ${Math.round(d)}m（#${i + 1}/${N}）`,
                tone: 'bad',
              });
            }
          }
        }
      } catch { /* advisory-only：判读失败不阻断场景 */ }
      // B1052：OSM 水系 × DEM 谷线一致性（advisory-only，定位在首条水系中点）
      try {
        const wc = crosscheckWaterWithValleys(waterFeatures, ridgeValleyLines?.valleys, dem);
        const firstWater = (waterFeatures ?? []).find((w) => (w?.path?.length ?? 0) >= 2);
        const wMid = firstWater?.path?.[Math.floor(firstWater.path.length / 2)];
        if (wc && wMid) {
          out.push({
            pos: [wMid[1], wMid[0]], // WaterFeature.path [lat,lng] ⇒ 标注 [lng,lat]
            text: `水谷对偶：${wc.level}（${Math.round(wc.onValleyRatio * 100)}% 沿谷·均偏 ${Math.round(wc.meanDeviationM)}m）`,
            tone: wc.level === '贴合' ? 'good' : wc.level === '基本贴合' ? 'caution' : 'bad',
          });
        }
      } catch { /* advisory-only：判读失败不阻断场景 */ }
      // B1056：入首段 × 主脊走向角度级对偶（advisory-only，定位在入首段中点）
      try {
        const bc = crosscheckDragonRidgeBearing(dragonVeins, ridgeValleyLines?.ridges);
        const mainVein = (dragonVeins ?? []).find((v) => v.level === 'main' && !v.synthetic);
        const ap = mainVein?.path?.slice(Math.max(0, (mainVein.path?.length ?? 0) - 4));
        const am = ap?.[Math.floor(ap.length / 2)]; // [lng,lat]
        if (bc && am) {
          out.push({
            pos: [am[0], am[1]],
            text: `入首对偶：${bc.level}（轴差 ${Math.round(bc.angleDiffDeg)}°·脊距 ${Math.round(bc.proximityM)}m）`,
            tone: bc.level === '同轴' ? 'good' : bc.level === '斜交' ? 'caution' : 'bad',
          });
        }
      } catch { /* advisory-only：判读失败不阻断场景 */ }
      // B1062：山径 × 山脊「路随山走」距离级对偶（advisory-only，定位在首条山径中点）
      try {
        const tr = crosscheckTrailsWithRidges(
          (osmRoads ?? []).filter((r) => r.isTrail),
          ridgeValleyLines?.ridges,
        );
        const firstTrail = (osmRoads ?? []).find((r) => r.isTrail && (r.coordinates?.length ?? 0) >= 2);
        const tm = firstTrail?.coordinates?.[Math.floor((firstTrail.coordinates?.length ?? 1) / 2)]; // [lat,lng]
        if (tr && tm) {
          out.push({
            pos: [tm[1], tm[0]],
            text: `山径对偶：${tr.level}（${Math.round(tr.onRidgeRatio * 100)}%·${tr.trailCount} 条）`,
            tone: tr.level === '贴合' ? 'good' : tr.level === '基本贴合' ? 'caution' : 'bad',
          });
        }
      } catch { /* advisory-only：判读失败不阻断场景 */ }

      // B1063：水口流向 × 谷线角度级对偶（advisory-only，定位在水系去水段中点）
      try {
        const wvb = crosscheckWaterValleyBearing(waterFeatures, ridgeValleyLines?.valleys);
        const w = (waterFeatures ?? []).find((x) => (x.path?.length ?? 0) >= 3);
        const wm = w?.path?.[Math.floor((w.path!.length - 1) / 2)]; // [lat,lng]
        if (wvb && wm) {
          // B1066：雨季水情联动——主河道级汇流时水口对偶附雨季复核提示
          const rain = hydrologyFlow
            ? linkRainfallToWatergate(waterFeatures, hydrologyFlow.flowClass, hydrologyFlow.peakFlowM3s, dem)
            : null;
          out.push({
            pos: [wm[1], wm[0]],
            text: `水口对偶：${wvb.level}（轴差 ${wvb.angleDiffDeg}°）`,
            tone: wvb.level === '同轴' ? 'good' : wvb.level === '斜交' ? 'caution' : 'bad',
            detail: rain?.caveat ?? undefined,
          });
        }


      // B1067：穴场标高 × 洼地/溢流水位联动（浸葬/侧临洼地提示，advisory-only）
      try {
        // B1077：逐穴排水标注（cap 5，防标注拥挤）
        for (let xi = 0; xi < Math.min(5, xuePoints?.length ?? 0); xi++) {
          const x0 = xuePoints![xi];
          const sd = depressionResult
            ? assessSiteDrainage(x0.coordinates, depressionResult, dem)
            : null;
          if (sd && sd.level && sd.caveat) {
            const p = x0.coordinates;
            out.push({
              pos: [p[1], p[0]],
              text: `穴${xi + 1}排水：${sd.level}`,
              tone: sd.level === '浸葬风险' ? 'bad' : 'caution',
              detail: sd.caveat,
            });
          }
        }
      } catch { /* advisory-only：判读失败不阻断场景 */ }      } catch { /* advisory-only：判读失败不阻断场景 */ }
      const vein = (dragonVeins ?? []).find((v) => (v?.path?.length ?? 0) >= 2);
      const waterPath = (waterFeatures ?? []).find((w) => (w?.path?.length ?? 0) >= 2)?.path;
      const xue = xuePoints?.[activeXueIndex] as { position?: [number, number]; coord?: [number, number] } | undefined;
      const xuePos = xue?.position ?? xue?.coord ?? null;

      // ① 龙水交会
      if (vein?.path?.length && waterPath) {
        const m = analyzeDragonWaterMeeting({ veinPath: vein.path, waterPath, xuePos });
        if (m) {
          const tone: 'good' | 'caution' | 'bad' | 'neutral' =
            m.relation === 'meet' ? 'good' : m.relation === 'parallel' ? 'bad' : m.relation === 'perpendicular' ? 'caution' : 'neutral';
          const tag =
            m.relation === 'meet' ? '龙水交会'
              : m.relation === 'parallel' ? '龙水顺行'
                : m.relation === 'perpendicular' ? '水正交龙'
                  : m.relation === 'near' ? '龙水邻近' : '龙水相隔远';
          out.push({
            pos: m.at,
            text: `${tag}（${m.gapM}m / ${Math.round(m.crossingAngleDeg)}°）`,
            tone,
          });
        }
      }

      // ③ B1037：坐向 ↔ 水口方位一致性（水口宜下手/关锁，忌当面直去）
      if (waterGateEstimate && typeof facing === 'number') {
        const ow = analyzeOrientationWaterRelation({
          sittingDeg: facing + 180, // 坐山 = 向首对冲
          facingDeg: facing,
          waterGateBearingDeg: waterGateEstimate.bearingDeg,
        });
        const tone: 'good' | 'caution' | 'bad' | 'neutral' =
          ow.relation === 'descending' ? 'good'
            : ow.relation === 'at-facing' ? 'bad'
              : ow.relation === 'at-sitting' ? 'caution' : 'neutral';
        const tag =
          ow.relation === 'at-facing' ? '水口当面'
            : ow.relation === 'at-sitting' ? '水口在坐山方'
              : ow.relation === 'descending' ? '水口在下手' : '水口在上手';
        out.push({
          pos: waterGateEstimate.outlet.coord,
          text: `${tag}（相对向首 ${Math.round(ow.relativeToFacingDeg)}°）`,
          tone,
        });
      }

      // ② 峡中水法（取首个过峡）
      const gorge = (dragonFeatures?.gorge ?? dragonFeatures?.gorgeMorphs?.[0]?.pos) as [number, number] | undefined;
      const waterPaths = (waterFeatures ?? []).map((w) => w?.path).filter((p): p is [number, number][] => Array.isArray(p) && p.length >= 2);
      if (gorge && waterPaths.length) {
        const gw = analyzeGorgeWaterRelation({ gorgePos: gorge, veinPath: vein?.path, waterPaths });
        const tone: 'good' | 'caution' | 'bad' | 'neutral' =
          gw.relation === 'water-along' ? 'good' : gw.relation === 'water-cross' ? 'bad' : gw.relation === 'water-near' ? 'caution' : 'neutral';
        const tag =
          gw.relation === 'water-along' ? '峡中水护送'
            : gw.relation === 'water-cross' ? '峡中水横交'
              : gw.relation === 'water-near' ? '峡近水' : '峡中无水';
        out.push({ pos: gorge, text: tag, tone });
      }
    } catch {
      return out;
    }
    // B2610：龙真伪角标（人子须知 L476「只入首近穴数节内察之」——定位于主脉中点，入首近穴段视觉对位）
    try {
      const da = dragonAuthenticity as { verdict: '真' | '存疑' | '假'; confidence: number; evidence: string } | null | undefined;
      if (da) {
        const mainVein = (dragonVeins ?? []).find((v) => v.level === 'main' && !v.synthetic);
        const mid = mainVein?.path?.[Math.floor((mainVein.path?.length ?? 0) / 2)];
        if (mid) {
          out.push({
            pos: [mid[0], mid[1]],
            text: `龙真伪：${da.verdict}（${Math.round(da.confidence * 100)}%）`,
            tone: da.verdict === '真' ? 'good' : da.verdict === '假' ? 'bad' : 'caution',
          });
        }
      }
    } catch { /* 角标失败不阻断其余标注 */ }
    return out;
  }, [dem, dragonVeins, waterFeatures, xuePoints, activeXueIndex, dragonFeatures, facing, waterGateEstimate, dragonAuthenticity]);
  /** B1038：「水法四步」汇总（水口/互参/关拦/坐向）——供覆盖层卡片与复制导出 */
  const waterMethodSummary = useMemo(
    () => summarizeWaterMethod({
      demGate: waterGateEstimate ?? null,
      crossCheck: waterGateCrossCheck ?? null,
      lockAdvisory: (() => {
        const sands = (dragonFeatures?.waterMouthSands ?? []) as Array<{ kind?: string }>;
        const kinds = sands.map((x) => x?.kind ?? '').filter(Boolean);
        const adv = waterGateLockAdvisory({ sandKinds: kinds, isLocked: waterGate?.isLocked });
        return adv.level === 'unknown' ? null : adv;
      })(),
      orientation: (waterGateEstimate && typeof facing === 'number')
        ? analyzeOrientationWaterRelation({
          sittingDeg: facing + 180,
          facingDeg: facing,
          waterGateBearingDeg: waterGateEstimate.bearingDeg,
        })
        : null,
    }),
    [waterGateEstimate, waterGateCrossCheck, dragonFeatures, waterGate, facing],
  );

  /** B1027：地形风场（默认风向取当前朝向的对向 = 迎面来风，便于风水「藏风」判读）；
   *  B1130：风情景可切换（迎面/冬夏季风/昼夜山谷风），resolveWindScenario 解析风向风速。
   *  B1213：风障要素接入——OSM 水体/道路 + 外环境标注（山体/建筑/植被）作为上游遮蔽源，
   *  风被阻挡变向（诚实化：强度为类型缺省经验值非实测；缺省数据时不启用，行为同纯地形风场）。 */
  const windFieldResult = useMemo(() => {
    const cells = dem?.width && dem?.height ? dem.width * dem.height : 0;
    if (cells === 0 || cells > 250000) return undefined;
    try {
      const sc = resolveWindScenario(dem, facing, windScenarioId);
      const obstacles: import('../../engine/fengshui/yin/hydrology_flow').WindObstacle[] = [];
      for (const wb of osmWaterBodies ?? []) {
        if ((wb.coordinates?.length ?? 0) >= 2) obstacles.push({ kind: 'water', coords: wb.coordinates, strength: 0.3, nominalHeightM: 0 });
      }
      for (const rd of osmRoads ?? []) {
        if (rd.isTrail) continue; // 山路/步道无风障意义
        if ((rd.coordinates?.length ?? 0) >= 2) obstacles.push({ kind: 'road', coords: rd.coordinates, strength: 0.25, nominalHeightM: 0 });
      }
      for (const ef of envFeatures ?? []) {
        if (!ef.enabled || ef.points.length === 0) continue;
        if (ef.type === 'mountain') obstacles.push({ kind: 'mountain', coords: ef.points, strength: 0.8, nominalHeightM: ef.height ?? 60 });
        else if (ef.type === 'building') obstacles.push({ kind: 'building', coords: ef.points, strength: 0.6, nominalHeightM: ef.height ?? 15 });
        else if (ef.type === 'water') obstacles.push({ kind: 'water', coords: ef.points, strength: 0.3, nominalHeightM: 0 });
        else if (ef.type === 'road') obstacles.push({ kind: 'road', coords: ef.points, strength: 0.25, nominalHeightM: 0 });
      }
      return computeWindExposure(dem, {
        windDirDeg: sc.windDirDeg,
        windSpeedMs: sc.windSpeedMs,
        obstacles: obstacles.length > 0 ? obstacles : undefined,
      });
    } catch {
      return undefined;
    }
  }, [dem, facing, windScenarioId, osmWaterBodies, osmRoads, envFeatures]);
  // 龙脉线宽比例（用户可调，默认 0.8 → 更细更亮眼）
  const [dragonLineScale, setDragonLineScale] = useState(0.8);
  const dragonLineScaleRef = useRef(dragonLineScale);
  dragonLineScaleRef.current = dragonLineScale;
  // R4：垂直夸张滑杆显示值（null=引擎尚未就绪；初始取引擎自适应结果）
  /**
   * B5638 —— **夸张倍数持久化**（用户 P1："4.0× 改回只剩 2.2×，不是原来的 2.5×"）。
   *
   * 现场：`setExaggeration` 把 `exaggerationManual=true` 写进**引擎实例**，
   * 而引擎在 dem/数据变化时会重建（`updateTerrain` 只保留 config，`exaggerationManual` 是实例字段）
   * ⇒ 重建后回到"自适应"值（2.2×）。这里把用户手动值存 localStorage，并在建引擎时传回。
   */
  const [exagDisplay, setExagDisplay] = useState<number | null>(() => {
    const raw = Number(localStorage.getItem('yin3d_exaggeration'));
    return Number.isFinite(raw) && raw >= 0.5 && raw <= 4 ? raw : null;
  });
  /** B4639：淡化陡坡水文水带（**默认关**；只影响 hydrology 层） */
  const [steepFade, setSteepFade] = useState<boolean>(hydrologySteepFade ?? false);
  // 供引擎重建时同步图层可见性（避免把 layerVisibility 加入初始化 effect 依赖导致重建）
  const layerVisibilityRef = useRef(layerVisibility);
  layerVisibilityRef.current = layerVisibility;
  // G62：双罗盘去重——引擎保留两个图层（compass/compassClassic），可见性按
  // "罗盘开关 × 样式二选一"合成：professional→compass，classic→compassClassic
  const effectiveLayerVisibility = useMemo(() => {
    const base: Record<YinLayerType, boolean> = { ...layerVisibility };
    const compassOn = layerVisibility.compass;
    base.compass = compassOn && compassStyle === 'professional';
    base.compassClassic = compassOn && compassStyle === 'classic';
    return base;
  }, [layerVisibility, compassStyle]);
  // G62：3D 罗盘参数最新值 ref（dem 重建时读取，避免闭包旧值）
  const luopanParamsRef = useRef({ layers: luopanLayers, opacity: luopanOpacity, size: luopanSize, theme: getLuopanTheme(luopanColor) });
  luopanParamsRef.current = { layers: luopanLayers, opacity: luopanOpacity, size: luopanSize, theme: getLuopanTheme(luopanColor) };

  /**
   * B5659（复审 MAP-02）—— **同点数换坐标也必须换指纹**。
   *
   * 旧指纹只有 `level:点数:过峡数:强度`：同一条水线/龙脉"点数不变、坐标整体平移"时指纹一样
   * ⇒ effect 不重跑 ⇒ 3D 停在旧位置，而 2D 已更新（用户看到两屏对不上）。
   * 这里对坐标做一次 FNV-1a 摘要（只在 deps 变化时算一次，10k 点量级 <1ms）。
   */
  const coordDigest = (path?: Array<[number, number]> | null): string => hashLatLngPath(path);
  // P1-C1 数据指纹：dem 内存缓存命中时引用不变，但 dragonVeins/xuePoints 等会随分析更新——
  // 指纹变化触发 updateTerrain 增量刷新（修复重复分析时 3D 场景显示旧数据）
  const dataFp = useMemo(() => {
    // B1826：指纹纳入 gorges（过峡回退链数据到达时触发 updateTerrain）
    const v = (dragonVeins ?? []).map((vein) => `${vein.level}:${vein.path?.length ?? 0}:${(vein as any).gorges?.length ?? 0}:${vein.strength ?? 0}:${coordDigest(vein.path as Array<[number, number]>)}`).join('|');
    // B5659：穴点/水线也要坐标摘要（同点数换坐标是最常见的"画面没变"）
    const x = `${xuePoints?.length ?? 0}:${coordDigest((xuePoints ?? []).flatMap((p) => (p.coordinates ? [p.coordinates] : [])) as Array<[number, number]>)}`;
    const w = `${waterFeatures?.length ?? 0}:${coordDigest((waterFeatures ?? []).flatMap((f) => (f.path ?? [])) as Array<[number, number]>)}`;
    /**
     * B4513c —— **高建筑也进指纹**：报告到达时 `dem` 往往没变，若指纹不变就不会走 `updateTerrain`，
     * 新增的 `osmBuildings` 也就永远画不出来（首版实测注入 3 栋仍 `osmBuildingsIn 0`，就是这个原因）。
     * 同类"报告字段新增但指纹没跟上"的坑：B1826（gorges）、B4375（构建链）。
     */
    const bld = osmBuildings?.length ?? 0;
    return `${v}#${x}#${w}#${bld}#${activeXueIndex ?? -1}#${facing ?? 0}#${exaggeration ?? 1}#${ancestorChain?.length ?? 0}`;
  }, [dragonVeins, xuePoints, waterFeatures, osmBuildings, activeXueIndex, facing, exaggeration, ancestorChain, advisoryMarks]);

  // B1353：DEM 可用时预热水系缓存（memory→IDB→compute 三级；IDB 命中则回填内存单槽，
  // 使下方引擎同步路径 buildDEMStreamFallback 免重算，实现跨会话缓存）
  useEffect(() => {
    if (!dem || !dem.data || dem.data.length === 0) return;
    void extractDEMStreamsCachedAsync(dem, { threshold: 300, maxDim: 400 });
  }, [dem]);

  // 初始化/更新引擎：dem 变化时走增量 updateTerrain 路径（保留 renderer/相机，不销毁重建）
  useEffect(() => {
    if (!containerRef.current || !dem || !dem.data || dem.data.length === 0) return;

    if (engineRef.current) {
      engineRef.current.updateTerrain(dem, {
        dragonVeins,
        xuePoints,
        fourSymbols: fourSymbols ?? undefined,
        waterFeatures,
        facing,
        activeXueIndex,
        // B5638：有持久化手动值就用它（否则走引擎自适应）
        exaggeration: exagDisplay ?? exaggeration,
        hydrologySteepFade: steepFade,   // B4639
        ancestorChain,
        advisoryMarks,
        tableMountain,
        facingMountain,
        leShan,
        guiShan,
        qinXing,
        mountainLayers,
        mountainLayersBasis,
        mingTangCenter,
        mingTangArea,
        waterGate,
        dragonFeatures,
        kaizhangPoints,   // B4719：报告更新时也刷新开帐兜底
        xueHeatmap,
        osmWaterBodies,
        osmRoads,
        osmStructures, // B1573
        envFeatures,
        xingjiaElements,
        deepMarksLayers: layers,
        sandOrientation: sandOrientation ?? null,
        luMaGuiRen: luMaGuiRen ?? null,
        huangQuan: huangQuan ?? null,
        /**
         * B4720 —— **这些此前只在构造器传**：报告/派生数据晚到时引擎收不到，图层永远空。
         * 与 B4513c（指纹）配套：指纹让 effect 重跑，这里保证重跑时真的把值交进去。
         */
        osmBuildings,
        fengshuiAnnotations,
        waterGateEstimate,
        waterGateCrossNote: waterGateCrossCheck?.note,
        wrappingRidges,
        ridgeValleyLines,
        depressions: depressionResult,
      });
      setDragonForm(engineRef.current.getDragonForm());
      setExagDisplay(engineRef.current.getExaggeration());
      (window as unknown as { __yin3dDebug?: unknown }).__yin3dDebug = engineRef.current;
      return;
    }

    const containerId = 'yin-terrain-3d-' + Date.now();
    containerRef.current.id = containerId;

    try {
      const engine = new YinTerrain3DEngine({
        containerId,
        dem,
        flowSpeedScale: animSpeedRef.current, // B1342：重建时保持用户滑条调速（spec⑤）
        kaizhangPoints,   // B4717：开帐兜底（curtainSpread 恒空）
        layerSpeeds: layerSpeedsRef.current, // B1570：重建时保持逐图层速度（spec⑤）
        dragonVeins,
        xuePoints,
        fourSymbols: fourSymbols ?? undefined,
        waterFeatures,
        facing,
        activeXueIndex,
        exaggeration,
        hydrologySteepFade: steepFade,   // B4639
        ancestorChain,
        tableMountain,
        facingMountain,
        leShan,
        guiShan,
        qinXing,
        mountainLayers,
        mountainLayersBasis,
        mingTangCenter,
        mingTangArea,
        hydrologyFlow,
        ridgeValleyLines: ridgeValleyLines ?? null,
        wrappingRidges: wrappingRidges ?? null, // B1429：缠护脊线
        depressions: depressionResult,
        windField: windFieldResult,
        waterGateEstimate,
        waterGateCrossNote: waterGateCrossCheck?.note,
        fengshuiAnnotations,
        waterGate,
        dragonFeatures,
        xueHeatmap,
        osmWaterBodies,
        osmRoads,
        osmBuildings,   // B4513
        osmStructures, // B1573
        envFeatures,
        xingjiaElements,
        dragonLineScale: dragonLineScaleRef.current,
        satelliteOverlay,
        // B3630：配准偏移随配置进入首帧（避免"先贴一次再跳一下"）
        satelliteOffsetMeters: satOffset,
        enhancedLighting,
        deepMarksLayers: layers,
        labelDedupe: layers?.['标注去重'] !== false,   // B5631：与 2D「标签去重」同源
        sandOrientation: sandOrientation ?? null,   // B5634
        luMaGuiRen: luMaGuiRen ?? null,
        huangQuan: huangQuan ?? null,
        // G62：3D 罗盘参数与 2D 控制条同源（ref 取最新值，dem 重建不丢参数）
        compassLayers: luopanParamsRef.current.layers,
        compassOpacity: luopanParamsRef.current.opacity,
        compassSizeScale: luopanParamsRef.current.size / 250,
        compassTheme: luopanParamsRef.current.theme,
      });
      engineRef.current = engine;
      setDragonForm(engine.getDragonForm());
      // 有持久化手动值时不要用引擎自适应值覆盖（否则下次打开又变回 2.2×）
      if (Number(localStorage.getItem('yin3d_exaggeration')) >= 0.5) {
        engine.setExaggeration(Number(localStorage.getItem('yin3d_exaggeration')));
      } else {
        engineRef.current?.setExaggeration(engine.getExaggeration());
        setExagDisplay(engine.getExaggeration());
      }
      (window as unknown as { __yin3dDebug?: unknown }).__yin3dDebug = engine;
      engine.setLabelDedupe(layers?.['标注去重'] !== false);   // B5631
      // 引擎创建时全图层可见，立即同步一次默认可见性（dem 重建时 layerVisibility 不变不会触发同步 effect）
      for (const [layer, visible] of Object.entries(effectiveLayerVisibility)) {
        engine.setLayerVisible(layer as YinLayerType, visible);
      }
    } catch (err) {
      console.error('[YinTerrain3D] 引擎初始化失败:', err);
    }
    // dem 变化时增量更新（其余数据 prop 取 effect 闭包内最新值；dataFp 变化同样触发增量刷新）
  }, [dem, dataFp]);

  // B1132：雨情/风情景切换 → 引擎选择性重建水文/风场/洼地图层
  // （此前 hydrologyFlow memo 变化后引擎收不到——effect 依赖仅 [dem, dataFp]，情景切换形同虚设）
  useEffect(() => {
    engineRef.current?.updateFlowField(hydrologyFlow ?? null, windFieldResult ?? null);
  }, [hydrologyFlow, windFieldResult]);

  // 卸载时销毁引擎（dem 变化不再触发 dispose）
  useEffect(() => () => {
    engineRef.current?.dispose();
    engineRef.current = null;
  }, []);

  // P2 双向联动：外部（穴位卡片）切换活跃穴位 → 3D 高亮 + flyTo
  const isFirstXueSync = useRef(true);
  useEffect(() => {
    if (!engineRef.current) return;
    if (isFirstXueSync.current) { isFirstXueSync.current = false; return; }
    engineRef.current.setActiveXue(activeXueIndex);
    engineRef.current.flyToXue(activeXueIndex);
  }, [activeXueIndex]);

  // 手动修正坐向（dem 不变）：仅旋转罗盘指针+重烘盘面，不重建图层
  useEffect(() => {
    if (facing != null) engineRef.current?.setFacing(facing);
  }, [facing]);

  // 图层可见性同步（G62：compass 为合成可见性——罗盘开关 × 样式二选一）
  useEffect(() => {
    if (!engineRef.current) return;
    for (const [layer, visible] of Object.entries(effectiveLayerVisibility)) {
      engineRef.current.setLayerVisible(layer as YinLayerType, visible);
    }
  }, [effectiveLayerVisibility]);

// S13h：寻龙深化 8 开关同步（与 2D TerrainMap 共用同一 layers 对象，运行时切换免重建）
  useEffect(() => {
    if (!engineRef.current || !layers) return;
    engineRef.current.setDeepMarkLayers(layers);
    // B5631：2D「标签去重」开关也要管到 3D（此前 3D 只认去重，关掉后标签照样被近距聚合吃掉）
    engineRef.current.setLabelDedupe(layers['标注去重'] !== false);
  }, [layers]);

  // B5631：量面板插槽占位，给本场景浮层让出空间（左/右）
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    /** 最近的、含该插槽的祖先（插槽不一定是 el 的兄弟：实测在 `relative flex-1` 那层） */
    const findSlot = (slotName: string): HTMLElement | null => {
      let p = el.parentElement;
      for (let i = 0; i < 10 && p; i += 1) {
        const found = p.querySelector(`[data-overlay-slot="${slotName}"]`) as HTMLElement | null;
        if (found) return found;
        p = p.parentElement;
      }
      return null;
    };

    const measure = () => {
      const c = el.getBoundingClientRect();
      const insetOf = (slotName: 'top-left' | 'top-right'): number => {
        const slot = findSlot(slotName);
        if (!slot) return 0;
        const r = slot.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) return 0;
        if (slotName === 'top-left') {
          const covers = r.left < c.left + 60 && r.top < c.top + 60 && r.right > c.left && r.bottom > c.top;
          return covers ? Math.min(380, Math.round(r.right - c.left + 8)) : 0;
        }
        const covers = r.right > c.right - 60 && r.top < c.top + 60 && r.left < c.right && r.bottom > c.top;
        return covers ? Math.min(420, Math.round(c.right - r.left + 8)) : 0;
      };
      const next = { left: insetOf('top-left'), right: insetOf('top-right') };
      setUiInset((prev) => (prev.left === next.left && prev.right === next.right ? prev : next));
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    for (const n of ['top-left', 'top-right'] as const) {
      const slot = findSlot(n);
      if (slot) ro.observe(slot);
      if (slot?.parentElement) ro.observe(slot.parentElement);
    }
    // 折叠/展开会换节点（36px ↔ 280px）⇒ 重新量（节流到下一帧）
    let raf = 0;
    const mo = new MutationObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measure);
    });
    let root = el.parentElement;
    for (let i = 0; i < 10 && root; i += 1) {
      mo.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class'] });
      root = root.parentElement;
    }
    return () => { ro.disconnect(); mo.disconnect(); cancelAnimationFrame(raf); };
  }, []);

  // P1-D1：工具栏核心图层开关 → 3D 图层可见性同步（key 差异映射；仅同步已切换的 key，
  // 不改 3D 默认值——切到寻龙 3D 视图时工具栏开关保持生效）
  useEffect(() => {
    if (!layers) return;
    const TOOLBAR_TO_3D: Record<string, YinLayerType> = {
      '龙脉': 'dragonVeins',
      '穴位': 'xuePoints',
      '四象': 'fourSymbols',
      '水法': 'water',
      '罗盘': 'compass',
      '穴场热力': 'xueHeatmap',
      '地标': 'landmarks',
      '过峡': 'gorges',
      // B4376：`山体阴影` 是 **2D** 能力（Terrain3DView 的 layers['山体阴影']）；3D 里没有对应图层，
      // 之前映射到已删除的死图层 mountains ⇒ 这里不再映射（2D 侧行为不变）。
    };
    const next: Partial<Record<YinLayerType, boolean>> = {};
    for (const [toolKey, layerKey] of Object.entries(TOOLBAR_TO_3D)) {
      if (layers[toolKey] !== undefined) next[layerKey] = layers[toolKey];
    }
    if (Object.keys(next).length === 0) return;
    setLayerVisibility((prev) => ({ ...prev, ...next }));
  }, [layers]);

  // 响应窗口尺寸变化
  useEffect(() => {
    const observer = new ResizeObserver(entries => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          engineRef.current?.resize(width, height);
        }
      }
    });
    if (containerRef.current) observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  // 视角切换（均为平滑飞行）
  const handleViewChange = useCallback((preset: ViewPreset) => {
    setCurrentView(preset);
    if (!engineRef.current) return;
    switch (preset) {
      case 'overview': engineRef.current.setOverviewCamera(true); break;
      case 'top': engineRef.current.setTopView(true); break;
      case 'dragonTrace': engineRef.current.setDragonTraceView(); break;
      case 'xue': engineRef.current.flyToXue(activeXueIndex); break;
      case 'east': case 'south': case 'west': case 'north':
        engineRef.current.setSideView(preset); break;
    }
  }, [activeXueIndex]);

  // P3 龙脉追踪动画
  const handlePlayTrace = useCallback(() => {
    if (!engineRef.current) return;
    if (tracePlaying) {
      engineRef.current.stopDragonTraceAnimation();
      setTracePlaying(false);
    } else {
      engineRef.current.playDragonTraceAnimation(true);
      setTracePlaying(true);
      // 行进 ~5s + 过峡驻留 + 绕穴环视 4.2s + 1.5s 清理，自动复位按钮状态
      setTimeout(() => setTracePlaying(false), 15000);
    }
  }, [tracePlaying]);

  // 图层切换
  const toggleLayer = useCallback((layer: YinLayerType) => {
    setLayerVisibility(prev => ({ ...prev, [layer]: !prev[layer] }));
    setLayerPreset('custom');   // B5665：手动操作后不再声称处于某预设
  }, []);

  // R15-T1.10：卫星贴图开关（默认开）
  // B3630：影像配准微调（米）——卫星源自身的 datum/正射残差只能整体平移修正；
  // 只动影像，不动龙脉/穴位（它们的经纬度是对的）。持久化到 localStorage，下次打开沿用。
  const [satOffset, setSatOffset] = useState<{ dx: number; dy: number }>(() => {
    try {
      const raw = localStorage.getItem('yin_sat_offset_m');
      if (raw) {
        const j = JSON.parse(raw) as { dx?: number; dy?: number };
        return { dx: Number(j.dx) || 0, dy: Number(j.dy) || 0 };
      }
    } catch { /* 忽略坏数据 */ }
    return { dx: 0, dy: 0 };
  });

  /**
   * B4336 —— **自动按影像 datum 配准**（用户反馈"水系与卫星图错位严重"）。
   *
   * 服务端 `/api/tiles/datum` 回答"当前卫星源是不是 GCJ-02"，并给出该点的偏移
   * （秦始皇陵 东 +467m / 北 −151m ≈ 491m，与"错位严重"同量级）。
   * 规则：**用户手动调过（localStorage 有值）就尊重用户**；否则 datum=gcj ⇒ 自动套用服务端偏移。
   * 只在没有手动值时才自动，避免"自动值把用户调好的覆盖掉"。
   */
  /** 用户是否手动调过（决定自动值是否生效） */
  const satOffsetUserSet = (() => {
    try { return !!localStorage.getItem('yin_sat_offset_m'); } catch { return false; }
  })();

  /**
   * B4344 —— **不自动套用**（只提供一键）。
   *
   * 上一批（B4336c）默认按 GCJ 偏移自动平移。但复核数学后**符号存疑**：
   * 瓦片索引已换算到 GCJ 网格，其内容对应的物理范围 ≈ 该 WGS84 瓦片本身 ⇒ 再平移 **+offset 可能变成双倍偏移**。
   * 站点实测像素判定受阻（取到的是近空白小瓦片），**无法证明符号正确** ⇒ 按风险管理：默认不动，
   * 给出「GCJ 对齐」按钮由用户目视确认（偏移可逆、可复位）。
   */
  /**
   * B4345 —— **不做"按 GCJ 偏移自动平移"**（推导定论，不是"没时间"），也不提供一键。
   *
   * 推导（用真实 tile 数学，z16 西湖瓦片）：
   *  - 代理请求的是 `g = G(i_w)`（GCJ 网格），该瓦片内容对应的**物理**范围 = `bbox(g) − Δ`；
   *  - 代入 `bbox(g) = bbox(i_w) + Δ` ⇒ 内容物理范围 = **`bbox(i_w)`**（已对齐 WGS84）；
   *  - 实测残差只剩**瓦片取整误差**：`E +74m / N +257m`（z16，Δ≈0.86 格经 / 0.49 格纬）；
   * ⇒ 若再按全量 Δ（+467/−151）平移，会**偏出 ≈490m**，比不动更糟。
   * 残差只剩**瓦片取整误差**（西湖 z16：E +74m / N +257m），量级 ≤ 半块瓦片，用人工 10m 微调足够。
   *
   * 因此：**默认 0 偏移**；用户仍可用 `←→↑↓`（10m/次）做目视微调，`⟲` 复位。
   * 未来若要消除取整残差，应做**亚瓦片校正**（按 floor 的小数部分 × 瓦片宽），不是整块 Δ。
   */


  const nudgeSatOffset = useCallback((ddx: number, ddy: number) => {
    setSatOffset(prev => {
      const next = { dx: Math.round(prev.dx + ddx), dy: Math.round(prev.dy + ddy) };
      try { localStorage.setItem('yin_sat_offset_m', JSON.stringify(next)); } catch { /* 配额满忽略 */ }
      engineRef.current?.setSatelliteOffsetMeters(next.dx, next.dy);
      return next;
    });
  }, []);

  const resetSatOffset = useCallback(() => {
    setSatOffset({ dx: 0, dy: 0 });
    try { localStorage.setItem('yin_sat_offset_m', JSON.stringify({ dx: 0, dy: 0 })); } catch { /* 忽略 */ }
    engineRef.current?.setSatelliteOffsetMeters(0, 0);
  }, []);

  const toggleSatellite = useCallback(() => {
    setSatEnabled(prev => {
      const next = !prev;
      engineRef.current?.setSatelliteOverlay(next);
      return next;
    });
  }, []);

  // G62：罗盘样式切换（立即生效 + localStorage 持久化；总开关仍走 🧭 图层按钮）
  const setCompassStyleTo = useCallback((style: 'professional' | 'classic') => {
    setCompassStyle(prev => {
      if (prev === style) return prev;
      localStorage.setItem('yin_compass_style', style);
      return style;
    });
  }, []);

  // G62：3D 罗盘参数与 2D 控制条同源（层数/透明度/尺寸运行时应用，免重建）
  useEffect(() => {
    if (!engineRef.current) return;
    engineRef.current.setCompassParams({
      layers: luopanLayers,
      opacity: luopanOpacity,
      sizeScale: luopanSize / 250,
    });
  }, [luopanLayers, luopanOpacity, luopanSize]);

  // 龙脉线宽滑块 → 引擎 uniform 缩放（150ms 节流，免重建管道）
  const lineScaleTimer = useRef<number | null>(null);
  const handleLineScaleChange = useCallback((v: number) => {
    setDragonLineScale(v);
    if (lineScaleTimer.current !== null) window.clearTimeout(lineScaleTimer.current);
    lineScaleTimer.current = window.setTimeout(() => {
      lineScaleTimer.current = null;
      engineRef.current?.setDragonLineScale(v);
    }, 150);
  }, []);

  // R4：垂直夸张手动覆盖滑杆 → 引擎整场重建（300ms 节流，重建较重）
  const exagTimer = useRef<number | null>(null);
  const handleExagChange = useCallback((v: number) => {
    setExagDisplay(v);
    try { localStorage.setItem('yin3d_exaggeration', String(v)); } catch { /* 隐私模式忽略 */ }
    if (exagTimer.current !== null) window.clearTimeout(exagTimer.current);
    exagTimer.current = window.setTimeout(() => {
      exagTimer.current = null;
      engineRef.current?.setExaggeration(v);
    }, 300);
  }, []);

  // 点击交互
  const handleCanvasClick = useCallback((e: React.MouseEvent) => {
    if (!engineRef.current) return;
    const result = engineRef.current.raycastAt(e.clientX, e.clientY);
    if (result) {
      setSelectedInfo(result);
      if (result.type === 'xue') onXueClick?.(result.data.index);
      if (result.type === 'fourSymbol') onSymbolClick?.(result.data.name, result.data.score);
    } else {
      setSelectedInfo(null);
    }
  }, [onXueClick, onSymbolClick]);

  return (
    <div className={`relative w-full h-full min-h-[400px] ${className}`}>
      {/* 3D Canvas */}
      <div
        ref={containerRef}
        className="w-full h-full rounded-lg overflow-hidden bg-gray-900"
        onClick={handleCanvasClick}
      />
      {/* B5699（用户反馈）：右上徽标改**竖排容器**——原先「缺块 / 平洋 / 信息面板」都是 top-3 right-3 定位，同时出现会互相叠住 */}
      <div
        className="absolute top-3 z-20 flex flex-col items-end gap-1"
        style={{ right: 12 + uiInset.right, maxWidth: 'min(320px, calc(100% - 24px))' }}
      >
      {/* B3323：水系来源徽标——3D 图例只写「水系」，实际可能为 DEM 汇水推演（OSM 无数据） */}
      <div
        className={`rounded-md border px-2 py-1 text-[10px] backdrop-blur-sm ${
          (osmWaterBodies?.length ?? 0) > 0
            ? 'border-sky-500/40 bg-sky-950/50 text-sky-200'
            : 'border-amber-500/40 bg-amber-950/50 text-amber-200'
        }`}
        title={
          (osmWaterBodies?.length ?? 0) > 0
            ? `水系来源：OSM 实测矢量（${osmWaterBodies!.length} 条）`
            : '水系来源：DEM 汇水推演（该范围 OSM 无水系数据或未抓取）——水法形态判据置信降级，建议人工校核'
        }
      >
        💧 水系：{(osmWaterBodies?.length ?? 0) > 0 ? `OSM 实测（${osmWaterBodies!.length}）` : 'DEM 推演（非实测）'}
      </div>

      {/* B3788：DEM 缺块徽标——结果面板早有文字提示，3D 侧此前零消费（"洞在哪"看不见）。
          与服务端 coverage / 结果面板同一口径；琥珀色对应地形上的缺块高亮面。 */}
      {coverageGap && (
        <div
          className="rounded-md border border-amber-500/40 bg-amber-950/50 px-2 py-1 text-[10px] text-amber-200 backdrop-blur-sm"
          title={`上游 DEM 瓦片缺块 ${coverageGap.tilesOk}/${coverageGap.tilesTotal}${coverageGap.timedOut ? `（预算超时跳过 ${coverageGap.timedOut} 块）` : ''} — 缺块区域已在 3D 上以琥珀色高亮；该范围内地形为空值填充，龙脉/水系可能断线`}
        >
          ⚠ 地形缺块 {coverageGap.tilesOk}/{coverageGap.tilesTotal}
        </div>
      )}

      {/* B3414：平洋判据/兜底脉徽标——与 2D 面板「平洋龙法」行同口径（advisory，不作主龙判据） */}
      {plainDragonInfo && (
        <div
          className={`rounded-md border px-2 py-1 text-[10px] backdrop-blur-sm ${
            plainDragonInfo.fallback
              ? 'border-amber-500/40 bg-amber-950/50 text-amber-200'
              : plainDragonInfo.pd?.grade === '吉'
                ? 'border-emerald-500/40 bg-emerald-950/50 text-emerald-200'
                : plainDragonInfo.pd?.grade === '凶'
                  ? 'border-red-500/40 bg-red-950/50 text-red-200'
                  : 'border-slate-500/40 bg-slate-900/60 text-slate-200'
          }`}
          title={[
            plainDragonInfo.fallback ? '平洋兜底脉：微高起伏提取，低置信，不作主龙判据' : null,
            plainDragonInfo.pd?.insufficientSpan ? '路径过短（<300m）：平洋判据不适用' : null,
            plainDragonInfo.pd?.lowResCaveat ? 'DEM 分辨率 >60m：平洋微起伏不可辨，仅供参考' : null,
            ...(plainDragonInfo.pd?.notes ?? []),
          ].filter(Boolean).join('；')}
        >
          🐉 {plainDragonInfo.fallback
            ? '兜底脉（低置信）'
            : plainDragonInfo.pd?.insufficientSpan
              ? '平洋判据不适用（路径过短）'
              : `平洋龙法：${plainDragonInfo.pd?.pattern}·${plainDragonInfo.pd?.grade}`}
        </div>
      )}

      {/* 信息面板 */}
      {selectedInfo && (
        <div data-testid="yin3d-info-panel" className="w-56 max-w-full bg-gray-900/90 backdrop-blur-sm rounded-lg p-3 text-white text-xs shadow-lg">
          <div className="flex justify-between items-center mb-2">
            <span className="font-bold text-amber-400">
              {selectedInfo.type === 'xue' ? '穴位详情'
                : selectedInfo.type === 'fourSymbol' ? '四象详情'
                : selectedInfo.type === 'gorge' ? '过峡详情'
                : selectedInfo.type === 'depression' ? '洼地积水详情'
                : selectedInfo.type === 'hydrology' ? '水流详情'
                : selectedInfo.type === 'windField' ? '风场详情'
                : selectedInfo.type === 'windStop' ? '风止·聚气详情'
                : selectedInfo.type === 'windGap' ? '风口详情'
                : selectedInfo.type === 'waterPool' ? '聚水详情'
                : selectedInfo.type === 'veinWater' ? '脉旁之水详情'
                : selectedInfo.type === 'trail' ? '山路详情'
                : selectedInfo.type === 'road' ? '道路详情' : '地标详情'}
            </span>
            <button
              className="text-gray-400 hover:text-white text-sm"
              onClick={() => setSelectedInfo(null)}
            >
              ✕
            </button>
          </div>
          {selectedInfo.type === 'xue' && (
            <div className="space-y-1">
              <p>穴位 #{selectedInfo.data.index + 1}</p>
              <p>评分：<span className="text-amber-300 font-bold">{selectedInfo.data.score}</span> 分</p>
            </div>
          )}
          {selectedInfo.type === 'fourSymbol' && (
            <div className="space-y-1">
              <p>{selectedInfo.data.name}</p>
              <p>得分：<span className="text-amber-300 font-bold">{selectedInfo.data.score}</span></p>
            </div>
          )}
          {selectedInfo.type === 'gorge' && (
            <div className="space-y-1">
              <p>过峡 #{(selectedInfo.data.index ?? 0) + 1}{selectedInfo.data.morph ? ` · ${selectedInfo.data.morph}` : ''}</p>
              {selectedInfo.data.elevDiff !== undefined && (
                <p>高程差：<span className="text-amber-300 font-bold">{Math.round(selectedInfo.data.elevDiff)}m</span></p>
              )}
              {selectedInfo.data.waistRatio !== undefined && (
                <p>谷宽比：<span className="text-cyan-300">{Math.round(selectedInfo.data.waistRatio * 100)}%</span></p>
              )}
              {selectedInfo.data.desc ? (
                <p className="text-gray-400">{selectedInfo.data.desc}</p>
              ) : (
                <p className="text-gray-400">龙脉束气之处，脉气聚而不散</p>
              )}
            </div>
          )}
          {selectedInfo.type === 'depression' && (
            <div className="space-y-1">
              <p>洼地 #{selectedInfo.data.basinId}</p>
              <p>面积：{selectedInfo.data.areaKm2} km² · 深度：{Number(selectedInfo.data.depth).toFixed(1)} m</p>
              {selectedInfo.data.fillTimeMin !== undefined && (
                <p>
                  积满时间：
                  <span className="text-cyan-300 font-bold">
                    {selectedInfo.data.fillTimeMin === Infinity ? '不积满' : `${selectedInfo.data.fillTimeMin} 分钟`}
                  </span>
                </p>
              )}
              {selectedInfo.data.fillBasis && (
                <p className="text-gray-500">{selectedInfo.data.fillBasis}</p>
              )}
            </div>
          )}
          {selectedInfo.type === 'hydrology' && (
            <div className="space-y-1">
              <p>汇流级：L{selectedInfo.data.flowClass ?? '?'}（L5+ 主流 · L4 支流 · L3 细流）</p>
              {selectedInfo.data.velocityMs !== undefined && (
                <p>坡面流速：<span className="text-cyan-300 font-bold">{Number(selectedInfo.data.velocityMs).toFixed(2)} m/s</span></p>
              )}
              {selectedInfo.data.travelMin !== undefined && (
                <p>汇流时间：<span className="text-cyan-300">{Number(selectedInfo.data.travelMin).toFixed(1)} 分钟</span></p>
              )}
              <p className="text-gray-500">坡度流速模型 v=clamp(k·√S) · 点击水带/水滴可查</p>
            </div>
          )}
          {selectedInfo.type === 'windStop' && (
            <div className="space-y-1">
              <p><span className="text-emerald-300 font-bold">风止·聚气</span>（气乘风则散，遇山而止）</p>
              {selectedInfo.data.basis && <p className="text-gray-500">{selectedInfo.data.basis}</p>}
              <p className="text-gray-400">风止点及其环抱侧为聚气候选，宜与穴位、明堂互参</p>
            </div>
          )}
          {selectedInfo.type === 'windGap' && (
            <div className="space-y-1">
              <p>风口风速：<span className="text-rose-300 font-bold">{Number(selectedInfo.data.speedMs).toFixed(1)} m/s</span>（全域最高）</p>
              {selectedInfo.data.basis && <p className="text-gray-500">{selectedInfo.data.basis}</p>}
              <p className="text-gray-400">风口风急气散，穴场宜避（凹风扫穴之忌）</p>
            </div>
          )}
          {selectedInfo.type === 'waterPool' && (
            <div className="space-y-1">
              <p><span className="text-cyan-300 font-bold">聚水·汇</span>（水随龙行至此而聚）</p>
              {selectedInfo.data.basis && <p className="text-gray-500">{selectedInfo.data.basis}</p>}
              <p className="text-gray-400">汇而不去为聚，宜与水口关拦、明堂余气互参</p>
            </div>
          )}
          {selectedInfo.type === 'veinWater' && (
            <div className="space-y-1">
              <p>脉旁之水（水随龙行）</p>
              {selectedInfo.data.basis && <p className="text-gray-500">{selectedInfo.data.basis}</p>}
              <p className="text-gray-400">脉在脊上水在旁，宜察龙水交会关系</p>
            </div>
          )}
          {selectedInfo.type === 'windField' && (
            <div className="space-y-1">
              <p>分区：{
                selectedInfo.data.zone === 'upwind' ? <span className="text-emerald-300 font-bold">迎风加速</span>
                : selectedInfo.data.zone === 'shelter' ? <span className="text-orange-300 font-bold">背风风影</span>
                : <span className="text-gray-300">中性区</span>
              }</p>
              <p>相对倍率：×{Number(selectedInfo.data.ratio).toFixed(2)}</p>
              {selectedInfo.data.windSpeedMs !== undefined && (
                <p>参考风速：{Number(selectedInfo.data.windSpeedMs).toFixed(1)} m/s</p>
              )}
              {selectedInfo.data.windDirDeg !== undefined && (
                <p className="text-gray-500">风向（来向）{Math.round(((selectedInfo.data.windDirDeg % 360) + 360) % 360)}°</p>
              )}
            </div>
          )}
          {selectedInfo.type === 'trail' && (
            <div className="space-y-1">
              <p>{selectedInfo.data.name || '无名山路/步道'}</p>
              {selectedInfo.data.highway && <p className="text-gray-500">OSM：{selectedInfo.data.highway}</p>}
              <p className="text-gray-500">山路/樵道常为龙脉行度与入山路径的参考</p>
            </div>
          )}
          {selectedInfo.type === 'road' && (
            <div className="space-y-1">
              <p>{selectedInfo.data.name || '无名道路'}</p>
              <p className="text-gray-500">机动车/城镇道路（贴地缎带）</p>
            </div>
          )}
          {selectedInfo.type === 'landmark' && (
            <div className="space-y-1">
              {selectedInfo.data.name && <p>{selectedInfo.data.name}</p>}
              <p className="text-gray-400">{selectedInfo.data.desc || selectedInfo.data.type}</p>
              {selectedInfo.data.score !== undefined && (
                <p>得分：<span className="text-amber-300 font-bold">{selectedInfo.data.score}</span></p>
              )}
            </div>
          )}
        </div>
      )}

      </div>

      {/* 顶部工具栏——B1197 用户反馈「按钮排列乱」：改为一列纵向堆叠（分组内横排保留），
          限宽 320px + 超出滚动，防小屏遮挡画布主体 */}
      {toolbarCollapsed ? (
        <button
          className="absolute top-3 z-10 rounded-md bg-gray-900/85 backdrop-blur-sm px-2 py-1 text-xs text-gray-300 hover:text-white"
          style={{ left: 12 + uiInset.left }}
          onClick={() => toggleToolbar(false)}
          title="展开 3D 工具栏"
          data-testid="yin3d-toolbar-expand"
        >
          ☰ 工具栏
        </button>
      ) : (
      <div
        className="absolute top-3 flex flex-col items-start gap-1.5 max-w-[320px] max-h-[calc(100%-90px)] overflow-y-auto pr-1"
        style={{ left: 12 + uiInset.left }}
        data-testid="yin3d-toolbar"
      >
        <div className="flex justify-end gap-1 w-full">
          {/* B5638 —— 站内截图导出（用户 P1："现在视频全靠我们自己录屏，平台能一键导出会有人帮你传播"） */}
          <button
            className="rounded bg-gray-900/85 backdrop-blur-sm px-2 py-0.5 text-[10px] text-gray-400 hover:text-white"
            onClick={() => {
              const url = engineRef.current?.captureSnapshot('overview');
              if (!url) return;
              const a = document.createElement('a');
              a.href = url;
              a.download = `yin3d_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '')}.png`;
              a.click();
            }}
            title="导出当前 3D 视角截图（PNG，站内一键，不用录屏）"
            data-testid="yin3d-snapshot"
          >
            📷 截图
          </button>
          <button
            className="rounded bg-gray-900/85 backdrop-blur-sm px-2 py-0.5 text-[10px] text-gray-400 hover:text-white"
            onClick={() => toggleToolbar(true)}
            title="收起工具栏（把画面让出来）"
            data-testid="yin3d-toolbar-collapse"
          >
            ✕ 收起
          </button>
        </div>
        {/* 视角预设（多角度） */}
        <div className="bg-gray-900/85 backdrop-blur-sm rounded-lg px-2 py-1.5 flex gap-1 flex-wrap">
          {([
            { id: 'overview' as ViewPreset, label: '总览' },
            { id: 'top' as ViewPreset, label: '俯瞰' },
            { id: 'dragonTrace' as ViewPreset, label: '寻龙' },
            { id: 'xue' as ViewPreset, label: '点穴' },
            { id: 'east' as ViewPreset, label: '东视' },
            { id: 'south' as ViewPreset, label: '南视' },
            { id: 'west' as ViewPreset, label: '西视' },
            { id: 'north' as ViewPreset, label: '北视' },
          ]).map(v => (
            <button
              key={v.id}
              className={`px-2 py-1 rounded text-xs transition-colors ${
                currentView === v.id
                  ? 'bg-amber-600 text-white'
                  : 'text-gray-300 hover:text-white hover:bg-gray-700'
              }`}
              onClick={() => handleViewChange(v.id)}
            >
              {v.label}
            </button>
          ))}
          {/* P3 龙脉追踪动画 */}
          <button
            className={`px-2 py-1 rounded text-xs transition-colors border ${
              tracePlaying
                ? 'bg-red-700/70 text-white border-red-500 animate-pulse'
                : 'text-amber-300 border-amber-600/50 hover:bg-amber-800/40'
            }`}
            onClick={handlePlayTrace}
            title="从祖山到穴位逐段绘制龙脉，相机跟随"
          >
            {tracePlaying ? '■ 停止' : '▶ 龙脉动画'}
          </button>
          {dragonForm && (
            <span className="px-2 py-1 text-xs text-purple-300" title="龙形态自动判定">
              🐉{dragonForm}
            </span>
          )}
        </div>

        {/* 卫星贴图开关（R15-T1.10 默认开启） */}
        <button
          className={`px-1.5 py-1 rounded text-xs transition-all ${satEnabled ? 'bg-sky-700/60 text-white' : 'text-gray-500 hover:text-gray-300'}`}
          onClick={toggleSatellite}
          title={satEnabled ? '卫星影像贴图（开，ArcGIS 瓦片合成）' : '卫星影像贴图（关，顶点着色）'}
        >
          🛰
        </button>

        {/* B3630：影像配准微调（←→↑↓ 10m；只动影像，不动龙脉）——卫星源本身的偏移无法用几何修正 */}
        {satEnabled && (
          <div className="flex items-center gap-0.5 px-1 rounded bg-black/30 text-[10px] text-gray-400"
               title={`影像配准偏移：东 ${satOffset.dx}m / 北 ${satOffset.dy}m（龙脉与影像贴合不准时用来微调影像；只动影像不动矢量）`}>
            <span className="pr-0.5">配准</span>
            {([['←', -10, 0], ['→', 10, 0], ['↑', 0, 10], ['↓', 0, -10]] as const).map(([icon, ddx, ddy]) => (
              <button
                key={icon}
                className="px-0.5 hover:text-sky-300"
                onClick={() => nudgeSatOffset(ddx, ddy)}
                title={`影像向${icon === '←' ? '西' : icon === '→' ? '东' : icon === '↑' ? '北' : '南'}移 10m`}
              >{icon}</button>
            ))}
            <button className="px-0.5 hover:text-amber-300" onClick={resetSatOffset} title="复位偏移（0,0）">⟲</button>
            {/* B4345：**不提供"按 GCJ 平移"的一键**——推导见文件内说明：索引换算已对齐 WGS84，
                再加全量 Δ 会偏出 ≈490m；残差只剩瓦片取整误差（≤260m 级），用下面 10m 微调即可 */}
            {(satOffset.dx !== 0 || satOffset.dy !== 0) && (
              <span className="text-amber-300/80">{satOffset.dx},{satOffset.dy}m</span>
            )}
          </div>
        )}

        {/* B1157：本地正射影像导入（无人机级 5-15cm/px，优于卫星源极限；全本地解析不入服务端） */}
        <input
          ref={orthoInputRef}
          type="file"
          accept=".tif,.tiff"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleOrthoFile(f);
            e.target.value = '';
          }}
        />
        <button
          className={`px-1.5 py-1 rounded text-xs transition-all ${orthoInfo ? 'bg-emerald-700/60 text-white' : 'text-gray-500 hover:text-gray-300'}`}
          onClick={() => orthoInputRef.current?.click()}
          title="导入本地无人机正射 GeoTIFF（EPSG:4326/3857；全本地解析，不上传）"
        >
          🛩
        </button>
        {orthoInfo && (
          <span className="px-2 py-1 text-xs text-emerald-300" title="正射贴图实测地面分辨率（诚实口径：按 bbox/输出网格计算）">
            正射 {orthoInfo.mPerPx < 1 ? `${(orthoInfo.mPerPx * 100).toFixed(0)}cm` : `${orthoInfo.mPerPx.toFixed(2)}m`}/px{orthoInfo.degraded ? '（已降采样）' : ''}
          </span>
        )}
        {orthoError && (
          <span className="px-2 py-1 text-xs text-red-300" title={orthoError}>
            ⚠ 正射导入失败
          </span>
        )}

        {/* B1342：动画速度总控滑条（spec⑤：全局流速 0.2~2.0，作用于气场/风场/水系/龙脉/脊谷所有流动动画） */}
        <label className="flex items-center gap-1 text-xs text-gray-300" title="动画速度总控：气场箭头/风场/水系顺流/龙脉飞线统一调速（穴周自动减速不受影响）">
          ⚡动画
          <input
            type="range"
            min={0.2}
            max={2}
            step={0.1}
            value={animSpeed}
            onChange={(e) => {
              const v = Number(e.target.value);
              setAnimSpeed(v);
              if (engineRef.current) engineRef.current.flowSpeedScale = v;
            }}
            className="w-16 accent-amber-400"
          />
          <span className="tabular-nums text-amber-200">{animSpeed.toFixed(1)}x</span>
        </label>

        {/* B1570：逐图层动画速度（规格⑤：水流/气场/龙脉/风各别调速，运行时直调引擎倍率，免重建） */}
        <details className="relative">
          <summary className="list-none cursor-pointer text-xs text-gray-300 hover:text-amber-200" title="逐图层动画速度：水流/气场/龙脉/风各别调速（乘在总控之上）">
            ⚙ 逐层
          </summary>
          <div className="absolute right-0 top-6 z-50 w-44 rounded-lg bg-gray-900/95 border border-gray-700 p-2 space-y-1">
            {([
              ['water', '🌊 水流', 'layerSpeedWater'],
              ['qi', '✨ 气场', 'layerSpeedQi'],
              ['dragon', '🐉 龙脉', 'layerSpeedDragon'],
              ['wind', '🌬 风', 'layerSpeedWind'],
            ] as const).map(([key, label, engineField]) => (
              <label key={key} className="flex items-center gap-1 text-xs text-gray-300">
                {label}
                <input
                  type="range"
                  min={0.2}
                  max={2}
                  step={0.1}
                  value={layerSpeeds[key]}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setLayerSpeeds((prev) => ({ ...prev, [key]: v }));
                    if (engineRef.current) (engineRef.current as unknown as Record<string, number>)[engineField] = v;
                  }}
                  className="w-14 accent-amber-400"
                />
                <span className="tabular-nums text-amber-200">{layerSpeeds[key].toFixed(1)}x</span>
              </label>
            ))}
          </div>
        </details>

        {/* B1130：降雨情景切换（水文图层开时显示）——雨强改变汇流/水滴动态 */}
        {layers?.hydrology && (
          <select
            className="px-1 py-0.5 rounded text-xs bg-gray-900/85 border border-sky-800/60 text-sky-200"
            value={rainScenarioId}
            onChange={(e) => setRainScenarioId(e.target.value as RainScenarioId)}
            title="降雨情景：雨强改变汇流峰值与流速（简化模型，非气象预报）"
          >
            {RAIN_SCENARIOS.map((s) => (
              <option key={s.id} value={s.id}>🌧{s.label} {s.intensityMmPerHour}mm/h</option>
            ))}
          </select>
        )}

        {/* B1130：风场情景切换（风场图层开时显示）——分季/昼夜藏风判读 */}
        {layers?.windField && (
          <select
            className="px-1 py-0.5 rounded text-xs bg-gray-900/85 border border-teal-800/60 text-teal-200"
            value={windScenarioId}
            onChange={(e) => setWindScenarioId(e.target.value as WindScenarioId)}
            title="风场情景：迎面风/冬夏季风/昼夜山谷风（藏风分情景判读，非 CFD）"
          >
            {WIND_SCENARIOS.map((s) => (
              <option key={s.id} value={s.id}>🌬{s.label}</option>
            ))}
          </select>
        )}

        {/* B1038：**水法四步**汇总卡（水口/互参/关拦/坐向）——统一呈现并支持复制导出 */}
        {waterMethodSummary.hasData && (
          <div className="bg-gray-900/85 backdrop-blur-sm rounded-lg px-2 py-1.5 max-w-[300px] text-[10px] text-slate-300">
            <div className="flex items-center justify-between mb-1">
              <span className="font-bold text-sky-300">水法四步</span>
              <button
                className="text-[11px] px-1.5 py-0.5 rounded border border-slate-700 hover:border-sky-600 text-slate-400"
                onClick={() => {
                  try { void navigator.clipboard?.writeText(waterMethodSummary.text); } catch { /* 忽略 */ }
                }}
                title="复制水法四步文本（可用于报告/存档）"
              >
                复制
              </button>
            </div>
            <ol className="flex flex-col gap-0.5">
              {waterMethodSummary.items.map((it) => (
                <li key={it.step} className="leading-tight">
                  <span
                    className={
                      it.tone === 'good' ? 'text-emerald-400'
                        : it.tone === 'caution' ? 'text-amber-400'
                          : it.tone === 'bad' ? 'text-rose-400' : 'text-slate-400'
                    }
                  >
                    {it.step}. {it.title}：{it.headline}
                  </span>
                </li>
              ))}
            </ol>
            {waterMethodCaution(waterMethodSummary) && (
              <div className="text-[11px] text-amber-500/90 mt-1">{waterMethodCaution(waterMethodSummary)}</div>
            )}
            {/* B1040：**口径说明**——四步为判读提示；水法评分另取「关锁判定 + 三合来去水方位」，
                两者口径不同，不可直接互推（避免读数与分数表面矛盾） */}
            <div className="text-[11px] text-slate-500 mt-1 leading-tight">
              注：以上为判读提示（DEM/要素几何推算）；「水法评分」另有口径（关锁判定 + 三合来去水方位），二者不可直接互推。
            </div>
          </div>
        )}
        {/* B1231/B1246：OSM 矢量缺失可见提示（诚实化）——区分「请求失败」与「范围内无数据」两种原因 */}
        {(osmWaterBodies ?? []).length === 0 && (osmRoads ?? []).length === 0 && (
          osmDegraded ? (
            <div className="bg-red-950/85 backdrop-blur-sm border border-red-700/50 rounded-lg px-2.5 py-1.5 text-[10px] text-red-200 leading-tight max-w-[260px]">
              ⚠ 真实水系/道路矢量（OSM）请求失败（{osmDegradedDetail || '网络'}；已自动重试与扩半径仍失败）：
              请检查服务端出站通道后重新分析。底图河道不会高亮为水脉。
            </div>
          ) : (
            <div className="bg-amber-950/85 backdrop-blur-sm border border-amber-700/50 rounded-lg px-2.5 py-1.5 text-[10px] text-amber-200 leading-tight max-w-[260px]">
              ⓘ 范围内 OSM 无水系/道路数据；B1343 已自动从 DEM 水文提取水系（蓝色宽带+顺流粒子）兑底，
              可扩大寻龙范围获得更全矢量。
              {engineRef.current?.demStreamFallbackUsed && (
                <button
      className="mt-1 block text-[11px] text-sky-300 underline hover:text-sky-200"
      onClick={() => {
        const gj = engineRef.current?.exportDEMStreamGeoJSON();
        if (!gj) return;
        const blob = new Blob([gj], { type: 'application/geo+json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `dem_streams_${Date.now()}.geojson`;
        a.click();
        URL.revokeObjectURL(a.href);
      }}
    >
      ⭇ 导出水系 GeoJSON（外部 GIS 验证）
    </button>
              )}
            </div>
          )
        )}
        {/* B5665：三套互斥预设（只改显隐；手动改层后转「自定义」） */}
        <div className="bg-gray-900/85 backdrop-blur-sm rounded-lg px-2 py-1 flex gap-1 flex-wrap items-center"
          data-testid="yin3d-presets">
          <span className="text-[10px] text-gray-500">预设</span>
          {(Object.keys(PRESET_LABEL) as LayerPreset[]).map((p) => (
            <button
              key={p}
              className={`px-1.5 py-0.5 rounded text-[10px] transition-all ${
                layerPreset === p ? 'bg-sky-700/70 text-white' : 'text-gray-400 hover:text-gray-200'
              }`}
              onClick={() => { setLayerVisibility({ ...resolvePresetLayers(p) } as Record<YinLayerType, boolean>); setLayerPreset(p); }}
              data-testid={`yin3d-preset-${p}`}
              title={p === 'vectorDemo' ? '白箭头=合成方向（示意），不参与评分' : PRESET_LABEL[p]}
            >
              {PRESET_LABEL[p]}
            </button>
          ))}
          {layerPreset === 'custom' && <span className="text-[10px] text-amber-400">自定义</span>}
          {layerPreset === 'vectorDemo' && (
            <span className="text-[10px] text-amber-400/90" data-testid="yin3d-synthetic-note">箭头为合成方向示意，不参与评分</span>
          )}
        </div>
        {/* 图层控制 */}
        <div className="bg-gray-900/85 backdrop-blur-sm rounded-lg px-2 py-1.5 flex gap-0.5 flex-wrap items-center">
          {LAYER_CONFIG.map(layer => (
            <button
              key={layer.id}
              className={`px-1.5 py-1 rounded text-xs transition-all ${
                layerVisibility[layer.id]
                  ? 'bg-green-700/60 text-white'
                  : 'text-gray-500 hover:text-gray-300'
              }`}
              onClick={() => toggleLayer(layer.id)}
              title={`${layer.label}（${layerVisibility[layer.id] ? '已开' : '已关'}）`}
              data-testid={`yin3d-layer-${layer.id}`}
            >
              {layer.icon}
            </button>
          ))}
          {/* B5631：具名清单入口（emoji 只有悬停才知道是什么；默认关的图层必须有可读入口） */}
          <button
            className={`px-1.5 py-1 rounded text-xs transition-all ${layerPanelOpen ? 'bg-sky-700/70 text-white' : 'text-gray-400 hover:text-gray-200'}`}
            onClick={() => setLayerPanelOpen(v => !v)}
            title="图层清单（名称/开关/默认关标注）"
            data-testid="yin3d-layer-panel-toggle"
          >
            ☰
          </button>
        </div>

        {layerPanelOpen && (
          <div
            className="bg-gray-900/95 backdrop-blur-sm rounded-lg p-2 w-[300px] max-h-[52vh] overflow-y-auto"
            data-testid="yin3d-layer-panel"
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] text-gray-200 font-medium">
                图层 {LAYER_CONFIG.filter(l => layerVisibility[l.id]).length}/{LAYER_CONFIG.length}
                <span className="text-gray-500 font-normal"> 已开/共</span>
              </span>
              <span className="flex gap-1">
                <button
                  className="px-1.5 py-0.5 rounded text-[10px] bg-emerald-800/60 text-emerald-100 hover:bg-emerald-700/70"
                  onClick={() => setLayerVisibility(prev => { const n = { ...prev }; for (const l of LAYER_CONFIG) n[l.id] = true; return n; })}
                  data-testid="yin3d-layer-all-on"
                >
                  全开
                </button>
                <button
                  className="px-1.5 py-0.5 rounded text-[10px] bg-gray-700/70 text-gray-100 hover:bg-gray-600/70"
                  onClick={() => setLayerVisibility({ ...DEFAULT_LAYER_VISIBILITY } as Record<YinLayerType, boolean>)}
                  data-testid="yin3d-layer-default"
                >
                  默认
                </button>
              </span>
            </div>
            {LAYER_CONFIG.map((l) => (
              <label key={l.id} className="flex items-center gap-1.5 py-0.5 text-[11px] cursor-pointer" title={l.label}>
                <input
                  type="checkbox"
                  className="accent-emerald-500 w-3 h-3"
                  checked={!!layerVisibility[l.id]}
                  onChange={() => toggleLayer(l.id)}
                />
                <span className={layerVisibility[l.id] ? 'text-gray-100' : 'text-gray-500'}>
                  {l.icon} {l.label.replace(/（.*?）/g, '').replace(/\(.*$/, '')}
                </span>
                {!DEFAULT_LAYER_VISIBILITY[l.id] && (
                  <span className="text-[10px] text-amber-500/80 ml-auto">默认关</span>
                )}
              </label>
            ))}
            {/* 2D 的「标签去重」必须在 3D 里也能看见并切换（B5631） */}
            {layers && onToggleLabelDedupe && (
              <label
                className="flex items-center gap-1.5 py-1 mt-1 border-t border-gray-700/60 text-[11px] cursor-pointer"
                title="关掉后显示全部标签（含被屏幕近距聚合成一个的那些）"
                data-testid="yin3d-label-dedupe"
              >
                <input
                  type="checkbox"
                  className="accent-amber-500 w-3 h-3"
                  checked={layers['标注去重'] !== false}
                  onChange={(e) => onToggleLabelDedupe(e.target.checked)}
                />
                <span className="text-gray-200">🏷️ 标签去重（关=显示全部标签）</span>
              </label>
            )}
          </div>
        )}

        {/* G62：罗盘样式二选一（专业 33 层盘面 / 旧版线框；总开关走 🧭 图层按钮） */}
        <div className="bg-gray-900/85 backdrop-blur-sm rounded-lg px-2 py-1.5 flex items-center gap-0.5" title="罗盘样式（专业 33 层盘面 / 旧版线框）">
          <span className="text-[10px] text-gray-400 mr-0.5">罗盘</span>
          <button
            className={`px-1.5 py-1 rounded text-xs transition-all ${compassStyle === 'professional' ? 'bg-amber-700/70 text-white' : 'text-gray-500 hover:text-gray-300'}`}
            onClick={() => setCompassStyleTo('professional')}
            title="专业 33 层盘面"
          >
            专业
          </button>
          <button
            className={`px-1.5 py-1 rounded text-xs transition-all ${compassStyle === 'classic' ? 'bg-amber-700/70 text-white' : 'text-gray-500 hover:text-gray-300'}`}
            onClick={() => setCompassStyleTo('classic')}
            title="旧版线框（24山分割线+8方位标签）"
          >
            线框
          </button>
        </div>

        {/* 龙脉线宽滑块 */}
        <div className="bg-gray-900/85 backdrop-blur-sm rounded-lg px-2 py-1.5 flex items-center gap-1.5" title="龙脉管道粗细（strength 自适应 × 此比例）">
          <span className="text-[10px] text-gray-400">线宽</span>
          <input
            type="range" min={0.2} max={2} step={0.1}
            value={dragonLineScale}
            onChange={e => handleLineScaleChange(Number(e.target.value))}
            className="w-16 accent-amber-500 cursor-pointer"
          />
          <span className="text-[10px] text-amber-300 w-6">{dragonLineScale.toFixed(1)}</span>
        </div>

        {/* B4639：淡化陡坡水文水带（默认关；陡坡段透明度减半，用于缓解"竖直尖刺"观感） */}
        <label className="bg-gray-900/85 backdrop-blur-sm rounded-lg px-2 py-1.5 flex items-center gap-1.5 text-[10px] text-slate-300 cursor-pointer" title="把斜率>45°的水文水带段单独降透明度（不改数据，只改观感）">
          <input
            type="checkbox"
            data-testid="yin_steep_fade"
            checked={steepFade}
            onChange={(e) => { const v = e.target.checked; setSteepFade(v); engineRef.current?.setHydrologySteepFade(v); }}
            className="accent-emerald-500"
          />
          淡化陡坡水带
        </label>
        {/* R4：垂直夸张滑块（缺省按起伏度自适应，拖动即手动覆盖） */}
        <div className="bg-gray-900/85 backdrop-blur-sm rounded-lg px-2 py-1.5 flex items-center gap-1.5" title="地形垂直夸张倍数（缺省按地形起伏度自适应：平原1.0/山地2.0）。水带沿陡坡在这种夸张下会显得接近竖直，属正常表现——需要更平缓可下调此值">
          <span className="text-[10px] text-gray-400">夸张</span>
          <input
            type="range" min={0.5} max={4} step={0.1}
            value={exagDisplay ?? 1}
            onChange={e => handleExagChange(Number(e.target.value))}
            className="w-16 accent-emerald-500 cursor-pointer"
          />
          <span className="text-[10px] text-emerald-300 w-8">{(exagDisplay ?? 1).toFixed(1)}×</span>
        </div>
      </div>
      )}

      {/* 底部图例 */}
      {/* B1201：图例扩充至参考图要素全覆盖（气场箭头/候选穴脉冲环/道路/径流热力/风场） */}
      {/* B4737：占位标记（判据不成立/不适用）也要有图例（2D 在 B4736 已补，3D 同步：龙格未定/朝案未检出） */}
      {/* B5631：**图例必须反映"这层现在开没开"** —— 用户反馈"图例上有、画面没有"：
          23 个图层里 10 个默认关（风场/气场箭头/径流热力/形家…），旧图例照旧彩色列出 ⇒ 找不到就以为丢了。 */}
      {/* B5699（用户反馈）：**底部图例默认收起**——31 条图例展开时铺成多行盖住地图底部；
          点「▶ 图例（N）」展开 /「▼ 收起图例」收起。展开态限高 35vh + 滚动，条目不换行。 */}
      <div
        className="absolute bottom-3 z-20 flex flex-col items-start gap-1"
        style={{ left: 12 + uiInset.left, maxWidth: `calc(100% - ${24 + uiInset.left + uiInset.right}px)` }}
      >
        <button
          className="rounded-md bg-gray-900/80 backdrop-blur-sm px-2 py-1 text-[11px] text-gray-300 hover:text-white"
          onClick={() => setLegendOpen(v => !v)}
          title="展开/收起图例（默认收起，避免遮挡地图；每条图例绑定图层开关状态）"
          data-testid="yin3d-legend-toggle"
        >
          {legendOpen ? '▼ 收起图例' : `▶ 图例（${LEGEND_ITEMS.length}）`}
        </button>
        {legendOpen && (
          <div
            data-testid="yin3d-legend"
            className="rounded-lg bg-gray-900/85 backdrop-blur-sm px-3 py-1.5 text-[11px] text-gray-300 flex gap-x-3 gap-y-1 flex-wrap max-h-[35vh] overflow-y-auto"
          >
            <span className="font-bold text-gray-100 mr-1 whitespace-nowrap">寻龙引擎</span>
            {LEGEND_ITEMS.map((it) => (
              <span
                key={it.label}
                className={`flex items-center gap-1 whitespace-nowrap ${layerVisibility[it.layer] ? '' : 'opacity-35'}`}
                title={`${it.label} ｜ 图层「${LAYER_CONFIG.find(l => l.id === it.layer)?.label ?? it.layer}」${layerVisibility[it.layer] ? '已开' : '已关（左上 ☰ 图层可开）'}`}
              >
                <span className={`${it.dot} inline-block shrink-0`} /> {it.label}
              </span>
            ))}
            <span className="text-gray-500 whitespace-nowrap">| 鼠标拖动旋转 / 滚轮缩放</span>
            {LAYER_CONFIG.some(l => !layerVisibility[l.id]) && (
              <span className="text-amber-500/80 whitespace-nowrap">灰=该层已关（☰ 图层）</span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
