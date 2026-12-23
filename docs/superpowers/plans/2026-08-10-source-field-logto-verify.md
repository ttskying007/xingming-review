# 注册来源字段 + Logto 邮箱验证码桥接 — 实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 注册表单新增必填「从哪里知道我们」来源字段（全链路：前端表单 → 服务端校验 → 落库 → 后台展示），并把邮箱验证码通道扩展为 Logto Management API 桥接模式（配置中心 + 桥接客户端 + 双模式验证码 + 后台配置 UI 与实测端点）。

**Architecture:** 纯增量扩展，零破坏既有 HTTP 模板通道。配置侧：`config_store.ts` 增加 `email.mode`（`'http' | 'logto'`）与 `logto` 凭证区（endpoint/appId/appSecret，后台不回显）；服务端新建 `logto_client.ts` 做 M2M token 缓存 + 发码/校验；`verify_codes.ts` 在既有 issue/consume 前增加 Logto 分支（本地不存码、节流仅记成功）；注册来源 `source` 为注册必填（≤32 字符），`UserRow` 增加可选字段（旧数据零迁移）。前端：注册表单加来源下拉，后台系统配置加 Logto 凭证 UI + 发码/校验实测按钮，用户管理详情展示来源。

**Tech Stack:** TypeScript · Express · vitest · React（zustand + lucide-react + shadcn 风格组件）· Logto Management API（client_credentials + `/api/verification-codes`）

---

## 文件结构

| 文件 | 动作 | 职责 |
|---|---|---|
| `server/config_store.ts` | 修改 | `email.mode` + `logto` 凭证区（类型/合并/脱敏视图/写入白名单） |
| `tests/server/config_store.test.ts` | 修改 | 上述扩展的 5 个新用例 |
| `server/logto_client.ts` | 新建 | Logto M2M 桥接：token 缓存、发码、校验 |
| `tests/server/logto_client.test.ts` | 新建 | 桥接单测（fetch mock 隔离） |
| `server/verify_codes.ts` | 修改 | send/consume 增加 Logto 分支（双模式） |
| `tests/server/verify_codes.test.ts` | 新建 | 双模式测试（HTTP 回归 + Logto 新增） |
| `server/data_store.ts` | 修改 | `UserRow.source` 可选字段 |
| `server/routes/auth.ts` | 修改 | 注册 source 必填校验 + 验证码走通道配置 |
| `tests/server/auth.test.ts` | 修改 | 既有 register 调用补 source + 3 个新用例 |
| `src/stores/licenseStore.ts` | 修改 | `register` 入参类型加 `source` |
| `src/components/panels/AccountPanel.tsx` | 修改 | 注册表单来源下拉（含「其他」补填） |
| `server/routes/admin.ts` | 修改 | 类型 3 处 + 新端点 `/api/admin/verify/logto-test` |
| `src/components/admin/shared.ts` | 修改 | `AdminUserView` / `UserDetail` 加 `source` |
| `src/components/admin/SettingsTab.tsx` | 修改 | Logto 凭证 UI + 发码/校验实测按钮 |
| `src/components/admin/UsersTab.tsx` | 修改 | 用户详情展示来源 |

---

### Task 1: 配置中心扩展（config_store.ts + 测试）

**Files:**
- Modify: `server/config_store.ts`
- Test: `tests/server/config_store.test.ts`

- [ ] **Step 1: 写失败测试** — 在 `tests/server/config_store.test.ts` 文件末尾追加一个 describe 块（锚点为文件最后 3 行 `expect(sanitizeConfigPatch({ sms: { httpUrl: 'x'.repeat(501) } }).ok).toBe(false); // 超长\n  });\n});`，用 SearchReplace 在其后插入）：

```typescript

describe('R16 email.mode + logto 凭证区', () => {
  it('mergeConfig：email.mode=logto + logto 凭证合并，未触碰字段保留', () => {
    const base: AppConfig = {
      email: { httpUrl: 'https://old/send', from: '旧署名', mode: 'http' },
      logto: { endpoint: 'https://old.logto.app', appId: 'old-app', appSecret: 'old-sec' },
    };
    const merged = mergeConfig(base, {
      email: { mode: 'logto' },
      logto: { endpoint: 'https://new.logto.app', appId: 'new-app', appSecret: 'new-sec' },
    });
    expect(merged.email?.mode).toBe('logto');
    expect(merged.email?.httpUrl).toBe('https://old/send'); // 未触碰字段保留
    expect(merged.email?.from).toBe('旧署名');
    expect(merged.logto).toEqual({ endpoint: 'https://new.logto.app', appId: 'new-app', appSecret: 'new-sec' });
  });

  it('sanitizeConfigPatch：合法 email.mode/logto 凭证（trim 生效）', () => {
    const r = sanitizeConfigPatch({
      email: { mode: 'logto' },
      logto: { endpoint: ' https://x.logto.app/ ', appId: ' app-1 ', appSecret: ' sec-1 ' },
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.patch.email?.mode).toBe('logto');
    expect(r.patch.logto).toEqual({ endpoint: 'https://x.logto.app/', appId: 'app-1', appSecret: 'sec-1' });
  });

  it('非法 mode（sms 与 email 两处）→ ok:false', () => {
    expect(sanitizeConfigPatch({ sms: { mode: 'hack' } }).ok).toBe(false);
    expect(sanitizeConfigPatch({ email: { mode: 'hack' } }).ok).toBe(false);
  });

  it('logto.appSecret 空串不覆盖（endpoint/appId 空串可清空）', () => {
    const r = sanitizeConfigPatch({ logto: { endpoint: '', appId: '', appSecret: '' } });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.patch.logto?.endpoint).toBe(''); // 可编辑字段空串 → 清空
    expect(r.patch.logto?.appId).toBe('');
    expect(r.patch.logto?.appSecret).toBeUndefined(); // 敏感字段空串 → 不覆盖
  });

  it('configPublicView：logto 仅标志位脱敏（endpoint/appId 可见、secret 永不明文）', () => {
    const view = configPublicView({
      email: { httpUrl: 'https://mail/x', from: '测试', mode: 'logto' },
      logto: { endpoint: 'https://x.logto.app', appId: 'app-1', appSecret: 'sec-secret' },
    });
    expect(view.email.mode).toBe('logto');
    expect(view.logto.endpoint).toBe('https://x.logto.app');
    expect(view.logto.appId).toBe('app-1');
    expect(view.logto.appSecretConfigured).toBe(true);
    expect(JSON.stringify(view)).not.toContain('sec-secret');
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run tests/server/config_store.test.ts`
Expected: 新 5 个用例 FAIL（`mergeConfig` 的 `logto` 字段 / `ChannelPublicView.mode` / `ConfigPublicView.logto` 等类型不存在或断言不通过；编译报错也算失败）。

- [ ] **Step 3: 实现 config_store.ts 扩展（9 处 SearchReplace）**

3a. ChannelConfig 加 `mode` 字段，并在其后新建 `LogtoConfig` 接口。SearchReplace original（文件 59-66 行）:

```typescript
export interface ChannelConfig {
  /** HTTP 通道模板 URL（POST {to, code} 等，见 sendCode 调用约定） */
  httpUrl?: string;
  /** 附加请求头（如鉴权头） */
  httpHeaders?: Record<string, string>;
  /** 发送方署名（email 主题/短信签名用） */
  from?: string;
}
```

new:

```typescript
export interface ChannelConfig {
  /** HTTP 通道模板 URL（POST {to, code} 等，见 sendCode 调用约定） */
  httpUrl?: string;
  /** 附加请求头（如鉴权头） */
  httpHeaders?: Record<string, string>;
  /** 发送方署名（email 主题/短信签名用） */
  from?: string;
  /** R16 发送模式：http=自建 HTTP 模板（默认）| logto=Logto 邮箱验证码桥接（仅 email 生效） */
  mode?: 'http' | 'logto';
}

/** R16 Logto 邮箱验证码桥接凭证（M2M 应用；appSecret 敏感字段后台不回显） */
export interface LogtoConfig {
  /** Logto 服务根地址（如 https://xxx.logto.app） */
  endpoint?: string;
  /** 机器对机器应用 App ID */
  appId?: string;
  /** 机器对机器应用 App Secret（敏感字段，后台不回显） */
  appSecret?: string;
}
```

3b. AppConfig 加 `logto` 字段。original（93-94 行）:

```typescript
  /** P0 LLM 统一配置（优先于 gemini 兼容回退） */
  llm?: LlmConfig;
```

new:

```typescript
  /** P0 LLM 统一配置（优先于 gemini 兼容回退） */
  llm?: LlmConfig;
  /** R16 Logto 邮箱验证码桥接凭证（email.mode='logto' 时生效） */
  logto?: LogtoConfig;
```

3c. DEFAULT_CONFIG 加 `logto: {}`。original（106-108 行）:

```typescript
  gemini: {},
  llm: {},
  content: {},
```

new:

```typescript
  gemini: {},
  llm: {},
  logto: {},
  content: {},
```

3d. loadConfig 读入 `logto`。original（138-139 行）:

```typescript
      llm: { ...(raw.llm ?? {}) },
      content: { ...(raw.content ?? {}) },
```

new:

```typescript
      llm: { ...(raw.llm ?? {}) },
      logto: { ...(raw.logto ?? {}) },
      content: { ...(raw.content ?? {}) },
```

3e. mergeConfig：sms/email 的 pick keys 加 `'mode'`，新增 logto 合并。original（182-185 行）:

```typescript
    sms: pick(base.sms ?? {}, patch.sms, ['httpUrl', 'httpHeaders', 'from'] as const),
    email: pick(base.email ?? {}, patch.email, ['httpUrl', 'httpHeaders', 'from'] as const),
    gemini: pick(base.gemini ?? {}, patch.gemini, ['apiKey'] as const),
    llm: pick(base.llm ?? {}, patch.llm, ['provider', 'baseUrl', 'apiKey', 'model'] as const),
```

new:

```typescript
    sms: pick(base.sms ?? {}, patch.sms, ['httpUrl', 'httpHeaders', 'from', 'mode'] as const),
    email: pick(base.email ?? {}, patch.email, ['httpUrl', 'httpHeaders', 'from', 'mode'] as const),
    gemini: pick(base.gemini ?? {}, patch.gemini, ['apiKey'] as const),
    llm: pick(base.llm ?? {}, patch.llm, ['provider', 'baseUrl', 'apiKey', 'model'] as const),
    logto: pick(base.logto ?? {}, patch.logto, ['endpoint', 'appId', 'appSecret'] as const),
```

