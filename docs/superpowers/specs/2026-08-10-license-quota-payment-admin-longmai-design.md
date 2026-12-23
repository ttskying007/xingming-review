# 次数授权 + 收款对接 + 后台重构 + 龙脉修复 设计文档

日期：2026-08-10
状态：已获用户批准（2026-08-10，方案A：四阶段顺序交付）

## 1. 背景与目标

四项新需求，合并为一个大项目（单一 spec + 单一 plan），按依赖顺序分 4 阶段交付：

1. **次数授权（需求①）**：增加按模块使用次数的授权方式，与现有时间制兑换码并行，同样走发码链路。
2. **收款对接（需求②）**：个人收款码收款，用户提交交易单号，后台待确认列表提醒管理员确认授权。
3. **后台 UI 重构（需求③）**：管理员界面内容与可视化全面优化——缓存与存储展示、用户画像、用户管理、模块上下线、发码等。
4. **龙脉修复（需求④）**：阴宅寻龙龙脉线多乱、转折大且反复、几乎画满全图——识别与渲染双端修复，转折 ≤10（理想 3-6）、仅几根、平顺平滑。

用户已确认的关键决策：

- **组织方式**：合并为一个大项目；方案A 四阶段顺序交付（龙脉修复 → 次数授权引擎 → 收款对接 → 后台 UI 重构），每阶段独立验证。
- **次数码格式**：次数/时间二选一——次数码 `XM-MOD-100N`（无时间限制，用完即止）；时间码 `XM-MOD-30D` 保持现状。
- **一次定义**：一次完整分析（排盘/寻龙/查形等核心 API 成功返回）= 1 次；服务端按 MODULE_MOUNTS 映射权威扣减；离线时前端本地缓存扣减，联网后以服务端为准同步。
- **收款凭证**：用户扫码付款后输入交易单号文本提交。
- **后台提醒**：手动刷新查看待确认列表（不做自动轮询）。
- **确认后动作**：直接补授权 **或** 自动发码，两种都支持（后台可配置 confirmMode）。
- **UI 范围**：框架重做 + 数据概览大盘（统计卡片 + 图表），再深化各 Tab。

设计决策点（本 spec 定案，后台均可配）：

- **D1 主脉渲染上限**：渲染端主脉仅画 strength top3，其余降级 branch 渲染（报告文字仍保留全部龙脉）。
- **D2 双轨语义**：同一模块时间码与次数码并存时，「时间未到期 **或** 次数未用完」任一有效即可用；扣次**只扣次数轨**，纯时间轨不扣。
- **D3 收款确认默认**：confirmMode 默认 `grant`（直接补授权），默认 30 天；可切 `code` 模式自动生成兑换码。
- **D4 图表实现**：后台大盘图表用自绘 SVG 轻量组件（零新依赖，与项目零外部依赖策略一致）。
- **D5 扣次同步**：服务端扣减后重签 JWT 写入响应头 `X-License-Token`；前端拦截更新 + 本地缓存离线兜底。

## 2. 架构总览

```
┌─ 前端 ────────────────────────────────────────────────┐
│ ModuleGate(收款码+提交单号+剩余次数)                     │
│ licenseStore(双轨判定/本地扣次/响应头同步)               │
│ AdminPanel(侧边栏分组)                                  │
│  Overview(大盘卡片+SVG图表)  PaymentsTab(新·待确认)      │
│  CodesTab(次数档发码)  UsersTab(画像)  CachesTab(存储)   │
└──────────┬────────────────────────────────────────────┘
           │ /api/*  /api/admin/*
┌──────────▼────────────────────────────────────────────┐
│ server                                                │
│  license_core.ts   LicenseGrant+quota/used, N码变体     │
│  middleware/quotaGuard.ts  扣次中间件(新,按MODULE_MOUNTS)│
│  data_store.ts    PaymentOrder + consumeModuleCount     │
│  routes/auth.ts   redeem 双轨解析(旧码零影响)           │
│  routes/license.ts pay/orders 提交与查询                │
│  routes/admin.ts  pay-orders + stats/overview+timeseries│
│  config_store.ts  payment 配置白名单                    │
└────────────────────────────────────────────────────────┘
```

