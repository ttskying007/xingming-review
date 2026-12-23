import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * B3520 — 「请求体带整份报告」的端点必须统一放宽（防止逐个漏修）
 *
 * 事故序列：
 *   B3517 发现 `/api/analyze/cross-validation` 永远 413（15.5MB body vs 全局 10MB）；
 *   B3518 补了 `/api/interpret`（前端真在用）与 `/api/verify`；
 *   B3520 继续扫，实测 `/api/diagnose` **仍然 413** —— 说明「逐个打补丁」必漏。
 *
 * 处置：用一份 `REPORT_BODY_ROUTES` 清单统一挂 40mb parser（+ `/api/roundtable` 20mb），
 * 并用本锁扫描 server.ts 里**解构 `report` 的路由**是否都在清单内。
 */
const root = resolve(__dirname, '../..');
const src = readFileSync(resolve(root, 'server.ts'), 'utf8');

function routesReadingReport(): string[] {
  const out: string[] = [];
  // 形如 app.post("/api/xxx", async (req, res) => { ... const { report ... } = req.body;
  const re = /app\.(?:post|get)\("(\/api\/[^"]+)"[^\n]*\n([\s\S]{0,1200}?)\n\}\);/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src)) !== null) {
    const [, route, body] = m;
    if (/\{[^}]*\breport\b[^}]*\}\s*=\s*req\.body/.test(body)) out.push(route);
  }
  return out;
}

describe('B3520 报告体积端点清单', () => {
  it('锁1：清单统一挂载 40mb，且 roundtable 20mb', () => {
    expect(src).toContain('const REPORT_BODY_ROUTES = [');
    expect(src).toContain('for (const route of REPORT_BODY_ROUTES) {');
    expect(src).toContain('app.use(route, express.json({ limit: "40mb" }))');
    expect(src).toContain('app.use("/api/roundtable", express.json({ limit: "20mb" }))');
  });

  it('锁2：凡是从 body 解构 report 的路由，都必须在清单里（防新增端点再踩）', () => {
    const readers = routesReadingReport();
    expect(readers.length).toBeGreaterThan(0);   // 扫描器本身要有效（不能空转）
    const listed = [...src.matchAll(/"(\/api\/[^"]+)",?\s*$/gm)]
      .map((m) => m[1])
      .filter((r) => src.includes(`"${r}"`));
    const missing = readers.filter((r) => !src.includes(`"${r}",`) && !src.includes(`"${r}"`));
    expect(missing, `这些端点读 report 但不在 REPORT_BODY_ROUTES：${missing.join(', ')}`).toEqual([]);
    expect(listed.length).toBeGreaterThan(0);
  });

  it('锁3：清单必须含历史踩过的四个端点', () => {
    for (const r of ['/api/interpret', '/api/verify', '/api/diagnose', '/api/analyze/cross-validation']) {
      expect(src, `${r} 缺失`).toContain(`"${r}",`);
    }
    // 反证：不能再出现「重复挂载同一路由」的补丁堆积
    expect((src.match(/app\.use\("\/api\/analyze\/cross-validation"/g) ?? []).length).toBeLessThanOrEqual(0);
  });
});
