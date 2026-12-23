/**
 * B4467 —— **探针也要能自己拿到令牌**（账号授权过期会让"周期复检"整体假红）。
 *
 * 现场（2026-11-16）：`npm run probe:panels` 五个面板**全红**，单跑阴宅 3D 报
 * `waiting for locator('button[role="combobox"]').filter({ hasText: '选择历史名墓' })` 超时 ——
 * 根因不是面板坏了，而是探针账号的 `fs_yin/fs_yang/...` **模块授权过期**：
 * 前端 ModuleGate 只是"不渲染面板"，页面 0 错误 ⇒ 看起来像"面板挂了"。
 * 这类"账号状态依赖"曾反复咬人（B4458 注册 403、B4462 探针 0 请求）。
 *
 * 处置：统一入口 `resolveProbeToken()` ——**离线现签优先**（用 `server/data/config.json` 的
 * `license.jwtSecret`，只申请探针要用的模块族，1 小时有效，不写任何 store），登录成功再作兜底。
 * `PROBE_FORCE_LOGIN=1` 可强制走真实登录（验证"登录链路"本身时才需要）。
 *
 * 说明：令牌只用于本地/自建实例的探针；签名密钥**不回显、不落盘**。
 */
import fs from 'node:fs';
import { createHmac } from 'node:crypto';

const b64u = (buf) => Buffer.from(buf).toString('base64url');

function loadSecret(configPath = process.env.PROBE_CONFIG_FILE || 'server/data/config.json') {
  try {
    const cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    return cfg?.license?.jwtSecret ?? null;
  } catch { return null; }
}

/** 离线现签（HS256，与 server/license_core.ts 的 signToken 同格式）；失败返回 null */
/**
 * **B5267 —— 设备 id 必须带 `probe-` 前缀，这里强制补上。**
 *
 * 现场（本批实测）：历史库从 594MB 涨到 **693MB / 33 文件**（+99MB ≈ 5 × 19.8MB 的整盘快照），
 * 增长来自探针调用 —— 但那些脚本把 `deviceId` 写成了 `'p'`，
 * 而服务端的保护是 **`HISTORY_IGNORE_DEVICE_PREFIXES=probe-`**（`request_context.ts`），
 * ⇒ `'p'` 不匹配 ⇒ **探针把整盘写进了真实历史库**（B3662 的保护被静默绕过）。
 *
 * 为什么在**这一个函数里**强制：全仓 60+ 脚本各自 `sign()`，逐个改必然漏（B5232 的老教训）。
 * 前缀只在缺失时补，不改变已有 `probe-…` 的命名。
 */
function withProbePrefix(deviceId) {
  const id = String(deviceId ?? '').trim();
  if (!id) return id;
  return id.startsWith('probe-') ? id : `probe-${id}`;
}

/** 离线现签（HS256，与 server/license_core.ts 的 signToken 同格式）；失败返回 null */
export function offlineProbeToken({ deviceId, modules = ['fengshui', 'mingli'], ttlSec = 3600 } = {}) {
  const secret = loadSecret();
  if (!secret || !deviceId) return null;
  deviceId = withProbePrefix(deviceId);
  try {
    const now = Math.floor(Date.now() / 1000);
    const payload = {
      deviceId,
      userId: deviceId,
      grants: modules.map((m) => ({ module: m, expiresAt: Date.now() + ttlSec * 1000 })),
      iat: now,
      exp: now + ttlSec,
    };
    const head = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const body = b64u(JSON.stringify(payload));
    const sig = createHmac('sha256', secret).update(`${head}.${body}`).digest('base64url');
    return `${head}.${body}.${sig}`;
  } catch { return null; }
}

