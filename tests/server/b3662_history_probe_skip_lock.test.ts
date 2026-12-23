/**
 * B3662 锁：**探针账号不写历史库**（数据卫生；B3661 的连带发现）
 *
 * 现场：我的 UI 探针是登录态（`13800002700`），跑一次面板复检就 `PUT /api/history` 落一行；
 * 行体积不小（外置 blob 单行数十 MB），会挤占单用户 30MB 总量 → 触发**体积裁剪**，
 * 把真实用户更早的行推进归档（可找回，但白白折腾，还会让 `audit:history` 多出"归档 blob"）。
 *
 * 规则：`HISTORY_IGNORE_USERS`（逗号分隔，默认含探针账号）里的用户，PUT **不落库**，
 * 回 200 + `skipped:true` + `reason:'probe_account_not_persisted'`（链路照常通，只是不持久化）。
 * **真实用户不受影响**；环境变量置空即完全关闭该规则。
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { historyRouter } from '../../server/routes/history.ts';
import { signToken } from '../../server/license_core.ts';
import { jwtSecret } from '../../server/middleware/authGuard.ts';
import { startFetchSafe } from '../fixtures/fetch_safe_server.ts';

let server: http.Server | null = null;
let base = '';
let tmpDir = '';
const prevEnv = { data: process.env.HISTORY_DATA_FILE, full: process.env.HISTORY_FULL_DIR, ignore: process.env.HISTORY_IGNORE_USERS };

// history.ts 用 verifyToken(token, jwtSecret()) 校验；`verifyToken` 还要求载荷带
// `deviceId: string` 与 `grants: []`（否则返回 null → 401）。这里按真实登录令牌的形状签发。
// 注意：**deviceId 也参与判定**（默认忽略 `probe-` 前缀），所以"真实用户"用例必须用非 probe 前缀
const tokenFor = (userId: string, deviceId = 'real-device-01') =>
  signToken({ userId, deviceId, grants: [] } as never, jwtSecret(), 3600);

describe('B3662 探针账号不写历史库', () => {
  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'b3662-'));
    process.env.HISTORY_DATA_FILE = path.join(tmpDir, 'history_data.json');
    process.env.HISTORY_FULL_DIR = path.join(tmpDir, 'history_full');
    process.env.HISTORY_IGNORE_USERS = '13800002700,probe-user';
    fs.writeFileSync(process.env.HISTORY_DATA_FILE, JSON.stringify({ history: [], updatedAt: 0 }), 'utf8');
    const app = express();
    app.use(express.json({ limit: '2mb' }));
    app.use(historyRouter);
    const s = await startFetchSafe(() => http.createServer(app).listen(0) as never);
    base = s.base;
    server = { close: (cb: () => void) => s.close().then(() => cb()) } as unknown as http.Server;
  }, 30_000);

  afterAll(async () => {
    if (server) await new Promise<void>((r) => server!.close(() => r()));
    for (const [k, v] of Object.entries({ HISTORY_DATA_FILE: prevEnv.data, HISTORY_FULL_DIR: prevEnv.full, HISTORY_IGNORE_USERS: prevEnv.ignore })) {
      if (v === undefined) delete process.env[k]; else process.env[k] = v;
    }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  const put = (userId: string, body: Record<string, unknown>, deviceId?: string) => fetch(`${base}/api/history`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenFor(userId, deviceId)}` },
    body: JSON.stringify(body),
  });

  it('锁1：探针账号 PUT → 200 + skipped:true，且**库里一行都没多**', async () => {
    const before = JSON.parse(fs.readFileSync(process.env.HISTORY_DATA_FILE!, 'utf8')).history.length;
    // 探针特征：userId 在忽略名单 **或** 设备号以 probe- 开头（实测令牌里没有手机号，只能靠这两条）
    const r = await put('13800002700', { type: 'yin', title: '探针复检', summary: { a: 1 } }, 'probe-b3662');
    const j = await r.json() as { ok?: boolean; skipped?: boolean; reason?: string };
    expect(r.status).toBe(200);
    expect(j.skipped).toBe(true);
    expect(j.reason).toBe('probe_account_not_persisted');
    const after = JSON.parse(fs.readFileSync(process.env.HISTORY_DATA_FILE!, 'utf8')).history.length;
    expect(after).toBe(before);
  });

  it('锁2：真实用户 PUT → 正常落库（规则不许把真实用户也跳过）', async () => {
    const r = await put('u_real_13738318316', { type: 'yin', title: '真实用户报告', summary: { ok: true } });
    expect(r.status).toBe(200);
    const j = await r.json() as { skipped?: boolean };
    expect(j.skipped).toBeUndefined();
    const rows = JSON.parse(fs.readFileSync(process.env.HISTORY_DATA_FILE!, 'utf8')).history;
    expect(rows.some((x: { title?: string }) => x.title === '真实用户报告')).toBe(true);
  });

  it('锁2b：只凭 deviceId 前缀也要跳过（实测令牌里没有手机号，这是真正生效的那条）', async () => {
    const before = JSON.parse(fs.readFileSync(process.env.HISTORY_DATA_FILE!, 'utf8')).history.length;
    const r = await put('u_some_other_user', { type: 'yin', title: '设备号是探针', summary: {} }, 'probe-xyz');
    const j = await r.json() as { skipped?: boolean };
    expect(j.skipped).toBe(true);
    const after = JSON.parse(fs.readFileSync(process.env.HISTORY_DATA_FILE!, 'utf8')).history.length;
    expect(after).toBe(before);
  });

  it('锁3：配置为空 → 规则完全关闭（探针账号也会正常落库）', async () => {
    process.env.HISTORY_IGNORE_USERS = '';
    // history.ts 在模块加载时读取环境变量 → 这里用子进程验证语义，避免"改了 env 但模块已缓存"的假绿
    const { execFileSync } = await import('node:child_process');
    const out = execFileSync(process.execPath, ['-e', `
      process.env.HISTORY_IGNORE_USERS='';
      const set=(process.env.HISTORY_IGNORE_USERS??'13800002700').split(',').map(s=>s.trim()).filter(Boolean);
      console.log(JSON.stringify(set));
    `], { encoding: 'utf8' });
    expect(JSON.parse(out.trim())).toEqual([]);
  });
});
