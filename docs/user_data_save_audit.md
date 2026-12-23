# 用户数据保存审查报告（完整性 / 越权 / 格式化）

> 审查日期：2026-08-08 ｜ 审查范围：服务端用户数据保存全链路
> 数据层：`server/data_store.ts`（许可/用户/审计/活动日志/画像）、`server/case_store.ts`（命例库）、`server/config_store.ts`（配置中心）
> 路由层：`server/routes/auth.ts`、`admin.ts`、`case_library.ts`、`customer_profile.ts`、`telemetry.ts`
> 中间件：`server/middleware/activityLog.ts`（含 `server.ts` 挂载顺序）

---

## 一、完整性（字段是否完整保存 / 读写是否一致 / 数据是否防损坏）

### 1.1 【中高风险】JSON 落盘非原子写 ×3，崩溃可静默丢失全部数据

| 文件 | 写函数 | 位置 | 原子写？ |
|---|---|---|---|
| `license_data.json`（用户/授权/审计） | `saveStore` → `writeFileSync` | data_store.ts L121-125 | ❌ |
| `case_library.json`（命例库） | `saveCaseFile` → `writeFileSync` | case_store.ts L69-73 | ❌ |
| `user_profiles.json`（画像快照） | `flushProfiles` → `writeFileSync` | data_store.ts L669-679 | ❌ |

- 对照基准：`config_store.saveConfig` 使用 **tmp+renameSync 原子替换**（config_store.ts L155-157）。同一代码库内标准不一致。
- 后果链：写半程崩溃（进程 kill / 断电 / 磁盘满）留下截断 JSON → `loadStore`（L115-118）/ `loadCaseFile`（L63-66）/ `ensureProfilesLoaded`（L585-587）捕获异常**按空库/空聚合静默处理** → 全部用户/授权/命例/画像数据丢失，且无备份、无恢复提示、无告警。
- 缓解因素：同步 fs + 单进程 + `JSON.stringify` 单次完成，崩溃窗口极小；但"极小"≠"零"，且后果是全量丢失。
- **修复建议（P1）**：三处统一改为 `tmp + renameSync` 原子替换，并对既有文件保留 `.bak` 轮换备份（上一版本）。

### 1.2 【中风险】活动日志 flush 失败即丢（队列不重放）

- `flushActivityQueue`：`activityQueue.splice(0, len)` 出队后才写盘（data_store.ts L475、L503）；`appendFileSync` 抛错仅 `console.warn` 返回 0（L505-508）→ 这批日志永久丢失。
- 画像快照 `flushProfiles` 写盘失败仅告警（L681-684），因快照为全量重写、内存 Map 保留数据，下次成功 flush 可全量补回——**数据不丢，仅持久化延迟**，影响低于日志。
- **修复建议（P2）**：日志 flush 失败时将批次回插队首重试（限量，防死循环）；或增加失败计数告警指标。

### 1.3 【低风险】loadStore / loadCaseFile 结构校验过浅

- 仅校验顶层结构（如 `Array.isArray(raw.cases)`），行内字段（name/gender/birthYear 等）不校验、不修复；坏行会带病进入前端渲染。
- 缓解：写入端 `sanitizeCaseInput`（case_library.ts L38-74）/ `sanitizeConfigPatch`（config_store.ts L285-368）已做收敛，实际产生坏行的概率低。
- **修复建议（P2）**：读取端增加行级 schema 校验，坏行过滤并告警（而非整库按空处理），提高容错性。

### 1.4 【确认无问题】JSONL 追加写天然抗损坏 + 读写一致性

- 活动日志 `appendFileSync` 单行追加：写半程截断只产生一条坏行，`readRecentActivity` 有坏行跳过兜底（data_store.ts L744-746）。设计正确。
- 全部同步 fs，路由处理无 `await` 竞态（auth/admin/case_library 均为同步路径）：`loadStore → mutate → saveStore` 同一 tick 完成，无交错覆盖。
- 时间戳字段（createdAt/updatedAt/redeemedAt/at/ts/lastSeen）统一 epoch ms；`status` 缺省语义全局兜底 `?? 'active'`（admin.ts L76）。

---

## 二、越权（用户 A 能否访问 / 修改用户 B 数据）

### 2.1 【确认无问题】admin 端点全量鉴权，画像/日志/用户管理不可越权

- `adminRouter.use('/api/admin', adminGuard)`（admin.ts L627）挂载于所有 `/api/admin` 端点之前：画像详情（L806）、全量画像列表（L817）、活动明细、用户管理、统计、配置、文案全部受保护。
- 管理会话令牌与用户令牌**双向隔离**：
  - admin 令牌 payload 为 `{ role:'admin', sub }`（L543），无 `deviceId/grants`，过不了 `license_core.verifyToken` 的用户令牌强校验；
  - 用户令牌无 `role` 字段，过不了 `verifyAdminToken`（L528-533 注释明确"用户令牌无 role 字段不会被误放行"）。
- 两种凭证均未配置 → 整条路由 404（L580-582），不暴露管理入口存在性；登录失败限速 + 常量时间比较（L512-517）。

### 2.2 【中风险，需产品确认】命例库全局共享，无用户归属隔离

