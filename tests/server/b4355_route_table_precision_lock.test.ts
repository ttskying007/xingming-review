/**
 * B4355 —— 路由表精度闸门 + `:id` 参数路由编译 bug
 *
 * 两个来源：
 *  ① **B4354 的复发防护**：`app.all('/api/*')`（404 处理器）一旦被当成路由证据，整张表失去鉴别力
 *     （外部扫描的 `/api/config` 被报成"本应用路由 4xx，看是否未登录"）。现在有机器判据：
 *     未知路径 **0 命中** + 抽样真实路由 **0 漏命中** + 表规模 ≥100。
 *  ② **闸门第一次跑就抓到真 bug**：`compileRouteLiteral` 里 `body.split('/:').join('/[^/]+')` **只换掉前缀、
 *     残留参数名** ⇒ `/api/history/:id` 编译成 `[^/]+id`（只匹配 "…abcid"）⇒
 *     **所有参数路由从未命中过真实路径**（它们的 4xx 会被误报成"未登记路径"）。
 *
 * 另：`buildAppRouteMatchers` 抽到 `scripts/lib/app_routes.mjs`（**无副作用**，可直接 import）——
 * 修复"复制一份正则"的根因（B4348/B4354 两次 bug 都源于复制）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  buildAppRouteMatchers,
  compileRouteLiteral,
  routeMatches,
} from '../../scripts/lib/app_routes.mjs';

const SCRIPT = 'scripts/audit_route_table_precision.mjs';

const runGate = (env: Record<string, string> = {}) => {
  try {
    const out = execFileSync(process.execPath, [SCRIPT, '--gate'], { encoding: 'utf8', env: { ...process.env, ...env } });
    return { code: 0, out };
  } catch (e: any) {
    return { code: e.status ?? 1, out: String(e.stdout ?? '') + String(e.stderr ?? '') };
  }
};

describe('B4355 路由表精度', () => {
  it('① 参数路由编译正确（`:id` 必须匹配实例；旧写法残留 `id` 导致永不命中）', () => {
    const re = compileRouteLiteral('/api/history/:id');
    expect(re.test('/api/history/abc123')).toBe(true);
    expect(re.test('/api/history/a-b_c.1')).toBe(true);
    expect(re.test('/api/history')).toBe(false);
    expect(re.test('/api/history/x/y')).toBe(false);
    // 旧 bug 的表现：只匹配以参数名结尾的路径
    expect(re.test('/api/history/myid')).toBe(true);   // 这是合法实例，不是特例
    const src = fs.readFileSync('scripts/lib/app_routes.mjs', 'utf8');
    expect(src).not.toContain("body.split('/:').join('/[^/]+')");
  });

  it('② 清仓行为：未知路径 0 命中，抽样真实路由 0 漏命中，表 ≥100', () => {
    const r = runGate();
    expect(r.code).toBe(0);
    expect(r.out).toMatch(/未知路径误命中 0/);
    expect(r.out).toMatch(/抽样漏命中 0/);
    const m = /路由表 (\d+) 条/.exec(r.out);
    expect(Number(m?.[1] ?? 0)).toBeGreaterThanOrEqual(100);
  });

  it('③ 反证：fixture 里放 catch-all + 一条真路由 ⇒ 通配被跳过、未知路径不命中', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'b4355-'));
    try {
      fs.writeFileSync(path.join(root, 'server.ts'), [
        "app.get('/api/health', h);",
        "app.all('/api/*', notFound);",
      ].join('\n'), 'utf8');
      fs.mkdirSync(path.join(root, 'server', 'routes'), { recursive: true });
      const mats = buildAppRouteMatchers({ root });
      expect(mats.skipped).toBe(1);                       // catch-all 被跳过
      expect(mats.length).toBe(1);
      expect(mats.some((m: any) => m.re.test('/api/config'))).toBe(false);   // 未知路径不许命中
      expect(mats.some((m: any) => m.re.test('/api/health'))).toBe(true);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  it('④ 反证：闸门会红（把表规模下限抬高到不可能满足 ⇒ exit 1）', () => {
    // 用 fixture 指向"空仓库"：路由表为空 ⇒ 规模 <100 且抽样全漏 ⇒ 必须红
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'b4355b-'));
    try {
      fs.writeFileSync(path.join(root, 'server.ts'), '// 空\n', 'utf8');
      const r = runGate({ LWS_ROOT: root });
      expect(r.code).toBe(1);
      expect(r.out).toMatch(/漏命中|精度不达标/);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  it('⑤ `routeMatches` 前缀语义仍是 B4353 的约定（客户端拼 URL 用）', () => {
    expect(routeMatches('/api/tiles/terrarium', '/api/tiles/terrarium/:z/:x/:y.png')).toBe(true);
    expect(routeMatches('/api/a/b/c', '/api/a/b')).toBe(false);
  });
});
