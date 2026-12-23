/**
 * W5 商业化 — 前端授权 Store（Zustand，仿 yinOverrideStore 极简 create 模式）
 *
 * 职责：设备指纹生成与持久化、鉴权开关探测（GET /api/auth/status）、
 * 会话令牌换发（POST /api/auth/session）、兑换码核销（POST /api/auth/redeem）。
 *
 * dev 零感知：LICENSE_ENFORCE 未开启时 status.enforce=false → hasModule 恒 true，
 * ModuleGate 直接渲染业务面板，不发起 session 请求。
 * localStorage 不可用（隐私模式等）时静默降级为纯内存（沿用 store 惯例）。
 */

import { create } from 'zustand';
import { isGrantActive, syncQuotaCache, bumpLocalQuota } from '../utils/licenseDualTrack.ts';
import { setKnownClientIp } from '../utils/network_router';

/**
 * B2902：启动探测 fetch 硬超时（AbortSignal.timeout）。
 * 根因：init() 两个 fetch（status/session）无超时——弱网/代理黑洞/半开 TCP 时 fetch 永久 pending，
 * initializing 恒 true，AuthGate 永挂「正在校验登录状态…」（30s 兜底仅主线程存活时生效；
 * 渲染进程被悬挂请求+重试风暴拖死时连兜底都失效 → 用户实测卡死）。
 * 8s 与服务端 LLM 单次超时同量级，本机请求实测 <50ms，弱网 3G RTT×3 重试也充裕。
 * AbortSignal.timeout 兼容性：Chromium 103+/Firefox 100+/Safari 16+（项目已要求 Chromium ≥64 垫片链，
 * 超集覆盖）；非支持环境 try/catch 静默回退无超时（优雅降级）。
 */
const INIT_FETCH_TIMEOUT_MS = 8000;
function initFetch(input: string, init?: RequestInit): Promise<Response> {
  try {
    return fetch(input, { ...init, signal: AbortSignal.timeout(INIT_FETCH_TIMEOUT_MS) });
  } catch {
    return fetch(input, init); // 老内核无 AbortSignal.timeout：静默回退（与 ensureBrowserCompat 降级惯例一致）
  }
}

export interface LicenseGrant {
  module: string;
  /** 授权到期时刻（epoch ms）；次数轨固定为 0（不参与时间判定） */
  expiresAt: number;
  /** D2 次数轨：总次数（时间码授权无此字段） */
  quota?: number;
  /** D2 次数轨：已用次数（时间码授权无此字段） */
  used?: number;
}

/** P3 收款单视图（服务端 PaymentOrder 的返回结构，前端不可 import server 类型故本地声明） */
export interface PayOrderView {
  id: string;
  deviceId: string;
  userId?: string;
  module: string;
  amount?: number;
  payChannel: string;
  status: 'pending' | 'confirmed' | 'rejected';
  submittedAt: number;
  confirmedAt?: number;
  note: string;
  adminNote?: string;
  grantedCode?: string;
}

const DEVICE_KEY = 'xmsy_license_device';
const TOKEN_KEY = 'xmsy_license_token';
const USER_KEY = 'xmsy_license_user';

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // 静默降级为纯内存
  }
}

/** 设备指纹：首访生成随机串并持久化（8-64位 [A-Za-z0-9_-]，与 server 侧校验一致） */
function loadOrCreateDeviceId(): string {
  const existing = readStorage(DEVICE_KEY);
  if (existing && /^[A-Za-z0-9_-]{8,64}$/.test(existing)) return existing;
  const id =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '')
      : Array.from({ length: 32 }, () => Math.floor(Math.random() * 36).toString(36)).join('');
  writeStorage(DEVICE_KEY, id);
  return id;
}

export interface LicenseUser {
  userId: string;
  name: string;
}

/** 持久化的登录用户信息（损坏时静默丢弃） */
function readStoredUser(): LicenseUser | null {
  try {
    const raw = readStorage(USER_KEY);
    if (!raw) return null;
    const u = JSON.parse(raw);
    if (typeof u?.userId === 'string' && typeof u?.name === 'string') return u;
    return null;
  } catch {
    return null;
  }
}

