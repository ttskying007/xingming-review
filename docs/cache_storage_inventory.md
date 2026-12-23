# 缓存与存储盘点文档

生成日期：2026-08
用途：**全栈**缓存与存储盘点（服务端 + 客户端），回答"缓存如何设计和存储"。本文档扩展并取代 `docs/缓存清单.md`（该文档仅覆盖浏览器端，且 `xmsy_ai_chat_history` 条目记录为 localStorage，实际代码已为 sessionStorage，见下文 3.2）。

## 一、服务端进程级缓存（内存，进程重启即失）

统一实现：`server/engine_cache.ts` `createTtlCache<T>(maxEntries = 50, ttlMs = 10 分钟)`——Map 存 `{data, ts}`，读时校验 TTL，写时超上限删最旧键（LRU 简易策略）。

| 实例 | 位置 | 用途 | key 构成 | 特性 |
| --- | --- | --- | --- | --- |
| `engineResultCache` | server.ts L862 | 单引擎分析 API 结果去重 | 引擎侧传入 | 50 条 / 10 分钟 TTL |
| `baseChartCache` | server.ts L899 | 七政基础盘共享（5 个单引擎 API 同一生辰重复排盘去重） | `${birthDateTime}\|${lng}\|${lat}\|${tz}\|${g}\|${mStatus}` | 50 条 / 10 分钟 TTL；命中时 **structuredClone 深拷贝隔离**，防引擎侧 mutate 污染缓存 |
| `auditSnapshotCache` | server.ts L680 | AI 审计快照序列化结果复用 | sha1(`${birthKey}\|${auditTarget}\|${eventsKey}\|${AUDIT_SNAPSHOT_VERSION}`)，birthKey=出生时间/经纬度/性别 | 50 条 / 10 分钟 TTL；`AUDIT_SNAPSHOT_VERSION="v2"` 防旧快照命中新逻辑 |

另：`cachedGeminiApiKey`（server.ts L48-50）惰性缓存——首次读取 `config.json → env GEMINI_API_KEY` 后缓存于模块变量，避免每请求读盘；**config.json 改动需重启进程生效**。

## 二、服务端磁盘缓存（可清理）与数据存储（持久）

### 2.1 服务端磁盘缓存区（server/data/ 下，均带 TTL 清扫与内存辅助结构）

| 目录 | 模块 | 内容 | TTL | 磁盘预算 / 内存辅助 | 清扫 |
| --- | --- | --- | --- | --- | --- |
| `server/data/geo_cache/` | geo_cache_store.ts | geohash6 单元 JSON（按 categoryFingerprint 分目录；key = `指纹:cellKey`） | 24h | 512MB（`DISK_CAP_BYTES`），超限 LRU 至 80%；内存 LRU 256 条 / 30min | `sweepGeoDiskCache` 定时 1h |
| `server/data/tile_cache/` | routes/tile_proxy.ts | 地图瓦片 `{layer}/{z}/{x}/{y}.png` | 24h | 内存瓦片 LRU 1000 条 + geocodeCache（地址→瓦片）10min | `sweepTileDiskCache` 定时 1h（mtime 超 TTL 删除 + 损坏文件清理） |
| `server/data/dem_cache/` | routes/dem_proxy.ts | DEM 高程网格 `{key}.json`（sha1(量化 bbox\|分辨率\|宽高)） | 30 天 | 内存 GeoTIFF 实例 LRU 8 张 / 10min | `cleanupOldDemCache`（30 天 TTL） |

另有两处**进程内辅助缓存**（不落盘，随模块生命周期，不随磁盘区清理）：

- `routes/geo_proxy.ts`：**响应缓存** `cache`（Map，CACHE_TTL=30min、CACHE_MAX=40 条，key=`op:`+QL；含 `gridInFlight` single-flight，同 QL 并发合并为一次出站请求）。**本次盘点补录。**
- `routes/dem_proxy.ts`：**失败冷却** `failCoolDown`（Map，出站失败源 30min 内不再重试，防雪崩）。**本次盘点补录。**

### 2.2 服务端数据存储（磁盘，持久）

| 文件 | 内容 | 说明 |
| --- | --- | --- |
| `server/data/license_data.json` | 七表：`devices`（设备指纹）/ `redemptions`（核销台账，nonce 主键）/ `grants`（设备模块授权，同模块顺延合并）/ `users` / `userGrants`（用户模块授权）/ `moduleFlags` / `auditLogs`（后台操作审计） | `storeFilePath()` 支持 `LICENSE_DATA_FILE` 环境变量重定向；兑换码**生成不入库**，核销后才写台账 |
| `server/data/config.json` | admin 账号、`license.enforce`/`userEnforce`、注册/短信/邮件/Gemini 配置 | 后台可改（update-config 写 auditLogs） |
| `server/data/knowledge_base.json` | 知识库（127 行） | 引擎条文/词条检索用 |

