/**
 * R12 配置中心 — 全部业务配置 JSON 文件化（废除 .env 承载业务配置）
 *
 * 背景：此前 ADMIN_TOKEN / PROFILE_QUERY_TOKEN / LICENSE_* 等均由环境变量承载，
 * 前端 VITE_* 变量在构建产物中可见（F12 即可绕过/读取），且 env 无法运行时热改。
 * R12 起所有业务配置统一存 server/data/config.json，支持：
 *   - 读取：loadConfig()（每次现读文件，改动即时生效，无缓存漂移）
 *   - 写入：saveConfig(patch)（合并写入 + 原子替换）
 *   - 调用：各路由/中间件从 getConfigXxx() 取配置（admin/profile/license/register…）
 *
 * 兼容策略：
 *   - NODE_ENV 保留为运行环境标志（development/production，非业务配置）；
 *   - 开发模式默认令牌（dev-admin-token 等）保留为代码内默认（仅非生产生效）；
 *   - 测试隔离用 CONFIG_FILE env 覆盖文件路径（与 LICENSE_DATA_FILE 同性质，非业务配置）。
 *
 * 安全：config.json 含敏感项（admin 密码/jwt 密钥/apiKey），
 *   后台「系统配置」Tab 写入时敏感字段不回显、仅允许覆盖。
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync, renameSync } from 'node:fs';
import path from 'node:path';

// ═══════════════════════════════════════
// 配置结构（全部可选字段；缺失即默认）
// ═══════════════════════════════════════

export interface AdminCredentialConfig {
  /** 直配长令牌（生产推荐随机 32+ 字符） */
  token?: string;
  /** 账号密码模式：用户名 */
  username?: string;
  /** 账号密码模式：密码（后台写入后不回显） */
  password?: string;
}

export interface ProfileConfig {
  /** 客户资料查询令牌（生产必配，否则路由 404） */
  queryToken?: string;
}

export interface LicenseConfig {
  /** 授权强制开关（true=开启模块级鉴权） */
  enforce?: boolean;
  /** 用户鉴权模式（true=非注册用户禁止使用任何功能，须登录态；与 enforce 独立双开关） */
  userEnforce?: boolean;
  /** JWT 签名密钥（生产 ≥32 字符强随机） */
  jwtSecret?: string;
}

export interface RegisterVerifyConfig {
  /** 邮箱验证码开关 */
  emailVerify: boolean;
  /** 短信验证码开关 */
  smsVerify: boolean;
  /** 验证模式：none=不验证（默认，向后兼容）| either=至少一项 | both=两项都要 */
  mode: 'none' | 'either' | 'both';
}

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

export interface GeminiConfig {
  /** Gemini API Key（优先于 AI Studio secrets 注入；P0 起为兼容回退通道，新配置走 llm） */
  apiKey?: string;
}

/** P0 LLM 统一配置：provider 切换 + OpenAI 兼容 baseUrl（支持 DeepSeek/通义/Ollama 等） */
export interface LlmConfig {
  /** 服务商类型：openai（OpenAI 兼容协议，默认）| gemini */
  provider?: 'openai' | 'gemini';
  /** OpenAI 兼容服务根地址，如 https://api.deepseek.com/v1；默认 https://api.openai.com/v1 */
  baseUrl?: string;
  /** API Key（敏感字段，后台不回显） */
  apiKey?: string;
  /** 默认模型名，如 deepseek-chat / qwen-plus / gemini-2.5-flash */
  model?: string;
  /** 可选模型清单（前端聊天模型下拉；空/缺省=仅默认模型）。chatLLM(req.model) 直接透传给上游，
   *  不在本清单内的模型仍可用请求级 model 覆盖——此字段仅作 UI 候选登记，不做白名单强制。 */
  allowedModels?: string[];
  /** B387 多接口端点：按模型名路由到独立 baseUrl/apiKey 的端点清单 */
  endpoints?: LlmEndpointConfig[];
  /** B424 429 跨模型/端点故障转移开关（默认关闭；开启后限流时依候选序换模型/端点重试） */
  failover429?: boolean;
}