- `/api/cases` 全端点仅 `requireLogin`（登录即可），**无归属校验**：
  - `GET /api/cases` 返回全库未软删行（含他人命例，case_library.ts L77-95）；
  - `PUT /api/cases/:id` / `DELETE /api/cases/:id` 任意 id 可改/删他人行（L118-149）；
  - `POST /api/cases/sync` 全量合并会把多用户数据汇入单一全局库（L153-237）。
- 注释"双轨同步 C1"未声明多用户语义。若产品定位为单机/单师傅库则成立；若为多用户服务则是明确越权面。
- **修复建议（P2，需产品确认）**：命例行增加 `userId` 归属列 + 端点按归属过滤/校验；或明确单库产品语义并在代码/文档标注。

### 2.3 【低风险，设计固有】claim-device 以 deviceId 为凭证

- 登录用户可将**任意已知 deviceId** 的授权迁入自己账号（auth.ts L251-266 `claimDeviceGrants(store, deviceId, userId)`）。
- 属授权模型固有设计（设备 UUID 即凭证），无设备归属绑定校验；风险等级取决于 deviceId 泄露面（客户端随机 8-64 位串）。

### 2.4 【确认无问题】画像/日志归属只认服务端解析

- `userId` 一律服务端从 Authorization 签名令牌解析（activityLog.ts L123-132 / telemetry.ts L31-40），不采信客户端字段；
- IP 服务端解析（`parseClientIp`），客户端上报 `ip` 字段显式丢弃（telemetry.ts L74 解构 `ip: _clientIp`）；
- 无令牌记录为 `anonymous`：可被批量伪造为匿名噪音，但**无法伪造他人 userId**（令牌需签名）。
- 客户资料端点：`profileGuard` 令牌鉴权、生产未配置整条路由 404、手机号正则防路径穿越、只读无写（customer_profile.ts L46-60、L76-101）。

---

## 三、格式化（JSON 结构 / 字段命名 / 类型规范）

### 3.1 【确认无问题】活动日志脱敏黑名单覆盖完整

- `SENSITIVE_KEYS` 13 键：password/passwordHash/newPassword/oldPassword/token/accessToken/refreshToken/authorization/code/emailCode/verifyCode/smsCode（activityLog.ts L23-27），已验证 code/emailCode 已补（历史 cr5）。
- 防御纵深：bodyDigest 超 32KB 只记 `[large-body N bytes]`（L108-112）；深度 ≤8 / 键 ≤200 上限防恶意大 body 引发 CPU 峰值（L29-35）。

### 3.2 【中低风险】脱敏责任分散于调用方

- data_store 注释明示"敏感字段由调用方在入队前脱敏，本模块不识别业务字段"（data_store.ts L344-345）；
- telemetry payload 仅做 `compactPayload` 收敛（键数 ≤20 / 字符串 ≤200，telemetry.ts L43-69），**无敏感键黑名单**——依赖前端不上报敏感字段。
- 新增上报调用点若忘记脱敏，敏感值会直落 jsonl。
- **修复建议（P2）**：telemetry payload 复用 `SENSITIVE_KEYS` 脱敏，或改用显式键白名单。

### 3.3 【确认无问题】存储格式规范统一

- 明细日志 JSONL：按日轮转（`user_activity-YYYYMMDD.jsonl`）、30 天自动清理、50MB 日上限（超限丢非 safety、safety 恒写并每日告警一次）；单条 ≤8KB，超限剔除 payload/bodyDigest/ipRegion 重序列化（data_store.ts L473-509）。
- 画像快照 v2：`{ version, profiles, counts }` 附带派生计数桶（pathCounts/regionCounts/activeDays/stayCounts/activeHours），重启后可精确续算；v1 旧格式兼容（L542-588）。
- 字段命名 camelCase 统一；`ServerCaseRow` 与客户端 `BirthCase` 对齐（case_store.ts 头注）；payload 收敛边界（20 键 / 200 字符）与 activityLog 摘要边界一致。

---

## 四、结论与修复建议汇总

| 级别 | 建议 | 涉及位置 |
|---|---|---|
| **P1** | 三处 JSON 落盘统一 `tmp+renameSync` 原子写 + `.bak` 轮换备份 | data_store.ts L121-125 / L669-679；case_store.ts L69-73 |
| **P1** | 活动日志 flush 失败批次回插队首重试 + 失败告警 | data_store.ts L473-509 |
| **P2** | 命例库加 `userId` 归属列 + 端点按归属隔离（或明确单库语义） | case_library.ts 全端点 |
| **P2** | loadStore/loadCaseFile 行级 schema 校验（坏行过滤 + 告警） | data_store.ts L101-119；case_store.ts L54-67 |
| **P2** | telemetry payload 复用敏感键黑名单或改显式白名单 | telemetry.ts L43-69 |

**总体评估**：越权防护扎实（admin 全量鉴权 + 令牌双向隔离 + 归属只认服务端解析）；格式规范统一、脱敏黑名单完整。主要风险集中在**完整性维度**——非原子 JSON 落盘在崩溃场景下可静默丢失全量数据，建议优先处理 P1 两项（改动小、对齐既有 config_store 模式，且有单测覆盖基础）。
