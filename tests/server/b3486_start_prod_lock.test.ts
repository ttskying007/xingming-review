import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * B3486 — 一键生产模式启动锁（台账 862）
 *
 * 线上实测（2026-10-22，https://xm365.top/）：仍在跑 `npm run dev`——
 *   · HTML 里是 `/@vite/client` + `/src/main.tsx?t=...`，首页 TTFB **2.1–4.1s**；
 *   · 生产构建有 dev-only `noindex,nofollow` → 公开域名被搜索引擎屏蔽（推广无效）；
 *   · dev 暴露 `@fs/D:/...`，HMR 走 ws:// 在 HTTPS 页被拦。
 * 手工切生产要记 NODE_ENV/APP_URL/PORT 三项，容易漏 → `npm run start:prod` 一次搞定。
 * 实跑验证：`PORT=3106 node scripts/start_prod.mjs` → 新鲜度闸门通过、服务就绪、
 *   `/` **TTFB 0.117s**、无 `@vite/client`、`robots=index,follow`、hash 资源。
 */

const root = resolve(__dirname, '../..');
const read = (p: string) => readFileSync(resolve(root, p), 'utf8');

describe('B3486 生产模式一键启动', () => {
  it('锁1：脚本存在，且 package.json 暴露 start:prod', () => {
    expect(existsSync(resolve(root, 'scripts/start_prod.mjs'))).toBe(true);
    const pkg = JSON.parse(read('package.json'));
    expect(pkg.scripts['start:prod']).toBe('node scripts/start_prod.mjs');
    // 仍保留裸 start（供容器/PM2 直接用）
    expect(pkg.scripts.start).toBe('node dist/server.cjs');
  });

  it('锁2：必须注入 NODE_ENV=production 与 APP_URL（否则 HMR/SEO/Cookie 语义都不对）', () => {
    const s = read('scripts/start_prod.mjs');
    expect(s).toContain("NODE_ENV: 'production'");
    expect(s).toContain("APP_URL");
    expect(s).toContain('xm365.top');
  });

  it('锁3：启动前跑构建新鲜度闸门（陈旧产物拒绝启动），并可用 SKIP_FRESHNESS 显式跳过', () => {
    const s = read('scripts/start_prod.mjs');
    expect(s).toContain('check_build_freshness.mjs');
    expect(s).toContain("SKIP_FRESHNESS !== '1'");
    // B3613：拒绝语义细化——端口上有进程才拒绝（站点已下线则警告后启动），锁「能力」不锁字面
    expect(s).toContain('拒绝动手');
    expect(s).toContain('没有进程在监听');
    // 产物缺失时给出 build 指引
    expect(s).toContain('npm run build');
    // worker 产物也要在
    expect(s).toContain('dist/engine_worker.cjs');
  });

  it('锁4：端口占用时给可执行指引（而不是 EADDRINUSE 堆栈）', () => {
    const s = read('scripts/start_prod.mjs');
    expect(s).toContain('EADDRINUSE');
    expect(s).toContain('PORT=8080 npm run start:prod');
  });

  it('锁5：dev 侧补 warmup 预热入口（线上首访 TTFB 2.1–4.1s 的 dev 侧改善）', () => {
    const cfg = read('vite.config.ts');
    expect(cfg).toMatch(/warmup:\s*\{/);
    expect(cfg).toContain("clientFiles: ['./src/main.tsx']");
  });
});