/** B387 多接口端点：按模型名路由到独立 baseUrl（如免费模型簇专用接口）。
 *  /api/chat 请求 model 命中某端点 models → 该次请求整体路由至该 baseUrl（apiKey 可独立，
 *  缺省回落主 apiKey；空串=无 key 调用，与 Ollama 免 key 语义同源）。 */
export interface LlmEndpointConfig {
  /** 展示名（可选，仅登记用） */
  label?: string;
  /** OpenAI 兼容服务根地址（不含尾部斜杠） */
  baseUrl: string;
  /** 该端点 API Key（可选；缺省回落主 llm.apiKey） */
  apiKey?: string;
  /** 该端点可用的模型清单（命中即路由） */
  models: string[];
}

/** P3 收款配置：个人收款码 + 确认模式（grant 补授权 / code 自动发码）；字段均可选，消费方一律用 paymentConfig() 兜底（confirmMode='grant' / defaultDays=30 / defaultQuota=100） */
export interface PaymentConfig {
  personalQrImage?: string;   // 收款码图片（URL 或 dataURI）
  personalQrText?: string;    // 收款码说明文案
  link?: string;              // 购买/兑换链接（外部购买页，可选）
  confirmMode?: 'grant' | 'code';  // 确认模式：grant 补授权 / code 自动发码
  defaultDays?: number;       // grant 模式授权时长（天）
  defaultQuota?: number;      // code 模式次数码配额
}

export interface AppConfig {
  admin?: AdminCredentialConfig;
  profile?: ProfileConfig;
  license?: LicenseConfig;
  register?: RegisterVerifyConfig;
  sms?: ChannelConfig;
  email?: ChannelConfig;
  gemini?: GeminiConfig;
  /** P0 LLM 统一配置（优先于 gemini 兼容回退） */
  llm?: LlmConfig;
  /** R16 Logto 邮箱验证码桥接凭证（email.mode='logto' 时生效） */
  logto?: LogtoConfig;
  /** D3 文案管理：公开文案 key → HTML（首页公告等非敏感内容，前台 GET /api/content/:key 读取） */
  content?: Record<string, string>;
  /** P3 收款配置（仅后台可见，configPublicView 不暴露；消费方一律用 paymentConfig() 兜底读取） */
  payment?: PaymentConfig;
  /** 地图与数据源配置——管理员后台手工控制瓦片/DEM/地理编码/直连模式 */
  map?: MapSourceConfig;
}

export interface MapSourceConfig {
  /** 瓦片源策略 */
  tileSource: 'auto' | 'china' | 'global';
  /** 3D 卫星瓦片源（Cesium baseLayer） */
  satelliteSource: 'auto' | 'china' | 'global';
  /** DEM 源策略 */
  demSource: 'auto' | 'china' | 'global';
  /** 地理编码源 */
  geocodeSource: 'auto' | 'china' | 'global';
  /** 客户端直连/代理模式 */
  routeMode: 'proxy' | 'auto' | 'direct';
  /** 天地图 key（可选；服务端持有不回显，红线同高德 key：不出现在浏览器网络栈） */
  tiandituKey?: string;
}

/** 地图源配置默认值（单一来源：config_store / 客户端 map_source_config 同步副本 / server.ts 端点兜底引用） */
export const MAP_SOURCE_DEFAULTS: MapSourceConfig = {
  tileSource: 'auto',
  satelliteSource: 'auto',
  demSource: 'auto',
  geocodeSource: 'auto',
  routeMode: 'proxy',
};

export const DEFAULT_CONFIG: AppConfig = {
  admin: {},
  profile: {},
  license: {},
  register: { emailVerify: false, smsVerify: false, mode: 'none' },
  sms: {},
  email: {},
  gemini: {},
  llm: {},
  logto: {},
  content: {},
  payment: {},
  map: { ...MAP_SOURCE_DEFAULTS },
};

