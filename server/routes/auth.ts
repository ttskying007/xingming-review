/**
 * W5/R8 商业化 — 认证路由（Express Router 挂载，现有 25 路由零改动）
 *
 * POST /api/auth/session  设备换发 JWT 会话（含该设备全部未过期模块授权）
 * POST /api/auth/redeem   兑换码核销 → 授权绑定设备/账号 → 重签会话令牌
 * GET  /api/auth/status   鉴权开关与模块目录（前端 gating 初始化用）
 * POST /api/auth/register R8 注册（手机/邮箱+名字+密码）
 * POST /api/auth/login    R8 登录（grants = 账号授权 ∪ 当前设备授权）
 * POST /api/auth/claim-device R8 设备授权迁移入账号
 */

import { Router } from 'express';
import {
  parseRedeemCode,
  signToken,
  verifyToken,
  LICENSE_MODULES,
  isGrantActive,
  mergeGrantLists,
  type LicenseGrant,
} from '../license_core.ts';
import { isEnforceEnabled, isUserEnforceEnabled, jwtSecret } from '../middleware/authGuard.ts';
import { loadConfig, registerVerifyPublic, requiredVerifyChannels, type ChannelConfig, type LogtoConfig } from '../config_store.ts';
import { sendVerifyCode, consumeVerifyCode } from '../verify_codes.ts';
import {
  loadStore,
  saveStore,
  ensureDevice,
  isRedeemed,
  applyRedemption,
  getActiveGrants,
  findUserByIdentifier,
  createUser,
  getActiveUserGrants,
  claimDeviceGrants,
  storeFilePath,
} from '../data_store.ts';
import {
  hashPassword,
  verifyPassword,
  isPasswordAcceptable,
  normalizeIdentifier,
  getSharedLoginLimiter,
  LOGIN_ATTEMPTS_LEFT_THRESHOLD,
} from '../password_core.ts';
import { parseClientIp, resolveIpRegion } from '../middleware/activityLog.ts';
import { createRateLimiter } from '../middleware/rateLimit.ts';

export const authRouter = Router();

/** 登录失败限速（B2598：进程级共享单例，与 admin 解锁端点同源读写） */
const loginLimiter = getSharedLoginLimiter();

/** B878 安全纵深：兑换码核销限流（每 IP 60s ≤15 次，防穷举猜码） */
const redeemLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 15,
  message: '兑换尝试过于频繁（15 次/分钟），请稍后再试',
});

/** B878 安全纵深：验证码发送限流（每 IP 60s ≤20 次成本兜底；同目标重发间隔由 verify_codes 60s 内建防线） */
const verifySendLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 20,
  message: '验证码发送过于频繁（20 次/分钟），请稍后再试',
});

/** deviceId 合法性（前端 licenseStore 生成的 uuid/随机串，限长防滥用） */
export function normalizeDeviceId(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const s = v.trim();
  if (s.length < 8 || s.length > 64 || !/^[A-Za-z0-9_-]+$/.test(s)) return null;
  return s;
}

/** 从 Authorization 头解析登录态（无/非法/匿名令牌返回 null） */
export function loggedInUserId(authHeader: string | undefined): string | null {
  if (!authHeader?.startsWith('Bearer ')) return null;
  const payload = verifyToken(authHeader.slice(7), jwtSecret());
  return payload?.userId ?? null;
}

/** 账号授权 ∪ 设备授权（双轨合并口径统一走 license_core.mergeGrantLists） */
function mergedGrants(userGrants: LicenseGrant[], deviceGrants: LicenseGrant[]): LicenseGrant[] {
  return mergeGrantLists(userGrants, deviceGrants);
}

// GET /api/auth/status — 前端启动探测（enforce 关时前端默认全解锁；R10 附模块启停开关；R12 附注册验证开关；R14 附用户鉴权模式开关）
authRouter.get('/api/auth/status', (req, res) => {
  return res.json({
    enforce: isEnforceEnabled(),
    userEnforce: isUserEnforceEnabled(),
    modules: LICENSE_MODULES,
    moduleFlags: loadStore().moduleFlags ?? {},
    register: registerVerifyPublic(),
    // 服务器时钟：前端可计算与本地时钟偏差（授权到期判定用 epoch，时钟漂移会导致授权提前/延迟过期）
    serverTime: Date.now(),
    // 客户端真实 IP（Cf-Connecting-Ip 优先）：前端判断公网/私网，供网络路由决策（国内直连）
    clientIp: parseClientIp(req),
  });
});

