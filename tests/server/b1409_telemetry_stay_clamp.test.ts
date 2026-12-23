/**
 * B1409 永久锁：telemetry stay 时长钳制 1h + stayCapped 诚实标注。
 * 缺口：20260919-22 user_activity 四日实录 11 条 stay >1h（最长 13.8h），
 * 后台标签页残留 durationMs 直写落盘，污染 avgStayMs/停留分布统计。
 * 修复：type==='stay' 且 durationMs > 1h → 钳制为 1h + payload.stayCapped=true（诚实标注）；
 * 非 stay 类型维持 24h 上限不变。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import express from 'express';
import type { AddressInfo, Server } from 'net';
import { telemetryRouter } from '../../server/routes/telemetry';
import { flushActivityQueue, activityFilePath } from '../../server/data_store';

function startTelemetryServer(dir: string) {
  const prev = process.env.ACTIVITY_LOG_DIR;
  process.env.ACTIVITY_LOG_DIR = dir;
  delete process.env.ACTIVITY_LOG_DISABLED;
  const app = express();
  app.use(express.json());
  app.use(telemetryRouter);
  const srv = app.listen(0);
  return { srv, prev };
}

function stopTelemetryServer(srv: Server, prev: string | undefined) {
  return new Promise<void>((r) => srv.close(() => r())).then(() => {
    if (prev === undefined) delete process.env.ACTIVITY_LOG_DIR; else process.env.ACTIVITY_LOG_DIR = prev;
  });
}

function readTodayRecords(dir: string): Array<Record<string, unknown>> {
  const file = activityFilePath();
  const abs = path.resolve(dir, path.basename(file));
  if (!fs.existsSync(abs)) return [];
  return fs.readFileSync(abs, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l));
}

describe('B1409 telemetry stay 时长钳制', () => {
  it('锁1：stay 13.8h → 落盘钳制 1h + payload.stayCapped=true', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b1409-'));
    const { srv, prev } = startTelemetryServer(dir);
    const addr = srv.address() as AddressInfo;
    try {
      const res = await fetch(`http://127.0.0.1:${addr.port}/api/telemetry/activity`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ type: 'stay', page: 'overview', durationMs: 49_700_000, sessionId: 'b1409-case1' }),
      });
      expect(res.status).toBe(202);
      // recordActivity 为 fire-and-forget（resolveIpRegion().then 入队），让出微任务后再 flush
      await new Promise((r) => setImmediate(r));
      flushActivityQueue();
      await new Promise((r) => setImmediate(r));
      flushActivityQueue();
      const recs = readTodayRecords(dir).filter((r) => r.sessionId === 'b1409-case1');
      expect(recs.length).toBe(1);
      expect(recs[0].durationMs).toBe(3_600_000);
      expect((recs[0].payload as Record<string, unknown>).stayCapped).toBe(true);
    } finally {
      await stopTelemetryServer(srv, prev);
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('锁2：正常 stay 30min 不钳制、不加 stayCapped', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b1409-'));
    const { srv, prev } = startTelemetryServer(dir);
    const addr = srv.address() as AddressInfo;
    try {
      const res = await fetch(`http://127.0.0.1:${addr.port}/api/telemetry/activity`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ type: 'stay', page: 'fengshuiYin', durationMs: 1_800_000, sessionId: 'b1409-case2' }),
      });
      expect(res.status).toBe(202);
      // recordActivity 为 fire-and-forget（resolveIpRegion().then 入队），让出微任务后再 flush
      await new Promise((r) => setImmediate(r));
      flushActivityQueue();
      await new Promise((r) => setImmediate(r));
      flushActivityQueue();
      const recs = readTodayRecords(dir).filter((r) => r.sessionId === 'b1409-case2');
      expect(recs.length).toBe(1);
      expect(recs[0].durationMs).toBe(1_800_000);
      // compactPayload 空载荷返回 undefined（既有口径）——未钳制时不允许出现 stayCapped 键
      expect((recs[0].payload as Record<string, unknown> | undefined)?.stayCapped).toBeUndefined();
    } finally {
      await stopTelemetryServer(srv, prev);
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('锁3 源码：钳制与诚实标注接线在 telemetry 路由', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../../server/routes/telemetry.ts'), 'utf-8');
    expect(src).toContain('STAY_MAX_MS = 60 * 60 * 1000');
    expect(src).toContain('stayCapped = true');
    expect(src).toContain("stayCapped: true");
  });
});