## 三、客户端缓存与存储（浏览器）

### 3.1 三层缓存 `src/utils/cache_service.ts`

架构：MemoryCache（会话级）→ PersistentCache（IndexedDB 跨会话）→ `cacheManager`（全局单例门面，读先内存后 DB 并回填内存、写双写、失效双清）。**所有读操作 try-catch，任何层失败静默降级为 miss，不中断宿主流程**。

- **MemoryCache**：Map，100 条上限，默认 TTL 30 分钟（可覆写），LRU 简易淘汰最旧；`invalidate(pattern)` 支持 `*` glob 通配（转正则锚定）。
- **PersistentCache**：IndexedDB 库 `xmsy_cache` / store `computed_data`（v1）；默认 TTL 7 天（可覆写，单位天）；500 条上限，超限按写入时间淘汰最旧（异步不阻塞）；写入前 JSON 深克隆剔除不可克隆属性；`getStats()` 的 sizeEstimate 恒 0（未实现字节估算）。
- **key 设计**（`cache_service.ts` 导出）：
  - `ANALYSIS_SCHEMA_VERSION='v4'（2026-08-28 三主系批算轴报告结构变更升版）`（v2 增 dadingResult；v3 增 shaozi/tieban/kinship/flow/calcSteps 字段）——版本递增使旧缓存自然失效。
  - `YIN_ANALYSIS_SCHEMA_VERSION='v1'`。
  - `buildAnalysisCacheKey`：`analysis:{schemaVer}:{birthDate}:{birthTime}:{gender}:{lng}:{lat}:{siyuAlgorithm}:{mansionSystem}:{dn1/dn0}:{limitMode}:{sourceEdition}:{ziweiMode}`（12 参数）。
  - `buildYinAnalysisCacheKey`：`yin:{ver}:{lat}:{lng}:{radiusKm}:{gridSize}`（5 参数）。

### 3.2 浏览器端业务存储（用户数据 / 鉴权 / 会话）

localStorage：

| key | 内容 | 分类 | 生命周期 |
| --- | --- | --- | --- |
| `xmsy_case_library` | 命例库 | **用户数据** | 永久；配额满裁剪至最近 10 条 |
| `xmsy_license_device` / `xmsy_license_token` / `xmsy_license_user` | 设备指纹/授权令牌/用户信息（licenseStore） | 鉴权（token 敏感） | 永久；enforce=false 时零感知降级 |
| `store_manual_shas` | 门店手工外煞标注 | **用户数据** | 永久 |
| `yin_overrides:*` / `env_features:*` | 阴宅覆盖标注 / 阳宅外环境标注（key 含 bbox 指纹，中心点 2 位小数网格化约 1.1km 格） | **用户数据** | 永久 |
| `fs_osm_*` | OSM 地理要素缓存 | 缓存类 | 24h TTL |
| 其余（沿用 `docs/缓存清单.md`）：`xmsy_logs_v1`、`luopan_size_*`、`fengshui_home_floorplan_current/_saved`、`fengshui_saved_*`、`custom_passages:v1`、`xmsy_saved_charts`、`xmsy_spatial_locations_v1` | 日志/偏好/户型/保存结果/条文/命盘/标注 | 用户数据（日志为缓存类） | 永久 |

sessionStorage：

| key | 内容 | 说明 |
| --- | --- | --- |
| `admin_token` | 管理端令牌 | 会话级，关浏览器失效；读端双兼容（sessionStorage 优先，localStorage 遗留旧值迁移后删除） |
| `xmsy_ai_chat_history` | AI 对话消息 + suggestions | 会话级（**修正 `docs/缓存清单.md` 中记录为 localStorage 的旧条目**，AIChatPanel.tsx 实际读写 sessionStorage） |
| `xmsy_ai_chat_audit_mode` | 审计模式开关（'1'/'0'） | 会话级，与对话历史双 key 保持同步 |

IndexedDB：

| 库 | store | 内容 | 治理 |
| --- | --- | --- | --- |
| `xmsy_cache` | computed_data | 命理/阴宅分析结果缓存 | 500 条 / 7 天（见 3.1） |
| `fengshui-dem-cache` | dem-grids | DEM 高程瓦片（Float32 网格） | 200MB 配额，超限淘汰最旧至 80%；DB_VERSION=2（2026-08 DEM 精度升级：放开瓦片钳制 + 新增 Copernicus GLO-30 源），升级时旧缓存整体作废重建 |

「清除本地缓存」行为（`src/utils/clear_cache.ts` + 设置抽屉）：仅清 3 类缓存（`fs_osm_*`、`fengshui-dem-cache`、`xmsy_cache`），**保留**全部用户数据/偏好/鉴权；逐项 try-catch，单项失败不影响其余。