// ═══════════════════════════════════════
// 读写
// ═══════════════════════════════════════

/** 配置文件路径（CONFIG_FILE 仅用于测试隔离，业务配置一律入文件） */
export function configFilePath(): string {
  return process.env.CONFIG_FILE
    ?? path.resolve(process.cwd(), 'server', 'data', 'config.json');
}

/** 读取配置（文件缺失/损坏 → 默认配置；每次现读保证改动即时生效） */
export function loadConfig(file: string = configFilePath()): AppConfig {
  try {
    if (!existsSync(file)) return structuredClone(DEFAULT_CONFIG);
    const raw = JSON.parse(readFileSync(file, 'utf8')) as Partial<AppConfig>;
    return {
      admin: { ...(raw.admin ?? {}) },
      profile: { ...(raw.profile ?? {}) },
      license: { ...(raw.license ?? {}) },
      register: {
        emailVerify: raw.register?.emailVerify ?? false,
        smsVerify: raw.register?.smsVerify ?? false,
        mode: raw.register?.mode ?? 'none',
      },
      sms: { ...(raw.sms ?? {}) },
      email: { ...(raw.email ?? {}) },
      gemini: { ...(raw.gemini ?? {}) },
      llm: { ...(raw.llm ?? {}) },
      logto: { ...(raw.logto ?? {}) },
      content: { ...(raw.content ?? {}) },
      payment: { ...(raw.payment ?? {}) },
      map: raw.map ?? { ...MAP_SOURCE_DEFAULTS },
    };
  } catch (err) {
    console.warn('[config] 配置文件读取失败，按默认配置处理:', err);
    return structuredClone(DEFAULT_CONFIG);
  }
}

/**
 * 合并写入配置（原子替换：先写临时文件再 rename，防写半程崩溃损坏）。
 * 敏感字段（password/apiKey/jwtSecret）显式传 '' / undefined 时不覆盖旧值；
 * 传具体字符串才覆盖（后台写入语义）。
 */
export function saveConfig(patch: Partial<AppConfig>, file: string = configFilePath()): AppConfig {
  // B2453 P0 兑底守卫：vitest 进程未设置 CONFIG_FILE 且试图写默认真实配置文件时拦截——
  // 防测试进程把 tmp 测试配置覆写到 server/data/config.json；与 saveStore 同策略（warn 降级不抛错）
  if (process.env.VITEST && !process.env.CONFIG_FILE && file === configFilePath()) {
    console.warn('[config] saveConfig 拒绝写入：vitest 进程未设置 CONFIG_FILE，已拦截对真实配置文件的覆写:', file);
    return mergeConfig(loadConfig(file), patch);
  }
  const merged = mergeConfig(loadConfig(file), patch);
  mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  writeFileSync(tmp, JSON.stringify(merged, null, 2), 'utf8');
  renameSync(tmp, file);
  return merged;
}

