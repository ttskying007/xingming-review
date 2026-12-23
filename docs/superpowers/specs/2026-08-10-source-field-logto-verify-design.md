# 注册来源字段 + Logto 邮箱验证码桥接 设计文档

日期：2026-08-10
状态：已获用户批准（2026-08-10）

## 1. 背景与目标

两个新需求：

1. **注册来源字段**：注册时增加"从哪里知道我们"，可选小红书、抖音、X 等平台，或自由填写；必填；后台用户列表展示。
2. **Logto 邮箱验证码对接**：使用 Logto 内置邮件服务（https://docs.logto.io/zh-CN/connectors/email-connectors/built-in-email-service）对接邮箱验证码，要求**实测通过**（验证目的邮箱 422501051@qq.com）。短信本次不做（开关与配置保留，待用户配好短信服务商后启用）。

用户已确认的关键决策：
- 来源字段：**下拉 + 自由填写**（选"其他"时出现文本框）；**必填**；**后台用户列表展示**。
- Logto 对接：**方案 A（Management API 桥接）**——保留现有自建注册流程与前端 UI，仅在验证码收发层增加 Logto 通道。
- Logto Cloud 账户已有；凭证（endpoint/appId/appSecret）由用户在后台配置界面填写，**无需在对话中提供**。
- 短信本次只保留开关（代码按 channel 对称设计，后续启用成本低）。

## 2. 架构总览

```
┌─ 前端 ─────────────────────────────┐
│ AccountPanel.tsx  注册表单(+来源下拉) │
│ SettingsTab.tsx   通道配置(+Logto)    │
│ UsersTab.tsx      用户列表(+来源列)   │
└──────────┬──────────────────────────┘
           │ POST /api/auth/* , POST /api/admin/*
┌──────────▼──────────────────────────┐
│ server                              │
│  auth.ts        register/verify     │
│  verify_codes.ts  发送/校验(双模式)  │
│  logto_client.ts   Logto API 封装    │  ← 新增
│  config_store.ts   配置(含logto凭证) │
│  admin.ts          listUsers/测试端点│
└──────────┬──────────────────────────┘
           │ client_credentials
┌──────────▼──────────────────────────┐
│ Logto Cloud                         │
│  /oidc/token → Management API token │
│  POST /api/verification-codes       │
│  POST /api/verification-codes/verify│
│  内置邮件服务 → 收件人邮箱            │
└─────────────────────────────────────┘
```

## 3. 需求 1：注册来源字段

### 3.1 数据模型（server/data_store.ts）

`UserRow` 增加可选字段 `source?: string`（注册来源；旧数据兼容，可选）。`createUser` 已用 `Omit<UserRow,'userId'|'createdAt'>` 透传，无需额外改动。

### 3.2 后端路由（server/routes/auth.ts）

`register` 路由接收 `source`：
- 必填校验：`if (!source || source.trim().length === 0) return 400`；长度 ≤32 字符，否则 400。
- 透传 `createUser`。

### 3.3 前端 store（src/stores/licenseStore.ts）

`register` 入参增加 `source?: string`，随请求体发送。

### 3.4 前端表单（src/components/panels/AccountPanel.tsx）

注册表单（名字/手机号/邮箱输入之后、密码之前）插入"从哪里知道我们"：
- 下拉选项（常量数组）：`小红书 / 抖音 / X / 微信 / 朋友推荐 / 搜索引擎 / 其他`
- 选"其他"时显示自由填写文本框（placeholder 如"请填写（如：微博、B 站…）"），上限 32 字符
- 提交校验：`source` 必填（自由填写时校验自定义值非空）
- `register` 调用传 `source`（自由填写时传自定义值）

选项常量放组件内或共享常量文件（前端表单 + 后台展示共用展示名）。

### 3.5 后台展示（server/routes/admin.ts + UsersTab.tsx）

- `listUsers` 的 `AdminUserView` 加 `source: u.source`（或可选字段 `source?: string`）
- 用户列表加"来源"列（无来源显示 `-`）

## 4. 需求 2：Logto 邮箱验证码桥接

### 4.1 Logto 端点（已从 Logto 源码确认）

- **发送**：`POST https://[租户].logto.app/api/verification-codes`，body `{ "email": "..." }`，成功 **204**，使用 `TemplateType.Generic` 模板
- **校验**：`POST https://[租户].logto.app/api/verification-codes/verify`，body `{ "email": "...", "verificationCode": "123456" }`，成功 **204** / 失败 **400**
- 无需 verificationId 中转，直接"标识+验证码"校验，与现有自建验证码流程天然契合
- 请求头：`Authorization: Bearer <Management API token>`

### 4.2 Management API token

