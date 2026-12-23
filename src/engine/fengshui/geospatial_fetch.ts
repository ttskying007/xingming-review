/**
 * OSM 地理要素查询服务 — Overpass API 统一入口
 *
 * 一次请求获取指定半径内的：道路/水体/铁路/建筑聚落/铁塔风机/绿地，
 * 归一化为 osm_types.ts 中的标准要素结构，供外煞分析与多点选址使用。
 *
 * 缓存策略：
 * - 内存 LRU（60s TTL）：同一会话内重复评估同一坐标不再发请求
 * - localStorage（24h TTL）：跨会话复用（key 按坐标 3 位小数 + 半径聚合）
 *
 * 失败降级：请求失败/超时返回空要素集并携带 warning，不抛异常。
 */

import { viteEnv } from '../../utils/vite_env.ts';
import logger from '../../utils/logger';
import type {
  RoadFeature, WaterBodyFeature, RailwayFeature, BuildingFeature,
  TowerFeature, GreenspaceFeature, TerrainFeatureSummary, GeoSearchOptions,
  BridgeFeature,
} from './osm_types';
import { fetchDomesticPois } from './domestic_poi';
import type { DomesticPoiResult } from './domestic_poi';

// Overpass 公共镜像（按地区分散，提升受限网络下的命中概率）：
// 发布架构下浏览器默认零直连（仅经服务端代理 /api/geo/overpass-proxy 出站，服务端内部轮询此镜像组）；
// 本镜像组仅供构建期显式开启 VITE_GEO_DIRECT_FALLBACK=true 的降级模式（无服务端环境本地开发）直连使用
export const OVERPASS_MIRRORS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.openstreetmap.fr/api/interpreter',
  'https://overpass.bbbike.org/api/interpreter',
  'https://overpass.nchc.org.tw/api/interpreter',
  // B1628: osm.ch 已移除——仅瑞士数据，全球查询返回假空污染 best-of 竞速（与服务端同步）
  'https://overpass.openstreetmap.ru/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];
const MEM_TTL = 60 * 1000;             // 内存缓存 60s
const LS_TTL = 24 * 60 * 60 * 1000;    // localStorage 24h
const LS_PREFIX = 'fs_osm_';
const MEM_MAX = 20;                    // LRU 容量
// 失败冷却 60s：Overpass 双通道 + 国内源全失败后进入冷却，冷却期内同一坐标
// 直接返回上次失败诊断（fetchFailed），避免每次评估重复全量重试（镜像轮询+代理+POI）刷屏

// ═══════════════════════════════════════
// 距离/几何工具（导出供 road_sha_analysis 复用）
// ═══════════════════════════════════════

/** Haversine 距离（米），点为 [lat, lng] */
export function calculateDistance(p1: [number, number], p2: [number, number]): number {
  const R = 6371000;
  const dLat = (p2[0] - p1[0]) * Math.PI / 180;
  const dLng = (p2[1] - p1[1]) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(p1[0] * Math.PI / 180) * Math.cos(p2[0] * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/** 点到线段最近距离（米）+ 最近点，输入均为 [lat, lng] */
export function pointToLineDistance(
  point: [number, number],
  lineStart: [number, number],
  lineEnd: [number, number],
): { distance: number; closestPoint: [number, number] } {
  // 局部平面近似（小范围内足够精确）：lat→y、lng→x，按纬度缩放
  const latScale = 111000;
  const lngScale = 111000 * Math.cos(point[0] * Math.PI / 180);
  const px = point[1] * lngScale, py = point[0] * latScale;
  const ax = lineStart[1] * lngScale, ay = lineStart[0] * latScale;
  const bx = lineEnd[1] * lngScale, by = lineEnd[0] * latScale;
  const abx = bx - ax, aby = by - ay;
  const len2 = abx * abx + aby * aby;
  const t = len2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / len2)) : 0;
  const cx = ax + abx * t, cy = ay + aby * t;
  const dx = px - cx, dy = py - cy;
  return {
    distance: Math.sqrt(dx * dx + dy * dy),
    closestPoint: [cy / latScale, cx / lngScale],
  };
}

/** 点到折线最近距离（米） */
export function pointToPathDistance(point: [number, number], path: [number, number][]): number {
  if (!path || path.length === 0) return Infinity;
  if (path.length === 1) return calculateDistance(point, path[0]);
  let min = Infinity;
  for (let i = 0; i < path.length - 1; i++) {
    const { distance } = pointToLineDistance(point, path[i], path[i + 1]);
    if (distance < min) min = distance;
  }
  return min;
}

// ═══════════════════════════════════════
// 缓存
// ═══════════════════════════════════════

const memCache = new Map<string, { data: TerrainFeatureSummary; ts: number }>();
const failCache = new Map<string, { summary: TerrainFeatureSummary; ts: number }>();

// B3002：向缓存管理面（dem_cache_admin，零引擎依赖轻模块）注册内存清理钩子。
// 设置面板「清除本地缓存」经 admin 面清 localStorage 持久层时，若本模块已加载
// （做过阳宅周边分析），内存缓存（60s TTL）与失败冷却一并清空；未加载则本就为空。
import { registerMemoryClearHook } from './dem_cache_admin';
registerMemoryClearHook(() => { memCache.clear(); failCache.clear(); });
// 失败冷却 2s（Task0.2 缩短：原 5s 会让用户改完坐标/网络恢复后重试仍被短路）：
// 仅网络层失败进入冷却（数据稀疏结果不缓存），冷却期内同一坐标
// 直接返回上次失败诊断（fetchFailed），避免每次评估重复全量重试刷屏
const FAIL_COOLDOWN_MS = 2 * 1000;