/** 纯函数合并（供 saveConfig 与单测复用；undefined 字段不覆盖） */
export function mergeConfig(base: AppConfig, patch: Partial<AppConfig>): AppConfig {
  const pick = <T, K extends keyof T>(b: T, p: T | undefined, keys: K[]): T => {
    const out = { ...b };
    if (!p) return out;
    for (const k of keys) {
      const v = p[k];
      if (v === undefined) continue;
      (out as Record<K, unknown>)[k] = v;
    }
    return out;
  };
  return {
    admin: pick(base.admin ?? {}, patch.admin, ['token', 'username', 'password'] as const),
    profile: pick(base.profile ?? {}, patch.profile, ['queryToken'] as const),
    license: pick(base.license ?? {}, patch.license, ['enforce', 'userEnforce', 'jwtSecret'] as const),
    register: {
      emailVerify: patch.register?.emailVerify ?? base.register?.emailVerify ?? false,
      smsVerify: patch.register?.smsVerify ?? base.register?.smsVerify ?? false,
      mode: patch.register?.mode ?? base.register?.mode ?? 'none',
    },
    sms: pick(base.sms ?? {}, patch.sms, ['httpUrl', 'httpHeaders', 'from', 'mode'] as const),
    email: pick(base.email ?? {}, patch.email, ['httpUrl', 'httpHeaders', 'from', 'mode'] as const),
    gemini: pick(base.gemini ?? {}, patch.gemini, ['apiKey'] as const),
    llm: pick(base.llm ?? {}, patch.llm, ['provider', 'baseUrl', 'apiKey', 'model', 'allowedModels', 'endpoints', 'failover429'] as const),
    logto: pick(base.logto ?? {}, patch.logto, ['endpoint', 'appId', 'appSecret'] as const),
    content: { ...(base.content ?? {}), ...(patch.content ?? {}) },
    payment: pick(base.payment ?? ({} as PaymentConfig), patch.payment, ['personalQrImage', 'personalQrText', 'link', 'confirmMode', 'defaultDays', 'defaultQuota'] as const),
    map: pick(base.map ?? { ...MAP_SOURCE_DEFAULTS }, patch.map, ['tileSource', 'satelliteSource', 'demSource', 'geocodeSource', 'routeMode', 'tiandituKey'] as const),
  };
}

// ═══════════════════════════════════════
// 便捷读取（各消费方调用）
// ═══════════════════════════════════════

/** 管理员凭证是否已配置（token 或 username+password 任一模式） */
export function adminCredentialConfigured(cfg: AppConfig = loadConfig()): boolean {
  return !!cfg.admin?.token || !!(cfg.admin?.username && cfg.admin?.password);
}

/** 注册验证公开开关（下发前端渲染表单用；返回原始开关 + 必验推导，不含通道密钥） */
export function registerVerifyPublic(cfg: AppConfig = loadConfig()) {
  return {
    emailVerify: !!cfg.register?.emailVerify,
    smsVerify: !!cfg.register?.smsVerify,
    mode: cfg.register?.mode ?? 'none',
    required: requiredVerifyChannels(cfg),
  };
}

/** 注册验证实际要求：根据开关与模式推导最终必须验证的通道 */
export function requiredVerifyChannels(cfg: AppConfig = loadConfig()): { email: boolean; sms: boolean } {
  const email = !!cfg.register?.emailVerify;
  const sms = !!cfg.register?.smsVerify;
  const mode = cfg.register?.mode ?? 'none';
  if (mode === 'none') return { email: false, sms: false };
  if (mode === 'both') return { email, sms };
  // either：至少一项——若某通道关闭则另一通道必验；全关则不验证
  if (!email && !sms) return { email: false, sms: false };
  if (!email) return { email: false, sms: true };
  if (!sms) return { email: true, sms: false };
  return { email: false, sms: false }; // 两通道都开且 either → 由前端选择其一，服务端校验提交的任一
}

// ═══════════════════════════════════════
// 后台「系统配置」Tab：脱敏视图 + 写入白名单
// ═══════════════════════════════════════

/** 通道脱敏视图（不暴露 httpHeaders 明细） */
export interface ChannelPublicView {
  httpUrl: string;
  from: string;
  httpHeadersConfigured: boolean;
  /** R16 发送模式（http 默认 | logto） */
  mode: 'http' | 'logto';
}