export interface LicenseState {
  deviceId: string;
  /** 鉴权开关：null=未探测，false=全解锁（dev），true=需授权 */
  enforce: boolean | null;
  /** R14 用户鉴权模式：null=未探测，true=非注册用户禁止使用任何功能（须登录态） */
  userEnforce: boolean | null;
  token: string | null;
  grants: LicenseGrant[];
  /** R8 登录用户（null=匿名设备态） */
  user: LicenseUser | null;
  /** R10 模块级启停（moduleId → 开关；未记录 = 启用） */
  moduleFlags: Record<string, { enabled: boolean; hidden?: boolean; updatedAt: number }>;
  /** R12 注册验证开关（随 /api/auth/status 下发；null=未探测） */
  registerVerify: {
    emailVerify: boolean;
    smsVerify: boolean;
    mode: 'none' | 'either' | 'both';
    required: { email: boolean; sms: boolean };
  } | null;
  /** 探测/换发进行中（防重复请求） */
  initializing: boolean;
  /** 客户端↔服务器时钟偏差（ms，正=服务器快；授权判定用此修正，防时钟漂移误判过期） */
  clockSkew: number;
  // actions
  init: () => Promise<void>;
  redeem: (code: string) => Promise<{ ok: boolean; error?: string }>;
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
  /** R12 发送注册验证码（邮箱/短信） */
  sendVerifyCode: (channel: 'email' | 'sms', to: string) => Promise<{ ok: boolean; error?: string; retryAfterMs?: number }>;
  login: (identifier: string, password: string) => Promise<{ ok: boolean; error?: string; attemptsLeft?: number }>;
  logout: () => void;
  hasModule: (module: string) => boolean;
  /** D5 响应头同步：X-License-Token 覆盖本地令牌与授权（服务端权威） */
  applyRemoteToken: (token: string) => void;
  /** D5 本地兜底：核心 API 成功后缓存 used+1（仅响应头缺失时调用） */
  bumpLocalQuotaForModule: (module: string) => void;
  /** R10 模块是否被管理员下线 */
  isModuleDisabled: (module: string) => boolean;
  /** 模块是否被后台隐藏（前台侧边栏不显示，功能不受影响） */
  isModuleHidden: (module: string) => boolean;
  /** P3 收款码配置（脱敏：enabled + 图/文案；未配置 enabled=false） */
  payInfo: () => Promise<{ enabled: boolean; personalQrImage?: string; personalQrText?: string }>;
  /** P3 提交收款凭证（登录态自动带 Authorization 关联账号） */
  submitPayOrder: (input: {
    module: string;
    note: string;
    amount?: number;
  }) => Promise<{ ok: boolean; error?: string; order?: PayOrderView }>;
  /** P3 本设备订单列表（按 submittedAt 倒序） */
  listPayOrders: () => Promise<{ ok: boolean; error?: string; orders?: PayOrderView[] }>;
}

/**
 * 家族大包 → 子模块展开表（与 server/license_core.ts MODULE_FAMILY 同步维护；
 * server 侧用 node:crypto 前端不可 import，故此处复制一份小表）
 */
const MODULE_FAMILY: Record<string, readonly string[]> = {
  fengshui: ['fs_yang', 'fs_yin', 'fs_tools'],
  mingli: ['bazi', 'ziwei', 'qizheng', 'shenshu'],
};

/** 单条授权是否覆盖指定模块（持大包 = 命中其子模块） */
export function grantCoversModule(grantModule: string, module: string): boolean {
  if (grantModule === module) return true;
  return MODULE_FAMILY[grantModule]?.includes(module) ?? false;
}

/** 客户端侧解码 JWT payload（仅取 grants/exp 展示与续期判断，验签在服务端） */
/** B2520：导出供调用方校验令牌是否用户态（payload.userId 存在），防设备令牌打用户端点 401 噪音 */
export function decodeTokenPayload(token: string): { grants?: LicenseGrant[]; exp?: number; userId?: string } | null {
  try {
    const body = token.split('.')[1];
    if (!body) return null;
    return JSON.parse(atob(body.replace(/-/g, '+').replace(/_/g, '/')));
  } catch {
    return null;
  }
}

