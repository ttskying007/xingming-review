#!/usr/bin/env node
/**
 * B5154 —— **密钥不得从 API 回显**（可复跑的泄漏扫描）
 *
 * 由来：`server/data/config.json` 里存着 `license.jwtSecret` 与 3 个 LLM `apiKey`，
 * 而这些值是"一旦被任何端点回显就等于公开"的东西（AGENTS §八：敏感项写入不回显）。
 * 手工看代码很难穷举"哪条路径会把 config 整个 res.json 出去"，所以做成命令。
 *
 * 做法：
 * 1. 从 `server/data/config.json` 取出**全部**密钥值（jwtSecret + 每个端点/主 key），**永不打印**；
 * 2. 用自签令牌（mingli + fengshui 授权）打一组端点（公开的 + 需要登录的 + 管理端点）；
 * 3. 判据（纯函数 `findLeaks`）：响应体里出现任一密钥原文，或出现 `"apiKey":"sk-…"` / `"jwtSecret":"…"` 形状的字段 ⇒ 泄漏。
 *
 * 顺带把「config.json 不许进 git」也做成判据（它在 .gitignore 里，且 `git ls-files` 必须为空）——
 * 仓库一旦跟踪它，密钥就永久留在历史里。
 *
 * 用法：
 *   node scripts/audit_secret_leakage.mjs [--json] [--base http://127.0.0.1:3000]
 * 退出码：0 = 无泄漏；1 = 有泄漏；2 = 拿不到密钥 / 服务不可用。
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHmac } from 'node:crypto';
import { assertKnownFlags } from './lib/cli_flags.mjs';

/** **B5168**：探针自报身份（x-probe/x-probe-name），避免审计流量混进真实用户统计 */
const PROBE_HEADERS = { 'x-probe': '1', 'x-probe-name': 'b5168-secret-sweep' };

const argv = process.argv.slice(2);
assertKnownFlags(argv, ['--json', '--base'], 'node scripts/audit_secret_leakage.mjs [--json] [--base url]');
const asJson = argv.includes('--json');
const bIdx = argv.indexOf('--base');
const BASE = bIdx >= 0 ? String(argv[bIdx + 1] ?? '') : `http://127.0.0.1:${process.env.PORT || 3000}`;

/** 端点清单：公开 / 需登录 / 管理（无 ADMIN_TOKEN 时应 401/404） */
export const PROBE_URLS = [
  '/api/health', '/api/engines', '/api/history', '/api/license/status',
  '/api/config', '/api/admin/config', '/api/v1/about', '/api/version',
];

/**
 * 纯判据：给定响应体与密钥清单，返回泄漏项（只返回"哪个端点、哪种形态"，**不回显密钥**）。
 * @param {string} body
 * @param {string[]} secrets
 * @returns {string[]} 形如 `['/api/health:secret-text', '/api/config:key-field']`
 */
