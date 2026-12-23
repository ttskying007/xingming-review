/**
 * B4023 — `/api/content/:key`：「未配置覆盖」不是「资源不存在」
 *
 * 实测（11-07 / 11-08 各一条真实用户请求）：`GET /api/content/ui_texts` → **404**，referer 均为 `/`。
 * 前端 `services/ui_texts.ts` 只能把 404 当失败；浏览器网络面板每次刷新留一条红字。
 *
 * 语义修正：**端点存在、key 在白名单内、只是没有覆盖** ⇒ `200 { key, html: null, hasOverride: false }`；
 * 真正 404 的只剩「key 不在白名单」。
 *
 * ⚠️ 本锁的**第一版是错的**：它从 `server.ts` 里抽出 `app.get('/api/content/:key')` 复刻成 handler ——
 * 而那一段**永不命中**（`app.use(contentRouter)` 在 445 行先注册）。锁“绿”了，测的却是死代码。
 * 现在：①直接对 `contentRouter` 起 express 实测；②**锁住 server.ts 里不许再有第二份实现**。
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import { contentRouter } from '../../server/routes/content.ts';

/** 剥掉整行注释后再扫 —— 本仓老坑（B3905/B3897）：注释里提到 `app.use(contentRouter)`
 *  也会被 `split().length-1` 数进去，第一版就是这么红的。 */
const NL = String.fromCharCode(10);
const stripLineComments = (src: string): string =>
  src.split(NL).filter((l) => !l.trim().startsWith("//") && !l.trim().startsWith("*")).join(NL);

const SERVER_SRC_RAW = fs.readFileSync('server.ts', 'utf8');
const SERVER_SRC = stripLineComments(SERVER_SRC_RAW);
const UI_TEXTS = fs.readFileSync('src/services/ui_texts.ts', 'utf8');

let server: import('node:http').Server;
let base = '';
const cfgFile = path.join(os.tmpdir(), `b4023-config-${process.pid}.json`);

beforeAll(async () => {
  // 一份**没有 content.ui_texts** 的配置，复现线上“未配置”的现场
  fs.writeFileSync(cfgFile, JSON.stringify({ content: { moduleLabels: '{"x":"y"}' } }), 'utf8');
  process.env.CONFIG_FILE = cfgFile;
  const { loadConfig } = await import('../../server/config_store');
  loadConfig();

  const app = express();
  app.use(contentRouter);
  await new Promise<void>((r) => { server = app.listen(0, '127.0.0.1', () => r()); });
  const addr = server.address() as { port: number };
  base = `http://127.0.0.1:${addr.port}`;
});

afterAll(async () => {
  delete process.env.CONFIG_FILE;
  await new Promise<void>((r) => server?.close(() => r()));
  try { fs.unlinkSync(cfgFile); } catch { /* ignore */ }
});

describe('B4023 /api/content/:key 语义（真实路由 contentRouter）', () => {
  it('锁1（行为）：白名单内但未配置 ⇒ 200 + hasOverride:false（不再 404）', async () => {
    const r = await fetch(`${base}/api/content/ui_texts`);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ key: 'ui_texts', html: null, hasOverride: false });
  });

  it('锁2（行为）：已配置 ⇒ 200 + hasOverride:true 且带内容', async () => {
    const r = await fetch(`${base}/api/content/moduleLabels`);
    expect(r.status).toBe(200);
    const j = (await r.json()) as { key: string; html: string; hasOverride: boolean };
    expect(j.hasOverride).toBe(true);
    expect(j.html).toBe('{"x":"y"}');
  });

  it('锁3（反证·安全）：白名单外的 key 仍 404（这条不许被“放宽成 200”带过去）', async () => {
    const r = await fetch(`${base}/api/content/llm_api_key`);
    expect(r.status).toBe(404);
    expect(((await r.json()) as { error: string }).error).toBe('unknown content key');
  });

  it('锁4（唯一实现）：server.ts 里不许再出现第二份 /api/content/:key 处理者', () => {
    // 同一 URL 两个处理者 ⇒ 谁生效取决于注册顺序，改错地方还测不出来（本批亲自踩过）
    expect(SERVER_SRC).not.toContain("app.get('/api/content/:key'");
    expect(SERVER_SRC).toContain('app.use(contentRouter)');
    // 注册顺序：contentRouter 必须在“后注册的重复实现”可能出现的位置之前（这里直接断言只有一次注册）
    expect(SERVER_SRC.split('app.use(contentRouter)').length - 1).toBe(1);
  });

  it('锁5（前端兼容）：html 非字符串 ⇒ 走“无覆盖”分支，注释与实现对齐', () => {
    expect(UI_TEXTS).toContain('typeof body?.html === "string" ? body.html : null');
    expect(UI_TEXTS).toContain('B4023');
    expect(UI_TEXTS).not.toContain('404/失败/未配置返回 null');
  });
});
