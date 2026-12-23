/**
 * B4024 — **跨文件同 (method, path) 重复注册** 审计（死代码陷阱）
 *
 * 起因（B4023 / B4024）：`/api/content/:key` 与 `/api/geo/reverse`+`/api/geo/geocode` 都各有两个处理者
 * （`server.ts` 或 `tile_proxy.ts` 里那份**永不命中**）。B3637 那批「无 key 不调 / 2.5s 预算 / 404 带 reason」
 * 就写在了 `tile_proxy.ts` 的死代码里 —— 线上一直没有生效。
 *
 * 本锁确保：
 * ① 闸门当前通过（0 组违规）；
 * ② 闸门**真能抓**（反证：注入两个同路径文件 ⇒ exit 1）；
 * ③ 判据**不误伤中间件链**（`app.use` / `app.put(path, RATE_LIMITS.history)` 不计）；
 * ④ 已知的两处死代码确实被删了（防止回加）。
 */
import { describe, it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const SCRIPT = 'scripts/audit_route_duplicates.mjs';
const FIXTURE_DIR = path.join('tests/fixtures', '_audit_b4024');
const OUT = path.join(FIXTURE_DIR, 'route_dups.json');

/**
 * 反证夹具**运行时创建**（B3869 惯例：不往被测树里丢长期文件；`tests/fixtures/_audit_*` 已被 .gitignore，
 * 预置文件在别的环境里不存在会直接红）。
 */
function ensureDrillFixtures(): { a: string; b: string } {
  fs.mkdirSync(FIXTURE_DIR, { recursive: true });
  const a = path.join(FIXTURE_DIR, 'dup_route_sample.ts');
  const b = path.join(FIXTURE_DIR, 'conflicting.ts');
  const NL = String.fromCharCode(10);
  const body = (fn: string, n: string) =>
    ["export const " + fn + " = (app: any) => {",
      "  app.get('/api/_tmp_b4024_probe', (_q: any, s: any) => s.json(" + n + "));",
      "};", ""].join(NL);
  fs.writeFileSync(a, body('r', '1'), 'utf8');
  fs.writeFileSync(b, body('r2', '2'), 'utf8');
  return { a, b };
}

function run(extra?: string): { code: number; json?: any } {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  const r = spawnSync(process.execPath, [SCRIPT, '--json'], {
    env: { ...process.env, ROUTE_DUP_OUT: OUT, ...(extra ? { ROUTE_DUP_EXTRA: extra } : {}) },
    encoding: 'utf8',
  });
  const g = spawnSync(process.execPath, [SCRIPT, '--gate'], {
    env: { ...process.env, ROUTE_DUP_OUT: OUT, ...(extra ? { ROUTE_DUP_EXTRA: extra } : {}) },
    encoding: 'utf8',
  });
  let json: any = null;
  try { json = JSON.parse(fs.readFileSync(OUT, 'utf8')); } catch { /* ignore */ }
  return { code: g.status ?? 1, json };
}

describe('B4024 路由重复审计', () => {
  it('锁1（闸门当前通过）：0 组跨文件重复 handler', () => {
    const { code, json } = run();
    expect(code).toBe(0);
    expect(json?.duplicateCount).toBe(0);
    // 扫描面不为空（防判据失效把一切都过滤掉）
    expect(json?.registrations).toBeGreaterThan(80);
    expect(json?.filesScanned).toBeGreaterThan(10);
  });

  it('锁2（反证）：注入两个同路径文件 ⇒ exit 1 且列出该路径', () => {
    const { a, b } = ensureDrillFixtures();
    const extra = [a, b].join(',');
    const { code, json } = run(extra);
    expect(code).toBe(1);
    expect(json?.duplicateCount).toBeGreaterThanOrEqual(1);
    expect(json?.duplicates?.[0]?.key).toBe('GET /api/_tmp_b4024_probe');
  });

  it('锁3（判据不误伤中间件）：server.ts 的 use 链与 RATE_LIMITS 中间件都不在违规里', () => {
    const { json } = run();
    const keys = (json?.duplicates ?? []).map((d: { key: string }) => d.key);
    expect(keys.some((k: string) => k.startsWith('USE '))).toBe(false);
    expect(keys).not.toContain('PUT /api/history');
    expect(keys).not.toContain('GET /api/history');
  });

  it('锁4（死代码确已删除）：tile_proxy 不再注册 geo 端点；server.ts 不再注册 content 端点', () => {
    const tile = fs.readFileSync('server/routes/tile_proxy.ts', 'utf8');
    const server = fs.readFileSync('server.ts', 'utf8');
    expect(tile).not.toContain("tileProxyRouter.get('/api/geo/reverse'");
    expect(tile).not.toContain("tileProxyRouter.get('/api/geo/geocode'");
    expect(tile).toContain('B4024');
    expect(server).not.toContain("app.get('/api/content/:key'");
  });

  it('锁5：npm 入口存在（名字能自解释，B3892）', () => {
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
    expect(pkg.scripts['audit:route-dups']).toContain('audit_route_duplicates.mjs');
    expect(pkg.scripts['audit:route-dups:gate']).toContain('--gate');
  });
});