// 缓存键版本前缀：categories 集合影响结果结构（如 water/towers 缺失会让水体割脚煞/铁塔枪煞静默失效），
// 分类集合或解析逻辑变化时 bump；旧结构缓存键（无版本）自动作废，不因 24h TTL 命中过期结构
const GEO_CACHE_VERSION = 'v3';

function cacheKey(lat: number, lng: number, radius: number, categories?: GeoSearchOptions['categories']): string {
  const cat = categories ? categories.join('|') : 'default';
  return `${GEO_CACHE_VERSION}:${cat}:${lat.toFixed(3)},${lng.toFixed(3)},${radius}`;
}

function memGet(key: string): TerrainFeatureSummary | null {
  const entry = memCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > MEM_TTL) { memCache.delete(key); return null; }
  // LRU：命中后移到末尾
  memCache.delete(key);
  memCache.set(key, entry);
  return entry.data;
}

function memSet(key: string, data: TerrainFeatureSummary): void {
  if (memCache.size >= MEM_MAX) {
    const oldest = memCache.keys().next().value;
    if (oldest !== undefined) memCache.delete(oldest);
  }
  memCache.set(key, { data, ts: Date.now() });
}

function lsGet(key: string): TerrainFeatureSummary | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(LS_PREFIX + key);
    if (!raw) return null;
    const entry = JSON.parse(raw) as { data: TerrainFeatureSummary; ts: number };
    if (Date.now() - entry.ts > LS_TTL) {
      localStorage.removeItem(LS_PREFIX + key);
      return null;
    }
    return entry.data;
  } catch { return null; }
}

function lsSet(key: string, data: TerrainFeatureSummary): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(LS_PREFIX + key, JSON.stringify({ data, ts: Date.now() }));
  } catch {
    // 容量超限时清掉本模块旧条目重试一次
    try {
      if (typeof localStorage === 'undefined') return;
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i);
        if (k && k.startsWith(LS_PREFIX)) localStorage.removeItem(k);
      }
      localStorage.setItem(LS_PREFIX + key, JSON.stringify({ data, ts: Date.now() }));
    } catch { /* 静默 */ }
  }
}

// ═══════════════════════════════════════
// Overpass QL 构建与解析
// ═══════════════════════════════════════

type Category = NonNullable<GeoSearchOptions['categories']>[number];
const ALL_CATEGORIES: Category[] = ['roads', 'water', 'railways', 'buildings', 'towers', 'greenspaces', 'pois', 'bridges'];

function buildOverpassQL(
  bbox: [number, number, number, number],
  categories: Category[],
): string {
  const [s, w, n, e] = bbox;
  const bb = `(${s},${w},${n},${e})`;
  // Overpass QL 语义：顺序语句各自覆盖默认结果集 _，且多 filter 语句不加 union
  // 会直接语法报错（HTML 错误页→解析为空）——实测徐州城区"道路恒 0"即此根因。
  // 所有类别子句必须包进 ( ...; ) union 后统一 out。
  const parts: string[] = [];
  if (categories.includes('roads')) {
    // B1028：山路/步道并入道路类（此前仅 motorway..service ⇒ 山区**无山路**可渲染，
    //   与「寻龙需精确到山路」的需求不符）。track/path/footway/steps/bridleway/cycleway
    //   在乡野极密集，故单独分区返回并在解析侧做**就近截断**（trail 上限）控制体积。
    parts.push(`way["highway"~"^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|service)$"]${bb};`);
    parts.push(`way["highway"~"^(track|path|footway|steps|bridleway|cycleway)$"]${bb};`);
  }
  if (categories.includes('bridges')) {
    parts.push(`way["highway"]["bridge"]${bb};`);
    parts.push(`way["railway"]["bridge"]${bb};`);
  }
  if (categories.includes('water')) {
    parts.push(`way["waterway"~"^(river|stream|canal)$"]${bb};`);
    parts.push(`way["natural"="water"]${bb};`);
    parts.push(`way["landuse"="reservoir"]${bb};`);
  }
  if (categories.includes('railways')) {
    parts.push(`way["railway"~"^(rail|light_rail|subway|tram)$"]${bb};`);
  }
  if (categories.includes('buildings')) {
    // building 限定主要类型白名单——全量 way["building"] 在城市中心 500m 可达数千
    // 面（garage/shed/hut/roof 等杂项占大头），响应体积超限导致服务端超时/截断
    parts.push(`way["building"~"^(residential|apartments|house|commercial|office|retail|school|hospital|hotel|industrial|warehouse|university|government|public)$"]${bb};`);
    parts.push(`node["place"~"^(village|hamlet|town)$"]${bb};`);
  }
  if (categories.includes('towers')) {
    parts.push(`node["power"="tower"]${bb};`);
    parts.push(`node["man_made"~"^(tower|mast|chimney|water_tower|communications_tower)$"]${bb};`);
    parts.push(`node["generator:source"="wind"]${bb};`);
    parts.push(`way["generator:source"="wind"]${bb};`);
  }
  if (categories.includes('greenspaces')) {
    parts.push(`way["leisure"="park"]${bb};`);
    parts.push(`way["leisure"="stadium"]${bb};`);
    parts.push(`way["landuse"~"^(forest|grass|meadow)$"]${bb};`);
  }
  if (categories.includes('pois')) {
    // POI 类别：amenity/shop/healthcare/tourism（学校/医院/餐馆/宗教/银行/公司/商店/酒店等）
    // shop/building 限定常用类别——全量查询在城市中心 500m 内可达数千要素，
    // 响应体积超限导致 Overpass 超时截断（way 段道路/建筑面丢失，静默缺数据）
    parts.push(`node["amenity"~"^(school|hospital|clinic|restaurant|place_of_worship|bank|company)$"]${bb};`);
    parts.push(`way["amenity"~"^(school|hospital|clinic|restaurant|place_of_worship|bank|company)$"]${bb};`);
    parts.push(`way["landuse"="residential"]${bb};`);
    parts.push(`node["shop"~"^(supermarket|convenience|mall|marketplace|department_store)$"]${bb};`);
    parts.push(`way["shop"~"^(supermarket|convenience|mall|marketplace|department_store)$"]${bb};`);
    parts.push(`node["healthcare"]${bb};`);
    parts.push(`way["healthcare"]${bb};`);
    parts.push(`node["tourism"~"^(hotel|guest_house)$"]${bb};`);
    parts.push(`way["tourism"~"^(hotel|guest_house)$"]${bb};`);
  }
  return `[out:json][timeout:20];(${parts.join('')});out body geom center;`;
}

