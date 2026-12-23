# 管理员后台地图/DEM/地理数据源手工控制 — 规划

## 背景

用户需求（澄清后）：
1. **四个地图视图**：2D（OSM 街道）、增强（等高线+山体阴影）、卫星（Esri）、卫星3D（Cesium 可旋转）。默认选点→自动寻龙点穴阶段，地图均可用**国内源**（高德/百度/腾讯/天地图等）。
2. **DEM/山水/瓦片源**：仅当用户切到**卫星3D**（Cesium 3D 各角度查看）时才需要 DEM、地理山水数据、瓦片源。
3. **管理员可控**：各阶段数据源可选择（国内优先），支持**恒代理 / 恒直连**模式。
4. 用户点选位置后，需将**经纬度/bbox/地理标识**传给服务器做范围查找并展示（已实现，需确认覆盖）。
5. DEM 国内源由我规划（当前所有 DEM 源均为国外）。

## 现状勘察结论

| 视图 | 底图源 | 现状 |
|------|--------|------|
| 2D | OSM 街道（经 /api/tiles/osm 代理）| 服务端代理已支持高德→腾讯→OSM 降级链（tile_proxy.ts），但**不可管理员控制** |
| 增强 | OSM 街道 + 等高线/山体阴影叠加 | 已实现（TerrainMap.tsx:2796），非"没用" |
| 卫星 | Esri（经 /api/tiles/satellite 代理）| 服务端已支持高德卫星→Esri→OSM 降级链 |
| 卫星3D | Cesium baseLayer（/api/tiles/satellite 代理）| cesium_integration.ts:151；旋转已支持 |

- **客户端瓦片源**：`src/utils/tile_fallback.ts` 编译期常量 VITE_TILE_PROXY_ENABLED + 运行时 `getRouteDecision('tiles')` 探测（network_router.ts）
- **直连闸门**：`browserDirectFallbackEnabled()` = VITE_GEO_DIRECT_FALLBACK==='true'（构建期常量，发布默认关闭=恒代理）
- **DEM 源**：`dem_client.ts` 多源链 copernicus→terrarium→open-meteo（全国外），另有 open-topo-data
- **高德 key**：server/data/geo_keys.json 已有 1 个（geocode/周边检索用）；瓦片（街道/卫星）无需 key
- **管理员配置**：config.json + config_store.ts sanitizeConfigPatch 白名单 + SettingsTab
- **传递经纬度**：tile 按 z/x/y、dem 按 bbox、geocode 按关键字——已实现

## 方案

### 附带修复：增强模式等高线/山体阴影永远不显示（用户反馈"增强一直没用"）
**根因**：`useYinDerived.ts:62` 读取 `mainResult?.details?.demGrid`（期望 `{ data: number[][]; bounds }`），但引擎 `details.dem` 只写元数据（width/height/resolution/bbox，index.ts:885），**从不写 demGrid 高程矩阵** → demGridData 恒 undefined → 等高线（TerrainMap.tsx:2811 `viewMode==='enhanced' && demData`）与山体阴影（:2822 `demData`）永不渲染。
**修复**：`useYinDerived` 增加 `fullDemData` 入参（FengshuiYinPanel 已有），demGridData 优先从 fullDemData 构造 `{ data, bounds }`（缺省回退旧 demGrid 读取），等高线/山体阴影即可在分析后显示。

### 配置结构（config.json 新增 `map` 节点）
```typescript
interface MapSourceConfig {
  /** 瓦片源策略：china=强制国内(高德/腾讯/天地图) | global=强制全球(OSM/Esri) | auto=国内优先自动降级 */
  tileSource: 'auto' | 'china' | 'global';
  /** 3D 卫星瓦片源（Cesium baseLayer）：同 tileSource 语义 */
  satelliteSource: 'auto' | 'china' | 'global';
  /** DEM 源策略：auto(现有链) | china(国内可用源，当前暂无→保持 auto 行为并提示) | global(强制 copernicus) */
  demSource: 'auto' | 'china' | 'global';
  /** 地理编码源：auto | china(高德优先) | global(nominatim) */
  geocodeSource: 'auto' | 'china' | 'global';
  /** 客户端直连/代理：proxy=恒代理(发布默认) | auto=运行时探测 | direct=恒直连(开发/境内) */
  routeMode: 'proxy' | 'auto' | 'direct';
  /** 可选自定义瓦片 URL 模板（chinaTileUrl/globalTileUrl），空=用内置默认 */
  chinaStreetTileUrl?: string;
  chinaSatTileUrl?: string;
  globalStreetTileUrl?: string;
  globalSatTileUrl?: string;
}
```
默认值：`{ tileSource:'auto', satelliteSource:'auto', demSource:'auto', geocodeSource:'auto', routeMode:'proxy' }`（保持发布架构=恒代理+国内优先自动降级，零行为变化）。

### 服务端
1. **config_store.ts**：AppConfig 新增 `map?: MapSourceConfig`；DEFAULT_CONFIG 加默认；sanitizeConfigPatch 白名单加 map 字段（枚举校验）；configPublicView 暴露 map（非敏感）
2. **tile_proxy.ts**：新增 `resolveTileChain(kind, cfg)`——读取 config.map，按 tileSource 选源链：
   - china：高德→腾讯→天地图(可选)→OSM 兜底
   - global：Esri/OSM 优先
   - auto：现有高德→腾讯→OSM（国内优先=现状）
