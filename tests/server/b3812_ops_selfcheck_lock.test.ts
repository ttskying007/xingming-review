/**
 * B3812 — 3D 自证快照上报 + `/api/health.selfCheck3d` + 巡检告警
 *
 * 缺口：B3810 的自证面只在 preflight 那一刻存在（控制台 + evidence 文件），`/api/health` 不知道
 * "最近一次自证是什么时候、结果如何" ⇒ 图层又空着只能等下次发版才发现。
 *
 * 本锁：①纯函数授权（未配令牌 ⇒ 仅回环；配了 ⇒ 只认令牌）；
 *       ②行为（express stub）：上报 → 快照可读；空载荷 400；外部地址被拒（404 且不解释原因）；
 *       ③巡检三条判据（从未/过期/红）。
 */
import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import express from 'express';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { opsSelfCheckRouter, getSelfCheck3d, clearSelfCheck3dForTest, isOpsSelfCheckAllowed } from '../../server/routes/ops_selfcheck';

let server: Server | null = null;
let base = '';
let fakeIp = '127.0.0.1';

beforeAll(async () => {
  const app = express();
  app.use(express.json());
  // 把 socket 地址替换成可控值，用于验证"非回环被拒"（真实 socket 恒为回环）
  app.use((req, _res, next) => { Object.defineProperty(req.socket, 'remoteAddress', { value: fakeIp, configurable: true }); next(); });
  app.use(opsSelfCheckRouter);
  await new Promise<void>((r) => { server = app.listen(0, '127.0.0.1', () => { base = `http://127.0.0.1:${(server!.address() as AddressInfo).port}`; r(); }); });
});

afterAll(async () => { await new Promise<void>((r) => { if (server) server.close(() => r()); else r(); }); });
afterEach(() => { clearSelfCheck3dForTest(); delete process.env.OPS_TOKEN; fakeIp = '127.0.0.1'; });

describe('B3812 3D 自证上报', () => {
  it('锁1（纯函数）：未配令牌只允许回环；配了令牌只认令牌', () => {
    expect(isOpsSelfCheckAllowed('127.0.0.1', '', '')).toBe(true);
    expect(isOpsSelfCheckAllowed('::ffff:127.0.0.1', '', '')).toBe(true);
    expect(isOpsSelfCheckAllowed('::1', '', '')).toBe(true);
    expect(isOpsSelfCheckAllowed('203.0.113.9', '', '')).toBe(false);   // 未配令牌 + 外部 ⇒ 拒
    expect(isOpsSelfCheckAllowed('127.0.0.1', 'wrong', 'tok')).toBe(false);
    expect(isOpsSelfCheckAllowed('203.0.113.9', 'tok', 'tok')).toBe(true); // 配了且令牌对 ⇒ 允许
  });

  it('锁2（行为）：上报后快照可读（ok/empty/subEmpty/counters/pageErrors）', async () => {
    const r = await fetch(`${base}/api/ops/3d-selfcheck`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        counters: { totalObjects: 273, depressionWaterQuads: 1976 }, emptyIntended: [], subEmpty: [],
        pageErrors: 0, buildId: 'abc123',
      }),
    });
    expect(r.status).toBe(200);
    const s = getSelfCheck3d();
    expect(s.ok).toBe(true);
    // B4357：health 出口**带去重后的白名单计数**（"自证通过但 water 82→1" 就是这样漏掉的）；
    // 仍不放整包（只白名单几个能回答"该画的画出来没有"的键）。
    expect(s.counters).toEqual({ totalObjects: 273, depressionWaterQuads: 1976 });
    // B4377：白名单新增形家两项（xingjiaInputs/xingjiaDrawn）⇒ 上限 9→11
    // B4378：白名单再 +2（flowTrailWaterParticles/flowTrailWindParticles）⇒ 上限 11→13
    expect(Object.keys(s.counters).length).toBeLessThanOrEqual(13);
    expect(s.empty).toEqual([]);
    expect(s.pageErrors).toBe(0);
    expect(s.buildId).toBe('abc123');
    expect(s.ageSec).toBeGreaterThanOrEqual(0);
  });

  it('锁3（行为）：红结果被记录为 ok=false；空载荷 400', async () => {
    await fetch(`${base}/api/ops/3d-selfcheck`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ counters: { depressionBasinsIn: 24, depressionWaterMeshes: 0 }, emptyIntended: [], subEmpty: ['depressions.water'] }),
    });
    const s = getSelfCheck3d();
    expect(s.ok).toBe(false);
    expect(s.subEmpty).toEqual(['depressions.water']);

    const bad = await fetch(`${base}/api/ops/3d-selfcheck`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}),
    });
    expect(bad.status).toBe(400);
  });

  it('锁4（行为）：外部地址（非回环且无令牌配置）→ 404 且不解释原因', async () => {
    fakeIp = '203.0.113.9';
    const r = await fetch(`${base}/api/ops/3d-selfcheck`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ counters: { x: 1 }, emptyIntended: [], subEmpty: [] }),
    });
    expect(r.status).toBe(404);
    const body = await r.json() as { error?: string };
    expect(body.error).toBe('Not Found');
    expect(getSelfCheck3d().at).toBeNull(); // 未被写入
  });

  it('锁5：health 字段在 server.ts 暴露；探针会上报；巡检有三条判据', () => {
    const server = fs.readFileSync('server.ts', 'utf8');
    expect(server).toContain('selfCheck3d: getSelfCheck3d(),');
    expect(server).toContain('app.use(opsSelfCheckRouter);');
    const probe = fs.readFileSync('scripts/probe_yin3d_layer_stats.mjs', 'utf8');
    expect(probe).toContain('/api/ops/3d-selfcheck');
    expect(probe).toContain('reported = r.ok;');
    const patrol = fs.readFileSync('scripts/health_patrol.mjs', 'utf8');
    for (const k of ['selfcheck3d_never', 'selfcheck3d_stale', 'selfcheck3d_red', 'selfcheck3d_pageerror']) {
      expect(patrol).toContain(k);
    }
  });
});