/** 从 OSM element 提取折线坐标 */
function elementCoords(el: any): [number, number][] {
  const geom = el.geometry || [];
  return geom.map((g: any) => [g.lat, g.lon] as [number, number]);
}

/** 计算折线到中心的最近距离（米） */
function coordsMinDistance(center: [number, number], coords: [number, number][]): number {
  return pointToPathDistance(center, coords);
}

function centroidOf(coords: [number, number][]): [number, number] {
  if (coords.length === 0) return [0, 0];
  let lat = 0, lng = 0;
  for (const [a, b] of coords) { lat += a; lng += b; }
  return [lat / coords.length, lng / coords.length];
}

function parseHeight(tags: Record<string, string>): number | undefined {
  if (tags.height) {
    const h = parseFloat(tags.height);
    if (Number.isFinite(h)) return h;
  }
  if (tags['building:levels']) {
    const lv = parseFloat(tags['building:levels']);
    if (Number.isFinite(lv)) return lv * 3;
  }
  return undefined;
}

function emptySummary(
  center: [number, number], radius: number,
  source: TerrainFeatureSummary['source'], warning?: string, fetchFailed?: boolean,
): TerrainFeatureSummary {
  return {
    center, radius,
    roads: [], waterBodies: [], railways: [], buildings: [], towers: [], greenspaces: [],
    bridges: [],
    source, warning, fetchFailed,
  };
}

/**
 * 高德分类名 → 外煞建筑类型语义（v3 place/around 返回中文分类名，
 * 如「商务写字楼;写字楼」；未知类别统一 'poi'）
 */
function poiCategoryToBuildingType(category: string): string {
  const c = String(category ?? '');
  if (/写字楼|办公楼/.test(c)) return 'office';
  if (/住宅|小区|公寓/.test(c)) return 'residential';
  if (/公司|企业|工厂|产业园/.test(c)) return 'company';
  if (/商场|超市|购物|市场|商店/.test(c)) return 'shop';
  if (/医院|诊所|药房|医疗/.test(c)) return 'medical';
  if (/学校|大学|中学|小学|幼儿园|科教/.test(c)) return 'school';
  if (/银行|金融|保险|证券/.test(c)) return 'financial';
  if (/餐厅|餐馆|餐饮|美食/.test(c)) return 'restaurant';
  if (/酒店|宾馆|旅馆|住宿/.test(c)) return 'hotel';
  if (/风景|公园|景区/.test(c)) return 'scenic';
  return 'poi';
}

/**
 * 国内 POI 源归一化为建筑聚落点（外煞建筑分析可消费）。
 * 诚实化：仅点数据，无道路线/建筑面——路冲/反弓等几何外煞无法检测，
 * warning 显式注明数据性质与局限。
 */
function domesticPoisToSummary(
  result: DomesticPoiResult, center: [number, number], radius: number,
): TerrainFeatureSummary {
  const summary = emptySummary(center, radius, 'domestic');
  const near = result.pois
    .filter(p => p.distance <= radius)
    .sort((a, b) => a.distance - b.distance);
  summary.buildings = near.map(p => ({
    id: p.id,
    name: p.name,
    buildingType: poiCategoryToBuildingType(p.category),
    center: p.position,
    coordinates: [p.position],
    distance: p.distance,
  }));
  summary.warning = `Overpass 不可达，已启用国内源 ${result.source}（${near.length} 个 POI 点位）：仅有建筑/POI 点数据，无道路线与建筑面，路冲/反弓等几何外煞无法检测，评估结论仅供参考`;
  return summary;
}

