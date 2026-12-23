/**
 * B1866 永久锁：公告四元组合并端点 + 已配置键缓存头
 * 日志证据（user_activity-20260930.jsonl 4602 事件）：announcement
 * 4 键各 ~258 req/day = 1032 req/day 轮询（B1852 P2 待办落地）。
 * 修复：①已配置键 Cache-Control max-age=300（B1615 同款论证）；
 * ②GET /api/content/announcement-quad 一次返回四元组；③前端
 * AnnouncementModal 优先 quad、失败回退逐键。预期 -75% 请求量。
 * 注意：quad 必须注册在 :key 之前（Router 顺序敏感——首版注册在
 * 后被 :key 捕获返回 unknown content key）。
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import express from 'express';
import { readFileSync } from 'node:fs';
import { contentRouter } from '../../server/routes/content';

const tmpCfg = `${__dirname}/../../.tmp_b1866_config.json`;
let server: ReturnType<express['listen']> | undefined;
let base = '';

beforeAll(async () => {
  const fs = await import('node:fs');
  fs.writeFileSync(tmpCfg, JSON.stringify({
    content: {
      announcement: '<p>测试公告</p>',
      'announcement-title': '测试标题',
      'announcement-enabled': 'on',
      'announcement-ver': 'v9',
    },
  }));
  process.env.CONFIG_FILE = tmpCfg;
  const app = express();
  app.use(contentRouter);
  server = app.listen(0);
  await new Promise<void>((r) => server!.once('listening', r));
  const addr = server.address();
  base = `http://127.0.0.1:${typeof addr === 'object' && addr ? addr.port : 0}`;
});

afterAll(async () => {
  const fs = await import('node:fs');
  server?.close();
  delete process.env.CONFIG_FILE;
  try { fs.unlinkSync(tmpCfg); } catch { /* ignore */ }
});

describe('B1866 公告四元组合并端点', () => {
  it('锁1 quad 一次返回 body/title/enabled/ver', async () => {
    const r = await fetch(`${base}/api/content/announcement-quad`);
    expect(r.status).toBe(200);
    const j = await r.json() as Record<string, string>;
    expect(j.body).toBe('<p>测试公告</p>');
    expect(j.title).toBe('测试标题');
    expect(j.enabled).toBe('on');
    expect(j.ver).toBe('v9');
  });

  it('锁2 quad 带 5min 缓存头（与逐键一致）', async () => {
    const r = await fetch(`${base}/api/content/announcement-quad`);
    expect(r.headers.get('cache-control')).toContain('max-age=300');
  });

  it('锁3 已配置逐键也带缓存头（B1866 前只 404 键有）', async () => {
    const r = await fetch(`${base}/api/content/announcement`);
    expect(r.status).toBe(200);
    expect(r.headers.get('cache-control')).toContain('max-age=300');
  });

  it('锁4 未配置键 404 行为不变（B1615 回归）', async () => {
    const r = await fetch(`${base}/api/content/announcement-ver-x`);
    expect(r.status).toBe(404);
  });

  it('锁5 前端 fetchAnnouncement 优先 quad 且保留逐键回退', () => {
    const src = readFileSync('src/components/common/AnnouncementModal.tsx', 'utf-8');
    expect(src).toContain('announcement-quad');
    expect(src).toContain('合并端点失败回退逐键');
    expect(src).toContain("get('announcement-title')");
  });
});