## 3. 阶段 1：龙脉修复（需求④）

### 3.1 根因（已核实）

- **平原模式「以水定龙」**：`extractFlatDragonVeins` 对**每条水系**（最多 15 条，含小水沟）在其凸岸偏移生成一条「水龙」（红橙），另补最多 5 条微地形辅助脉——数量无上限，必然满图。
- **转折无约束**：凸岸偏移基于水系每点法线偏移，路径锯齿状；识别端与渲染端均无转折数硬上限。
- **渲染**：主脉全显 3px；多条水龙被判 main 后全部以主脉样式绘制。

### 3.2 识别端（src/engine/fengshui/yin/dragon_vein.ts）

| 改动 | 内容 |
|---|---|
| 新增导出纯函数 `limitTurns(path, maxTurns=8, thresholdDeg=30)` | 遍历路径累计转向角；超过 maxTurns 个有效转折（>30°）时从超限点截断并以直连+平滑收尾；返回新路径。山龙与水龙路径统一应用（smoothPath 之前） |
| 水系预过滤 | 平原模式 `waterFeatures` 先过滤 `wf.path.length >= 8` 再参与凸岸偏移 |
| 龙脉数量上限 | 新增 `MAX_FLAT_VEINS = 6`；水系转脉循环达到上限即 break；微地形辅助脉改为「flowAcc ≥ flatFlowThreshold 的 peak 且 `slice(0,3)`」 |
| 凸岸路径降噪 | `rawDragonPath` 生成后先做一次 Douglas-Peucker 抽稀（容差 0.0004°≈45m）再走 verifiedPath 验证，消除锯齿 |
| 转折惩罚 | 强度计算后：路径上每处 >45° 转折（`isTurningPoint`）扣 5 分，扣减下限为原强度一半——多转折脉难以升 main |

### 3.3 渲染端（src/components/visualizations/terrain_map/terrain_map_helpers.ts）

| 改动 | 内容 |
|---|---|
| 新增 `limitVeinTurns(path, maxTurns=6, hardMax=10, thresholdDeg=30)` | `simplifyVeinPath` 之后对 main/branch 龙脉应用：扫描转折点索引，若超过 maxTurns 则仅保留前 maxTurns 个转折点，其余折点删除（前后直连）；任何情况下转折数不超 hardMax=10。**仅应用于龙脉**（level main/branch），水法路径（绿蓝）只做平滑不裁剪 |
| 主脉上限 | `drawVeinPolylines` 中 `mains` 取 strength top3 渲染，其余按 branch 样式绘制（降级而非隐藏，保证视觉连续） |
| 平滑加强 | main/branch polyline `smoothFactor: 2.5 → 3` |

### 3.4 测试（tests/engine/fengshui/yin/dragon_vein_quality.test.ts，新增）

- 断言（复用现有 yin fixtures 的山地/平原样例 + 新增满图复现样例）：
  - 每条龙脉 `isTurningPoint(path, i, 30)` 计数 ≤ 10（理想 ≤6）
  - 平原模式龙脉总数 ≤ 6
  - 相邻段方向变化均值 < 25°（平顺平滑量化）
- 渲染端 `limitVeinTurns` 纯函数单测：构造 20 转折路径 → 输出 ≤10 且首尾保留。

## 4. 阶段 2：次数授权引擎（需求①）

### 4.1 数据结构（server/license_core.ts）