function parseOverpassResponse(
  json: any, center: [number, number], radius: number,
): TerrainFeatureSummary {
  const summary = emptySummary(center, radius, 'overpass');
  const elements: any[] = json.elements || [];

  for (const el of elements) {
    const tags: Record<string, string> = el.tags || {};
    const id = `${el.type}/${el.id}`;
    const coords = elementCoords(el);

    // ── 道路 ──
    if (tags.highway) {
      if (coords.length < 2) continue;
      const dist = coordsMinDistance(center, coords);
      if (dist > radius) continue;
      let s = 90, w = 180, n = -90, e = -180;
      for (const [la, ln] of coords) {
        s = Math.min(s, la); n = Math.max(n, la);
        w = Math.min(w, ln); e = Math.max(e, ln);
      }
      // B1028：山路/步道标记（供渲染分级与就近截断）
      const TRAIL_TYPES = ['track', 'path', 'footway', 'steps', 'bridleway', 'cycleway'];
      const isTrail = TRAIL_TYPES.includes(tags.highway);
      summary.roads.push({
        id, name: tags.name || '未命名道路', highway: tags.highway,
        lanes: tags.lanes ? parseInt(tags.lanes, 10) || undefined : undefined,
        maxspeed: tags.maxspeed,
        coordinates: coords, distance: Math.round(dist),
        boundingBox: [s, w, n, e],
        isTrail,
        // B3284：高架/桥隧语义标签透传（镰刀煞/穿心煞判定依赖；此前丢弃致 kind='elevated' 无赋值点→死判据）
        ...(tags.bridge ? { bridge: true } : {}),
        ...(tags.tunnel ? { tunnel: true } : {}),
        ...(tags.layer != null && Number.isFinite(Number(tags.layer)) ? { layer: Number(tags.layer) } : {}),
        ...(tags.embankment ? { embankment: true } : {}),
      });
      // 寻龙点穴优化 3.1：道路要素带 bridge tag 时拆出桥体（同时保留在 roads 中供既有消费方）
      if (tags.bridge) {
        const bridge: BridgeFeature = {
          id, name: tags.name || '未命名桥', bridgeType: 'road',
          roadClass: tags.highway, coordinates: coords, distance: Math.round(dist),
        };
        summary.bridges.push(bridge);
      }
      continue;
    }

    // ── 水体 ──
    if (tags.waterway || tags.natural === 'water' || tags.landuse === 'reservoir') {
      if (coords.length === 0) continue;
      const dist = coordsMinDistance(center, coords);
      if (dist > radius) continue;
      let waterType: WaterBodyFeature['waterType'] = 'river';
      if (tags.waterway === 'stream') waterType = 'stream';
      else if (tags.waterway === 'canal') waterType = 'canal';
      else if (tags.landuse === 'reservoir') waterType = 'reservoir';
      else if (tags.natural === 'water') waterType = 'lake';
      summary.waterBodies.push({
        id, name: tags.name || '未命名水体', waterType,
        coordinates: coords, distance: Math.round(dist),
      });
      continue;
    }

    // ── 铁路 ──
    if (tags.railway) {
      if (coords.length < 2) continue;
      const dist = coordsMinDistance(center, coords);
      if (dist > radius) continue;
      summary.railways.push({
        id, name: tags.name || '铁路', railType: tags.railway,
        coordinates: coords, distance: Math.round(dist),
      });
      if (tags.bridge) {
        summary.bridges.push({
          id, name: tags.name || '铁路桥', bridgeType: 'rail',
          coordinates: coords, distance: Math.round(dist),
        });
      }
      continue;
    }

    // ── 铁塔/风机（点或小面要素） ──
    if (tags.power === 'tower' || tags.man_made === 'tower' || tags.man_made === 'mast' ||
        tags.man_made === 'chimney' || tags.man_made === 'water_tower' ||
        tags.man_made === 'communications_tower' || tags['generator:source'] === 'wind') {
      const pos: [number, number] = el.lat != null
        ? [el.lat, el.lon]
        : el.center ? [el.center.lat, el.center.lon] : centroidOf(coords);
      const dist = calculateDistance(center, pos);
      if (dist > radius) continue;
      let towerType: TowerFeature['towerType'] = 'tower';
      if (tags['generator:source'] === 'wind') towerType = 'wind_generator';
      else if (tags.power === 'tower') towerType = 'pylon';
      else if (tags.man_made === 'mast') towerType = 'mast';
      else if (tags.man_made === 'chimney') towerType = 'chimney';
      else if (tags.man_made === 'water_tower') towerType = 'water_tower';
      else if (tags.man_made === 'communications_tower') towerType = 'communications_tower';
      summary.towers.push({
        id, name: tags.name || (towerType === 'wind_generator' ? '风力发电塔' : towerType === 'pylon' ? '输电铁塔' : '塔杆'),
        towerType, position: pos, distance: Math.round(dist),
      });
      continue;
    }

    // ── 建筑/聚落 ──
    if (tags.building || tags.place) {
      const pos: [number, number] = el.lat != null
        ? [el.lat, el.lon]
        : el.center ? [el.center.lat, el.center.lon] : centroidOf(coords);
      const dist = calculateDistance(center, pos);
      if (dist > radius) continue;
      summary.buildings.push({
        id, name: tags.name || (tags.place ? '聚落' : '建筑'),
        buildingType: tags.place || tags.building || 'yes',
        center: pos, coordinates: coords, distance: Math.round(dist),
        height: parseHeight(tags),
      });
      continue;
    }

    // ── 绿地 ──
    if (tags.leisure === 'park' || tags.leisure === 'stadium' || ['forest', 'grass', 'meadow'].includes(tags.landuse || '')) {
      if (coords.length === 0) continue;
      const dist = coordsMinDistance(center, coords);
      if (dist > radius) continue;
      summary.greenspaces.push({
        id, name: tags.name || '绿地', greenType: tags.leisure || tags.landuse || 'green',
        coordinates: coords, distance: Math.round(dist),
      });
      continue;
    }

    // ── POI（amenity/shop/healthcare/tourism/住宅小区，归入 buildings 以参与外煞评估）──
    if (tags.amenity || tags.shop || tags.healthcare || tags.tourism || tags.landuse === 'residential') {
      const pos: [number, number] = el.lat != null
        ? [el.lat, el.lon]
        : el.center ? [el.center.lat, el.center.lon] : centroidOf(coords);
      const dist = calculateDistance(center, pos);
      if (dist > radius) continue;
      const poiName = tags.name || tags.amenity || tags.shop || tags.healthcare || tags.tourism || 'POI';
      summary.buildings.push({
        id, name: poiName,
        buildingType: tags.amenity || tags.shop || tags.healthcare || tags.tourism || 'residential',
        center: pos, coordinates: coords, distance: Math.round(dist),
        height: parseHeight(tags),
      });
    }
  }

  // 按距离升序，近处要素优先
  summary.roads.sort((a, b) => a.distance - b.distance);
  summary.bridges.sort((a, b) => a.distance - b.distance);
  summary.waterBodies.sort((a, b) => a.distance - b.distance);
  summary.railways.sort((a, b) => a.distance - b.distance);
  summary.buildings.sort((a, b) => a.distance - b.distance);
  summary.towers.sort((a, b) => a.distance - b.distance);
  summary.greenspaces.sort((a, b) => a.distance - b.distance);
  return summary;
}