export const useLicenseStore = create<LicenseState>((set, get) => ({
  deviceId: loadOrCreateDeviceId(),
  enforce: null,
  userEnforce: null,
  token: readStorage(TOKEN_KEY),
  grants: [],
  user: readStoredUser(),
  moduleFlags: {},
  registerVerify: null,
  initializing: false,
  clockSkew: 0,

  // 启动探测：status → enforce 开启时恢复登录态令牌或换发设备会话令牌
  init: async () => {
    if (get().initializing || get().enforce !== null) return;
    set({ initializing: true });
    // B2516 竞态修复：init 入口快照登录态基准。后续恢复判定与写回全部以快照为准，
    // 防异步链路中段（换发/其它标签页）把已登录用户的 token/user 覆盖回设备态。
    const snapUser = get().user;
    const snapToken = get().token;
    try {
      const statusRes = await initFetch('/api/auth/status');
      const status = await statusRes.json();
      // 时钟偏差：服务器 epoch - 本地 epoch（网络往返取请求发起点，减半往返误差）
      // 授权到期判定用 epoch，若服务器时钟与本地偏差大（NTP 未同步/手动调整），
      // 用户会看到"授权时间对不上/提前过期"——用此修正本地展示与判定
      if (typeof status.serverTime === 'number') {
        set({ clockSkew: status.serverTime - Date.now() });
      }
      // 客户端 IP 注入 network_router（公网/私网判定，影响瓦片/DEM 路由决策）
      if (typeof status.clientIp === 'string') {
        setKnownClientIp(status.clientIp);
      }
      // R10 模块启停随 status 下发（enforce 关闭也需记录，维护卡才生效）
      set({ moduleFlags: status.moduleFlags ?? {} });
      // R12 注册验证开关随 status 下发（注册表单按需渲染验证码输入）
      if (status.register) set({ registerVerify: status.register });
      // R14 用户鉴权模式随 status 下发（须在 enforce 分支前设置：userEnforce 开启时即使 enforce 关也需要门控）
      if (status.userEnforce !== undefined) set({ userEnforce: status.userEnforce });
      if (!status.enforce) {
        set({ enforce: false, initializing: false });
        return;
      }
      // R8：已登录且令牌未过期 → 直接恢复（grants 从 payload 读，验签由服务端每次请求完成）
      const token = snapToken;
      const user = snapUser;
      if (user && token) {
        const payload = decodeTokenPayload(token);
        if (payload?.userId && typeof payload.exp === 'number' && payload.exp * 1000 > Date.now() + (get().clockSkew ?? 0)) {
          set({ enforce: true, grants: payload.grants ?? [], initializing: false });
          syncQuotaCache(payload.grants ?? [], get().deviceId);
          return;
        }
        // B2516 修复 A：token 无 userId（设备态/失配——典型为其它标签页晚到换发覆盖）时
        // 保留 user，仅清 token 走设备会话换发；不把已登录用户踢回 LoginGate。
        // 真·过期（payload.userId 存在但 exp 过）仍清登录态（可重新登录）。
        const payloadHasUser = !!decodeTokenPayload(token)?.userId;
        if (!payloadHasUser) {
          writeStorage(TOKEN_KEY, '');
          set({ token: null });
        } else {
          // B2543：真·过期（有 userId 但 exp 已过）——标记登录过期供 UI 引导重登（重登后 login 端点合并 userGrants 恢复授权）
          try { sessionStorage.setItem('xmsy_auth_expired', '1'); } catch { /* 隐私模式忽略 */ }
          writeStorage(USER_KEY, '');
          set({ user: null, token: null });
        }
      }
      const sessionRes = await initFetch('/api/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId: get().deviceId }),
      });
      const session = await sessionRes.json();
      // B2516 竞态守卫 B（CAS 写回）：写回前重读 localStorage——若 token 已被其它标签页/
      // 登录链路改写（≠本次发起时快照值），放弃写回设备令牌（晚到响应不得覆盖新态）。
      const tokenNow = readStorage(TOKEN_KEY);
      if (snapToken !== undefined && tokenNow !== (snapToken ?? '')) {
        set({ enforce: true, initializing: false });
        return;
      }
      // B2516 竞态守卫：入口快照已有登录用户 → 不用设备会话令牌覆盖（根因实证：
      // 多标签页/晚到换发把已登录 token 覆盖回设备态 205B，下次加载 payload 无 userId →
      // 清 user → LoginGate。登录态写回只允许 login/register/claim-device 显式链路）。
      if (sessionRes.ok && session.token && !snapUser) {
        writeStorage(TOKEN_KEY, session.token);
        set({ enforce: true, token: session.token, grants: session.grants ?? [], initializing: false });
        syncQuotaCache(session.grants ?? [], get().deviceId);
      } else {
        set({ enforce: true, initializing: false });
      }
    } catch {
      // 服务不可达时不锁死界面：视为未开启（与无 Key 优雅降级惯例一致）
      set({ enforce: false, initializing: false });
    }
  },

  redeem: async (code: string) => {
    const trimmed = code.trim();
    if (!trimmed) return { ok: false, error: '请输入兑换码' };
    try {
      const { token } = get();
      const res = await fetch('/api/auth/redeem', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          // 登录态核销 → 授权入账号轨道（可跨设备）
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ deviceId: get().deviceId, code: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) return { ok: false, error: data.error || `兑换失败(${res.status})` };
      writeStorage(TOKEN_KEY, data.token);
      set({ token: data.token, grants: data.grants ?? [] });
      syncQuotaCache(data.grants ?? [], get().deviceId);
      return { ok: true };
    } catch {
      return { ok: false, error: '网络异常，请稍后重试' };
    }
  },

  register: async (input) => {
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...input, deviceId: get().deviceId }),
      });
      const data = await res.json();
      if (!res.ok) return { ok: false, error: data.error || `注册失败(${res.status})` };
      try { sessionStorage.removeItem('xmsy_auth_expired'); } catch { /* 隐私模式忽略 */ }
      writeStorage(TOKEN_KEY, data.token);
      writeStorage(USER_KEY, JSON.stringify(data.user));
      set({ token: data.token, grants: data.grants ?? [], user: data.user });
      syncQuotaCache(data.grants ?? [], get().deviceId);
      return { ok: true };
    } catch {
      return { ok: false, error: '网络异常，请稍后重试' };
    }
  },

  sendVerifyCode: async (channel, to) => {
    try {
      const res = await fetch('/api/auth/verify/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channel, to }),
      });
      const data = await res.json();
      if (!res.ok) return { ok: false, error: data.error || `发送失败(${res.status})`, retryAfterMs: data.retryAfterMs };
      return { ok: true };
    } catch {
      return { ok: false, error: '网络异常，请稍后重试' };
    }
  },

  login: async (identifier, password) => {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password, deviceId: get().deviceId }),
      });
      const data = await res.json();
      if (!res.ok) {
        // B2630：锁定前剩余尝试次数透传（服务端仅剩 ≤2 次时返回 attemptsLeft），供 UI 预警
        return { ok: false, error: data.error || `登录失败(${res.status})`, attemptsLeft: data.attemptsLeft };
      }
      try { sessionStorage.removeItem('xmsy_auth_expired'); } catch { /* 隐私模式忽略 */ }
      writeStorage(TOKEN_KEY, data.token);
      writeStorage(USER_KEY, JSON.stringify(data.user));
      set({ token: data.token, grants: data.grants ?? [], user: data.user });
      syncQuotaCache(data.grants ?? [], get().deviceId);
      // 登录后自动认领本设备历史授权入账号（失败不阻塞，下次登录可重试）
      fetch('/api/auth/claim-device', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.token}` },
        body: JSON.stringify({ deviceId: get().deviceId }),
      })
        .then(r => (r.ok ? r.json() : null))
        .then(claim => {
          if (claim?.token) {
            writeStorage(TOKEN_KEY, claim.token);
            set({ token: claim.token, grants: claim.grants ?? [] });
            syncQuotaCache(claim.grants ?? [], get().deviceId);
          }
        })
        .catch(() => {});
      return { ok: true };
    } catch {
      return { ok: false, error: '网络异常，请稍后重试' };
    }
  },

  logout: () => {
    writeStorage(TOKEN_KEY, '');
    writeStorage(USER_KEY, '');
    set({ user: null, token: null, grants: [] });
    syncQuotaCache([], get().deviceId);
    // 回退匿名设备会话（enforce 开启时重新换发）
    if (get().enforce === true) {
      fetch('/api/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId: get().deviceId }),
      })
        .then(r => (r.ok ? r.json() : null))
        .then(session => {
          if (session?.token) {
            writeStorage(TOKEN_KEY, session.token);
            set({ token: session.token, grants: session.grants ?? [] });
            syncQuotaCache(session.grants ?? [], get().deviceId);
          }
        })
        .catch(() => {});
    }
  },

  hasModule: (module: string) => {
    const { enforce, grants, clockSkew } = get();
    if (enforce !== true) return true; // 未开启或未探测完成 → 不阻塞
    // 用服务器时间判定（本地时钟偏差修正）：服务器 clockSkew=status.serverTime-Date.now() 于 init 时采样，
    // 此处 now 加偏差 ≈ 服务器当前 epoch（防本地时钟漂移导致授权提前/延迟过期）
    const now = Date.now() + (clockSkew ?? 0);
    return grants.some(g => grantCoversModule(g.module, module) && isGrantActive(g, now));
  },

  applyRemoteToken: (token: string) => {
    const payload = decodeTokenPayload(token);
    if (!payload) return; // 结构非法不覆盖（权威同步以合法令牌为准）
    writeStorage(TOKEN_KEY, token);
    const grants = payload.grants ?? [];
    set({ token, grants });
    syncQuotaCache(grants, get().deviceId);
  },

  bumpLocalQuotaForModule: (module: string) => {
    bumpLocalQuota(module, get().deviceId, undefined, MODULE_FAMILY);
  },

  isModuleDisabled: (module: string) => {
    return get().moduleFlags[module]?.enabled === false;
  },

  /** 模块前台是否被后台隐藏（仅控侧边栏可见性，不影响功能） */
  isModuleHidden: (module: string) => {
    return get().moduleFlags[module]?.hidden === true;
  },

  payInfo: async () => {
    try {
      const res = await fetch('/api/license/pay/info');
      if (!res.ok) return { enabled: false };
      const data = await res.json();
      return { enabled: !!data.enabled, ...(data.personalQrImage ? { personalQrImage: data.personalQrImage } : {}), ...(data.personalQrText ? { personalQrText: data.personalQrText } : {}) };
    } catch {
      return { enabled: false }; // 服务不可达视为渠道未开通，不阻塞锁定卡
    }
  },

  submitPayOrder: async ({ module, note, amount }) => {
    try {
      const { token, deviceId } = get();
      const res = await fetch('/api/license/pay/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          // 登录态提交 → 服务端关联账号（授权入账号轨道可跨设备）
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ deviceId, module, note, ...(amount !== undefined ? { amount } : {}) }),
      });
      const data = await res.json();
      if (!res.ok) return { ok: false, error: data.error || `提交失败(${res.status})` };
      return { ok: true, order: data.order };
    } catch {
      return { ok: false, error: '网络异常，请稍后重试' };
    }
  },

  listPayOrders: async () => {
    try {
      const res = await fetch(`/api/license/pay/orders?deviceId=${encodeURIComponent(get().deviceId)}`);
      const data = await res.json();
      if (!res.ok) return { ok: false, error: data.error || `查询失败(${res.status})` };
      return { ok: true, orders: data.orders ?? [] };
    } catch {
      return { ok: false, error: '网络异常，请稍后重试' };
    }
  },
}));

/** D5 展示辅助：命中模块的次数轨授权（无则 null；时间轨不返回） */
export function findQuotaGrant(grants: LicenseGrant[], module: string): LicenseGrant | null {
  return grants.find(g => g.quota != null && grantCoversModule(g.module, module)) ?? null;
}