标准 OIDC client_credentials 流程：
`POST https://[租户].logto.app/oidc/token`，form 参数：
`grant_type=client_credentials&resource=https://[租户].logto.app/api&scope=all&client_id=<AppID>&client_secret=<AppSecret>`

前置条件（用户在 Logto 控制台完成）：
- 创建 **Machine-to-Machine 应用** → 得到 App ID / App Secret
- 启用**内置邮件服务连接器**（Logto Cloud 免费；发件地址固定 no-reply@logto.email，不可自定义链接）

### 4.3 配置扩展（server/config_store.ts）

- `ChannelConfig` 加 `mode?: 'http' | 'logto'`（默认 `http`，完全兼容现有配置）
- `AppConfig` 新增 `logto?: { endpoint?: string; appId?: string; appSecret?: string }`
  - `appSecret` 为敏感字段：后台**不回显**、空串/undefined 不覆盖（沿用现有 password/apiKey 语义）
- `mergeConfig` / `sanitizeConfigPatch` / `configPublicView` 同步扩展
  - 公开视图（`ConfigPublicView`）加 `logto: { endpoint: string; appId: string; appSecretConfigured: boolean; endpointConfigured: boolean }`
- `ChannelPublicView` 加 `mode: 'http' | 'logto'`

### 4.4 新文件 server/logto_client.ts（单一职责、可独立测试）

```
getManagementToken(endpoint, appId, appSecret) → Promise<string>
  - POST {endpoint}/oidc/token（client_credentials，resource={endpoint}/api）
  - 进程内缓存 token（Map<endpoint+appId, {token, expiresAt}>），expires_in 提前 60s 刷新
  - 401 → 抛错（凭证无效）

sendEmailVerifyCode(endpoint, email) → Promise<void>
  - POST {endpoint}/api/verification-codes，body {email}
  - 204 → 成功；429 → 限流错误；501 → 连接器未配置错误

verifyEmailCode(endpoint, email, code) → Promise<{ ok: boolean; error?: string }>
  - POST {endpoint}/api/verification-codes/verify，body {email, verificationCode}
  - 204 → ok；400 → 验证码不正确
```

错误映射（统一中文文案）：
- 401 → "Logto 凭证无效，请检查 endpoint / App ID / App Secret"
- 429 → "发送过于频繁，请稍后再试"
- 501 → "Logto 内置邮件服务未启用（Logto 控制台 → 连接器 → 邮件服务）"
- 网络异常 → "无法连接 Logto（检查 endpoint 与网络）"

### 4.5 验证码模块分支（server/verify_codes.ts）

`sendVerifyCode(channel, to, cfg)`：
- `mode === 'logto' && channel === 'email'`：
  - **不本地生成验证码**（Logto 自己生成并发邮件）
  - 本地 60s 重发间隔逻辑保留（`issueVerifyCode` 仅做节流记录，不生成码；或抽取节流函数）
  - 调 `logto_client.sendEmailVerifyCode`；成功返回 ok；失败返回错误引导
- 其余（http 模式 / sms）：现有逻辑不变

`consumeVerifyCode(channel, to, input)`：
- logto 模式 email → 调 `logto_client.verifyEmailCode`（一次性/过期/次数限制由 Logto 侧管理），**不查本地表**
- http 模式 → 现有本地逻辑不变

实现注意：logto 模式下 `issueVerifyCode` 不应再生成随机码并落内存表（避免残留），可拆出独立节流函数 `checkSendInterval(channel, to)`，http 与 logto 分支共用。

### 4.6 认证路由（server/routes/auth.ts）

- `/api/auth/verify/send`：**签名不变**（`sendVerifyCode` 已接收 cfg，内部按 mode 分支）
- `verifyRegisterCodes(email, phone, emailCode, smsCode)` → 增加 `emailCfg: ChannelConfig | undefined` 参数（`consumeVerifyCode` 需感知 mode）；`register` 路由 `loadConfig()` 后传入 `cfg.email`

### 4.7 后台配置 UI + 测试端点

**SettingsTab.tsx（系统配置 → 邮箱通道区）**：
- "发送模式"下拉：HTTP 模板 / Logto
- Logto 凭证输入：endpoint、appId、appSecret
  - appSecret 已配置时显示"已配置，留空不覆盖"（不回显）
- "测试发送/校验"按钮区：默认测试邮箱 **422501051@qq.com**（可编辑）
  - "发送测试码" → 真实发邮件（走当前配置的通道）
  - "输入验证码 + 校验" → 调校验端点

**server/routes/admin.ts**：
- 新增 `POST /api/admin/verify/logto-test`（挂 adminRouter，受 adminGuard 保护）
  - body：`{ action: 'send' | 'verify', email: string, code?: string }`
  - send → 调 `sendVerifyCode('email', email, cfg.email)`（走当前 mode 通道，返回 204/错误文案）
  - verify → 调 `consumeVerifyCode('email', email, code)`（logto 模式调 Logto verify）