// ═══════════════════════════════════════
// 主查询入口
// ═══════════════════════════════════════

/**
 * Overpass 截断响应检测：服务端超时/体积超限时会返回部分结果并在顶层标记
 * （remark 含 "timed out"/"truncated"，或新版本 truncated:true）。
 * 不检测会导致"node 段完整、way 段（道路/建筑面）丢失"的静默缺数据——
 * 典型症状：日志显示 建筑N 但 道路0。返回截断原因文案，未截断返回 null。
 */
function isTruncatedResponse(json: any): string | null {
  if (!json || typeof json !== 'object') return null;
  if (json.truncated === true) return '服务端截断（truncated）';
  const remark = typeof json.remark === 'string' ? json.remark : '';
  if (/truncated|timed out/i.test(remark)) return remark.slice(0, 100);
  return null;
}

/**
 * 镜像轮询结果聚合诊断（替代逐镜像刷屏）。
 * 浏览器 fetch 层无法细分证书被劫持/连接关闭/代理拒绝（均 TypeError），
 * 仅能区分超时（AbortError）与网络层失败；HTTP 状态码单独统计。
 */
function summarizeMirrorResults(
  results: Array<{ ok: boolean; status?: number; aborted?: boolean; truncated?: string }>,
): string {
  const complete = results.filter(r => r.ok && !r.truncated).length;
  const truncated = results.filter(r => r.ok && r.truncated).length;
  const timeouts = results.filter(r => !r.ok && r.aborted).length;
  const network = results.filter(r => !r.ok && !r.aborted && r.status === undefined).length;
  const http = Array.from(new Set(
    results.filter(r => r.status !== undefined).map(r => r.status as number),
  ));
  const parts = [`${results.length} 镜像：完整 ${complete}`];
  if (truncated > 0) parts.push(`截断 ${truncated}`);
  if (timeouts > 0) parts.push(`超时 ${timeouts}`);
  if (network > 0) parts.push(`网络错误 ${network}`);
  if (http.length > 0) parts.push(`HTTP ${http.join('/')}`);
  return parts.join('，');
}

/**
 * 并发轮询全部 Overpass 镜像（任一完整成功即胜出）：
 * - 单镜像失败（网络/HTTP 非 200）→ 跳过，等其余镜像
 * - 单镜像截断响应（部分结果）→ 视为不可用，等其余镜像（避免"道路0 建筑N"静默缺数据）
 * - 全部截断 → 返回最可能的截断响应 + truncated 标记（数据部分可用，由调用方标 warning）
 * - 全部失败 → 返回错误文案（含失败原因分类统计，便于诊断网络环境）
 * 并发替代串行：最坏等待 = 单镜像超时（而非 镜像数 × 超时 累加）。
 */
async function queryOverpassMirrors(
  ql: string, timeoutMs: number,
): Promise<{ json: any; truncated?: string } | { error: string }> {
  const results = await Promise.all(OVERPASS_MIRRORS.map(async (url) => {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `data=${encodeURIComponent(ql)}`,
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      if (!resp.ok) return { url, ok: false as const, status: resp.status };
      const json = await resp.json();
      const truncated = isTruncatedResponse(json);
      return truncated
        ? { url, ok: true as const, json, truncated }
        : { url, ok: true as const, json };
    } catch (err) {
      // 超时（AbortController 中止）vs 网络层失败（连接关闭/证书被劫持/代理拒绝）
      const aborted = typeof DOMException !== 'undefined' &&
        err instanceof DOMException && err.name === 'AbortError';
      return { url, ok: false as const, aborted };
    }
  }));

  // 任一完整成功即胜出；多个成功时取要素数最多者（镜像间区域覆盖/同步差异，
  // 空-200 响应会抢走其它镜像的真实数据——用户实测徐州"道路恒 0"根因之一）
  const complete = results.filter(r => r.ok && !r.truncated);
  if (complete.length > 0) {
    const cnt = (j: any) => (Array.isArray(j?.elements) ? j.elements.length : 0);
    const best = complete.reduce((a, b) => (cnt(b.json) > cnt(a.json) ? b : a));
    return { json: best.json };
  }

  // 全部截断 → 用第一个截断响应（部分数据 + 标记，调用方降级）
  const truncatedHit = results.find(r => r.ok && r.truncated);
  if (truncatedHit) {
    logger.warn('geo', `Overpass 全部镜像响应不完整（${summarizeMirrorResults(results)}），采用部分数据`);
    return { json: truncatedHit.json, truncated: truncatedHit.truncated };
  }

  // 全部失败：优先暴露服务端明确拒绝的状态码（比网络异常更有诊断价值）
  const httpErrors = Array.from(new Set(
    results.filter(r => !r.ok && 'status' in r).map(r => r.status),
  ));
  const diag = summarizeMirrorResults(results);
  if (httpErrors.length > 0) {
    return { error: `Overpass 服务异常 (HTTP ${httpErrors.join('/')})，${diag}` };
  }
  return { error: `网络异常或查询超时（${diag}），已降级为无外部数据模式` };
}

