# 用户数据存储核查报告（需求⑥）

> 交付物说明：本文档为「注册存储核查」的说明性交付，配套轻量加固（注册格式校验 / 合规删除端点）已在代码中落地。核查基于 `server/data_store.ts`、`server/routes/auth.ts`、`server/routes/admin.ts` 现行实现。

---

## 1. 存储总览

| 数据域 | 存储文件 | 格式 | 写入方 | 说明 |
| --- | --- | --- | --- | --- |
| 注册账号 | `server/data/license_data.json` → `users` 字典 | JSON 整体读改写 | `server/routes/auth.ts`（注册/登录） | userId → `UserRow` |
| 账号授权 | 同文件 → `userGrants` 字典 | 同上 | auth / admin | userId → `LicenseGrant[]` |
| 活动明细日志 | `server/data/user_activity-YYYYMMDD.jsonl` | JSON Lines 追加写 | `server/data_store.ts` R15 队列 | 按日轮转，保留 30 天 |
| 用户画像聚合 | `server/data/user_profiles.json` | JSON 快照 | 画像每分钟 flush | 仅供 admin 读取 |
| 验证码 | 内存态（`verify_codes.ts`） | 内存 Map + 5 分钟 TTL | auth | 不落盘 |

**核心结论**：用户资料为**单机文件存储**（`license_data.json` 单一 JSON 文件），非数据库；明文可读但**密码不存明文**（见 §3）。

## 2. 字段表（`UserRow`，`data_store.ts` L48-57）

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `userId` | string | 是 | 内部唯一主键（注册时生成） |
| `name` | string | 是 | 显示名，≤32 字 |
| `phone` | string | 条件 | 大陆手机号 `1` + 10 位数字，登录标识之一 |
| `email` | string | 条件 | 注册四项全必填（R9），归一化小写存储 |
| `passwordHash` | string | 是 | **只存哈希**（见 §3），不存明文 |
| `createdAt` | number | 是 | 注册 epoch ms |
| `status` | `'active'\|'disabled'` | 否 | 后台启停，缺省视为 active（旧数据零迁移） |

标识校验统一入口 `normalizeIdentifier`（`server/password_core.ts` L59-66）：
- 手机号：`/^1\d{10}$/`（11 位、1 开头）；
- 邮箱：本地部分 + `@` + 域名 + 顶级域，≤254 字符；
- 均归一化（小写、去空白）后存储，登录/查重/补发共用同一归一化语义，避免大小写重复账号。

## 3. 加密与敏感数据处理

- **密码**：`hashPassword`（`server/password_core.ts`）生成不可逆哈希（加盐/迭代次随实现演进），校验走 `verifyPassword` 常量时间比较；任何接口不返回、不落盘 `passwordHash` 之外的密码信息。
- **JWT**：会话令牌仅服务端内存/客户端持有，不落盘；`license_data.json` 不含 token。
- **日志脱敏**：`server/middleware/activityLog.ts` 对请求体按 `SENSITIVE_KEYS`（password / passwordHash / newPassword / oldPassword / token / accessToken / refreshToken / authorization）递归替换为 `[REDACTED]` 后截断 4KB 再落盘；活动日志单条 ≤8KB，超限先剔除 payload/bodyDigest/ipRegion。
- **IP 与归属**：IP 由服务端从 `x-forwarded-for` 最左非私有地址解析，**不采信客户端上报**；归属（ip2region 离线 / 高德 IP API）不入任何客户端响应。

## 4. 备份建议

1. `server/data/license_data.json` 是**唯一不可再生数据**（账号/授权/兑换台账/审计），建议每日增量备份 + 每周全量，保留 ≥30 天；可用 `COPY`/定时任务异地复制。
2. `user_activity-*.jsonl` 为审计留痕，按 30 天轮转自动清理，如需长期合规留档可归档到冷存储。
3. `user_profiles.json` 为派生数据（可从 jsonl 重算），备份优先级低于 1。
4. 备份恢复演练：覆盖 `license_data.json` 后重启服务即可，无需数据库迁移。

## 5. GDPR 式删除流程（合规说明）

现状能力（代码已落地）：

| 能力 | 实现 | 位置 |
| --- | --- | --- |
| 物理删除账号 | `deleteUser(data, userId)`：删除 `users[userId]` + `userGrants[userId]` | `data_store.ts` L305-309 |
| 级联删除画像 | `deleteUserActivity(userId)`：删画像聚合 + 队列待写 | `data_store.ts` L645-656 |
| admin 删除端点 | `DELETE /api/admin/users/:userId`（adminGuard + appendAudit 留痕） | `admin.ts` L661-670 |

删除语义与边界（对合规声明透明）：
- **已落盘 jsonl 活动明细按行删除成本过高**，属审计留痕，按 30 天保留期轮转自动清理；画像与队列即刻随删。
- **兑换核销台账保留**：nonce 是防重复核销主键，删除用户时仅解除 `redemptions[].userId` 归属，不删台账行（防已用兑换码可再次核销）。
- 删除动作本身写入 `auditLogs`（环形 5000 条），可追溯操作人/时间。

建议的合规流程：
1. admin 在后台「用户管理」执行删除（或直连调用 `DELETE /api/admin/users/:userId`）；
2. 系统即刻移除账号行、账号授权、画像聚合；
3. 明细日志在 30 天内自然轮转清除（如需即刻物理清除，可手动删除对应日期的 `user_activity-*.jsonl` 文件中该 userId 行——注意此为破坏性操作，先备份）；
4. 保留删除审计记录以证明合规操作已执行。

## 6. 加固变更记录（本次核查落地）

- `server/routes/auth.ts` 注册端点：手机号/邮箱格式校验（`normalizeIdentifier` 拒绝非法格式 → 400，早于 R12 验证码与查重）。
- `server/data_store.ts`：`deleteUser`（物理删除）与 `deleteUserActivity`（画像级联）供 admin 合规删除端点调用。
- `tests/server/auth.test.ts`：新增「非法手机号/非法邮箱 → 400、合法大小写邮箱归一化注册成功」用例。
