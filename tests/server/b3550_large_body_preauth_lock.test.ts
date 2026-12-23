import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * B3550 — 大体积 body parser 之前必须先挡匿名（修我自己的内存放大 DoS 回归）
 *
 * 回归来源：B3520 把「收 report 的路由」放宽到 40MB，而这些 parser 必须挂在**全局 10MB parser 之前**
 * （否则先被 10MB 拒），也就意味着它们跑在 `userEnforce` 守卫**之前** —— 于是**匿名请求也能让服务端解析 40MB**。
 * 这是我为了修 413 时引入的新问题：把「功能可用」换成了「可被匿名打内存」。
 *
 * 修复：在每条大 body 路由上，**先挂一个只检查 Authorization 的轻量守卫**，再挂大 parser。
 *
 * 实测（dist :3149，body 12MB）：
 *   匿名 /api/interpret → **401 / 133ms**（不解析大 body）
 *   匿名 /api/diagnose  → **401 / 40ms**
 *   登录 /api/diagnose  → 500（我传的假 report 缺字段）→ 说明 **40MB 限制仍生效**（不是 413）
 */
const root = resolve(__dirname, '../..');
const src = readFileSync(resolve(root, 'server.ts'), 'utf8');

describe('B3550 大 body 前置鉴权', () => {
  it('锁1：每条 40MB 路由都有「先 401 守卫」且顺序在 parser 之前', () => {
    const listIdx = src.indexOf('const REPORT_BODY_ROUTES = [');
    expect(listIdx).toBeGreaterThan(-1);
    // 守卫在循环内、parser 之前。
    // B4026：不再用固定 1400 字符窗口 —— 上下文中间件被上移到这个位置后，窗口里就找不到循环体了（假红）。
    // 改为按**结构**取片段：`for (const route of REPORT_BODY_ROUTES)` → 第一个 `40mb` parser。
    const loopStart = src.indexOf('for (const route of REPORT_BODY_ROUTES)');
    expect(loopStart).toBeGreaterThan(listIdx);
    const parserAt = src.indexOf('express.json({ limit: "40mb" })', loopStart);
    expect(parserAt).toBeGreaterThan(loopStart);
    const loop = src.slice(loopStart, parserAt + 40);
    const guardIdx = loop.indexOf('if (!header?.startsWith("Bearer "))');
    const parserIdx = loop.indexOf('express.json({ limit: "40mb" })');
    expect(guardIdx).toBeGreaterThan(-1);
    expect(parserIdx).toBeGreaterThan(guardIdx);
    expect(loop).toContain('大体积请求需鉴权');
  });

  it('锁2：roundtable（20MB）同样先鉴权再解析', () => {
    const idx = src.indexOf('app.use("/api/roundtable", (req: express.Request');
    expect(idx).toBeGreaterThan(-1);
    const seg = src.slice(idx, idx + 600);
    expect(seg).toContain('大体积请求需鉴权');
    const parserIdx = src.indexOf('app.use("/api/roundtable", express.json({ limit: "20mb" }))');
    expect(parserIdx).toBeGreaterThan(idx);
  });

  it('锁3：这些前置守卫必须仍在全局 10MB parser 之前（否则 10MB 先拒，40MB 永不生效）', () => {
    const guardIdx = src.indexOf('const REPORT_BODY_ROUTES = [');
    const globalParserIdx = src.indexOf('app.use(express.json({ limit: "10mb" }))');
    expect(guardIdx).toBeGreaterThan(-1);
    expect(globalParserIdx).toBeGreaterThan(guardIdx);
  });
});