// ═══════════════════════════════════════
// 服务端代理通道（受限网络破局：Node TLS 栈不同 + 无 CORS/域名白名单限制）
// ═══════════════════════════════════════

const OVERPASS_PROXY_URL = '/api/geo/overpass-proxy';
// 客户端代理请求超时须 > 服务端内部轮询上限（10s），避免慢查询被客户端提前 abort
// 服务端网格增量补齐冷查询实测可达 50s（逐批出站×镜像轮询），客户端须留足等待；
// UI 有 loading 态覆盖，超时放弃反而落入仅 POI 的降级源（用户实测'道路恒0'帮凶之一）
const PROXY_TIMEOUT_MS = 60_000;

/**
 * 服务端代理通道：单请求由服务端内部并发轮询全部镜像 + 响应缓存。
 * 返回结构与 queryOverpassMirrors 一致（{json, truncated?} | {error}），
 * 成功时 JSON 为 Overpass 原始响应（截断标记由 isTruncatedResponse 复检）。
 */
async function queryOverpassProxy(ql: string, timeoutMs: number): Promise<{ json: any; truncated?: string } | { error: string }> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    const resp = await fetch(OVERPASS_PROXY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ql }),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    if (!resp.ok) {
      try {
        const errJson = await resp.json();
        if (errJson && typeof errJson.error === 'string') return { error: errJson.error };
      } catch { /* 非 JSON 错误体，走通用文案 */ }
      return { error: `代理服务异常 (HTTP ${resp.status})` };
    }
    const json = await resp.json();
    const truncated = isTruncatedResponse(json);
    return truncated ? { json, truncated } : { json };
  } catch (err) {
    const aborted = typeof DOMException !== 'undefined' &&
      err instanceof DOMException && err.name === 'AbortError';
    return { error: `代理通道${aborted ? '超时' : '不可达'}` };
  }
}

/**
 * 发布架构开关：本项目作为服务端对外发布，客户端零直连。
 * Overpass 查询默认仅经服务端代理出站；浏览器直连镜像组仅在构建期显式开启
 * VITE_GEO_DIRECT_FALLBACK=true（无服务端环境的本地开发）时启用。
 * 运行时读取（非模块级常量）以允许测试按用例切换发布/降级模式。
 */
function overpassDirectEnabled(): boolean {
  return viteEnv().VITE_GEO_DIRECT_FALLBACK === 'true';
}

/**
 * Overpass 查询入口：
 * - 发布模式（默认）：仅走服务端代理（/api/geo/overpass-proxy，服务端内部并发轮询全部镜像 + 缓存），
 *   浏览器零直连——客户端可无代理、无 CORS 限制
 * - 降级模式（构建期 VITE_GEO_DIRECT_FALLBACK=true）：双通道并发，直连完整成功优先（快路径），
 *   直连全失败 → 代理结果兜底，双失败 → 合并诊断。
 */
async function queryOverpassWithFallback(
  ql: string, timeoutMs: number,
): Promise<{ json: any; truncated?: string } | { error: string }> {
  if (!overpassDirectEnabled()) return queryOverpassProxy(ql, PROXY_TIMEOUT_MS);
  const [direct, proxied] = await Promise.all([
    queryOverpassMirrors(ql, timeoutMs),
    queryOverpassProxy(ql, PROXY_TIMEOUT_MS),
  ]);
  if (!('error' in direct)) return direct;
  if (!('error' in proxied)) return proxied;
  return { error: `${direct.error}；代理: ${proxied.error}` };
}

/** 关键要素全空判定（用于数据稀疏降级与扩半径重查） */
function isSparse(s: TerrainFeatureSummary): boolean {
  return s.roads.length === 0 && s.waterBodies.length === 0 &&
    s.buildings.length === 0 && s.towers.length === 0;
}

/**
 * 获取指定坐标周边的 OSM 地理要素（道路/水体/铁路/建筑/铁塔/绿地）
 * 失败时返回空要素集 + warning，不抛异常。
 */
