/**
 * B4348 —— 三个同源缺陷（都让"日志结论"说谎），一次收口：
 *
 * ① **路由表少认 84 条自家路由**：`buildAppRouteMatchers` 的正则写的是 `(?:app|router)`，
 *    而本仓实际写法是 `authRouter.post('/api/auth/session')`、`licenseRouter.post(...)` …
 *    ⇒ 34 条（实测 old=34 / new=118）。于是这些路由一旦 4xx 就被报成"清单外路径"，
 *    提示人去补 `SCANNER_PATH`（方向性误导，B4099/B4307 同族）。
 *
 * ② **对"写路由"发 GET 的外部探测被算成真实用户 404**：2026-11-12 外部 IP `174.138.10.15`
 *    用浏览器 UA、无 referer，对 `/api/auth/session|redeem|register|login|claim-device|verify/send`、
 *    `/api/audit/fallbacks` 发 GET，全部 404（只接受 POST）。真实浏览器不会这样 ⇒ 按扫描器计。
 *    判据用**我们自己的路由表**（方法不匹配），不硬编码路径；反证：同路径 POST 仍算真实。
 *
 * ③ **自检探针污染观测**：`probe_b3709` 的 `PROBE_SELFTEST` 拿 `POST /api/health` 当"注定失败"的样本
 *    （health 只有 GET）⇒ 每次跑锁都在日志里留 `POST /api/health 404`，读起来像"健康端点坏了"。
 *    改成自解释路径 `/api/__selftest_should_404`，并在日志窗里归为探针。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const SCRIPT = 'scripts/log_window_summary.mjs';
const SRC = fs.readFileSync(SCRIPT, 'utf8');
const PROBE = fs.readFileSync('scripts/probe_b3709_post_endpoints_sweep.mjs', 'utf8');

const runJsonDay = (...args: string[]) => {
  const out = execFileSync(process.execPath, [SCRIPT, ...args, '--json'], {
    encoding: 'utf8', maxBuffer: 32 * 1024 * 1024,
  });
  return JSON.parse(out).days?.[0] ?? {};
};

describe('B4348 路由表/方法不匹配/探针路径', () => {
  it('① 行为：`xxxRouter.post(...)` 也算路由（旧正则只认 app|router）', async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'b4348-'));
    try {
      fs.writeFileSync(path.join(root, 'server.ts'), "app.get('/api/health', (q,s)=>s.end());\n", 'utf8');
      const dir = path.join(root, 'server', 'routes');
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'auth.ts'),
        "authRouter.post('/api/auth/session', h);\nlicenseRouter.post('/api/license/claim', h);\n", 'utf8');

      const mod = await import('../../scripts/log_window_summary.mjs');
      const mats = mod.buildAppRouteMatchers({ root });
      const hit = (m: string, p: string) => mats.some((x: any) => x.method === m && x.re.test(p));
      expect(hit('GET', '/api/health')).toBe(true);
      expect(hit('POST', '/api/auth/session')).toBe(true);      // ← 旧实现在这里是 false
      expect(hit('POST', '/api/license/claim')).toBe(true);
      // 反证：方法不同就是不匹配（这正是"对写路由发 GET"的判据基础）
      expect(hit('GET', '/api/auth/session')).toBe(false);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  it('② 真数据：路由表规模 ≥100，且 /api/auth/* 不再出现在「未登记路径」', () => {
    const d = runJsonDay('20261112', '20261112');
    expect(d.appRouteTableSize).toBeGreaterThanOrEqual(100);   // 实测 132（修前 34）
    const foreign = (d.unregisteredTop ?? []).map(([k]: [string, number]) => k);
    for (const k of foreign) expect(k).not.toMatch(/\/api\/auth\//);
  });

  it('③ 真数据：写路由的 GET 探测计入扫描器（真实 404 桶里不该有它们）', () => {
    const d = runJsonDay('20261112', '20261112');
    const real404 = (d.realRows ?? [])
      .filter((r: any) => r.status === 404)
      .map((r: any) => String(r.path));
    expect(real404.some((p: string) => /^GET \/api\/auth\//.test(p))).toBe(false);
    expect(real404.some((p: string) => /^GET \/api\/audit\/fallbacks$/.test(p))).toBe(false);
    expect(d.scannerRequests).toBeGreaterThanOrEqual(20);
  });

  it('④ 反证：浏览器真实请求仍留在真实桶（聚簇判据不许把自家流量一起扫掉）', () => {
    const d = runJsonDay('20261112', '20261112');
    const paths = (d.realRows ?? []).map((r: any) => String(r.path));
    // 12 号真实桶的主体是自家前端调用（带 referer / 方法匹配 / 2xx 为主）
    expect(paths).toContain('POST /api/dem/elevation');
    expect(paths).toContain('GET /api/auth/status');
    expect(d.realRequests).toBeGreaterThan(100);
  });

  it('⑤ 自检探针改用自解释路径，且该路径在日志窗里归为探针', () => {
    expect(PROBE).toContain('/api/__selftest_should_404');
    expect(PROBE).not.toMatch(/path:\s*'\/api\/health'/);
    expect(SRC).toContain('__selftest');              // 归探针的判据真的在
  });

  it('⑥ 探测簇：外部 IP 的 GET×多路径×无 referer×全 4xx 归扫描器，并打印出来', () => {
    const d = runJsonDay('20261112', '20261112');
    const cl = d.scannerIpClusters ?? [];
    expect(cl.length).toBeGreaterThanOrEqual(1);
    expect(cl.some((c: any) => c.ip === '174.138.10.15' && c.paths.length >= 3)).toBe(true);
    // 真实错误里不该再有它的 400
    const errs = (d.errorTop ?? []).map(([k]: [string, number]) => k);
    expect(errs.some((k: string) => k.includes('/api/license/pay/orders'))).toBe(false);
  });

  it('⑦ 反证：回环不聚类（真实用户经本机反代进来也是 127.0.0.1）、带 referer 的不聚类', async () => {
    const src = fs.readFileSync(SCRIPT, 'utf8');
    expect(src).toContain("127.0.0.1', '::1'");
    expect(src).toMatch(/if \(r\?\.referer\) continue;/);
    // 11 号仍有 127.0.0.1 的真实行（未被簇吞掉）：真实请求数 > 0 且没有以 127.0.0.1 命名的簇
    const d = runJsonDay('20261111', '20261111');
    expect(d.realRequests).toBeGreaterThan(0);
    expect((d.scannerIpClusters ?? []).some((c: any) => /^127\.|^::1$/.test(c.ip))).toBe(false);
  });
});
