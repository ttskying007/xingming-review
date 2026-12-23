/**
 * R：分析历史路由测试（服务端全量缓存/跨设备历史）
 * 隔离：HISTORY_DATA_FILE 指向临时 JSON 文件；LICENSE_JWT_SECRET 固定密钥签发测试令牌。
 * 并发注：30MB 级大 JSON 写入+读回在全量并发（IO 争用）下偶发超时；
 * 注意 vitest 无文件级 testTimeout pragma（下行注释系装饰性，仅 30MB 用例显式 60s 生效），
 * 超时基线由 vitest.config.ts 全局 testTimeout 30s 承担（B104 原意图由 B166 落地）。
 */
// 超时基线：vitest.config.ts 全局 testTimeout 30s（B166）；无文件级 pragma 机制
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import type { AddressInfo } from 'net';
import { historyRouter } from '../../server/routes/history';
import { signToken } from '../../server/license_core';
import { saveConfig } from '../../server/config_store';
import { RATE_LIMITS, resetRateLimitBucketsForTest } from '../../server/middleware/rateLimit';

const SECRET = 'b'.repeat(40);
const STORE_FILE = path.resolve(process.cwd(), 'tests', 'server', '.tmp_history_store.json');
const TMP_CONFIG = path.resolve(process.cwd(), 'tests', 'server', '.tmp_history_config.json');

function tokenFor(userId: string): string {
  return signToken({ deviceId: 'dev-history-test', grants: [], userId }, SECRET);
}

async function withServer(fn: (base: string) => Promise<void>): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '80mb' })); // 放宽：测试超大 resultFull 降级路径
  app.use(historyRouter);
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

/** 带 PUT 限流的 app（与 server.ts 挂载一致：先限流后路由） */
async function withRateLimitedServer(fn: (base: string) => Promise<void>): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '1mb' }));
  app.put('/api/history', RATE_LIMITS.history);
  app.use(historyRouter);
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

/** 小 body 上限 + 413 错误处理透传（与 server.ts /api/history 错误段一致） */
async function with413Server(fn: (base: string) => Promise<void>): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '1mb' }));
  app.use(historyRouter);
  app.use('/api/history', (err: { type?: string; status?: number }, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err?.type === 'entity.too.large' || err?.status === 413) {
      return res.status(413).json({ error: '请求体过大：历史记录单条上限 80MB，请精简后重试' });
    }
    return next(err);
  });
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
  // 全量并发隔离：清空共享限流桶（其他测试可能先行消耗同 key 额度）
  resetRateLimitBucketsForTest();
  process.env.HISTORY_DATA_FILE = STORE_FILE;
  process.env.HISTORY_FULL_DIR = `${STORE_FILE.replace(/\.json$/, '')}_full`;   // B3586：外置 blob 目录（测试隔离）
  process.env.LICENSE_JWT_SECRET = SECRET;
  process.env.CONFIG_FILE = TMP_CONFIG;
  saveConfig({ license: { jwtSecret: SECRET } }, TMP_CONFIG);
  // B3559：B3554 起裁剪会写到 `<store>.archive.jsonl` → 测试前后都要清（否则仓库里留垃圾文件）
  for (const f of [STORE_FILE, `${STORE_FILE}.bak`, `${STORE_FILE}.archive.jsonl`]) {
    if (fs.existsSync(f)) fs.rmSync(f);
  }
  // B3586：resultFull 外置后 blob 落在 `<store 同目录>/history_full/` → 与索引一起清，避免仓库留垃圾
  const fullDir = `${STORE_FILE.replace(/\.json$/, '')}_full`;
  if (fs.existsSync(fullDir)) fs.rmSync(fullDir, { recursive: true, force: true });
});

afterEach(() => {
  delete process.env.HISTORY_DATA_FILE;
  delete process.env.HISTORY_FULL_DIR;
  delete process.env.LICENSE_JWT_SECRET;
  delete process.env.CONFIG_FILE;
  for (const f of [STORE_FILE, `${STORE_FILE}.bak`, `${STORE_FILE}.archive.jsonl`]) {
    if (fs.existsSync(f)) fs.rmSync(f);
  }
  const fullDir = `${STORE_FILE.replace(/\.json$/, '')}_full`;
  if (fs.existsSync(fullDir)) fs.rmSync(fullDir, { recursive: true, force: true });
  if (fs.existsSync(TMP_CONFIG)) fs.rmSync(TMP_CONFIG);
});

