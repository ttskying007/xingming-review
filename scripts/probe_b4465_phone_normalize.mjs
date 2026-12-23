#!/usr/bin/env node
/**
 * B4465 —— 注册手机号写法归一化的**真机取证**（对生产端点做变异扫描，**不创建任何账号**）
 *
 * 为什么安全：生产 `register.required.email=true`，本探针一律带**错误验证码** `000000`
 * ⇒ 所有请求都止步于"验证码不正确"（400），永远不会 createUser。
 * 归一化生效的判据就是：手机号写法不同、但错误信息从「手机号格式不正确」变成「验证码不正确」。
 *
 * 判据（全部满足 ⇒ exit 0）：
 *  ① `13800000000` 基线 → 400 且 error 含「验证码」（说明手机号被接受）；
 *  ② `+8613800000000` / `138 0000 0000` / `138-0000-0000` / `(138)0000-0000` → **也必须是「验证码」错误**（旧版是「手机号格式不正确」）；
 *  ③ 非法值（10 位、非 1 开头）仍必须是「手机号格式不正确」（**不许放宽到错误接受**）；
 *  ④ 邮箱写法（大写）与基线一致走「验证码」；无 TLD 的邮箱仍是「邮箱格式不正确」。
 * 不适用（exit 3）：端点不可达。
 *
 * 用法：node scripts/probe_b4465_phone_normalize.mjs [--json]
 */
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EVID = 'docs/evidence';
mkdirSync(EVID, { recursive: true });
const asJson = process.argv.includes('--json');

const H = { 'Content-Type': 'application/json', 'x-probe': '1', 'x-probe-name': 'probe-b4465' };
const base = {
  name: '探针乙', phone: '13800000000', email: 'probe-b4465@example.com',
  password: '12345678', source: '小红书', emailCode: '000000', smsCode: '', deviceId: 'probe-b4465',
};

const cases = [
  { id: 'baseline', phone: '13800000000', expect: 'verify' },
  { id: 'plus86', phone: '13800000000'.replace(/^/, '+86'), expect: 'verify' },
  { id: 'spaces', phone: '138 0000 0000', expect: 'verify' },
  { id: 'dashes', phone: '138-0000-0000', expect: 'verify' },
  { id: 'parens', phone: '(138)0000-0000', expect: 'verify' },
  { id: 'plus86-spaces', phone: '+86 138 0000 0000', expect: 'verify' },
  { id: 'ten-digits', phone: '1380000000', expect: 'phone' },
  { id: 'not-start-1', phone: '23800000000', expect: 'phone' },
  { id: 'email-upper', email: 'PROBE-B4465@EXAMPLE.COM', expect: 'verify' },
  { id: 'email-no-tld', email: 'probe@example', expect: 'email' },
];

let reachable = false;
const rows = [];
for (const c of cases) {
  const body = { ...base, ...(c.phone ? { phone: c.phone } : {}) };
  if (c.email) body.email = c.email;
  let status = 0, error = '';
  try {
    const r = await fetch(`${BASE}/api/auth/register`, {
      method: 'POST', headers: H, body: JSON.stringify(body), signal: AbortSignal.timeout(30000),
    });
    status = r.status;
    const j = await r.json().catch(() => ({}));
    error = String(j?.error ?? '');
    reachable = true;
  } catch (e) {
    error = `请求失败：${e instanceof Error ? e.message : e}`;
  }
  const got = /验证码/.test(error) ? 'verify' : /手机号/.test(error) ? 'phone' : /邮箱/.test(error) ? 'email' : 'other';
  rows.push({ id: c.id, input: c.phone ?? c.email ?? '', status, error, got, expect: c.expect, ok: got === c.expect });
  await new Promise((r) => setTimeout(r, 150));
}

const ok = reachable && rows.every((r) => r.ok);
const out = {
  at: new Date().toISOString(), ok, reachable, rows,
  note: '全部带错误验证码 000000 ⇒ 止步于验码 400，不创建账号；归一化生效 = 写法不同也走到"验证码"分支',
};
writeFileSync(`${EVID}/_tmp_b4465_phone_normalize.json`, JSON.stringify(out, null, 1), 'utf8');
if (asJson) console.log(JSON.stringify(out, null, 1));
else {
  for (const r of rows) console.log(`${r.ok ? '✓' : '✗'} ${r.id.padEnd(14)} ${String(r.input).padEnd(24)} → ${r.status} ${r.got.padEnd(6)} ${r.error}`);
  console.log(`\n证据：${EVID}/_tmp_b4465_phone_normalize.json`);
}
process.exit(!reachable ? 3 : ok ? 0 : 1);