3f. ChannelPublicView 加 `mode`。original（227-232 行）:

```typescript
/** 通道脱敏视图（不暴露 httpHeaders 明细） */
export interface ChannelPublicView {
  httpUrl: string;
  from: string;
  httpHeadersConfigured: boolean;
}
```

new:

```typescript
/** 通道脱敏视图（不暴露 httpHeaders 明细） */
export interface ChannelPublicView {
  httpUrl: string;
  from: string;
  httpHeadersConfigured: boolean;
  /** R16 发送模式（http 默认 | logto） */
  mode: 'http' | 'logto';
}
```

3g. ConfigPublicView 加 `logto` 视图。original（245-247 行）:

```typescript
  sms: ChannelPublicView;
  email: ChannelPublicView;
  gemini: { apiKeyConfigured: boolean };
```

new:

```typescript
  sms: ChannelPublicView;
  email: ChannelPublicView;
  /** R16 Logto 凭证脱敏视图（secret 仅标志位） */
  logto: { endpoint: string; appId: string; appSecretConfigured: boolean };
  gemini: { apiKeyConfigured: boolean };
```

3h. configPublicView：ch() helper 加 mode，返回值加 logto。original（253-257 行）:

```typescript
  const ch = (c?: ChannelConfig): ChannelPublicView => ({
    httpUrl: c?.httpUrl ?? '',
    from: c?.from ?? '',
    httpHeadersConfigured: !!c?.httpHeaders && Object.keys(c.httpHeaders).length > 0,
  });
```

new:

```typescript
  const ch = (c?: ChannelConfig): ChannelPublicView => ({
    httpUrl: c?.httpUrl ?? '',
    from: c?.from ?? '',
    httpHeadersConfigured: !!c?.httpHeaders && Object.keys(c.httpHeaders).length > 0,
    mode: c?.mode ?? 'http',
  });
```

original（271-274 行）:

```typescript
    register: registerVerifyPublic(cfg),
    sms: ch(cfg.sms),
    email: ch(cfg.email),
    gemini: { apiKeyConfigured: !!cfg.gemini?.apiKey },
```

new:

```typescript
    register: registerVerifyPublic(cfg),
    sms: ch(cfg.sms),
    email: ch(cfg.email),
    logto: {
      endpoint: cfg.logto?.endpoint ?? '',
      appId: cfg.logto?.appId ?? '',
      appSecretConfigured: !!cfg.logto?.appSecret,
    },
    gemini: { apiKeyConfigured: !!cfg.gemini?.apiKey },
```

3i. sanitizeConfigPatch：通道循环加 mode 校验，新增 logto 白名单节。original（320-329 行）:

```typescript
    for (const key of ['sms', 'email'] as const) {
      if (b[key] === undefined) continue;
      const c = b[key] as Record<string, unknown>;
      const httpUrl = strOrUndef(c.httpUrl, 500, `${key}.httpUrl`);
      const from = strOrUndef(c.from, 100, `${key}.from`);
      const entry: ChannelConfig = {};
      if (httpUrl !== undefined) entry.httpUrl = httpUrl;
      if (from !== undefined) entry.from = from;
      patch[key] = entry;
    }
```

new:

```typescript
    for (const key of ['sms', 'email'] as const) {
      if (b[key] === undefined) continue;
      const c = b[key] as Record<string, unknown>;
      const httpUrl = strOrUndef(c.httpUrl, 500, `${key}.httpUrl`);
      const from = strOrUndef(c.from, 100, `${key}.from`);
      const mode = c.mode !== undefined ? c.mode : undefined;
      if (mode !== undefined && mode !== 'http' && mode !== 'logto') {
        return { ok: false, error: `${key}.mode 必须是 http / logto` };
      }
      const entry: ChannelConfig = {};
      if (httpUrl !== undefined) entry.httpUrl = httpUrl;
      if (from !== undefined) entry.from = from;
      if (mode !== undefined) entry.mode = mode as ChannelConfig['mode'];
      patch[key] = entry;
    }
    if (b.logto !== undefined) {
      const l = b.logto as Record<string, unknown>;
      const endpoint = strOrUndef(l.endpoint, 500, 'logto.endpoint');
      const appId = strOrUndef(l.appId, 200, 'logto.appId');
      const appSecret = strOrUndef(l.appSecret, 500, 'logto.appSecret');
      const entry: LogtoConfig = {};
      if (endpoint !== undefined) entry.endpoint = endpoint;
      if (appId !== undefined) entry.appId = appId;
      // 空串/undefined → 不覆盖旧 secret（后台不回显、仅可覆盖）
      if (appSecret !== undefined && appSecret.length > 0) entry.appSecret = appSecret;
      patch.logto = entry;
    }
```

- [ ] **Step 4: 运行测试确认通过**

Run: `npx vitest run tests/server/config_store.test.ts`
Expected: 全部 PASS（原有 15 用例 + 新增 5 用例）。

- [ ] **Step 5: Commit**

```bash
git add server/config_store.ts tests/server/config_store.test.ts
git commit -m "feat(R16): 配置中心扩展 email.mode 与 logto 凭证区"
```

---

### Task 2: Logto M2M 桥接客户端（logto_client.ts 新建）

**Files:**
- Create: `server/logto_client.ts`
- Test: `tests/server/logto_client.test.ts`

- [ ] **Step 1: 写失败测试** — 新建 `tests/server/logto_client.test.ts`（Write 工具整文件创建）：

```typescript
/**
 * R16 Logto 桥接单测 — token 获取/缓存/过期刷新 + 发送/校验 API 错误映射
 * 隔离：vi.stubGlobal('fetch') mock，无真实网络。
 */
import { describe, it, expect, afterEach, vi } from 'vitest';
import {
  LogtoError, logtoBaseUrl, sendEmailVerifyCode, verifyEmailCode,
  type LogtoCredential,
} from '../../server/logto_client';

/** 每用例独立 endpoint，防 token 缓存跨用例串扰 */
function CRED(i: number): LogtoCredential {
  return { endpoint: `https://logto-${i}.example.com`, appId: 'app-1', appSecret: 'sec-1' };
}