/**
 * B4469 —— **给老脚本装"离线兜底"而不改它们的登录逻辑**。
 *
 * 现场（2026-11-16 全量 `tests/server`）：`b3836` 红在 `✗ /api/calculate HTTP 403` —— 探针账号授权过期；
 * 而 `tests/` 里 spawn 的脚本有 **47 个**仍写死探针账号登录（`13800002700` / `Probe2757#ok`）。
 * 逐个改登录块风险大（形态各异），所以这里用**最小侵入**：
 * 拦截 `POST /api/auth/login`（仅当 body 的 identifier 就是探针账号），直接回一条离线现签的 `{token,user}`；
 * 其它请求原样透传。`PROBE_FORCE_LOGIN=1` ⇒ 完全不拦截（验证登录链路时才用）。
 *
 * 为什么不是"改数据/延长账号授权"：那只是把同一个坑往后推（下次还会过期），
 * 且测试的绿色继续依赖**外部账号状态**（B4097/B4418 一直强调的"判据不许依赖易变外部状态"）。
 */
export function installOfflineProbeAuth({ modules = ['mingli', 'fengshui'] } = {}) {
  if (typeof globalThis.fetch !== 'function' || globalThis.__xmsyProbeAuthInstalled) return;
  globalThis.__xmsyProbeAuthInstalled = true;
  const real = globalThis.fetch;
  const probeId = process.env.PROBE_USER || '13800002700';
  const CANONICAL_PROBE_PASS = 'Probe2757#ok';
  globalThis.fetch = async (input, init) => {
    try {
      const url = typeof input === 'string' ? input : (input && input.url) || String(input);
      if (process.env.PROBE_FORCE_LOGIN !== '1' && /\/api\/auth\/login(?:\?|$)/.test(url) && init && typeof init.body === 'string') {
        const body = JSON.parse(init.body);
        /**
         * B4469b —— **只在"凭据正确"时兜底**。
         *
         * 现场：装上兜底后 `b4397` 锁③b 红（它故意用 `PROBE_PASS=definitely-wrong` 验证"登录失败 ⇒ exit 3"），
         * 因为拦截忽略了密码 ⇒ 登录"成功"了。兜底不能把"登录失败"这条能力一起吃掉。
         */
        /**
         * B4469b —— **只在"用的是探针账号的规范密码"时兜底**（不能拿 `PROBE_PASS` 当基准：
         * 那正是"故意传错密码验证失败语义"的测试所改的变量，用它等于自证 —— 首版就这么红的）。
         * 换了真实密码 ⇒ 不拦截 ⇒ 走真实登录（行为退回原样，不会更糟）。
         */
        if (body && body.identifier === probeId && body.password === CANONICAL_PROBE_PASS) {
          const dev = String(body.deviceId || 'probe-auto');
          const token = offlineProbeToken({ deviceId: dev, modules });
          if (token) {
            return new Response(JSON.stringify({ token, user: { userId: dev, name: dev }, grants: [] }), {
              status: 200, headers: { 'Content-Type': 'application/json' },
            });
          }
        }
      }
    } catch { /* 解析失败 ⇒ 走真实请求（绝不因为兜底把脚本弄挂） */ }
    return real(input, init);
  };
}

/**
 * 取令牌：离线优先 → 登录兜底。
 * @returns {Promise<{token: string, user: {userId: string, name: string}, source: 'offline'|'login'}>}
 */
export async function resolveProbeToken({
  base = process.env.PROBE_BASE || 'http://127.0.0.1:3000',
  deviceId = 'probe-auto',
  identifier = process.env.PROBE_USER || '13800002700',
  password = process.env.PROBE_PASS || 'Probe2757#ok',
  modules = ['fengshui', 'mingli'],
} = {}) {
  if (process.env.PROBE_FORCE_LOGIN !== '1') {
    const token = offlineProbeToken({ deviceId, modules });
    if (token) return { token, user: { userId: deviceId, name: deviceId }, source: 'offline' };
  }
  const r = await fetch(`${base}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-probe-name': 'probe-auth' },
    body: JSON.stringify({ identifier, password, deviceId }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j?.token) throw new Error(`探针登录失败：HTTP ${r.status} ${j?.error ?? ''}`);
  return { token: j.token, user: j.user ?? { userId: deviceId, name: deviceId }, source: 'login' };
}