```ts
export interface LicenseGrant {
  module: LicenseModuleId;
  /** 时间制到期时刻；次数制置 0（不参与时间判定） */
  expiresAt: number;
  /** 次数制：总次数（时间制缺省） */
  quota?: number;
  /** 次数制：已用次数 */
  used?: number;
}

export interface RedeemInfo {
  module: string;      // 单模块；组合码为 '+' 连接（现状保持）
  days: number;        // 时间码天数；次数码为 0
  quota?: number;      // 次数码总额；时间码缺省
  nonce: string;
}
```

- `parseRedeemCode(code, secret): RedeemInfo | null` **双轨验签**（存量旧码零影响）：
  1. 先按次数码解析：段 `XM-<MODS>-<N>N-<NONCE8>-<SIG10>`，SIG = HMAC(secret, `${modules}|${quota}|${nonce}`)，quota 校验为正整数 ≤ 100000。
  2. 验签失败再按时间码解析（现状逻辑，SIG = HMAC(secret, `${modules}|${days}|${nonce}`)，逐字节不变）。
  3. 两者都失败返回 null。
- 辅助 `isGrantActive(g, now)`：`g.quota == null ? g.expiresAt > now : (g.used ?? 0) < g.quota`（次数制不看 expiresAt）。
- `grantCoversModule` 现状不变（家族大包展开命中子模块）。

### 4.2 数据层（server/data_store.ts）

| 改动 | 内容 |
|---|---|
| `mergeGrants(grants, modules, days, quota?, now)` | 签名扩展（向后兼容现有调用）：同模块合并——时间制顺延现状不变；次数制 `quota` 累加、`used` 取已合并轨累计（新轨 used=0）；时间制与次数制并存时互不干扰（同一 module 允许两条轨：一条 expiresAt 时间轨 + 一条 quota 次数轨）。`applyRedemption` 透传 `info.quota` 到 mergeGrants（次数码 days=0 时走次数轨合并，**不产生 0 天时间轨**） |
| `getActiveGrants` / `getActiveUserGrants` | 过滤条件改为 `isGrantActive(g, now)`（双轨判定） |
| 新增 `consumeModuleCount(data, target, module, userId?)` | 对 `grants[target]`（userId 时 `userGrants`）中第一个「覆盖 module（含 MODULE_FAMILY 展开）且次数轨剩余 > 0」的轨执行 `used += 1`，返回 `{ remaining, total, target, userId? }`；无可用次数轨返回 `{ remaining: 0 }`。**只扣次数轨**（D2） |
| `LicenseStoreData` 扩展 | `payOrders?: Record<string, PaymentOrder>`（阶段 3 用，此阶段仅加字段声明） |

### 4.3 扣次中间件（server/middleware/quotaGuard.ts，新增）

- `export function consumeQuota(moduleId: LicenseModuleId): RequestHandler`
- 挂载方式：`server.ts` 中对 `MODULE_MOUNTS[moduleId]` 的每个路径注册 `consumeQuota(moduleId)`（家族键 mingli/fengshui 不挂载，子模块路径已覆盖）。
- 行为：
  1. 解析 `Authorization: Bearer <jwt>`（verifyToken）；失败（匿名/过期）直接放行（维持现状匿名策略，不拦截）。
  2. 检查该模块双轨有效性：任一轨有效 → 放行；仅次数轨且剩余为 0 → `403 { error: 'QUOTA_EXHAUSTED' }`。
  3. `res.on('finish')` 且 `statusCode < 400` 时：若命中次数轨（需扣减）→ `consumeModuleCount` 扣 1 次 → 重签 JWT（grants 同步最新 used）写入 `res.setHeader('X-License-Token', newToken)`；**不 await、不阻塞响应体**（同步内存操作，saveStore 走现有节流）。
  4. 时间轨有效时仅放行不扣（纯时间轨使用不消耗次数）。
- 幂等与降级：中间件内部 try/catch，任何异常仅 console.warn 并放行（授权检查失败不阻断核心分析功能）。

### 4.4 前端（src/stores/licenseStore.ts + ModuleGate.tsx）

