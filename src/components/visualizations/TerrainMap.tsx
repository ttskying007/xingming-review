/**
 * 阴宅地形地图组件 — Leaflet 地图封装
 *
 * 功能：OpenTopoMap 瓦片层、穴位标注、龙脉路径、四象标注、区域框选
 *       + 13 项增强可视化要素（朝向线、水法、山标注、明堂、罗城等）
 *       + 透明罗盘 SVG 叠加层（可调层数 / 透明度 / 缩放自适应）
 *       + 图层切换不重载（显隐而非销毁重建）
 *       + z-index 修复（浮动面板不被地图遮挡）
 *       + 11个独立图层组 + zoom级别显隐控制
 * 注意：仅在浏览器端渲染（SSR 兼容）
 */

import { isInferredWater, waterLineStyle, waterTooltipText } from './yin2d_water_style';   // B4646
import { pickBridgeLabelIndices, bridgePopupHtml, bridgeLabelText } from './yin2d_bridge_specs';   // B4645
import { formatRoadType, formatWaterType } from '../../utils/yin_content_labels';   // B5510
import { escapeHtml } from '../../utils/escape_html';
import { extractRidgeValleyLines } from '../../engine/fengshui/yin/ridge_valley_lines';   // B4647（2D 脊/谷带）
import { detectDepressions } from '../../engine/fengshui/yin/hydrology_flow';   // B4648（2D 洼地积水）
import React, { useEffect, useRef, useState } from 'react';
import type {
  XuePoint, DragonVein, FourSymbols, WaterFeature, SymbolFeature,
  DragonVeinFeatures, MingTangFeature,
} from '../../engine/fengshui/types';
import { renderLuopanSVG } from './TerrainLuopanOverlay';
// G62b：罗盘盘面主题类型（盘色可调）
import type { LuopanTheme } from './luopan_canvas_core';
import { fetchRiverData } from '../../engine/fengshui/dem_client';
import { ContourLines } from './ContourLines';

