/**
 * 地图瓦片运行期回退工具（发布架构：服务端为唯一出站出口，客户端零直连）
 *
 * 本项目作为服务端对外发布，客户端用户可能没有代理，因此 OSM / Esri 卫星 /
 * OpenTopoMap 地形 / Terrarium DEM 等第三方瓦片一律经服务端代理（/api/tiles/...）
 * 出站。本模块统一维护各图层的代理 URL 与直连 URL 常量，使各地图组件
 * （Leaflet / MapLibre / DEM 客户端）共用同一组 URL；
 * 浏览器直连 URL 仅允许在构建期显式开启 VITE_GEO_DIRECT_FALLBACK=true 的降级模式
 * （无服务端环境的本地开发）下作为兜底使用（默认关闭，见 browserDirectFallbackEnabled）。
 *
 * 开关：
 * - VITE_TILE_PROXY_ENABLED=false  构建期即使用直连（不走代理）
 * - VITE_TILE_FALLBACK_DISABLED=true  关闭运行期自动回退（隐私/合规场景，失败时仅显示降级提示）
 * - VITE_GEO_DIRECT_FALLBACK=true  构建期显式开启浏览器直连兜底（仅降级模式；发布模式必须保持关闭）
 */
/**
 * B3751 — **服务端 bundle 里 `import.meta.env` 是 undefined**。
 *
 * 实测：线上阴宅分析的 OSM 拉取整块抛
 * `TypeError: Cannot read properties of undefined (reading 'VITE_TILE_PROXY_ENABLED')`
 * —— `dist/server.cjs` 用 esbuild 打包 Node，esbuild 不会替换 `import.meta.env`，
 * 于是本模块**一级模块初始化就抛错**，进而让整个 `dem_client` 动态导入失败：
 * DEM/水体/道路/桥塔全挂，但被上层 catch 吞成"OSM 全部失败"（只报现象不报原因）。
 *
 * 处置：统一走 `viteEnv()` 安全读取（缺失即视为"未配置"= 默认发布模式）。
 * 同时 `package.json` 的服务端 esbuild 增加 `--define:import.meta.env='{}'` 作为第二道保险。
 */
import { viteEnv } from './vite_env';

export const TILE_PROXY_ENABLED = viteEnv().VITE_TILE_PROXY_ENABLED !== 'false';
export const TILE_FALLBACK_ENABLED = viteEnv().VITE_TILE_FALLBACK_DISABLED !== 'true';

/**
 * 浏览器直连兜底开关（发布架构关键约束）：客户端零直连——
 * 发布模式（默认）下代理失败仅做同源代理图层间回退/降级提示，绝不切换浏览器直连上游；
 * 仅构建期显式 VITE_GEO_DIRECT_FALLBACK=true（无服务端环境的本地开发降级模式）时允许直连。
 * 运行时读取（非模块级常量）以允许测试按用例切换发布/降级模式（同 geospatial_fetch.overpassDirectEnabled）。
 */
export function browserDirectFallbackEnabled(): boolean {
  // B3758：运行时读取同样要走安全壳——这里正是 terrarium DEM 挂掉的那一行
  return viteEnv().VITE_GEO_DIRECT_FALLBACK === 'true';
}

/** Leaflet 格式（{s} 子域占位符） */
export const OSM_TILE_URL_DIRECT_LEAFLET = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
export const SATELLITE_TILE_URL_DIRECT_LEAFLET =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';

/** MapLibre 格式（URL 数组，OSM 三子域负载均衡） */
export const OSM_TILES_DIRECT_MAPLIBRE = [
  'https://a.tile.openstreetmap.org/{z}/{x}/{y}.png',
  'https://b.tile.openstreetmap.org/{z}/{x}/{y}.png',
  'https://c.tile.openstreetmap.org/{z}/{x}/{y}.png',
];
export const SATELLITE_TILES_DIRECT_MAPLIBRE = [
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
];

