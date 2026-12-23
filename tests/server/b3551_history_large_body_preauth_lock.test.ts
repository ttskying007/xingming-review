import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * B3551 — `/api/history`（80MB parser）同样必须「先鉴权再解析」
 *
 * 这是 B3550 建立的通用规则的一次外延：**放宽 body 上限 = 放大了「谁能把大 body 塞进内存」**。
 * 该路由的 80MB parser 挂在全局 10MB parser 之前（必要，否则先被 10MB 拒），因此也跑在登录守卫之前 ——
 * 匿名请求即可让服务端解析 80MB。B3550 修了灵活添加的 4 条路由，本批把既有的 history 也补上。
 *
 * 实测（dist :3151，15MB body）：
 *   匿名 PUT /api/history → **401 / 92ms**（不解析大 body）
 *   登录 PUT /api/history → **200 / 6785ms**（80MB 仍生效，且行被正常写入）
 */
const root = resolve(__dirname, '../..');
const src = readFileSync(resolve(root, 'server.ts'), 'utf8');

describe('B3551 history 大 body 前置鉴权', () => {
  it('锁1：80MB parser 之前存在 Authorization 守卫', () => {
    const parserIdx = src.indexOf('app.use("/api/history", express.json({ limit: "80mb" }))');
    expect(parserIdx).toBeGreaterThan(-1);
    const before = src.slice(Math.max(0, parserIdx - 700), parserIdx);
    expect(before).toContain('大体积请求需鉴权');
    expect(before).toContain('req.headers.authorization');
    // 守卫必须紧邻 parser 之前（同一挂载段内）
    expect(before).toContain('app.use("/api/history", (req: express.Request');
  });

  it('锁2：history 的 80MB 仍大于全局 10MB（放宽本身没被误删）', () => {
    expect(src).toContain('limit: "80mb"');
    expect(src).toContain('limit: "10mb"');
  });
});