| 改动 | 内容 |
|---|---|
| `hasModule(module)` | 补充次数轨判定：`grants.some(g => grantCoversModule(g.module, module) && isGrantActive(g))`（时间未到期 OR 次数未用完） |
| `decodeTokenPayload` 展示 | grants 展示剩余次数（`quota - used`） |
| 本地扣次缓存 | localStorage key `xmsy_local_quota_<deviceId>` → `{ [module]: { used, quota, ts } }`；核心 API 调用成功即 `used+1`（服务端权威，本地为离线兜底） |
| 响应头同步 | 封装的 fetch 捕获 `X-License-Token` → 覆盖本地 token + grants（联网后以服务端为准） |
| ModuleGate | 锁定卡显示「剩余 N 次」；次数耗尽显示「次数已用完」并提供重新购买入口 |

### 4.5 后台发码（server/routes/admin.ts + CodesTab.tsx）

- `generate-codes` 端点入参扩展：`{ module, days?, quota?, count }`（days 与 quota 二选一，两者都空默认 30D；quota 范围 1-100000；count ≤ 1000 现状保持）。
- CodesTab 发码表单：类型切换「时间码（默认 30 天）/ 次数码（10/50/100/自定义）」；列表增加「类型」列（D/N 标签）。

### 4.6 测试

- `license_core.test.ts` 扩展：N 码生成/解析、双轨验签、旧时间码回归（逐字节验签零影响）、quota 边界（0/负数/超限）。
- `data_store.test.ts` 扩展：mergeGrants 双轨合并（同模块时间+次数并存、次数累加）、consumeModuleCount 家族轨扣减、剩余归零。
- quotaGuard 集成测试：次数耗尽 403、成功扣减、响应头重签、时间轨不扣。

## 5. 阶段 3：收款对接（需求②）

### 5.1 数据模型（server/data_store.ts）

```ts
export interface PaymentOrder {
  id: string;              // P-<ts>-<rand4>
  deviceId: string;
  userId?: string;
  module: string;          // 目标模块（含家族大包）
  amount?: number;         // 用户自填金额（可选）
  payChannel: 'personal';
  status: 'pending' | 'confirmed' | 'rejected';
  submittedAt: number;
  confirmedAt?: number;
  note: string;            // 用户填写的交易单号（必填，≤64 字符）
  adminNote?: string;
  grantedCode?: string;    // code 模式确认时生成的兑换码
}
```

- 辅助函数：`listPayOrders(status?)`（按 submittedAt 倒序）、`getPayOrder(id)`、`setPayOrderStatus(id, status, patch)`。

### 5.2 配置（server/config_store.ts）

```ts
export interface PaymentConfig {
  personalQrImage?: string;   // 收款码图片（URL 或 dataURI）
  personalQrText?: string;    // 收款码说明文案
  confirmMode: 'grant' | 'code';  // 默认 'grant'（D3）
  defaultDays: number;        // grant 模式授权时长，默认 30
  defaultQuota: number;       // code 模式次数码配额，默认 100
}
```

- `sanitizeConfigPatch` 白名单新增 `payment` 字段（沿用 pick 模式）。
- `configPublicView` 不含 payment（仅后台可见）；新增公共端点 `GET /api/license/pay/info` 返回 `{ enabled, personalQrImage?, personalQrText? }`（不暴露模式/默认值等后台参数）。

### 5.3 用户 API（server/routes/license.ts）

- `POST /api/license/pay/orders`：`{ module, note, amount? }`（deviceId 从请求头/body 取）→ 校验 module 合法、note 非空且 ≤64 → 创建 pending 订单 → 返回 `{ order }`。
- `GET /api/license/pay/orders?deviceId=` → 该设备的订单列表（含状态）。
- 现有 `/pay/wechat`、`/pay/alipay` 501 占位不动。

### 5.4 后台 API（server/routes/admin.ts）

