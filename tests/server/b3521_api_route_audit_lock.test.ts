import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * B3521 — 前端 /api 调用点 vs 服务端路由 静态对账
 *
 * 动机：今晚连续修了 5 个「看起来存在、实际不可用」的端点（冻站 / 永远 413 / 只对 429 故障转移），
 * 全是运行时才暴露。于是做一次静态对账：前端 `fetch('/api/…')` 的每个路径，服务端是否真的注册了
 * （含 `/api/content/:key` 参数路由、`app.use('/api/admin', …)` 挂载前缀）。
 *
 * 实测：客户端 61 条 / 服务端 124 条路由 → **unmatched = []**（0 条死调用）。
 * 复跑：`node scripts/audit_client_api_routes.mjs`
 */
const root = resolve(__dirname, '../..');
const EVIDENCE = resolve(root, 'docs/evidence/_tmp_b3521_api_route_audit.json');

describe('B3521 /api 路由对账', () => {
  it('锁1：对账脚本在库', () => {
    expect(existsSync(resolve(root, 'scripts/audit_client_api_routes.mjs'))).toBe(true);
    const s = readFileSync(resolve(root, 'scripts/audit_client_api_routes.mjs'), 'utf8');
    // 必须处理参数路由与挂载前缀，否则会像第一版那样误报 /api/content/announcement
    expect(s).toContain("replace(/:[A-Za-z0-9_]+/g, ':p')");
    expect(s).toContain('mountPrefixes');
  });

  it('锁2：证据在案且 unmatched 为空（没有「点了必然 404」的死调用）', () => {
    expect(existsSync(EVIDENCE)).toBe(true);
    const j = JSON.parse(readFileSync(EVIDENCE, 'utf8'));
    expect(j.ok).toBe(true);
    expect(j.unmatched).toEqual([]);
    expect(j.clientPaths).toBeGreaterThan(40);   // 扫描器有效，不空转
    expect(j.serverRoutes).toBeGreaterThan(80);
  });
});