// POST /api/auth/session — 设备换发会话令牌
authRouter.post('/api/auth/session', (req, res) => {
  const deviceId = normalizeDeviceId(req.body?.deviceId);
  if (!deviceId) return res.status(400).json({ error: '缺少或非法 deviceId' });
  const store = loadStore();
  ensureDevice(store, deviceId);
  saveStore(store);
  const grants = getActiveGrants(store, deviceId);
  const token = signToken({ deviceId, grants }, jwtSecret());
  return res.json({ token, grants });
});

// POST /api/auth/redeem — 兑换码核销并绑定设备/账号（登录态写账号轨道）
authRouter.post('/api/auth/redeem', redeemLimiter, (req, res) => {
  const deviceId = normalizeDeviceId(req.body?.deviceId);
  const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
  if (!deviceId) return res.status(400).json({ error: '缺少或非法 deviceId' });
  if (!code) return res.status(400).json({ error: '缺少兑换码(code)' });

  const info = parseRedeemCode(code, jwtSecret());
  if (!info) return res.status(400).json({ error: '兑换码无效（格式或签名不符）' });

  const store = loadStore();
  if (isRedeemed(store, info.nonce)) {
    return res.status(409).json({ error: '兑换码已被使用' });
  }
  const userId = loggedInUserId(req.headers.authorization);
  if (userId && !store.users[userId]) {
    return res.status(401).json({ error: '账号不存在，请重新登录' });
  }
  const grants = applyRedemption(store, deviceId, info, code.toUpperCase(), userId ?? undefined);
  saveStore(store);

  const active = userId
    ? mergedGrants(getActiveUserGrants(store, userId), getActiveGrants(store, deviceId))
    : getActiveGrants(store, deviceId);
  const token = signToken({ deviceId, grants: active, ...(userId ? { userId } : {}) }, jwtSecret());
  const track = info.quota != null ? `${info.quota}次` : `${info.days}天`;
  console.log(`[license] 兑换成功: device=${deviceId}${userId ? ` user=${userId}` : ''} module=${info.module} +${track}`);
  return res.json({ token, grants, redeemed: { module: info.module, days: info.days, ...(info.quota != null ? { quota: info.quota } : {}) } });
});

// POST /api/auth/verify/send — R12 注册验证码发送（邮箱/短信；通道开关由后台 config.json 控制）
authRouter.post('/api/auth/verify/send', verifySendLimiter, async (req, res) => {
  const channel = req.body?.channel;
  if (channel !== 'email' && channel !== 'sms') {
    return res.status(400).json({ error: 'channel 必须是 email 或 sms' });
  }
  const to = typeof req.body?.to === 'string' ? req.body.to.trim() : '';
  if (!to || to.length > 128) return res.status(400).json({ error: '目标地址必填' });

  const pub = registerVerifyPublic();
  const enabled = channel === 'email' ? pub.emailVerify : pub.smsVerify;
  if (!enabled) {
    return res.status(400).json({ error: `${channel === 'email' ? '邮箱' : '短信'}验证未启用（后台 → 系统配置 → 注册验证）` });
  }
  const cfg = loadConfig();
  const result = await sendVerifyCode(channel, to, channel === 'email' ? cfg.email : cfg.sms, cfg.logto);
  if (!result.ok) {
    return res.status(result.retryAfterMs ? 429 : 400).json({ error: result.error, retryAfterMs: result.retryAfterMs });
  }
  return res.json({ ok: true });
});

/**
 * 注册验证码总校验：根据后台开关与模式推导必验通道，逐项消耗验证码。
 * 返回错误信息（null = 通过）。
 */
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

// POST /api/auth/register — R9 注册（名字 + 手机 + 邮箱 + 密码 四项全必填；R12 附验证码校验）
/**
 * B4435：邮箱掩码（只留首字符 + 域名），用于日志留痕且不泄露完整地址。
 */
function maskEmail(v: unknown): string {
  if (typeof v !== 'string' || !v.includes('@')) return '-';
  const [local, domain] = v.trim().split('@');
  return `${local.slice(0, 1)}***@${domain}`;
}