- `GET /api/admin/pay-orders?status=pending|confirmed|rejected|all` → 列表（join 用户信息：注册时间/来源/邮箱手机）。
- `POST /api/admin/pay-orders/:id/confirm`：body `{ adminNote?, grantDays?, grantQuota? }` → 按 `config.payment.confirmMode`：
  - `grant`：**直接 `mergeGrants` 写入订单 deviceId/userId 轨道（不经 applyRedemption，不写 redemptions 台账——订单确认授权不是码核销）**；时长取 `grantDays ?? defaultDays`（>0 时）或次数 `grantQuota ?? defaultQuota`（**二者由 body 显式指定其一**；两者皆空按默认 grant 30 天）。
  - `code`：生成兑换码（时间码 defaultDays 或次数码 defaultQuota，跟随 body 显式指定）→ `grantedCode` 存订单 → 响应返回码（管理员复制转发给用户）。
  - 成功即 `appendAudit`（含订单号、动作、操作人）。
- `POST /api/admin/pay-orders/:id/reject`：body `{ adminNote? }` → 状态 rejected + 审计。
- `getStats` 增加 `pendingPayOrders` 计数。

### 5.5 用户侧入口（src/components/panels/ModuleGate.tsx + licenseStore）

- ModuleGate 购买流程改为三段式：**① 查看收款码**（`GET /api/license/pay/info`，展示收款码图+说明）→ **② 提交凭证**（选择模块 + 交易单号 + 可选金额 → `POST /api/license/pay/orders`）→ **③ 查询状态**（`GET /api/license/pay/orders` 展示订单列表与状态徽标）。
- licenseStore 增加 `payInfo` / `submitPayOrder` / `listPayOrders` action。

### 5.6 后台 PaymentsTab（src/components/admin/PaymentsTab.tsx，新增）

- 待确认列表（status=pending）+ **手动刷新按钮** + 侧边栏 pending 数徽标（AdminPanel 加载时拉取一次）。
- 行操作：确认（弹窗选「补授权」——输入天数或次数；或「自动发码」——生成码并展示复制）+ 拒绝（填备注）。
- 历史列表（confirmed/rejected，含 grantedCode 展示）。

### 5.7 测试

- pay 订单流转集成测试：提交 → 待确认 → confirm(grant 模式授权落库) / confirm(code 模式返回码可核销) / reject；非法 module、空 note、超长 note 校验。
- `pay/info` 脱敏：不含 confirmMode/defaultDays。

## 6. 阶段 4：后台 UI 重构（需求③）

### 6.1 布局重构（src/components/admin/AdminPanel.tsx）

- 侧边栏分组（Icon + 分组标题）：**概览** overview；**运营** users / codes / payments(新) / modules；**系统** caches / api / logs / settings。
- `payments` 侧边栏项显示待确认数量徽标（红色圆点 + 数字，进入后台时拉取一次，切 Tab 不自动刷新——符合手动刷新决策）。

### 6.2 大盘（src/components/admin/OverviewTab.tsx 重构 + charts.tsx 新增）

- 统计卡片行（复用 box/boxStyle）：总用户、7 天活跃用户、设备数、累计核销码、有效授权数（双轨计数）、待确认支付订单（点击跳转 payments Tab）。
- 图表区（自绘 SVG，零依赖——D4）：
  - `src/components/admin/charts.tsx`：`BarChart`（营收/激活按日聚合）、`LineChart`（趋势）、`DonutChart`（分布占比）、`HBarChart`（模块授权数）；统一 props `{ data, height?, accent? }`，暗色主题与现有 box 风格一致。
  - 四图：营收趋势（近 30 天 confirmed 订单按日，柱状）、授权激活趋势（近 30 天兑换核销 + 确认授权数，折线）、模块使用分布（各模块双轨授权数，横向条形）、存储占用（geo/tile/通用缓存条目数与字节，donut 或条形）。