/** 服务端代理 URL（统一入口；f9a：新增 topo/terrarium 图层，服务端路由见 tile_proxy.ts） */
export const OSM_TILES_PROXY = ['/api/tiles/osm/{z}/{x}/{y}.png'];
export const SATELLITE_TILES_PROXY = ['/api/tiles/satellite/{z}/{x}/{y}.png'];
export const TOPO_TILES_PROXY = ['/api/tiles/topo/{z}/{x}/{y}.png'];
export const TERRARIUM_TILES_PROXY = ['/api/tiles/terrarium/{z}/{x}/{y}.png'];

/** Leaflet 单字符串格式的代理 URL（tileLayer url 不支持数组） */
export const OSM_TILE_URL_PROXY_LEAFLET = '/api/tiles/osm/{z}/{x}/{y}.png';
export const SATELLITE_TILE_URL_PROXY_LEAFLET = '/api/tiles/satellite/{z}/{x}/{y}.png';
export const TOPO_TILE_URL_PROXY_LEAFLET = '/api/tiles/topo/{z}/{x}/{y}.png';

/** OpenTopoMap 地形瓦片（z0-17，三子域）——Leaflet 格式直连 */
export const TOPO_TILE_URL_DIRECT_LEAFLET = 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png';

/** Terrarium DEM 瓦片（AWS S3 公开桶，z0-15）——MapLibre 格式直连 */
export const TERRARIUM_TILES_DIRECT_MAPLIBRE = [
  'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',
];

/** Terrarium 瓦片前缀（不含 /z/x/y.png）：服务端代理 / 直连 S3，dem_client 拼接用 */
export const TERRARIUM_TILE_PREFIX_PROXY = '/api/tiles/terrarium';
export const TERRARIUM_TILE_PREFIX_DIRECT = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium';

import { getRouteDecision } from './network_router';

/**
 * 运行时瓦片路由（用户需求：本地可直接访问 → 直连，不通 → 服务端代理）
 * 在构建期常量之上叠加运行时探测：
 * - 构建期显式关闭代理（VITE_TILE_PROXY_ENABLED=false）→ 恒直连（原行为）
 * - 运行时探测直连上游可达（network_router 缓存 10min）→ 直连（省代理往返）
 * - 默认/探测失败 → 服务端代理（发布架构不变）
 */

/** OSM 瓦片 URL（MapLibre 格式）——运行时路由决策 */
export function resolveOsmTiles(): string[] {
  if (getRouteDecision('tiles').mode === 'direct') return OSM_TILES_DIRECT_MAPLIBRE;
  return OSM_TILES_PROXY;
}

/** 卫星瓦片 URL（MapLibre 格式） */
export function resolveSatelliteTiles(): string[] {
  if (getRouteDecision('tiles').mode === 'direct') return SATELLITE_TILES_DIRECT_MAPLIBRE;
  return SATELLITE_TILES_PROXY;
}

/** Terrarium DEM 瓦片前缀——运行时路由决策（dem_client 拼接用） */
export function resolveTerrariumPrefix(): string {
  if (getRouteDecision('dem').mode === 'direct') return TERRARIUM_TILE_PREFIX_DIRECT;
  return TERRARIUM_TILE_PREFIX_PROXY;
}

/** Leaflet 格式 OSM（tileLayer url 单字符串） */
export function resolveOsmTileUrlLeaflet(): string {
  if (getRouteDecision('tiles').mode === 'direct') return OSM_TILE_URL_DIRECT_LEAFLET;
  return OSM_TILE_URL_PROXY_LEAFLET;
}

/** Leaflet 格式卫星 */
export function resolveSatelliteTileUrlLeaflet(): string {
  if (getRouteDecision('tiles').mode === 'direct') return SATELLITE_TILE_URL_DIRECT_LEAFLET;
  return SATELLITE_TILE_URL_PROXY_LEAFLET;
}

/** 代理不可用时运行期回退的触发状态码（Leaflet tileerror / MapLibre error.status） */
// 429：代理被自身限流（600 次/分钟）时同属代理不可用，也应触发回退直连
// 0：网络层失败（CORS/离线）；403/404：上游拒绝或瓦片缺失；5xx：上游故障
// 注：限流回退后直连流量不再走代理，代理 429 自然消退，无需持久化回退标记
export const TILE_FALLBACK_STATUSES = [0, 403, 404, 429, 502, 503, 504];
