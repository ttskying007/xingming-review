/**
 * B5577 —— **未知 `/api/*` 的状态码：注释说"一律 404"，运行时不一定是 404**
 *
 * 由来（B5577 日志窗分析）：14 天窗口（12-01…12-08）里**非探针**请求只有 101 条，
 * 4xx **20 条全部**是扫描器打**不存在的 API 路径**（`/api/v2/talk/list`、`/api/banners.php`、
 * `/api/nav_categories.php`…），拿到的是 **401「请先登录」** 而不是 404。
 * 这不是新 bug：B2653 早就把这条口径钉死了（`/api/health` 要注册在守卫之前，正是因为它曾 401×4）。
 * 真问题是 `server.ts` 里 B423 的注释写着"**API 未匹配路径一律 404 JSON**"——
 * 与运行时分叉：userEnforce 开启时，**非白名单前缀**的未知路径在守卫处就先 401，
 * 根本走不到 B423 的兜底。两者都是 JSON，都**不会**落到 SPA fallback（B423 真正的不变量）。
 *
 * 本锁钉三件事：
 *   ① 注释不再无条件承诺"一律 404"，且写清两条分支与 B2653 的关系；
 *   ② 静态顺序：userEnforce 守卫注册在 `/api/*` 兜底**之前**（所以守卫先应答）；
 *   ③ 白名单前缀集合与守卫里的表达式一致（白名单下的未知路径才归 404 兜底）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('server.ts', 'utf8');

/** 守卫里放行的白名单前缀（B5577 注释与代码必须一致）。 */
const WHITELIST = [
  '/api/auth',
  '/api/admin',
  '/api/license',
  '/api/geo',
  '/api/dem',
  '/api/tiles',
  '/api/knowledge',
  '/api/map-source',
  '/api/telemetry',
  '/api/audit',
  '/api/content',
];

describe('B5577 未知 /api/* 的状态码口径', () => {
  it('① 注释不再写"一律 404"，且写明 userEnforce 开/关两条分支', () => {
    expect(SRC).toContain('B5577');
    // 旧的无条件承诺必须消失（保留 B423 的"不许 200 HTML"不变量）
    expect(SRC).not.toContain('API 未匹配路径一律 404 JSON');
    expect(SRC).toContain('userEnforce');
    expect(SRC).toContain('不许落到 SPA fallback');
    expect(SRC).toContain('B2653');
  });

  it('② 顺序：守卫注册在 `/api/*` 兜底之前（所以非白名单未知路径先 401）', () => {
    const guardIdx = SRC.indexOf('if (!isUserEnforceEnabled()) return next();');
    const fallbackIdx = SRC.indexOf("app.all('/api/*'");
    expect(guardIdx).toBeGreaterThan(-1);
    expect(fallbackIdx).toBeGreaterThan(-1);
    expect(guardIdx).toBeLessThan(fallbackIdx);
    // 兜底仍必须在 SPA fallback（`app.get("*")`）之前（否则 200 HTML 老毛病会回来）
    const spaIdx = SRC.indexOf('app.get("*", (req, res) => {');
    expect(spaIdx).toBeGreaterThan(-1);
    expect(fallbackIdx).toBeLessThan(spaIdx);
  });

  it('③ 守卫白名单 = 注释里列的那 11 个前缀（多一个/少一个都要改两处）', () => {
    const start = SRC.indexOf('if (!isUserEnforceEnabled()) return next();');
    const end = SRC.indexOf('const header = req.headers.authorization;', start);
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const block = SRC.slice(start, end);
    const listed = [...block.matchAll(/'(\/api\/[a-z-]+)'/g)].map((m) => m[1]);
    expect(new Set(listed)).toEqual(new Set(WHITELIST));
    // 注释同步：每一个前缀都要在 B5577 注释里出现（读者不用翻代码）
    const note = SRC.slice(SRC.indexOf('**B5577'), SRC.indexOf("app.all('/api/*'"));
    for (const p of WHITELIST) {
      expect(note, `注释里缺 ${p}`).toContain(p.replace('/api/', ''));
    }
  });
});