authRouter.post('/api/auth/register', async (req, res) => {
  /**
   * B4435 —— **注册被拒必须可诊断**。
   *
   * 由来：2026-11-13 有 9 次 `POST /api/auth/register` 全 400，而日志里**只有一个状态码**
   * （`user_activity` 不记响应体、服务端也不打原因）⇒ 只能靠读代码猜是"来源必填"还是"验证码不正确"。
   * 现在每次拒绝都留一行 warn（只记**被拒字段 + 掩码标识**，不记密码/验证码）。
   */
  const reject = (status: number, error: string, field: string) => {
    console.warn(`[auth] 注册被拒（${status}）字段=${field} 原因=${error} 邮箱=${maskEmail(req.body?.email)} 设备=${normalizeDeviceId(req.body?.deviceId) ?? '-'}`);
    return res.status(status).json({ error });
  };
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const deviceId = normalizeDeviceId(req.body?.deviceId);
  if (!name || name.length > 32) return reject(400, '名字必填（32 字以内）', 'name');
  if (!isPasswordAcceptable(password)) return reject(400, '密码需 8-128 位', 'password');

  const phoneId = normalizeIdentifier(req.body?.phone);
  const emailId = normalizeIdentifier(req.body?.email);
  const phone = phoneId?.kind === 'phone' ? phoneId.value : undefined;
  const email = emailId?.kind === 'email' ? emailId.value : undefined;
  // R9 注册四项全必填：名字/邮箱/手机/密码缺一不可（手机与邮箱均为独立必填校验）
  if (!req.body?.phone) return reject(400, '手机号必填', 'phone');
  if (!phone) return reject(400, '手机号格式不正确', 'phone');
  if (!req.body?.email) return reject(400, '邮箱必填', 'email');
  if (!email) return reject(400, '邮箱格式不正确', 'email');

  // R16 注册来源必填（≤32 字符）
  const source = typeof req.body?.source === 'string' ? req.body.source.trim() : '';
  if (!source) return reject(400, '来源必填（从哪里知道我们）', 'source');
  if (source.length > 32) return reject(400, '来源过长（≤32 字符）', 'source');

  // R12 验证码总校验（开关关闭时自动跳过；mode none 零感知向后兼容）
  const emailCode = typeof req.body?.emailCode === 'string' ? req.body.emailCode : '';
  const smsCode = typeof req.body?.smsCode === 'string' ? req.body.smsCode : '';
  const cfg = loadConfig(); // R16 Logto 模式：把 logto 凭证区传给验证码消费
  const verifyErr = await verifyRegisterCodes(email, phone, emailCode, smsCode, cfg.email, cfg.sms, cfg.logto);
  if (verifyErr) return reject(400, verifyErr, 'verifyCode');

  const store = loadStore();
  const clientIp = parseClientIp(req);
  for (const id of [phone, email]) {
    if (id && findUserByIdentifier(store, id)) {
      return res.status(409).json({ error: '该手机号/邮箱已注册，请直接登录' });
    }
  }
  const user = createUser(store, {
    name, phone, email, source, passwordHash: hashPassword(password),
    ip: clientIp,
  });
  // 注册即认领当前设备历史授权（老兑换用户升级账号零损失）
  const grants = deviceId ? claimDeviceGrants(store, deviceId, user.userId) : [];
  saveStore(store);

  // T2 注册地域归属（fire-and-forget：先同步响应，后台解析回填；内网不解析、出站失败静默，不阻塞注册）
  // B2453 P0：回填前捕获库文件路径快照——vitest fork worker 可能在等待期间删除/切换 LICENSE_DATA_FILE，
  // 迟到的异步 saveStore 会把 tmp 测试库写回真实路径（2026-10 实锤覆写事故），路径漂移则放弃本次回填
  const registerStorePath = storeFilePath();
  void resolveIpRegion(clientIp)
    .then(region => {
      if (region) {
        user.ipRegion = region;
        if (storeFilePath() !== registerStorePath) {
          console.warn('[license] 注册地域回填放弃写盘：store 路径已漂移（疑似测试环境切换），防覆写真实库');
          return;
        }
        saveStore(store);
      }
    })
    .catch(() => {});

  const active = grants.filter(g => isGrantActive(g));
  const token = signToken({ deviceId: deviceId ?? user.userId, grants: active, userId: user.userId }, jwtSecret());
  console.log(`[license] 注册成功: user=${user.userId} name=${name}`);
  return res.json({ token, grants: active, user: { userId: user.userId, name: user.name } });
});