describe('分析历史 API', () => {
  // 30MB 大 JSON 并发写盘超时加固（B104）
  it('未登录访问 401', async () => {
    await withServer(async (base) => {
      const res = await fetch(`${base}/api/history`);
      expect(res.status).toBe(401);
      const resPut = await fetch(`${base}/api/history`, { method: 'PUT', body: '{}', headers: { 'Content-Type': 'application/json' } });
      expect(resPut.status).toBe(401);
    });
  });

  it('保存 → 列表（摘要脱敏，不含 resultFull）→ 单条完整 → 删除', async () => {
    await withServer(async (base) => {
      const auth = { Authorization: `Bearer ${tokenFor('u1')}` };
      // 保存
      const put = await fetch(`${base}/api/history`, {
        method: 'PUT', headers: { ...auth, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'bazi', title: '测试 2026 男', birthData: { birthDate: '1990-01-01' },
          config: {}, resultFull: { bazi: { dayMaster: '甲' } }, summary: { dayMaster: '甲' },
        }),
      });
      expect(put.status).toBe(200);
      const saved = await put.json() as { id: string };
      expect(saved.id).toBeTruthy();

      // 列表：摘要脱敏
      const list = await (await fetch(`${base}/api/history`, { headers: auth })).json() as { history: any[] };
      expect(list.history).toHaveLength(1);
      expect(list.history[0].title).toBe('测试 2026 男');
      expect(list.history[0].hasFull).toBe(true);
      expect(list.history[0].resultFull).toBeUndefined();

      // 单条完整：含 resultFull
      const detail = await (await fetch(`${base}/api/history/${saved.id}`, { headers: auth })).json() as any;
      expect(detail.resultFull).toEqual({ bazi: { dayMaster: '甲' } });
      expect(detail.birthData).toEqual({ birthDate: '1990-01-01' });

      // 归属隔离：他人不可读
      const otherAuth = { Authorization: `Bearer ${tokenFor('u2')}` };
      const otherRes = await fetch(`${base}/api/history/${saved.id}`, { headers: otherAuth });
      expect(otherRes.status).toBe(404);
      const otherDel = await fetch(`${base}/api/history/${saved.id}`, { method: 'DELETE', headers: otherAuth });
      expect(otherDel.status).toBe(404);

      // 删除
      const del = await fetch(`${base}/api/history/${saved.id}`, { method: 'DELETE', headers: auth });
      expect(del.status).toBe(200);
      const after = await (await fetch(`${base}/api/history`, { headers: auth })).json() as { history: any[] };
      expect(after.history).toHaveLength(0);
    });
  });

  it('同 id 覆盖更新（幂等），缺 type/title 拒绝', async () => {
    await withServer(async (base) => {
      const auth = { Authorization: `Bearer ${tokenFor('u1')}`, 'Content-Type': 'application/json' };
      const id = 'dup-001';
      await fetch(`${base}/api/history`, {
        method: 'PUT', headers: auth,
        body: JSON.stringify({ id, type: 'bazi', title: 'v1', birthData: {}, config: {}, resultFull: null }),
      });
      const put2 = await fetch(`${base}/api/history`, {
        method: 'PUT', headers: auth,
        body: JSON.stringify({ id, type: 'bazi', title: 'v2', birthData: {}, config: {}, resultFull: { a: 1 } }),
      });
      expect(put2.status).toBe(200);
      const list = await (await fetch(`${base}/api/history`, { headers: auth })).json() as { history: any[] };
      expect(list.history).toHaveLength(1);
      expect(list.history[0].title).toBe('v2');
      // 缺 title → 400
      const bad = await fetch(`${base}/api/history`, {
        method: 'PUT', headers: auth, body: JSON.stringify({ type: 'bazi' }),
      });
      expect(bad.status).toBe(400);
    });
  });

  it('超长 id → 400（滥用防护）', async () => {
    await withServer(async (base) => {
      const auth = { Authorization: `Bearer ${tokenFor('u1')}`, 'Content-Type': 'application/json' };
      const res = await fetch(`${base}/api/history`, {
        method: 'PUT', headers: auth,
        body: JSON.stringify({ id: 'x'.repeat(65), type: 'bazi', title: 't', birthData: {}, config: {}, resultFull: null }),
      });
      expect(res.status).toBe(400);
    });
  });

  it('超大 resultFull 降级为 null 仍保存（服务端防御，与客户端一致）', async () => {
    await withServer(async (base) => {
      const auth = { Authorization: `Bearer ${tokenFor('u1')}`, 'Content-Type': 'application/json' };
      const big = { pad: 'x'.repeat(55 * 1024 * 1024) }; // > 50MB（也 > 25MB 单行上限）
      const put = await fetch(`${base}/api/history`, {
        method: 'PUT', headers: auth,
        body: JSON.stringify({ type: 'bazi', title: 'big', birthData: {}, config: {}, resultFull: big }),
      });
      expect(put.status).toBe(200);
      const list = await (await fetch(`${base}/api/history`, { headers: auth })).json() as { history: any[] };
      expect(list.history[0].hasFull).toBe(false);
    });
  });

  it('101 条连续 PUT → 列表裁剪至 100 条且最旧被裁', async () => {
    await withServer(async (base) => {
      const auth = { Authorization: `Bearer ${tokenFor('u1')}`, 'Content-Type': 'application/json' };
      let firstId = '';
      for (let i = 1; i <= 101; i++) {
        const put = await fetch(`${base}/api/history`, {
          method: 'PUT', headers: auth,
          body: JSON.stringify({ type: 'bazi', title: `r${i}`, birthData: {}, config: {}, resultFull: null }),
        });
        expect(put.status).toBe(200);
        const saved = await put.json() as { id: string };
        if (i === 1) firstId = saved.id;
      }
      const list = await (await fetch(`${base}/api/history`, { headers: auth })).json() as { history: any[] };
      expect(list.history).toHaveLength(100);
      // 最旧 1 条（r1）被物理裁剪（101 → 100）
      expect(list.history.map((h) => h.id)).not.toContain(firstId);
    });
  });

  it('单用户总体积超 30MB → 按创建时间裁剪最旧', { timeout: 60_000 }, async () => {
    await withServer(async (base) => {
      const auth = { Authorization: `Bearer ${tokenFor('u1')}`, 'Content-Type': 'application/json' };
      const payload = { pad: 'x'.repeat(8 * 1024 * 1024) }; // ~8MB / 行（< 25MB 单行上限）
      const ids: string[] = [];
      for (let i = 1; i <= 4; i++) {
        const put = await fetch(`${base}/api/history`, {
          method: 'PUT', headers: auth,
          body: JSON.stringify({ type: 'bazi', title: `v${i}`, birthData: {}, config: {}, resultFull: payload }),
        });
        expect(put.status).toBe(200);
        const saved = await put.json() as { id: string };
        ids.push(saved.id);
      }
      const list = await (await fetch(`${base}/api/history`, { headers: auth })).json() as { history: any[] };
      // 4×~8MB≈33.6MB > 30MB → 最旧 1 条被裁，剩 3 条（余量约 5MB，稳定）
      expect(list.history).toHaveLength(3);
      expect(list.history.map((h) => h.id)).not.toContain(ids[0]);
    });
  });

  it('PUT /api/history 超过 30 次/分钟 → 429', async () => {
    await withRateLimitedServer(async (base) => {
      const auth = { Authorization: `Bearer ${tokenFor('u1')}`, 'Content-Type': 'application/json' };
      let lastStatus = 0;
      for (let i = 1; i <= 31; i++) {
        const put = await fetch(`${base}/api/history`, {
          method: 'PUT', headers: auth,
          body: JSON.stringify({ type: 'bazi', title: `rl${i}`, birthData: {}, config: {}, resultFull: null }),
        });
        lastStatus = put.status;
        if (put.status === 429) break;
      }
      expect(lastStatus).toBe(429);
      const body = await (await fetch(`${base}/api/history`, { headers: auth })).json() as { history?: any[] };
      expect(Array.isArray(body.history)).toBe(true);
    });
  });

  it('请求体超限（>body limit）→ 413 透传明确文案（不吞成 500）', async () => {
    await with413Server(async (base) => {
      const auth = { Authorization: `Bearer ${tokenFor('u1')}`, 'Content-Type': 'application/json' };
      const big = { pad: 'x'.repeat(2 * 1024 * 1024) }; // > 1mb 测试 app 的 body 上限
      const put = await fetch(`${base}/api/history`, {
        method: 'PUT', headers: auth,
        body: JSON.stringify({ type: 'bazi', title: '413', birthData: {}, config: {}, resultFull: big }),
      });
      expect(put.status).toBe(413);
      const body = await put.json() as { error: string };
      expect(body.error).toContain('请求体过大');
    });
  });

  it('summary 超 256KB → 写入时丢弃 summary（resultFull 保留）', async () => {
    await withServer(async (base) => {
      const auth = { Authorization: `Bearer ${tokenFor('u1')}`, 'Content-Type': 'application/json' };
      const bigSummary = { pad: 'y'.repeat(300 * 1024) }; // > 256KB
      const put = await fetch(`${base}/api/history`, {
        method: 'PUT', headers: auth,
        body: JSON.stringify({ type: 'bazi', title: 'sum', birthData: {}, config: {}, resultFull: { a: 1 }, summary: bigSummary }),
      });
      expect(put.status).toBe(200);
      const saved = await put.json() as { id: string };
      const detail = await (await fetch(`${base}/api/history/${saved.id}`, { headers: auth })).json() as any;
      expect(detail.resultFull).toEqual({ a: 1 });
      expect(detail.summary).toEqual({}); // 超限丢弃
    });
  });
});