## 四、格式-位置-设计意图-生命周期矩阵

| 存储 | 格式 | 位置 | 设计意图 | 生命周期 / 容量 |
| --- | --- | --- | --- | --- |
| engineResultCache | Map（内存） | server.ts | 单引擎结果去重 | 50 条 / 10 分钟 TTL / 进程期 |
| baseChartCache | Map（内存） | server.ts | 5 引擎共享基础盘，structuredClone 防污染 | 50 条 / 10 分钟 TTL / 进程期 |
| auditSnapshotCache | Map（内存） | server.ts | 审计快照序列化去重 | 50 条 / 10 分钟 TTL / 进程期 |
| cachedGeminiApiKey | 模块变量 | server.ts | 避免每请求读盘 | 进程期（改配置需重启） |
| license_data.json | JSON 文件 | server/data/ | 许可数据七表 | 永久（`LICENSE_DATA_FILE` 可重定向） |
| config.json / knowledge_base.json | JSON 文件 | server/data/ | 配置 / 知识库 | 永久 |
| geo_cache/ | JSON 文件 | server/data/geo_cache/ | geohash 单元复用 | 24h TTL / 512MB 预算 / 定时 1h 清扫 |
| tile_cache/ | PNG 文件 | server/data/tile_cache/ | 地图瓦片复用 | 24h TTL / 定时 1h 清扫 |
| dem_cache/ | JSON 文件 | server/data/dem_cache/ | 高程网格复用 | 30 天 TTL |
| geo_proxy 响应缓存 | Map（内存） | routes/geo_proxy.ts | 同 QL 出站去重 | 40 条 / 30min / 进程期 |
| dem_proxy 失败冷却 | Map（内存） | routes/dem_proxy.ts | 出站失败防重试 | 30min / 进程期 |
| MemoryCache | Map（内存） | cache_service.ts | 会话级快速访问 | 100 条 / 默认 30 分钟 / 页面会话 |
| PersistentCache | IndexedDB | xmsy_cache/computed_data | 跨会话分析缓存 | 500 条 / 默认 7 天 |
| DEM 瓦片 | IndexedDB | fengshui-dem-cache/dem-grids | 高程瓦片复用 | 200MB / 30 天 / v2 作废 |
| fs_osm_* | localStorage | geospatial_fetch | 地理要素摘要 | 24h TTL |
| 用户数据类（命例库/标注/户型/条文等） | localStorage | 各 store/panel | 用户创作数据 | 永久，5MB 配额 |
| 鉴权（license 三 key / admin_token） | localStorage / sessionStorage | licenseStore / admin_token.ts | 会话与设备鉴权 | 永久（token 敏感）/ 会话级 |
| 对话与审计开关 | sessionStorage | AIChatPanel | 会话内恢复 | 会话级 |

## 五、风险提示

1. **localStorage 5MB 配额**：命例库增长 + 标注数据（bbox 指纹仓）多时可能超限，写入静默失败（现有代码 try-catch 吞错），用户感知为"数据丢失"。缓解：命例库已裁剪至最近 10 条，但标注类无上限。
2. **IndexedDB 被清空 → 缓存雪崩**：用户手动清浏览器数据或存储压力被浏览器回收后，`xmsy_cache`/`fengshui-dem-cache` 整体失效，首次访问需全量重算/重拉（DEM 瓦片重拉量大，体感明显）。
3. **跨域隔离**：开发端口（如 5173）与生产域名数据互不共享；本地 IndexedDB 数据无法随部署迁移。
4. **服务端缓存 key 不统一**：三个 TTL 缓存各自拼 key（`|` 连接 vs sha1），无统一前缀/版本常量，扩容时易漏。
5. **版本号分散管理**：`ANALYSIS_SCHEMA_VERSION=v4` / `YIN=v1` / `AUDIT_SNAPSHOT_VERSION=v2` / DEM `DB_VERSION=2` 四处手工维护，漏递增会命中旧逻辑（已踩过：v2→v3 因 dadingResult 缺字段面板报错；v3→v4 因三主系批算轴报告结构变更）。
6. **内存缓存引用泄漏**：`engineResultCache<any>` 直接返回引用（仅 baseChartCache 做了 structuredClone），若引擎侧 mutate 返回值会污染缓存。
7. **geminiApiKey 惰性缓存**：生产换 key 后不重启不生效，可能误报"API Key 无效"。

## 六、优化建议（待用户反馈后实施）

