# 授权兑换码算法与存储说明

> 适用范围：`server/license_core.ts`（生成/验签纯函数层）、`server/data_store.ts`（核销台账）、`server/routes/admin.ts`（管理端出码/台账 API）。
> 读者对象：管理员（核对/排查兑换码）、开发者（扩展组合码）。

---

## 1. 格式演进

### 1.1 旧格式（单模块，历史存量）

```
XM-BAZI-30D-XXXXXXXX-SSSSSSSSSS
│   │    │     │         │
│   │    │     │         └─ SIG：签名 10 位（HMAC-SHA256 摘要映射 base32 取前 10）
│   │    │     └─────────── NONCE：8 位随机（base32 字母表）
│   │    └───────────────── 有效期天数（1-3650）
│   └────────────────────── 模块标识大写（如 BAZI / FENGSHUI / FS_YANG）
└────────────────────────── 固定前缀 XM-（星命溯源）

示例：XM-FENGSHUI-30D-K7W2P4QX-D8MJKF2QPT
```

### 1.2 新格式（组合码，一码多模块）

模块段由 `+` 连接，其余段不变：

```
XM-BAZI+ZIWEI-30D-XXXXXXXX-SSSSSSSSSS
│      │
│      └─ 组合模块段：split('+') 后逐个小写校验，必须在模块目录内
└──────── 单模块时与旧格式逐字节一致（XM-BAZI-30D-...）
```

- 模块目录（9 细分子模块 + 2 家族大包）：

| 模块 ID | 中文名 | 说明 |
|---|---|---|
| `bazi` | 子平八字 | 命理子模块 |
| `ziwei` | 紫微斗数 | 命理子模块 |
| `qizheng` | 七政四余 | 命理子模块 |
| `shenshu` | 三大神数 | 命理子模块 |
| `fs_yang` | 阳宅风水 | 风水子模块 |
| `fs_yin` | 阴宅风水 | 风水子模块 |
| `fs_tools` | 风水工具 | 风水子模块 |
| `fengshui` | 风水全家桶 | 家族大包 = fs_yang+fs_yin+fs_tools |
| `mingli` | 命理全家桶 | 家族大包 = bazi+ziwei+qizheng+shenshu |

- 组合码生成时经 `expandModules()` 归一：去重 + 家族大包覆盖折叠（勾选 fengshui 又勾 fs_yang 时折叠为仅 fengshui）。
- **兼容性保证**：单模块组合码（模块段仅 1 个、无 `+`）与旧码逐字节一致，存量已售码验签/核销零影响（有回归测试覆盖）。

---

## 2. 签名算法

### 2.1 签名原文

```
modules.join('|') + '|' + days + '|' + nonce
```

- 单模块：`bazi|30|K7W2P4QX`（与旧实现 `module|days|nonce` 逐字节一致）
- 组合码：`bazi|ziwei|30|K7W2P4QX`（模块个数参与签名，**模块段无法增删篡改**）

### 2.2 摘要映射

1. `HMAC-SHA256(secret, 原文)` → 32 字节摘要；
2. 取前 10 字节，每个字节对 base32 字母表取模映射为字符：
   - 字母表：`ABCDEFGHJKLMNPQRSTUVWXYZ23456789`（去易混淆 `0/O/1/I`，人工抄录友好）；
3. 得到 10 位大写 SIG，拼入码体。

### 2.3 随机数（NONCE）

- 8 字节 `crypto.randomBytes(8)` → 同上映射为 8 位 base32 字符；
- 批量生成时 Set 去重保证互不相同；nonce 同时是核销台账主键（防重复核销）。

### 2.4 验签流程（核销/解析侧）

```
1. 正则 ^XM-([A-Z_+]+)-(\d{1,4})D-([A-Z2-9]{8})-([A-Z2-9]{10})$ （大小写不敏感）
2. 模块段 split('+') → 逐个小写 → isLicenseModule 校验（非法模块直接拒绝）
3. 重算 SIG → timingSafeEqual 恒定时间比较（防时序侧信道）
4. 是否已核销：查 redemptions 台账（nonce 主键）——离线可验真伪，在线防复用
```

---

## 3. 安全性论证

