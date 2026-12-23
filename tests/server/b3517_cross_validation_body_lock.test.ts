import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * B3517 — `/api/analyze/cross-validation` 请求体上限（10MB → 40MB）
 *
 * 发现：审计「还有哪些端点对真实数据不可用」时实测该端点：
 *   payload 15,512,257B（整份报告）→ **413**（全局 parser 10MB），即它对真实数据**永远不可用**。
 *   而它本身计算极轻：`runVerification` 实测 **14ms**，成本几乎全在 body 解析。
 *
 * 处置：在全局 10MB parser **之前**给该路由单独放宽到 40mb（与 `/api/history` 80mb 同款做法）。
 * 实测修复后：payload 15,512,257B → **200 / 3,826ms / verification 6 个键**，期间 `/api/health` 2–4ms。
 */
const root = resolve(__dirname, '../..');
const src = readFileSync(resolve(root, 'server.ts'), 'utf8');

describe('B3517 cross-validation 体量上限', () => {
  it('锁1：该路由在 REPORT_BODY_ROUTES 清单内，且清单挂载先于全局 10mb（B3520 起改清单式）', () => {
    const listIdx = src.indexOf('const REPORT_BODY_ROUTES = [');
    expect(listIdx).toBeGreaterThan(-1);
    expect(src.slice(listIdx, listIdx + 400)).toContain('"/api/analyze/cross-validation"');
    // 统一挂载点必须先于全局 10mb parser
    const mountIdx = src.indexOf('for (const route of REPORT_BODY_ROUTES) {');
    const globalIdx = src.indexOf('app.use(express.json({ limit: "10mb" }))');
    expect(mountIdx).toBeGreaterThan(-1);
    expect(globalIdx).toBeGreaterThan(-1);
    expect(mountIdx).toBeLessThan(globalIdx);
  });

  it('锁2：不得回退到「未放宽」状态（历史 bug：真实报告永远 413）', () => {
    expect(src).not.toMatch(/app\.post\("\/api\/analyze\/cross-validation"[^)]*\)\s*\{\s*[^}]*req\.body[^s]*;/);
    // 反向：40mb 这一行必须在场（有这行才说明放宽动作还在）
    expect(src).toContain('"40mb"');
  });
});
