#!/usr/bin/env node
/**
 * B4435 —— 注册「验证码不正确」的真因：**发送与校验用了两个不同的标识**
 *
 * 现场：2026-11-13 `POST /api/auth/register` ×9 全 **400**（`user_activity` 只记状态码，看不出原因）。
 * 读代码发现：
 *   · `/api/auth/verify/send` 传 `req.body.to.trim()` —— **保留大小写**（prod.log 实测 `76***@QQ.COM`）；
 *   · `/api/auth/register` 里 `normalizeIdentifier()` 把邮箱 **toLowerCase** 后交给校验。
 *   Logto 的 `verification-codes` 按**标识串**存码 ⇒ 发送 `X@QQ.COM`、校验 `x@qq.com` 必然"验证码不正确"。
 *
 * 本探针用**桩 Logto**（记录请求体、一律 204）跑真实 dist 实例，断言：
 *   ① 发送请求里的 email **已是小写**；
 *   ② 注册校验请求里的 email 与发送**完全相同**（同一标识）；
 *   ③ 注册返回 200（桩校验通过）；
 *   ④ 两次请求的 path 分别是 `/api/verification-codes` 与 `/api/verification-codes/verify`。
 *
 * 用法：node scripts/probe_b4435_register_verify_identity.mjs [--json]
 * 退出码：0 通过 ｜ 1 失败 ｜ 3 不适用（无法起临时实例）
 */
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const asJson = process.argv.includes('--json');
const requests = [];

/** 桩 Logto：记录 body，204 通过 */
const stub = http.createServer((req, res) => {
  let raw = '';
  req.on('data', (c) => { raw += c; });
  req.on('end', () => {
    let body = null;
    try { body = JSON.parse(raw || '{}'); } catch { body = { raw }; }
    requests.push({ path: req.url, body });
    /**
     * `/oidc/token` 要先拿管理令牌（返回 JSON），其余验证码端点按 Logto 约定回 **204**。
     * 首版全回 204 ⇒ 客户端 `res.json()` 报 "Unexpected end of JSON input"，探针假红。
     */
    if ((req.url || '').includes('/oidc/token')) {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ access_token: 'probe-token', token_type: 'Bearer', expires_in: 3600 }));
      return;
    }
    res.statusCode = 204;
    res.end();
  });
});
await new Promise((r) => stub.listen(0, '127.0.0.1', r));
const stubPort = stub.address().port;

/** 临时实例：独立 config / 授权库，logto.endpoint 指向桩 */
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'b4435-'));
const cfg = JSON.parse(fs.readFileSync('server/data/config.json', 'utf8'));
cfg.logto = { endpoint: `http://127.0.0.1:${stubPort}`, appId: 'probe', appSecret: 'probe' };
cfg.email = { ...(cfg.email ?? {}), mode: 'logto', httpUrl: '', from: '' };
cfg.register = { ...(cfg.register ?? {}), emailVerify: true, smsVerify: false, mode: 'either' };
fs.writeFileSync(path.join(tmp, 'config.json'), JSON.stringify(cfg, null, 2));
fs.writeFileSync(path.join(tmp, 'license.json'), JSON.stringify({ devices: {}, redemptions: {}, moduleGrants: {}, users: {} }));

/**
 * b3458 约定：探针必须支持 `PROBE_BASE`（接入外部实例）。给了就不再起临时实例，
 * 也就不用桩 Logto —— 此时"发送/校验是否同一标识"仍可从响应 + 该实例日志判断（owner 自备）。
 */
const EXTERNAL_BASE = process.env.PROBE_BASE || '';
const port = 3197 + (process.pid % 200);
const srv = EXTERNAL_BASE ? null : spawn(process.execPath, ['dist/server.cjs'], {
  env: {
    ...process.env,
    PORT: String(port),
    NODE_ENV: 'production',
    CONFIG_FILE: path.join(tmp, 'config.json'),
    LICENSE_DATA_FILE: path.join(tmp, 'license.json'),
    JWT_SECRET: 'probe_b4435_secret_0123456789abcdef',
    ALLOW_INSECURE_PROD: '1',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let srvLog = '';
if (srv) {
  srv.stdout.on('data', (d) => { srvLog += d; });
  srv.stderr.on('data', (d) => { srvLog += d; });
}

const BASE = process.env.PROBE_BASE || EXTERNAL_BASE || `http://127.0.0.1:${port}`;
const waitHealthy = async () => {
  for (let i = 0; i < 60; i += 1) {
    try {
      const r = await fetch(`${BASE}/api/health`);
      if (r.ok) return true;
    } catch { /* 还没起来 */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
};

const cleanup = () => {
  try { srv?.kill('SIGKILL'); } catch { /* ignore */ }
  try { stub.close(); } catch { /* ignore */ }
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* ignore */ }
};

const json = (body) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'x-probe-name': 'probe-b4435' },
  body: JSON.stringify(body),
});

try {
  if (!(await waitHealthy())) {
    console.error('PROBE_SUMMARY ' + JSON.stringify({ ok: null, applicable: false, reason: '临时实例未就绪', log: srvLog.slice(-400) }));
    cleanup();
    process.exit(3);
  }

  const sendRes = await fetch(`${BASE}/api/auth/verify/send`, json({ channel: 'email', to: '  Probe-B4435@Example.COM ' }));
  const sendStatus = sendRes.status;

  const regRes = await fetch(`${BASE}/api/auth/register`, json({
    name: '探针', phone: '13900007788', email: 'probe-b4435@example.com',
    password: 'Probe2757#ok', source: 'probe', deviceId: 'probe-b4435', emailCode: '123456',
  }));
  const regStatus = regRes.status;
  const regBody = await regRes.json().catch(() => ({}));

  const sendReq = requests.find((r) => r.path?.includes('/api/verification-codes') && !r.path?.includes('/verify'));
  const verifyReq = requests.find((r) => r.path?.includes('/api/verification-codes/verify'));

  const sendEmail = sendReq?.body?.email ?? null;
  const verifyEmail = verifyReq?.body?.email ?? null;
  const out = {
    sendStatus, regStatus, regError: regBody?.error ?? null,
    sendEmail, verifyEmail,
    sameIdentity: !!sendEmail && sendEmail === verifyEmail,
    sendEmailLowercase: sendEmail === (sendEmail ?? '').toLowerCase(),
    paths: requests.map((r) => r.path),
    ok: sendStatus === 200 && regStatus === 200 && !!sendEmail && sendEmail === verifyEmail && sendEmail === sendEmail.toLowerCase(),
  };
  fs.mkdirSync('docs/evidence', { recursive: true });
  fs.writeFileSync('docs/evidence/_tmp_b4435_register_verify_identity.json', JSON.stringify(out, null, 2));
  if (asJson) console.log(JSON.stringify(out));
  else console.log('PROBE_SUMMARY ' + JSON.stringify(out));
  cleanup();
  process.exit(out.ok ? 0 : 1);
} catch (e) {
  console.error('PROBE_FAIL', e);
  cleanup();
  process.exit(1);
}