3. **geo_proxy.ts**：geocodeSource 控制高德 vs nominatim 优先级
4. **dem_proxy.ts**：demSource=global 时强制 copernicus 优先；china 时保持现有（无国内源，日志提示）

### 客户端
5. **新文件 `src/utils/map_source_config.ts`**：`fetchMapSourceConfig()` 从 `/api/content/map-source`（或复用 /api/admin/config 的公开视图）读取 map 节点，内存缓存 60s，失败回退默认值（不阻塞地图渲染）
6. **tile_fallback.ts**：`resolveOsmTiles/resolveSatelliteTiles/resolveTerrariumPrefix` 读取 map_source_config：routeMode 决定 proxy/direct，tileSource 决定选择具体源 URL
7. **network_router.ts**：`getRouteDecision` 增加 adminOverride——routeMode 非 auto 时直接返回管理员指定模式（跳过探测）
8. **cesium_integration.ts**：baseLayer URL 读取 satelliteSource + routeMode（admin 可控 3D 卫星源）
9. **SettingsTab.tsx**：新增「地图与数据源」区块——4 个下拉（瓦片/卫星/DEM/地理编码）+ 1 个模式选择（代理/自动/直连）+ 保存按钮（调 /api/admin/config）

### DEM 国内源规划（问题 4 由我规划）
当前无国内免费全球 DEM。务实方案：
- **china 选项保留**：当前实现为"与 auto 相同（现有链）+ 管理界面提示'暂无国内 DEM 源，使用自动降级'"
- 预留 `chinaDemUrl` 配置字段：未来有国内 DEM 服务商（如天地图高程/阿里 DataV 地形）时管理员直接填 URL 模板，服务端加解析适配
- 不做虚假"国内源"（诚实化红线）

### 传递经纬度覆盖确认
已实现：选点→bbox→/api/dem/copernicus + /api/tiles/*；geocode 关键字→/api/geo/*。规划中确认 **不新增传递机制**，仅保证管理员控制源后传递不变。

### 国内源范围（用户确认）
仅接入现有：高德、腾讯（瓦片，国内直达无 key）+ OSM/Esri（全球兜底）。**不新增百度/天地图**（墨卡托转换/政策成本高，非必需）。

### 恒直连模式（用户确认）
`routeMode='direct'` 同样支持生产发布（管理员可全局切恒直连），不限于开发。生产默认仍 `proxy`（客户端零直连红线由默认值保持）。

## 修改文件清单
- `server/config_store.ts`（类型+默认+白名单+公开视图）
- `server/routes/tile_proxy.ts`（源链按配置选择）
- `server/routes/geo_proxy.ts`（geocodeSource）
- `server/routes/dem_proxy.ts`（demSource）
- `server/routes/admin.ts`（config 读写已支持，白名单加 map）
- `src/utils/map_source_config.ts`（新建：客户端配置读取）
- `src/utils/tile_fallback.ts`（源选择+routeMode）
- `src/utils/network_router.ts`（adminOverride）
- `src/engine/fengshui/yang/cesium_integration.ts`（3D 卫星源）
- `src/components/panels/yin/useYinDerived.ts`（**增强模式 bug 修复**：fullDemData 入参）
- `src/components/panels/FengshuiYinPanel.tsx`（传 fullDemData 给 useYinDerived）
- `src/components/admin/SettingsTab.tsx`（后台 UI）
- 测试：`tests/server/config_store.test.ts`（map 白名单/默认）、`tests/utils/map_source_config.test.ts`（配置读取回退）、tile_proxy 源链测试、`tests/engine/yin_*`（增强模式 demGridData 构造）

## 实施步骤
- [ ] Step 0: **增强模式 bug 修复**（useYinDerived fullDemData → demGridData 构造，等高线/山体阴影可用）
- [ ] Step 1: config_store map 节点（类型/默认/白名单/公开视图）+ 单测
- [ ] Step 2: 客户端 map_source_config.ts 读取 + 单测
- [ ] Step 3: tile_proxy/geo_proxy/dem_proxy 按配置选源
- [ ] Step 4: network_router adminOverride + tile_fallback 接入
- [ ] Step 5: cesium_integration 3D 卫星源
- [ ] Step 6: SettingsTab 后台 UI（地图与数据源区块）
- [ ] Step 7: tsc + 全量 vitest + build + 实机验证

## 验证
- 后台切"强制国内"→ 服务端日志瓦片走高德/腾讯；切"强制全球"→ Esri/OSM
- 后台切"恒直连"→ 客户端瓦片请求直达（生产/开发均可）；"恒代理"→ 全走 /api/tiles
- 3D 卫星（Cesium）瓦片源随 satelliteSource 变化
- DEM demSource=global → copernicus 优先
- **增强模式修复**：分析后切增强 → 等高线/山体阴影可见
- tsc 0 错、全量测试、build 成功
