/**
 * C2：输入草稿路由测试（服务端缓存跟账号走/跨设备恢复）
 * 隔离：INPUT_DRAFT_FILE 指向临时 JSON 文件；LICENSE_JWT_SECRET 固定密钥签发测试令牌。
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import type { AddressInfo } from 'net';
import { inputDraftRouter } from '../../server/routes/input_draft';
import { signToken } from '../../server/license_core';
import { saveConfig } from '../../server/config_store';

const SECRET = 'c'.repeat(40);
const STORE_FILE = path.resolve(process.cwd(), 'tests', 'server', '.tmp_input_draft_store.json');
const TMP_CONFIG = path.resolve(process.cwd(), 'tests', 'server', '.tmp_input_draft_config.json');

function tokenFor(userId: string): string {
  return signToken({ deviceId: 'dev-input-draft', grants: [], userId }, SECRET);
}

async function withServer(fn: (base: string) => Promise<void>): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '1mb' }));
  app.use(inputDraftRouter);
  const srv = app.listen(0);
  await new Promise<void>(r => srv.on('listening', () => r()));
  const addr = srv.address() as AddressInfo;
  try {
    await fn(`http://127.0.0.1:${addr.port}`);
  } finally {
    // B3556：先断开 keep-alive 连接再 close——否则 undici 连接池里残留的死 socket 会被
    // 下一个（同端口复用的）测试服务的 fetch 命中，偶发 `fetch failed`（本轮实测过）。
    await new Promise<void>((r) => { srv.closeAllConnections?.(); srv.close(() => r()); });
  }
}

beforeEach(() => {
  process.env.INPUT_DRAFT_FILE = STORE_FILE;
  process.env.LICENSE_JWT_SECRET = SECRET;
  process.env.CONFIG_FILE = TMP_CONFIG;
  saveConfig({ license: { jwtSecret: SECRET } }, TMP_CONFIG);
  for (const f of [STORE_FILE, `${STORE_FILE}.bak`]) {
    if (fs.existsSync(f)) fs.rmSync(f);
  }
});

afterEach(() => {
  delete process.env.INPUT_DRAFT_FILE;
  delete process.env.LICENSE_JWT_SECRET;
  delete process.env.CONFIG_FILE;
  for (const f of [STORE_FILE, `${STORE_FILE}.bak`, `${STORE_FILE}.archive.jsonl`]) {
    if (fs.existsSync(f)) fs.rmSync(f);
  }
  // B3559：临时 config 也要清（此前一直留在仓库里）
  if (fs.existsSync(TMP_CONFIG)) fs.rmSync(TMP_CONFIG);
});

describe('input_draft 路由', () => {
  it('未登录 PUT/GET → 401', async () => {
    await withServer(async (base) => {
      const putRes = await fetch(`${base}/api/input-draft`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ draft: { birthDate: '1984-01-01' } }),
      });
      expect(putRes.status).toBe(401);
      const getRes = await fetch(`${base}/api/input-draft`);
      expect(getRes.status).toBe(401);
    });
  });

  it('PUT 保存 → GET 恢复（同用户）', async () => {
    await withServer(async (base) => {
      const t = tokenFor('u_111');
      const draft = { birthDate: '1984-12-10', birthTime: '04:00', customLng: 120.15, customLat: 30.27, gender: 'male' };
      const putRes = await fetch(`${base}/api/input-draft`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t}` },
        body: JSON.stringify({ draft }),
      });
      expect(putRes.status).toBe(200);
      const body = await putRes.json();
      expect(body.ok).toBe(true);

      const getRes = await fetch(`${base}/api/input-draft`, { headers: { Authorization: `Bearer ${t}` } });
      expect(getRes.status).toBe(200);
      const got = await getRes.json();
      expect(got.found).toBe(true);
      expect(got.draft.birthDate).toBe('1984-12-10');
      expect(got.draft.gender).toBe('male');
    });
  });

  it('用户隔离：A 的草稿 B 不可见', async () => {
    await withServer(async (base) => {
      const ta = tokenFor('u_aaa');
      const tb = tokenFor('u_bbb');
      await fetch(`${base}/api/input-draft`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ta}` },
        body: JSON.stringify({ draft: { birthDate: '1990-05-05', gender: 'female' } }),
      });
      const getRes = await fetch(`${base}/api/input-draft`, { headers: { Authorization: `Bearer ${tb}` } });
      const got = await getRes.json();
      expect(got.found).toBe(false);
    });
  });

  it('覆盖保存：同用户后存草稿替换前存', async () => {
    await withServer(async (base) => {
      const t = tokenFor('u_222');
      await fetch(`${base}/api/input-draft`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t}` },
        body: JSON.stringify({ draft: { birthDate: '2000-01-01' } }),
      });
      await fetch(`${base}/api/input-draft`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t}` },
        body: JSON.stringify({ draft: { birthDate: '2001-02-03' } }),
      });
      const getRes = await fetch(`${base}/api/input-draft`, { headers: { Authorization: `Bearer ${t}` } });
      const got = await getRes.json();
      expect(got.draft.birthDate).toBe('2001-02-03');
    });
  });

  it('draft 非法（非对象）→ 400；超大 → 413', async () => {
    await withServer(async (base) => {
      const t = tokenFor('u_333');
      const bad = await fetch(`${base}/api/input-draft`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t}` },
        body: JSON.stringify({ draft: 'not-an-object' }),
      });
      expect(bad.status).toBe(400);
      const big = { birthDate: 'x'.repeat(70 * 1024) };
      const bigRes = await fetch(`${base}/api/input-draft`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t}` },
        body: JSON.stringify({ draft: big }),
      });
      expect(bigRes.status).toBe(413);
    });
  });
});