export async function fetchGeoSpatialData(
  centerLat: number,
  centerLng: number,
  options: GeoSearchOptions = {},
): Promise<TerrainFeatureSummary> {
  const radius = options.radius ?? 1000;
  const categories = options.categories ?? ALL_CATEGORIES;
  const center: [number, number] = [centerLat, centerLng];

  // 无效坐标直接拒绝
  if (!Number.isFinite(centerLat) || !Number.isFinite(centerLng) ||
      Math.abs(centerLat) > 90 || Math.abs(centerLng) > 180 ||
      (centerLat === 0 && centerLng === 0)) {
    return emptySummary(center, radius, 'offline', '坐标无效，请先在地图上选择位置');
  }

  const key = cacheKey(centerLat, centerLng, radius, categories);
  if (!options.forceRefresh) {
    const memHit = memGet(key);
    if (memHit) return { ...memHit, source: 'cache' };
    const lsHit = lsGet(key);
    if (lsHit) {
      memSet(key, lsHit);
      return { ...lsHit, source: 'cache' };
    }
    // 失败冷却：全链路失败后 60s 内直接返回上次诊断（不再重复发起请求刷屏）
    const failHit = failCache.get(key);
    if (failHit && Date.now() - failHit.ts < FAIL_COOLDOWN_MS) return failHit.summary;
  }

  const buildQL = (r: number) => {
    const dLat = r / 111000;
    const dLng = r / (111000 * Math.cos(centerLat * Math.PI / 180));
    const bbox: [number, number, number, number] = [
      centerLat - dLat, centerLng - dLng, centerLat + dLat, centerLng + dLng,
    ];
    return buildOverpassQL(bbox, categories);
  };
  const timeoutMs = options.timeoutMs ?? 15000; // 15s：镜像轮询/代理/POI 全链路共用；QL 内 timeout 同步调低避免服务端慢查询

  // Overpass 双通道优先（浏览器直连镜像组 + 服务端代理组）：完整成功即胜出
  // （OSM 道路线/建筑面权威源）；全部失败 → 再按需启动国内 POI 通道（高德周边 POI）兜底。
  // 国内源仅在 Overpass 失败路径中发起：避免其必然报错（如高德 key 平台类型不匹配 502）
  // 在控制台刷屏，同时缩短正常路径时延（amap 请求已从并发热路径移出）。
  // 网络层失败自动重试 2 次（指数退避 500ms/1s）：Overpass 镜像在部分网络下首连慢/偶发失败，
  // 重试显著提升命中率；HTTP 状态码错误（限流/服务异常）不重试，避免加剧服务端压力。
  const MAX_ATTEMPTS = 3; // 首查 + 2 次重试
  const RETRY_DELAYS_MS = [500, 1000];
  let first: { json: any; truncated?: string } | { error: string } | null = null;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    first = await queryOverpassWithFallback(buildQL(radius), timeoutMs);
    if (!('error' in first)) break; // Overpass 成功（完整或截断）→ 进入解析
    const domesticRes = await fetchDomesticPois(centerLat, centerLng, radius, timeoutMs);
    if (!('error' in domesticRes)) {
      // 国内源兜底：仅有 POI 点位数据，warning 已注明数据性质与局限
      const summary = domesticPoisToSummary(domesticRes, center, radius);
      logger.warn('geo', `Overpass 全镜像失败（${first.error}），启用国内源 ${domesticRes.source}（${domesticRes.pois.length} POI）`);
      memSet(key, summary); // 只进内存缓存（60s），不落盘——网络恢复后重试仍优先 OSM
      return summary;
    }
    const diag = `${first.error}；国内源: ${domesticRes.error}`;
    // 仅网络层失败（网络异常/超时/通道不可达）重试；HTTP 状态码错误（如限流 429）不重试
    if (attempt < MAX_ATTEMPTS - 1 && /网络异常|超时|不可达/.test(diag)) {
      await new Promise(r => setTimeout(r, RETRY_DELAYS_MS[attempt]));
      continue;
    }
    logger.warn('geo', `Overpass 查询失败（全部镜像）: ${diag}`);
    const failed = emptySummary(center, radius, 'offline', diag, true);
    failCache.set(key, { summary: failed, ts: Date.now() }); // 进入 5s 失败冷却，防重复重试刷屏
    return failed;
  }
  // 此处 first 必然成功（所有失败分支均已 return），仅收窄类型供下方解析
  const overpassJson = (first as { json: any; truncated?: string }).json;
  const overpassTruncated = (first as { json: any; truncated?: string }).truncated;

  let summary = parseOverpassResponse(overpassJson, center, radius);
  // 全部镜像均返回截断响应：数据部分可用但道路/建筑可能缺失，显式标注（不静默当完整数据）
  if (overpassTruncated) {
    summary.warning = `OSM 响应不完整（${overpassTruncated}），部分道路/建筑要素可能缺失，评估结果仅供参考`;
  }
  if (isSparse(summary)) {
    // 降级链：①扩半径 ×2 重查 → ②DEM 汇水派生水系替代 → ③仍空才落 No data warning
    const expandedRadius = radius * 2;
    const retry = await queryOverpassWithFallback(buildQL(expandedRadius), timeoutMs);
    if (!('error' in retry)) {
      const expanded = parseOverpassResponse(retry.json, center, expandedRadius);
      if (!isSparse(expanded)) {
        summary = expanded;
      }
    }
    // ② 国内 POI 合并补充（用户反馈：外煞识别拿不到详细数据——OSM 在中国城区建筑覆盖稀疏，
    //    高德周边检索可补齐 味煞/光煞/庙宇火形/学校声煞 等 POI 类煞源点位）。
    //    独立于下方 DEM 分支：有道路但缺建筑的场景只做 POI 增强，不落 No-data warning。
    if (summary.buildings.length < 5 && !('error' in (first as { error?: string }) || false)) {
      try {
        const domesticRes = await fetchDomesticPois(centerLat, centerLng, radius, timeoutMs);
        if (!('error' in domesticRes) && domesticRes.pois.length > 0) {
          const near = domesticRes.pois.filter(p => p.distance <= radius).slice(0, 20);
          const existingIds = new Set(summary.buildings.map(b => b.id));
          let merged = 0;
          for (const p of near) {
            if (existingIds.has(p.id)) continue;
            summary.buildings.push({
              id: p.id,
              name: p.name,
              buildingType: poiCategoryToBuildingType(p.category),
              center: p.position,
              coordinates: [p.position],
              distance: p.distance,
            });
            merged += 1;
          }
          if (merged > 0) {
            summary.warning = `该区域 OSM 建筑数据稀疏，已合并国内 POI 源 ${merged} 条（仅点位：可评估味煞/光煞/电磁等 POI 类煞；路冲/反弓需道路线几何，仍可能不完整）`;
          }
        }
      } catch { /* 国内源失败不阻断降级链 */ }
    }
    if (isSparse(summary)) {
      // ③ DEM 派生水系（物理汇水推导，不依赖人工标注，覆盖 OSM 无人区盲区）
      try {
        const { deriveWaterBodiesFromDEM } = await import('./dem_derived_features');
        const demWater = await deriveWaterBodiesFromDEM(centerLat, centerLng, radius);
        if (demWater.length > 0) {
          summary.waterBodies = demWater;
          summary.warning = `该区域 OSM 数据稀疏，水系已由 DEM 地形汇水分析推导（${demWater.length} 条，推测）；道路/建筑要素仍可能不完整`;
        } else {
          summary.warning = `No data: 该区域 OSM 数据稀疏，评估结果可能不完整（已尝试扩半径至 ${expandedRadius} m 与 DEM 地形派生）`;
        }
      } catch {
        summary.warning = 'No data: 该区域 OSM 数据稀疏，评估结果可能不完整';
      }
    }
  }

  memSet(key, summary);
  lsSet(key, summary);
  // B1028：山路/步道就近截断——乡野 track/path 密度极高，全量会撑爆渲染与传输。
  //   仅保留距中心最近的 240 条（其余丢弃），普通道路不截断（数量本就可控）。
  {
    const trails = summary.roads.filter((r) => (r as { isTrail?: boolean }).isTrail);
    if (trails.length > 240) {
      const keep = new Set(
        trails
          .slice()
          .sort((a, b) => a.distance - b.distance)
          .slice(0, 240)
          .map((r) => r.id),
      );
      summary.roads = summary.roads.filter((r) => !(r as { isTrail?: boolean }).isTrail || keep.has(r.id));
      logger.info('geo', `山路截断：${trails.length} → 240（就近保留）`);
    }
  }

  logger.info('geo', `OSM 要素: 道路${summary.roads.length} 桥${summary.bridges.length} 水体${summary.waterBodies.length} 铁路${summary.railways.length} 建筑${summary.buildings.length} 塔${summary.towers.length}`);
  return summary;
}