/** fetch mock：/oidc/token → 200 + 动态令牌；其余按 apiStatus/body */
function stubApi(apiStatus = 204, apiBody?: unknown) {
  const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    const u = String(url);
    if (u.includes('/oidc/token')) {
      return new Response(JSON.stringify({ access_token: `tok-${Date.now()}`, expires_in: 3600 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (typeof apiBody !== 'undefined') {
      return new Response(JSON.stringify(apiBody), { status: apiStatus, headers: { 'Content-Type': 'application/json' } });
    }
    return new Response(null, { status: apiStatus });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('logtoBaseUrl', () => {
  it('去尾部斜杠', () => {
    expect(logtoBaseUrl('https://x.logto.app/')).toBe('https://x.logto.app');
    expect(logtoBaseUrl('https://x.logto.app///')).toBe('https://x.logto.app');
    expect(logtoBaseUrl('https://x.logto.app')).toBe('https://x.logto.app');
  });
});

describe('token 获取与缓存', () => {
  it('连续两次发送只取一次 token（缓存复用）；请求参数完整', async () => {
    const fetchMock = stubApi(204);
    await sendEmailVerifyCode(CRED(1), 'a@b.com');
    await sendEmailVerifyCode(CRED(1), 'a@b.com');
    const calls = fetchMock.mock.calls.filter(c => String(c[0]).includes('/oidc/token'));
    expect(calls).toHaveLength(1);
    const body = calls[0][1]?.body as URLSearchParams;
    expect(body.get('grant_type')).toBe('client_credentials');
    expect(body.get('resource')).toBe('https://logto-1.example.com/api');
    expect(body.get('scope')).toBe('all');
    expect(body.get('client_id')).toBe('app-1');
    expect(body.get('client_secret')).toBe('sec-1');
  });

  it('expires_in=60 → 每次发送重新取 token（提前 60s 刷新语义）', async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      const u = String(url);
      if (u.includes('/oidc/token')) {
        return new Response(JSON.stringify({ access_token: 'tok-x', expires_in: 60 }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(null, { status: 204 });
    });
    vi.stubGlobal('fetch', fetchMock);
    await sendEmailVerifyCode(CRED(2), 'a@b.com');
    await sendEmailVerifyCode(CRED(2), 'a@b.com');
    expect(fetchMock.mock.calls.filter(c => String(c[0]).includes('/oidc/token'))).toHaveLength(2);
  });

  it('token 端点 401 → 拒绝「凭证无效」且 LogtoError.status=401', async () => {
    stubApi(401);
    try {
      await sendEmailVerifyCode(CRED(3), 'a@b.com');
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(LogtoError);
      expect((err as LogtoError).message).toContain('凭证无效');
      expect((err as LogtoError).status).toBe(401);
    }
  });
});

describe('sendEmailVerifyCode', () => {
  it('发送成功：Bearer 头 + body {email} + 正确 URL', async () => {
    const fetchMock = stubApi(204);
    await sendEmailVerifyCode(CRED(4), 'a@b.com');
    const call = fetchMock.mock.calls.find(c => String(c[0]).includes('/api/verification-codes'))!;
    const init = call[1] as RequestInit;
    expect(String(call[0])).toBe('https://logto-4.example.com/api/verification-codes');
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBeDefined();
    expect(headers.Authorization.startsWith('Bearer ')).toBe(true);
    expect(JSON.parse(String(init.body))).toEqual({ email: 'a@b.com' });
  });

  it('429 → 拒绝「发送过于频繁」；501 → 拒绝「邮件服务未启用」；401 → 拒绝「凭证无效」', async () => {
    for (const [status, frag] of [[429, '发送过于频繁'], [501, '邮件服务未启用'], [401, '凭证无效']] as const) {
      stubApi(status);
      try {
        await sendEmailVerifyCode(CRED(5), 'a@b.com');
        expect.unreachable();
      } catch (err) {
        expect(err).toBeInstanceOf(LogtoError);
        expect((err as LogtoError).message).toContain(frag);
      }
    }
  });
});

describe('verifyEmailCode', () => {
  it('204 → {ok:true}', async () => {
    stubApi(204);
    await expect(verifyEmailCode(CRED(6), 'a@b.com', '123456')).resolves.toEqual({ ok: true });
  });

  it('400 → {ok:false, error:验证码不正确}', async () => {
    stubApi(400);
    await expect(verifyEmailCode(CRED(6), 'a@b.com', '000000')).resolves.toEqual({ ok: false, error: '验证码不正确' });
  });

  it('500 → 拒绝「校验失败（HTTP 500）」', async () => {
    stubApi(500);
    try {
      await verifyEmailCode(CRED(6), 'a@b.com', '123456');
      expect.unreachable();
    } catch (err) {
      expect((err as LogtoError).message).toContain('校验失败');
    }
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run tests/server/logto_client.test.ts`
Expected: FAIL — 模块 `../../server/logto_client` 不存在（导入错误）。

- [ ] **Step 3: 实现 `server/logto_client.ts`**（Write 工具整文件创建）：

```typescript
/**
 * R16 Logto 邮箱验证码桥接 — 机器对机器（M2M）凭证调用 Logto Management API
 *
 *  - POST /api/verification-codes         发送验证码邮件（Logto 服务端生成，本地不落盘）
 *  - POST /api/verification-codes/verify  校验验证码（Logto 服务端比对，一次性消费）
 *  - token 缓存：内存 Map（key=`${base}:${appId}`），提前 60s 刷新（防临界失效）
 *
 * 凭证来源：config.json 的 logto 区（endpoint/appId/appSecret，后台不回显）。
 */

export interface LogtoCredential {
  endpoint: string;
  appId: string;
  appSecret: string;
}

export class LogtoError extends Error {
  /** 关联 HTTP 状态码（网络/超时类错误无 status） */
  status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'LogtoError';
    this.status = status;
  }
}

/** 去尾部斜杠（endpoint 常被粘贴为 https://x.logto.app/） */
export function logtoBaseUrl(endpoint: string): string {
  return endpoint.replace(/\/+$/, '');
}

/** fetch 带超时（默认 10s；AbortController 中止） */
async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = 10_000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new LogtoError('无法连接 Logto（超时，检查 endpoint 与网络）');
    }
    throw new LogtoError('无法连接 Logto（检查 endpoint 与网络）');
  } finally {
    clearTimeout(timer);
  }
}

interface TokenEntry {
  token: string;
  expiresAt: number;
}

/** 进程级 token 缓存（key = `${base}:${appId}`；提前 60s 过期刷新） */
const tokenCache = new Map<string, TokenEntry>();

async function getManagementToken(cred: LogtoCredential): Promise<string> {
  const base = logtoBaseUrl(cred.endpoint);
  const key = `${base}:${cred.appId}`;
  const cached = tokenCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.token;

  const res = await fetchWithTimeout(`${base}/oidc/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      resource: `${base}/api`,
      scope: 'all',
      client_id: cred.appId,
      client_secret: cred.appSecret,
    }),
  });
  if (res.status === 401 || res.status === 403) {
    throw new LogtoError('Logto 凭证无效（endpoint / App ID / App Secret 不正确）', res.status);
  }
  if (!res.ok) throw new LogtoError(`Logto 获取令牌失败（HTTP ${res.status}）`, res.status);
  const body = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!body.access_token) throw new LogtoError('Logto 令牌响应缺少 access_token');
  // 提前 60s 刷新：实际有效期 = expires_in - 60s（expires_in 下限 60s 防除零/负值）
  const ttlMs = (Math.max(body.expires_in ?? 3600, 60) - 60) * 1000;
  tokenCache.set(key, { token: body.access_token, expiresAt: Date.now() + ttlMs });
  return body.access_token;
}

/** 发送邮箱验证码（Logto 服务端生成；本地不落盘，无泄露面） */
export async function sendEmailVerifyCode(cred: LogtoCredential, email: string): Promise<void> {
  const token = await getManagementToken(cred);
  const res = await fetchWithTimeout(`${logtoBaseUrl(cred.endpoint)}/api/verification-codes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ email }),
  });
  if (res.status === 204) return;
  if (res.status === 429) throw new LogtoError('发送过于频繁，请稍后再试', 429);
  if (res.status === 501) throw new LogtoError('Logto 内置邮件服务未启用（Logto 控制台 → 邮件连接器）', 501);
  if (res.status === 401 || res.status === 403) {
    throw new LogtoError('Logto 凭证无效（endpoint / App ID / App Secret 不正确）', res.status);
  }
  throw new LogtoError(`Logto 验证码发送失败（HTTP ${res.status}）`, res.status);
}

/** 校验邮箱验证码（一次性由 Logto 服务端消费） */
export async function verifyEmailCode(
  cred: LogtoCredential,
  email: string,
  code: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const token = await getManagementToken(cred);
  const res = await fetchWithTimeout(`${logtoBaseUrl(cred.endpoint)}/api/verification-codes/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ email, verificationCode: code }),
  });
  if (res.status === 204) return { ok: true };
  if (res.status === 400) return { ok: false, error: '验证码不正确' };
  if (res.status === 401 || res.status === 403) {
    throw new LogtoError('Logto 凭证无效（endpoint / App ID / App Secret 不正确）', res.status);
  }
  throw new LogtoError(`Logto 验证码校验失败（HTTP ${res.status}）`, res.status);
}
```

- [ ] **Step 4: 运行测试确认通过**

Run: `npx vitest run tests/server/logto_client.test.ts`
Expected: 全部 PASS。

- [ ] **Step 5: Commit**

```bash
git add server/logto_client.ts tests/server/logto_client.test.ts
git commit -m "feat(R16): Logto M2M 桥接客户端（token 缓存 + 发码/校验）"
```

### Task 3: verify_codes 双模式改造（HTTP 模板 + Logto 桥接）

**Files:**
- Create: `tests/server/verify_codes.test.ts`
- Modify: `server/verify_codes.ts`

**说明**：本任务把验证码模块改造为双模式：
- `mode: 'http'`（默认/现有行为）：验证码本地生成，POST 到后台配置的通道 URL（零回归）；
- `mode: 'logto'`（仅邮箱）：验证码由 Logto 服务端生成/校验（调 Task 2 的 `sendEmailVerifyCode` / `verifyEmailCode`，其内部自行取 M2M token），本地不存码、节流仅记成功；Logto 参数未配置 → 明确错误文案引导后台。

注意：`consumeVerifyCode` 变 async 后，`auth.ts` 的调用点统一 `await` 放在 Task 4；Task 3 提交后现有 `auth.test.ts` 仍通过——mode `none` 下 `verifyRegisterCodes` 不触碰 `consumeVerifyCode`，且 TS 对未 await 的 Promise 表达式不报编译错误。

- [ ] **Step 1: 写失败测试** — 新建 `tests/server/verify_codes.test.ts`：

```ts
/**
 * R12/R16 验证码双模式测试：
 *  - HTTP 模板模式（回归）：本地发码/消费、重发间隔、通道未配置文案；
 *  - Logto 模式（email）：走 logto_client 桥接、本地不存码、成功节流、错误文案；
 *  - 模式边界：sms 不受 mode:logto 影响、mode:http 消费不触碰 Logto。
 * 隔离：vi.mock logto_client（保留 LogtoError 类供 instanceof）；fetch 用 vi.stubGlobal 桩；
 *       各用例使用独立邮箱，避免模块级节流表/验证码表串扰。
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import type { ChannelConfig, LogtoConfig } from '../../server/config_store.ts';
import { sendVerifyCode, consumeVerifyCode, peekVerifyCode } from '../../server/verify_codes.ts';
import { sendEmailVerifyCode, verifyEmailCode, LogtoError } from '../../server/logto_client.ts';

vi.mock('../../server/logto_client.ts', async () => {
  const actual = await vi.importActual<typeof import('../../server/logto_client.ts')>('../../server/logto_client.ts');
  return {
    ...actual, // 保留 LogtoError 类（verify_codes 的 instanceof 判定依赖它）
    sendEmailVerifyCode: vi.fn(),
    verifyEmailCode: vi.fn(),
  };
});

const HTTP_CFG: ChannelConfig = { httpUrl: 'https://httpbin.example/send', from: '测试', mode: 'http' };
const LOGTO_CFG: LogtoConfig = { endpoint: 'https://logto.example.com', appId: 'app-id', appSecret: 'app-secret' };

beforeEach(() => {
  vi.clearAllMocks();
});

describe('HTTP 模板模式（回归）', () => {
  it('send → 本地登记 6 位码；consume 一次性通过', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 200 }));
    try {
      const r = await sendVerifyCode('email', 'http-ok@test.com', HTTP_CFG);
      expect(r.ok).toBe(true);
      const code = peekVerifyCode('email', 'http-ok@test.com');
      expect(code).toMatch(/^\d{6}$/);
      const c = await consumeVerifyCode('email', 'http-ok@test.com', code!);
      expect(c.ok).toBe(true);
      expect(peekVerifyCode('email', 'http-ok@test.com')).toBeNull(); // 一次性
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('同目标 60s 内重发 → retryAfterMs 节流', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 200 }));
    try {
      expect((await sendVerifyCode('email', 'http-throttle@test.com', HTTP_CFG)).ok).toBe(true);
      const r2 = await sendVerifyCode('email', 'http-throttle@test.com', HTTP_CFG);
      expect(r2.ok).toBe(false);
      expect(r2.retryAfterMs).toBeGreaterThan(0);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('通道未配置 → 引导后台配置的错误文案', async () => {
    const r = await sendVerifyCode('email', 'http-no-url@test.com', { httpUrl: '', from: '', mode: 'http' });
    expect(r.ok).toBe(false);
    expect(r.error).toContain('未配置');
  });
});

describe('Logto 模式（email，mode: logto）', () => {
  it('send → 调 sendEmailVerifyCode；本地不存码', async () => {
    vi.mocked(sendEmailVerifyCode).mockResolvedValue(); // Promise<void>
    const r = await sendVerifyCode('email', 'send-logto@test.com', { ...HTTP_CFG, mode: 'logto' }, LOGTO_CFG);
    expect(r.ok).toBe(true);
    expect(sendEmailVerifyCode).toHaveBeenCalledWith(
      { endpoint: 'https://logto.example.com', appId: 'app-id', appSecret: 'app-secret' },
      'send-logto@test.com',
    );
    expect(peekVerifyCode('email', 'send-logto@test.com')).toBeNull(); // Logto 持有验证码，本地不存
  });

  it('send → Logto 凭证错误 → 引导后台的错误文案', async () => {
    vi.mocked(sendEmailVerifyCode).mockRejectedValue(new LogtoError('Logto 凭证无效（endpoint / App ID / App Secret 不正确）', 401));
    const r = await sendVerifyCode('email', 'send-no-cred@test.com', { ...HTTP_CFG, mode: 'logto' }, LOGTO_CFG);
    expect(r.ok).toBe(false);
    expect(r.error).toContain('Logto 凭证无效');
  });

  it('send → Logto 成功节流：60s 内不重发（只记成功时间，不记码）', async () => {
    vi.mocked(sendEmailVerifyCode).mockResolvedValue();
    expect((await sendVerifyCode('email', 'throttle-logto@test.com', { ...HTTP_CFG, mode: 'logto' }, LOGTO_CFG)).ok).toBe(true);
    const r2 = await sendVerifyCode('email', 'throttle-logto@test.com', { ...HTTP_CFG, mode: 'logto' }, LOGTO_CFG);
    expect(r2.ok).toBe(false);
    expect(r2.retryAfterMs).toBeGreaterThan(0);
  });

  it('send → Logto 参数未配置 → 引导后台的错误文案', async () => {
    const r = await sendVerifyCode('email', 'no-logto-cfg@test.com', { ...HTTP_CFG, mode: 'logto' }); // 缺第 4 参
    expect(r.ok).toBe(false);
    expect(r.error).toContain('未配置');
  });

  it('consume → 调 verifyEmailCode 透传结果', async () => {
    vi.mocked(verifyEmailCode).mockResolvedValue({ ok: true });
    const r = await consumeVerifyCode('email', 'consume-logto@test.com', '123456', { ...HTTP_CFG, mode: 'logto' }, LOGTO_CFG);
    expect(r.ok).toBe(true);
    expect(verifyEmailCode).toHaveBeenCalledWith(
      { endpoint: 'https://logto.example.com', appId: 'app-id', appSecret: 'app-secret' },
      'consume-logto@test.com',
      '123456',
    );
  });

  it('consume → Logto 校验失败 → 返回错误而非抛异常', async () => {
    vi.mocked(verifyEmailCode).mockResolvedValue({ ok: false, error: '验证码不正确' });
    const r = await consumeVerifyCode('email', 'consume-bad@test.com', '000000', { ...HTTP_CFG, mode: 'logto' }, LOGTO_CFG);
    expect(r.ok).toBe(false);
    expect(r.error).toBe('验证码不正确');
  });

  it('consume → Logto 凭证错误 → 不 throw，返回引导文案', async () => {
    vi.mocked(verifyEmailCode).mockRejectedValue(new LogtoError('Logto 凭证无效（endpoint / App ID / App Secret 不正确）', 401));
    const r = await consumeVerifyCode('email', 'consume-no-cred@test.com', '123456', { ...HTTP_CFG, mode: 'logto' }, LOGTO_CFG);
    expect(r.ok).toBe(false);
    expect(r.error).toContain('Logto 凭证无效');
  });
});

describe('通道/模式边界', () => {
  it('sms 通道 mode:logto → 忽略，仍走 HTTP 模板', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 200 }));
    try {
      const r = await sendVerifyCode('sms', '13900139000', { httpUrl: 'https://sms.example/send', from: '测试', mode: 'logto' }, LOGTO_CFG);
      expect(r.ok).toBe(true);
      expect(sendEmailVerifyCode).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('consume mode:http → 走本地表，不触碰 Logto', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 200 }));
    try {
      await sendVerifyCode('email', 'http-consume@test.com', HTTP_CFG);
      const code = peekVerifyCode('email', 'http-consume@test.com')!;
      vi.mocked(verifyEmailCode).mockClear();
      const r = await consumeVerifyCode('email', 'http-consume@test.com', code);
      expect(r.ok).toBe(true);
      expect(verifyEmailCode).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run tests/server/verify_codes.test.ts`
Expected: FAIL——`consumeVerifyCode` 现为同步函数（`await` 非 Promise 无效果报错）、`sendVerifyCode` 无第 4 参（多余参数类型错误）、Logto 分支未实现。整文件编译/运行失败。

- [ ] **Step 3: 实现** — 修改 `server/verify_codes.ts`，共 5 处 SearchReplace：

**3a. 扩展 import（现 14-15 行）**

```ts
import { randomInt } from 'node:crypto';
import type { ChannelConfig, LogtoConfig } from './config_store.ts';
import { sendEmailVerifyCode, verifyEmailCode, LogtoError, type LogtoCredential } from './logto_client.ts';
```

**3b. 新增 Logto 成功节流表（紧随 `const codes = new Map<string, CodeEntry>();` 之后）**

```ts
/** 进程级验证码表（key = `${channel}:${to}`） */
const codes = new Map<string, CodeEntry>();

/** Logto 通道最近成功发送时间（key = `${channel}:${to}`；验证码本体由 Logto 持有，本地只记成功节流） */
const logtoSentAt = new Map<string, number>();
```

**3c. 新增 3 个 helper（紧随 keyOf 函数之后）**

```ts
function keyOf(channel: VerifyChannel, to: string): string {
  return `${channel}:${to.toLowerCase()}`;
}

/** Logto 模式同目标重发剩余等待（毫秒；0 = 可立即发送） */
function logtoWaitMs(channel: VerifyChannel, to: string): number {
  const sentAt = logtoSentAt.get(keyOf(channel, to));
  if (!sentAt) return 0;
  const wait = sentAt + SEND_INTERVAL_MS - Date.now();
  return wait > 0 ? wait : 0;
}

/** 组装 Logto M2M 凭证（调用方已校验三项齐全；appSecret 仅用于换取 token，不落日志） */
function toLogtoCredential(logto: LogtoConfig): LogtoCredential {
  return { endpoint: logto.endpoint!, appId: logto.appId!, appSecret: logto.appSecret! };
}

/** Logto 桥接错误 → 用户可读文案（401/403 给后台配置指引） */
function logtoErrorText(err: unknown): string {
  if (err instanceof LogtoError) {
    return err.status === 401 || err.status === 403
      ? 'Logto 凭证无效（后台 → 系统配置 → Logto 对接参数不正确）'
      : err.message;
  }
  return `Logto 通道调用失败：${err instanceof Error ? err.message : '未知错误'}`;
}
```

**3d. sendVerifyCode：加第 4 参 + Logto 分支（置于 issueVerifyCode 之前）**

```ts
export async function sendVerifyCode(
  channel: VerifyChannel,
  to: string,
  cfg: ChannelConfig | undefined,
  logto?: LogtoConfig | undefined,
): Promise<{ ok: boolean; error?: string; retryAfterMs?: number }> {
  // Logto 模式（仅邮箱）：验证码由 Logto 服务端生成，本地只做成功节流
  if (channel === 'email' && cfg?.mode === 'logto') {
    const wait = logtoWaitMs(channel, to);
    if (wait > 0) return { ok: false, error: '发送过于频繁，请稍后再试', retryAfterMs: wait };
    if (!logto?.endpoint || !logto.appId || !logto.appSecret) {
      return { ok: false, error: 'Logto 对接参数未配置（后台 → 系统配置 → Logto 对接）' };
    }
    try {
      await sendEmailVerifyCode(toLogtoCredential(logto), to);
      logtoSentAt.set(keyOf(channel, to), Date.now()); // 仅记成功节流，验证码不落本地
      console.log(`[verify] email 验证码已通过 Logto 发送: ${mask(to)}`);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: logtoErrorText(err) };
    }
  }
  const issued = issueVerifyCode(channel, to);
```

**3e. consumeVerifyCode：改 async + 第 4/5 参 + Logto 分支**

```ts
export async function consumeVerifyCode(
  channel: VerifyChannel,
  to: string,
  input: string,
  cfg?: ChannelConfig | undefined,
  logto?: LogtoConfig | undefined,
): Promise<{ ok: boolean; error?: string }> {
  // Logto 模式（仅邮箱）：由 Logto 服务端校验（结果直接透传）
  if (channel === 'email' && cfg?.mode === 'logto') {
    if (!logto?.endpoint || !logto.appId || !logto.appSecret) {
      return { ok: false, error: 'Logto 对接参数未配置（后台 → 系统配置 → Logto 对接）' };
    }
    try {
      return await verifyEmailCode(toLogtoCredential(logto), to, input);
    } catch (err) {
      return { ok: false, error: logtoErrorText(err) };
    }
  }
  const key = keyOf(channel, to);
```

- [ ] **Step 4: 运行测试确认通过**

Run: `npx vitest run tests/server/verify_codes.test.ts`
Expected: 全部 PASS（12 用例）。

再跑回归确认未破坏既有模块：

Run: `npx vitest run tests/server/logto_client.test.ts tests/server/config_store.test.ts`
Expected: 全部 PASS（这两个模块不受本任务影响）。

注意：`tests/server/auth.test.ts` 此时会**暂时失败**——mode both/either 用例调用未 await 的 `consumeVerifyCode`，async 函数返回 Promise，`r.ok` 为 undefined 被误判为校验失败（部分用例碰巧仍过）。这是预期的中间态，Task 4 统一 `await` 后恢复全绿，勿在本任务修改 auth.ts。

- [ ] **Step 5: Commit**

```bash
git add server/verify_codes.ts tests/server/verify_codes.test.ts
git commit -m "feat(R16): verify_codes 双模式（HTTP 模板 + Logto 桥接，本地不存码）"
```

### Task 4: 注册来源字段（UserRow.source + auth.ts 全链路 + 测试加固）

**Files:**
- Modify: `server/data_store.ts:48-57`
- Modify: `server/routes/auth.ts`
- Test: `tests/server/auth.test.ts`

**说明**：`source`（从哪里知道我们）为注册必填（≤32 字符），落库 `UserRow.source`（可选字段，旧数据零迁移）。顺带把 Task 3 遗留的 `consumeVerifyCode` 异步调用统一 `await`（mode both/either 用例在此任务恢复全绿）。

- [ ] **Step 1: 写失败测试** — 修改 `tests/server/auth.test.ts`，共 12 处 SearchReplace：

**1a. import 加 loadStore（14 行 `import { peekVerifyCode } ...` 之后）**

```ts
import { loadStore } from '../../server/data_store';
```

**1b. 用例「注册（手机+邮箱+密码）」payload 补 source（131-134 行）**

```ts
        body: JSON.stringify({
          name: '测试用户', phone: '13800138000', email: 'tester@example.com',
          password: 'pass12345', deviceId: DEVICE, source: '测试',
        }),
```

**1c. 用例「注册重复手机号」payload 补 source（152-155 行）**

```ts
      const payload = {
        name: '重复用户', phone: '13700137000', email: 'dup@example.com',
        password: 'pass12345', deviceId: DEVICE, source: '测试',
      };
```

**1d. 用例「格式校验」归一化注册补 source（194 行）**

```ts
      const ok = await reg({ name: '归一化', phone: '13400134000', email: 'UPPER@Example.COM', password: 'pass12345', source: '测试' });
```

**1e. 用例「登录限流」注册补 source（207-210 行）**

```ts
        body: JSON.stringify({
          name: '限流用户', phone, email: 'ratelimit@example.com',
          password: 'pass12345', deviceId: DEVICE, source: '测试',
        }),
```

**1f. 用例「mode none 免验证」补 source（248 行）**

```ts
        body: JSON.stringify({ name: '免验证', phone: '13500135000', email: 'noverify@example.com', password: 'pass12345', deviceId: DEVICE, source: '测试' }),
```

**1g. 用例「mode both」payload 补 source（259 行）**

```ts
      const payload = { name: '双验证', phone, email, password: 'pass12345', deviceId: DEVICE, source: '测试' };
```

**1h. 用例「mode either」择一注册补 source（309-311 行）**

```ts
        body: JSON.stringify({ name: '择一', phone: '13200132000', email, password: 'pass12345', deviceId: DEVICE, emailCode, source: '测试' }),
```

**1i. ⚠️ 陷阱点：用例「mode either」择一2 补 source（317 行）**——source 校验在验证码校验**之前**，缺 source 返回「来源必填」而非「请完成邮箱或短信验证码验证」，320 行断言 `.error.toContain('验证')` 将失败。必须补：

```ts
        body: JSON.stringify({ name: '择一2', phone: '13100131000', email: 'either2@example.com', password: 'pass12345', deviceId: DEVICE, source: '测试' }),
```

**1j. 用例「重发限流」锁定循环补 source（336-338 行）**

```ts
          body: JSON.stringify({ name: `锁${i}`, phone: `1300013000${i}`, email: `lock${i}@example.com`, password: 'pass12345', deviceId: DEVICE, emailCode: '000000', source: '测试' }),
```

**1k. 用例「重发限流」锁定后补 source（343-345 行）**

```ts
        body: JSON.stringify({ name: '锁定后', phone: '13900139001', email: 'locked@example.com', password: 'pass12345', deviceId: DEVICE, emailCode: code, source: '测试' }),
```

**1l. 文件末尾追加新 describe（350 行 `});` 之后）**

```ts
describe('R16 注册来源（source 必填 ≤32 字符）', () => {
  it('缺 source → 400「来源必填」', async () => {
    await withServer(async base => {
      const reg = await fetch(`${base}/api/auth/register`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: '无来源', phone: '13100131001', email: 'nosource@example.com', password: 'pass12345', deviceId: DEVICE }),
      });
      expect(reg.status).toBe(400);
      expect((await reg.json()).error).toContain('来源必填');
    });
  });

  it('source 超 32 字符 → 400「来源过长」', async () => {
    await withServer(async base => {
      const reg = await fetch(`${base}/api/auth/register`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: '来源过长', phone: '13100131002', email: 'longsource@example.com', password: 'pass12345', deviceId: DEVICE, source: '源'.repeat(33) }),
      });
      expect(reg.status).toBe(400);
      expect((await reg.json()).error).toContain('来源过长');
    });
  });

  it('带 source 注册 → 200 且落库 source 字段', async () => {
    await withServer(async base => {
      const reg = await fetch(`${base}/api/auth/register`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: '小红书用户', phone: '13100131003', email: 'xiaohongshu@example.com', password: 'pass12345', deviceId: DEVICE, source: '小红书' }),
      });
      expect(reg.status).toBe(200);
      const store = loadStore();
      const user = Object.values(store.users).find(u => u.email === 'xiaohongshu@example.com');
      expect(user?.source).toBe('小红书');
    });
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run tests/server/auth.test.ts`
Expected: 新 describe 的 3 用例 FAIL（服务端尚无 source 校验：缺 source 注册仍 200 → 400 断言失败；超长仍 200 → 失败；`user.source` 为 undefined → 失败）。其余既有用例（已补 source，服务端忽略该字段）PASS——注意 mode both/either 用例因 Task 3 的未 await `consumeVerifyCode` 会 FAIL，此为预期中间态，本任务 Step 3 一并修复。

- [ ] **Step 3: 实现** — 修改 2 个文件，共 7 处 SearchReplace：

**3a. `server/data_store.ts`：UserRow 加 source（48-53 行）**

```ts
export interface UserRow {
  userId: string;
  name: string;
  phone?: string;
  email?: string;
  /** R16 注册来源（必填 ≤32 字符；可选字段，旧数据零迁移） */
  source?: string;
  passwordHash: string;
```

**3b. `server/routes/auth.ts`：import 加类型（21 行）**

```ts
import { loadConfig, registerVerifyPublic, requiredVerifyChannels, type ChannelConfig, type LogtoConfig } from '../config_store.ts';
```

**3c. verify/send 路由：sendVerifyCode 传第 4 参 cfg.logto（140-141 行）**

```ts
  const cfg = loadConfig();
  const result = await sendVerifyCode(channel, to, channel === 'email' ? cfg.email : cfg.sms, cfg.logto);
```

**3d. verifyRegisterCodes：变 async + 通道配置参数 + await（152-178 行整函数替换）**

```ts
async function verifyRegisterCodes(
  email: string | undefined,
  phone: string | undefined,
  emailCode: string,
  smsCode: string,
  emailCfg: ChannelConfig | undefined,
  smsCfg: ChannelConfig | undefined,
  logto: LogtoConfig | undefined,
): Promise<string | null> {
  const req = requiredVerifyChannels();
  const pub = registerVerifyPublic();
  // both / 单通道 either → required 已推导为必验通道
  if (req.email) {
    if (!email) return '邮箱必填';
    const r = await consumeVerifyCode('email', email, emailCode, emailCfg, logto);
    if (!r.ok) return r.error ?? '邮箱验证码不正确';
  }
  if (req.sms) {
    if (!phone) return '手机号必填';
    const r = await consumeVerifyCode('sms', phone, smsCode, smsCfg);
    if (!r.ok) return r.error ?? '短信验证码不正确';
  }
  // either + 双通道开启 → 前端择一，服务端校验至少一项通过
  if (!req.email && !req.sms && pub.mode === 'either' && pub.emailVerify && pub.smsVerify) {
    const emailOk = email ? (await consumeVerifyCode('email', email, emailCode, emailCfg, logto)).ok : false;
    const smsOk = phone ? (await consumeVerifyCode('sms', phone, smsCode, smsCfg)).ok : false;
    if (!emailOk && !smsOk) return '请完成邮箱或短信验证码验证';
  }
  return null;
}
```

**3e. register 路由：async + source 校验（181-196 行）**

```ts
authRouter.post('/api/auth/register', async (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const deviceId = normalizeDeviceId(req.body?.deviceId);
  if (!name || name.length > 32) return res.status(400).json({ error: '名字必填（32 字以内）' });
  if (!isPasswordAcceptable(password)) return res.status(400).json({ error: '密码需 8-128 位' });

  const phoneId = normalizeIdentifier(req.body?.phone);
  const emailId = normalizeIdentifier(req.body?.email);
  const phone = phoneId?.kind === 'phone' ? phoneId.value : undefined;
  const email = emailId?.kind === 'email' ? emailId.value : undefined;
  // R9 注册四项全必填：名字/邮箱/手机/密码缺一不可（手机与邮箱均为独立必填校验）
  if (!req.body?.phone) return res.status(400).json({ error: '手机号必填' });
  if (!phone) return res.status(400).json({ error: '手机号格式不正确' });
  if (!req.body?.email) return res.status(400).json({ error: '邮箱必填' });
  if (!email) return res.status(400).json({ error: '邮箱格式不正确' });

  // R16 注册来源必填（≤32 字符）
  const source = typeof req.body?.source === 'string' ? req.body.source.trim() : '';
  if (!source) return res.status(400).json({ error: '来源必填（从哪里知道我们）' });
  if (source.length > 32) return res.status(400).json({ error: '来源过长（≤32 字符）' });
```

**3f. register 路由：verifyErr await + loadConfig（198-202 行）**

```ts
  // R12 验证码总校验（开关关闭时自动跳过；mode none 零感知向后兼容）
  const emailCode = typeof req.body?.emailCode === 'string' ? req.body.emailCode : '';
  const smsCode = typeof req.body?.smsCode === 'string' ? req.body.smsCode : '';
  const cfg = loadConfig(); // R16 Logto 模式：把 logto 凭证区传给验证码消费
  const verifyErr = await verifyRegisterCodes(email, phone, emailCode, smsCode, cfg.email, cfg.sms, cfg.logto);
  if (verifyErr) return res.status(400).json({ error: verifyErr });
```

**3g. register 路由：createUser 落 source（210 行）**

```ts
  const user = createUser(store, { name, phone, email, source, passwordHash: hashPassword(password) });
```

- [ ] **Step 4: 运行测试确认通过**

Run: `npx vitest run tests/server/auth.test.ts`
Expected: 全部 PASS（既有 15 用例 + 新 3 用例；mode both/either 的未 await 问题同步修复）。

- [ ] **Step 5: Commit**

```bash
git add server/data_store.ts server/routes/auth.ts tests/server/auth.test.ts
git commit -m "feat(R16): 注册来源必填字段（服务端校验 + UserRow.source 落库 + 异步验证码统一 await）"
```

### Task 5: 注册表单来源下拉（licenseStore 类型 + AccountPanel UI）

**Files:**
- Modify: `src/stores/licenseStore.ts:94-101`
- Modify: `src/components/panels/AccountPanel.tsx`

**说明**：注册表单新增必填来源下拉（小红书/抖音/X/朋友推荐/其他→自由输入 ≤32 字）。本项目前端组件无单测基础设施（无 testing-library），本任务以 `tsc --noEmit` 为验证门槛，交互验收并入 Task 8 端到端实测。

- [ ] **Step 1: 实现** — 共 6 处 SearchReplace：

**1a. `src/stores/licenseStore.ts`：register 入参加 source（94-101 行）**

```ts
  register: (input: {
    name: string;
    phone?: string;
    email?: string;
    password: string;
    emailCode?: string;
    smsCode?: string;
    /** R16 注册来源（必填 ≤32 字符） */
    source?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
```

**1b. `src/components/panels/AccountPanel.tsx`：state 加来源（35 行 regSmsCode 之后）**

```ts
  const [regSmsCode, setRegSmsCode] = useState('');
  // R16 注册来源（下拉 + 「其他」自由输入）
  const [regSource, setRegSource] = useState(''); // 当前选中项（''=未选择）
  const [regSourceOther, setRegSourceOther] = useState(''); // 「其他」自由输入
```

**1c. JSX：邮箱输入框后插来源下拉（209 行之后）**

```tsx
                <input value={regEmail} onChange={e => setRegEmail(e.target.value)} placeholder="邮箱（必填）" className={inputCls} />
                {/* R16 注册来源（必填；「其他」自由输入 ≤32 字） */}
                <select value={regSource} onChange={e => setRegSource(e.target.value)} className={inputCls}>
                  <option value="" disabled>从哪里知道我们（必填）</option>
                  <option value="小红书">小红书</option>
                  <option value="抖音">抖音</option>
                  <option value="X（推特）">X（推特）</option>
                  <option value="朋友推荐">朋友推荐</option>
                  <option value="其他">其他</option>
                </select>
                {regSource === '其他' && (
                  <input value={regSourceOther} onChange={e => setRegSourceOther(e.target.value)} placeholder="请填写具体来源（≤32 字）" className={inputCls} maxLength={32} />
                )}
```

**1d. onClick 校验：needEmail 校验后加 source 校验（245 行之后）**

```tsx
                    if (needEmail && !regEmailCode.trim()) { setMessage({ ok: false, text: '请先获取并填写邮箱验证码' }); return; }
                    // R16 来源必填（「其他」需填具体来源）
                    const finalSource = regSource === '其他' ? regSourceOther.trim() : regSource;
                    if (!finalSource) { setMessage({ ok: false, text: '请选择从哪里知道我们' }); return; }
                    if (finalSource.length > 32) { setMessage({ ok: false, text: '来源过长（≤32 字符）' }); return; }
```

**1e. register 调用对象加 source（253 行之后）**

```tsx
                        emailCode: regEmailCode.trim() || undefined,
                        smsCode: regSmsCode.trim() || undefined,
                        source: finalSource,
                      }),
```

**1f. 注册按钮 disabled 加来源条件（258 行）**

```tsx
                  disabled={busy || !regName.trim() || !regPhone.trim() || !regEmail.trim() || regPassword.length < 8 || !regSource || (regSource === '其他' && !regSourceOther.trim())}
```

- [ ] **Step 2: 类型校验**

Run: `npx tsc --noEmit`
Expected: 无错误（`source` 类型在 store 与组件两侧一致）。

- [ ] **Step 3: Commit**

```bash
git add src/stores/licenseStore.ts src/components/panels/AccountPanel.tsx
git commit -m "feat(R16): 注册表单来源下拉（必填 ≤32 字，「其他」自由输入）"
```

---

### Task 6: 后台来源展示 + Logto 实测端点（admin.ts / shared.ts / UsersTab / admin.test.ts）

**Files:**
- Modify: `server/routes/admin.ts`（5 处：import / AdminUserView / listUsers / getUserDetail / 新端点）
- Modify: `src/components/admin/shared.ts`（2 处：AdminUserView / UserDetail 类型）
- Modify: `src/components/admin/UsersTab.tsx`（1 处：用户详情来源展示）
- Test: `tests/server/admin.test.ts`（4 处）

- [ ] **Step 1: 写失败测试** — `tests/server/admin.test.ts` 4 处 SearchReplace：

**1a. vitest import 加 vi（第 7 行）**

original:
```typescript
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
```

new:
```typescript
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
```

**1b. import 区加 verify_codes import + vi.mock（第 19 行 LicenseStoreData import 之后）**

original:
```typescript
import { evaluateAuthDecision } from '../../server/middleware/authGuard';
import type { LicenseStoreData } from '../../server/data_store';
```

new:
```typescript
import { evaluateAuthDecision } from '../../server/middleware/authGuard';
import type { LicenseStoreData } from '../../server/data_store';
import { sendVerifyCode, consumeVerifyCode } from '../../server/verify_codes';

// R16 网络隔离：保留 verify_codes 实际实现，仅替换 sendVerifyCode/consumeVerifyCode 为 vi.fn()（现有用例零影响）
vi.mock('../../server/verify_codes', async () => {
  const actual = await vi.importActual<typeof import('../../server/verify_codes')>('../../server/verify_codes');
  return { ...actual, sendVerifyCode: vi.fn(), consumeVerifyCode: vi.fn() };
});
```

**1c. seedStore 的 u_test_001 加 source（第 96 行 createdAt 前）**

original:
```typescript
        email: 'zhangsan@example.com',
        passwordHash: 'scrypt$16384$abc$def',
        createdAt: now - 8 * DAY_MS,
```

new:
```typescript
        email: 'zhangsan@example.com',
        passwordHash: 'scrypt$16384$abc$def',
        source: '小红书',
        createdAt: now - 8 * DAY_MS,
```

**1d. 文件末尾追加两个新 describe（锚定「stats 统计数值正确」用例尾部）**

original:
```typescript
  it('stats 统计数值正确', async () => {
    writeSeed();
    await withEnv(adminEnv(), () =>
      withServer(async base => {
        const body = await (await fetch(`${base}/api/admin/stats`, { headers: { Authorization: 'Bearer test-admin-token-123' } })).json();
        expect(body.users).toBe(2);
        expect(body.devices).toBe(1);
        expect(body.redemptions).toBe(1);
        expect(body.activeGrants).toBe(1); // 设备 fs_yang 有效；用户 bazi 已过期不计
        expect(body.disabledUsers).toBe(0);
        expect(body.disabledModules).toBe(0);
      }),
    );
  });
});
```

new:

```typescript
  it('stats 统计数值正确', async () => {
    writeSeed();
    await withEnv(adminEnv(), () =>
      withServer(async base => {
        const body = await (await fetch(`${base}/api/admin/stats`, { headers: { Authorization: 'Bearer test-admin-token-123' } })).json();
        expect(body.users).toBe(2);
        expect(body.devices).toBe(1);
        expect(body.redemptions).toBe(1);
        expect(body.activeGrants).toBe(1); // 设备 fs_yang 有效；用户 bazi 已过期不计
        expect(body.disabledUsers).toBe(0);
        expect(body.disabledModules).toBe(0);
      }),
    );
  });
});

/** R16 Logto 实测端点环境：email.mode=logto + 可选 logto 凭证（不传凭证 → 凭证不全分支） */
const logtoEnv = (logto?: { endpoint: string; appId: string; appSecret: string }) => {
  saveConfig(
    { admin: { token: 'test-admin-token-123' }, license: { jwtSecret: SECRET }, email: { mode: 'logto' }, ...(logto ? { logto } : {}) },
    tmpConfig,
  );
  return { LICENSE_DATA_FILE: tmpFile, CONFIG_FILE: tmpConfig } as NodeJS.ProcessEnv;
};

describe('R16 用户来源字段', () => {
  it('列表与详情透传 source（种子用户为小红书）', async () => {
    writeSeed();
    await withEnv(adminEnv(), () =>
      withServer(async base => {
        const list = await (await fetch(`${base}/api/admin/users`, { headers: { Authorization: 'Bearer test-admin-token-123' } })).json();
        const u1 = list.users.find((u: { userId: string }) => u.userId === 'u_test_001');
        expect(u1.source).toBe('小红书');
        const detail = await (await fetch(`${base}/api/admin/users/u_test_001`, { headers: { Authorization: 'Bearer test-admin-token-123' } })).json();
        expect(detail.source).toBe('小红书');
      }),
    );
  });
});

describe('R16 Logto 实测端点 /api/admin/verify/logto-test', () => {
  const H = { Authorization: 'Bearer test-admin-token-123', 'Content-Type': 'application/json' };

  it('action 非法 / 邮箱不合法 / verify 缺 6 位码 → 400', async () => {
    await withEnv(logtoEnv({ endpoint: 'https://logto.example.com', appId: 'app-1', appSecret: 'sec-1' }), () =>
      withServer(async base => {
        const r1 = await fetch(`${base}/api/admin/verify/logto-test`, { method: 'POST', headers: H, body: JSON.stringify({ action: 'hack', email: 'a@b.com' }) });
        expect(r1.status).toBe(400);
        const r2 = await fetch(`${base}/api/admin/verify/logto-test`, { method: 'POST', headers: H, body: JSON.stringify({ action: 'send', email: 'not-an-email' }) });
        expect(r2.status).toBe(400);
        const r3 = await fetch(`${base}/api/admin/verify/logto-test`, { method: 'POST', headers: H, body: JSON.stringify({ action: 'verify', email: 'a@b.com', code: '12ab' }) });
        expect(r3.status).toBe(400);
      }),
    );
  });

  it('email.mode 非 logto → 400 提示切换模式', async () => {
    writeSeed();
    await withEnv(adminEnv(), () =>
      withServer(async base => {
        const resp = await fetch(`${base}/api/admin/verify/logto-test`, { method: 'POST', headers: H, body: JSON.stringify({ action: 'send', email: 'a@b.com' }) });
        expect(resp.status).toBe(400);
        expect(await resp.text()).toContain('logto');
      }),
    );
  });

  it('凭证不全 → 400 提示未配置', async () => {
    await withEnv(logtoEnv(), () =>
      withServer(async base => {
        const resp = await fetch(`${base}/api/admin/verify/logto-test`, { method: 'POST', headers: H, body: JSON.stringify({ action: 'send', email: 'a@b.com' }) });
        expect(resp.status).toBe(400);
        expect(await resp.text()).toContain('未配置');
      }),
    );
  });

  it('send → 透传 sendVerifyCode 结果与参数', async () => {
    vi.mocked(sendVerifyCode).mockResolvedValueOnce({ ok: true });
    await withEnv(logtoEnv({ endpoint: 'https://logto.example.com', appId: 'app-1', appSecret: 'sec-1' }), () =>
      withServer(async base => {
        const resp = await fetch(`${base}/api/admin/verify/logto-test`, { method: 'POST', headers: H, body: JSON.stringify({ action: 'send', email: 'a@b.com' }) });
        expect(resp.status).toBe(200);
        expect(await resp.json()).toEqual({ ok: true });
        expect(vi.mocked(sendVerifyCode)).toHaveBeenCalledWith(
          'email',
          'a@b.com',
          expect.objectContaining({ mode: 'logto' }),
          expect.objectContaining({ endpoint: 'https://logto.example.com', appId: 'app-1', appSecret: 'sec-1' }),
        );
      }),
    );
  });

  it('verify → 透传 consumeVerifyCode 结果与参数', async () => {
    vi.mocked(consumeVerifyCode).mockResolvedValueOnce({ ok: true });
    await withEnv(logtoEnv({ endpoint: 'https://logto.example.com', appId: 'app-1', appSecret: 'sec-1' }), () =>
      withServer(async base => {
        const resp = await fetch(`${base}/api/admin/verify/logto-test`, { method: 'POST', headers: H, body: JSON.stringify({ action: 'verify', email: 'a@b.com', code: '123456' }) });
        expect(resp.status).toBe(200);
        expect(await resp.json()).toEqual({ ok: true });
        expect(vi.mocked(consumeVerifyCode)).toHaveBeenCalledWith(
          'email',
          'a@b.com',
          '123456',
          expect.objectContaining({ mode: 'logto' }),
          expect.objectContaining({ endpoint: 'https://logto.example.com' }),
        );
      }),
    );
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run tests/server/admin.test.ts`
Expected: 新增用例 FAIL——
- source 断言失败（`u1.source` 为 undefined：AdminUserView/listUsers 尚无 source 字段）
- `/api/admin/verify/logto-test` 返回 404（路由未注册）
原有用例全部 PASS（vi.mock 保留实际实现，零影响）。

- [ ] **Step 3: 实现 admin.ts（5 处 SearchReplace）**

**3a. import verify_codes（第 43 行 config_store import 之后）**

original:
```typescript
import { loadConfig, saveConfig, configPublicView, sanitizeConfigPatch, adminCredentialConfigured, type AppConfig } from '../config_store.ts';
```

new:
```typescript
import { loadConfig, saveConfig, configPublicView, sanitizeConfigPatch, adminCredentialConfigured, type AppConfig } from '../config_store.ts';
import { sendVerifyCode, consumeVerifyCode } from '../verify_codes.ts';
```

**3b. AdminUserView 加 source（第 56 行 email 后；锚点含接口名唯一化——UserProfileView 结构类似但接口名不同）**

original:
```typescript
export interface AdminUserView {
  userId: string;
  name: string;
  phone?: string;
  email?: string;
  createdAt: number;
```

new:
```typescript
export interface AdminUserView {
  userId: string;
  name: string;
  phone?: string;
  email?: string;
  /** R16 注册来源（从哪里知道我们；旧用户无此字段） */
  source?: string;
  createdAt: number;
```

**3c. listUsers map 加 source（第 80 行 email 后）**

original:
```typescript
      email: u.email,
      createdAt: u.createdAt,
      status: u.status ?? 'active',
      activeGrants: getActiveUserGrants(store, u.userId),
```

new:
```typescript
      email: u.email,
      source: u.source,
      createdAt: u.createdAt,
      status: u.status ?? 'active',
      activeGrants: getActiveUserGrants(store, u.userId),
```

**3d. getUserDetail 加 source（第 96 行 email 后）——锚点含后续 status/grants 行唯一化（第 350 行 getUserProfileView 的 name/phone/email/createdAt 结构相同）**

original:
```typescript
    email: user.email,
    createdAt: user.createdAt,
    status: user.status ?? 'active',
    grants: store.userGrants[userId] ?? [],
```

new:
```typescript
    email: user.email,
    source: user.source,
    createdAt: user.createdAt,
    status: user.status ?? 'active',
    grants: store.userGrants[userId] ?? [],
```

**3e. 新端点（第 925 行 update-config 端点 `});` 后、第 927 行 `// D3 文案管理` 前插入）**

original:
```typescript
  res.json({ ok: true, config: configPublicView(merged) });
});

// D3 文案管理：config.json content 区（公告等非敏感公开文案；GET 读全量、PUT 按 key 覆盖/空串删除）
```

new:
```typescript
  res.json({ ok: true, config: configPublicView(merged) });
});

// R16 Logto 邮箱验证码实测端点（仅 email.mode=logto 且凭证齐全可用；send 发码 / verify 校验，结果透传 verify_codes）
adminRouter.post('/api/admin/verify/logto-test', async (req, res) => {
  const { action, email, code } = (req.body ?? {}) as { action?: string; email?: string; code?: string };
  if (action !== 'send' && action !== 'verify') {
    res.status(400).json({ error: 'action 必须为 send / verify' });
    return;
  }
  const to = typeof email === 'string' ? email.trim() : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    res.status(400).json({ error: '请输入合法邮箱地址' });
    return;
  }
  if (action === 'verify' && !/^\d{6}$/.test(code ?? '')) {
    res.status(400).json({ error: '请输入 6 位数字验证码' });
    return;
  }
  const cfg = loadConfig();
  if (cfg.email?.mode !== 'logto') {
    res.status(400).json({ error: '邮箱通道当前为 http 模式，请先在系统配置切换为 logto' });
    return;
  }
  const { endpoint, appId, appSecret } = cfg.logto ?? {};
  if (!endpoint || !appId || !appSecret) {
    res.status(400).json({ error: 'Logto 对接参数未配置（系统配置 → Logto 对接）' });
    return;
  }
  const cred = { endpoint, appId, appSecret };
  if (action === 'send') {
    res.json(await sendVerifyCode('email', to, cfg.email, cred));
    return;
  }
  res.json(await consumeVerifyCode('email', to, code!.trim(), cfg.email, cred));
});

// D3 文案管理：config.json content 区（公告等非敏感公开文案；GET 读全量、PUT 按 key 覆盖/空串删除）
```

- [ ] **Step 4: 运行测试确认通过**

Run: `npx vitest run tests/server/admin.test.ts`
Expected: 全部 PASS（原有用例 + 新增 6 用例；`consumeVerifyCode` 在 Task 3 已变 async，端点 `await` 正常）。

- [ ] **Step 5: 前端类型与展示（shared.ts 2 处 + UsersTab 1 处 + tsc）**

**5a. shared.ts AdminUserView 加 source（第 44 行 email 后；锚点含接口名唯一化）**

original:
```typescript
export interface AdminUserView {
  userId: string;
  name: string;
  phone?: string;
  email?: string;
  createdAt: number;
```

new:
```typescript
export interface AdminUserView {
  userId: string;
  name: string;
  phone?: string;
  email?: string;
  /** R16 注册来源 */
  source?: string;
  createdAt: number;
```

**5b. shared.ts UserDetail 加 source（第 54 行 email 后）**

original:
```typescript
export interface UserDetail {
  userId: string;
  name: string;
  phone?: string;
  email?: string;
  createdAt: number;
```

new:
```typescript
export interface UserDetail {
  userId: string;
  name: string;
  phone?: string;
  email?: string;
  /** R16 注册来源 */
  source?: string;
  createdAt: number;
```

**5c. UsersTab.tsx 用户详情展示来源（第 233 行「注册」行前插入）**

original:
```tsx
                    <div>注册: {fmtDate(detail.createdAt)}</div>
```

new:
```tsx
                    {detail.source && <div>来源: {detail.source}</div>}
                    <div>注册: {fmtDate(detail.createdAt)}</div>
```

**5d. 类型校验**

Run: `npx tsc --noEmit`
Expected: 无错误（服务端与前端 source 类型两侧一致）。

- [ ] **Step 6: Commit**

```bash
git add server/routes/admin.ts src/components/admin/shared.ts src/components/admin/UsersTab.tsx tests/server/admin.test.ts
git commit -m "feat(R16): 后台用户来源展示 + Logto 实测端点"
```

---

### Task 7: 后台 Logto 配置 UI + 实测按钮（SettingsTab.tsx）

**Files:**
- Modify: `src/components/admin/SettingsTab.tsx`（10 处 SearchReplace：7a-7j）

- [ ] **Step 1: 修改 SettingsTab.tsx（10 处 SearchReplace）**

**7a. import 加 Send（第 13 行）**

original:
```tsx
import { Save, RefreshCw, Loader2, Settings2, Megaphone } from 'lucide-react';
```

new:
```tsx
import { Save, RefreshCw, Loader2, Settings2, Megaphone, Send } from 'lucide-react';
```

**7b. ChannelView 加 mode（第 22 行）**

original:
```tsx
interface ChannelView { httpUrl: string; from: string; httpHeadersConfigured: boolean; }
```

new:
```tsx
interface ChannelView { httpUrl: string; from: string; httpHeadersConfigured: boolean; mode: 'http' | 'logto'; }
```

**7c. ConfigView 加 logto 视图（第 35 行 email 后；与服务端 configPublicView 返回结构对齐）**

original:
```tsx
  sms: ChannelView;
  email: ChannelView;
  gemini: { apiKeyConfigured: boolean };
```

new:
```tsx
  sms: ChannelView;
  email: ChannelView;
  logto: { endpoint: string; appId: string; appSecretConfigured: boolean };
  gemini: { apiKeyConfigured: boolean };
```

**7d. emptyForm 加 6 字段（第 64 行 llmKey 后；锚点 `  llmKey: '',\n};` 2 空格缩进唯一匹配 emptyForm，load 内为 8 空格缩进不冲突）**

original:
```tsx
  llmKey: '',
};
```

new:
```tsx
  llmKey: '',
  emailMode: 'http' as 'http' | 'logto',
  logtoEndpoint: '',
  logtoAppId: '',
  logtoAppSecret: '',
  logtoTestEmail: '',
  logtoTestCode: '',
};
```

**7e. load setForm 加 6 字段（第 102 行 llmKey 后）**

original:
```tsx
        llmKey: '',
      });
```

new:
```tsx
        llmKey: '',
        emailMode: c.email.mode,
        logtoEndpoint: c.logto.endpoint,
        logtoAppId: c.logto.appId,
        logtoAppSecret: '',
        logtoTestEmail: '',
        logtoTestCode: '',
      });
```

**7f. save payload：email 加 mode + 新增 logto 节（第 139 行）——endpoint/appId 空串可清空故直发 trim；appSecret 空 → null 不覆盖（与 Task 1 sanitizeConfigPatch 语义一致）**

original:
```tsx
        email: { httpUrl: form.emailUrl.trim(), from: form.emailFrom.trim() },
```

new:
```tsx
        email: { httpUrl: form.emailUrl.trim(), from: form.emailFrom.trim(), mode: form.emailMode },
        logto: {
          endpoint: form.logtoEndpoint.trim(),
          appId: form.logtoAppId.trim(),
          appSecret: form.logtoAppSecret || null,
        },
```

**7g. save 成功 setForm 重置（第 152 行）：同步 emailMode + 清空 secret/实测输入**

original:
```tsx
      setForm(f => ({ ...f, adminUsername: c.admin.username ?? '', adminPassword: '', geminiKey: '', llmKey: '' }));
```

new:
```tsx
      setForm(f => ({ ...f, adminUsername: c.admin.username ?? '', adminPassword: '', geminiKey: '', llmKey: '', emailMode: c.email.mode, logtoAppSecret: '', logtoTestEmail: '', logtoTestCode: '' }));
```

**7h. 新增 logtoBusy / logtoMsg state（第 78 行 contentMsg 后）**

original:
```tsx
  const [contentMsg, setContentMsg] = useState<{ ok: boolean; text: string } | null>(null);
```

new:
```tsx
  const [contentMsg, setContentMsg] = useState<{ ok: boolean; text: string } | null>(null);
  // R16 Logto 实测：发码/校验请求状态
  const [logtoBusy, setLogtoBusy] = useState(false);
  const [logtoMsg, setLogtoMsg] = useState<{ ok: boolean; text: string } | null>(null);
```

**7i. 新增 logtoTest 函数（第 180 行 label 定义前）**

original:
```tsx
  const label = (t: string) => <Label className="text-[11px] text-slate-400">{t}</Label>;
```

new:
```tsx
  // R16 Logto 实测：调 /api/admin/verify/logto-test（send 发码 / verify 校验，结果透传服务端）
  const logtoTest = async (action: 'send' | 'verify') => {
    const email = form.logtoTestEmail.trim();
    if (!email) { setLogtoMsg({ ok: false, text: '请先填写测试邮箱' }); return; }
    if (action === 'verify' && !/^\d{6}$/.test(form.logtoTestCode)) { setLogtoMsg({ ok: false, text: '请填写 6 位数字验证码' }); return; }
    setLogtoBusy(true); setLogtoMsg(null);
    try {
      const b = await adminFetch('/api/admin/verify/logto-test', token, {
        method: 'POST',
        body: JSON.stringify({ action, email, code: action === 'verify' ? form.logtoTestCode.trim() : undefined }),
      });
      setLogtoMsg({ ok: true, text: b.ok ? (action === 'send' ? '验证码已发送，请查收邮箱' : '验证码校验通过') : (b.error ?? '实测失败') });
    } catch (e) {
      setLogtoMsg({ ok: false, text: e instanceof Error ? e.message : '实测请求失败' });
    } finally {
      setLogtoBusy(false);
    }
  };

  const label = (t: string) => <Label className="text-[11px] text-slate-400">{t}</Label>;
```

**7j. 邮箱通道区块改造（第 288-293 行）：Select 切换模式 + Logto 凭证输入 + 发码/校验实测按钮（http 模式保留原输入）**

original:
```tsx
              <div className="space-y-1.5">
                {label('邮箱通道（email）— HTTP 模板 URL（POST {to, code}）')}
                <Input value={form.emailUrl} onChange={e => setForm(f => ({ ...f, emailUrl: e.target.value }))} placeholder="https://mail-provider/send" className="w-full text-xs" />
                <Input value={form.emailFrom} onChange={e => setForm(f => ({ ...f, emailFrom: e.target.value }))} placeholder="发件署名（from）" className="w-full text-xs" />
                {cfg.email.httpHeadersConfigured && <div className="text-[10px] text-green-400">已配置附加请求头（后台不回显）</div>}
              </div>
```

new:
```tsx
              <div className="space-y-1.5">
                {label('邮箱通道（email）— 发送模式')}
                <Select value={form.emailMode} onValueChange={(v) => setForm(f => ({ ...f, emailMode: v as 'http' | 'logto' }))}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="选择发送模式" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="http">HTTP 模板（POST {to, code}）</SelectItem>
                    <SelectItem value="logto">Logto 邮箱验证码（M2M）</SelectItem>
                  </SelectContent>
                </Select>
                {form.emailMode === 'logto' ? (
                  <>
                    <Input value={form.logtoEndpoint} onChange={e => setForm(f => ({ ...f, logtoEndpoint: e.target.value }))} placeholder="Logto 服务根地址（如 https://xxx.logto.app）" className="w-full text-xs" />
                    <div className="flex gap-2">
                      <Input value={form.logtoAppId} onChange={e => setForm(f => ({ ...f, logtoAppId: e.target.value }))} placeholder="M2M App ID" className="w-full text-xs" />
                      <Input value={form.logtoAppSecret} onChange={e => setForm(f => ({ ...f, logtoAppSecret: e.target.value }))} placeholder={cfg.logto.appSecretConfigured ? 'App Secret（已配置，留空不变）' : 'App Secret'} type="password" className="w-full text-xs" autoComplete="off" />
                    </div>
                    {cfg.logto.appSecretConfigured && <div className="text-[10px] text-green-400">Logto 凭证已配置（secret 不回显）</div>}
                    <div className="flex gap-2 items-end">
                      <Input value={form.logtoTestEmail} onChange={e => setForm(f => ({ ...f, logtoTestEmail: e.target.value }))} placeholder="测试邮箱（如 422501051@qq.com）" className="w-full text-xs" />
                      <Button variant="outline" size="sm" onClick={() => void logtoTest('send')} disabled={logtoBusy || !form.logtoTestEmail.trim()}>
                        <Send className="w-3.5 h-3.5" /> 发码
                      </Button>
                    </div>
                    <div className="flex gap-2 items-end">
                      <Input value={form.logtoTestCode} onChange={e => setForm(f => ({ ...f, logtoTestCode: e.target.value }))} placeholder="6 位验证码" className="w-full text-xs" />
                      <Button variant="outline" size="sm" onClick={() => void logtoTest('verify')} disabled={logtoBusy || !/^\d{6}$/.test(form.logtoTestCode)}>
                        <Send className="w-3.5 h-3.5" /> 校验
                      </Button>
                    </div>
                    {logtoMsg && <div className={`text-[10px] ${logtoMsg.ok ? 'text-green-400' : 'text-red-400'}`}>{logtoMsg.text}</div>}
                  </>
                ) : (
                  <>
                    <Input value={form.emailUrl} onChange={e => setForm(f => ({ ...f, emailUrl: e.target.value }))} placeholder="https://mail-provider/send" className="w-full text-xs" />
                    <Input value={form.emailFrom} onChange={e => setForm(f => ({ ...f, emailFrom: e.target.value }))} placeholder="发件署名（from）" className="w-full text-xs" />
                    {cfg.email.httpHeadersConfigured && <div className="text-[10px] text-green-400">已配置附加请求头（后台不回显）</div>}
                  </>
                )}
              </div>
```

- [ ] **Step 2: 类型校验**

Run: `npx tsc --noEmit`
Expected: 无错误（`emailMode` 类型在 emptyForm/load/save 三侧一致；ConfigView.logto 与服务端 configPublicView 结构一致）。

- [ ] **Step 3: Commit**

```bash
git add src/components/admin/SettingsTab.tsx
git commit -m "feat(R16): 后台系统配置 Logto 凭证 UI + 发码/校验实测按钮"
```

---

### Task 8: 全量回归 + 端到端实测

**Files:** 无代码改动（回归验证）

- [ ] **Step 1: 全量类型检查**

Run: `npx tsc --noEmit`
Expected: 无错误。

- [ ] **Step 2: 全量单测**

Run: `npx vitest run`
Expected: 全部 PASS（含本计划新增：config_store 5 用例、logto_client 9 用例、verify_codes 12 用例、auth 3 新用例、admin 6 新用例；auth.test.ts 既有 consumeVerifyCode 调用点已随 Task 3/4 改造为 await，无中间态残留失败）。

- [ ] **Step 3: 生产构建**

Run: `npm run build`
Expected: 构建成功（tsc 校验 + vite 打包 + server esbuild 出包）。

- [ ] **Step 4: 端到端实测（dev server + 真实 Logto + 全链路）**

1. 启动 dev server（后台运行）：

```bash
npx tsx server.ts
```

2. 浏览器打开后台管理 → 系统配置：
   - 「邮箱通道（email）— 发送模式」切换为「Logto 邮箱验证码（M2M）」
   - 填写 Logto 服务根地址（如 `https://xxx.logto.app`）/ M2M App ID / App Secret → 点「保存配置」
3. 实测发码：测试邮箱填 `422501051@qq.com` → 点「发码」→ 提示「验证码已发送，请查收邮箱」
4. QQ 邮箱查收验证码 → 填 6 位数字码 → 点「校验」→ 提示「验证码校验通过」
5. 注册全链路：前台注册页 → 填姓名/手机/邮箱/密码 → 来源下拉选「小红书」→ 邮箱验证码（Logto 通道发码，重复步骤 3-4）→ 提交注册 → 注册成功
6. 后台用户管理 → 打开新注册用户详情 → 显示「来源: 小红书」
7. 关闭 dev server（Ctrl+C）

- [ ] **Step 5: 收尾确认**

Run: `git status`
Expected: 工作区干净（8 个 Task 均已逐个 commit，无未提交改动）。

---

## Self-Review（执行前自查）

**1. Spec 覆盖核对：**
- 配置中心 `email.mode` + `logto` 凭证区 → Task 1 ✓
- Logto M2M 桥接客户端（token 缓存/发码/校验） → Task 2 ✓
- verify_codes 双模式（Logto 分支不落码） → Task 3 ✓
- 注册 source 必填校验（≤32 字） + UserRow.source 落库 → Task 4 ✓
- 前端注册表单来源下拉（含「其他」补填） → Task 5 ✓
- 后台用户来源展示 + Logto 实测端点 → Task 6 ✓
- 后台 Logto 凭证 UI + 发码/校验实测按钮 → Task 7 ✓
- 端到端实测到 422501051@qq.com → Task 8 ✓

**2. 占位符扫描：** 全部步骤含完整代码/精确命令/预期输出，无 TBD/TODO/「类似 Task N」引用。

**3. 类型一致性核对：**
- `consumeVerifyCode` 变 async（Task 3 定义）→ 所有调用点 await：auth.ts 3 处（Task 4 改造）、admin.ts 新端点（Task 6 3e `await consumeVerifyCode`）✓
- `LogtoCredential { endpoint, appId, appSecret }`（Task 2）→ Task 6 端点 `cred` 与测试断言 `expect.objectContaining(...)` 结构一致 ✓
- `sendVerifyCode(channel, to, cfg, logto?)` / `consumeVerifyCode(channel, to, input, cfg?, logto?)`（Task 3）→ Task 6 测试断言第 3/4/5 参顺序一致 ✓
- `ChannelPublicView.mode` / `ConfigPublicView.logto`（Task 1）→ Task 7 前端 `ChannelView.mode` / `ConfigView.logto` 对齐 ✓
- `UserRow.source`（Task 4）→ Task 6 admin.ts `source: u.source` / `source: user.source` 与 `AdminUserView.source` / shared.ts 两侧一致 ✓
- `email.mode` 空串清空、`appSecret` 空串不覆盖（Task 1）→ Task 7 7f payload（endpoint/appId 直发 trim、appSecret `|| null`）语义一致 ✓