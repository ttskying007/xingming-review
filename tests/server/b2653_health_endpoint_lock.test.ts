import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * B2653 — /api/health 免鉴权健康检查端点锁
 *
 * 事故/缺口实录（2026-10-09 user_activity 日志扫描，台账 518）：
 *   GET /api/health 401×4（08:14/13:57 等跨全天分布，来源为本地 127.0.0.1 运维探活）——
 *   ①/api/health 路由从未定义（全库零实现），探活永远失败；
 *   ②license.userEnforce 开启时守卫对未知 /api/* 路径先于 404 返回 401「请先登录」，
 *     监控侧误判「鉴权失败」而非「服务健康」，健康检查语义完全失效。
 *   修复：新增 GET /api/health（{ok:true, uptime, ts}），注册点置于 userEnforce 守卫与
 *   activityLogMiddleware 之前——Express 先注册先命中故天然免鉴权，且探活不入行为统计。
 */

const read = (p: string): string => readFileSync(join(__dirname, '../..', p), 'utf-8');

describe('B2653 /api/health 免鉴权健康检查锁', () => {
  it('锁1：server.ts 定义 GET /api/health（返回 ok/uptime/ts，B2653 注释锚）', () => {
    const src = read('server.ts');
    expect(src).toContain('B2653');
    // B3597：health 变 async（要 await 取磁盘余量）→ 正则允许可选 async
    expect(src).toMatch(/app\.get\("\/api\/health",\s*(?:async\s*)?\(_req:\s*express\.Request,\s*res:\s*express\.Response\)/);
    // B3506：health 在 B3504 起增了自证字段（buildId/staleBuild/pid…），
    // 这里只锁「三要素仍在」，不再要求 JSON 恰好闭合（扩展字段由 b3504 锁单独守）。
    expect(src).toContain('ok: true,');
    expect(src).toContain('uptime: Math.round(process.uptime()),');
    expect(src).toContain('ts: Date.now(),');
  });

  it('锁2：health 注册先于 userEnforce 守卫（免鉴权语义——先注册先命中）', () => {
    const src = read('server.ts');
    const healthIdx = src.indexOf('app.get("/api/health"');
    const guardIdx = src.indexOf('isUserEnforceEnabled()) return next()');
    expect(healthIdx).toBeGreaterThan(-1);
    expect(guardIdx).toBeGreaterThan(-1);
    expect(healthIdx).toBeLessThan(guardIdx);
  });

  it('锁3：health 注册先于 activityLogMiddleware（探活不入行为统计，防监控噪音污染采集）', () => {
    const src = read('server.ts');
    const healthIdx = src.indexOf('app.get("/api/health"');
    const logIdx = src.indexOf('app.use(activityLogMiddleware)');
    expect(healthIdx).toBeGreaterThan(-1);
    expect(logIdx).toBeGreaterThan(-1);
    expect(healthIdx).toBeLessThan(logIdx);
  });
});