/** 水口关锁三色（lockLevel: full 金 / half 橙 / none 灰）与文案（评分数据同步可视化） */
function gateLockColor(wg: { isLocked: boolean; lockLevel?: 'full' | 'half' | 'none' }): string {
  if (!wg.isLocked) return '#0066FF';
  return wg.lockLevel === 'full' ? '#ffd700' : wg.lockLevel === 'half' ? '#ff9800' : '#9e9e9e';
}
/** V10 等高线自适应间隔：按 DEM 高差（山区 20m / 丘陵 10m / 平原 5m） */
function autoContourInterval(dem: { data: number[][] } | undefined): number {
  if (!dem || !dem.data || dem.data.length === 0) return 5;
  let min = Infinity, max = -Infinity;
  for (const row of dem.data) for (const v of row) {
    if (!Number.isFinite(v)) continue;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  if (!Number.isFinite(min) || !Number.isFinite(max)) return 5;
  const span = max - min;
  return span >= 800 ? 20 : span >= 300 ? 10 : 5;
}

function gateLockLabel(wg: { isLocked: boolean; lockLevel?: 'full' | 'half' | 'none' }): string {
  if (!wg.isLocked) return '(开)';
  const lv = wg.lockLevel === 'full' ? '锁·紧' : wg.lockLevel === 'half' ? '锁·半' : '锁·松';
  return `(${lv})`;
}
import { HillshadeOverlay } from './HillshadeOverlay';
import type { MapAnnotation } from '../../engine/fengshui/annotation_schema';
import type { XueHeatmapResult } from '../../engine/fengshui/yin/xue_heatmap';
// M3-T3.2：卫星指数栅格（NDWI 水体，卫星指数 viewMode 叠加）
import type { SatelliteIndexResult } from '../../engine/fengshui/yin/satellite_index';
import { populateRing72 } from '../../engine/fengshui/luopan_engine';
// G42 兜底审计打点（瓦片代理失败回退直连，后台 FallbackAuditTab 审计迭代）
import { recordAndFlush } from '../../engine/audit/fallback_log';
// G54 图形样式：标注字号/线宽跟随 GraphStylePanel（localStorage 持久化）
import { loadGraphStyle, GRAPH_STYLE_CHANGE_EVENT } from '../../engine/graph_style';
import { useLayerDisplayStore } from '../../stores/layerDisplayStore';

// leaflet 基础样式与默认 marker 图标本地化（发布场景客户端无代理，unpkg CDN 不可达，随构建产物打包）
import 'leaflet/dist/leaflet.css';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

// 72龙穿山详情静态数据（与坐向无关，提升为模块级常量避免每次渲染重算72条目）
const RING72_ENTRIES = populateRing72('diPan', 0);

// 瓦片服务端代理开关（VITE_TILE_PROXY_ENABLED=false 时回退客户端直连；默认走 /api/tiles 代理）
// 需求4：与 tile_fallback 共享常量，保证 Leaflet/MapLibre/Cesium 三端代理 URL 与直连 URL 一致
import {
  TILE_PROXY_ENABLED,
  TILE_FALLBACK_ENABLED,
  OSM_TILE_URL_DIRECT_LEAFLET,
  SATELLITE_TILE_URL_DIRECT_LEAFLET,
  OSM_TILE_URL_PROXY_LEAFLET,
  SATELLITE_TILE_URL_PROXY_LEAFLET,
  TOPO_TILE_URL_PROXY_LEAFLET,
  TOPO_TILE_URL_DIRECT_LEAFLET,
  browserDirectFallbackEnabled,
} from '../../utils/tile_fallback';
const OSM_TILE_URL = TILE_PROXY_ENABLED ? OSM_TILE_URL_PROXY_LEAFLET : OSM_TILE_URL_DIRECT_LEAFLET;
const SATELLITE_TILE_URL = TILE_PROXY_ENABLED ? SATELLITE_TILE_URL_PROXY_LEAFLET : SATELLITE_TILE_URL_DIRECT_LEAFLET;
// 地形瓦片（OpenTopoMap z≤17）：默认经服务端代理 /api/tiles/topo，代理失败运行期回退直连
const TOPO_TILE_URL = TILE_PROXY_ENABLED ? TOPO_TILE_URL_PROXY_LEAFLET : TOPO_TILE_URL_DIRECT_LEAFLET;

/**
 * Leaflet 瓦片层运行期回退（需求4 + 发布架构）：代理瓦片持续失败时，发布模式
 * （客户端零直连）不做任何切换——仅降级提示/代理图层间回退（如 topo 失败隐藏）；
 * 仅构建期显式 VITE_GEO_DIRECT_FALLBACK=true 的降级模式才切换浏览器直连上游。
 * reverted 闭包防重复切换（tileerror 不携带状态码，正常缺失瓦片 404 也会触发，
 * 但切换目标与代理同源，误触发仅等效于提前直连，风险可控）。
 */
function bindTileFallback(layer: any, directUrl: string): void {
  if (!TILE_PROXY_ENABLED || !TILE_FALLBACK_ENABLED || !browserDirectFallbackEnabled()) return;
  let reverted = false;
  layer.on('tileerror' as any, () => {
    if (reverted) return;
    reverted = true;
    // G42 兜底审计：瓦片代理持续失败切换直连（仅构建期显式降级模式生效）
    recordAndFlush('tile-fallback', '瓦片代理失败（tileerror）', '浏览器直连上游', directUrl);
    try { layer.setUrl(directUrl); } catch { /* 切换失败不阻塞后续流程 */ }
  });
}

// ===== 拆分模块（阶段2 W4 瘦身平移，行为不变） =====
import {
  offsetCoord,
  getFacingLine,
  getMingTangCenter,
  findNearestVeinPoint,
  findBranchAttachPoint,
  createLayerFingerprints,
  BRANCH_ATTACH_MAX_M,
  simplifyVeinPath,
  drawVeinPolylines,
  DEFAULT_ZOOM_VISIBILITY,
  zoomHintFor,   // B4664
  acquireLayerGroup,   // B4657/B4668（抽到 helpers 以便行为单测）
  spreadLabels,
  detailPopupHTML,
  approxBearing,
  approxDistM,
  metersToPixels,
  zoomScaleFactor,
  detectGorges,
  buildMountainChain,
  demToCanvasUrl,
  labelHTML,
  renderMountainShape,
  renderSandArc,
  renderJiaEr,
  renderNiuJiaoSha,
  renderYao,
} from './terrain_map/terrain_map_helpers';
import type { MountainWithPos, WaterGateInfo, DEMGrid, LabelInfo } from './terrain_map/terrain_map_helpers';
import {
  injectMapStyles,
  LAYER_CONFIGS,
  LAYER_GROUPS_ORDER,
  MOUNTAIN_DETAILS,
  build120FenjinData,
  MOUNTAIN_ANGLES,
} from './terrain_map/terrain_map_config';
import type { MeasureMode } from './terrain_map/terrain_map_config';
import { renderExtraLayers } from './terrain_map/terrain_map_extra_layers';
import { pickSuppressedLabels } from './terrain_map/label_collision';
import { NODE_CHAIN_COLORS } from '../../engine/fengshui/yin/vein_contract';
// 对外契约保持：renderYuQi 原为本文件具名导出
export { renderYuQi } from './terrain_map/terrain_map_helpers';

/**
 * R15-T1.4~1.8 寻龙深化要素统一渲染（出脉三格/入首五格/星峰九星/龙之四格/三势三落/龙法七要/水口砂六类/官鬼禽曜）
 * 主加载 useEffect 与 updateDataLayers 双调用，消除双实现漂移（防止数据更新后新要素消失）。
 * 契约：8 个图层组 key 与 YinToolbar LAYER_GROUPS 严格同名，每要素独立开关；
 * hover/popup 附依据文本，符合"只算不画禁止"铁律（可视化+图例+开关三件套）。
 */
function renderDragonDeepFeatures(
  L: any,
  getGroup: (name: string) => any,
  dragonFeatures: DragonVeinFeatures | undefined,
  dragonVeins: DragonVein[],
  xuePoints: XuePoint[],
): void {
  // —— 1. 入首五格（直/横/飞/游/回）：标尺段按格着色 + 格名标签 + 依据 popup ——
  const rushouLayer = getGroup('入首');
  {
    const ap = dragonFeatures?.approachPattern;
    const AP_COLORS: Record<string, string> = { 直入: '#00FF00', 横入: '#FFFF00', 飞入: '#FF8800', 游入: '#FF00FF', 回入: '#FFD700' };
    const apColor = ap ? (AP_COLORS[ap.pattern] ?? '#00FF00') : '#00FF00';
    const apPos = dragonFeatures?.approach?.length ? dragonFeatures.approach[dragonFeatures.approach.length - 1] : undefined;
    if (dragonFeatures?.approach && dragonFeatures.approach.length > 1) {
      L.polyline(dragonFeatures.approach as any, {
        color: apColor, weight: 3, dashArray: '8,4', opacity: 0.8,
      }).addTo(rushouLayer);
    }
    if (ap && apPos) {
      L.circleMarker(apPos as any, {
        radius: 6, color: apColor, fillColor: apColor, fillOpacity: 0.4, weight: 2,
      }).addTo(rushouLayer).bindPopup(`<b>入首：${ap.pattern}</b><br>${ap.desc}`);
      L.marker(apPos as any, {
        icon: L.divIcon({
          html: `<div class="fs-map-label" style="border-color:${apColor}">${ap.pattern}</div>`,
          className: '', iconSize: [50, 16], iconAnchor: [25, 10],
        }),
        interactive: false,
      }).addTo(rushouLayer);
    }
  }

  // —— 2. 星峰九星徽章：祖山/少祖山/父山/朝山/案山 五角色星名（九星 + 五星色点 + 吉凶边框），popup 81 变体依据 ——
  const xingfengLayer = getGroup('星峰');
  const starPeakBadges = dragonFeatures?.starPeaks ?? [];
  if (starPeakBadges.length > 0) {
    const WX_COLORS: Record<string, string> = { 金: '#E8C4A0', 木: '#4CAF50', 水: '#2196F3', 火: '#F44336', 土: '#A1887F' };
    starPeakBadges.forEach(pk => {
      const wxColor = WX_COLORS[pk.wuxing] ?? '#888';
      const ok = pk.auspicious;
      const starText = `${pk.star}${pk.variant ? `·${pk.variant}` : ''}`;
      const mk = L.marker(pk.pos as any, {
        icon: L.divIcon({
          html: `<div style="display:flex;align-items:center;gap:3px;font-size:10px;font-weight:bold;color:#fff;background:rgba(10,20,10,.82);border:1.5px solid ${ok ? '#22c55e' : '#ef4444'};border-radius:4px;padding:1px 5px;white-space:nowrap;box-shadow:0 0 5px rgba(0,0,0,.7)">` +
            `<span style="width:7px;height:7px;border-radius:50%;background:${wxColor};display:inline-block"></span>` +
            `${pk.peakType}·${starText}${ok ? '·吉' : '·凶'}</div>`,
          className: '', iconSize: [110, 18], iconAnchor: [55, 14],
        }),
        zIndexOffset: 400,
      }).addTo(xingfengLayer);
      mk.bindPopup(
        `<div style="font-size:12px;min-width:190px"><b style="color:${ok ? '#22c55e' : '#ef4444'}">${pk.peakType}·${pk.star}${pk.variant ? `（${pk.variant}）` : ''}</b>` +
        `（置信度 ${Number.isFinite(Number(pk.confidence)) ? Math.round(Number(pk.confidence) * 100) : '—'}%）<br>${pk.desc}</div>`,
      );
    });
  }

  // —— 3. 开帐两翼 + 出脉三格：紫色半透明多边形（两翼端点连线）+ 出脉方向箭头 + 格名标签 ——
  const chumaiLayer = getGroup('出脉');
  const curtainInfo = dragonFeatures?.curtainSpread;
  /**
   * B4732b —— 出脉同理：`curtainSpread` 缺失（开帐未检出）时该层整块为空。
   * 开帐已双源（`kaizhang` 回退在面板侧），但地图侧出脉只能靠 `curtainSpread`；
   * 未检出时给一行说明，避免"开关打开什么都没"。
   */
  if (!curtainInfo && xuePoints?.[0]) {
    L.marker(xuePoints[0].coordinates as any, {
      icon: L.divIcon({
        html: `<div style="color:#9370DB;font-size:10px;font-weight:bold;text-shadow:0 0 3px #000,0 0 6px #000;white-space:nowrap;pointer-events:none">出脉：未检出开帐两翼</div>`,
        className: '', iconSize: [150, 14], iconAnchor: [75, -54],
      }),
      interactive: false,
    }).addTo(chumaiLayer).bindPopup(
      `<b>出脉未检出</b><br>出脉箭头需要「开帐两翼」作起点（两翼端点连线 + 出口段走向）<br>` +
      `<span style="color:#94a3b8;font-size:11px">未检出开帐时无法定位出脉方向，属正常结果</span>`,
    );
  }
  if (curtainInfo && !Array.isArray(curtainInfo)) {
    L.polygon([curtainInfo.pos, curtainInfo.leftWing, curtainInfo.rightWing] as any, {
      color: '#9370DB', weight: 2, fillColor: '#9370DB', fillOpacity: 0.15,
      dashArray: '6,4', opacity: 0.9,
    }).addTo(chumaiLayer);
    [curtainInfo.leftWing, curtainInfo.rightWing].forEach(w => {
      L.marker(w as any, {
        icon: L.divIcon({
          html: `<div style="color:#9370DB;font-size:13px;font-weight:bold;text-shadow:0 0 3px #000">◈</div>`,
          className: '', iconSize: [14, 14], iconAnchor: [7, 7],
        }),
        interactive: false,
      }).addTo(chumaiLayer);
    });
    // 出脉偏差角：出口段走向与帐轴夹角
    let devDeg: number | null = null;
    if (curtainInfo.exitBearing != null && curtainInfo.axisBearing != null) {
      const raw = Math.abs(curtainInfo.exitBearing - curtainInfo.axisBearing) % 360;
      devDeg = Math.round(raw > 180 ? 360 - raw : raw);
    }
    if (curtainInfo.exitBearing != null) {
      const br = curtainInfo.exitBearing * Math.PI / 180;
      const latM = 80 / 111320;
      const lngM = 80 / (111320 * Math.max(0.1, Math.cos(curtainInfo.pos[0] * Math.PI / 180)));
      const arrowEnd: [number, number] = [
        curtainInfo.pos[0] + Math.cos(br) * latM,
        curtainInfo.pos[1] + Math.sin(br) * lngM,
      ];
      L.polyline([curtainInfo.pos, arrowEnd] as any, {
        color: '#9370DB', weight: 2, dashArray: '2,3', opacity: 0.9,
      }).addTo(chumaiLayer);
      L.marker(arrowEnd as any, {
        icon: L.divIcon({
          // ➤ 默认指向右（东=90°），旋转到地理方位角
          html: `<div style="color:#9370DB;font-size:14px;font-weight:bold;text-shadow:0 0 3px #000;transform:rotate(${curtainInfo.exitBearing - 90}deg)">➤</div>`,
          className: '', iconSize: [14, 14], iconAnchor: [7, 7],
        }),
        interactive: false,
      }).addTo(chumaiLayer);
    }
    L.marker(curtainInfo.pos as any, {
      icon: L.divIcon({
        html: `<div class="fs-map-label" style="border-color:#9370DB">出脉·${curtainInfo.aspect}${devDeg != null ? `(偏${devDeg}°)` : ''}</div>`,
        className: '', iconSize: [96, 16], iconAnchor: [48, 20],
      }),
      interactive: false,
    }).addTo(chumaiLayer);
  }

  // —— 4. 龙法七要徽章列：结穴旁 7 小圆点 绿=得/红=失，hover 显示依据 + 总评标签 ——
  const qiyaoLayer = getGroup('七要');
  const se = dragonFeatures?.sevenEssentials;
  if (se && xuePoints?.[0]) {
    const seBase: [number, number] = [xuePoints[0].coordinates[0] + 0.0012, xuePoints[0].coordinates[1] + 0.0022];
    const seD = 0.001; // 徽章间距（约 90m 东西向）
    se.items.forEach((it, idx) => {
      const pos: [number, number] = [seBase[0], seBase[1] + idx * seD];
      const color = it.ok ? '#4CAF50' : '#F44336';
      const mk = L.marker(pos, {
        icon: L.divIcon({
          html: `<div style="width:13px;height:13px;border-radius:50%;background:${color};border:2px solid #fff;box-shadow:0 0 5px ${color};cursor:help" title="${it.key}：${it.ok ? '得' : '失'}"></div>`,
          className: '', iconSize: [13, 13], iconAnchor: [7, 7],
        }),
        zIndexOffset: 500,
      }).addTo(qiyaoLayer);
      mk.bindTooltip(
        `<b>龙法七要·${it.key}</b>：${it.ok ? '✅ 得' : '❌ 失'}（${Number.isFinite(Number(it.score)) ? Math.round(Number(it.score) * 100) : '—'} 分）<br>` +
        `依据：${it.evidence}<br><span style="color:#cbd5e1">${it.desc}</span>`,
        { sticky: true, direction: 'top' },
      );
    });
    // 图例文字（含总评）
    L.marker([seBase[0] + 0.0008, seBase[1] + seD * 3], {
      icon: L.divIcon({
        html: `<div class="fs-map-label" style="border-color:${se.passed ? '#4CAF50' : '#F44336'};background:rgba(10,20,10,.85)">龙法七要 ${se.passedCount}/${se.total}${se.passed ? ' 得脉' : ' 失脉'}</div>`,
        className: '', iconSize: [110, 18], iconAnchor: [55, 9],
      }),
      interactive: false,
    }).addTo(qiyaoLayer);
  }

  // —— 5. 龙之四格：主脉中段半透明色带（梧桐/芍药/蒹葭/杨柳）+ popup 枝脚统计依据 ——
  const longgeLayer = getGroup('龙格');
  const dp = dragonFeatures?.dragonPattern;
  if (dp) {
    const DP_COLORS: Record<string, string> = { 梧桐: '#22c55e', 芍药: '#ec4899', 蒹葭: '#a16207', 杨柳: '#eab308' };
    const mainPath = (dragonVeins ?? []).find(v => v.level === 'main' && v.path.length > 1)?.path;
    if (mainPath) {
      L.polyline(mainPath as any, {
        color: DP_COLORS[dp.pattern] ?? '#888', weight: 6, opacity: 0.3, dashArray: '2,8', smoothFactor: 2,
      }).addTo(longgeLayer).bindPopup(
        `<div style="font-size:12px;min-width:210px"><b style="color:${DP_COLORS[dp.pattern] ?? '#888'}">龙格·${dp.pattern}</b>` +
        `（置信度 ${Number.isFinite(Number(dp.confidence)) ? Math.round(Number(dp.confidence) * 100) : '—'}%）<br>${dp.desc}</div>`,
      );
    }
  }

  /**
   * B4731 —— **龙格"未定"也要有图**（与 B4729/B4730 同口径）。
   * 判据要求「沿主脉检出左右枝脚样本 ≥2」，30m DEM 上几乎不成立 ⇒ 开关打开一片空白。
   * 这里在主脉中点画一枚小方块 + 标签，把 basis（实测枝脚数）写在图上；判据本身不动。
   */
  if (!dragonFeatures?.dragonPattern && Array.isArray(dragonVeins) && dragonVeins.length > 0) {
    const main = dragonVeins.find(v => v.level === 'main' && v.path.length > 1);
    const mid = main ? main.path[Math.floor((main.path.length - 1) / 2)] : null;
    if (mid) {
      const basisTxt = String(dragonFeatures?.dragonPatternBasis ?? '').trim();
      L.rectangle(
        [[mid[0] - 0.0006, mid[1] - 0.0006], [mid[0] + 0.0006, mid[1] + 0.0006]] as any,
        { color: '#94a3b8', weight: 1, dashArray: '2,4', fillOpacity: 0.15, interactive: true },
      ).addTo(longgeLayer).bindPopup(
        `<b>龙格：未定</b><br>${basisTxt ? `实测：${basisTxt}<br>` : ''}` +
        `判据：沿主脉检出左右枝脚样本 ≥2 才判「梧桐/芍药/蒹葭/杨柳」<br>` +
        `<span style="color:#94a3b8;font-size:11px">方块只是主脉中点标记，不代表龙格范围</span>`,
      );
      L.marker(mid as any, {
        icon: L.divIcon({
          html: `<div style="color:#94a3b8;font-size:10px;font-weight:bold;text-shadow:0 0 3px #000,0 0 6px #000;white-space:nowrap;pointer-events:none">龙格：未定（枝脚样本不足）</div>`,
          className: '', iconSize: [170, 14], iconAnchor: [85, -16],
        }),
        interactive: false,
      }).addTo(longgeLayer);
    }
  }

  // —— 6. 三势三落：穴位前落脉方向箭头（中落绿/左落蓝/右落橙）+ 标签 + 三势明细 popup ——
  const sanluoLayer = getGroup('三落');
  const ss = dragonFeatures?.sanShiSanLuo;
  if (ss && xuePoints?.[0]) {
    const LUO_COLORS: Record<string, string> = { 中落: '#22c55e', 左落: '#3b82f6', 右落: '#f59e0b' };
    const lc = LUO_COLORS[ss.sanLuo] ?? '#22c55e';
    // 落脉方向：取入首段（approach 末端两点的地理方位，0=北顺时针）
    const ap = dragonFeatures?.approach;
    let luoBearing: number | null = null;
    if (ap && ap.length > 1) {
      const a0 = ap[ap.length - 2];
      const a1 = ap[ap.length - 1];
      const cosLat = Math.max(0.1, Math.cos(a0[0] * Math.PI / 180));
      luoBearing = (Math.atan2((a1[1] - a0[1]) * cosLat, a1[0] - a0[0]) * 180 / Math.PI + 360) % 360;
    }
    if (luoBearing != null) {
      const br = luoBearing * Math.PI / 180;
      const latM = 120 / 111320;
      const lngM = 120 / (111320 * Math.max(0.1, Math.cos(xuePoints[0].coordinates[0] * Math.PI / 180)));
      const arrowStart: [number, number] = [
        xuePoints[0].coordinates[0] - Math.cos(br) * latM,
        xuePoints[0].coordinates[1] - Math.sin(br) * lngM,
      ];
      L.polyline([arrowStart, xuePoints[0].coordinates] as any, {
        color: lc, weight: 3, dashArray: '4,3', opacity: 0.9,
      }).addTo(sanluoLayer).bindPopup(
        `<div style="font-size:12px;min-width:220px"><b style="color:${lc}">三势三落·${ss.sanLuo}</b><br>${ss.desc}</div>`,
      );
      L.marker(xuePoints[0].coordinates as any, {
        icon: L.divIcon({
          // ➤ 默认指向右（东=90°），旋转到地理方位角
          html: `<div style="color:${lc};font-size:16px;font-weight:bold;text-shadow:0 0 3px #000;transform:rotate(${luoBearing - 90}deg)">➤</div>`,
          className: '', iconSize: [16, 16], iconAnchor: [8, 8],
        }),
        interactive: false,
      }).addTo(sanluoLayer);
      // 三落标签（穴位后侧，避免与结穴标签重叠）
      L.marker([xuePoints[0].coordinates[0] - 0.0016, xuePoints[0].coordinates[1]] as any, {
        icon: L.divIcon({
          html: `<div class="fs-map-label" style="border-color:${lc}">${ss.sanLuo}</div>`,
          className: '', iconSize: [44, 16], iconAnchor: [22, 8],
        }),
        interactive: false,
      }).addTo(sanluoLayer);
    }
  }

  // —— 7. 水口砂六类（罗星/罗城/华表/北辰/捍门/鱼袋三印）：彩色圆点 + 类名 + 距穴/距水口距离 popup ——
  const shuikoushaLayer = getGroup('水口砂');
  const SAND_TYPE_COLORS: Record<string, string> = {
    '罗星': '#00BFFF', '罗城': '#87CEEB', '华表': '#4169E1',
    '北辰': '#000080', '捍门': '#4682B4', '鱼袋': '#5F9EA0',
  };
  (dragonFeatures?.waterMouthSands ?? []).forEach(s => {
    const c = SAND_TYPE_COLORS[s.type] ?? '#00BFFF';
    L.marker(s.pos as any, {
      icon: L.divIcon({
        html: `<div style="width:12px;height:12px;border-radius:50%;background:${c};border:1.5px solid #fff;box-shadow:0 0 4px rgba(0,0,0,.8)"></div>`,
        className: '', iconSize: [12, 12], iconAnchor: [6, 6],
      }),
    }).addTo(shuikoushaLayer)
      .bindPopup(`<div style="font-size:12px;min-width:170px"><b style="color:${c}">${s.type}</b>（距穴 ${s.distM}m / 距水口 ${s.distFromGateM}m）<br>${s.desc}</div>`);
    L.marker(s.pos as any, {
      icon: L.divIcon({
        html: `<div style="font-size:9px;color:${c};text-shadow:0 0 3px #000;white-space:nowrap;pointer-events:none">${s.type}</div>`,
        className: '', iconSize: [40, 12], iconAnchor: [20, 14],
      }),
      interactive: false,
    }).addTo(shuikoushaLayer);
  });

  // —— 8. 官鬼禽曜四类（官星/鬼星/禽星/曜星）：彩色圆点 + 类名 + 距离标签 ——
  const guanguiLayer = getGroup('官鬼禽曜');
  const GUIGUAN_COLORS: Record<string, string> = {
    '官星': '#FFB6C1', '鬼星': '#C71585', '禽星': '#20B2AA', '曜星': '#FF69B4',
  };
  (dragonFeatures?.guanGuiQinYao ?? []).forEach(g => {
    const c = GUIGUAN_COLORS[g.kind] ?? '#FF69B4';
    L.marker(g.pos as any, {
      icon: L.divIcon({
        html: `<div style="width:11px;height:11px;border-radius:50%;background:${c};border:1.5px solid #fff;box-shadow:0 0 4px rgba(0,0,0,.8)"></div>`,
        className: '', iconSize: [11, 11], iconAnchor: [5, 5],
      }),
    }).addTo(guanguiLayer)
      .bindPopup(`<div style="font-size:12px;min-width:170px"><b style="color:${c}">${g.kind}</b>（距穴 ${g.distM}m）<br>${g.desc}</div>`);
    L.marker(g.pos as any, {
      icon: L.divIcon({
        html: `<div style="font-size:9px;color:${c};text-shadow:0 0 3px #000;white-space:nowrap;pointer-events:none">${g.kind}·${g.distM}m</div>`,
        className: '', iconSize: [56, 12], iconAnchor: [28, 14],
      }),
      interactive: false,
    }).addTo(guanguiLayer);
  });

  /**
   * B4732 —— **官鬼禽曜「未检出」也要有图**（B4729/B4730/B4731 同族收口）。
   * 该层四类都来自地形识别（乐山/鬼山/禽星/曜星），平原或朝向不合时全空是正常结果；
   * 但此前开关打开一片空白。这里在穴场旁给一行"未检出"说明 + 各类是否找到。
   */
  if ((dragonFeatures?.guanGuiQinYao ?? []).length === 0 && xuePoints?.[0]) {
    const kinds = ['官星', '鬼星', '禽星', '曜星'];
    L.marker(xuePoints[0].coordinates as any, {
      icon: L.divIcon({
        html: `<div style="color:#C71585;font-size:10px;font-weight:bold;text-shadow:0 0 3px #000,0 0 6px #000;white-space:nowrap;pointer-events:none">官鬼禽曜：${kinds.join('/')} 均未检出</div>`,
        className: '', iconSize: [230, 14], iconAnchor: [115, -40],
      }),
      interactive: false,
    }).addTo(guanguiLayer).bindPopup(
      `<b>官鬼禽曜未检出</b><br>四类均需在穴场特定方位/距离内识别到独立峰体：<br>` +
      `官星（穴后/朝案侧）、鬼星（穴后近身）、禽星（水口）、曜星（外围尖峰）<br>` +
      `<span style="color:#94a3b8;font-size:11px">平原或朝向前方无独立峰体时全空是正常结果</span>`,
    );
  }

  /**
   * B4689 —— **输入计数**：本函数负责的 5 个"寻龙深化"层各有多少条输入。
   * 只有 `groupCounts`（画出几个）时，"空层"到底是"没有数据"还是"没画"分不清
   * （B4676 的 3D 版就是靠 Input/Drawn 配对才说清）。
   */
  try {
    const w = window as unknown as { __yin2dDebug?: Record<string, unknown> };
    if (w.__yin2dDebug) {
      const arr = (v: unknown) => (Array.isArray(v) ? v.length : 0);
      w.__yin2dDebug.layerInputs = {
        官鬼禽曜: arr(dragonFeatures?.guanGuiQinYao),
        水口砂: arr(dragonFeatures?.waterMouthSands),
        星峰: arr(dragonFeatures?.starPeaks),
        三落: dragonFeatures?.sanShiSanLuo ? 1 : 0,
        七要: dragonFeatures?.sevenEssentials ? 1 : 0,
        出脉: arr((dragonFeatures as { exitMai?: unknown[] })?.exitMai),
        龙格: arr((dragonFeatures as { longGe?: unknown[] })?.longGe),
      };
    }
  } catch { /* 无 window */ }
}


interface TerrainMapProps {
  center?: [number, number];
  zoom?: number;
  xuePoints?: XuePoint[];
  dragonVeins?: DragonVein[];
  fourSymbols?: FourSymbols;
  facing?: number;
  waterFeatures?: WaterFeature[];
  waterGate?: WaterGateInfo;
  facingMountain?: MountainWithPos;
  tableMountain?: MountainWithPos;
  leShan?: MountainWithPos;
  guiShan?: MountainWithPos;
  mingTang?: MingTangFeature;
  dragonFeatures?: DragonVeinFeatures;
  demData?: DEMGrid;
  /** R6 统一标识数组（物理环境等，D15/F21） */
  annotations?: MapAnnotation[];
  /** E1.4 穴位吉凶热区（V1.3 半透明色带叠加） */
  xueHeatmap?: XueHeatmapResult;
  /** M3-T3.2 卫星指数栅格（NDWI 水/陆色带叠加，spec §6.1） */
  satelliteIndex?: SatelliteIndexResult;
  /** OSM 道路（寻龙可视化：2D 道路层，含路名标注；b_viz 审查断链修复） */
  osmRoads?: Array<{ coordinates?: [number, number][]; name?: string; type?: string; distance?: number }>;
  /**
   * B4644 —— **2D 此前完全没有桥梁层**（3D 有）：用户"元素缺失"的一条。
   * 数据来自报告 `details.osmBridges`（coordinates / name / distance）。
   */
  osmBridges?: Array<{ coordinates?: [number, number][]; name?: string; distance?: number }>;
  /** B4713：面板权威来源的开帐位置（`dragonClassification.kaizhang[].position`）——`dragonFeatures.curtainSpread` 恒空时的兜底 */
  kaizhangPoints?: Array<[number, number]>;
  /** B2515：OSM 水系（2D 水系层——此前 OSM 真实水体只在 3D 渲染，2D 图「河道/江/水识别不出来」实锤断点；
   *  用户反馈 2026-10-09：物理河道/路/江/水识别不出来 → 2D 主图补 OSM 水系图层，渲染 river/stream/canal/lake 全形态 */
  osmWaterBodies?: Array<{ coordinates?: [number, number][]; name?: string; type?: string; distance?: number }>;
  /** B3290：人工地物 2D 图层（塔类/铁路/高建筑——此前只在 3D 与清单可见，2D 缺席致「没识别到」误感） */
  osmTowersList?: Array<{ position?: [number, number]; name?: string; towerType?: string; distance?: number; height?: number | null; heightSource?: string }>;
  osmRailwaysList?: Array<{ coordinates?: [number, number][]; name?: string; railType?: string; distance?: number }>;
  osmBuildingsList?: Array<{ center?: [number, number]; name?: string; distance?: number; height?: number | null; heightSource?: string; buildingType?: string }>;
  /** F8 砂体朝向（青龙/白虎 朝穴/反背，评分同源可视化） */
  sandOrientation?: { qinglong: { type: string; delta: number; peakHeight: number; distance: number }; baihu: { type: string; delta: number; peakHeight: number; distance: number }; delta: number };
  layers?: Record<string, boolean>;
  onToggleLayer?: (layer: string, visible: boolean) => void;
  onBboxSelect?: (bbox: [number, number, number, number]) => void;
  /** B3297：寻穴范围圆（可视化 + 与引擎 xueCircleMask 同源） */
  searchRangeCircle?: { centerLat: number; centerLng: number; radiusKm: number; mode: 'strict' | 'prefer' } | null;
  /** B3302：影像识别结果（建筑轮廓/道路线段/水缘 → 2D 叠加，让「识别到什么」可见） */
  imageryResult?: {
    coverageBbox?: [number, number, number, number];
    mosaic?: { width: number; height: number };
    pixelSizeM?: number;
    buildings?: { blobs?: Array<{ bbox: { x0: number; y0: number; x1: number; y1: number }; sizeM: number }> };
    roads?: { segments?: Array<{ bearingDeg: number; lengthM: number; widthM: number; centroid: { x: number; y: number } }> };
    nearestWaterEdge?: { distanceM: number; bearingDeg: number; px: number; py: number } | null;
    ringWaterRatios?: number[];
  } | null;
  /** 穴位点击回调（用于面板联动切换） */
  onXueClick?: (index: number) => void;
  /** 手工编辑模式（M5 节点拖拽）：开启时过峡点变为可拖拽 marker，dragend 回调 */
  editMode?: boolean;
  /** 过峡拖拽完成回调（编辑模式；M5） */
  onGorgeDrag?: (pos: [number, number]) => void;
  /** 地图点击回调：返回 [lat, lng] */
  onMapClick?: (latlng: [number, number]) => void;
  /** 当前选中的点击位置（用于显示十字准心） */
  selectedPoint?: [number, number] | null;
  width?: string;
  height?: string;
  /** 罗盘显示层数（1-33，默认5） */
  luopanLayers?: number;
  /** 罗盘透明度（0-1，默认0.6） */
  luopanOpacity?: number;
  /** 禄马贵人方位数据 */
  luMaGuiRen?: { lu?: { dir: string; angle: number }; ma?: { dir: string; angle: number }; gui?: { dir: string; angle: number }[] };
  /** 黄泉禁忌方位 */
  huangQuan?: { forbidden: string; angle: number } | null;
  /** 九星水法方位数据 */
  nineStarData?: { dir: string; angle: number; star: string; luck: 'auspicious' | 'inauspicious' | 'neutral' }[];
  /** 案朝山三层体系 */
  mountainLayers?: { type: 'near' | 'mid' | 'far'; name: string; distance: number; position: [number, number] }[];
  /** B4730：朝案分层的判定依据（三档全空时用于写出"为什么没有"） */
  mountainLayersBasis?: { facingDeg?: number; fanDeg?: number; missingTypes?: string[] } | null;
  /** 日月堂内外分区 */
  mingTangDetail?: { innerArea?: number; outerArea?: number; innerCenter?: [number, number]; outerCenter?: [number, number] };
  /**
   * B4772 —— 元辰水（《平砂玉尺经》：发源近祖山 + 曲屈随龙 + 水尾入堂）。
   * 只带"是哪条水体"与判定读数；路径从 `waterFeatures[waterIndex].path` 取（不重复传输大数组）。
   */
  yuanChenWater?: {
    waterIndex: number; kind?: string; sourceDistM: number; mouthDistM: number;
    lengthM: number; sinuosity: number; source?: 'osm' | 'dem_inferred';
    reversed: boolean; judgment: string; note: string;
  };
  /** B4772 —— 随龙水（《疑龙经》：走向与主脉平行且贴身） */
  suiLongWater?: {
    waterIndex: number; kind?: string; minDistM: number; meanDistM: number;
    lengthM: number; parallelDeg: number; source?: 'osm' | 'dem_inferred';
    judgment: string; note: string;
  };
  /**
   * B5635 —— **2D 补四视图矩阵里缺的 5 项**（形家 / 龙真伪 / 水文流向 / 风场 / 流动尾迹）。
   * 数据来自报告：`details.xingjiaElements` / `details.dragonAuthenticity` / `details.windField`，
   * 流向由 DEM 现算（D8 最陡下降），尾迹用同一流场做**静态虚线**（2D 不做动画，避免吃帧率）。
   */
  xingjiaElements?: Array<{ geometry?: { lat: number; lng: number; radiusKm?: number }; score?: number; kind?: string }>;
  dragonAuthenticity?: { verdict: '真' | '存疑' | '假'; confidence: number; evidence?: string } | null;
  windField?: { windDirDeg: number; windSpeedMs: number; speedRatio: Float32Array; width?: number; height?: number } | null;
  /** 禽星位置 */
  qinXing?: { position: [number, number]; name?: string };
  /** 坐山（用于黄泉计算） */
  sitting?: string;
  /** 祖山链（祖山/少祖山/父山，阶段五批3 补齐） */
  ancestorChain?: Array<{ type: string; position: { lat: number; lng: number }; elevation: number; distance: number; inferred?: boolean }>;
  /** 当前活跃穴位索引（用于高亮） */
  activeXueIndex?: number;
  /** 模式：阴宅/阳宅 */
  mode?: 'yin' | 'yang';
  /** 视图模式：2D（默认）| 增强（2D + 等高线 + 山体阴影）| 卫星图 */
  viewMode?: '2d' | 'enhanced' | 'satellite';
  /** 是否显示二级及以下龙脉分支（默认false，仅显示主脉+一级分支） */
  showSubBranches?: boolean;
  /** 地图就绪回调：暴露 Leaflet map 实例与 L 模块，供外部绘制层（R2a EnvFeatureDrawLayer）挂载 */
  onMapReady?: (map: any, L: any) => void;
  /** 发布前体检：罗盘尺寸（px，默认 250；缩放状态由使用方 useLuopanSize 管理） */
  luopanSize?: number;
  /** G62b：罗盘盘面主题（缺省琥珀） */
  luopanTheme?: LuopanTheme;
  /** 是否显示右侧内嵌『图层控制』面板（阳宅 true；阴宅左侧工具栏已有图层控制，传 false 隐藏避免与左侧冲突） */
  showLayerPanel?: boolean;
  /** 是否在穴点绘制地图内嵌罗盘（阴宅改为地图中心叠加盘 YinMapCenterOverlay，传 false 避免双罗盘重叠） */
  showMapLuopan?: boolean;
  /** 附加工具栏内容（与外环境标注等内联合并进顶部 fs-toolbar，阳宅模式用） */
  toolbarExtra?: React.ReactNode;
}


// ===== 主组件 =====
const LeafletMap: React.FC<TerrainMapProps> = ({
  center = [30.0, 120.0],
  zoom = 14,
  xuePoints = [],
  dragonVeins = [],
  fourSymbols,
  facing,
  waterFeatures,
  waterGate,
  xingjiaElements,
  dragonAuthenticity,
  windField,
  facingMountain,
  tableMountain,
  leShan,
  guiShan,
  mingTang,
  dragonFeatures,
  demData,
  annotations,
  xueHeatmap,
  satelliteIndex,
  osmRoads,
  osmBridges,
  kaizhangPoints,
  osmWaterBodies,
  osmTowersList,
  osmRailwaysList,
  osmBuildingsList,
  imageryResult,
  sandOrientation,
  layers,
  onToggleLayer,
  onBboxSelect,
  searchRangeCircle,
  onMapClick,
  onXueClick,
  selectedPoint,
  width = '100%',
  height = '100%',
  luopanLayers = 5,
  luopanOpacity = 0.6,
  luopanSize = 250,
  luopanTheme,
  showLayerPanel = true,
  showMapLuopan = true,
  toolbarExtra,
  luMaGuiRen,
  huangQuan,
  nineStarData,
  suiLongWater,
  yuanChenWater,
  mountainLayers,
  mountainLayersBasis,
  mingTangDetail,
  qinXing,
  sitting,
  ancestorChain,
  activeXueIndex = 0,
  mode = 'yin',
  viewMode = '2d',
  showSubBranches = false,
  editMode = false,
  onGorgeDrag,
  onMapReady,
}) => {
  // 龙脉单脉调试：寻龙主线显隐（veinHidden['route']），2D route 行勾选生效
  const veinHiddenRoute = useLayerDisplayStore((s) => !!s.veinHidden['route']);
  const [layerPanelExpanded, setLayerPanelExpanded] = useState(true);
  const [mapReady, setMapReady] = useState(false);
  const [measureMode, setMeasureMode] = useState<MeasureMode>('off');
  const [measureResults, setMeasureResults] = useState<Array<{ latlng: [number, number]; label?: string }>>([]);
  const [layerOpacities, setLayerOpacities] = useState<Record<string, number>>({});
  const [luopanDetailLayer, setLuopanDetailLayer] = useState<string | null>(null);
  const [scaleBarInfo, setScaleBarInfo] = useState<{ width: number; label: string }>({ width: 100, label: '500m' });
  const measureLayerRef = useRef<any>(null);
  const annotationLayerRef = useRef<any>(null);
  const heatmapOverlayRef = useRef<any>(null);
  const satelliteOverlayRef = useRef<any>(null);
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const layerGroupsRef = useRef<Record<string, any>>({});
  // P0 性能优化：图层数据指纹（增量更新判断——数据未变跳过重建，减少 DOM/瓦片重挂）
  const lastDataFpRef = useRef<Record<string, string>>({});
  const crosshairRef = useRef<any>(null);
  const luopanMarkerRef = useRef<any>(null);
  const osmLayerRef = useRef<any>(null);
  const topoLayerRef = useRef<any>(null);
  const satelliteLayerRef = useRef<any>(null);
  const layersRef = useRef(layers);
  layersRef.current = layers;

  const onMapClickRef = useRef(onMapClick);
  onMapClickRef.current = onMapClick;
  const onXueClickRef = useRef(onXueClick);
  onXueClickRef.current = onXueClick;
  const onBboxSelectRef = useRef(onBboxSelect);
  onBboxSelectRef.current = onBboxSelect;
  const onMapReadyRef = useRef(onMapReady);
  onMapReadyRef.current = onMapReady;

  // ====== G54 图形样式：GraphStylePanel 字号/线宽 → fs-map-label CSS 变量（地图标注即时生效） ======
  useEffect(() => {
    const apply = () => {
      const cfg = loadGraphStyle();
      const root = document.documentElement;
      root.style.setProperty('--fs-map-font-size', `${cfg.fontSize}px`);
      root.style.setProperty('--fs-map-border-w', `${Math.max(1, Math.round(cfg.fontSize / 6))}px`);
    };
    apply();
    window.addEventListener(GRAPH_STYLE_CHANGE_EVENT, apply);
    return () => window.removeEventListener(GRAPH_STYLE_CHANGE_EVENT, apply);
  }, []);

  // ====== 主 useEffect：创建地图 + 所有图层（仅当数据变化时重建） ======
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let cancelled = false;

    async function loadLeaflet() {
      injectMapStyles();

      const L = await import('leaflet');
      if (cancelled || !mapRef.current) return;

      delete (L.Icon.Default.prototype as any)._getIconUrl;
      L.Icon.Default.mergeOptions({
        iconUrl: markerIcon,
        iconRetinaUrl: markerIcon2x,
        shadowUrl: markerShadow,
      });

      if (mapInstanceRef.current) {
        updateDataLayers();
        return;
      }

      const map = L.map(mapRef.current!, {
        center: center as L.LatLngExpression,
        zoom,
        zoomControl: true,
      });

      const osmLayer = L.tileLayer(OSM_TILE_URL, {
        maxZoom: 19,
        attribution: '&copy; OSM contributors',
      }).addTo(map);
      osmLayerRef.current = osmLayer;
      // 需求4：代理不可用时自动回退浏览器直连 OSM
      bindTileFallback(osmLayer, OSM_TILE_URL_DIRECT_LEAFLET);

      // 卫星图层（Esri World Imagery）
      const satelliteLayer = L.tileLayer(SATELLITE_TILE_URL, {
        attribution: 'Esri',
        maxZoom: 19,
      });
      satelliteLayerRef.current = satelliteLayer;
      // 需求4：卫星瓦片代理不可用时自动回退直连 Esri
      bindTileFallback(satelliteLayer, SATELLITE_TILE_URL_DIRECT_LEAFLET);

      const topoLayer = L.tileLayer(TOPO_TILE_URL, {
        maxZoom: 17,
        attribution: '&copy; OpenTopoMap',
        opacity: 0.6,
      }).addTo(map);
      topoLayerRef.current = topoLayer;
      // 需求4：topo 瓦片代理不可用时自动回退浏览器直连 OpenTopoMap
      bindTileFallback(topoLayer, TOPO_TILE_URL_DIRECT_LEAFLET);

      topoLayer.on('tileerror' as any, () => {
        topoLayer.setOpacity(0);
      });

      // 根据 viewMode 切换底层瓦片
      if (viewMode === 'satellite') {
        map.removeLayer(osmLayer);
        map.removeLayer(topoLayer);
        satelliteLayer.addTo(map);
      }

      const groups: Record<string, L.LayerGroup> = {};
      /**
       * B4649 —— **重复标注的根因**：主 effect 每次重跑都会新建组并 `addTo(map)`，
       * 而它**从不清掉上一轮同名组** ⇒ 旧组留在图上，标签成倍（实测「① 太祖」同坐标 4 份、`➤` 6 份）。
       * 现与增量路径口径一致：建新组前先移除上一轮同名组，并给组打名字（探针可回答"重复来自哪个组"）。
       */
      const getGroup = (name: string) => {
        if (!groups[name]) groups[name] = acquireLayerGroup(L, map, layerGroupsRef.current, name);
        return groups[name];
      };

      // ============ 1. 龙脉层组（寻龙模式：仅寻龙主线；无主线回退主脉全显+支脉全显+抽稀） ============
      const dragonLayer = getGroup('龙脉');
      // 龙脉单脉调试：veinHidden['route'] 勾掉后不再绘制寻龙主线（2D route 行生效）
      const routeInfo = veinHiddenRoute ? null : (dragonFeatures?.dragonRoute ?? null);
      drawVeinPolylines(L, map, dragonLayer, dragonVeins, showSubBranches, routeInfo ? { path: routeInfo.path, strength: routeInfo.strength, turnPoints: routeInfo.turnPoints } : null);
      /**
       * B4453 —— 调试钩子加**本次实际绘制的路线**（只读，供端到端像素校验）。
       * 只有 map 时探针只能验"能不能投影"，验不了"画的是不是这条线"。
       */
      {
        const dbg = (window as unknown as { __yin2dDebug?: Record<string, unknown> }).__yin2dDebug;
        if (dbg) {
        if (!isPrimary2dDebugMap(map)) { /* 非主图：不覆盖钩子 */ } else {
          dbg.route = routeInfo?.path ?? null;
          // B4453：同一快照里带上"这条路线对应的第一个候选穴"，探针可自洽校验（不跨来源混读）
          dbg.xue = xuePoints?.[0]?.coordinates ?? null;
          dbg.veinCount = dragonVeins.length;
          dbg.showSubBranches = !!showSubBranches;
          dbg.at = Date.now();
        }
        }
      }
      // 注：2D 龙势徽章统一在寻龙层（xunlongLayer）渲染（含 popup 证据链），此处不重复绘制——第 1 轮评审 SHOULD-FIX 2

      // Task0.1：骨架建盘（manual_merge.ts 合成）无龙脉数据时提示，避免“有穴无线”
      if (dragonVeins.length === 0 && xuePoints.length > 0) {
        const xueCoord = xuePoints[0].coordinates;
        L.marker(xueCoord as L.LatLngExpression, {
          icon: L.divIcon({
            html: `<div class="fs-map-label" style="border-color:#d97706">手工建盘：未识别龙脉/水法，请录入龙砂水要素</div>`,
            className: '',
            iconSize: [250, 32], iconAnchor: [125, 16],
          }),
          interactive: false,
        }).addTo(getGroup('标注'));
      }

      // 龙脉分支标记：主龙与支龙交汇点
      const mainVeins = dragonVeins.filter(v => v.level === 'main');
      const branchVeins = dragonVeins.filter(v => v.level === 'branch');
      branchVeins.forEach(branch => {
        if (branch.path.length === 0) return;
        const branchStart = branch.path[0];
        for (const main of mainVeins) {
          // B5645（审计 GEO-01）：原按**顶点**比较且阈值是平方度（sqrt=0.01°≈1,113 m，注释写 11 m）；
          // 现统一为"线段投影 + 米制 11 m"（BRANCH_ATTACH_MAX_M）
          const attachPt = findBranchAttachPoint(branchStart, main.path);
          if (attachPt) {
            L.circleMarker(attachPt as L.LatLngExpression, {
              radius: 4, color: '#FF6600', fillColor: '#FF6600', fillOpacity: 0.9, weight: 1
            }).addTo(dragonLayer).bindPopup('分支点');
          }
        }
      });

      // 龙脉连接线：祖山→少祖→父山→穴位（寻龙主线存在时由链序列替换，避免视觉重复）
      if (dragonFeatures && xuePoints?.[0] && !dragonFeatures.dragonRoute) {
        const connPath: [number, number][] = [];
        if (dragonFeatures.ancestorMountain) connPath.push(dragonFeatures.ancestorMountain);
        if (dragonFeatures.lesserAncestorMountain) connPath.push(dragonFeatures.lesserAncestorMountain);
        if (dragonFeatures.parentMountain) connPath.push(dragonFeatures.parentMountain);
        connPath.push(xuePoints[0].coordinates);
        if (connPath.length > 1) {
          L.polyline(connPath as L.LatLngExpression[], {
            color: '#888', weight: 1, dashArray: '3,5', opacity: 0.7
          }).addTo(dragonLayer);
        }
        // 完整山体链标注（穴位→玄武→穴星→坐山→鬼山→乐山→主山→少祖→祖山）
        if (facing !== undefined) {
          const chain = buildMountainChain(xuePoints[0].coordinates, facing, dragonFeatures, guiShan, leShan);
          if (chain.length > 1) {
            L.polyline(chain.map(c => c.pos), { color: '#888', weight: 1, dashArray: '4,6', opacity: 0.6 }).addTo(dragonLayer);
            chain.forEach(item => {
              if (item.key === 'xue') return; // 穴位已在穴位层处理
              const sz = 16;
              let svg = '';
              if (item.shape === 'star') svg = `<svg width="${sz}" height="${sz}" viewBox="0 0 16 16"><polygon points="8,1 10,6 15,6 11,9.5 12.5,14.5 8,11.5 3.5,14.5 5,9.5 1,6 6,6" fill="${item.color}" stroke="#FFF" stroke-width="0.8"/></svg>`;
              else if (item.shape === 'square') svg = `<svg width="${sz}" height="${sz}"><rect x="2" y="2" width="12" height="12" fill="${item.color}" stroke="#FFF" stroke-width="0.8"/></svg>`;
              else svg = `<svg width="${sz}" height="${sz}"><polygon points="8,1 15,15 1,15" fill="${item.color}" stroke="#FFF" stroke-width="0.8"/></svg>`;
              const html = `<div style="display:flex;align-items:center;gap:3px;pointer-events:none">${svg}<span style="font-size:10px;color:#fff;text-shadow:0 0 3px #000,0 0 3px #000;font-weight:bold;white-space:nowrap">${item.label}</span></div>`;
              L.marker(item.pos, { icon: L.divIcon({ html, className: '', iconSize: [60, sz], iconAnchor: [8, sz / 2] }) })
                .addTo(dragonLayer).bindPopup(detailPopupHTML({ name: item.label, type: '山体', elevation: item.elevation, distToXue: item.distToXue, bearing: item.bearing, score: item.score, shape: item.shapeDesc })
                  + (item.termId ? `<div style="margin-top:4px"><a href="#" data-fs-term="${item.termId}" style="color:#22d3ee;font-size:11px;text-decoration:underline;cursor:pointer">📖 术语详解</a></div>` : ''));
            });
          }
        }
        // 过峡/束气标注（R15-T1.3 统一入口：zoom>=11 + 形态细分 + 脱卸有效性）
        renderDragonAnnotations(L, dragonLayer, dragonVeins, dragonFeatures, xuePoints, map.getZoom(), editMode, onGorgeDrag);
      }

      // ============ 2. 穴位层组 ============
      const xueLayer = getGroup('穴位');
      xuePoints.forEach((xue, i) => {
        const isActive = i === activeXueIndex;
        // 外煞明细（结构化 shaDetected：穿心/天斩/凹风/路冲分级/向不合龙）
        const shaList = xue.shaDetected ?? [];
        const shaSeverityLabel = (lv: string) => lv === 'high' ? '重' : lv === 'medium' ? '中' : '轻';
        const shaPopupRows = shaList.length
          ? '<hr style="margin:4px 0"><div style="color:#c62828;font-weight:bold">外煞明细：</div>' +
            shaList.map(s =>
              `<div style="color:#c62828;font-size:11px">⚠ ${s.name}（${shaSeverityLabel(s.severity)}）${s.distance ? `·距穴${s.distance}m` : ''}${s.direction !== undefined ? `·${s.direction}°` : ''}</div>`,
            ).join('')
          : '';
        // 穴位与最近龙脉的连接线
        const nearestPt = findNearestVeinPoint(xue.coordinates, dragonVeins);
        if (nearestPt) {
          L.polyline([xue.coordinates, nearestPt] as L.LatLngExpression[], {
            color: '#FFD700', weight: 1, dashArray: '2,4', opacity: 0.6
          }).addTo(xueLayer);
        }

        // 穴位标签（合并评分+坐向+穴位类型，避免重叠）
        const xueTypeTag = xue.xueType ? `·${xue.xueType}` : '';
        const xueLabel = xue.luopan
          ? `#${i+1} ${xue.score}分·坐${xue.luopan.sitting}向${xue.luopan.facing}${xueTypeTag}`
          : `#${i+1} ${xue.score}分${xueTypeTag}`;
        const xueLabelColor = xue.score >= 90 ? '#FFD700' : xue.score >= 75 ? '#C0C0C0' : xue.score >= 60 ? '#2196F3' : '#F44336';
        const xueMarkerClickHandler = () => { onXueClickRef.current?.(i); };
        // M4 几何升级：太极晕圈（最高分穴位的穴场范围可视化）——点 + 晕（半径随评分，金色虚线）
        if (xue.score >= 75 && i === 0) {
          L.circle(xue.coordinates as L.LatLngExpression, {
            radius: 80, // 米（太极晕范围约 50-100m）
            color: '#FFD700', weight: 1, dashArray: '4,3', fill: false, opacity: 0.8,
            interactive: false,
          } as any).addTo(xueLayer);
          // 内圈（晕心 30m）
          L.circle(xue.coordinates as L.LatLngExpression, {
            radius: 30, color: '#FFD700', weight: 0.8, dashArray: '2,3', fill: false, opacity: 0.5,
            interactive: false,
          } as any).addTo(xueLayer);
        }
        if (xue.score >= 90) {
          // 90+：金色五角星 + 脉冲动画
          const starSize = Math.round(24 * Math.max(zoomScaleFactor(map.getZoom()), 0.6));
          L.marker(xue.coordinates as L.LatLngExpression, {
            icon: L.divIcon({
              html: `<div class="xue-best-marker">
                <svg width="${starSize}" height="${starSize}" viewBox="0 0 24 24">
                  <polygon points="12,2 15,9 22,9 16.5,14 18.5,21 12,17 5.5,21 7.5,14 2,9 9,9"
                           fill="#FFD700" stroke="#FFF" stroke-width="1.5"/>
                </svg>
                <div class="xue-pulse-ring"></div>
              </div>`,
              className: 'xue-marker',
              iconSize: [starSize + 6, starSize + 6], iconAnchor: [(starSize + 6) / 2, (starSize + 6) / 2]
            })
          }).addTo(xueLayer)
            .on('click', xueMarkerClickHandler)
            .bindPopup(`
            <b>穴位 #${i+1}（优秀）</b><br>
            综合评分: ${xue.score}分<br>
            龙: ${xue.scores.dragon} | 砂: ${xue.scores.sand}<br>
            水: ${xue.scores.water} | 穴: ${xue.scores.xue} | 向: ${xue.scores.facing}
            ${shaPopupRows}
          `);
          L.marker(xue.coordinates as L.LatLngExpression, {
            icon: L.divIcon({
              html: `<div class="fs-map-label" style="border-color:${xueLabelColor}">${xueLabel}</div>`,
              className: '', iconSize: [120, 20], iconAnchor: [-15, 15]
            }),
            interactive: false
          }).addTo(xueLayer);
        } else if (xue.score >= 75) {
          // 75-89：银色五角星 + 脉冲动画
          const starSize = Math.round(22 * Math.max(zoomScaleFactor(map.getZoom()), 0.6));
          L.marker(xue.coordinates as L.LatLngExpression, {
            icon: L.divIcon({
              html: `<div class="xue-best-marker">
                <svg width="${starSize}" height="${starSize}" viewBox="0 0 24 24">
                  <polygon points="12,2 15,9 22,9 16.5,14 18.5,21 12,17 5.5,21 7.5,14 2,9 9,9"
                           fill="#C0C0C0" stroke="#FFF" stroke-width="1.5"/>
                </svg>
                <div class="xue-pulse-ring" style="border-color:#C0C0C0"></div>
              </div>`,
              className: 'xue-marker',
              iconSize: [starSize + 6, starSize + 6], iconAnchor: [(starSize + 6) / 2, (starSize + 6) / 2]
            })
          }).addTo(xueLayer)
            .on('click', xueMarkerClickHandler)
            .bindPopup(`
            <b>穴位 #${i+1}（良好）</b><br>
            综合评分: ${xue.score}分<br>
            龙: ${xue.scores.dragon} | 砂: ${xue.scores.sand}<br>
            水: ${xue.scores.water} | 穴: ${xue.scores.xue} | 向: ${xue.scores.facing}
            ${shaPopupRows}
          `);
          L.marker(xue.coordinates as L.LatLngExpression, {
            icon: L.divIcon({
              html: `<div class="fs-map-label" style="border-color:${xueLabelColor}">${xueLabel}</div>`,
              className: '', iconSize: [120, 20], iconAnchor: [-15, 15]
            }),
            interactive: false
          }).addTo(xueLayer);
        } else if (xue.score >= 60) {
          // 60-74：蓝色圆形（动态半径）
          const baseR = 8;
          const lat = xue.coordinates[0];
          const dynamicR = Math.max(Math.round(metersToPixels(30, lat, map.getZoom())), 5);
          L.circleMarker(xue.coordinates as L.LatLngExpression, {
            radius: dynamicR || baseR, color: '#2196F3', fillColor: '#2196F3', fillOpacity: 0.8, weight: 2,
            _origRadius: 30,
          } as any).addTo(xueLayer)
            .on('click', xueMarkerClickHandler)
            .bindPopup(`穴位 #${i+1}: ${xue.score}分（合格）${shaPopupRows}`);
          L.marker(xue.coordinates as L.LatLngExpression, {
            icon: L.divIcon({
              html: `<div class="fs-map-label" style="border-color:${xueLabelColor}">${xueLabel}</div>`,
              className: '', iconSize: [120, 20], iconAnchor: [-15, 15]
            }),
            interactive: false
          }).addTo(xueLayer);
        } else {
          // <60：红色圆形（动态半径）
          const baseR = 8;
          const lat = xue.coordinates[0];
          const dynamicR = Math.max(Math.round(metersToPixels(25, lat, map.getZoom())), 5);
          L.circleMarker(xue.coordinates as L.LatLngExpression, {
            radius: dynamicR || baseR, color: '#F44336', fillColor: '#F44336', fillOpacity: 0.8, weight: 2,
            _origRadius: 25,
          } as any).addTo(xueLayer)
            .on('click', xueMarkerClickHandler)
            .bindPopup(`穴位 #${i+1}: ${xue.score}分（不理想）${shaPopupRows}`);
          L.marker(xue.coordinates as L.LatLngExpression, {
            icon: L.divIcon({
              html: `<div class="fs-map-label" style="border-color:${xueLabelColor}">${xueLabel}</div>`,
              className: '', iconSize: [120, 20], iconAnchor: [-15, 15]
            }),
            interactive: false
          }).addTo(xueLayer);
        }
        // 活跃穴位额外高亮环
        if (isActive) {
          L.circleMarker(xue.coordinates as L.LatLngExpression, {
            radius: 14, color: '#f59e0b', fillColor: '#f59e0b', fillOpacity: 0.12,
            weight: 2, dashArray: '4,4', className: 'xue-active-ring',
          }).addTo(xueLayer);
        }
        // 高威胁外煞（high 级）红色 ⚠️ 徽章叠加
        if (shaList.some(s => s.severity === 'high')) {
          const badgeSize = Math.max(Math.round(18 * Math.max(zoomScaleFactor(map.getZoom()), 0.6)), 12);
          L.marker(xue.coordinates as L.LatLngExpression, {
            icon: L.divIcon({
              html: `<div style="font-size:${badgeSize}px;font-weight:bold;color:#fff;background:#c62828;border-radius:50%;width:${badgeSize + 4}px;height:${badgeSize + 4}px;line-height:${badgeSize + 4}px;text-align:center;box-shadow:0 0 6px rgba(198,40,40,.85);border:1px solid #fff">⚠</div>`,
              className: '', iconSize: [badgeSize + 4, badgeSize + 4], iconAnchor: [badgeSize + 2, badgeSize + 2]
            }),
            interactive: false
          }).addTo(xueLayer);
        }
      });

      // ============ 3. 寻龙要素层组 ============
      const xunlongLayer = getGroup('寻龙');
      // 寻龙顺序线：太祖→少祖→父母山→剥换→过峡→开帐→束气→入首→三落→结穴（引擎链优先，按沿线顺序）
      /**
       * B4714 —— **删掉主 effect 里的寻龙序列构建**（死代码）。
       * 理由：主 effect deps 是 `[]`（挂载跑一次，拿到首帧 props，报告尚未到达），
       * 数据到达后一律走 `updateDataLayers` 的 `xlSeq` 分支。两套并存已让我们踩了 4 次
       * （B4684 桥梁 / B4687 水系 / B4703 过峡 / B4713 开帐），故删除主 effect 那份，只留增量版。
       * 安全性：`updateDataLayers` 的 effect 在挂载即执行（`useEffect(() => … , [updateDataLayers])`）。
       */

      // 龙势十二型徽章（寻龙主线中段常显：吉绿/凶红，popup 展示依据证据链）
      const shiInfo = dragonFeatures?.dragonRoute?.shi;
      const routePathShi = dragonFeatures?.dragonRoute?.path;
      if (shiInfo && routePathShi && routePathShi.length > 0) {
        const shiColor = shiInfo.group === '吉' ? '#10b981' : '#ef4444';
        const shiMid = routePathShi[Math.floor(routePathShi.length / 2)];
        L.marker(shiMid as L.LatLngExpression, {
          icon: L.divIcon({
            html: `<div class="fs-map-label" style="border-color:${shiColor}"><b style="color:${shiColor}">龙势·${shiInfo.shi}（${shiInfo.group}）</b></div>`,
            className: '', iconSize: [96, 18], iconAnchor: [48, 9],
          }),
        }).addTo(xunlongLayer).bindPopup(
          `<b style="color:${shiColor}">龙势·${shiInfo.shi}（${shiInfo.group}）</b>` +
          (shiInfo.evidence?.length ? `<br/>${shiInfo.evidence.join('<br/>')}` : '') +
          `（置信度 ${Number.isFinite(Number(shiInfo.confidence)) ? Math.round(Number(shiInfo.confidence) * 100) : '—'}%）`
        );
      }

      // R15-T1.4~1.8 寻龙深化要素（入首五格/星峰九星/开帐出脉/龙法七要/龙之四格/三势三落）
      // 统一由 renderDragonDeepFeatures 渲染：独立图层组（入首/星峰/出脉/七要/龙格/三落），开关独立控制
      renderDragonDeepFeatures(L, getGroup, dragonFeatures, dragonVeins, xuePoints);

      // ============ 4. 四象层组 ============
      const sixiangLayer = getGroup('四象');
      if (fourSymbols && xuePoints?.[0] && facing !== undefined) {
        const center = xuePoints[0].coordinates;
        const distance = 0.003;
        
        const symbolKeys: Array<{ key: keyof FourSymbols; name: string; baseColor: string; angle: number; sectorStart: number; sectorEnd: number; rangeM: number }> = [
          { key: 'xuanwu',   name: '玄武', baseColor: '#333',    angle: (facing + 180) % 360, sectorStart: (facing + 120) % 360, sectorEnd: (facing + 240) % 360, rangeM: 500 },
          { key: 'zhuque',   name: '朱雀', baseColor: '#FF0000', angle: facing, sectorStart: (facing - 60 + 360) % 360, sectorEnd: (facing + 60) % 360, rangeM: 1500 },
          { key: 'qinglong', name: '青龙', baseColor: '#00CED1', angle: (facing - 90 + 360) % 360, sectorStart: (facing - 135 + 360) % 360, sectorEnd: (facing - 60 + 360) % 360, rangeM: 400 },
          { key: 'baihu',    name: '白虎', baseColor: '#C0C0C0', angle: (facing + 90) % 360, sectorStart: (facing + 60) % 360, sectorEnd: (facing + 135) % 360, rangeM: 400 },
        ];

        symbolKeys.forEach(s => {
          const rad = s.angle * Math.PI / 180;
          const pos: [number, number] = [
            center[0] + distance * Math.cos(rad),
            center[1] + distance * Math.sin(rad)
          ];
          const feat = fourSymbols[s.key] as SymbolFeature | undefined;
          if (!feat) return; // 缺失方向（手工录入未覆盖/低置信场景）跳过渲染
          const lineColor = feat.score >= 60 ? '#4CAF50' : feat.score < 40 ? '#F44336' : s.baseColor;

          // V2 可视化提升：绘制四象搜索扇区 polygon（与引擎 analyzeFourSymbols 扇区角/范围一致），
          // 高分绿/中分橙/低分红半透明填充——该方位砂手有无、缺口范围一目了然
          {
            const arcPts: [number, number][] = [center];
            const span = ((s.sectorEnd - s.sectorStart) % 360 + 360) % 360;
            const latFactor = Math.cos(center[0] * Math.PI / 180) || 1;
            const steps = 10;
            for (let i = 0; i <= steps; i++) {
              const d = (s.sectorStart + span * i / steps) % 360;
              const a = d * Math.PI / 180;
              arcPts.push([
                center[0] + Math.cos(a) * (s.rangeM / 111320),
                center[1] + Math.sin(a) * (s.rangeM / (111320 * latFactor)),
              ]);
            }
            const fill = feat.score >= 60 ? 'rgba(76,175,80,0.14)' : feat.score < 40 ? 'rgba(244,67,54,0.14)' : 'rgba(255,152,0,0.12)';
            L.polygon(arcPts as L.LatLngExpression[], {
              color: lineColor, weight: 1, dashArray: '2,4', fillColor: fill, fillOpacity: 1, opacity: 0.5, interactive: false,
            }).addTo(sixiangLayer);
          }
          
          // 玄武用椭圆形状，其余用圆点
          if (s.key === 'xuanwu') {
            renderMountainShape(L, sixiangLayer, pos, '玄武', s.baseColor, `${s.name}(${feat.score})`, feat.height);
          } else {
            L.circleMarker(pos, {
              radius: 6, color: s.baseColor, fillColor: s.baseColor, fillOpacity: 0.8
            }).addTo(sixiangLayer).bindPopup(
              `<b>${s.name}</b><br>评分: ${feat.score} | 高度: ${feat.height}m<br>距离: ${feat.distance}m | 形态: ${feat.shape}`
            );
            L.marker(pos, {
              icon: L.divIcon({
                html: `<div class="fs-map-label" style="border-color:${s.baseColor}">${s.name}(${feat.score})</div>`,
                className: '', iconSize: [50, 16], iconAnchor: [25, -10]
              }),
              interactive: false
            }).addTo(sixiangLayer);
          }
          
          L.polyline([center, pos] as L.LatLngExpression[], {
            color: lineColor, weight: 1.5, dashArray: '3,3', opacity: 0.6
          }).addTo(sixiangLayer);
        });
      }

      // ============ 5. 水法层组（骨架化：主要水流平滑主线+单箭头，次要水流淡显，关键点标注去重） ============
      const waterLayer = getGroup('水法');
      /** B4654：本图层"箭头已出位置"集合（位置+角度），同段重复箭头不再叠画 */
      const waterArrowSeen = new Set<string>();
      const wfValid = (waterFeatures ?? []).filter(
        (wf): wf is WaterFeature & { path: [number, number][] } => !!wf.path && wf.path.length > 1,
      );
      // 主要水流：来水按路径长度取 top2、去水取 top1；其余降为细淡线（无箭头）
      const wfEntries = wfValid.filter(wf => wf.flowType === '来水').sort((a, b) => b.path.length - a.path.length);
      const wfExits = wfValid.filter(wf => wf.flowType === '去水').sort((a, b) => b.path.length - a.path.length);
      const wfOthers = wfValid.filter(wf => wf.flowType !== '来水' && wf.flowType !== '去水');
      const wfPrimary = new Set([...wfEntries.slice(0, 2), ...wfExits.slice(0, 1)]); // trunc-ok: 主水流集合（数据选取，非展示）
      const wfZoom = map.getZoom();
      [...wfEntries, ...wfExits, ...wfOthers].forEach(wf => {
        const isExit = wf.flowType === '去水';
        const isPrimary = wfPrimary.has(wf);
        const waterColor = isExit ? '#0066FF' : '#00CED1';
        // 抽稀 + 平滑：逐格折线→关键点骨架（与龙脉同一套 Douglas-Peucker）
        const smoothPath = simplifyVeinPath(L, wf.path, wfZoom);
        L.polyline(smoothPath as L.LatLngExpression[], {
          ...waterLineStyle(wf, {
            color: waterColor,
            weight: isPrimary ? (isExit ? 3 : 4) : 1,
            opacity: isPrimary ? 0.85 : 0.35,
            ...(isExit ? { dashArray: '10,6' } : {}),
          }),
          smoothFactor: 2.5, lineCap: 'round', lineJoin: 'round'
        }).addTo(waterLayer)
          /**
           * B4643 —— 82 条水法折线此前只有主水口有 popup，hover 什么也看不到（用户："没有标注清楚"）。
           * 统一加 tooltip（悬停出名称/类型/距穴），popup 仍负责点击详情。
           */
          .bindTooltip(
            waterTooltipText(wf as unknown as { flowType?: string; name?: string; distance?: number; source?: string }),
            { sticky: true, direction: 'top', className: 'fs-map-tip' },
          );
        /**
         * B4654 —— 箭头按「位置 + 角度」去重：多条水体共享同一段河道时，
         * 同点同角度的 `➤` 会叠成 2–6 份（实测真实重复只有 2 处，其余是"组内 child 被顶层再数一次"的**测量假象**）。
         */
        const arrowSeen = waterArrowSeen;
        // 主要水流仅中点 1 个流向箭头（替代每 12 点 1 个的密集 ➤ 堆叠）
        if (isPrimary && smoothPath.length >= 2) {
          const mid = Math.floor(smoothPath.length / 2);
          const p1 = smoothPath[mid], p2 = smoothPath[Math.min(mid + 1, smoothPath.length - 1)];
          if (p1 && p2 && (p1[0] !== p2[0] || p1[1] !== p2[1])) {
            const angle = Math.atan2(p2[0] - p1[0], p2[1] - p1[1]) * 180 / Math.PI;
            const aKey = `${p1[0].toFixed(5)},${p1[1].toFixed(5)},${angle.toFixed(1)}`;
            if (!arrowSeen.has(aKey)) {
              arrowSeen.add(aKey);
              L.marker(p1 as L.LatLngExpression, {
                icon: L.divIcon({
                  html: `<div style="transform:rotate(${angle}deg);color:${waterColor};font-size:14px;line-height:1;text-shadow:0 0 3px #000">➤</div>`,
                  className: 'dragon-arrow',
                  iconSize: [14, 14], iconAnchor: [7, 7],
                }),
                interactive: false,
              }).addTo(waterLayer);
            }
          }
        }
      });
      if (waterGate?.position) {
        L.marker(waterGate.position as L.LatLngExpression, {
          icon: L.divIcon({
            html: `<div class="fs-map-label" style="border-color:${gateLockColor(waterGate)}">◇ 水口${gateLockLabel(waterGate)}</div>`,
            className: '', iconSize: [70, 20], iconAnchor: [35, 20]
          })
        }).addTo(waterLayer);
      }

      // 水法关键点标注（去重后仅三类）：来水口◇ / 去水口◇ / 禽星▲，与主要水流同源
      {
        const xueCoord0 = xuePoints?.[0]?.coordinates;
        const fEntry = wfEntries[0];
        if (fEntry?.path?.[0]) {
          const pt = fEntry.path[0];
          L.marker(pt, { icon: L.divIcon({ html: `<div style="color:#22c55e;font-size:16px;line-height:1;text-shadow:0 0 3px #000">◇</div>`, className: '', iconSize: [16, 16], iconAnchor: [8, 8] }) })
            .addTo(waterLayer).bindPopup(detailPopupHTML({ name: '来水口', type: '水体', distToXue: xueCoord0 ? approxDistM(xueCoord0, pt) : undefined, bearing: xueCoord0 ? approxBearing(xueCoord0, pt) : undefined }));
          L.marker(pt, { icon: L.divIcon({ html: `<div style="font-size:9px;color:#22c55e;text-shadow:0 0 3px #000;white-space:nowrap;pointer-events:none">来水口</div>`, className: '', iconSize: [50, 14], iconAnchor: [25, -10] }), interactive: false }).addTo(waterLayer);
        }
        const lastEx = wfExits[0];
        if (lastEx?.path) {
          const pt = lastEx.path[lastEx.path.length - 1];
          L.marker(pt, { icon: L.divIcon({ html: `<div style="color:#ef4444;font-size:16px;line-height:1;text-shadow:0 0 3px #000">◇</div>`, className: '', iconSize: [16, 16], iconAnchor: [8, 8] }) })
            .addTo(waterLayer).bindPopup(detailPopupHTML({ name: '去水口', type: '水体', distToXue: xueCoord0 ? approxDistM(xueCoord0, pt) : undefined, bearing: xueCoord0 ? approxBearing(xueCoord0, pt) : undefined }));
          L.marker(pt, { icon: L.divIcon({ html: `<div style="font-size:9px;color:#ef4444;text-shadow:0 0 3px #000;white-space:nowrap;pointer-events:none">去水口</div>`, className: '', iconSize: [50, 14], iconAnchor: [25, -10] }), interactive: false }).addTo(waterLayer);
          if (lastEx.path.length >= 3) {
            const prev = lastEx.path[lastEx.path.length - 2];
            const perp = Math.atan2(pt[0] - prev[0], pt[1] - prev[1]) * 180 / Math.PI + 90;
            [offsetCoord(pt, perp, 30), offsetCoord(pt, (perp + 180) % 360, 30)].forEach(qp => {
              L.marker(qp, { icon: L.divIcon({ html: `<div style="color:#8B4513;font-size:10px;line-height:1">▲</div>`, className: '', iconSize: [10, 10], iconAnchor: [5, 5] }) })
                .addTo(waterLayer).bindPopup(detailPopupHTML({ name: '禽星', type: '水口突起' }));
            });
          }
        }
      }

      // ============ 6. 砂手层组 ============
      const sandLayer = getGroup('砂手');
      // F8 砂体朝向箭头（评分同源可视化补缺）：青龙/白虎朝穴绿 ➤ / 反背红 ✗ / 无砂灰
      if (sandOrientation && xuePoints.length > 0 && facing !== undefined) {
        const xueCoord0 = xuePoints[0].coordinates;
        const resol = 90; // 渲染端 DEMGrid 无 resolution 字段，取引擎默认格距（米）
        const latF = Math.cos(xueCoord0[0] * Math.PI / 180) || 1;
        const sideMeta: Array<{ side: 'qinglong' | 'baihu'; angle: number; label: string }> = [
          { side: 'qinglong', angle: (facing - 90 + 360) % 360, label: '青龙' },
          { side: 'baihu', angle: (facing + 90) % 360, label: '白虎' },
        ];
        for (const sm of sideMeta) {
          const sd = sandOrientation[sm.side];
          if (!sd || sd.distance <= 0) continue;
          const distM = Math.max(80, Math.min(800, sd.distance * resol));
          const a = sm.angle * Math.PI / 180;
          const peakPos: [number, number] = [
            xueCoord0[0] + Math.cos(a) * (distM / 111320),
            xueCoord0[1] + Math.sin(a) * (distM / (111320 * latF)),
          ];
          const towardXue = sd.type === 'facing_xue';
          const arrowColor = towardXue ? '#4CAF50' : sd.type === 'neutral' ? '#9e9e9e' : '#F44336';
          L.polyline([xueCoord0, peakPos] as L.LatLngExpression[], {
            color: arrowColor, weight: 1.5, dashArray: '3,4', opacity: 0.7,
          }).addTo(sandLayer);
          L.marker(peakPos as L.LatLngExpression, {
            icon: L.divIcon({
              html: `<div style="color:${arrowColor};font-size:13px;font-weight:bold;text-shadow:0 0 3px #000;white-space:nowrap;pointer-events:none">${towardXue ? '➤' : '✗'} ${sm.label}·${({ 'facing_xue':'朝穴', 'facing_away':'反背', 'fleeing':'斜飞', 'neutral':'无砂' } as Record<string,string>)[sd.type] ?? sd.type}(${sd.delta > 0 ? '+' : ''}${sd.delta})</div>`,
              className: '', iconSize: [90, 16], iconAnchor: [45, -12],
            }),
            interactive: false,
          }).addTo(sandLayer);
        }
      }
      if (fourSymbols && xuePoints.length > 0 && facing !== undefined) {
        const xueCoord = xuePoints[0].coordinates;
        const qlScore = fourSymbols.qinglong?.score ?? 0;
        const bhScore = fourSymbols.baihu?.score ?? 0;
        const leftColor = qlScore >= 60 ? '#4CAF50' : qlScore < 40 ? '#F44336' : '#8B4513';
        const rightColor = bhScore >= 60 ? '#4CAF50' : bhScore < 40 ? '#F44336' : '#8B4513';
        // 砂手弧线范围
        renderSandArc(L, sandLayer, xueCoord, facing, 'left', qlScore);
        renderSandArc(L, sandLayer, xueCoord, facing, 'right', bhScore);
        // 左砂/右砂标签
        const leftPos = offsetCoord(xueCoord, ((facing - 90) + 360) % 360, 200);
        const rightPos = offsetCoord(xueCoord, (facing + 90) % 360, 200);
        L.marker(leftPos as L.LatLngExpression, {
          icon: L.divIcon({ className: '', html: labelHTML(`左砂(${qlScore})`, leftColor), iconSize: [60, 24], iconAnchor: [30, 12] }),
        }).addTo(sandLayer);
        L.marker(rightPos as L.LatLngExpression, {
          icon: L.divIcon({ className: '', html: labelHTML(`右砂(${bhScore})`, rightColor), iconSize: [60, 24], iconAnchor: [30, 12] }),
        }).addTo(sandLayer);
        // 夹耳（穴位两侧紧贴的小椭圆）
        renderJiaEr(L, sandLayer, xueCoord, facing);
        // 牛角砂（穴前弯曲弧线）
        renderNiuJiaoSha(L, sandLayer, xueCoord, facing);
        // 曜（砂手末端金色★）
        renderYao(L, sandLayer, xueCoord, facing, 'left', qlScore);
        renderYao(L, sandLayer, xueCoord, facing, 'right', bhScore);
        // 余气散点默认关闭（龙脉骨架化降噪，函数保留）
      }
      // 砂体轮廓：砂手级别龙脉路径作为轮廓曲线
      dragonVeins.filter(v => v.level === 'sand').forEach(sandVein => {
        if (sandVein.path.length > 2) {
          L.polyline(sandVein.path as L.LatLngExpression[], {
            color: '#A0522D', weight: 2, opacity: 0.6, dashArray: '6,3',
            smoothFactor: 2,
          }).addTo(sandLayer);
        }
      });

      // ============ 7. 朝案山层组 ============
      const chaoshanLayer = getGroup('朝案山');
      if (xuePoints.length > 0) {
        const xueCoord = xuePoints[0].coordinates;
        if (facingMountain) {
          const fmQuality = facingMountain.distance < 1000 && facingMountain.height > 50;
          const fmColor = fmQuality ? '#4CAF50' : '#FF9800';
          // 九星查形标注（《撼龙经》贪巨武辅弼吉/破禄廉文凶）
          const fmStar = facingMountain.nineStar
            ? `朝山·${facingMountain.nineStar.star}${facingMountain.nineStar.auspicious ? '吉' : '凶'}`
            : '朝山';
          renderMountainShape(L, chaoshanLayer, facingMountain.position, '朝山', fmColor, fmStar, facingMountain.height);
          L.polyline([xueCoord, facingMountain.position] as L.LatLngExpression[], {
            color: fmColor, weight: 2, dashArray: '6,3', opacity: 0.7,
          }).addTo(chaoshanLayer);
        }
        if (tableMountain) {
          const tmQuality = tableMountain.distance < 500 && tableMountain.height > 20;
          const tmColor = tmQuality ? '#8BC34A' : '#FF9800';
          const tmStar = tableMountain.nineStar
            ? `案山·${tableMountain.nineStar.star}${tableMountain.nineStar.auspicious ? '吉' : '凶'}`
            : '案山';
          renderMountainShape(L, chaoshanLayer, tableMountain.position, '案山', tmColor, tmStar, tableMountain.height);
          L.polyline([xueCoord, tableMountain.position] as L.LatLngExpression[], {
            color: tmColor, weight: 2, dashArray: '6,3', opacity: 0.7,
          }).addTo(chaoshanLayer);
        }
        if (leShan) {
          renderMountainShape(L, chaoshanLayer, leShan.position, '乐山', '#9C27B0', '乐山', leShan.height);
          L.polyline([xueCoord, leShan.position] as L.LatLngExpression[], {
            color: '#9C27B0', weight: 2, dashArray: '6,3', opacity: 0.7,
          }).addTo(chaoshanLayer);
        }
        if (guiShan) {
          renderMountainShape(L, chaoshanLayer, guiShan.position, '鬼山', '#673AB7', '鬼山', guiShan.height);
          L.polyline([xueCoord, guiShan.position] as L.LatLngExpression[], {
            color: '#673AB7', weight: 2, dashArray: '6,3', opacity: 0.7,
          }).addTo(chaoshanLayer);
        }
      }

      // ============ 8. 明堂层组 ============
      const mingtangLayer = getGroup('明堂');
      // V4b 可视化提升：OSM 道路层（b_viz 审查：原 '道路' 开关为幽灵开关，TerrainMap 未注册）——
      // 灰色道路线 + 路名标注（距离穴 ≤1500m 才标注，防密路名堆叠）
      const roadLayer = getGroup('道路');
      if (Array.isArray(osmRoads) && osmRoads.length > 0) {
        const xue0c = xuePoints?.[0]?.coordinates;
        osmRoads.forEach((rd, i) => {
          const rdPath = rd.coordinates;
          if (!Array.isArray(rdPath) || rdPath.length < 2) return;
          L.polyline((rdPath as [number, number][]).map(p => [p[0], p[1]] as [number, number]) as L.LatLngExpression[], {
            color: '#94a3b8', weight: 2, opacity: 0.8, dashArray: '10,4',
            smoothFactor: 2, lineCap: 'round', lineJoin: 'round',
          }).addTo(roadLayer).bindPopup(
            `<b>道路${rd.name ? `·${rd.name}` : ''}</b><br>` +
            (rd.type ? `类型: ${escapeHtml(formatRoadType(rd.type))}<br>` : '') +
            (Number.isFinite(Number(rd.distance)) ? `距穴: ${Math.round(Number(rd.distance))}m` : '')
          );
          // 路名标注（稀疏：距穴 ≤1500m 且每隔 3 条标 1 条）
          if (rd.name && i % 3 === 0 && xue0c && rd.distance != null && rd.distance <= 1500) {
            const mid = rdPath[Math.floor(rdPath.length / 2)];
            L.marker(mid as L.LatLngExpression, {
              icon: L.divIcon({
                html: `<div class="fs-map-label" style="border-color:#94a3b8;font-size:8px;padding:0 2px">🛣 ${rd.name}</div>`,
                className: '', iconSize: [70, 14], iconAnchor: [35, -6],
              }),
              interactive: false,
            }).addTo(roadLayer);
          }
        });
      }
      // B3290：人工地物层（塔类/铁路/高建筑）——与 3D 同源，2D 补可见性
      drawManmadeLayers(L, getGroup, {
        towers: osmTowersList, railways: osmRailwaysList, buildings: osmBuildingsList, bridges: osmBridges,
      });

      // B3302：影像识别结果叠加（建筑框/道路线/水缘点）
      if (imageryResult) drawImageryOverlay(L, getGroup, imageryResult);

      // B2515：OSM 水系层（2D 主图——用户反馈「物理河道/路/江/水识别不出来」；
      // 此前 OSM 真实水体仅 3D YinTerrain3DScene 渲染，2D 只有引擎 waterFeatures 来去水主干，
      // OSM lake/river 全形态在 2D 缺席。仿道路层同款：蓝色折线 + popup + 稀疏名标）
      drawOsmWaterLayer(L, getGroup, osmWaterBodies, xuePoints);
      if (mingTang && xuePoints.length > 0 && facing !== undefined) {
        const xueCoord = xuePoints[0].coordinates;
        const mtCenter = getMingTangCenter(xueCoord, facing, mingTang.area);
        const radius = Math.sqrt(mingTang.area / Math.PI);
        L.circle(mtCenter as L.LatLngExpression, {
          radius,
          color: '#ffcc00', fillColor: '#ffcc00', fillOpacity: 0.18, weight: 2,
        }).addTo(mingtangLayer).bindPopup(`明堂: ${mingTang.shape} (${mingTang.area.toFixed(0)}㎡, 开阔度${mingTang.openness})`);
        L.marker(mtCenter as L.LatLngExpression, {
          icon: L.divIcon({
            className: '', html: labelHTML(`明堂(${mingTang.openness?.toFixed(0) ?? ''})`, '#ffcc00'),
            iconSize: [80, 24], iconAnchor: [40, 12],
          }),
        }).addTo(mingtangLayer);
        // V7 明堂聚气箭头：穴→明堂中心纳气方向
        L.marker(mtCenter as L.LatLngExpression, {
          icon: L.divIcon({ html: '<div style="color:#ffcc00;font-size:18px;font-weight:bold;text-shadow:0 0 6px #000;pointer-events:none">&#11015;</div>', className: '', iconSize: [18, 18], iconAnchor: [9, 9] }),
          interactive: false,
        }).addTo(mingtangLayer);
      }

      // ============ 9. 罗城层组 ============
      drawLuoChengLayer(L, getGroup, dragonFeatures, xuePoints?.[0]?.coordinates ?? null);
      // R15-T1.6/1.7 水口砂六类 + 官鬼禽曜四类由 renderDragonDeepFeatures 统一渲染
      // （挂"水口砂"/"官鬼禽曜"独立图层组，开关独立控制）

      // ============ 10. 河流层组（内置 Mock GeoJSON） ============
      const riverLayer = getGroup('河流');
      try {
        const mapBounds = map.getBounds();
        const sw = mapBounds.getSouthWest();
        const ne = mapBounds.getNorthEast();
        const riverBbox: [number, number, number, number] = [sw.lng, sw.lat, ne.lng, ne.lat];
        const riverGeoJson = fetchRiverData(riverBbox);
        riverGeoJson.features.forEach(feat => {
          const coords = feat.geometry.type === 'LineString'
            ? (feat.geometry as GeoJSON.LineString).coordinates
            : (feat.geometry as GeoJSON.MultiLineString).coordinates.flat();
          if (coords.length < 2) return;
          const latlngs: [number, number][] = coords.map(c => [c[1], c[0]]);
          const name = (feat.properties as any)?.name || '河流';
          L.polyline(latlngs as L.LatLngExpression[], {
            color: '#4fc3f7', weight: 2.5, opacity: 0.5, smoothFactor: 2,
          }).addTo(riverLayer).bindPopup(name);
        });
      } catch { /* 河流数据加载失败时静默跳过 */ }

      // ============ 11. 标注层组（含标签碰撞分散） ============
      const labelLayer = getGroup('标注');
      if (demData) {
        const url = demToCanvasUrl(demData);
        if (url) {
          const b = demData.bounds;
          L.imageOverlay(url, b as any, { opacity: 0.2 }).addTo(labelLayer);
        }
      }

      // 收集穴位附近所有标签，执行碰撞分散
      if (xuePoints.length > 0) {
        const pt0 = xuePoints[0];
        const labelEntries: Array<{
          key: string;
          pos: [number, number];
          html: string;
          color: string;
          anchorX: number;
          anchorY: number;
          sizeW: number;
          sizeH: number;
        }> = [];

        // 朝向线 + 标签
        if (facing !== undefined) {
          const line = getFacingLine(pt0.coordinates, facing, 500);
          L.polyline(line as L.LatLngExpression[], {
            color: '#ff0000', weight: 3, dashArray: '8,4', opacity: 0.9,
          }).addTo(labelLayer);
          labelEntries.push({
            key: 'facing', pos: line[1],
            html: `<div class="fs-map-label" style="border-color:#ff0000">朝向 ${Number.isFinite(Number(facing)) ? `${Math.round(Number(facing))}°` : '—'}</div>`,
            color: '#ff0000', anchorX: 35, anchorY: -6, sizeW: 70, sizeH: 18,
          });
        }
        // 坐向分金标签
        if (pt0.luopan) {
          const lp = pt0.luopan;
          labelEntries.push({
            key: 'zuoxiang', pos: pt0.coordinates,
            html: labelHTML(`坐${lp.sitting}向${lp.facing}·${lp.mainFenjin.fenjin}`, '#FFD700'),
            color: '#FFD700', anchorX: 70, anchorY: -35, sizeW: 140, sizeH: 24,
          });
        }
        // 卦位标签
        if (pt0.guaPosition && facing !== undefined) {
          const guaPos = offsetCoord(pt0.coordinates, (facing + 180) % 360, 50);
          labelEntries.push({
            key: 'gua', pos: guaPos,
            html: labelHTML(`☰ ${pt0.guaPosition}卦`, '#9C27B0'),
            color: '#9C27B0', anchorX: 36, anchorY: 12, sizeW: 72, sizeH: 24,
          });
        }

        // 执行标签碰撞分散
        const spreadInput: LabelInfo[] = labelEntries.map(e => ({
          pos: e.pos, anchorX: e.anchorX, anchorY: e.anchorY, width: e.sizeW, height: e.sizeH,
        }));
        const spreadResult = spreadLabels(spreadInput);

        // 按分散后的位置放置标签
        labelEntries.forEach((entry, idx) => {
          const spread = spreadResult[idx];
          L.marker(entry.pos as L.LatLngExpression, {
            icon: L.divIcon({
              className: entry.key === 'facing' ? '' : (entry.key === 'zuoxiang' ? '' : ''),
              html: entry.html,
              iconSize: [entry.sizeW, entry.sizeH],
              iconAnchor: [spread.anchorX, spread.anchorY],
            }),
            interactive: false,
          }).addTo(labelLayer);
        });
      }

      // ============ 11. 罗盘层组 ============
    const luopanLayer = getGroup('罗盘');
      if (xuePoints.length > 0 && showMapLuopan) {
        const LUOPAN_BASE = luopanSize;
        const luopanHtml = renderLuopanSVG({
          facing: facing ?? 0, layers: luopanLayers, size: LUOPAN_BASE, opacity: luopanOpacity, theme: luopanTheme,
        });
        const luopanMarker = L.marker(xuePoints[0].coordinates as L.LatLngExpression, {
          icon: L.divIcon({
            html: luopanHtml,
            className: 'luopan-overlay',
            iconSize: [LUOPAN_BASE, LUOPAN_BASE],
            iconAnchor: [LUOPAN_BASE / 2, LUOPAN_BASE / 2],
          }),
          interactive: false,
          zIndexOffset: -100,
        }).addTo(luopanLayer);
        luopanMarkerRef.current = luopanMarker;

        // 朝向指示器：显示度数 + 山名
        if (facing !== undefined) {
          const facingDeg = facing;
          const MOUNTAINS_24 = ['壬','子','癸','丑','艮','寅','甲','卯','乙','辰','巽','巳','丙','午','丁','未','坤','申','庚','酉','辛','戌','乾','亥'];
          const mtnIdx = Math.round(facingDeg / 15) % 24;
          const mtnName = MOUNTAINS_24[mtnIdx];
          const indicatorPos = offsetCoord(xuePoints[0].coordinates, facingDeg, 180);
          L.marker(indicatorPos as L.LatLngExpression, {
            icon: L.divIcon({
              html: `<div style="background:rgba(0,0,0,0.7);color:#FFD700;padding:2px 8px;border-radius:4px;font-size:11px;font-weight:bold;white-space:nowrap;border:1px solid rgba(255,215,0,0.4);pointer-events:none">朝向: ${facingDeg.toFixed(1)}° / ${mtnName}山</div>`,
              className: '', iconSize: [120, 20], iconAnchor: [60, 10],
            }),
            interactive: false,
          }).addTo(luopanLayer);
        }

        map.on('zoomend', () => {
          const z = map.getZoom();
          const scale = Math.pow(2, (z - 14) * 0.5);
          const newSize = Math.round(Math.min(Math.max(LUOPAN_BASE * scale, 120), 500));
          if (luopanMarkerRef.current) {
            luopanMarkerRef.current.setIcon(L.divIcon({
              html: renderLuopanSVG({
                facing: facing ?? 0, layers: luopanLayers, size: newSize, opacity: luopanOpacity, theme: luopanTheme,
              }),
              className: 'luopan-overlay',
              iconSize: [newSize, newSize],
              iconAnchor: [newSize / 2, newSize / 2],
            }));
          }
        });
      }

      // ============ 13/14. 禄马贵人 + 黄泉九星等附加图层 ============
      renderExtraLayers(L, getGroup, xuePoints?.[0]?.coordinates ?? null, facing, {
        luMaGuiRen, huangQuan, nineStarData, suiLongWater, yuanChenWater, waterFeatures, mountainLayers, mountainLayersBasis, mingTangDetail, qinXing, ancestorChain, sitting,
      });

      // Zoom 级别显隐控制（独立于罗盘缩放）
      // 第 2 轮评审 SHOULD-FIX：原闭包引用首挂载 groups，updateDataLayers 重建组后缩放会复活旧组（旧数据层重叠），
      // 改读 layerGroupsRef.current 最新组引用
      map.on('zoomend', () => {
        const z = map.getZoom();
        const zoomVisibility = DEFAULT_ZOOM_VISIBILITY;
        const currentLayers = layersRef.current;
        Object.entries(layerGroupsRef.current || {}).forEach(([name, group]) => {
          const minZoom = zoomVisibility[name] ?? 10;
          const shouldShowByZoom = z >= minZoom;
          const manualHidden = currentLayers && currentLayers[name] === false;
          if (manualHidden) {
            if (map.hasLayer(group)) map.removeLayer(group);
          } else if (shouldShowByZoom) {
            if (!map.hasLayer(group)) map.addLayer(group);
          } else {
            if (map.hasLayer(group)) map.removeLayer(group);
          }
        });
      });

      layerGroupsRef.current = groups;
      applyLabelCollision(map, { ...layerGroupsRef.current, __layers: layersRef.current });   // B4750：标签重叠压制
      publish2dGroupCounts(layerGroupsRef.current);   // B4688：自证面（主 effect 绘图结束时）

      if (layersRef.current) {
        Object.entries(groups).forEach(([name, group]) => {
          if (layersRef.current![name] === false) {
            map.removeLayer(group);
          }
        });
      }

      map.on('click', (e: L.LeafletMouseEvent) => {
        onMapClickRef.current?.([e.latlng.lat, e.latlng.lng]);
      });

      if (selectedPoint) {
        const crosshairIcon = L.divIcon({
          className: '',
          html: `<div style="position:relative;width:32px;height:32px">
            <div style="position:absolute;top:50%;left:0;right:0;height:2px;background:#ff4444;transform:translateY(-50%);box-shadow:0 0 4px #ff0000"></div>
            <div style="position:absolute;left:50%;top:0;bottom:0;width:2px;background:#ff4444;transform:translateX(-50%);box-shadow:0 0 4px #ff0000"></div>
            <div style="position:absolute;top:50%;left:50%;width:8px;height:8px;border:2px solid #ff4444;border-radius:50%;transform:translate(-50%,-50%);box-shadow:0 0 6px #ff000088"></div>
          </div>`,
          iconSize: [32, 32],
          iconAnchor: [16, 16],
        });
        // B4642b：先移除旧的准星（同 main effect：重绘只新建不清理会叠加）
        if (crosshairRef.current) { try { map.removeLayer(crosshairRef.current); } catch { /* ignore */ } }
        crosshairRef.current = L.marker(selectedPoint as L.LatLngExpression, {
          icon: crosshairIcon,
          interactive: false,
          zIndexOffset: 1000,
        }).addTo(map);
      }

      drawSearchRangeLayer(L, getGroup, searchRangeCircle);
      if (onBboxSelectRef.current) {
        let startLatLng: L.LatLng | null = null;
        let rectangle: L.Rectangle | null = null;

        map.on('mousedown', (e: L.LeafletMouseEvent) => {
          if (e.originalEvent.shiftKey) startLatLng = e.latlng;
        });
        map.on('mouseup', (e: L.LeafletMouseEvent) => {
          if (startLatLng) {
            const bounds = L.latLngBounds(startLatLng, e.latlng);
            if (rectangle) rectangle.remove();
            rectangle = L.rectangle(bounds, { color: '#ff7800', weight: 2, fillOpacity: 0.1 }).addTo(map);
            const sw = bounds.getSouthWest();
            const ne = bounds.getNorthEast();
            onBboxSelectRef.current?.([sw.lng, sw.lat, ne.lng, ne.lat]);
            startLatLng = null;
          }
        });
      }

      mapInstanceRef.current = map;
      /**
       * B4452 —— **只读调试钩子**（与 `__yin3dDebug` 同款口径）。
       *
       * 由来：2D 叠加层由 Leaflet **canvas renderer** 绘制（DOM 里只有 `M0 0` 占位 path），
       * 之前无法做"报告坐标 → 屏幕像素 → 该处是否有线"的端到端校验（B4451 只能验可见性）。
       * 这里暴露 map 本身（**不暴露业务数据**），探针即可用 `map.latLngToContainerPoint()`
       * 与 `map.getCenter()/getZoom()` 做坐标级对齐验证。
       */
      /** B4453c：**多实例**（同一页面有 4 处 TerrainMap）——只登记面积最大的可见实例；
       *  否则小预览图会覆盖主图，探针读到"route 有、穴为空、点全在视野外"。 */
      register2dDebugMap(map);
      setMapReady(true);
      onMapReadyRef.current?.(map, L);

      const delays = [50, 200, 500, 1000];
      delays.forEach(ms => {
        setTimeout(() => {
          if (mapInstanceRef.current === map) {
            map.invalidateSize();
          }
        }, ms);
      });

      return () => { release2dDebugMap(map); map.remove(); mapInstanceRef.current = null; setMapReady(false); };
    }

    loadLeaflet();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ====== 数据图层更新（数据变化时只更新图层，不重建地图） ======
  const updateDataLayers = React.useCallback(async () => {
    const map = mapInstanceRef.current;
    if (!map) return;
    const L = await import('leaflet');
    if (!mapInstanceRef.current) return;

    // 增量更新：数据指纹机制（P0 性能优化）。每图层段比较数据是否变化，
    // 不变则跳过重建（减少 DOM 操作、卫星瓦片重挂、事件绑定丢失）。
    // 最重 4 层（龙脉/穴位/砂手/四象）优先指纹化；其余层保持全量（DOM 少，影响小）。
    const lastFp = lastDataFpRef.current;
    /**
     * B5645（审计 MAP-03）—— 指纹"记账"抽成纯函数（`createLayerFingerprints`，已单测）。
     * 关键点：`changedAll` 逐项算完再合并；原写法 `a() || b() || c() || d()` 一旦第一项为真就短路，
     * 后面几层指纹**永远不写** ⇒ 同一份数据连续调用可重画多次（四项首次都有值时）。
     */
    const fpLedger = createLayerFingerprints();
    const layerChanged = (key: string, data: unknown): boolean => {
      const hit = fpLedger.changed(key, data);
      // 复用同一份 store：上一轮指纹留在 lastDataFpRef，供下一次调用继续比对
      lastFp[key] = fpLedger.snapshot()[key];
      return hit;
    };
    const layerChangedAll = (entries: Array<[string, unknown]>): boolean => {
      const hit = fpLedger.changedAll(entries);
      const snap = fpLedger.snapshot();
      for (const [key] of entries) lastFp[key] = snap[key];
      return hit;
    };

    // 增量 getGroup：数据变化时移除旧组再新建（保留未变化组的引用与事件）
    const groups: Record<string, any> = {};
    const getGroup = (name: string) => {
      // B4657：与主 effect 共用同一实例（清空子项后重画），不再"新建+移除旧实例"
      const g = acquireLayerGroup(L, map, layerGroupsRef.current, name);
      groups[name] = g;
      return g;
    };

    // 1. 龙脉层（指纹化：dragonVeins + showSubBranches + dragonFeatures）
    // B5645（审计 MAP-02）：龙脉变化要能带动穴位/砂手——先算一次，两个依赖层复用这个布尔，
    // 不为它们各自再序列化一遍整套路径（审计 MAP-03 的"复用 dragonChanged"口径）
    const dragonChanged = layerChanged('龙脉', { dragonVeins, showSubBranches, dragonFeatures, xue0: xuePoints?.[0]?.coordinates, facing, guiShan, leShan, gorges: dragonVeins.flatMap((v: any) => v.gorges ?? []) });
    if (dragonChanged) {
      const dragonLayer = getGroup('龙脉');
    // 龙脉单脉调试：veinHidden['route'] 勾掉后不再绘制寻龙主线（2D route 行生效）
    const routeInfo = veinHiddenRoute ? null : (dragonFeatures?.dragonRoute ?? null);
    drawVeinPolylines(L, map, dragonLayer, dragonVeins, showSubBranches, routeInfo ? { path: routeInfo.path, strength: routeInfo.strength, turnPoints: routeInfo.turnPoints } : null);
      /**
       * B4453 —— 调试钩子加**本次实际绘制的路线**（只读，供端到端像素校验）。
       * 只有 map 时探针只能验"能不能投影"，验不了"画的是不是这条线"。
       */
      {
        const dbg = (window as unknown as { __yin2dDebug?: Record<string, unknown> }).__yin2dDebug;
        if (dbg) {
        if (!isPrimary2dDebugMap(map)) { /* 非主图：不覆盖钩子 */ } else {
          dbg.route = routeInfo?.path ?? null;
          // B4453：同一快照里带上"这条路线对应的第一个候选穴"，探针可自洽校验（不跨来源混读）
          dbg.xue = xuePoints?.[0]?.coordinates ?? null;
          dbg.veinCount = dragonVeins.length;
          dbg.showSubBranches = !!showSubBranches;
          dbg.at = Date.now();
        }
        }
      }
    // 分支标记
    const mainVeins2 = dragonVeins.filter(v => v.level === 'main');
    const branchVeins2 = dragonVeins.filter(v => v.level === 'branch');
    branchVeins2.forEach(branch => {
      if (branch.path.length === 0) return;
      const branchStart = branch.path[0];
      for (const main of mainVeins2) {
        const attachPt = findBranchAttachPoint(branchStart, main.path);
        if (attachPt) {
          L.circleMarker(attachPt as L.LatLngExpression, {
            radius: 4, color: '#FF6600', fillColor: '#FF6600', fillOpacity: 0.9, weight: 1
          }).addTo(dragonLayer).bindPopup('分支点');
        }
      }
    });
    // 连接线
    if (dragonFeatures && xuePoints?.[0] && !dragonFeatures.dragonRoute) {
      const connPath: [number, number][] = [];
      if (dragonFeatures.ancestorMountain) connPath.push(dragonFeatures.ancestorMountain);
      if ((dragonFeatures as any).lesserAncestorMountain) connPath.push((dragonFeatures as any).lesserAncestorMountain);
      if (dragonFeatures.parentMountain) connPath.push(dragonFeatures.parentMountain);
      connPath.push(xuePoints[0].coordinates);
      if (connPath.length > 1) {
        L.polyline(connPath as L.LatLngExpression[], {
          color: '#888', weight: 1, dashArray: '3,5', opacity: 0.7
        }).addTo(dragonLayer);
      }
      // 完整山体链标注（与初始渲染一致）
      if (facing !== undefined) {
        const chain = buildMountainChain(xuePoints[0].coordinates, facing, dragonFeatures, guiShan, leShan);
        if (chain.length > 1) {
          L.polyline(chain.map(c => c.pos), { color: '#888', weight: 1, dashArray: '4,6', opacity: 0.6 }).addTo(dragonLayer);
          chain.forEach(item => {
            if (item.key === 'xue') return;
            const sz = 16;
            let svg = '';
            if (item.shape === 'star') svg = `<svg width="${sz}" height="${sz}" viewBox="0 0 16 16"><polygon points="8,1 10,6 15,6 11,9.5 12.5,14.5 8,11.5 3.5,14.5 5,9.5 1,6 6,6" fill="${item.color}" stroke="#FFF" stroke-width="0.8"/></svg>`;
            else if (item.shape === 'square') svg = `<svg width="${sz}" height="${sz}"><rect x="2" y="2" width="12" height="12" fill="${item.color}" stroke="#FFF" stroke-width="0.8"/></svg>`;
            else svg = `<svg width="${sz}" height="${sz}"><polygon points="8,1 15,15 1,15" fill="${item.color}" stroke="#FFF" stroke-width="0.8"/></svg>`;
            const html = `<div style="display:flex;align-items:center;gap:3px;pointer-events:none">${svg}<span style="font-size:10px;color:#fff;text-shadow:0 0 3px #000,0 0 3px #000;font-weight:bold;white-space:nowrap">${item.label}</span></div>`;
            L.marker(item.pos, { icon: L.divIcon({ html, className: '', iconSize: [60, sz], iconAnchor: [8, sz / 2] }) })
              .addTo(dragonLayer).bindPopup(detailPopupHTML({ name: item.label, type: '山体', elevation: item.elevation, distToXue: item.distToXue, bearing: item.bearing, score: item.score, shape: item.shapeDesc }));
          });
        }
      }
      // 过峡/束气标注（R15-T1.3 统一入口：zoom>=11 + 形态细分 + 脱卸有效性）
      renderDragonAnnotations(L, dragonLayer, dragonVeins, dragonFeatures, xuePoints, map.getZoom(), editMode, onGorgeDrag);
    }
    } // 龙脉层指纹化闭合

    // 2. 穴位层（指纹化：xuePoints + activeXueIndex + selectedPoint）
    // B4662：把 zoom 档位纳入指纹——星标尺寸本身随 zoom 变，而重绘路径**只在指纹变化时才跑**；
    // 不含 zoom 时缩放后不会重建，一旦被显隐/清理摘掉就再也回不来（实测丢 5 个评分标签 + 朱雀）。
    // B5645（审计 MAP-02）：穴位虚线连到"最近龙脉点"⇒ 龙脉路径变化时必须重画（原指纹不含龙脉）
    if (dragonChanged || layerChanged('穴位', { xuePoints, activeXueIndex, selectedPoint, fourSymbols, z: Math.round(map.getZoom()) })) {
      const xueLayer = getGroup('穴位');
    xuePoints.forEach((xue, i) => {
      const nearestPt = findNearestVeinPoint(xue.coordinates, dragonVeins);
      if (nearestPt) {
        L.polyline([xue.coordinates, nearestPt] as L.LatLngExpression[], {
          color: '#FFD700', weight: 1, dashArray: '2,4', opacity: 0.6
        }).addTo(xueLayer);
      }
      const xueLabel2 = xue.luopan
        ? `#${i+1} ${xue.score}分·坐${xue.luopan.sitting}向${xue.luopan.facing}`
        : `#${i+1} ${xue.score}分`;
      const xueLabelColor2 = xue.score >= 90 ? '#FFD700' : xue.score >= 75 ? '#C0C0C0' : xue.score >= 60 ? '#2196F3' : '#F44336';
      const xueClickHandler2 = () => { onXueClickRef.current?.(i); };
      if (xue.score >= 90) {
        const starSize = Math.round(24 * Math.max(zoomScaleFactor(map.getZoom()), 0.6));
        L.marker(xue.coordinates as L.LatLngExpression, {
          icon: L.divIcon({
            html: `<div class="xue-best-marker"><svg width="${starSize}" height="${starSize}" viewBox="0 0 24 24"><polygon points="12,2 15,9 22,9 16.5,14 18.5,21 12,17 5.5,21 7.5,14 2,9 9,9" fill="#FFD700" stroke="#FFF" stroke-width="1.5"/></svg><div class="xue-pulse-ring"></div></div>`,
            className: 'xue-marker', iconSize: [starSize + 6, starSize + 6], iconAnchor: [(starSize + 6) / 2, (starSize + 6) / 2]
          })
        }).addTo(xueLayer).on('click', xueClickHandler2).bindPopup(`<b>穴位 #${i+1}（优秀）</b><br>综合评分: ${xue.score}分<br>龙: ${xue.scores.dragon} | 砂: ${xue.scores.sand}<br>水: ${xue.scores.water} | 穴: ${xue.scores.xue} | 向: ${xue.scores.facing}`);
        L.marker(xue.coordinates as L.LatLngExpression, {
          icon: L.divIcon({
            html: `<div class="fs-map-label" style="border-color:${xueLabelColor2}">${xueLabel2}</div>`,
            className: '', iconSize: [120, 20], iconAnchor: [-15, 15]
          }),
          interactive: false
        }).addTo(xueLayer);
      } else if (xue.score >= 75) {
        const starSize = Math.round(22 * Math.max(zoomScaleFactor(map.getZoom()), 0.6));
        L.marker(xue.coordinates as L.LatLngExpression, {
          icon: L.divIcon({
            html: `<div class="xue-best-marker"><svg width="${starSize}" height="${starSize}" viewBox="0 0 24 24"><polygon points="12,2 15,9 22,9 16.5,14 18.5,21 12,17 5.5,21 7.5,14 2,9 9,9" fill="#C0C0C0" stroke="#FFF" stroke-width="1.5"/></svg><div class="xue-pulse-ring" style="border-color:#C0C0C0"></div></div>`,
            className: 'xue-marker', iconSize: [starSize + 6, starSize + 6], iconAnchor: [(starSize + 6) / 2, (starSize + 6) / 2]
          })
        }).addTo(xueLayer).on('click', xueClickHandler2).bindPopup(`<b>穴位 #${i+1}（良好）</b><br>综合评分: ${xue.score}分<br>龙: ${xue.scores.dragon} | 砂: ${xue.scores.sand}<br>水: ${xue.scores.water} | 穴: ${xue.scores.xue} | 向: ${xue.scores.facing}`);
        L.marker(xue.coordinates as L.LatLngExpression, {
          icon: L.divIcon({
            html: `<div class="fs-map-label" style="border-color:${xueLabelColor2}">${xueLabel2}</div>`,
            className: '', iconSize: [120, 20], iconAnchor: [-15, 15]
          }),
          interactive: false
        }).addTo(xueLayer);
      } else if (xue.score >= 60) {
        const lat = xue.coordinates[0];
        const dynamicR = Math.max(Math.round(metersToPixels(30, lat, map.getZoom())), 5);
        L.circleMarker(xue.coordinates as L.LatLngExpression, {
          radius: dynamicR, color: '#2196F3', fillColor: '#2196F3', fillOpacity: 0.8, weight: 2,
          _origRadius: 30,
        } as any).addTo(xueLayer).on('click', xueClickHandler2).bindPopup(`穴位 #${i+1}: ${xue.score}分（合格）`);
        L.marker(xue.coordinates as L.LatLngExpression, {
          icon: L.divIcon({
            html: `<div class="fs-map-label" style="border-color:${xueLabelColor2}">${xueLabel2}</div>`,
            className: '', iconSize: [120, 20], iconAnchor: [-15, 15]
          }),
          interactive: false
        }).addTo(xueLayer);
      } else {
        const lat = xue.coordinates[0];
        const dynamicR = Math.max(Math.round(metersToPixels(25, lat, map.getZoom())), 5);
        L.circleMarker(xue.coordinates as L.LatLngExpression, {
          radius: dynamicR, color: '#F44336', fillColor: '#F44336', fillOpacity: 0.8, weight: 2,
          _origRadius: 25,
        } as any).addTo(xueLayer).on('click', xueClickHandler2).bindPopup(`穴位 #${i+1}: ${xue.score}分（不理想）`);
        L.marker(xue.coordinates as L.LatLngExpression, {
          icon: L.divIcon({
            html: `<div class="fs-map-label" style="border-color:${xueLabelColor2}">${xueLabel2}</div>`,
            className: '', iconSize: [120, 20], iconAnchor: [-15, 15]
          }),
          interactive: false
        }).addTo(xueLayer);
      }
      // 第 2 轮评审 SHOULD-FIX：双路径漂移补齐——活跃穴位环 + 高威胁外煞徽章（与主 effect 同款）
      const isActive2 = i === activeXueIndex;
      if (isActive2) {
        L.circleMarker(xue.coordinates as L.LatLngExpression, {
          radius: 14, color: '#f59e0b', fillColor: '#f59e0b', fillOpacity: 0.12,
          weight: 2, dashArray: '4,4', className: 'xue-active-ring',
        }).addTo(xueLayer);
      }
      const shaList2: Array<{ severity: string }> = xue.shaDetected ?? [];
      if (shaList2.some(s => s.severity === 'high')) {
        const badgeSize = Math.max(Math.round(18 * Math.max(zoomScaleFactor(map.getZoom()), 0.6)), 12);
        L.marker(xue.coordinates as L.LatLngExpression, {
          icon: L.divIcon({
            html: `<div style="font-size:${badgeSize}px;font-weight:bold;color:#fff;background:#c62828;border-radius:50%;width:${badgeSize + 4}px;height:${badgeSize + 4}px;line-height:${badgeSize + 4}px;text-align:center;box-shadow:0 0 6px rgba(198,40,40,.85);border:1px solid #fff">⚠</div>`,
            className: '', iconSize: [badgeSize + 4, badgeSize + 4], iconAnchor: [badgeSize + 2, badgeSize + 2]
          }),
          interactive: false
        }).addTo(xueLayer);
      }
    });
    }

    // 3. 寻龙层
    const xunlongLayer = getGroup('寻龙');
    const xlSeq: Array<{ pos: [number, number]; label: string; color: string; num: string }> = [];
    const xlChain = dragonFeatures?.dragonRoute?.chain;
    /**
     * B4713d —— **真正的渲染在这条增量分支**（主 effect 那次跑在空 props 上）。
     * 上一轮我只改了主 effect 的 `xunlongSequence`，实测 `kaizhangInput` 恒 null 就是因为它压根没跑。
     */
    const xlKaizhangPt = (kaizhangPoints ?? [])[0];
    try {
      const w = window as unknown as { __yin2dDebug?: Record<string, unknown> };
      if (w.__yin2dDebug) w.__yin2dDebug.kaizhangInput = (kaizhangPoints ?? []).length;
    } catch { /* 无 window */ }
    if (xlChain && xlChain.length > 0) {
      for (const fc of xlChain) {
        if (fc.key === 'sanluo') continue;
        xlSeq.push({ pos: fc.pos, label: fc.label, color: ({ taizu: '#8B0000', shaozu: '#CC0000', fumu: '#FF6600', bohuan: '#22c55e', guoxia: '#FF00FF', kaizhang: '#9370DB', suqi: '#FFD700', rushou: '#00FF00', sanluo: '#3b82f6', xue: '#FFD700' } as Record<string, string>)[fc.key] ?? '#888', num: '' });
      }
      // B4713d：链里没有开帐 ⇒ 用面板同源 kaizhangPoints 补（避免"面板有、2D 序列没有"）
      if (!xlSeq.some((x) => x.label === '开帐') && xlKaizhangPt) {
        /**
         * B4713e：**位置要对**（否则序号会乱）——按形法顺序插到「过峡」之后、
         * 「束气/入首」之前；都没有时追加。
         */
        const item = { pos: xlKaizhangPt, label: '开帐', color: '#9370DB', num: '' };
        const afterIdx = xlSeq.findIndex((x) => x.label === '过峡');
        const beforeIdx = xlSeq.findIndex((x) => x.label === '束气' || x.label === '入首');
        if (afterIdx >= 0) xlSeq.splice(afterIdx + 1, 0, item);
        else if (beforeIdx >= 0) xlSeq.splice(beforeIdx, 0, item);
        else xlSeq.push(item);
      }
    } else {
      if (dragonFeatures?.ancestorMountain) xlSeq.push({ pos: dragonFeatures.ancestorMountain, label: '祖山', color: '#8B0000', num: '' });
      if ((dragonFeatures as any)?.lesserAncestorMountain) xlSeq.push({ pos: (dragonFeatures as any).lesserAncestorMountain, label: '少祖', color: '#CC0000', num: '' });
      if (dragonFeatures?.parentMountain) xlSeq.push({ pos: dragonFeatures.parentMountain, label: '父山', color: '#FF6600', num: '' });
      {
        // B4713d：开帐缺省 ⇒ 面板同源兜底；过峡缺省 ⇒ 引擎回退判据/本地 detectGorges
        if (xlKaizhangPt) xlSeq.push({ pos: xlKaizhangPt, label: '开帐', color: '#9370DB', num: '' });
        const mainV = (dragonVeins ?? []).find((v: { level?: string }) => v.level === 'main') ?? (dragonVeins ?? [])[0];
        const gorgePt2 = dragonFeatures?.gorge
          ?? (mainV?.gorges?.[0] as [number, number] | undefined)
          ?? (mainV ? detectGorges(mainV.path)[0]?.pos : undefined);
        if (gorgePt2) xlSeq.push({ pos: gorgePt2, label: '过峡', color: '#FF00FF', num: '' });
      }
      if (dragonFeatures?.constriction) xlSeq.push({ pos: dragonFeatures.constriction, label: '束气', color: '#FFD700', num: '' });
      if (dragonFeatures?.approach && dragonFeatures.approach.length > 0) {
        xlSeq.push({ pos: dragonFeatures.approach[dragonFeatures.approach.length - 1], label: '入首', color: '#00FF00', num: '' });
      }
      if (xuePoints?.[0]) xlSeq.push({ pos: xuePoints[0].coordinates, label: '穴位', color: '#FFD700', num: '' });
    }
    xlSeq.forEach((item, idx) => { item.num = ['\u2460','\u2461','\u2462','\u2463','\u2464','\u2465','\u2466','\u2467'][idx] || ''; });
    if (xlSeq.length > 1) {
      L.polyline(xlSeq.map(s => s.pos) as L.LatLngExpression[], { color: '#888', weight: 3, dashArray: '8,6', opacity: 0.6 }).addTo(xunlongLayer);
    }
    xlSeq.forEach((item, seqIdx) => {
      // B4757e: sequence labels stagger vertically (even/odd) so 1..7 stay readable instead of stacking
      const seqDy = seqIdx % 2 === 0 ? -8 : -26;
      const isMt = item.label === '祖山' || item.label === '少祖' || item.label === '父山';
      if (isMt) {
        renderMountainShape(L, xunlongLayer, item.pos, item.label, item.color, `${item.num} ${item.label}`);
      } else if (item.label === '入首') {
        // R15-T1.4 入首五格标尺段/格名由 renderDragonDeepFeatures 统一渲染（此处保留序列标签）
        L.marker(item.pos as L.LatLngExpression, {
          icon: L.divIcon({
            html: `<div class="fs-map-label" style="border-color:${item.color}">${item.num} ${item.label}</div>`,
            className: '', iconSize: [50, 16], iconAnchor: [25, seqDy]
          }),
          interactive: false
        }).addTo(xunlongLayer);
      } else if (item.label === '穴位') {
        L.marker(item.pos as L.LatLngExpression, {
          icon: L.divIcon({
            html: `<div class="fs-map-label" style="border-color:${item.color}">${item.num} ${item.label}</div>`,
            className: '', iconSize: [50, 16], iconAnchor: [25, -14]
          }),
          interactive: false
        }).addTo(xunlongLayer);
      } else if (item.label === '结穴' || item.label === '穴位') {
        /**
         * B4714b —— 结穴的**坡度/穴形弹窗**原先只写在被删掉的主 effect 分支里，
         * 删除后 `terrainSlope / xueShapeConfidence` 变成"算了不显示"（b933 覆盖率锁立刻抓到）。
         * 这里补回增量版（真渲染路径）。
         */
        const xp0 = xuePoints?.[0];
        const slopeV = xp0?.terrainSlope;
        const slopeDesc = slopeV == null ? '未知'
          : slopeV < 5 ? `${slopeV}° 坦平（<5°）`
          : slopeV <= 12 ? `${slopeV}° 平缓适中（5-12°最佳）`
          : slopeV <= 20 ? `${slopeV}° 偏陡（12-20°）`
          : `${slopeV}° 陡峭（>20°，不利结穴）`;
        L.circleMarker(item.pos as L.LatLngExpression, {
          radius: 7, color: item.color, fillColor: item.color, fillOpacity: 0.25, weight: 2,
        }).addTo(xunlongLayer).bindPopup(
          `<b>${item.num} ${item.label}</b><br>` +
          `穴形：${xp0?.xueShape ?? '未判定'}${Number.isFinite(Number(xp0?.xueShapeConfidence)) ? `（置信度${Math.round(Number(xp0?.xueShapeConfidence) * 100)}%）` : ''}<br>` +
          `结穴处坡度：${slopeDesc}<br>` +
          `穴位类型：${xp0?.xueType ?? '-'}`
        );
        L.marker(item.pos as L.LatLngExpression, {
          icon: L.divIcon({
            html: `<div class="fs-map-label" style="border-color:${item.color}">${item.num} ${item.label}${xp0?.xueShape ? `·${xp0.xueShape}` : ''}</div>`,
            className: '', iconSize: [72, 16], iconAnchor: [36, seqDy - 6]
          }),
          interactive: false
        }).addTo(xunlongLayer);
      } else {
        const isGorge2 = item.label === '过峡';
        L.marker(item.pos as L.LatLngExpression, {
          icon: L.divIcon({
            html: `<div style="color:${isGorge2 ? '#FF00FF' : item.color};font-size:16px;font-weight:bold;text-shadow:0 0 3px #000;pointer-events:none">${isGorge2 ? '✖' : '●'}</div>`,
            className: '', iconSize: [20, 20], iconAnchor: [10, 10],
          }),
        }).addTo(xunlongLayer);
        L.marker(item.pos as L.LatLngExpression, {
          icon: L.divIcon({
            html: `<div class="fs-map-label" style="border-color:${item.color}">${item.num} ${item.label}</div>`,
            className: '', iconSize: [50, 16], iconAnchor: [25, -8]
          }),
          interactive: false
        }).addTo(xunlongLayer);
      }
    });

    // 龙势十二型徽章（寻龙主线中段：吉绿/凶红，popup 证据链）
    const shiInfo2 = dragonFeatures?.dragonRoute?.shi;
    const routePathShi2 = dragonFeatures?.dragonRoute?.path;
    if (shiInfo2 && routePathShi2 && routePathShi2.length > 0) {
      const shiColor2 = shiInfo2.group === '吉' ? '#10b981' : '#ef4444';
      const shiMid2 = routePathShi2[Math.floor(routePathShi2.length / 2)];
      L.marker(shiMid2 as L.LatLngExpression, {
        icon: L.divIcon({
          html: `<div class="fs-map-label" style="border-color:${shiColor2}"><b style="color:${shiColor2}">龙势·${shiInfo2.shi}（${shiInfo2.group}）</b></div>`,
          className: '', iconSize: [96, 18], iconAnchor: [48, 9],
        }),
      }).addTo(xunlongLayer).bindPopup(
        `<b style="color:${shiColor2}">龙势·${shiInfo2.shi}（${shiInfo2.group}）</b>` +
        (shiInfo2.evidence?.length ? `<br/>${shiInfo2.evidence.join('<br/>')}` : '') +
        `（置信度 ${Number.isFinite(Number(shiInfo2.confidence)) ? Math.round(Number(shiInfo2.confidence) * 100) : '—'}%）`
      );
    }

    // R15-T1.4~1.8 寻龙深化要素统一渲染（与主加载同函数，消除双实现漂移，数据更新后不丢失）
    renderDragonDeepFeatures(L, getGroup, dragonFeatures, dragonVeins, xuePoints);

    // 4. 四象层（指纹化：fourSymbols + facing + xuePoints[0]）
    if (layerChanged('四象', { fourSymbols: fourSymbols ? { ...fourSymbols } : null, facing, xue0: xuePoints?.[0]?.coordinates, z: Math.round(map.getZoom()) })) {
      const sixiangLayer = getGroup('四象');
    if (fourSymbols && xuePoints?.[0] && facing !== undefined) {
      const center = xuePoints[0].coordinates;
      const distance = 0.003;
      const sKeys: Array<{ key: keyof FourSymbols; name: string; baseColor: string; angle: number; sectorStart: number; sectorEnd: number; rangeM: number }> = [
        { key: 'xuanwu', name: '玄武', baseColor: '#333', angle: (facing + 180) % 360, sectorStart: (facing + 120) % 360, sectorEnd: (facing + 240) % 360, rangeM: 500 },
        { key: 'zhuque', name: '朱雀', baseColor: '#FF0000', angle: facing, sectorStart: (facing - 60 + 360) % 360, sectorEnd: (facing + 60) % 360, rangeM: 1500 },
        { key: 'qinglong', name: '青龙', baseColor: '#00CED1', angle: (facing - 90 + 360) % 360, sectorStart: (facing - 135 + 360) % 360, sectorEnd: (facing - 60 + 360) % 360, rangeM: 400 },
        { key: 'baihu', name: '白虎', baseColor: '#C0C0C0', angle: (facing + 90) % 360, sectorStart: (facing + 60) % 360, sectorEnd: (facing + 135) % 360, rangeM: 400 },
      ];
      sKeys.forEach(s => {
        const rad = s.angle * Math.PI / 180;
        const pos: [number, number] = [center[0] + distance * Math.cos(rad), center[1] + distance * Math.sin(rad)];
        const feat = fourSymbols[s.key] as SymbolFeature | undefined;
        if (!feat) return; // 缺失方向（手工录入未覆盖/低置信场景）跳过渲染
        const lineColor = feat.score >= 60 ? '#4CAF50' : feat.score < 40 ? '#F44336' : s.baseColor;
        // V2 四象扇区 polygon（与主 effect 同款，防切穴/开关后消失——第 1 轮评审 SHOULD-FIX 1）
        {
          const arcPts: [number, number][] = [center];
          const span = ((s.sectorEnd - s.sectorStart) % 360 + 360) % 360;
          const latFactor = Math.cos(center[0] * Math.PI / 180) || 1;
          for (let i = 0; i <= 10; i++) {
            const d = (s.sectorStart + span * i / 10) % 360;
            const a = d * Math.PI / 180;
            arcPts.push([
              center[0] + Math.cos(a) * (s.rangeM / 111320),
              center[1] + Math.sin(a) * (s.rangeM / (111320 * latFactor)),
            ]);
          }
          const fill = feat.score >= 60 ? 'rgba(76,175,80,0.14)' : feat.score < 40 ? 'rgba(244,67,54,0.14)' : 'rgba(255,152,0,0.12)';
          L.polygon(arcPts as L.LatLngExpression[], {
            color: lineColor, weight: 1, dashArray: '2,4', fillColor: fill, fillOpacity: 1, opacity: 0.5, interactive: false,
          }).addTo(sixiangLayer);
        }
        if (s.key === 'xuanwu') {
          renderMountainShape(L, sixiangLayer, pos, '玄武', s.baseColor, `${s.name}(${feat.score})`, feat.height);
        } else {
          L.circleMarker(pos, { radius: 6, color: s.baseColor, fillColor: s.baseColor, fillOpacity: 0.8 }).addTo(sixiangLayer);
          L.marker(pos, {
            icon: L.divIcon({
              html: `<div class="fs-map-label" style="border-color:${s.baseColor}">${s.name}(${feat.score})</div>`,
              className: '', iconSize: [50, 16], iconAnchor: [25, -10]
            }),
            interactive: false
          }).addTo(sixiangLayer);
        }
        L.polyline([center, pos] as L.LatLngExpression[], { color: lineColor, weight: 1.5, dashArray: '3,3', opacity: 0.6 }).addTo(sixiangLayer);
      });
    }
    } // 四象层指纹化闭合

    // 5. 水法层
    if (layerChanged('水法', { waterFeatures, waterGate, xue0: xuePoints?.[0]?.coordinates })) {
    const waterLayer = getGroup('水法');
    /** B4654：同上（增量路径） */
    const waterArrowSeen = new Set<string>();
    waterFeatures?.forEach(wf => {
      if (wf.path && wf.path.length > 1) {
        const isExit = wf.flowType === '去水';
        const isMainStream2 = wf.flowType === '来水' && (wf.distance > 500 || wf.path.length > 20);
        const waterColor = isExit ? '#0066FF' : '#00CED1';
        const waterWeight2 = isMainStream2 ? 5 : isExit ? 3 : 2;
        L.polyline(wf.path as L.LatLngExpression[], {
          ...waterLineStyle(wf, {
            color: waterColor,
            weight: waterWeight2,
            opacity: 0.8,
            ...(isExit ? { dashArray: '10,6' } : {}),
          }),
        }).addTo(waterLayer)
          /**
           * B4643 —— 82 条水法折线此前只有主水口有 popup，hover 什么也看不到（用户："没有标注清楚"）。
           * 统一加 tooltip（悬停出名称/类型/距穴），popup 仍负责点击详情。
           */
          .bindTooltip(
            waterTooltipText(wf as unknown as { flowType?: string; name?: string; distance?: number; source?: string }),
            { sticky: true, direction: 'top', className: 'fs-map-tip' },
          );
        // P2: 水流方向箭头（间隔12个点，降低密度）
        for (let j = 0; j < wf.path.length - 1; j += 12) {
          const p1 = wf.path[j], p2 = wf.path[j + 1];
          if (!p2) break;
          const angle = Math.atan2(p2[0] - p1[0], p2[1] - p1[1]) * 180 / Math.PI;
          // B4654：同点同角度只画一个（多条水体共享河段时曾叠成 2–6 份）
          const aKey = `${p1[0].toFixed(5)},${p1[1].toFixed(5)},${angle.toFixed(1)}`;
          if (waterArrowSeen.has(aKey)) continue;
          waterArrowSeen.add(aKey);
          L.marker(p1 as L.LatLngExpression, {
            icon: L.divIcon({
              html: `<div style="transform:rotate(${angle}deg);color:${waterColor};font-size:14px;line-height:1;text-shadow:0 0 3px #000">➤</div>`,
              className: 'dragon-arrow',
              iconSize: [14, 14], iconAnchor: [7, 7],
            }),
            interactive: false,
          }).addTo(waterLayer);
        }
      }
    });
    // P3: 水系标签 — 只在第一条来水起点和最后一条去水终点各放一个
    if (waterFeatures && waterFeatures.length > 0) {
      const firstEntry = waterFeatures.find(wf => wf.flowType === '来水');
      if (firstEntry && firstEntry.path && firstEntry.path.length > 0) {
        const startPt = firstEntry.path[0];
        L.marker(startPt as L.LatLngExpression, {
          icon: L.divIcon({
            html: `<div class="fs-map-label" style="border-color:#00CED1">来水</div>`,
            className: '', iconSize: [50, 18], iconAnchor: [25, -8],
          }),
          interactive: false,
        }).addTo(waterLayer);
      }
      const exitFeatures = waterFeatures.filter(wf => wf.flowType === '去水');
      const lastExit = exitFeatures.length > 0 ? exitFeatures[exitFeatures.length - 1] : null;
      if (lastExit && lastExit.path && lastExit.path.length > 0) {
        const endPt = lastExit.path[lastExit.path.length - 1];
        L.marker(endPt as L.LatLngExpression, {
          icon: L.divIcon({
            html: `<div class="fs-map-label" style="border-color:#0066FF">去水</div>`,
            className: '', iconSize: [50, 18], iconAnchor: [25, -8],
          }),
          interactive: false,
        }).addTo(waterLayer);
      }
    }
    if (waterGate?.position) {
      L.marker(waterGate.position as L.LatLngExpression, {
        icon: L.divIcon({
          html: `<div class="fs-map-label" style="border-color:${gateLockColor(waterGate)}">◇ 水口${gateLockLabel(waterGate)}</div>`,
          className: '', iconSize: [70, 20], iconAnchor: [35, 20]
        })
      }).addTo(waterLayer);
    }
    // 水体细分标注（与初始渲染一致）
    if (waterFeatures && waterFeatures.length > 0 && xuePoints?.[0]) {
      const xueCoord = xuePoints[0].coordinates;
      const fEntry = waterFeatures.find(wf => wf.flowType === '来水' && wf.path && wf.path.length > 0);
      if (fEntry?.path?.[0]) {
        const pt = fEntry.path[0];
        L.marker(pt, { icon: L.divIcon({ html: `<div style="color:#22c55e;font-size:16px;line-height:1;text-shadow:0 0 3px #000">◇</div>`, className: '', iconSize: [16, 16], iconAnchor: [8, 8] }) })
          .addTo(waterLayer).bindPopup(detailPopupHTML({ name: '来水口', type: '水体', distToXue: approxDistM(xueCoord, pt), bearing: approxBearing(xueCoord, pt) }));
        L.marker(pt, { icon: L.divIcon({ html: `<div style="font-size:9px;color:#22c55e;text-shadow:0 0 3px #000;white-space:nowrap;pointer-events:none">来水口</div>`, className: '', iconSize: [50, 14], iconAnchor: [25, -10] }), interactive: false }).addTo(waterLayer);
      }
      const exWs = waterFeatures.filter(wf => wf.flowType === '去水' && wf.path && wf.path.length > 0);
      const lastEx = exWs.length > 0 ? exWs[exWs.length - 1] : null;
      if (lastEx?.path) {
        const pt = lastEx.path[lastEx.path.length - 1];
        L.marker(pt, { icon: L.divIcon({ html: `<div style="color:#ef4444;font-size:16px;line-height:1;text-shadow:0 0 3px #000">◇</div>`, className: '', iconSize: [16, 16], iconAnchor: [8, 8] }) })
          .addTo(waterLayer).bindPopup(detailPopupHTML({ name: '去水口', type: '水体', distToXue: approxDistM(xueCoord, pt), bearing: approxBearing(xueCoord, pt) }));
        L.marker(pt, { icon: L.divIcon({ html: `<div style="font-size:9px;color:#ef4444;text-shadow:0 0 3px #000;white-space:nowrap;pointer-events:none">去水口</div>`, className: '', iconSize: [50, 14], iconAnchor: [25, -10] }), interactive: false }).addTo(waterLayer);
        if (lastEx.path.length >= 3) {
          const prev = lastEx.path[lastEx.path.length - 2];
          const perp = Math.atan2(pt[0] - prev[0], pt[1] - prev[1]) * 180 / Math.PI + 90;
          [offsetCoord(pt, perp, 30), offsetCoord(pt, (perp + 180) % 360, 30)].forEach(qp => {
            L.marker(qp, { icon: L.divIcon({ html: `<div style="color:#8B4513;font-size:10px;line-height:1">▲</div>`, className: '', iconSize: [10, 10], iconAnchor: [5, 5] }) })
              .addTo(waterLayer).bindPopup(detailPopupHTML({ name: '禽星', type: '水口突起' }));
          });
        }
      }
    }

    } // 水法层指纹化闭合
    // 6. 砂手层（指纹化：sandOrientation + facing + xuePoints[0]）
    // B5645（审计 MAP-02）：原指纹只比 `dragonVeins.map(v => v.level)` ⇒ 同一等级下**路径变化不重画**
    if (dragonChanged || layerChanged('砂手', { sandOrientation, facing, xue0: xuePoints?.[0]?.coordinates, fourSymbols: fourSymbols ? { ...fourSymbols } : null })) {
      const sandLayer = getGroup('砂手');
    // F8 砂体朝向箭头（双路径同款，防切穴/开关后消失）
    if (sandOrientation && xuePoints.length > 0 && facing !== undefined) {
      const xueCoord0 = xuePoints[0].coordinates;
      const resol = 90; // 渲染端 DEMGrid 无 resolution 字段，取引擎默认格距（米）
      const latF = Math.cos(xueCoord0[0] * Math.PI / 180) || 1;
      const sideMeta: Array<{ side: 'qinglong' | 'baihu'; angle: number; label: string }> = [
        { side: 'qinglong', angle: (facing - 90 + 360) % 360, label: '青龙' },
        { side: 'baihu', angle: (facing + 90) % 360, label: '白虎' },
      ];
      for (const sm of sideMeta) {
        const sd = sandOrientation[sm.side];
        if (!sd || sd.distance <= 0) continue;
        const distM = Math.max(80, Math.min(800, sd.distance * resol));
        const a = sm.angle * Math.PI / 180;
        const peakPos: [number, number] = [
          xueCoord0[0] + Math.cos(a) * (distM / 111320),
          xueCoord0[1] + Math.sin(a) * (distM / (111320 * latF)),
        ];
        const towardXue = sd.type === 'facing_xue';
        const arrowColor = towardXue ? '#4CAF50' : sd.type === 'neutral' ? '#9e9e9e' : '#F44336';
        L.polyline([xueCoord0, peakPos] as L.LatLngExpression[], {
          color: arrowColor, weight: 1.5, dashArray: '3,4', opacity: 0.7,
        }).addTo(sandLayer);
        L.marker(peakPos as L.LatLngExpression, {
          icon: L.divIcon({
            html: `<div style="color:${arrowColor};font-size:13px;font-weight:bold;text-shadow:0 0 3px #000;white-space:nowrap;pointer-events:none">${towardXue ? '➤' : '✗'} ${sm.label}·${({ 'facing_xue':'朝穴', 'facing_away':'反背', 'fleeing':'斜飞', 'neutral':'无砂' } as Record<string,string>)[sd.type] ?? sd.type}(${sd.delta > 0 ? '+' : ''}${sd.delta})</div>`,
            className: '', iconSize: [90, 16], iconAnchor: [45, -12],
          }),
          interactive: false,
        }).addTo(sandLayer);
      }
    }
    if (fourSymbols && xuePoints.length > 0 && facing !== undefined) {
      const xueCoord = xuePoints[0].coordinates;
      const qlScore = fourSymbols.qinglong?.score ?? 0;
      const bhScore = fourSymbols.baihu?.score ?? 0;
      const leftColor = qlScore >= 60 ? '#4CAF50' : qlScore < 40 ? '#F44336' : '#8B4513';
      const rightColor = bhScore >= 60 ? '#4CAF50' : bhScore < 40 ? '#F44336' : '#8B4513';
      // 砂手弧线范围
      renderSandArc(L, sandLayer, xueCoord, facing, 'left', qlScore);
      renderSandArc(L, sandLayer, xueCoord, facing, 'right', bhScore);
      // 左砂/右砂标签
      const leftPos = offsetCoord(xueCoord, ((facing - 90) + 360) % 360, 200);
      const rightPos = offsetCoord(xueCoord, (facing + 90) % 360, 200);
      L.marker(leftPos as L.LatLngExpression, {
        icon: L.divIcon({ className: '', html: labelHTML(`左砂(${qlScore})`, leftColor), iconSize: [60, 24], iconAnchor: [30, 12] }),
      }).addTo(sandLayer);
      L.marker(rightPos as L.LatLngExpression, {
        icon: L.divIcon({ className: '', html: labelHTML(`右砂(${bhScore})`, rightColor), iconSize: [60, 24], iconAnchor: [30, 12] }),
      }).addTo(sandLayer);
      // 夹耳
      renderJiaEr(L, sandLayer, xueCoord, facing);
      // 牛角砂
      renderNiuJiaoSha(L, sandLayer, xueCoord, facing);
      // 曜
      renderYao(L, sandLayer, xueCoord, facing, 'left', qlScore);
      renderYao(L, sandLayer, xueCoord, facing, 'right', bhScore);
      // 余气散点默认关闭（龙脉骨架化降噪）
    }
    dragonVeins.filter(v => v.level === 'sand').forEach(sandVein => {
      if (sandVein.path.length > 2) {
        L.polyline(sandVein.path as L.LatLngExpression[], {
          color: '#A0522D', weight: 2, opacity: 0.6, dashArray: '6,3', smoothFactor: 2,
        }).addTo(sandLayer);
      }
    });
    } // 砂手层指纹化闭合（4.1 支脉展开后 sand 级细脉并入砂手层）

    // 7. 朝案山层（B5 指纹化）
    if (layerChanged('朝案山', { facingMountain, tableMountain, leShan, guiShan, xue0: xuePoints?.[0]?.coordinates })) {
    const chaoshanLayer = getGroup('朝案山');
    if (xuePoints.length > 0) {
      const xueCoord = xuePoints[0].coordinates;
      if (facingMountain) {
        const fmQuality = facingMountain.distance < 1000 && facingMountain.height > 50;
        const fmColor = fmQuality ? '#4CAF50' : '#FF9800';
        renderMountainShape(L, chaoshanLayer, facingMountain.position, '朝山', fmColor, '朝山', facingMountain.height);
        L.polyline([xueCoord, facingMountain.position] as L.LatLngExpression[], {
          color: fmColor, weight: 2, dashArray: '6,3', opacity: 0.7,
        }).addTo(chaoshanLayer);
      }
      if (tableMountain) {
        const tmQuality = tableMountain.distance < 500 && tableMountain.height > 20;
        const tmColor = tmQuality ? '#8BC34A' : '#FF9800';
        renderMountainShape(L, chaoshanLayer, tableMountain.position, '案山', tmColor, '案山', tableMountain.height);
        L.polyline([xueCoord, tableMountain.position] as L.LatLngExpression[], {
          color: tmColor, weight: 2, dashArray: '6,3', opacity: 0.7,
        }).addTo(chaoshanLayer);
      }
      if (leShan) {
        renderMountainShape(L, chaoshanLayer, leShan.position, '乐山', '#9C27B0', '乐山', leShan.height);
        L.polyline([xueCoord, leShan.position] as L.LatLngExpression[], {
          color: '#9C27B0', weight: 2, dashArray: '6,3', opacity: 0.7,
        }).addTo(chaoshanLayer);
      }
      if (guiShan) {
        renderMountainShape(L, chaoshanLayer, guiShan.position, '鬼山', '#673AB7', '鬼山', guiShan.height);
        L.polyline([xueCoord, guiShan.position] as L.LatLngExpression[], {
          color: '#673AB7', weight: 2, dashArray: '6,3', opacity: 0.7,
        }).addTo(chaoshanLayer);
      }
    }

    } // 朝案山层指纹化闭合
    // 8. 明堂层（B5 指纹化）
    if (layerChanged('明堂', { mingTang, facing, xue0: xuePoints?.[0]?.coordinates })) {
    const mingtangLayer = getGroup('明堂');
    if (mingTang && xuePoints.length > 0 && facing !== undefined) {
      const xueCoord = xuePoints[0].coordinates;
      const mtCenter = getMingTangCenter(xueCoord, facing, mingTang.area);
      const radius = Math.sqrt(mingTang.area / Math.PI);
      L.circle(mtCenter as L.LatLngExpression, {
        radius, color: '#ffcc00', fillColor: '#ffcc00', fillOpacity: 0.18, weight: 2,
      }).addTo(mingtangLayer).bindPopup(`明堂: ${mingTang.shape} (${mingTang.area.toFixed(0)}㎡)`);
      L.marker(mtCenter as L.LatLngExpression, {
        icon: L.divIcon({
          className: '', html: labelHTML(`明堂(${mingTang.openness?.toFixed(0) ?? ''})`, '#ffcc00'),
          iconSize: [80, 24], iconAnchor: [40, 12],
        }),
      }).addTo(mingtangLayer);
      // V7 明堂聚气箭头：穴→明堂中心纳气方向
      L.marker(mtCenter as L.LatLngExpression, {
        icon: L.divIcon({ html: '<div style="color:#ffcc00;font-size:18px;font-weight:bold;text-shadow:0 0 6px #000;pointer-events:none">&#11015;</div>', className: '', iconSize: [18, 18], iconAnchor: [9, 9] }),
        interactive: false,
      }).addTo(mingtangLayer);
    }

    } // 明堂层指纹化闭合
    // 9. 罗城层
    if (layerChanged('罗城', { xue0: xuePoints?.[0]?.coordinates, facing, huangQuan, dragonFeatures })) {
    drawLuoChengLayer(L, getGroup, dragonFeatures, xuePoints?.[0]?.coordinates ?? null);

    } // 罗城层指纹化闭合
    // 10. 标注层（含标签碰撞分散）
    const labelLayer = getGroup('标注');

    // 9.5 河流层（内置 Mock GeoJSON）
    const riverLayer = getGroup('河流');
    try {
      const mapBounds = map.getBounds();
      const sw = mapBounds.getSouthWest();
      const ne = mapBounds.getNorthEast();
      const riverBbox: [number, number, number, number] = [sw.lng, sw.lat, ne.lng, ne.lat];
      const riverGeoJson = fetchRiverData(riverBbox);
      riverGeoJson.features.forEach(feat => {
        const coords = feat.geometry.type === 'LineString'
          ? (feat.geometry as GeoJSON.LineString).coordinates
          : (feat.geometry as GeoJSON.MultiLineString).coordinates.flat();
        if (coords.length < 2) return;
        const latlngs: [number, number][] = coords.map(c => [c[1], c[0]]);
        const name = (feat.properties as any)?.name || '河流';
        L.polyline(latlngs as L.LatLngExpression[], {
          color: '#4fc3f7', weight: 2.5, opacity: 0.5, smoothFactor: 2,
        }).addTo(riverLayer).bindPopup(name);
      });
    } catch { /* 河流数据加载失败时静默跳过 */ }
    if (demData) {
      const url = demToCanvasUrl(demData);
      if (url) {
        const b = demData.bounds;
        L.imageOverlay(url, b as any, { opacity: 0.2 }).addTo(labelLayer);
      }
    }
    if (xuePoints.length > 0) {
      const pt0 = xuePoints[0];
      const labelEntries2: Array<{
        key: string;
        pos: [number, number];
        html: string;
        anchorX: number;
        anchorY: number;
        sizeW: number;
        sizeH: number;
      }> = [];
      if (facing !== undefined) {
        const line = getFacingLine(pt0.coordinates, facing, 500);
        L.polyline(line as L.LatLngExpression[], {
          color: '#ff0000', weight: 3, dashArray: '8,4', opacity: 0.9,
        }).addTo(labelLayer);
        labelEntries2.push({
          key: 'facing', pos: line[1],
          html: `<div class="fs-map-label" style="border-color:#ff0000">朝向 ${Number.isFinite(Number(facing)) ? `${Math.round(Number(facing))}°` : '—'}</div>`,
          anchorX: 35, anchorY: -6, sizeW: 70, sizeH: 18,
        });
      }
      if (pt0.luopan) {
        const lp = pt0.luopan;
        labelEntries2.push({
          key: 'zuoxiang', pos: pt0.coordinates,
          html: labelHTML(`坐${lp.sitting}向${lp.facing}·${lp.mainFenjin.fenjin}`, '#FFD700'),
          anchorX: 70, anchorY: -35, sizeW: 140, sizeH: 24,
        });
      }
      if (pt0.guaPosition && facing !== undefined) {
        const guaPos = offsetCoord(pt0.coordinates, (facing + 180) % 360, 50);
        labelEntries2.push({
          key: 'gua', pos: guaPos,
          html: labelHTML(`☰ ${pt0.guaPosition}卦`, '#9C27B0'),
          anchorX: 36, anchorY: 12, sizeW: 72, sizeH: 24,
        });
      }
      const spreadInput2: LabelInfo[] = labelEntries2.map(e => ({
        pos: e.pos, anchorX: e.anchorX, anchorY: e.anchorY, width: e.sizeW, height: e.sizeH,
      }));
      const spreadResult2 = spreadLabels(spreadInput2);
      labelEntries2.forEach((entry, idx) => {
        const spread = spreadResult2[idx];
        L.marker(entry.pos as L.LatLngExpression, {
          icon: L.divIcon({
            className: '',
            html: entry.html,
            iconSize: [entry.sizeW, entry.sizeH],
            iconAnchor: [spread.anchorX, spread.anchorY],
          }),
          interactive: false,
        }).addTo(labelLayer);
      });
    }

    // 11. 罗盘层
    if (layerChanged('罗盘', { luopanLayers, luopanOpacity, facing })) {
    const luopanLayer = getGroup('罗盘');
    if (xuePoints.length > 0 && showMapLuopan) {
      const LUOPAN_BASE = luopanSize;
      luopanMarkerRef.current = L.marker(xuePoints[0].coordinates as L.LatLngExpression, {
        icon: L.divIcon({
          html: renderLuopanSVG({
            facing: facing ?? 0, layers: luopanLayers, size: LUOPAN_BASE, opacity: luopanOpacity, theme: luopanTheme,
          }),
          className: 'luopan-overlay',
          iconSize: [LUOPAN_BASE, LUOPAN_BASE],
          iconAnchor: [LUOPAN_BASE / 2, LUOPAN_BASE / 2],
        }),
        interactive: false, zIndexOffset: -100,
      }).addTo(luopanLayer);

      // 朝向指示器
      if (facing !== undefined) {
        const M24 = ['壬','子','癸','丑','艮','寅','甲','卯','乙','辰','巽','巳','丙','午','丁','未','坤','申','庚','酉','辛','戌','乾','亥'];
        const mtnName = M24[Math.round(facing / 15) % 24];
        const indPos = offsetCoord(xuePoints[0].coordinates, facing, 180);
        L.marker(indPos as L.LatLngExpression, {
          icon: L.divIcon({
            html: `<div style="background:rgba(0,0,0,0.7);color:#FFD700;padding:2px 8px;border-radius:4px;font-size:11px;font-weight:bold;white-space:nowrap;border:1px solid rgba(255,215,0,0.4);pointer-events:none">朝向: ${facing.toFixed(1)}° / ${mtnName}山</div>`,
            className: '', iconSize: [120, 20], iconAnchor: [60, 10],
          }),
          interactive: false,
        }).addTo(luopanLayer);
      }
    }

    // 罗盘 zoom 自适应缩放（W17：定点解绑自身旧 handler，避免全量 off 误杀箭头/标注等其他 zoomend 监听）
    const prevLuopanZoom = (map as any)._fsLuopanZoomHandler;
    if (prevLuopanZoom) map.off('zoomend', prevLuopanZoom);
    const luopanZoomHandler = () => {
      const z = map.getZoom();
      const sf = zoomScaleFactor(z);
      // 罗盘缩放
      const LUOPAN_BASE = luopanSize;
      const scale = Math.pow(2, (z - 14) * 0.5);
      const newSize = Math.round(Math.min(Math.max(LUOPAN_BASE * scale, 120), 500));
      if (luopanMarkerRef.current) {
        luopanMarkerRef.current.setIcon(L.divIcon({
          html: renderLuopanSVG({
            facing: facing ?? 0, layers: luopanLayers, size: newSize, opacity: luopanOpacity, theme: luopanTheme,
          }),
          className: 'luopan-overlay',
          iconSize: [newSize, newSize],
          iconAnchor: [newSize / 2, newSize / 2],
        }));
      }
      // 缩放自适应：更新穴位圆形标注半径 + 标签字号 + 龙脉线宽
      const xueGroup = groups['穴位'];
      if (xueGroup) {
        xueGroup.eachLayer((layer: any) => {
          // 更新 circleMarker 半径（基于米→像素）
          if (layer.setStyle && layer.getRadius) {
            const origRadius = layer.options._origRadius;
            if (origRadius) {
              const lat = layer.getLatLng?.()?.lat ?? center[0];
              const newR = Math.max(Math.round(metersToPixels(origRadius, lat, z)), 4);
              layer.setRadius(newR);
            }
          }
          // 更新 divIcon 标签的 CSS 缩放
          if (layer.setIcon && layer.options?.icon) {
            const el = layer.getElement?.();
            if (el) {
              const labelDiv = el.querySelector('.fs-map-label, .mountain-label');
              if (labelDiv) {
                const clampedSf = Math.max(0.7, Math.min(sf, 1.8));
                (labelDiv as HTMLElement).style.transform = `scale(${clampedSf})`;
                (labelDiv as HTMLElement).style.transformOrigin = 'center center';
              }
            }
          }
        });
      }
      // 龙脉线宽自适应
      const dragonGroup = groups['龙脉'];
      if (dragonGroup) {
        dragonGroup.eachLayer((layer: any) => {
          if (layer.setStyle && layer.options?.weight) {
            const origWeight = layer.options._origWeight || layer.options.weight;
            const newWeight = Math.max(1, Math.round(origWeight * sf));
            layer.setStyle({ weight: newWeight });
          }
        });
      }
      // 四象/水法/砂手标签缩放
      ['四象', '水法', '砂手', '朝案山', '明堂', '标注'].forEach(gName => {
        const grp = groups[gName];
        if (!grp) return;
        grp.eachLayer((layer: any) => {
          const el = layer.getElement?.();
          if (el) {
            const labelDiv = el.querySelector('.fs-map-label, .mountain-label');
            if (labelDiv) {
              const clampedSf = Math.max(0.7, Math.min(sf, 1.8));
              (labelDiv as HTMLElement).style.transform = `scale(${clampedSf})`;
              (labelDiv as HTMLElement).style.transformOrigin = 'center center';
            }
          }
        });
      });
      // Zoom 级别图层显隐控制
      const zoomVisibility = DEFAULT_ZOOM_VISIBILITY;
      const currentLayers = layersRef.current;
      Object.entries(groups).forEach(([name, group]) => {
        const minZoom = zoomVisibility[name] ?? 10;
        const shouldShowByZoom = z >= minZoom;
        const manualHidden = currentLayers && currentLayers[name] === false;
        if (manualHidden) {
          if (map.hasLayer(group)) map.removeLayer(group);
        } else if (shouldShowByZoom) {
          if (!map.hasLayer(group)) map.addLayer(group);
        } else {
          if (map.hasLayer(group)) map.removeLayer(group);
        }
      });
    };
    map.on('zoomend', luopanZoomHandler);
    (map as any)._fsLuopanZoomHandler = luopanZoomHandler;

    } // 罗盘层指纹化闭合
    // 13/14. 禄马贵人 + 黄泉九星等附加图层
    renderExtraLayers(L, getGroup, xuePoints?.[0]?.coordinates ?? null, facing, {
      luMaGuiRen, huangQuan, nineStarData, suiLongWater, yuanChenWater, waterFeatures, mountainLayers, mountainLayersBasis, mingTangDetail, qinXing, ancestorChain, sitting,
    });

    if (selectedPoint) {
      const crosshairIcon = L.divIcon({
        className: '',
        html: `<div style="position:relative;width:32px;height:32px">
          <div style="position:absolute;top:50%;left:0;right:0;height:2px;background:#ff4444;transform:translateY(-50%)"></div>
          <div style="position:absolute;left:50%;top:0;bottom:0;width:2px;background:#ff4444;transform:translateX(-50%)"></div>
        </div>`,
        iconSize: [32, 32], iconAnchor: [16, 16],
      });
      // B4642b：先移除旧的准星（实测同图残留 34 个，重绘只新建不清理）
      if (crosshairRef.current) { try { map.removeLayer(crosshairRef.current); } catch { /* ignore */ } }
      crosshairRef.current = L.marker(selectedPoint as L.LatLngExpression, {
        icon: crosshairIcon, interactive: false, zIndexOffset: 1000,
      }).addTo(map);
    }

    // B3290：人工地物层（同主 effect 实现；layerChanged 精确依赖）
    // B4684c：**bridges 之前不在这条判据里** ⇒ 桥梁数据后到时不会重画（实测「桥梁」组 0 子项而报告有 4 座）
    if (layerChangedAll([
      ['铁路', { osmRailwaysList }],
      ['塔类', { osmTowersList }],
      ['高建筑', { osmBuildingsList }],
      ['桥梁', { osmBridges }],
    ])) {
      drawManmadeLayers(L, getGroup, {
        // B4684d：**增量路径此前漏了 bridges**（只传三个）⇒ 判据加了也画不出来
        towers: osmTowersList, railways: osmRailwaysList, buildings: osmBuildingsList, bridges: osmBridges,
      });
    }

    // B4687：寻穴范围同理（searchRangeCircle 后到 / 换半径时要重画）
    if (layerChanged('寻穴范围', { searchRangeCircle })) {
      drawSearchRangeLayer(L, getGroup, searchRangeCircle);
    }

    // B4687：OSM 水系也要有增量分支（此前只有主 effect 画 ⇒ 数据后到永不显示）
    if (layerChanged('水系', { osmWaterBodies })) {
      drawOsmWaterLayer(L, getGroup, osmWaterBodies, xuePoints);
    }

    // OSM 道路层（与主 effect 同款，防切穴/开关后消失——第 1 轮评审 SHOULD-FIX 1）
    {
      if (layerChanged('道路', { osmRoads })) {
      const roadLayer = getGroup('道路');
      if (Array.isArray(osmRoads) && osmRoads.length > 0) {
        const xue0c = xuePoints?.[0]?.coordinates;
        osmRoads.forEach((rd, i) => {
          const rdPath = rd.coordinates;
          if (!Array.isArray(rdPath) || rdPath.length < 2) return;
          L.polyline((rdPath as [number, number][]).map(p => [p[0], p[1]] as [number, number]) as L.LatLngExpression[], {
            color: '#94a3b8', weight: 2, opacity: 0.8, dashArray: '10,4',
            smoothFactor: 2, lineCap: 'round', lineJoin: 'round',
          }).addTo(roadLayer).bindPopup(
            `<b>道路${rd.name ? `·${rd.name}` : ''}</b><br>` +
            (rd.type ? `类型: ${escapeHtml(formatRoadType(rd.type))}<br>` : '') +
            (Number.isFinite(Number(rd.distance)) ? `距穴: ${Math.round(Number(rd.distance))}m` : '')
          );
          if (rd.name && i % 3 === 0 && xue0c && rd.distance != null && rd.distance <= 1500) {
            const mid = rdPath[Math.floor(rdPath.length / 2)];
            L.marker(mid as L.LatLngExpression, {
              icon: L.divIcon({
                html: `<div class="fs-map-label" style="border-color:#94a3b8;font-size:8px;padding:0 2px">🛣 ${rd.name}</div>`,
                className: '', iconSize: [70, 14], iconAnchor: [35, -6],
              }),
              interactive: false,
            }).addTo(roadLayer);
          }
        });
      }
    }

    // 增量模式下 groups 仅含本次重建的图层，合并保留未变化的组
    } // 道路层指纹化闭合
    layerGroupsRef.current = { ...layerGroupsRef.current, ...groups };
    applyLabelCollision(map, { ...layerGroupsRef.current, __layers: layersRef.current });   // B4750：标签重叠压制（增量路径）
    publish2dGroupCounts(layerGroupsRef.current);   // B4688：自证面（增量路径）

    if (layersRef.current) {
      Object.entries(layersRef.current).forEach(([name, visible]) => {
        if (visible === false) {
          const g = layerGroupsRef.current[name];
          if (g && map.hasLayer(g)) map.removeLayer(g);
        }
      });
    }

    setTimeout(() => {
      if (mapInstanceRef.current === map) map.invalidateSize();
    }, 100);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [xuePoints, dragonVeins, fourSymbols, facing, selectedPoint,
      waterFeatures, waterGate, facingMountain, tableMountain, leShan, guiShan, mingTang,
      dragonFeatures, demData, luopanLayers, luopanOpacity, layers,
      luMaGuiRen, huangQuan, nineStarData, mountainLayers, mountainLayersBasis, mingTangDetail,
      qinXing, ancestorChain, activeXueIndex, osmRoads, osmWaterBodies, osmBridges, veinHiddenRoute,
      // B4686：**这批之前不在 deps 里** ⇒ 只有它们变化时整个 effect 不重跑，layerChanged 也就无从触发
      // （B4684 的桥梁就是这么"有代码但永远不画"的；塔类/铁路/高建筑/影像叠加/寻穴范围同理）
      osmTowersList, osmRailwaysList, osmBuildingsList, imageryResult, searchRangeCircle, sandOrientation]);

  React.useEffect(() => {
    if (!mapInstanceRef.current) return;
    updateDataLayers();
  }, [updateDataLayers]);

  // ====== 卫星图/视图模式切换 ======
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    const osm = osmLayerRef.current;
    const topo = topoLayerRef.current;
    const sat = satelliteLayerRef.current;
    if (!osm || !topo || !sat) return;

    if (viewMode === 'satellite') {
      if (map.hasLayer(osm)) map.removeLayer(osm);
      if (map.hasLayer(topo)) map.removeLayer(topo);
      if (!map.hasLayer(sat)) sat.addTo(map);
    } else {
      if (map.hasLayer(sat)) map.removeLayer(sat);
      if (!map.hasLayer(osm)) osm.addTo(map);
      if (!map.hasLayer(topo)) topo.addTo(map);
    }
  }, [viewMode]);

  // ====== 图层可见性切换 ======
  useEffect(() => {
    if (!mapInstanceRef.current || !layers) return;
    const map = mapInstanceRef.current;
    const groups = layerGroupsRef.current;
    Object.entries(groups).forEach(([name, group]) => {
      if (!group) return;
      const shouldShow = layers[name] !== false;
      const hasLayer = map.hasLayer(group);
      if (shouldShow && !hasLayer) map.addLayer(group);
      if (!shouldShow && hasLayer) map.removeLayer(group);
    });
    // 标注层（R6 统一标识：坐向轴/四象/水口等）同样受「标注」图层开关控制——
    // 用户实机反馈红色虚线（坐向轴）无法开关
    const ann = annotationLayerRef.current;
    if (ann) {
      const shouldShow = layers['标注'] !== false;
      const hasAnn = map.hasLayer(ann);
      if (shouldShow && !hasAnn) map.addLayer(ann);
      if (!shouldShow && hasAnn) map.removeLayer(ann);
    }
  }, [layers]);

  // ====== R6 统一标识渲染（物理环境等，D15/F21） ======
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !mapReady) return;
    let disposed = false;
    const render = async () => {
      const L = await import('leaflet');
      if (disposed || !mapInstanceRef.current) return;
      if (annotationLayerRef.current) {
        map.removeLayer(annotationLayerRef.current);
        annotationLayerRef.current = null;
      }
      if (!annotations || annotations.length === 0) return;
      const { renderAnnotationsLeaflet } = await import('./annotation_renderer_leaflet');
      if (disposed || !mapInstanceRef.current) return;
      annotationLayerRef.current = renderAnnotationsLeaflet(L, map, annotations).addTo(map);
      // 标注开关初始状态（若关闭则不显示；后续由图层显隐 effect 控制）
      const shouldShow = (layers?.['标注'] ?? true) !== false;
      if (!shouldShow) map.removeLayer(annotationLayerRef.current);
    };
    render();
    // zoom 变化时重渲染（minZoom 显隐过滤）
    map.on('zoomend', render);
    /**
     * B4750 —— 缩放/平移后标签的屏幕位置变了，必须**重新分配**（否则会保留旧的隐藏集合，
     * 出现"放大后仍然看不到标签"）。去抖 120ms，避免连续缩放时抖动。
     */
    let lblTimer: ReturnType<typeof setTimeout> | null = null;
    const relayoutLabels = () => {
      if (lblTimer) clearTimeout(lblTimer);
      lblTimer = setTimeout(() => { lblTimer = null; applyLabelCollision(map, { ...layerGroupsRef.current, __layers: layersRef.current }); }, 120);
    };
    map.on('zoomend', relayoutLabels);
    map.on('moveend', relayoutLabels);
    return () => {
      disposed = true;
      map.off('zoomend', render);
      map.off('zoomend', relayoutLabels);
      map.off('moveend', relayoutLabels);
      if (lblTimer) clearTimeout(lblTimer);
      if (annotationLayerRef.current) {
        map.removeLayer(annotationLayerRef.current);
        annotationLayerRef.current = null;
      }
    };
  }, [mapReady, annotations, layers]);

  // ====== V1.4 文→图联动：详解条目点击 → flyTo + 标注脉冲高亮 3 秒 ======
  useEffect(() => {
    if (!mapReady) return;
    let cancelled = false;
    let unsub: (() => void) | null = null;
    import('./fs_event_bus').then(({ onLinkFocus }) => {
      if (cancelled) return;
      unsub = onLinkFocus(({ linkId, source }) => {
        if (source !== 'panel') return;
        const map = mapInstanceRef.current;
        const entry = annotationLayerRef.current?._fsLinkMap?.get?.(linkId);
        if (!map || !entry) return;
        if (entry.center) map.flyTo(entry.center, Math.max(map.getZoom(), 15));
        const shape = entry.shape;
        if (shape?.setStyle && shape?.options) {
          const orig = { color: shape.options.color, weight: shape.options.weight };
          shape.setStyle({ color: '#f59e0b', weight: (orig.weight ?? 2) + 3 });
          window.setTimeout(() => { try { shape.setStyle(orig); } catch { /* 已移除 */ } }, 3000);
        }
        shape?.openPopup?.();
      });
    });
    return () => { cancelled = true; if (unsub) unsub(); };
  }, [mapReady]);

  /**
   * B4647c —— 2D「脊/谷带」骨架层：**独立 effect**（依赖 demData）。
   * 首版写在主重建 effect 里 ⇒ DEM 晚到时主 effect 已跑完（此后只走增量路径）⇒ 自证面读到 null。
   * 与 3D 同源同参（extractRidgeValleyLines maxLines 14），>25 万格跳过。
   */
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !mapReady || !demData) return;
    let disposed = false;
    let layer: any = null;
    let layerDep: any = null;   // B4727：洼地独立组
    (async () => {
      const L = await import('leaflet');
      if (disposed) return;
      const rows = Array.isArray(demData.data) ? demData.data.length : 0;
      const cols = rows > 0 && Array.isArray(demData.data[0]) ? demData.data[0].length : 0;
      const cells = rows * cols;
      const dbg = (window as unknown as { __yin2dDebug?: Record<string, unknown> }).__yin2dDebug;
      if (cells <= 0 || cells > 250000) {
        if (dbg) dbg.ridgeValley = { ridges: 0, valleys: 0, cells, skipped: true };
        return;
      }
      try {
        const [[south, west], [north, east]] = demData.bounds as [[number, number], [number, number]];
        const flat = new Float32Array(rows * cols);
        for (let rr = 0; rr < rows; rr++) for (let cc = 0; cc < cols; cc++) flat[rr * cols + cc] = Number(demData.data[rr][cc]);
        const resM = Math.max(1, Math.round(((north - south) * 111320) / Math.max(1, rows)));
        const rv = extractRidgeValleyLines({ width: cols, height: rows, data: flat, bbox: [west, south, east, north], resolution: resM } as never, { maxLines: 14 });
        /**
         * B4679 —— **异步 cleanup 竞态**：`layer` 是在 await 之后才赋值的，
         * 若 effect 在此之前被 cleanup（deps 变化很快），`layer` 还是 null ⇒ 旧层永远不会被移除
         * ⇒ 实测洼地圆圈**每个半径都出现两次**（1997m ×2、1385m ×2 …）。
         * 处置：建组后先查 `disposed`，已 dispose 就不加进地图。
         */
        /**
         * B4726 —— 脊/谷带 & 洼地积水此前与「龙脉」共用开关（挂在龙脉组），用户想关骨架只能连龙脉一起关。
         * 现改为**独立命名组「脊谷」**（进 layerGroupsRef，受工具栏 `脊谷` 开关控制），
         * 并把洼地积水也放进同一组（两者都是 DEM 骨架类，语义一致）。
         */
        /**
         * B4727 —— **与 3D 开关对齐**：3D 把 `ridgeValley` 与 `depressions` 分成两个开关，
         * 2D 之前合成一个「脊谷」组（洼地也在里面）。现拆成 **脊谷** / **洼地** 两组，
         * 各自受同名开关控制，2D↔3D 语义一一对应。
         */
        const ensureGroup = (name: string) => {
          const prev = layerGroupsRef.current[name];
          const gg = prev ?? L.layerGroup();
          (gg as unknown as { __ylName?: string }).__ylName = name;
          layerGroupsRef.current[name] = gg;
          try { gg.clearLayers(); } catch { /* 清空失败不阻断 */ }
          const hid = layersRef.current?.[name] === false;
          if (!hid && !map.hasLayer(gg)) gg.addTo(map);
          if (hid && map.hasLayer(gg)) map.removeLayer(gg);
          return gg;
        };
        if (disposed) return;
        const g = ensureGroup('脊谷');
        const gDep = ensureGroup('洼地');
        layer = g;
        layerDep = gDep;
        for (const r of rv.ridges ?? []) {
          const pts = (r.coords ?? []).map((c: [number, number]) => [c[1], c[0]] as [number, number]);
          if (pts.length < 2) continue;
          L.polyline(pts as L.LatLngExpression[], { color: '#f59e0b', weight: 1.5, opacity: 0.75, dashArray: '6,4', interactive: true })
            .addTo(layer).bindPopup(`<b>山脊骨架</b><br>长度 ${Number.isFinite(Number(r.lengthM)) ? `${Math.round(Number(r.lengthM))}m` : '—'}`);
        }
        for (const v of rv.valleys ?? []) {
          const pts = (v.coords ?? []).map((c: [number, number]) => [c[1], c[0]] as [number, number]);
          if (pts.length < 2) continue;
          L.polyline(pts as L.LatLngExpression[], { color: '#22d3ee', weight: 1, opacity: 0.6, interactive: true })
            .addTo(layer).bindPopup(`<b>山谷骨架</b><br>长度 ${Number.isFinite(Number(v.lengthM)) ? `${Math.round(Number(v.lengthM))}m` : '—'}`);
        }
        if (dbg) dbg.ridgeValley = { ridges: (rv.ridges ?? []).length, valleys: (rv.valleys ?? []).length, cells };
        // ── B4648：洼地积水（3D 有 depressions 层，2D 一直没有）──
        try {
          const dep = detectDepressions({ width: cols, height: rows, data: flat, bbox: [west, south, east, north], resolution: resM } as never, { minDepth: 1.5 });
          // 合理性护栏：单个盆地面积 > 全图 30% ⇒ 多半是 DEM 平坦/无数据造成的"整幅洼地"，不画（记数）
          // B4670：盆地**互不相交**（ΣcellCount ≤ 格数，已加引擎锁），面积是格数×格面积的估算，不是重叠上界
          const bboxKm2 = ((north - south) * 111.32) * ((east - west) * 111.32 * Math.cos(((north + south) / 2) * Math.PI / 180));
          const maxBasinM2 = Math.max(1e6, bboxKm2 * 1e6 * 0.3);
          let skippedHuge = 0;
          // 引擎的盆地可**嵌套重叠**（每个 sink 各自 BFS，cellCount 会重复计入）⇒ 显示层去重：
          // 按淤积深度降序，洼心相距 ≤2 格的视为同一处（保留更深的），并限 12 个（避免整屏圆）。
          const raw = (dep.basins ?? []).filter((b: { cellCount?: number }) => {
            const a = Number(b?.cellCount ?? 0) * resM * resM;
            if (a > maxBasinM2) { skippedHuge++; return false; }
            return true;
          });
          const depthOf = (b: { spillElev?: number; sink?: { elev?: number } }) =>
            Math.max(0, Number(b?.spillElev ?? 0) - Number(b?.sink?.elev ?? 0));
          const sorted = [...raw].sort((a: { spillElev?: number; sink?: { elev?: number } }, b: { spillElev?: number; sink?: { elev?: number } }) => depthOf(b) - depthOf(a));
          const accepted: Array<{ col: number; row: number }> = [];
          let dedupedNested = 0;
          for (const b of sorted) {
            const sink = (b as { sink?: { col: number; row: number } }).sink;
            if (!sink) continue;
            if (accepted.some((a) => Math.abs(a.col - sink.col) <= 2 && Math.abs(a.row - sink.row) <= 2)) { dedupedNested++; continue; }
            accepted.push({ col: sink.col, row: sink.row });
            if (accepted.length >= 12) break;
          }
          const basins = sorted.filter((b: { sink?: { col: number; row: number } }) =>
            b?.sink && accepted.some((a) => a.col === b.sink!.col && a.row === b.sink!.row));
          const dbgDep = (window as unknown as { __yin2dDebug?: Record<string, unknown> }).__yin2dDebug;
          for (const b of basins) {
            if (!b?.sink) continue;
            const lng = west + ((b.sink.col + 0.5) / Math.max(1, cols)) * (east - west);
            const lat = north - ((b.sink.row + 0.5) / Math.max(1, rows)) * (north - south);
            const depth = Math.max(0, Number(b.spillElev ?? 0) - Number(b.sink.elev ?? 0));
            const areaM2 = Number(b.cellCount ?? 0) * resM * resM;
            const col = depth >= 5 ? '#1d4ed8' : depth >= 3 ? '#0891b2' : '#22d3ee';
            // B4679：半径上限 = 视野跨度 12%（实测未封顶时 6km 视野出现 r≈2000m 的巨圆，整片被遮）
            const spanM = Math.max(1, Math.hypot((east - west) * 111320 * Math.cos(((north + south) / 2) * Math.PI / 180), (north - south) * 111320));
            const rCapM = Math.max(60, spanM * 0.05);
            const rM = Math.min(rCapM, Math.max(30, Math.sqrt(Math.max(1, areaM2) / Math.PI)));
            L.circle([lat, lng], { radius: rM, color: col, weight: 1, opacity: 0.85, fillColor: col, fillOpacity: 0.28, interactive: true })
              .addTo(gDep)
              .bindPopup(`<b>洼地积水（淤积 ${depth.toFixed(1)}m）</b><br>水面积约 ${Math.round(areaM2).toLocaleString()}㎡（格数×格面积估算）<br>溢流高程 ${Number.isFinite(Number(b.spillElev)) ? `${Math.round(Number(b.spillElev))}m` : '—'}`);
          }
          if (dbgDep) dbgDep.depressions2d = { basins: basins.length, total: (dep.basins ?? []).length, skippedHuge, dedupedNested, areaKm2: Number(dep.totalAreaKm2 ?? 0) };
        } catch { /* 洼地检测失败不影响主图 */ }

      } catch (err) {
        const d2 = (window as unknown as { __yin2dDebug?: Record<string, unknown> }).__yin2dDebug;
        if (d2) d2.ridgeValleyError = String(err).slice(0, 120);
      }
    })();
    return () => {
      disposed = true;
      try { if (layer && map) map.removeLayer(layer); } catch { /* 已移除 */ }
      try { if (layerDep && map) map.removeLayer(layerDep); } catch { /* 已移除 */ }
    };
  }, [mapReady, demData]);
  // ====== B5635：2D 补 5 项（形家 / 龙真伪 / 水文流向 / 风场 / 流动尾迹·静态示意） ======
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !mapReady) return;
    let disposed = false;
    const groups: Record<string, L.LayerGroup> = {};
    const DBG = (window as unknown as { __yin2dDebug?: Record<string, unknown> }).__yin2dDebug;
    const d5635: Record<string, unknown> = { stage: 'start' };
    if (DBG) (DBG as Record<string, unknown>).b5635 = d5635;

    const render = async () => {
      const L = await import('leaflet');
      if (disposed || !mapInstanceRef.current) return;
      const ensure = (name: string) => {
        let g = groups[name];
        if (!g) { g = L.layerGroup(); groups[name] = g; }
        try { g.clearLayers(); } catch { /* 忽略 */ }
        const hid = layersRef.current?.[name] === false;
        if (!hid && !map.hasLayer(g)) g.addTo(map);
        if (hid && map.hasLayer(g)) map.removeLayer(g);
        return g;
      };

      // ① 形家要素（球檐/蝉翼砂等）：圆环 + 名称（数据只给 lat/lng/radiusKm）
      {
        const g = ensure('形家');
        let n = 0;
        for (const el of xingjiaElements ?? []) {
          const geo = el?.geometry;
          if (!geo || !Number.isFinite(geo.lat) || !Number.isFinite(geo.lng)) continue;
          const rM = Number.isFinite(geo.radiusKm) && (geo.radiusKm as number) > 0 ? (geo.radiusKm as number) * 1000 : 300;
          L.circle([geo.lat, geo.lng], {
            radius: Math.min(3000, Math.max(30, rM)), color: '#a78bfa', weight: 1.2, opacity: 0.85,
            fillColor: '#a78bfa', fillOpacity: 0.12, interactive: true,
          }).addTo(g).bindPopup(`<b>形家要素</b><br>${el?.kind ?? '—'}${Number.isFinite(el?.score) ? `（${Math.round(el!.score!)} 分）` : ''}`);
          n += 1;
        }
        d5635.xingjia = n;
      }

      // ② 龙真伪：穴位旁徽标（此前只有 3D 有角标）
      {
        const g = ensure('龙真伪');
        const c = xuePoints?.[0]?.coordinates;
        if (c && dragonAuthenticity) {
          const color = dragonAuthenticity.verdict === '真' ? '#10b981' : dragonAuthenticity.verdict === '假' ? '#ef4444' : '#f59e0b';
          L.marker(c as L.LatLngExpression, {
            icon: L.divIcon({
              html: `<div class="fs-map-label" style="border-color:${color};color:${color}">龙真伪：${dragonAuthenticity.verdict}（${Math.round(dragonAuthenticity.confidence * 100)}%）</div>`,
              className: '', iconSize: [150, 20], iconAnchor: [75, 34],
            }),
            interactive: true,
          }).addTo(g).bindPopup(`<b>龙真伪</b>：${dragonAuthenticity.verdict}（置信 ${Math.round(dragonAuthenticity.confidence * 100)}%）<br>${dragonAuthenticity.evidence ?? ''}`);
        }
      }

      // ③④ 水文流向 / 流动尾迹：DEM 现算 D8 流向（静态箭头；尾迹用同一流场做更稀疏的虚线）
      /**
       * B5635：TerrainMap 的 `demData` 是**二维数组**形态（`{data:number[][], bounds}`），
       * 而流向场要引擎的 `DEMGrid`（`{width,height,data:Float32Array,bbox,resolution}`）——这里做一次显式转换，
       * 不猜字段（此前按引擎形态写，tsc 直接报 width 不存在）。
       */
      const demRaw = demData;
      const demH = demRaw?.data?.length ?? 0;
      const demW = demRaw?.data?.[0]?.length ?? 0;
      if (demRaw && demW > 1 && demH > 1) {
        try {
          const { computeFlowDirectionField, D8_BEARING } = await import('../../engine/fengshui/yin/hydrology_flow');
          if (disposed) return;
          const west = demRaw.bounds[0][1], south = demRaw.bounds[0][0];
          const east = demRaw.bounds[1][1], north = demRaw.bounds[1][0];
          const spanM = Math.max((east - west) * 111320 * Math.cos(((south + north) / 2) * Math.PI / 180), (north - south) * 111320);
          const resM = Math.max(1, spanM / Math.max(demW - 1, 1));
          const flat = new Float32Array(demW * demH);
          for (let r = 0; r < demH; r++) for (let c2 = 0; c2 < demW; c2++) flat[r * demW + c2] = Number(demRaw.data[r]?.[c2]) || 0;
          const dem = { width: demW, height: demH, data: flat, bbox: [west, south, east, north] as [number, number, number, number], resolution: resM };
          const field = computeFlowDirectionField(dem as never);
          const step = Math.max(4, Math.round(Math.min(demW, demH) / 28));   // 约 28×28 个箭头
          const gWater = ensure('水文流向');
          const gTrail = ensure('流动尾迹');
          let arrows = 0, trails = 0;
          for (let r = step; r < demH - step; r += step) {
            for (let cIdx = step; cIdx < demW - step; cIdx += step) {
              const d = field.dir[r * dem.width + cIdx];
              if (!Number.isFinite(d) || d < 0) continue;
              const lat = north - (r / (demH - 1)) * (north - south);
              const lng = west + (cIdx / (demW - 1)) * (east - west);
              const bearing = D8_BEARING[d] ?? 0;
              // 箭头长度按格距的 2 倍（视觉可读，不表示真实距离）
              const cellM = Math.max(30, (dem as unknown as { resolution?: number }).resolution ?? 30) * 2;
              const dLat = (cellM * Math.cos((bearing * Math.PI) / 180)) / 111320;
              const dLng = (cellM * Math.sin((bearing * Math.PI) / 180)) / (111320 * Math.cos((lat * Math.PI) / 180));
              L.polyline([[lat, lng], [lat + dLat, lng + dLng]], { color: '#38bdf8', weight: 1, opacity: 0.65, interactive: false }).addTo(gWater);
              arrows += 1;
              if ((arrows % 4) === 0) {   // 尾迹：每 4 个取 1，虚线 + 更长
                L.polyline([[lat, lng], [lat + dLat * 2.2, lng + dLng * 2.2]], { color: '#a5f3fc', weight: 1, opacity: 0.5, dashArray: '4,3', interactive: false }).addTo(gTrail);
                trails += 1;
              }
            }
          }
          d5635.hydrologyArrows2d = arrows;
          d5635.flowTrails2d = trails;
        } catch (e) {
          d5635.flowError = String((e as Error)?.message ?? e).slice(0, 120);
        }
      }

      // ⑤ 风场：统一风向 × 逐格速度倍率（静态箭头，长度=倍率）
      if (windField && Number.isFinite(windField.windDirDeg)) {
        const g = ensure('风场');
        const west = demRaw?.bounds[0][1] ?? 0, south = demRaw?.bounds[0][0] ?? 0;
        const east = demRaw?.bounds[1][1] ?? 0, north = demRaw?.bounds[1][0] ?? 0;
        const w = windField.width ?? demW;
        const h = windField.height ?? demH;
        if (w > 1 && h > 1) {
          const step = Math.max(4, Math.round(Math.min(w, h) / 24));
          const bearing = windField.windDirDeg + 180;   // 风吹来 ⇒ 箭头指向去向
          let n = 0;
          for (let r = step; r < h - step; r += step) {
            for (let cIdx = step; cIdx < w - step; cIdx += step) {
              const mul = Number(windField.speedRatio?.[r * w + cIdx]) || 1;
              const lat = north - (r / (h - 1)) * (north - south);
              const lng = west + (cIdx / (w - 1)) * (east - west);
              const len = 60 * Math.max(0.4, Math.min(2.5, mul));
              const dLat = (len * Math.cos((bearing * Math.PI) / 180)) / 111320;
              const dLng = (len * Math.sin((bearing * Math.PI) / 180)) / (111320 * Math.cos((lat * Math.PI) / 180));
              L.polyline([[lat, lng], [lat + dLat, lng + dLng]], { color: '#7dd3fc', weight: 1, opacity: 0.55, interactive: false }).addTo(g);
              n += 1;
            }
          }
          d5635.windArrows2d = n;
        }
      }
    };
    render().catch((e) => { d5635.error = String((e as Error)?.message ?? e).slice(0, 160); });
    return () => {
      disposed = true;
      for (const g of Object.values(groups)) { try { map.removeLayer(g); } catch { /* 已移除 */ } }
    };
  }, [mapReady, demData, xingjiaElements, dragonAuthenticity, windField]);

  // ====== V1.3 穴位吉凶热区叠加（E1.4 网格 → ImageOverlay 色带） ======
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !mapReady) return;
    let disposed = false;
    const render = async () => {
      const L = await import('leaflet');
      if (disposed || !mapInstanceRef.current) return;
      if (heatmapOverlayRef.current) {
        map.removeLayer(heatmapOverlayRef.current);
        heatmapOverlayRef.current = null;
      }
      if (!xueHeatmap || xueHeatmap.validCount <= 0) return;
      const { renderHeatmapLeaflet } = await import('./heatmap_overlay');
      if (disposed || !mapInstanceRef.current) return;
      const overlay = renderHeatmapLeaflet(L, xueHeatmap);
      if (overlay) heatmapOverlayRef.current = overlay.addTo(map);
    };
    render();
    return () => {
      disposed = true;
      if (heatmapOverlayRef.current) {
        map.removeLayer(heatmapOverlayRef.current);
        heatmapOverlayRef.current = null;
      }
    };
  }, [mapReady, xueHeatmap]);

  // ====== M3-T3.2 卫星指数叠加（spec §6.1：NDWI 栅格 → ImageOverlay 色带，复用热区模式） ======
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !mapReady) return;
    let disposed = false;
    const render = async () => {
      const L = await import('leaflet');
      if (disposed || !mapInstanceRef.current) return;
      if (satelliteOverlayRef.current) {
        map.removeLayer(satelliteOverlayRef.current);
        satelliteOverlayRef.current = null;
      }
      if (!satelliteIndex || satelliteIndex.validCount <= 0) return;
      const { renderSatelliteLeaflet } = await import('./heatmap_overlay');
      if (disposed || !mapInstanceRef.current) return;
      const overlay = renderSatelliteLeaflet(L, satelliteIndex);
      if (overlay) satelliteOverlayRef.current = overlay.addTo(map);
    };
    render();
    return () => {
      disposed = true;
      if (satelliteOverlayRef.current) {
        map.removeLayer(satelliteOverlayRef.current);
        satelliteOverlayRef.current = null;
      }
    };
  }, [mapReady, satelliteIndex]);

  useEffect(() => {
    if (!mapInstanceRef.current) return;
    mapInstanceRef.current.setView(center, zoom);
  }, [center[0], center[1], zoom]);

  // ====== 测量工具 ======
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || measureMode === 'off') return;
    let cancelled = false;
    let measureGroup: any = null;
    const pts: any[] = [];

    (async () => {
      const L = await import('leaflet');
      if (cancelled) return;
      // Clean up previous measurement layer
      if (measureLayerRef.current) { map.removeLayer(measureLayerRef.current); measureLayerRef.current = null; }
      measureGroup = L.layerGroup().addTo(map);
      measureLayerRef.current = measureGroup;

      const onClick = (e: any) => {
        const ll = e.latlng;
        pts.push(ll);
        L.circleMarker(ll, { radius: 4, color: '#fbbf24', fillColor: '#fbbf24', fillOpacity: 1, weight: 0 }).addTo(measureGroup);

        if (measureMode === 'distance' && pts.length >= 2) {
          const prev = pts[pts.length - 2];
          const curr = pts[pts.length - 1];
          const dist = prev.distanceTo(curr);
          L.polyline([prev, curr], { color: '#fbbf24', weight: 2, dashArray: '6,4' }).addTo(measureGroup);
          const mid = L.latLng((prev.lat + curr.lat) / 2, (prev.lng + curr.lng) / 2);
          const label = dist >= 1000 ? `${(dist / 1000).toFixed(2)} km` : `${Math.round(dist)} m`;
          L.marker(mid, { icon: L.divIcon({ html: `<div class="fs-measure-label">${label}</div>`, className: '', iconSize: [80, 20], iconAnchor: [40, 10] }), interactive: false }).addTo(measureGroup);
          let total = 0;
          for (let i = 1; i < pts.length; i++) total += pts[i - 1].distanceTo(pts[i]);
          const totalLabel = total >= 1000 ? `${(total / 1000).toFixed(2)} km` : `${Math.round(total)} m`;
          setMeasureResults([{ latlng: [ll.lat, ll.lng], label: totalLabel }]);
        } else if (measureMode === 'area' && pts.length >= 3) {
          measureGroup.eachLayer((ly: any) => { if (ly.getLatLngs) measureGroup.removeLayer(ly); });
          L.polygon(pts, { color: '#fbbf24', fillColor: '#fbbf24', fillOpacity: 0.15, weight: 2, dashArray: '6,4' }).addTo(measureGroup);
          let area = 0;
          for (let i = 0; i < pts.length; i++) {
            const j = (i + 1) % pts.length;
            const latI = pts[i].lat * Math.PI / 180;
            const latJ = pts[j].lat * Math.PI / 180;
            const lngI = pts[i].lng * Math.PI / 180;
            const lngJ = pts[j].lng * Math.PI / 180;
            area += (lngJ - lngI) * (2 + Math.sin(latI) + Math.sin(latJ));
          }
          area = Math.abs(area * 6378137 * 6378137 / 2);
          const mu = area / 666.67;
          const label = area >= 10000 ? `${(area / 10000).toFixed(2)} 公顷 (${mu.toFixed(1)} 亩)` : `${Math.round(area)} m² (${mu.toFixed(2)} 亩)`;
          setMeasureResults([{ latlng: [ll.lat, ll.lng], label }]);
        } else if (measureMode === 'angle' && pts.length >= 3) {
          measureGroup.eachLayer((ly: any) => { if (ly.getLatLngs) measureGroup.removeLayer(ly); });
          const last3 = pts.slice(-3);
          L.polyline(last3, { color: '#fbbf24', weight: 2, dashArray: '6,4' }).addTo(measureGroup);
          const a = last3[0], b = last3[1], c = last3[2];
          const ba = Math.atan2(a.lng - b.lng, a.lat - b.lat);
          const bc = Math.atan2(c.lng - b.lng, c.lat - b.lat);
          let angle = Math.abs((ba - bc) * 180 / Math.PI);
          if (angle > 180) angle = 360 - angle;
          L.marker(b, { icon: L.divIcon({ html: `<div class="fs-measure-label">${angle.toFixed(1)}°</div>`, className: '', iconSize: [60, 20], iconAnchor: [30, 10] }), interactive: false }).addTo(measureGroup);
          setMeasureResults([{ latlng: [ll.lat, ll.lng], label: `${angle.toFixed(1)}°` }]);
        } else {
          setMeasureResults([{ latlng: [ll.lat, ll.lng] }]);
        }
      };

      map.on('click', onClick);
      map.getContainer().style.cursor = 'crosshair';
    })();

    return () => {
      cancelled = true;
      if (mapInstanceRef.current) {
        mapInstanceRef.current.getContainer().style.cursor = '';
      }
      if (measureLayerRef.current && mapInstanceRef.current) {
        mapInstanceRef.current.removeLayer(measureLayerRef.current);
        measureLayerRef.current = null;
      }
    };
  }, [measureMode]);

  // ====== 比例尺更新 ======
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !mapReady) return;
    const updateScale = () => {
      const z = map.getZoom();
      const metersPerPixel = 156543.03392 * Math.cos(map.getCenter().lat * Math.PI / 180) / Math.pow(2, z);
      const targetWidth = 100; // px
      const meters = metersPerPixel * targetWidth;
      // Round to nice numbers
      const niceMeters = meters < 50 ? Math.round(meters / 10) * 10 : meters < 500 ? Math.round(meters / 50) * 50 : Math.round(meters / 100) * 100;
      const pxWidth = niceMeters / metersPerPixel;
      const label = niceMeters >= 1000 ? `${(niceMeters / 1000).toFixed(0)} km` : `${niceMeters} m`;
      setScaleBarInfo({ width: Math.max(40, pxWidth), label });
    };
    updateScale();
    map.on('zoomend moveend', updateScale);
    return () => { map.off('zoomend moveend', updateScale); };
  }, [mapReady]);

  // ====== 图层不透明度应用 ======
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    const groups = layerGroupsRef.current;
    Object.entries(layerOpacities).forEach(([name, opacity]) => {
      const group = groups[name];
      if (!group) return;
      group.eachLayer((layer: any) => {
        if (layer.setStyle) {
          layer.setStyle({ opacity: opacity / 100, fillOpacity: opacity / 100 });
        }
        if (layer.setOpacity) layer.setOpacity(opacity / 100);
        // For divIcon markers
        const el = layer.getElement?.();
        if (el) el.style.opacity = `${opacity / 100}`;
      });
    });
  }, [layerOpacities]);

  // ====== 截图导出（X.1：高清合成热区/矢量层/图例，失败回退简版） ======
  const handleScreenshot = React.useCallback(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    const container = map.getContainer();
    // 旧版简版截图（仅瓦片+标记文本）作为回退
    const fallback = () => {
      const canvas = document.createElement('canvas');
      const rect = container.getBoundingClientRect();
      canvas.width = rect.width;
      canvas.height = rect.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = '#0a0a1a';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      container.querySelectorAll('img.leaflet-tile').forEach((img: Element) => {
        const imgEl = img as HTMLImageElement;
        const imgRect = imgEl.getBoundingClientRect();
        try {
          ctx.drawImage(imgEl, imgRect.left - rect.left, imgRect.top - rect.top, imgRect.width, imgRect.height);
        } catch { /* cross-origin tiles may fail */ }
      });
      // W11：合成 marker 文本标签，避免回退图丢失全部标注信息
      ctx.font = '11px sans-serif';
      container.querySelectorAll('.leaflet-marker-icon').forEach((el: Element) => {
        const text = (el.textContent || '').trim();
        if (!text) return;
        const mRect = el.getBoundingClientRect();
        const x = mRect.left - rect.left;
        const y = mRect.top - rect.top + 10;
        ctx.strokeStyle = 'rgba(0,0,0,0.85)';
        ctx.lineWidth = 3;
        ctx.strokeText(text.slice(0, 12), x, y);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(text.slice(0, 12), x, y);
      });
      const link = document.createElement('a');
      link.download = `fengshui-map-${Date.now()}.png`;
      // W11：跨域瓦片污染画布时 toDataURL 会抛 SecurityError，包裹并提示而非静默崩溃
      try {
        link.href = canvas.toDataURL('image/png');
      } catch {
        alert('截图导出失败：地图瓦片跨域限制导致画布无法导出，请稍后重试');
        return;
      }
      link.click();
    };
    Promise.all([import('../../utils/map_png_export'), import('./LegendPanel')])
      .then(async ([{ exportLeafletMapPng }, { FENGSHUI_LEGEND_ITEMS, YIN2D_LEGEND_ITEMS }]) => {
        // B4675：导出图例也要含 2D 新增层（脊/谷/洼地/桥梁），否则导出的图上"有颜色没说明"
        const legend = Object.entries({ ...FENGSHUI_LEGEND_ITEMS, ...YIN2D_LEGEND_ITEMS }).map(([label, color]) => ({ label, color }));
        const ok = await exportLeafletMapPng(container, { scale: 2, legend, title: '风水地形分析图' });
        if (!ok) fallback();
      })
      .catch(fallback);
  }, []);

  // ====== 罗盘层详情切换 ======
  const handleLuopanLayerClick = React.useCallback((layerName: string) => {
    setLuopanDetailLayer(prev => prev === layerName ? null : layerName);
  }, []);

  // ====== 全部显示/隐藏 ======
  const handleShowAllLayers = React.useCallback((show: boolean) => {
    LAYER_CONFIGS.forEach(cfg => onToggleLayer?.(cfg.key, show));
    if (viewMode === 'enhanced') {
      onToggleLayer?.('等高线', show);
      onToggleLayer?.('山体阴影', show);
    }
  }, [onToggleLayer, viewMode]);

  const containerStyle: React.CSSProperties = { position: 'relative', width, height, minHeight: 300 };

  return (
    <div style={containerStyle}>
      <div
        ref={mapRef}
        style={{ width: '100%', height: '100%', minHeight: 300, background: 'var(--bg-inset, #0a0a1a)', borderRadius: 8, position: 'relative', zIndex: 1 }}
      />
      {/* 等高线叠加：增强模式专属（等高线密集，默认不叠卫星图） */}
      {viewMode === 'enhanced' && mapReady && demData && layers?.['等高线'] !== false && (
        <ContourLines demGrid={demData.data} bounds={demData.bounds} interval={autoContourInterval(demData)} map={mapInstanceRef.current} />
      )}
      {/* V8 置信度角标：合成/降级 DEM 时地图角标（诚实性：警示数据精度限制） */}
      {mapReady && (demData as any)?.metadata?.synthetic && (
        <div className="fs-confidence-badge-synthetic">⚠ 低置信 · 合成地形（非真实测绘）</div>
      )}
      {mapReady && (demData as any)?.metadata?.degraded && !(demData as any)?.metadata?.synthetic && (
        <div className="fs-confidence-badge-degraded">⚠ 低精度 · 地形数据降级</div>
      )}
      {/* 山体阴影叠加：所有视图模式默认开启（V1 可视化提升——卫星/街道底图叠加山影，山形立体可辨；图层开关可关；透明度 0.3 防压暗底图细节） */}
      {mapReady && demData && layers?.['山体阴影'] !== false && (
        <HillshadeOverlay demGrid={demData.data} bounds={demData.bounds} map={mapInstanceRef.current} opacity={0.3} />
      )}

      {/* 测量工具栏（外环境标注等附加内容经 toolbarExtra 内联合并到同一行） */}
      <div className="fs-toolbar">
        {toolbarExtra && (
          <>
            {toolbarExtra}
            <div className="w-px h-5 bg-slate-600 mx-1 self-center" />
          </>
        )}
        <button className={`fs-toolbar-btn${measureMode === 'distance' ? ' active' : ''}`} onClick={() => { setMeasureMode(measureMode === 'distance' ? 'off' : 'distance'); setMeasureResults([]); }}>
          📏 距离
        </button>
        <button className={`fs-toolbar-btn${measureMode === 'area' ? ' active' : ''}`} onClick={() => { setMeasureMode(measureMode === 'area' ? 'off' : 'area'); setMeasureResults([]); }}>
          ⬡ 面积
        </button>
        <button className={`fs-toolbar-btn${measureMode === 'angle' ? ' active' : ''}`} onClick={() => { setMeasureMode(measureMode === 'angle' ? 'off' : 'angle'); setMeasureResults([]); }}>
          📐 角度
        </button>
        {measureMode !== 'off' && (
          <button className="fs-toolbar-btn" onClick={() => { setMeasureMode('off'); setMeasureResults([]); if (measureLayerRef.current && mapInstanceRef.current) { mapInstanceRef.current.removeLayer(measureLayerRef.current); measureLayerRef.current = null; } }}>
            ✕ 清除
          </button>
        )}
        <button className="fs-toolbar-btn" onClick={handleScreenshot} title="截图导出">
          📷 截图
        </button>
        <button className="fs-toolbar-btn" onClick={() => setLuopanDetailLayer(luopanDetailLayer ? null : '24mountains')} title="罗盘详情">
          🧭 罗盘
        </button>
      </div>

      {/* 测量结果 */}
      {measureMode !== 'off' && measureResults.length > 0 && (
        <div style={{ position: 'absolute', bottom: 80, left: '50%', transform: 'translateX(-50%)', zIndex: 1000, background: 'rgba(10,10,30,0.9)', backdropFilter: 'blur(6px)', border: '1px solid rgba(217,119,6,0.4)', borderRadius: 6, padding: '4px 12px', color: '#fbbf24', fontSize: 12, fontWeight: 'bold', whiteSpace: 'nowrap' }}>
          {measureMode === 'distance' && `📏 距离: ${measureResults[measureResults.length - 1]?.label || '点击两点'}`}
          {measureMode === 'area' && `⬡ 面积: ${measureResults[measureResults.length - 1]?.label || '点击3点以上'}`}
          {measureMode === 'angle' && `📐 角度: ${measureResults[measureResults.length - 1]?.label || '点击3点'}`}
        </div>
      )}

      {/* 图层控制面板（阴宅模式由左侧工具栏接管，showLayerPanel=false 时整块隐藏） */}
      {showLayerPanel && (
      <div className="fs-layer-control">
        <div className="fs-layer-control-header" onClick={() => setLayerPanelExpanded(!layerPanelExpanded)}>
          <span style={{ fontWeight: 'bold', fontSize: 12, color: '#e2e8f0' }}>🗺️ 图层控制</span>
          <span style={{ fontSize: 10, color: '#94a3b8' }}>{layerPanelExpanded ? '▼' : '▶'}</span>
        </div>
        {layerPanelExpanded && (
          <>
            {LAYER_GROUPS_ORDER.map(groupName => (
              <div key={groupName}>
                <div className="fs-layer-group-title">{groupName}</div>
                {LAYER_CONFIGS.filter(c => c.group === groupName).map(cfg => {
                  const isVisible = layers?.[cfg.key] !== false;
                  const opacity = layerOpacities[cfg.key] ?? 100;
                  return (
                    <div key={cfg.key} className="fs-layer-item">
                      <input type="checkbox" checked={isVisible} onChange={(e) => onToggleLayer?.(cfg.key, e.target.checked)} />
                      <span className="layer-icon">{cfg.icon}</span>
                      <span className="layer-name">{cfg.key}</span>
                      {zoomHintFor(cfg.key) && (
                        <span
                          className="fs-layer-zoom-hint"
                          style={{ fontSize: 9, color: '#64748b', marginLeft: 2 }}
                          title={`缩放到 ${zoomHintFor(cfg.key).slice(2)} 级以上才显示（防遮挡）`}
                          data-testid={`zoom-hint-${cfg.key}`}
                        >{zoomHintFor(cfg.key)}</span>
                      )}
                      <input
                        type="range" min={0} max={100} value={opacity}
                        className="fs-layer-opacity"
                        onChange={(e) => setLayerOpacities(prev => ({ ...prev, [cfg.key]: Number(e.target.value) }))}
                        title={`不透明度: ${opacity}%`}
                      />
                    </div>
                  );
                })}
              </div>
            ))}
            <div className="fs-layer-group-title">增强层</div>
            <div className="fs-layer-item">
              <input type="checkbox" checked={layers?.['等高线'] !== false} onChange={(e) => onToggleLayer?.('等高线', e.target.checked)} disabled={viewMode !== 'enhanced'} />
              <span className="layer-icon">〰</span>
              <span className="layer-name">等高线{viewMode !== 'enhanced' ? '（增强模式）' : ''}</span>
            </div>
            <div className="fs-layer-item">
              <input type="checkbox" checked={layers?.['山体阴影'] !== false} onChange={(e) => onToggleLayer?.('山体阴影', e.target.checked)} />
              <span className="layer-icon">◐</span>
              <span className="layer-name">山体阴影</span>
            </div>
            <div className="fs-layer-btn-row">
              <button className="fs-layer-btn" onClick={() => handleShowAllLayers(true)}>全部显示</button>
              <button className="fs-layer-btn" onClick={() => handleShowAllLayers(false)}>全部隐藏</button>
            </div>
          </>
        )}
      </div>
      )}

      {/* 指北针 */}
      <div className="fs-compass">
        <svg width="48" height="48" viewBox="0 0 48 48">
          <circle cx="24" cy="24" r="22" fill="rgba(10,10,30,0.8)" stroke="rgba(100,100,160,0.5)" strokeWidth="1" />
          <polygon points="24,4 28,20 24,16 20,20" fill="#ff4444" opacity="0.9" />
          <polygon points="24,44 28,28 24,32 20,28" fill="#4488ff" opacity="0.7" />
          <text x="24" y="12" textAnchor="middle" fill="#ff6666" fontSize="8" fontWeight="bold">N</text>
          <text x="24" y="42" textAnchor="middle" fill="#6688cc" fontSize="7">S</text>
        </svg>
      </div>

      {/* 比例尺 */}
      <div className="fs-scale-bar">
        <div style={{ color: '#94a3b8', fontSize: 9, marginBottom: 2 }}>{scaleBarInfo.label}</div>
        <div style={{ width: scaleBarInfo.width, height: 4, background: 'rgba(10,10,30,0.7)', border: '1px solid rgba(148,163,184,0.5)', borderRadius: 2, position: 'relative' }}>
          <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: '50%', background: 'rgba(148,163,184,0.6)' }} />
        </div>
      </div>

      {/* 罗盘层详情面板 */}
      {luopanDetailLayer && (
        <div className="fs-luopan-detail">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <h4 style={{ margin: 0 }}>🧭 罗盘详情</h4>
            <button onClick={() => setLuopanDetailLayer(null)} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', fontSize: 14 }}>✕</button>
          </div>
          {/* 层选择按钮 */}
          <div style={{ display: 'flex', gap: 4, marginBottom: 8, flexWrap: 'wrap' }}>
            {['24mountains', 'fenjin120', 'dragon72', 'mansions28'].map(layerKey => (
              <button key={layerKey}
                onClick={() => setLuopanDetailLayer(layerKey)}
                style={{
                  padding: '2px 8px', fontSize: 10, borderRadius: 4, cursor: 'pointer',
                  background: luopanDetailLayer === layerKey ? 'rgba(217,119,6,0.2)' : 'rgba(255,255,255,0.06)',
                  border: `1px solid ${luopanDetailLayer === layerKey ? 'rgba(217,119,6,0.5)' : 'rgba(80,80,140,0.3)'}`,
                  color: luopanDetailLayer === layerKey ? '#fbbf24' : '#94a3b8',
                }}
              >
                {layerKey === '24mountains' ? '二十四山' : layerKey === 'fenjin120' ? '120分金' : layerKey === 'dragon72' ? '72龙穿山' : '二十八宿'}
              </button>
            ))}
          </div>
          {/* 二十四山详情 */}
          {luopanDetailLayer === '24mountains' && (
            <table>
              <thead><tr><th>山</th><th>角度</th><th>阴阳</th><th>五行</th><th>三元龙</th></tr></thead>
              <tbody>
                {Object.entries(MOUNTAIN_DETAILS).map(([name, info]) => (
                  <tr key={name} style={facing !== undefined && Math.abs((MOUNTAIN_ANGLES[name] ?? 0) - facing) < 8 ? { background: 'rgba(217,119,6,0.15)' } : {}}>
                    <td style={{ fontWeight: 'bold', color: info.wuxing === '金' ? '#FFD700' : info.wuxing === '木' ? '#4CAF50' : info.wuxing === '水' ? '#2196F3' : info.wuxing === '火' ? '#F44336' : '#9E9E9E' }}>{name}</td>
                    <td>{MOUNTAIN_ANGLES[name] ?? '-'}°</td>
                    <td>{info.yinyang}</td>
                    <td>{info.wuxing}</td>
                    <td>{info.yuanlong}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {/* 120分金详情 */}
          {luopanDetailLayer === 'fenjin120' && (
            <div style={{ maxHeight: 300, overflowY: 'auto' }}>
              <table>
                <thead><tr><th>#</th><th>度数</th><th>干支</th><th>纳音</th><th>吉凶</th></tr></thead>
                <tbody>
                  {build120FenjinData().slice(0, 60).map(fj => (
                    <tr key={fj.index} style={fj.luck.includes('吉') ? { color: '#4CAF50' } : { color: '#F44336' }}>
                      <td>{fj.index}</td>
                      <td style={{ fontSize: 9 }}>{fj.degree}</td>
                      <td style={{ fontWeight: 'bold' }}>{fj.ganzhi}</td>
                      <td>{fj.nayin}</td>
                      <td>{fj.luck}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div style={{ fontSize: 9, color: '#64748b', marginTop: 4 }}>显示前60个分金，共120个</div>
            </div>
          )}
          {/* 72龙穿山详情（数据源：luopan_engine.populateRing72，甲子循环60龙+孤虚空亡） */}
          {luopanDetailLayer === 'dragon72' && (
            <div style={{ maxHeight: 300, overflowY: 'auto' }}>
              <table>
                <thead><tr><th>#</th><th>龙名</th><th>纳音</th><th>八宫</th><th>吉凶</th></tr></thead>
                <tbody>
                  {RING72_ENTRIES.map(d => {
                    const kongwang = d.isDaKongWang || d.isZhengKongWang;
                    // B5082：`score === null` = 未判定（纳音/宫五行解析不出）——**不许**渲染成「平(70)」这种具体结论
                    const s = d.score;
                    const luck = d.isDaKongWang ? '大空亡(凶)' : d.isZhengKongWang ? '正空亡(凶)'
                      : s == null ? '未判定（五行未解析）'
                      : s >= 80 ? `旺(${s})` : s >= 60 ? `平(${s})` : `弱(${s})`;
                    return (
                      <tr key={d.position} style={kongwang ? { color: '#F44336' } : s != null && s >= 80 ? { color: '#4CAF50' } : { color: '#cbd5e1' }}>
                        <td>{d.position + 1}</td>
                        <td style={{ fontWeight: 'bold' }}>{d.name || `${d.tianGan}${d.diZhi}龙`}</td>
                        <td>{d.wuxing}</td>
                        <td>{d.palace ?? '-'}</td>
                        <td>{luck}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <div style={{ fontSize: 9, color: '#64748b', marginTop: 4 }}>每山3龙，共72位；空亡龙不可用，正龙得位力大</div>
            </div>
          )}
          {/* 二十八宿详情 */}
          {luopanDetailLayer === 'mansions28' && (
            <table>
              <thead><tr><th>序</th><th>宿名</th><th>方位</th></tr></thead>
              <tbody>
                {['斗','牛','女','虚','危','室','壁','奎','娄','胃','昴','毕','觜','参','井','鬼','柳','星','张','翼','轸','角','亢','氐','房','心','尾','箕'].map((name, i) => (
                  <tr key={name}>
                    <td>{i + 1}</td>
                    <td style={{ fontWeight: 'bold', color: '#d888d8' }}>{name}</td>
                    <td>{i < 7 ? '北' : i < 14 ? '西' : i < 21 ? '南' : '东'}方 ({(i * (360 / 28)).toFixed(1)}°)</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {mode !== 'yang' && <MapLegend />}
    </div>
  );
};

// ===== 图例面板 =====
function MapLegend() {
  /**
   * B5699（用户反馈：图例遮挡主地图）—— **默认收起**（原 B4769 首次访问自动展开 220px 面板，
   * 压住地图底部）；需要时点「▶ 图例」展开，内容原样保留。展开态加最大高度 + 滚动（长图例不溢出）。
   */
  const [expanded, setExpanded] = useState(false);
  return (
    <div style={{
      position: 'absolute', bottom: 12, left: '50%', transform: 'translateX(-50%)', zIndex: 1000,
      background: 'rgba(15,23,42,0.85)', backdropFilter: 'blur(8px)',
      borderRadius: 8, padding: '8px 12px', fontSize: 10, color: '#e2e8f0',
      maxWidth: 220,
    }}>
      <div onClick={() => setExpanded(!expanded)} data-testid="yin2d-legend-toggle" style={{ cursor: 'pointer', fontWeight: 'bold' }}>
        {expanded ? '▼ 收起图例' : '▶ 图例'}
      </div>
      {expanded && (
        <div data-testid="yin2d-legend" style={{ marginTop: 6, maxHeight: '42vh', overflowY: 'auto' }}>
          <div style={{ fontWeight: 'bold', marginBottom: 4 }}>龙脉</div>
          <div>━━ <span style={{ color: '#CC0000' }}>主龙</span> ━━ <span style={{ color: '#ff6b6b' }}>支龙</span> ┄┄ <span style={{ color: '#ff8a8a' }}>砂手</span></div>
          <div style={{ fontSize: 9, marginTop: 3 }}>
            <span style={{ color: '#ffd700', textShadow: '0 0 2px #000' }}>◆寻龙主线</span>（描边+流向箭头 ➤，太祖→穴）<br/>
            <span style={{ color: '#10b981' }}>龙势吉（生强顺旺平伏）</span> / <span style={{ color: '#ef4444' }}>龙势凶（死弱退衰逸懒惧）</span>
          </div>
          <div style={{ fontWeight: 'bold', margin: '6px 0 4px' }}>山体链</div>
          <div style={{ fontSize: 9 }}>
            <span style={{ color: '#8B0000' }}>◯祖山</span> → <span style={{ color: '#CC0000' }}>◯少祖</span> → <span style={{ color: '#FF6600' }}>◯父山</span><br/>
            → <span style={{ color: '#9C27B0' }}>◯乐山</span> → <span style={{ color: '#673AB7' }}>◯鬼山</span><br/>
            → <span style={{ color: '#333' }}>◯玄武</span> → <span style={{ color: '#FFD700' }}>★穴</span>
          </div>
          <div style={{ fontWeight: 'bold', margin: '6px 0 4px' }}>穴位</div>
          <div>★ <span style={{ color: '#FFD700' }}>90+分</span> ★ <span style={{ color: '#C0C0C0' }}>75-89</span> ● <span style={{ color: '#3b82f6' }}>60-74</span> ● <span style={{ color: '#F44336' }}>&lt;60</span></div>
          <div style={{ fontWeight: 'bold', margin: '6px 0 4px' }}>砂手</div>
          <div><span style={{ color: '#00CED1' }}>⌒ 青龙弧线</span> <span style={{ color: '#C0C0C0' }}>⌒ 白虎弧线</span></div>
          <div style={{ fontSize: 9 }}>
            <span style={{ color: '#DEB887' }}>◯夹耳</span> <span style={{ color: '#FF8C00' }}>⌒牛角砂</span> <span style={{ color: '#FFD700' }}>★曜</span> <span style={{ color: '#D2B48C' }}>·余气</span>
          </div>
          <div style={{ fontWeight: 'bold', margin: '6px 0 4px' }}>水法</div>
          <div>━ <span style={{ color: '#00CED1' }}>来水</span> ━━ <span style={{ color: '#0066FF' }}>去水</span> ━━ <span style={{ color: '#00BFFF' }}>元辰水</span></div>
          <div>━━ <span style={{ color: '#0099ee' }}>OSM水系（河/湖/溪，蓝色宽带）</span></div>
          <div style={{ fontWeight: 'bold', margin: '6px 0 4px' }}>官鬼禽曜</div>
          <div style={{ fontSize: 9 }}>
            <span style={{ color: '#FFB6C1' }}>●官星</span> <span style={{ color: '#C71585' }}>●鬼星</span> <span style={{ color: '#20B2AA' }}>●禽星</span> <span style={{ color: '#FF69B4' }}>●曜星</span>
          </div>
          <div style={{ fontWeight: 'bold', margin: '6px 0 4px' }}>星峰·龙格·三落</div>
          <div style={{ fontSize: 9 }}>
            <span style={{ color: '#22c55e' }}>□吉星徽章</span> <span style={{ color: '#ef4444' }}>□凶星徽章</span>（九星+五星色点）
          </div>
          <div style={{ fontSize: 9 }}>
            ┄<span style={{ color: '#22c55e' }}>梧桐</span> ┄<span style={{ color: '#ec4899' }}>芍药</span> ┄<span style={{ color: '#a16207' }}>蒹葭</span> ┄<span style={{ color: '#eab308' }}>杨柳</span>（龙格色带）
          </div>
          <div style={{ fontSize: 9 }}>
            ➤<span style={{ color: '#22c55e' }}>中落</span> ➤<span style={{ color: '#3b82f6' }}>左落</span> ➤<span style={{ color: '#f59e0b' }}>右落</span>
          </div>
          <div style={{ fontWeight: 'bold', margin: '6px 0 4px' }}>出脉·入首（R15-T1.4）</div>
          <div style={{ fontSize: 9 }}>
            <span style={{ color: '#9370DB' }}>△开帐两翼</span> <span style={{ color: '#9370DB' }}>➤出脉箭头</span>（中/左/右出）<br/>
            <span style={{ color: '#00FF00' }}>━直入</span> <span style={{ color: '#FFFF00' }}>━横入</span> <span style={{ color: '#FF8800' }}>━飞入</span> <span style={{ color: '#FF00FF' }}>━游入</span> <span style={{ color: '#FFD700' }}>━回入</span>
          </div>
          <div style={{ fontWeight: 'bold', margin: '6px 0 4px' }}>水口砂六类（R15-T1.6）</div>
          <div style={{ fontSize: 9 }}>
            <span style={{ color: '#00BFFF' }}>●罗星</span> <span style={{ color: '#87CEEB' }}>●罗城</span> <span style={{ color: '#4169E1' }}>●华表</span> <span style={{ color: '#000080' }}>●北辰</span> <span style={{ color: '#4682B4' }}>●捍门</span> <span style={{ color: '#5F9EA0' }}>●鱼袋</span>
          </div>
          <div style={{ fontWeight: 'bold', margin: '6px 0 4px' }}>明堂</div>
          <div><span style={{ color: '#FFD700' }}>○内明堂</span> <span style={{ color: '#DAA520' }}>○外明堂</span></div>
          {/* B4673：B4647/B4648/B4644 新加的三层此前**图例里没有**（颜色出现但没人知道是什么） */}
          <div style={{ fontWeight: 'bold', margin: '6px 0 4px' }}>地形骨架（DEM）</div>
          <div style={{ fontSize: 9 }}>
            <span style={{ color: '#f59e0b' }}>┄┄ 山脊骨架</span> <span style={{ color: '#22d3ee' }}>── 山谷骨架</span><br/>
            <span style={{ color: '#1d4ed8' }}>◍ 洼地积水</span>（深=淤积 ≥5m，中=≥3m，浅=其余）
          </div>
          <div style={{ fontWeight: 'bold', margin: '6px 0 4px' }}>其他</div>
          <div><span style={{ color: '#ff0000' }}>┄┄</span> 朝向线 <span style={{ color: '#888' }}>┄┄</span> 山脉走向</div>
          <div>━ <span style={{ color: '#4fc3f7' }}>河流</span> ◇ 水口 <span style={{ color: '#FF00FF' }}>✖</span> 过峡</div>
          <div><span style={{ color: '#67e8f9' }}>━ 桥梁</span>（截气/渡水跨断）</div>
          {/* B4716：把"新接进来的两个形法标记"写进图例（三件套最后一件） */}
          <div><span style={{ color: '#9370DB' }}>⌒ 开帐</span>（两翼展布；来源：面板 kaizhang 与引擎 curtainSpread 双源）</div>
          {/* B4736：占位标记（判据不成立/不适用）也要有图例，否则紫环灰环无人认识 */}
          <div><span style={{ color: '#b085f5' }}>◯ 罗城未合</span>（覆盖 &lt;270° 或四围无屏障；虚线仅标穴场）</div>
          <div><span style={{ color: '#9C27B0' }}>◯ 朝案未检出</span>（近案/中案/远朝 三档门限见弹窗）</div>
          <div><span style={{ color: '#94a3b8' }}>▭ 龙格未定</span> / <span style={{ color: '#9370DB' }}>出脉未检出</span>（枝脚不足 / 无开帐两翼）</div>
          <div><span style={{ color: '#C71585' }}>◯ 官鬼禽曜未检出</span> <span style={{ color: '#FFB6C1' }}>◯ 黄泉不适用</span>（8/24 山有黄泉位）</div>
          {/* B4771：九星水法八方位（辅星翻卦）——颜色与绘制侧同值 */}
          <div><span style={{ color: '#22c55e' }}>● 九星水法吉方</span> <span style={{ color: '#ef4444' }}>● 九星水法凶方</span>（坐山起辅弼翻卦，八方位各一星）</div>
          {/* B4772：随龙水/元辰水（此前是幽灵键，现由引擎产出） */}
          <div><span style={{ color: '#87CEEB' }}>┄┄ 随龙水</span>（走向与主脉平行且贴身） <span style={{ color: '#00BFFF' }}>━━ 元辰水</span>（发源近祖山 + 曲屈 + 水尾入堂）</div>
          <div style={{ fontSize: 9, color: '#94a3b8' }}>提示：部分图层在低倍率下按「防遮挡」隐藏，图层开关处标有 z≥N</div>
          {/* B4761：标签去重是默认开启的"看不见的规则"，必须在图例里说一句 */}
          <div style={{ fontSize: 9, color: '#94a3b8' }}>标签重叠时只显示优先项（穴/寻龙 &gt; 水法 &gt; 道路）；要看全部请在图层开关里关掉「标签去重」</div>
        </div>
      )}
    </div>
  );
}


/**
 * 龙脉要素标注（R15-T1.3 统一入口，替代原两处重复过峡标注，消除双实现漂移）：
 * - 过峡：zoom>=11 时标注（原门槛 15 低倍率不可见）；优先消费引擎 dragonFeatures.gorgeMorphs
 *   形态细分（蜂腰/鹤膝/串珠/崩洪/一般，各色徽章），缺省回退 terrain_map_helpers.detectGorges；
 * - 束气：标注 constriction 点 + 脱卸有效性（tuoxie.valid 绿✓/红✗，含距穴/高差依据）。
 */
function renderDragonAnnotations(
  L: any,
  layer: any,
  dragonVeins: DragonVein[],
  dragonFeatures: DragonVeinFeatures | undefined,
  xuePoints: XuePoint[],
  zoom: number,
  editMode?: boolean,
  onGorgeDrag?: (pos: [number, number]) => void,
): void {
  if (zoom < 11) return;
  const xue0 = xuePoints?.[0]?.coordinates;
  const MORPH_COLORS: Record<string, string> = {
    蜂腰: '#FF00FF',
    鹤膝: '#FF69B4',
    串珠: '#DDA0DD',
    崩洪: '#FF4500',
    一般: '#FF00FF',
  };
  // 1) 过峡：优先引擎形态细分（含 morph 分类与依据 desc），回退旧 detectGorges
  // M5 节点拖拽：editMode 时过峡 marker 可拖拽，dragend 写 override（重算评分由 manual_merge 确认后触发）
  // M4 几何升级：过峡点附加沿龙脉方向的短曲线（峡口走向一目了然，替代纯 ✕ 点）
  const mkGorgeMarker = (pos: [number, number], html: string, opts: Record<string, unknown> = {}, veinPath?: [number, number][]) => {
    // 方向短线：过峡点沿路径方向前后各 ~120m 的短段（仅在能推断方向时绘制）
    if (veinPath && veinPath.length >= 3) {
      let bestIdx = -1, bestD = Infinity;
      for (let i = 0; i < veinPath.length; i++) {
        const d = Math.abs(veinPath[i][0] - pos[0]) + Math.abs(veinPath[i][1] - pos[1]);
        if (d < bestD) { bestD = d; bestIdx = i; }
      }
      const prevP = veinPath[Math.max(0, bestIdx - 2)];
      const nextP = veinPath[Math.min(veinPath.length - 1, bestIdx + 2)];
      if (prevP && nextP) {
        // 以过峡点为轴心，向路径前后各伸 ~100m（简化：取前后点方向线性外推）
        const dirLat = (nextP[0] - prevP[0]);
        const dirLng = (nextP[1] - prevP[1]);
        const norm = Math.max(0.0001, Math.hypot(dirLat * 110540, dirLng * 111320));
        // 评审 S1：cos(lat) 退化防护——lat=±90° 时 cos→0 使 uLng 极大（可产生越界坐标），clamp 下限 0.01
        const cosLat = Math.max(0.01, Math.min(1, Math.cos(pos[0] * Math.PI / 180)));
        const halfM = 90; // 单向长度（米）
        const uLat = dirLat / norm, uLng = dirLng / (norm * cosLat);
        const p1: [number, number] = [pos[0] - uLat * halfM / 110540, pos[1] - uLng * halfM / 111320];
        const p2: [number, number] = [pos[0] + uLat * halfM / 110540, pos[1] + uLng * halfM / 111320];
        L.polyline([p1, p2] as any, { color: '#FF00FF', weight: 1.2, dashArray: '2,3', opacity: 0.55, interactive: false })
          .addTo(layer);
      }
    }
    const mk = L.marker(pos, { icon: L.divIcon({ html, className: '', iconSize: [16, 16], iconAnchor: [8, 8] }), draggable: !!editMode, ...opts });
    if (editMode && onGorgeDrag) {
      mk.on('dragend', (ev: any) => {
        const ll = ev.target.getLatLng();
        if (ll && Number.isFinite(ll.lat) && Number.isFinite(ll.lng)) onGorgeDrag([ll.lat, ll.lng]);
      });
    }
    return mk;
  };
  if (dragonFeatures?.gorgeMorphs?.length) {
    // 过峡数量收敛：仅展示距穴最近的 5 个（用户实机：全部过峡十几处+方向短线满屏混乱；
    // 过峡应与穴位关联展示，远离穴位的过渡点不占图面）
    const morphsSorted = [...dragonFeatures.gorgeMorphs]
      .filter(g => g && Array.isArray(g.pos))
      .sort((a, b) => approxDistM(xue0 ?? [0, 0], a.pos) - approxDistM(xue0 ?? [0, 0], b.pos))
      .slice(0, 5);
    morphsSorted.forEach((g, gi) => {
      const color = MORPH_COLORS[g.morph] ?? '#FF00FF';
      const dist = xue0 ? approxDistM(xue0, g.pos) : undefined;
      // B4817：只画最近 5 处 —— popup 里带总数（`共 13 处，最近 5 处`），用户才知道被收敛过
      const gorgeTotal = dragonFeatures.gorgeMorphs!.length;
      mkGorgeMarker(g.pos, `<div style="color:${color};font-size:16px;font-weight:bold;line-height:1;text-shadow:0 0 4px #000">✕</div>`, {}, undefined)
        .addTo(layer).bindPopup(detailPopupHTML({ name: `过峡·${g.morph}(${Math.round(g.elevDiff)}m，共 ${gorgeTotal} 处，最近 5 处)`, type: '过峡', distToXue: dist })
          + (g.desc ? `<div style="margin-top:4px;color:#888;font-size:11px">${g.desc}</div>` : ''));
      L.marker(g.pos, { icon: L.divIcon({ html: `<div style="font-size:9px;color:${color};text-shadow:0 0 3px #000;white-space:nowrap;pointer-events:none">${g.morph}(${Math.round(g.elevDiff)}m)</div>`, className: '', iconSize: [70, 14], iconAnchor: [35, -10] }), interactive: false }).addTo(layer);
    });
  } else {
    dragonVeins.forEach(vein => {
      // 优先消费引擎/前端过滤后的 gorges（M3 密度过滤驱动），无则回退本地检测
      const gorges = (Array.isArray((vein as any).gorges) && (vein as any).gorges.length > 0)
        ? ((vein as any).gorges as [number, number][]).map(g => ({ pos: g, elevDiff: 0 }))
        : detectGorges(vein.path);
      // 与穴位关联展示：主脉取距穴最近 3 个，支脉仅最近 1 个（用户诉求：过峡数量
      // 与识别到的穴位相关再展示——远离穴位的过渡点不占图面；此前每脉 3 个支脉仍爆炸）
      const maxPer = vein.level === 'main' ? 3 : 1;
      const gSorted = xue0
        ? [...gorges].sort((a, b) => approxDistM(xue0, a.pos) - approxDistM(xue0, b.pos)).slice(0, maxPer)
        : gorges.slice(0, maxPer);
      gSorted.forEach(g => {
        const dist = xue0 ? approxDistM(xue0, g.pos) : undefined;
        mkGorgeMarker(g.pos, `<div style="color:#FF00FF;font-size:16px;font-weight:bold;line-height:1;text-shadow:0 0 4px #000">✕</div>`, {}, vein.path)
          .addTo(layer).bindPopup(detailPopupHTML({ name: `过峡(高程差${Math.round(g.elevDiff)}m)`, type: '过峡', distToXue: dist }));
        L.marker(g.pos, { icon: L.divIcon({ html: `<div style="font-size:9px;color:#FF00FF;text-shadow:0 0 3px #000;white-space:nowrap;pointer-events:none">过峡(${Math.round(g.elevDiff)}m)</div>`, className: '', iconSize: [60, 14], iconAnchor: [30, -10] }), interactive: false }).addTo(layer);
      });
    });
  }
  // 2) 束气点 + 脱卸有效性（R15-T1.3）
  if (dragonFeatures?.constriction) {
    const c = dragonFeatures.constriction;
    const t = dragonFeatures.tuoxie;
    const color = t ? (t.valid ? '#00FF00' : '#FF0000') : '#FFFF00';
    const label = t
      ? `束气脱卸${t.valid ? '有效' : '无效'}(距穴${Math.round(t.distM)}m/高差${Math.round(t.dropM)}m)`
      : '束气';
    const dist = xue0 ? approxDistM(xue0, c) : undefined;
    L.marker(c, { icon: L.divIcon({ html: `<div style="color:${color};font-size:13px;font-weight:bold;line-height:1;text-shadow:0 0 4px #000">⫿</div>`, className: '', iconSize: [14, 14], iconAnchor: [7, 7] }) })
      .addTo(layer).bindPopup(detailPopupHTML({ name: label, type: '束气', distToXue: dist })
        + (t?.desc ? `<div style="margin-top:4px;color:#888;font-size:11px">${t.desc}</div>` : ''));
    L.marker(c, { icon: L.divIcon({ html: `<div style="font-size:9px;color:${color};text-shadow:0 0 3px #000;white-space:nowrap;pointer-events:none">${label}</div>`, className: '', iconSize: [170, 14], iconAnchor: [85, -10] }), interactive: false }).addTo(layer);
  }
}

/** 地形地图组件（SSR 安全封装） */
const LeafletMapMemo = React.memo(LeafletMap);

/**
 * B3290：人工地物 2D 图层绘制（塔类/铁路/高建筑）——抽取共用，主构建与增量路径复用同一实现。
 * 诚实化：高度一律标注来源（实测/推算/估值），未标注高度显示「高度未标注」。
 */
/**
 * B4687 —— OSM 水系 2D 绘制抽成函数（主 effect 与增量路径**共用**）。
 * 由来：`水系` 图层原先**只在主 effect 画**，而主 effect 的 deps 是 `[]`（拿到的是首帧 props）
 * ⇒ `osmWaterBodies` 后到时（OSM 常常几秒后才回来）**水系永远不出现**，而增量路径没有对应分支。
 */
/**
 * B4687 —— 寻穴范围圆抽成函数（主 effect 与增量路径共用）。
 * 由来：该层原先只在主 effect 画，而主 effect deps 为 `[]` ⇒ `searchRangeCircle` 后到时不显示、增量也没分支。
 */
function drawSearchRangeLayer(
  L: any,
  getGroup: (name: string) => any,
  searchRangeCircle: { centerLat: number; centerLng: number; radiusKm: number; mode: 'strict' | 'prefer' } | null | undefined,
): void {
  if (!searchRangeCircle || !(searchRangeCircle.radiusKm > 0)) return;
  const rangeLayer = getGroup('寻穴范围');
  L.circle([searchRangeCircle.centerLat, searchRangeCircle.centerLng], {
    radius: searchRangeCircle.radiusKm * 1000,
    color: searchRangeCircle.mode === 'prefer' ? '#38bdf8' : '#f59e0b',
    weight: 2,
    opacity: 0.9,
    dashArray: searchRangeCircle.mode === 'prefer' ? '8,6' : undefined,
    fillColor: searchRangeCircle.mode === 'prefer' ? '#38bdf8' : '#f59e0b',
    fillOpacity: 0.05,
    interactive: false,
  }).addTo(rangeLayer);
  L.marker([searchRangeCircle.centerLat, searchRangeCircle.centerLng], {
    icon: L.divIcon({
      html: `<div class="fs-map-label" style="border-color:${searchRangeCircle.mode === 'prefer' ? '#38bdf8' : '#f59e0b'};font-size:8px;padding:0 2px">◎ 寻穴范围 ${searchRangeCircle.radiusKm * 2}km（${searchRangeCircle.mode === 'prefer' ? '范围优先·可外扩' : '严格限定'}）</div>`,
      className: '', iconSize: [180, 14], iconAnchor: [90, -10],
    }),
    interactive: false,
  }).addTo(rangeLayer);
}

/**
 * B4750 —— **标签重叠压制**（"标注不清楚"的直接处置）
 *
 * 实测（秦始皇陵 z14）：81 个有语义标签、**826 对重叠**（来水×来水口、来水×🛣 道路…）。
 * 做法：按图层优先级贪心保留（穴位/寻龙 > 水法 > 罗城/朝案/龙格 > 水系 > 道路/塔类 > 标注），
 * 与已保留矩形相交的**隐藏**（`opacity:0`，不删对象 ⇒ 计数/拾取不变）；每次重算前先复位，
 * 缩放后自动重新分配。计数写进 `__yin2dDebug.labelCollision`。
 */
const LABEL_GROUP_PRIORITY: Record<string, number> = {
  寻龙: 110, 穴位: 100, 入首: 90, 星峰: 80, 三落: 80, 七要: 78, 出脉: 76, 龙格: 74,
  水口砂: 72, 官鬼禽曜: 70, 水法: 60, 罗城: 55, 朝案山: 54, 四象: 50, 明堂: 48,
  水系: 40, 龙脉: 38, 脊谷: 30, 洼地: 26, 桥梁: 24, 塔类: 22, 高建筑: 22, 道路: 20,
  铁路: 20, 河流: 18, 标注: 10,
};
function applyLabelCollision(map: any, refs: Record<string, any>): void {
  const __t0 = (typeof performance !== 'undefined' ? performance.now() : Date.now());
  try {
    /**
     * B4754 —— **"标注去重"可关**（默认开）。压制的目的是"看得清"，但也有人想看全（截图/核对）。
     * 关掉时只做复位，不隐藏任何标签。
     */
    const debugOn = (window as unknown as { __yin2dDebug?: Record<string, unknown> }).__yin2dDebug;
    const disabled = (refs?.__layers as Record<string, boolean> | undefined)?.['标注去重'] === false;
    const debug = (window as unknown as { __yin2dDebug?: Record<string, unknown> }).__yin2dDebug;
    const candidates: Array<{ left: number; top: number; right: number; bottom: number; priority: number; key: string; group: string; el: HTMLElement }> = [];
    for (const [name, g] of Object.entries(refs ?? {})) {
      if (!g || typeof g.eachLayer !== 'function' || !map?.hasLayer?.(g)) continue;
      /**
       * B4757b —— **同一组内也要分主次**：寻龙序列 8 个标签同优先级时互相压掉 5 个，
       * 其中「结穴/入首/过峡」是叙事主线。按关键字给微量加权（不改变组间顺序）。
       */
      const KEY_BOOST: Array<[RegExp, number]> = [
        [/结穴/, 6], [/入首/, 5], [/过峡/, 4], [/开帐/, 3], [/束气/, 2], [/祖/, 1],
        [/来水口|去水口/, 3], [/明堂/, 2], [/青龙|白虎|朱雀|玄武/, 2],
      ];
      let prio = LABEL_GROUP_PRIORITY[name] ?? 15;
      g.eachLayer((l: any) => {
        const el: HTMLElement | undefined = l?._icon;
        if (!el || !el.textContent) return;
        const txt = String(el.textContent).trim();
        if (!txt || txt.length > 40) return;
        if (((txt.match(/[一-龥A-Za-z0-9]/g) ?? []).length) < 2) return;  // 纯符号（➤ ◈）不算标签
        const r = el.getBoundingClientRect();
        if (!r || r.width < 6 || r.height < 6 || r.width > 320) return;
        const boost = KEY_BOOST.find(([re]) => re.test(txt))?.[1] ?? 0;
        candidates.push({ left: r.left, top: r.top, right: r.right, bottom: r.bottom, priority: prio + boost, key: txt.slice(0, 18), group: name, el });
      });
    }
    // 先复位（缩放/平移后重新分配）
    for (const c of candidates) c.el.style.opacity = '';
    if (disabled) {
      if (debugOn) debugOn.labelCollision = { labels: candidates.length, suppressed: 0, disabled: true };
      return;
    }
    /**
     * B4757d' —— 一开始让「寻龙」**完全不参与压制**，结果与穴位/罗城标签撞出 18 对重叠
     * （实测样本 `罗城未成×⑦结穴`、`#5 40分×①太祖`）。改为**纯优先级解决**：
     * 寻龙 110 > 穴位 100 —— 叙事优先，候选穴的"分数标签"让位（圆圈仍可点、弹窗仍在）。
     */
    const hidden = new Set(pickSuppressedLabels(candidates, 2));   // pad=2：允许 2px 内贴边
    for (let i = 0; i < candidates.length; i += 1) if (hidden.has(i)) candidates[i].el.style.opacity = '0';
    /**
     * B4757 —— **按组统计"被压掉了多少"**：只报总数时，无法回答"关键标签（穴位/寻龙/过峡）还在不在"。
     */
    const hiddenByGroup: Record<string, number> = {};
    const keptByGroup: Record<string, number> = {};
    for (let i = 0; i < candidates.length; i += 1) {
      const g = candidates[i].group ?? '?';
      if (hidden.has(i)) hiddenByGroup[g] = (hiddenByGroup[g] ?? 0) + 1;
      else keptByGroup[g] = (keptByGroup[g] ?? 0) + 1;
    }
    if (debug) {
      debug.labelCollision = {
        labels: candidates.length, suppressed: hidden.size, hiddenByGroup, keptByGroup,
        /** B4758：压制本身的耗时（每次重排都跑，必须量出来；>20ms 就该缓存矩形） */
        ms: +((typeof performance !== 'undefined' ? performance.now() : Date.now()) - __t0).toFixed(2),
        // B4757c：把具体名字也带上（只看组内数量无法判断"被压掉的是不是主线标签"）
        hiddenKeys: candidates.filter((_, i) => hidden.has(i)).map((c) => c.key).slice(0, 24), // trunc-ok: 自证计数（debug 诊断，非展示）
        keptKeys: candidates.filter((_, i) => !hidden.has(i)).map((c) => c.key).slice(0, 24), // trunc-ok: 自证计数（debug 诊断，非展示）
      };
    }
  } catch { /* 无 window / 组结构异常：不影响绘制 */ }
}

/**
 * B4688 —— 2D 自证面：**每个图层组有几个子项**（+ 桥梁输入数）。
 * 由来：B4684 排查"桥梁不画"时，唯一能看的是 DOM 遍历；而 B4357 的经验是
 * "层内为零"必须能一眼读到，否则每次都要写探针。这里在两条绘制路径结束时统一写入。
 */
function publish2dGroupCounts(refs: Record<string, any>): void {
  try {
    const w = window as unknown as { __yin2dDebug?: Record<string, unknown> };
    if (!w.__yin2dDebug) return;
    const counts: Record<string, number> = {};
    for (const [name, g] of Object.entries(refs ?? {})) {
      counts[name] = typeof g?.getLayers === 'function' ? g.getLayers().length : 0;
    }
    w.__yin2dDebug.groupCounts = counts;
    w.__yin2dDebug.groupsEmpty = Object.entries(counts).filter(([, n]) => n === 0).map(([k]) => k);
  } catch { /* 无 window / 组结构异常：不影响绘制 */ }
}

/**
 * B4693 —— 罗城绘制（主/增量共用）+ **未合说明**。
 *
 * 现场：判据要求覆盖 ≥270° 才判罗城，而实测山地只有 225°（武夷山）/255°（黄山）、
 * 平原 150°（秦始皇陵）⇒ 罗城图层长期静默为空，用户只能理解为"没画"。
 * 现在：覆盖 180–270° 时画一圈虚线轮廓并标注「罗城未合（覆盖 X°＜270°）」；<180° 仍不画。
 */
function drawLuoChengLayer(
  L: any,
  getGroup: (name: string) => any,
  dragonFeatures: { fortress?: [number, number][]; fortressCoverageDeg?: number; fortressOutline?: [number, number][] } | undefined,
  /** B4729：罗城未成时也要有可见图形（否则开关打开是空的，用户以为图层坏了） */
  xueCoord?: [number, number] | null,
): void {
  const layer = getGroup('罗城');
  const f = dragonFeatures;
  // B4693c：打点——"没画"到底是没数据、还是判据没过、还是进了分支却没落图形，必须能分开
  try {
    const w = window as unknown as { __yin2dDebug?: Record<string, unknown> };
    if (w.__yin2dDebug) {
      w.__yin2dDebug.luoChengInput = {
        fortressLen: Array.isArray(f?.fortress) ? f.fortress.length : -1,
        outlineLen: Array.isArray(f?.fortressOutline) ? f.fortressOutline.length : -1,
        coverage: Number(f?.fortressCoverageDeg ?? -1),
      };
    }
  } catch { /* 无 window */ }
  if (Array.isArray(f?.fortress) && f.fortress.length > 5) {
    L.polygon(f.fortress as L.LatLngExpression[], {
      color: '#9900ff', weight: 2, dashArray: '5,5', fillOpacity: 0.06, opacity: 0.7,
    }).addTo(layer).bindPopup('罗城（覆盖 ≥270°，四围罗列）');
    return;
  }
  const cov = Number(f?.fortressCoverageDeg ?? 0);
  const outline = f?.fortressOutline;
  if (Number.isFinite(cov) && cov >= 180 && cov < 270 && Array.isArray(outline) && outline.length > 1) {
    L.polyline(outline as L.LatLngExpression[], {
      color: '#b085f5', weight: 1.5, dashArray: '2,6', opacity: 0.55, interactive: true,
    }).addTo(layer).bindPopup(`<b>罗城未合</b><br>覆盖 ${Math.round(cov)}°（判据需 ≥270°）<br><span style="color:#94a3b8">仅两侧/背后有屏障，未成环绕</span>`);
    return;
  }
  /**
   * B4729 —— **"打开开关却什么都没有"**：覆盖 <180°（或没有 outline）时上面两个分支都不落图形，
   * 用户无法区分"这块地没有罗城"与"图层坏了"。现在在穴场画一圈极小虚线 + 标签，
   * 把**判定依据（覆盖 X°＜270°）**直接写在图上（与 B4425「硬否决只有结论没有量」同口径）。
   */
  if (xueCoord) {
    const txt = Number.isFinite(cov) && cov > 0
      ? `罗城未成（覆盖 ${Math.round(cov)}°＜270°）`
      : '罗城未成（周边无连续屏障）';
    L.circle(xueCoord as L.LatLngExpression, {
      radius: 120, color: '#b085f5', weight: 1, dashArray: '2,6', opacity: 0.5, fillOpacity: 0.04, interactive: true,
    }).addTo(layer).bindPopup(`<b>罗城未成</b><br>${Number.isFinite(cov) && cov > 0 ? `实测覆盖 ${Math.round(cov)}°（判据需 ≥270°）` : '四围无连续屏障，未能成局'}<br><span style="color:#94a3b8;font-size:11px">虚线仅标示穴场位置，不代表罗城范围</span>`);
    L.marker(xueCoord as L.LatLngExpression, {
      icon: L.divIcon({
        html: `<div style="color:#b085f5;font-size:10px;font-weight:bold;text-shadow:0 0 3px #000,0 0 6px #000;white-space:nowrap;pointer-events:none">${txt}</div>`,
        className: '', iconSize: [180, 14], iconAnchor: [90, -14],
      }),
      interactive: false,
    }).addTo(layer);
  }
}

function drawOsmWaterLayer(
  L: any,
  getGroup: (name: string) => any,
  osmWaterBodies: Array<{ coordinates?: [number, number][]; name?: string; type?: string; distance?: number }> | undefined,
  xuePoints: Array<{ coordinates: [number, number] }>,
): void {
  const osmWaterLayer = getGroup('水系');
if (Array.isArray(osmWaterBodies) && osmWaterBodies.length > 0) {
  const xue0w = xuePoints?.[0]?.coordinates;
  osmWaterBodies.forEach((wb, wi) => {
    const wbPath = wb.coordinates;
    if (!Array.isArray(wbPath) || wbPath.length < 2) return;
    const isLake = wb.type === 'lake' || wb.type === 'reservoir';
    const isBigRiver = wb.type === 'river';
    L.polyline((wbPath as [number, number][]).map(p => [p[0], p[1]] as [number, number]) as L.LatLngExpression[], {
      color: '#0099ee',
      weight: isLake ? 4 : isBigRiver ? 4 : 2.5,
      opacity: isBigRiver ? 0.75 : 0.65,
      smoothFactor: 2,
      lineCap: 'round',
      lineJoin: 'round',
    }).addTo(osmWaterLayer).bindPopup(
      `<b>水系${wb.name ? `·${wb.name}` : ''}</b><br>` +
      (wb.type ? `类型: ${escapeHtml(formatWaterType(wb.type))}<br>` : '') +
      (Number.isFinite(Number(wb.distance)) ? `距穴: ${Math.round(Number(wb.distance))}m` : '')
    );
    // 水名标注（稀疏：距穴 ≤1500m 且每隔 4 条标 1 条，防密集水网名标堆叠）
    if (wb.name && wb.name !== '未命名水体' && wi % 4 === 0 && xue0w && wb.distance != null && wb.distance <= 1500) {
      const mid = wbPath[Math.floor(wbPath.length / 2)];
      L.marker(mid as L.LatLngExpression, {
        icon: L.divIcon({
          html: `<div class="fs-map-label" style="border-color:#0099ee;font-size:8px;padding:0 2px">💧 ${wb.name}</div>`,
          className: '', iconSize: [70, 14], iconAnchor: [35, -6],
        }),
        interactive: false,
      }).addTo(osmWaterLayer);
    }
  });
}
}

function drawManmadeLayers(
  L: any,
  getGroup: (name: string) => any,
  data: {
    towers?: Array<{ position?: [number, number]; name?: string; towerType?: string; distance?: number; height?: number | null; heightSource?: string }>;
    bridges?: Array<{ coordinates?: [number, number][]; name?: string; distance?: number }>;   // B4644：2D 桥梁层（此前完全没有）
    railways?: Array<{ coordinates?: [number, number][]; name?: string; railType?: string; distance?: number }>;
    buildings?: Array<{ center?: [number, number]; name?: string; distance?: number; height?: number | null; heightSource?: string; buildingType?: string }>;
  },
): void {
  const hLabel = (h?: number | null, src?: string): string => {
    // B5510：`h == null` 放行 NaN → 「高约 NaNm」
    if (!Number.isFinite(Number(h))) return '高度未标注';
    const s = src === 'osm_height' || src === 'osm_generator_height' ? '实测' : src === 'osm_levels_estimate' ? '推算' : '估值';
    return `高约${Math.round(Number(h))}m·${s}`;
  };

  // 铁路：深色虚线（重罚路，与公路灰线区分）
  const railLayer = getGroup('铁路');
  if (Array.isArray(data.railways) && data.railways.length > 0) {
    for (const rl of data.railways) {
      const pth = rl.coordinates;
      if (!Array.isArray(pth) || pth.length < 2) continue;
      L.polyline(pth.map((p: [number, number]) => [p[0], p[1]] as [number, number]) as L.LatLngExpression[], {
        color: '#475569', weight: 3, opacity: 0.9, dashArray: '6,3', lineCap: 'round',
      }).addTo(railLayer).bindPopup(
        `<b>铁路${rl.name ? `·${rl.name}` : ''}</b><br>` +
        `类型: 铁路<br>` +
        (Number.isFinite(Number(rl.distance)) ? `距穴: ${Math.round(Number(rl.distance))}m` : '') +
        '<br><span style="color:#f59e0b">重罚路（声振/割断）</span>',
      );
    }
  }

  /**
   * B4644 —— **2D 桥梁层**（此前 3D 有、2D 完全没有 ⇒ 用户"元素缺失"的一条）。
   * 青色实线 + popup（名称/距穴），并在"最近 5 座"上加文字标签（与 3D 的 8 座口径同源）。
   */
  const bridgeLayer = getGroup('桥梁');
  // B4684b：**打点**（真机 0 子项 ⇒ 到底是"没数据"还是"没画"必须能看见）
  try {
    const w = window as unknown as { __yin2dDebug?: Record<string, unknown> };
    if (w.__yin2dDebug) w.__yin2dDebug.bridgesIn = Array.isArray(data.bridges) ? data.bridges.length : -1;
  } catch { /* 无 window */ }
  if (Array.isArray(data.bridges) && data.bridges.length > 0) {
    // B4645：选择逻辑抽成纯函数（OSM 不稳定，真机碰不到时仍可单测）
    const labelIdx = pickBridgeLabelIndices(data.bridges, 5);
    data.bridges.forEach((br, bi) => {
      const pth = br.coordinates;
      if (!Array.isArray(pth) || pth.length < 2) return;
      L.polyline(pth.map((p: [number, number]) => [p[0], p[1]] as [number, number]) as L.LatLngExpression[], {
        color: '#22d3ee', weight: 3, opacity: 0.9, lineCap: 'round',
      }).addTo(bridgeLayer).bindPopup(bridgePopupHtml(br));
      // B4684：**不再要求 br.name** —— OSM 桥梁多数无名，旧条件导致"最近 5 座"一个标签都不出
      // （B4672 给 bridgeLabelText 写的无名退化分支因此从未生效）
      if (labelIdx.includes(bi)) {
        const mid = pth[Math.floor(pth.length / 2)];
        L.marker(mid as L.LatLngExpression, {
          icon: L.divIcon({
            html: `<div style="font-size:9px;color:#67e8f9;text-shadow:0 0 3px #000;white-space:nowrap;pointer-events:none">${bridgeLabelText(br)}</div>`,
            className: '', iconSize: [80, 14], iconAnchor: [40, -8],
          }),
          interactive: false,
        }).addTo(bridgeLayer);
      }
    });
  }

  // 塔类：按类型着色圆标（风塔青/铁塔橙/其他灰）
  const towerLayer = getGroup('塔类');
  if (Array.isArray(data.towers) && data.towers.length > 0) {
    for (const tw of data.towers) {
      if (!tw.position) continue;
      const color = tw.towerType === 'wind_generator' ? '#22d3ee'
        : tw.towerType === 'pylon' ? '#fb923c' : '#a8a29e';
      const icon = tw.towerType === 'wind_generator' ? '🌀' : tw.towerType === 'pylon' ? '🗼' : '🏭';
      L.circleMarker(tw.position as L.LatLngExpression, {
        radius: 5, color, weight: 1.5, fillColor: color, fillOpacity: 0.55,
      }).addTo(towerLayer).bindPopup(
        `<b>${icon} ${tw.name || '塔类'}</b><br>` +
        `类型: ${tw.towerType === 'wind_generator' ? '风塔' : tw.towerType === 'pylon' ? '输电塔' : '塔类'}<br>` +
        `${hLabel(tw.height, tw.heightSource)}<br>` +
        (Number.isFinite(Number(tw.distance)) ? `距穴: ${Math.round(Number(tw.distance))}m` : ''),
      );
    }
  }

  // 高建筑：方形小标（层高来源可核）
  const bldLayer = getGroup('高建筑');
  if (Array.isArray(data.buildings) && data.buildings.length > 0) {
    for (const bd of data.buildings) {
      if (!bd.center) continue;
      L.marker(bd.center as L.LatLngExpression, {
        icon: L.divIcon({
          html: '<div style="width:7px;height:7px;border:1.5px solid #f472b6;background:rgba(244,114,182,0.35)"></div>',
          className: '', iconSize: [7, 7], iconAnchor: [3.5, 3.5],
        }),
      }).addTo(bldLayer).bindPopup(
        `<b>🏢 ${bd.name || '建筑'}</b><br>` +
        (bd.buildingType ? `类型: ${escapeHtml(String(bd.buildingType))}<br>` : '') +
        `${hLabel(bd.height, bd.heightSource)}<br>` +
        (Number.isFinite(Number(bd.distance)) ? `距穴: ${Math.round(Number(bd.distance))}m` : ''),
      );
    }
  }
}

/**
 * B3302：影像识别结果 2D 叠加（建筑外接框 / 道路线段 / 水缘点）。
 * 像素坐标 → 经纬度：以 coverageBbox 为参照线性换算（mosaic 行主序，row0=北）。
 */
function drawImageryOverlay(
  L: any,
  getGroup: (name: string) => any,
  img: NonNullable<TerrainMapProps['imageryResult']>,
): void {
  const bbox = img.coverageBbox;
  const mosaic = img.mosaic;
  if (!bbox || !mosaic || !mosaic.width || !mosaic.height) return;
  const [w, s, e, n] = bbox;
  const toLat = (py: number) => n - (py / mosaic.height) * (n - s);
  const toLng = (px: number) => w + (px / mosaic.width) * (e - w);

  // ① 建筑外接框（粉色细框）
  const bLayer = getGroup('影像建筑');
  for (const b of img.buildings?.blobs ?? []) {
    const sw: [number, number] = [toLat(b.bbox.y1), toLng(b.bbox.x0)];
    const ne: [number, number] = [toLat(b.bbox.y0), toLng(b.bbox.x1)];
    L.rectangle([sw, ne], {
      color: '#f472b6', weight: 1, opacity: 0.85, fillColor: '#f472b6', fillOpacity: 0.12,
      interactive: false,
    }).addTo(bLayer).bindPopup(`影像建筑轮廓<br>约 ${b.sizeM}m`);
  }

  // ② 道路线段（主轴端点绘制，橙黄实线）
  const rLayer = getGroup('影像道路');
  for (const seg of img.roads?.segments ?? []) {
    const halfM = seg.lengthM / 2;
    // 方位角 0=北顺时针 → 场景向量：北为 +lat，东为 +lng
    const rad = (seg.bearingDeg * Math.PI) / 180;
    const dLat = (halfM * Math.cos(rad)) / 110540;
    const dLng = (halfM * Math.sin(rad)) / (111320 * Math.cos((toLat(seg.centroid.y) * Math.PI) / 180));
    const a: [number, number] = [toLat(seg.centroid.y) - dLat, toLng(seg.centroid.x) - dLng];
    const b: [number, number] = [toLat(seg.centroid.y) + dLat, toLng(seg.centroid.x) + dLng];
    L.polyline([a, b], { color: '#fbbf24', weight: 2.5, opacity: 0.9, interactive: false })
      .addTo(rLayer)
      .bindPopup(`影像道路线段<br>长 ${seg.lengthM}m · 宽 ${seg.widthM}m · 方位 ${seg.bearingDeg}°`);
  }

  // ③ 最近水缘点（青色圆点 + 距离标）
  const edge = img.nearestWaterEdge;
  if (edge) {
    const p: [number, number] = [toLat(edge.py), toLng(edge.px)];
    L.circleMarker(p, { radius: 4, color: '#22d3ee', weight: 1.5, fillColor: '#22d3ee', fillOpacity: 0.7 })
      .addTo(getGroup('影像水缘'))
      .bindPopup(`影像最近水缘：${edge.distanceM}m / ${edge.bearingDeg}°`);
  }
}

export default function TerrainMap(props: TerrainMapProps) {
  const [isBrowser, setIsBrowser] = useState(false);

  useEffect(() => {
    setIsBrowser(typeof window !== 'undefined');
  }, []);

  if (!isBrowser) {
    return (
      <div
        style={{
          width: props.width || '100%',
          height: props.height || '100%',
          minHeight: 300,
          background: '#0a0a1a',
          borderRadius: 8,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#555',
          fontSize: 12,
        }}
      >
        地图加载中...
      </div>
    );
  }

  return <LeafletMapMemo {...props} />;
}

/**
 * B4453c —— `__yin2dDebug` 的**多实例仲裁**。
 *
 * 现象：同一页面渲染了 **4 个** `TerrainMap`（主图 + 若干预览/小图），它们都写同一个全局钩子，
 * **最后一个写入者赢**。实测探针读到的实例 `route` 有 8 点、`xue` 却是 `null`、且 8 点全在视野外
 * —— 都不是主图的数据。
 *
 * 规则：只登记**面积最大且可见**的实例；同面积时保留先登记的（避免抖动）。
 */
let primary2dDebugArea = 0;
let primary2dDebugMap: unknown = null;

function register2dDebugMap(map: unknown): void {
  const el = (map as { getContainer?: () => HTMLElement }).getContainer?.();
  if (!el) return;
  /**
   * B5686（复审 §06 五视图实机）—— **旧主图被卸载后必须让位**。
   *
   * 现场：从 2D 切到 3D/寻龙再切回 2D，`TerrainMap` 重新挂载、新 map 面积与旧相等，
   * 而模块级 `primary2dDebugArea` 仍是旧值 ⇒ `area > primary2dDebugArea` 为假 ⇒ 新 map 不登记，
   * `__yin2dDebug.map` 一直指向**已脱离文档的旧 map**（探针 `mapIsAttached:false`；
   * 读到的 `total=2` 是死对象，而 `groupCounts` 却由新图写入 ⇒ 混状态）。
   */
  const primaryEl = (primary2dDebugMap as { getContainer?: () => HTMLElement } | null)?.getContainer?.();
  const primaryAlive = !!primaryEl && primaryEl.isConnected;
  if (!primaryAlive) primary2dDebugArea = 0;
  const small = el.clientWidth < 200 || el.clientHeight < 200; // 小预览图不参与
  const area = small ? 0 : el.clientWidth * el.clientHeight;
  if (area > primary2dDebugArea) {
    primary2dDebugArea = area;
    primary2dDebugMap = map;
    (window as unknown as { __yin2dDebug?: Record<string, unknown> }).__yin2dDebug = {
      map, at: Date.now(), area,
    };
  }
}

/** B5686：主图卸载时释放登记，让下一次挂载的新实例能成为主图 */
function release2dDebugMap(map: unknown): void {
  if (primary2dDebugMap === map) {
    primary2dDebugMap = null;
    primary2dDebugArea = 0;
  }
}

function isPrimary2dDebugMap(map: unknown): boolean {
  return primary2dDebugMap === map;
}