/** 配置脱敏视图（后端下发前端渲染用；不含 password / apiKey / jwtSecret 明文，仅标志位） */
export interface ConfigPublicView {
  admin: {
    tokenConfigured: boolean;
    username: string | null;
    passwordConfigured: boolean;
    mode: 'token' | 'password' | 'none';
  };
  profile: { queryTokenConfigured: boolean };
  license: { enforce: boolean; userEnforce: boolean; jwtSecretConfigured: boolean };
  register: RegisterVerifyConfig & { required: { email: boolean; sms: boolean } };
  sms: ChannelPublicView;
  email: ChannelPublicView;
  /** R16 Logto 凭证脱敏视图（secret 仅标志位） */
  logto: { endpoint: string; appId: string; appSecretConfigured: boolean };
  gemini: { apiKeyConfigured: boolean };
  llm: { provider: string; baseUrl: string; model: string; apiKeyConfigured: boolean; allowedModels?: string[]; failover429?: boolean; endpoints?: Array<{ label?: string; baseUrl: string; models: string[]; apiKeyConfigured: boolean }> };
  /** P3 收款配置（后台可读可写；非敏感字段全文回显；前台仅经 /api/license/pay/info 脱敏下发） */
  payment: {
    personalQrImage: string;
    personalQrText: string;
    confirmMode: 'grant' | 'code';
    defaultDays: number;
    defaultQuota: number;
  };
  /** 地图与数据源配置（非敏感，公开下发供前台地图渲染；tiandituKey 敏感项不回显） */
  map: Omit<MapSourceConfig, 'tiandituKey'> & { tiandituKeyConfigured?: boolean };
}

/** 脱敏视图：只暴露开关/标志/非敏感字段，敏感值一律不回显 */
export function configPublicView(cfg: AppConfig = loadConfig()): ConfigPublicView {
  const ch = (c?: ChannelConfig): ChannelPublicView => ({
    httpUrl: c?.httpUrl ?? '',
    from: c?.from ?? '',
    httpHeadersConfigured: !!c?.httpHeaders && Object.keys(c.httpHeaders).length > 0,
    mode: c?.mode ?? 'http',
  });
  return {
    admin: {
      tokenConfigured: !!cfg.admin?.token,
      username: cfg.admin?.username ?? null,
      passwordConfigured: !!cfg.admin?.password,
      mode: cfg.admin?.token ? 'token' : (cfg.admin?.username && cfg.admin?.password) ? 'password' : 'none',
    },
    profile: { queryTokenConfigured: !!cfg.profile?.queryToken },
    license: {
      enforce: !!cfg.license?.enforce,
      userEnforce: !!cfg.license?.userEnforce,
      jwtSecretConfigured: !!cfg.license?.jwtSecret,
    },
    register: registerVerifyPublic(cfg),
    sms: ch(cfg.sms),
    email: ch(cfg.email),
    logto: {
      endpoint: cfg.logto?.endpoint ?? '',
      appId: cfg.logto?.appId ?? '',
      appSecretConfigured: !!cfg.logto?.appSecret,
    },
    gemini: { apiKeyConfigured: !!cfg.gemini?.apiKey },
    llm: {
      provider: cfg.llm?.provider ?? 'openai',
      baseUrl: cfg.llm?.baseUrl ?? '',
      model: cfg.llm?.model ?? '',
      apiKeyConfigured: !!cfg.llm?.apiKey,
      allowedModels: cfg.llm?.allowedModels ?? [],
      failover429: !!cfg.llm?.failover429,
      // B387 多端点视图：apiKey 敏感不回显，仅回标志位
      endpoints: (cfg.llm?.endpoints ?? []).map(e => ({
        label: e.label,
        baseUrl: e.baseUrl,
        models: e.models,
        apiKeyConfigured: !!e.apiKey,
      })),
    },
    payment: {
      personalQrImage: cfg.payment?.personalQrImage ?? '',
      personalQrText: cfg.payment?.personalQrText ?? '',
      confirmMode: cfg.payment?.confirmMode ?? 'grant',
      defaultDays: cfg.payment?.defaultDays ?? 30,
      defaultQuota: cfg.payment?.defaultQuota ?? 100,
    },
    map: ((): ConfigPublicView['map'] => {
      // tiandituKey 敏感项不回显：仅当已配置时附加 tiandituKeyConfigured 标志（保持默认视图与 MAP_SOURCE_DEFAULTS 深等，防副本漂移断言）
      const { tiandituKey: _tk, ...rest } = (cfg.map ?? {}) as MapSourceConfig;
      void _tk;
      return { ...MAP_SOURCE_DEFAULTS, ...rest, ...(_tk ? { tiandituKeyConfigured: true } : {}) };
    })(),
  };
}