// POST /api/auth/login — R8 登录
authRouter.post('/api/auth/login', async (req, res) => {
  const idNorm = normalizeIdentifier(req.body?.identifier);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const deviceId = normalizeDeviceId(req.body?.deviceId);
  if (!idNorm) return res.status(400).json({ error: '请输入手机号或邮箱' });
  if (!password) return res.status(400).json({ error: '请输入密码' });

  const rate = loginLimiter.check(idNorm.value);
  if (!rate.allowed) {
    const mins = Math.ceil((rate.retryAfterMs ?? 0) / 60000);
    return res.status(429).json({ error: `失败次数过多，请 ${mins} 分钟后再试` });
  }

  const store = loadStore();
  const user = findUserByIdentifier(store, idNorm.value);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    loginLimiter.recordFailure(idNorm.value);
    // B2630：锁定前反馈剩余可尝试次数（源自 daily 日志：10/9 单日登录 401×13+429×7，
    // 用户拿旧密码反复试错被锁 15 分钟无预警）——peek 在 recordFailure 后读最新计数，
    // 锁定中 attemptsLeft=0 且 retryAfterMs 直传，其余不返回该字段（向后兼容）。
    const st = loginLimiter.peek(idNorm.value);
    const remaining = st.locked ? 0 : Math.max(0, 5 - st.fails);
    const payload: { error: string; retryAfterMs?: number; attemptsLeft?: number } = {
      error: st.locked
        ? `失败次数过多，请 ${Math.ceil((st.retryAfterMs ?? 0) / 60000)} 分钟后再试`
        : '账号或密码错误',
    };
    if (st.locked) payload.retryAfterMs = st.retryAfterMs;
    else if (remaining > 0 && remaining <= LOGIN_ATTEMPTS_LEFT_THRESHOLD) payload.attemptsLeft = remaining;
    return res.status(st.locked ? 429 : 401).json(payload);
  }
  loginLimiter.recordSuccess(idNorm.value);

  // T2 登录落 IP 与最近登录时间（同步落盘，保证响应返回时已持久化）
  user.ip = parseClientIp(req);
  user.lastLoginAt = Date.now();
  saveStore(store);
  // T2 登录地域归属（fire-and-forget 后台回填，不阻塞登录；内网不解析、出站失败静默）
  // B2453 P0：同注册路径快照守卫，防测试进程 env 切换竞态把 tmp 测试库写回真实路径
  const loginStorePath = storeFilePath();
  void resolveIpRegion(user.ip)
    .then(region => {
      if (region) {
        user.ipRegion = region;
        if (storeFilePath() !== loginStorePath) {
          console.warn('[license] 登录地域回填放弃写盘：store 路径已漂移（疑似测试环境切换），防覆写真实库');
          return;
        }
        saveStore(store);
      }
    })
    .catch(() => {});

  const deviceGrants = deviceId ? getActiveGrants(store, deviceId) : [];
  const active = mergedGrants(getActiveUserGrants(store, user.userId), deviceGrants);
  const token = signToken({ deviceId: deviceId ?? user.userId, grants: active, userId: user.userId }, jwtSecret());
  return res.json({ token, grants: active, user: { userId: user.userId, name: user.name } });
});

// POST /api/auth/claim-device — R8 设备授权迁移入账号（需登录态）
authRouter.post('/api/auth/claim-device', (req, res) => {
  const userId = loggedInUserId(req.headers.authorization);
  if (!userId) return res.status(401).json({ error: '请先登录' });
  const deviceId = normalizeDeviceId(req.body?.deviceId);
  if (!deviceId) return res.status(400).json({ error: '缺少或非法 deviceId' });

  const store = loadStore();
  if (!store.users[userId]) return res.status(401).json({ error: '账号不存在，请重新登录' });
  const grants = claimDeviceGrants(store, deviceId, userId);
  saveStore(store);

  const active = grants.filter(g => isGrantActive(g));
  const token = signToken({ deviceId, grants: active, userId }, jwtSecret());
  return res.json({ token, grants: active });
});