/**
 * 批量查询多个候选点的道路数据（多点选址用）
 * 串行 + 300ms 间隔，避免触发 Overpass 限流。
 */
/**
 * 批量取多个位置的道路要素。
 *
 * @unwired 已知未接线（B4852）：主链按单点取（`fetchGeoSpatialData`）；批量易触发 Overpass 限流
 * （B4173：公共 Overpass ≈2 req/s/IP），故未接线。
 */
export async function fetchMultipleRoadLocations(
  locations: Array<{ lat: number; lng: number; radius?: number }>,
  onProgress?: (done: number, total: number) => void,
): Promise<Map<string, RoadFeature[]>> {
  const out = new Map<string, RoadFeature[]>();
  for (let i = 0; i < locations.length; i++) {
    const loc = locations[i];
    const summary = await fetchGeoSpatialData(loc.lat, loc.lng, {
      radius: loc.radius ?? 1000, // 默认 1000m：与 fetchGeoSpatialData 默认半径一致，道路/建筑识别更稳
      categories: ['roads'],
    });
    out.set(`${loc.lat.toFixed(5)},${loc.lng.toFixed(5)}`, summary.roads);
    onProgress?.(i + 1, locations.length);
    // 缓存命中时无需限流等待
    if (summary.source === 'overpass' && i < locations.length - 1) {
      await new Promise(r => setTimeout(r, 300));
    }
  }
  return out;
}

/** 清空本模块缓存（测试/调试用） */
export function clearGeoSpatialCache(): void {
  memCache.clear();
  failCache.clear();
  try {
    if (typeof localStorage === 'undefined') return;
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && k.startsWith(LS_PREFIX)) localStorage.removeItem(k);
    }
  } catch { /* 静默 */ }
}

/** 需求⑥ Task 1.5：地理要素 localStorage 缓存统计（条数；localStorage 不可用返回 0） */
/**
 * 地理要素缓存统计。
 *
 * @unwired 已知未接线（B4847）：缓存运行态由 `/api/health.caches` 与 `dem_client` 侧统计透出，
 * 本函数无 UI/服务端读者。
 */
export function getGeoSpatialCacheStats(): { entries: number; ttlHours: number } {
  if (typeof localStorage === 'undefined') return { entries: 0, ttlHours: 24 };
  let n = 0;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(LS_PREFIX)) n++;
    }
  } catch { /* 静默 */ }
  return { entries: n, ttlHours: 24 };
}
