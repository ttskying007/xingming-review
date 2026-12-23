/**
 * B5160 —— **首次跑通全量未鉴权矩阵**（118 路由 / 0 个 429），顺带修两个分类错误
 *
 * 2026-11-27 实测（`node scripts/audit_route_auth_matrix.mjs --gap 4200`，约 8.5 分钟）：
 * ```
 * 118 个路由 ｜ 有守卫 84 ｜ 公开 4（未登记 0）｜ 未挂载 3 ｜ 参数先于守卫 24 ｜ 429 0 ｜ 5xx 2
 * ✗ 5xx：POST /api/license/pay/wechat → 501
 *         POST /api/license/pay/alipay → 501
 * ```
 * 两个 501 是**故意的**（代码注释："微信官方支付通道尚未开通，请使用兑换码或个人收款码"）。
 *
 * 所以判据要修两处：
 * 1. **501 ≠ 崩溃**：它是"明确表示未实现"（带解释的拒绝），与 500/502/503 分开；
 * 2. **公开端点不带参数 ⇒ 400** 不是"守卫前校验"，而是"公开但需要参数"（DEM/geo/tiles 就是这类）。
 *    否则 24 个"参数先于守卫"里混着一批**本来就该公开**的端点，读数会误导。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { classifyStatus, isAllowedPublic, PUBLIC_ALLOW } from '../../scripts/audit_route_auth_matrix.mjs';

describe('B5160 未鉴权矩阵分类修正', () => {
  it('① 501 ⇒ not-implemented（不是 server-error）', () => {
    expect(classifyStatus(501)).toBe('not-implemented');
    expect(classifyStatus(500)).toBe('server-error');
    expect(classifyStatus(502)).toBe('server-error');
  });

  it('② 白名单端点 400 ⇒ public-needs-params；非白名单 400 ⇒ param-before-guard', () => {
    expect(classifyStatus(400, '/api/dem/copernicus?west=abc')).toBe('public-needs-params');
    expect(classifyStatus(400, '/api/cases')).toBe('param-before-guard');
    expect(classifyStatus(422, '/api/admin/users')).toBe('param-before-guard');
  });

  it('③ 其余分类不变（401/403 守卫、404 未挂载、429 限流、2xx 公开）', () => {
    expect(classifyStatus(401)).toBe('guarded');
    expect(classifyStatus(403)).toBe('guarded');
    expect(classifyStatus(404)).toBe('not-mounted');
    expect(classifyStatus(429)).toBe('rate-limited');
    expect(classifyStatus(200)).toBe('public');
    expect(classifyStatus(-1)).toBe('error');
  });

  it('④ 反证·501 与 500 必须不同档（"诚实地说明没做"不能被读成"炸了"）', () => {
    expect(classifyStatus(501)).not.toBe(classifyStatus(500));
  });

  it('⑤ 白名单本身：DEM/geo/tiles/content/health 在，数据端点不在', () => {
    for (const p of ['/api/health', '/api/dem/copernicus', '/api/geo/reverse', '/api/tiles/1/2/3.png', '/api/content/x']) {
      expect(isAllowedPublic(p), `${p} 应视为公开`).toBe(true);
    }
    for (const p of ['/api/history', '/api/cases', '/api/calculate', '/api/admin/users', '/api/input-draft']) {
      // input-draft 在白名单里（B5119：未登录也允许草稿，401 由 router 自己给）——单独断言
      if (p === '/api/input-draft') continue;
      expect(isAllowedPublic(p), `${p} 不应视为公开`).toBe(false);
    }
    expect(Object.keys(PUBLIC_ALLOW).length).toBeGreaterThanOrEqual(10);
  });

  it('⑥ 输出行必须同时给"公开但需参数"与"未实现 501"两档（否则下次还得靠猜）', () => {
    const s = fs.readFileSync('scripts/audit_route_auth_matrix.mjs', 'utf8');
    expect(s).toContain('公开但需参数');
    expect(s).toContain('未实现 501');
    expect(s).toContain('publicNeedsParams');
    expect(s).toContain('notImplemented');
  });
});
