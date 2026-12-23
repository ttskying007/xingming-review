/**
 * B1574 锁：公开只读内容端点 GET /api/content/:key。
 * 背景（台账一百三十）：AnnouncementModal / OverviewPanel 公告条 / useUiTexts（ui_texts）/
 * admin Codes-Modules-PaymentsTab（moduleLabels）均请求 /api/content/:key，但服务端从未
 * 实装——运行日志 9 日实录 404×155（moduleLabels×116 + ui_texts×39，页面加载每次失败）。
 * 本端点：白名单 key、只读（写入仅 /api/admin/content）、geo 限流、{html:string} 契约。
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import express from 'express';
import { contentRouter, PUBLIC_CONTENT_KEYS } from '../../server/routes/content';

/** CONFIG_FILE 隔离：指向临时配置文件（本项目测试隔离惯例） */
const tmpCfg = `${__dirname}/../../.tmp_b1574_config.json`;

let server: ReturnType<express['listen']> | undefined;
let base = '';

beforeAll(async () => {
  const fs = await import('node:fs');
  fs.writeFileSync(tmpCfg, JSON.stringify({
    content: {
      announcement: '<p>测试公告</p>',
      'announcement-title': '测试标题',
      'announcement-enabled': 'on',
      ui_texts: 'overview.title=星命溯源\n',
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

describe('B1574 /api/content/:key 公开只读端点锁', () => {
  it('锁1 白名单：公告 4 键 + ui_texts + moduleLabels', () => {
    expect(PUBLIC_CONTENT_KEYS).toContain('announcement');
    expect(PUBLIC_CONTENT_KEYS).toContain('announcement-title');
    expect(PUBLIC_CONTENT_KEYS).toContain('announcement-enabled');
    expect(PUBLIC_CONTENT_KEYS).toContain('announcement-ver');
    expect(PUBLIC_CONTENT_KEYS).toContain('ui_texts');
    expect(PUBLIC_CONTENT_KEYS).toContain('moduleLabels');
  });

  it('锁2 已配置 key 返回 {html} 契约（AnnouncementModal/ui_texts 消费格式）', async () => {
    const r = await fetch(`${base}/api/content/announcement`);
    expect(r.status).toBe(200);
    const j = await r.json();
    expect(typeof j.html).toBe('string');
    expect(j.html).toContain('测试公告');
    const r2 = await fetch(`${base}/api/content/ui_texts`);
    expect(r2.status).toBe(200);
    expect((await r2.json()).html).toContain('overview.title');
  });

  it('锁3 未配置 key ⇒ 200+hasOverride:false；非白名单 key ⇒ 404（不泄漏 content 区任意键）', async () => {
    // B4023 能力迁移：白名单内但未配置 = 「端点存在、没有覆盖」⇒ 200（原断言 404，
    // 那会把“未配置”说成“不存在”，浏览器每次刷新留红字）
    const r1 = await fetch(`${base}/api/content/moduleLabels`);
    expect(r1.status).toBe(200);
    expect(await r1.json()).toEqual({ key: 'moduleLabels', html: null, hasOverride: false });
    // 非白名单仍然 404（这条是安全断言，不许放宽）
    const r2 = await fetch(`${base}/api/content/llm_api_key`);
    const r3 = await fetch(`${base}/api/content/anything-else`);
    expect(r2.status).toBe(404);
    expect(r3.status).toBe(404);
    expect((await r2.json()).error).toBe('unknown content key');
  });

  it('锁4 挂载于 server.ts（业务路由顺序在 telemetry 之后）', async () => {
    const src = await (await import('node:fs')).promises.readFile(
      `${__dirname}/../../server.ts`, 'utf-8');
    expect(src).toContain('import { contentRouter } from "./server/routes/content.ts"');
    const idxImport = src.indexOf('routes/content.ts');
    const idxUse = src.indexOf('app.use(contentRouter)');
    const idxTelemetry = src.indexOf('app.use(telemetryRouter)');
    expect(idxImport).toBeGreaterThan(-1);
    expect(idxUse).toBeGreaterThan(idxTelemetry);
  });
});