- 保留引擎健康 / 配置检查 / 限流快照（现状三块）。
- 新端点：
  - `GET /api/admin/stats/overview`：`{ users, active7d, devices, redeemedCodes, activeGrants, pendingPayOrders, moduleGrants: Record<module, {time: number, quota: number}>, cache: { geo: {entries,bytes}, tile: {...}, generic: {...} } }`。
  - `GET /api/admin/stats/timeseries?days=30`：`{ days: [{ date, confirmedOrders, confirmedAmount?, redemptions }] }`（从 payOrders + auditLogs/redemptions 聚合）。

### 6.3 各 Tab 深化

| Tab | 改动 |
|---|---|
| UsersTab | 用户画像卡片网格：基础信息（注册时间/来源 source/最近活跃）、设备数、授权模块矩阵（时间轨到期日 / 次数轨剩余 N）、兑换历史（redemptions + auditLogs 关联 userId/deviceId）、活跃度条；保留搜索过滤 |
| CachesTab | 缓存与存储可视化：复用现有 `cache-stats` / `geo-cache-stats` / `tile-cache-stats` 端点 → 卡片（类型/条目数/占用字节/命中率/过期策略）+ 清理按钮；**兼容用户未提交改动**（先读取现状再增量修改，不整体覆盖） |
| ModulesTab | 模块上下线 toggle（现状）+ 每模块挂载 API 清单（MODULE_MOUNTS 下发）、授权统计（时间/次数轨各多少）、禁用状态高亮 |
| CodesTab | 发码表单次数档（见 4.5）+ 核销记录（时间/次数类型列） |
| ApiTab / LogsTab / SettingsTab | 保持现状；SettingsTab 增加「收款设置」分组（payment 配置：收款码图 URL/文案/confirmMode/默认值） |

### 6.4 测试

- stats/overview、stats/timeseries 端点快照测试（空数据 + 造数两种）。
- AdminPanel 各 Tab 渲染冒烟（现有 vitest 组件测试模式沿用）。
- settings 白名单写入 payment 配置成功 / 非法字段被忽略。

## 7. 测试与验收总则

- 每阶段独立：`tsc --noEmit` + `vitest run` 全绿后才进入下一阶段；每阶段结束 git 提交（**限定 pathspec**，工作区有 34 个未提交文件——缓存管理任务产物，含 CachesTab.tsx 等，禁止 `git add -A` / 裸 `git commit`）。
- 阶段 1 验收：肉眼 + 量化断言——龙脉几根（≤6）、转折 ≤10、平顺；性能改善（绘制 polyline 点数下降）。
- 阶段 2 验收：发次数码 → 兑换 → 调用核心 API 扣次 → 耗尽 403 → 前端显示剩余/已用完；旧时间码回归。
- 阶段 3 验收：提交订单 → 后台待确认 → 确认补授权/发码 → 用户状态变化；拒绝流程。
- 阶段 4 验收：大盘图表数据正确；侧边栏分组与徽标；各 Tab 数据与操作可用。

## 8. 影响范围与兼容性

- **旧兑换码**：双轨验签，存量码逐字节零影响。
- **旧授权数据**：LicenseGrant 新增可选字段，纯时间制数据行为不变（quota 缺省 → 时间判定）。
- **JWT**：grants 结构向后兼容（新增可选字段），verifyToken 校验逻辑不变。
- **匿名/登录双轨道**：grants 与 userGrants 同时支持次数轨，扣次优先命中已方轨道。
- **ModuleGate 文案**：更新购买渠道说明（新增扫码付款入口）。
- **未提交文件**：只读兼容，CachesTab 增量修改不覆盖用户产物。
- **新增文件清单**：quotaGuard.ts、charts.tsx、PaymentsTab.tsx、dragon_vein_quality.test.ts。
- **不引入新 npm 依赖**（支付、图表、扣次均基于现有 node:crypto / SVG / Express 中间件实现）。