1. **服务端缓存 key 规范化**：统一 `${cacheNamespace}:${birthKey}:${configFingerprint}` 前缀，`config.json` 变更（update-config）时批量失效。
2. **缓存版本统一管理**：收敛到单一 `CACHE_VERSIONS` 常量（分析/阴宅/审计/DEM 四处），一处递增。
3. **服务端缓存可观测**：`/api/admin` 增加 cache-stats 端点（命中/容量），辅助调 TTL。
4. **PersistentCache 字节估算**：`sizeEstimate` 恒 0，可结合 JSON 序列化长度估算，设置面板展示占用。
5. **TTL 分层**：基础盘类（复用率最高）可放宽至 30 分钟，结果类维持 10 分钟，降低重复计算。

## 变更记录

- 2026-08：初版（全栈盘点，扩展 `docs/缓存清单.md`；修正 AIChatPanel 消息存储位置为 sessionStorage；新增服务端侧全部缓存与存储）。
- 2026-08-09：补录服务端磁盘缓存三区（geo/tile/dem，含 TTL/预算/清扫）与两处进程内辅助缓存（geo_proxy 响应缓存 40 条/30min、dem_proxy 失败冷却 30min）。
6. **内存缓存引用泄漏**：`engineResultCache<any>` 直接返回引用（仅 baseChartCache 做了 structuredClone），若引擎侧 mutate 返回值会污染缓存。
7. **geminiApiKey 惰性缓存**：生产换 key 后不重启不生效，可能误报"API Key 无效"。

## 六、优化建议（待用户反馈后实施）

1. **服务端缓存 key 规范化**：统一 `${cacheNamespace}:${birthKey}:${configFingerprint}` 前缀，`config.json` 变更（update-config）时批量失效。
2. **缓存版本统一管理**：收敛到单一 `CACHE_VERSIONS` 常量（分析/阴宅/审计/DEM 四处），一处递增。
3. **服务端缓存可观测**：`/api/admin` 增加 cache-stats 端点（命中/容量），辅助调 TTL。
4. **PersistentCache 字节估算**：`sizeEstimate` 恒 0，可结合 JSON 序列化长度估算，设置面板展示占用。
5. **TTL 分层**：基础盘类（复用率最高）可放宽至 30 分钟，结果类维持 10 分钟，降低重复计算。

## 七、2026-08-14 盘点补充（需求⑤⑥对账）

### 7.1 风水四模块端点均未接入服务端缓存（需求⑥ gap，已确认）

`/api/fengshui/yang`（server.ts L1227）、`/api/fengshui/qi-flow`（L1268）、`/api/fengshui/yin`（L1290）、`/api/fengshui/luopan`（L1317）**全部直接计算并返回，未走 `engineResultCache`/`baseChartCache` 进程缓存**；仅 `/api/fengshui/terrain`（L1331）有自有 `demCache`（内存 TTL）。浏览器端 `cache_service.ts` 亦只有命理 `buildAnalysisCacheKey`（12 参）与阴宅 `buildYinAnalysisCacheKey`（5 参）两类——**阳宅/门店/居家户型（floorplan）分析结果既无服务端缓存也无浏览器持久缓存**。结论：需求⑥中"阴宅/阳宅/门店/居家风水无缓存"属实。

### 7.2 画像 IP/地域：后端已就绪，前端展示 gap（需求⑤，本次已修复）

- 后端链路完整：`activityLog.ts` 服务端解析 IP（`parseClientIp`，TRUST_PROXY 采信 xff）→ `resolveIpRegion`（高德→离线降级，10min TTL）→ `recordActivity` 落盘 `ip/ipRegion` → admin `getUserProfileView`/`listAnalyticsUsers` 透传（含 `topRegions` 聚合）。
- 前端 gap：`ProfileTab.tsx` `RecentActivityRow` 类型已含 `ip?/ipRegion?` 但未渲染——已补渲染 IP/地域列（`loc = r.ipRegion || r.ip`，MapPin 图标，cyan 高亮），重新构建后生效。
- 注意：`activityLog` 仅记录**登录态 userId**（未登录 sessionId 占位，双空不落盘）；地域解析失败静默降级，`ipRegion` 可能为空。

## 变更记录

- 2026-08：初版（全栈盘点，扩展 `docs/缓存清单.md`；修正 AIChatPanel 消息存储位置为 sessionStorage；新增服务端侧全部缓存与存储）。
- 2026-08-09：补录服务端磁盘缓存三区（geo/tile/dem，含 TTL/预算/清扫）与两处进程内辅助缓存（geo_proxy 响应缓存 40 条/30min、dem_proxy 失败冷却 30min）。
- 2026-08-14：盘点补充（需求⑤⑥对账）——确认风水四模块端点（yang/qi-flow/yin/luopan）无服务端缓存、浏览器亦无阳宅/门店/居家缓存；画像 IP/地域后端就绪、前端 RecentActivityRow 已补渲染。