- `listUsers` 的 `AdminUserView` 加 `source`（见 3.5）

### 4.8 短信说明

短信通道本次不启用：`sms.mode` 默认 `http`，现有 HTTP 模板流程不变；Logto 短信待用户配置短信服务商后，仅需在 Logto 控制台启用短信连接器并在后台将 `sms.mode` 切为 `logto` 即可（代码已按 channel 对称设计）。

## 5. 数据流

### 5.1 注册验证码（logto 模式）发送

```
AccountPanel 点"发送验证码" → POST /api/auth/verify/send {channel:'email', to}
→ sendVerifyCode('email', to, cfg.email)   // cfg.email.mode === 'logto'
→ [节流检查] → logto_client.sendEmailVerifyCode(endpoint, to)
→ Logto 内置邮件服务发验证码到用户邮箱
→ 前端提示"验证码已发送至邮箱"
```

### 5.2 注册验证码校验 + 注册

```
用户输入验证码 → 提交注册 POST /api/auth/register
{name, phone, email, password, source, emailCode}
→ verifyRegisterCodes(email, phone, emailCode, smsCode, cfg.email)
→ consumeVerifyCode('email', email, emailCode) → logto_client.verifyEmailCode(endpoint, email, code)
→ 204 → 校验通过 → createUser({..., source}) → 签发 token
```

### 5.3 后台测试（实测验收）

```
SettingsTab 填 endpoint/appId/appSecret → 保存
点"发送测试码" → POST /api/admin/verify/logto-test {action:'send', email:'422501051@qq.com'}
→ Logto 发邮件 → 用户查收（no-reply@logto.email）
输入验证码 → POST /api/admin/verify/logto-test {action:'verify', email, code}
→ Logto verify → 204 → 界面显示"校验通过"
```

## 6. 错误处理

| 场景 | 表现 |
|---|---|
| Logto 凭证无效（401） | "Logto 凭证无效，请检查 endpoint / App ID / App Secret" |
| 发送过于频繁（429 / 本地 60s 间隔） | "发送过于频繁，请稍后再试" |
| 内置邮件服务未配置（501） | "Logto 内置邮件服务未启用（Logto 控制台 → 连接器 → 邮件服务）" |
| 网络异常 / endpoint 错误 | "无法连接 Logto（检查 endpoint 与网络）" |
| 验证码不正确（400） | "验证码不正确"（logto 模式由 Logto 返回） |
| 来源字段缺失/超长 | register 返回 400："来源必填" / "来源过长" |
| 后台凭证已配置但留空提交 | 不覆盖旧凭证（敏感字段语义） |

## 7. 测试方案

1. **编译验证**：`npx tsc --noEmit` + `vite build` EXIT 0
2. **vitest 单测**：
   - `mergeConfig` / `sanitizeConfigPatch`：新字段（`email.mode`、`logto.endpoint/appId/appSecret`）合并与敏感字段不覆盖语义
   - `logto_client`：token 缓存（同凭证复用、expires_in 提前刷新）、错误映射（mock fetch 返回 401/429/501/400/204）
3. **端到端实测（验收必须）**：
   - 后台填入 Logto 凭证 → 保存成功且 appSecret 不回显
   - 测试发送到 **422501051@qq.com** → 用户实际收到 Logto 邮件
   - 输入验证码 → 校验通过（204）
   - 注册表单完整走一遍：选择来源 + 获取验证码 + 注册成功
   - 后台用户列表可见新用户的来源值

## 8. 不做的事（YAGNI）

- 不引入 Logto 全托管登录/社交登录（改动巨大，超需求）
- 不做 Logto 短信（本次只保留开关）
- 不做验证码多语言模板定制（Logto Generic 模板固定）
- 不迁移既有用户数据（source 为可选字段，旧数据无来源显示 `-`）

## 9. 验收清单

- [ ] 注册表单出现"从哪里知道我们"下拉（小红书/抖音/X/微信/朋友推荐/搜索引擎/其他），选"其他"可自由填写
- [ ] 来源必填：不选无法提交；服务端同样校验（≤32 字符）
- [ ] 注册成功后后台用户列表展示来源值
- [ ] 后台系统配置可配置邮箱发送模式（HTTP / Logto）与 Logto 凭证，appSecret 不回显
- [ ] 测试发送到 422501051@qq.com 真实收到邮件（Logto 内置邮件服务）
- [ ] 输入验证码校验通过
- [ ] 完整注册流程（来源 + 邮箱验证码）实测成功
- [ ] `npx tsc --noEmit` 与 `vite build` 通过
- [ ] vitest 新增单测通过