/** 后台写入白名单：register 开关 / license.enforce / 通道模板 / admin 凭证 / gemini key（敏感字段空串→不覆盖） */
export function sanitizeConfigPatch(body: unknown):
  | { ok: true; patch: Partial<AppConfig> }
  | { ok: false; error: string } {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return { ok: false, error: '配置体必须是 JSON 对象' };
  }
  const b = body as Record<string, unknown>;
  const patch: Partial<AppConfig> = {};

  const strOrUndef = (v: unknown, max: number, label: string): string | undefined => {
    if (v === undefined || v === null) return undefined;
    if (typeof v !== 'string') throw new Error(`${label} 必须是字符串`);
    const s = v.trim();
    if (s.length > max) throw new Error(`${label} 过长（≤${max} 字符）`);
    return s;
  };
  const intOrUndef = (v: unknown, min: number, max: number, label: string): number | undefined => {
    if (v === undefined || v === null) return undefined;
    if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > max) {
      throw new Error(`${label} 必须是 ${min}-${max} 的整数`);
    }
    return v;
  };
  try {
    if (b.register !== undefined) {
      const r = b.register as Record<string, unknown>;
      const emailVerify = r.emailVerify !== undefined ? r.emailVerify === true : undefined;
      const smsVerify = r.smsVerify !== undefined ? r.smsVerify === true : undefined;
      const mode = r.mode !== undefined ? r.mode : undefined;
      if (mode !== undefined && mode !== 'none' && mode !== 'either' && mode !== 'both') {
        return { ok: false, error: 'register.mode 必须是 none / either / both' };
      }
      patch.register = {
        emailVerify: emailVerify ?? false,
        smsVerify: smsVerify ?? false,
        mode: (mode as RegisterVerifyConfig['mode']) ?? 'none',
      };
    }
    if (b.license !== undefined) {
      const l = b.license as Record<string, unknown>;
      patch.license = { enforce: l.enforce === true, userEnforce: l.userEnforce === true };
    }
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
    if (b.admin !== undefined) {
      const a = b.admin as Record<string, unknown>;
      const username = strOrUndef(a.username, 64, 'admin.username');
      const password = strOrUndef(a.password, 128, 'admin.password');
      if (password !== undefined && password.length > 0 && password.length < 8) {
        return { ok: false, error: 'admin.password 至少 8 位' };
      }
      const entry: AdminCredentialConfig = {};
      if (username !== undefined) entry.username = username;
      // 空串/undefined → 不覆盖旧密码（后台不回显、仅可覆盖）
      if (password !== undefined && password.length > 0) entry.password = password;
      patch.admin = entry;
    }
    if (b.gemini !== undefined) {
      const apiKey = strOrUndef((b.gemini as Record<string, unknown>).apiKey, 500, 'gemini.apiKey');
      if (apiKey !== undefined && apiKey.length > 0) patch.gemini = { apiKey };
    }
    if (b.llm !== undefined) {
      const l = b.llm as Record<string, unknown>;
      const provider = l.provider !== undefined ? l.provider : undefined;
      if (provider !== undefined && provider !== 'openai' && provider !== 'gemini') {
        return { ok: false, error: 'llm.provider 必须是 openai / gemini' };
      }
      const baseUrl = strOrUndef(l.baseUrl, 500, 'llm.baseUrl');
      const model = strOrUndef(l.model, 200, 'llm.model');
      const apiKey = strOrUndef(l.apiKey, 500, 'llm.apiKey');
      const entry: LlmConfig = {};
      if (provider !== undefined) entry.provider = provider as LlmConfig['provider'];
      if (baseUrl !== undefined) entry.baseUrl = baseUrl;
      if (model !== undefined) entry.model = model;
      // 空串/undefined → 不覆盖旧 key（后台不回显、仅可覆盖）
      if (apiKey !== undefined && apiKey.length > 0) entry.apiKey = apiKey;
      patch.llm = entry;
    }
    if (b.payment !== undefined) {
      const p = b.payment as Record<string, unknown>;
      const personalQrImage = strOrUndef(p.personalQrImage, 2000, 'payment.personalQrImage');
      const personalQrText = strOrUndef(p.personalQrText, 200, 'payment.personalQrText');
      const confirmMode = p.confirmMode !== undefined ? p.confirmMode : undefined;
      if (confirmMode !== undefined && confirmMode !== 'grant' && confirmMode !== 'code') {
        return { ok: false, error: 'payment.confirmMode 必须是 grant / code' };
      }
      const defaultDays = intOrUndef(p.defaultDays, 1, 3650, 'payment.defaultDays');
      const defaultQuota = intOrUndef(p.defaultQuota, 1, 100000, 'payment.defaultQuota');
      const entry: PaymentConfig = {};
      if (personalQrImage !== undefined) entry.personalQrImage = personalQrImage;
      if (personalQrText !== undefined) entry.personalQrText = personalQrText;
      if (confirmMode !== undefined) entry.confirmMode = confirmMode as PaymentConfig['confirmMode'];
      if (defaultDays !== undefined) entry.defaultDays = defaultDays;
      if (defaultQuota !== undefined) entry.defaultQuota = defaultQuota;
      patch.payment = entry;
    }
    if (b.map !== undefined) {
      const m = b.map as Record<string, unknown>;
      const tileSource = m.tileSource !== undefined ? m.tileSource as string : undefined;
      const satelliteSource = m.satelliteSource !== undefined ? m.satelliteSource as string : undefined;
      const demSource = m.demSource !== undefined ? m.demSource as string : undefined;
      const geocodeSource = m.geocodeSource !== undefined ? m.geocodeSource as string : undefined;
      const routeMode = m.routeMode !== undefined ? m.routeMode as string : undefined;
      const tiandituKey = m.tiandituKey !== undefined ? String(m.tiandituKey).trim() : undefined;
      const valid = (v: string | undefined, allowed: string[], label: string) => {
        if (v === undefined) return v;
        if (!allowed.includes(v)) throw new Error(`${label} 必须是 ${allowed.join(' / ')}`);
        return v as MapSourceConfig[keyof MapSourceConfig];
      };
      patch.map = {
        tileSource: valid(tileSource, ['auto', 'china', 'global'], 'map.tileSource') as 'auto' | 'china' | 'global',
        satelliteSource: valid(satelliteSource, ['auto', 'china', 'global'], 'map.satelliteSource') as 'auto' | 'china' | 'global',
        demSource: valid(demSource, ['auto', 'china', 'global'], 'map.demSource') as 'auto' | 'china' | 'global',
        geocodeSource: valid(geocodeSource, ['auto', 'china', 'global'], 'map.geocodeSource') as 'auto' | 'china' | 'global',
        routeMode: valid(routeMode, ['proxy', 'auto', 'direct'], 'map.routeMode') as 'proxy' | 'auto' | 'direct',
        ...(tiandituKey !== undefined ? { tiandituKey } : {}),
      };
    }
    return { ok: true, patch };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : '配置参数非法' };
  }
}

/** P3 收款配置读取：逐字段兜底（confirmMode='grant' / defaultDays=30 / defaultQuota=100）；接受 cfg 对象便于测试免文件 IO */
export function paymentConfig(cfg: AppConfig = loadConfig()): PaymentConfig {
  const p: PaymentConfig = cfg.payment ?? {};
  return {
    confirmMode: p.confirmMode ?? 'grant',
    defaultDays: p.defaultDays ?? 30,
    defaultQuota: p.defaultQuota ?? 100,
    ...(p.personalQrImage !== undefined ? { personalQrImage: p.personalQrImage } : {}),
    ...(p.personalQrText !== undefined ? { personalQrText: p.personalQrText } : {}),
    ...(p.link !== undefined ? { link: p.link } : {}),
  };
}