export function findLeaks(body, secrets) {
  const out = [];
  const text = String(body ?? '');
  for (const s of secrets) {
    if (!s || s.length < 8) continue;            // 太短的值会误判
    if (text.includes(s)) out.push('secret-text');
  }
  // 形状判据：JSON 里直接给出 `"apiKey": "sk-…"` 或 `"jwtSecret": "…"`
  if (/"apiKey"\s*:\s*"sk-[A-Za-z0-9]/.test(text)) out.push('key-field');
  if (/"jwtSecret"\s*:\s*"[^"\\]{8,}"/.test(text)) out.push('jwt-field');
  return [...new Set(out)];
}

/** 仓库卫生：`server/data/config.json` 不得被 git 跟踪 */
export function configTracked(trackedList) {
  return String(trackedList ?? '')
    .split(String.fromCharCode(10))
    .map((l) => l.trim())
    .some((l) => l === 'server/data/config.json');
}

function collectSecrets(cfg) {
  const out = [];
  const push = (v) => {
    if (typeof v === 'string' && v.length >= 8) out.push(v);
  };
  push(cfg?.license?.jwtSecret);
  push(cfg?.llm?.apiKey);
  for (const e of cfg?.llm?.endpoints ?? []) push(e?.apiKey);
  for (const e of cfg?.register?.endpoints ?? []) push(e?.apiKey);
  return [...new Set(out)];
}

function signToken(secret) {
  const b64u = (b) => Buffer.from(b).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const h = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const p = b64u(JSON.stringify({
    deviceId: 'probe-secret-leak',
    userId: 'probe-secret-leak',
    grants: [
      { module: 'mingli', expiresAt: Date.now() + 3_600_000 },
      { module: 'fengshui', expiresAt: Date.now() + 3_600_000 },
    ],
    iat: now,
    exp: now + 3600,
  }));
  return `${h}.${p}.${b64u(createHmac('sha256', secret).update(`${h}.${p}`).digest())}`;
}

async function main() {
  let cfg = null;
  try {
    cfg = JSON.parse(readFileSync(path.join(process.cwd(), 'server', 'data', 'config.json'), 'utf8'));
  } catch {
    console.error('[leak] 读不到 server/data/config.json');
    process.exit(2);
  }
  const secrets = collectSecrets(cfg);
  const jwt = cfg?.license?.jwtSecret;
  if (!jwt) {
    console.error('[leak] 没有 license.jwtSecret ⇒ 无法签发探针令牌');
    process.exit(2);
  }
  const token = signToken(jwt);

  let tracked = '';
  try {
    tracked = execFileSync('git', ['ls-files', '--', 'server/data/config.json'], { encoding: 'utf8' });
  } catch { /* 非 git 环境：跳过该项 */ }

  const rows = [];
  for (const u of PROBE_URLS) {
    let status = 0;
    let body = '';
    try {
      // B5168：探针自报身份（否则会被记成真实用户）
      const r = await fetch(BASE + u, { headers: { authorization: `Bearer ${token}`, ...PROBE_HEADERS }, signal: AbortSignal.timeout(20_000) });
      status = r.status;
      body = await r.text();
    } catch {
      status = -1;
    }
    rows.push({ url: u, status, bytes: body.length, leaks: status === -1 ? [] : findLeaks(body, secrets) });
  }
  const leaked = rows.filter((r) => r.leaks.length > 0);
  const trackedBad = configTracked(tracked);
  const errors = rows.filter((r) => r.status === -1);

  if (asJson) {
    process.stdout.write(JSON.stringify({
      base: BASE, secretCount: secrets.length, rows, leaked, configTracked: trackedBad,
    }, null, 1) + String.fromCharCode(10));
  } else {
    console.log(`密钥泄漏扫描：${rows.length} 个端点 ｜ 检查 ${secrets.length} 个密钥值 ｜ 泄漏 **${leaked.length}**`);
    for (const r of rows) console.log(`  ${r.leaks.length ? '✗' : '✓'} ${String(r.status).padStart(4)} ${r.url.padEnd(22)} ${r.bytes}B`);
    for (const l of leaked) console.log(`  ✗ ${l.url} 形态：${l.leaks.join(',')}（**不回显密钥原文**）`);
    console.log(trackedBad
      ? '  ✗ `server/data/config.json` **被 git 跟踪** —— 密钥会永久留在历史里（应从索引移除并轮换）'
      : '  ✓ `server/data/config.json` 未被 git 跟踪（.gitignore 生效）');
  }
  if (errors.length === rows.length) process.exit(2);           // 服务不可用 ⇒ 外部前提缺失
  process.exit(leaked.length > 0 || trackedBad ? 1 : 0);
}

const RUN_AS_SCRIPT = Boolean(process.argv[1] && process.argv[1].split(String.fromCharCode(92)).join('/').endsWith('scripts/audit_secret_leakage.mjs'));
if (RUN_AS_SCRIPT) {
  main().catch((e) => {
    console.error('[leak] 失败：', e?.message ?? e);
    process.exit(2);
  });
}