| 攻击面 | 结论 |
|---|---|
| 伪造兑换码 | 无 `LICENSE_JWT_SECRET` 密钥无法算出合法 SIG；HMAC-SHA256 无已知可利用碰撞。**离线伪造不可行** |
| 篡改模块/天数 | 模块个数、天数均参与签名原文，任何一处改动验签失败 |
| 篡改 nonce 重放 | nonce 已签名，改 nonce 验签失败；原 nonce 重复提交被台账主键拦截 |
| 已核销码复用 | 核销后 nonce 落台账，`isRedeemed` 在核销入口先判，重复提交幂等拒绝 |
| 遍历猜码 | 码空间 = 8 位 nonce（32^8 ≈ 1.1×10¹²）× 10 位 SIG（32^10 ≈ 1.1×10¹⁵），且猜中仍须过台账/设备绑定 |
| 密钥泄露 | 等同于兑换码体系失效——密钥必须按部署规范配置并妥善保管 |

### ⚠️ 风险强提示：生产必须配置密钥

`server/middleware/authGuard.ts` 中 `jwtSecret()` 在未配置时回落到开发缺省值：

```
'xmsy-dev-secret-unsafe'
```

该缺省值**公开可查**（源码内）。若生产环境未配置密钥，任何人都能用该缺省值离线伪造合法兑换码，授权体系形同虚设。配置方式（二选一，推荐环境变量优先）：

```bash
# 方式一：环境变量（最高优先级）
export LICENSE_JWT_SECRET="<64 位以上随机串，如 openssl rand -hex 32 生成>"

# 方式二：server/data/config.json
{ "license": { "jwtSecret": "<同上随机串>", "enforce": true } }
```

> 注意：密钥变更会导致已生成未核销的兑换码全部失效（验签密钥不匹配）。生产环境更换密钥前请评估存量码。

---

## 4. 存储策略

### 4.1 生成侧：不入库

- 管理端「批量生成兑换码」→ `POST /api/admin/generate-codes` → 服务端纯函数生成后**仅返回响应体**，不写任何持久化文件；
- 生成结果需管理员在后台「全部复制」自行保存（寄售平台导出用）；
- **服务端无法在核销前查询某批码**——这是设计选择：码只在买家手中，服务端零库存（即使数据泄露也不会泄露未售码）。

### 4.2 核销侧：台账记录

核销成功后写入 `server/data/license_data.json` 的 `redemptions` 表（七表之一）：

```jsonc
// redemptions: Record<nonce, RedemptionRow>
{
  "K7W2P4QX": {
    "nonce": "K7W2P4QX",        // 主键，防重复核销
    "code": "XM-BAZI+ZIWEI-30D-K7W2P4QX-XXXXXXXXXX", // 原始码（含组合模块段）
    "modules": ["bazi", "ziwei"], // 组合模块列表（旧行无此字段时回退读 module）
    "module": "bazi",           // 兼容字段 = modules[0]
    "days": 30,
    "deviceId": "dev-xxxx",     // 核销设备
    "userId": "user-xxxx",      // 可选：登录态核销时记录账号
    "redeemedAt": 1770000000000 // epoch ms
  }
}
```

- 同时将授权写入 `grants`（设备轨道）或 `userGrants`（账号轨道）：同模块未过期授权在剩余期上**顺延**（`expiresAt = max(现有, now) + days`），与单模块补发语义一致；
- 组合码核销按 modules 逐模块执行上述顺延合并，一次落盘。

### 4.3 数据文件与重定向

- 默认 `server/data/license_data.json`；
- 环境变量 `LICENSE_DATA_FILE` 可重定向（测试/多实例部署隔离用）。

---

## 5. 核对方法

| 场景 | 途径 |
|---|---|
| 某码是否已核销 / 被哪个设备核销 | 管理后台「兑换码 Tab → 兑换台账」，或 `GET /api/admin/redemptions?q=<设备ID或账号标识>` |
| 某用户持有哪些授权（含组合码核销记录） | 管理后台「用户 Tab → 选中用户 → 核销记录」（组合模块以 `+` 展示） |
| 未核销码存在性 / 真伪 | 系统内**不可查**（生成不入库）；只能凭生成时导出的文本 + 已知密钥离线验签（`parseRedeemCode`） |
| 审计追踪 | 管理端出码/核销动作均写入 `auditLogs` 表（后台「审计日志 Tab」） |

---

## 6. 测试覆盖

- `tests/engine/license_core.test.ts`：旧码解析回归、组合码往返、`+` 注入防护、非法模块拒绝、expandModules 折叠；
- `tests/engine/data_store_batch.test.ts`：组合码核销展开、nonce 幂等、账号轨道、批量授权矩阵与续期合并。

---

## 7. 变更记录

| 日期 | 变更 |
|---|---|
| 本次升级 | 支持组合码（一码多模块）；批量授权矩阵；文档首次落地（本文件） |
| 历史 | 单模块码（HMAC-SHA256 + 8 位 nonce，签名原文 `module|days|nonce`） |
