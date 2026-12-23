/**
 * B5161 —— **把"未鉴权矩阵"的结果落成可对拍的证据**
 *
 * B5160 修好分类后重跑全量（`--gap 4200`，~8.5 分钟），首次得到干净矩阵：
 * ```
 * 118 个路由 ｜ guarded 84 ｜ public 4 ｜ public-needs-params 24 ｜ not-mounted 3
 *             ｜ not-implemented(501) 2 ｜ 未登记公开 0 ｜ 5xx 0 ｜ 守卫前校验 0 ｜ 429 0
 * 公开的 4 条：/api/auth/status、/api/content/announcement-quad、/api/license/pay/info、/api/health
 * ```
 * 本批把它存成 `docs/evidence/auth_matrix_20261127.json` 并加锁 —— 否则"扫过了没问题"会像
 * B5147 之前那样只留在会话里（下次还得重扫 8.5 分钟）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { PUBLIC_ALLOW, isAllowedPublic } from '../../scripts/audit_route_auth_matrix.mjs';

const FILE = 'docs/evidence/auth_matrix_20261127.json';
const ART = JSON.parse(fs.readFileSync(FILE, 'utf8')) as {
  base: string;
  gapMs: number;
  total: number;
  counts: Record<string, number>;
  publicEndpoints: string[];
  unlisted: string[];
  serverErrors: string[];
  paramBeforeGuard: string[];
};

describe('B5161 未鉴权矩阵证据', () => {
  it('① 测量必须"有效"：429 = 0（被限流时结论不可信，B5155）', () => {
    expect(ART.counts.rateLimited).toBe(0);
    expect(ART.gapMs).toBeGreaterThanOrEqual(4000);   // 低于 4s 必然撞 auth_throttle 的 20 次阈值
  });

  it('② 不变量：未登记公开 0 ｜ 5xx 0 ｜ 守卫前校验 0', () => {
    expect(ART.unlisted).toEqual([]);
    expect(ART.serverErrors).toEqual([]);
    expect(ART.paramBeforeGuard).toEqual([]);
    expect(ART.counts.unlistedPublic).toBe(0);
    expect(ART.counts.serverError).toBe(0);
    expect(ART.counts.paramBeforeGuard).toBe(0);
  });

  /**
   * 衡量方式要**通用**：把 counts 里除 `unlistedPublic`（它是"公开里的子集"，非独立档）之外的
   * 所有分档相加，必须等于 total。这样**以后新增任何一档都会自动被核对**——
   * 首次跑时就是因为漏了 3xx 一档，出现 `117 vs 118`（B5161 现场）。
   */
  it('③ 各档之和 == 总数（新增任何一档都必须被计入）', () => {
    const c = ART.counts;
    const sum = Object.entries(c)
      .filter(([k]) => k !== 'unlistedPublic')
      .reduce((a, [, v]) => a + Number(v ?? 0), 0);
    expect(sum, `分档之和 ${sum} != total ${ART.total}；counts=${JSON.stringify(c)}`).toBe(ART.total);
  });

  it('④ 公开的 4 条都在白名单里（证据与判据一致）', () => {
    expect(ART.publicEndpoints.length).toBe(4);
    for (const u of ART.publicEndpoints) {
      expect(isAllowedPublic(u), `${u} 不在 PUBLIC_ALLOW`).toBe(true);
    }
    // 反证：数据端点绝不在公开清单里
    for (const bad of ['/api/history', '/api/cases', '/api/calculate', '/api/admin/users']) {
      expect(ART.publicEndpoints).not.toContain(bad);
    }
    expect(Object.keys(PUBLIC_ALLOW).length).toBeGreaterThanOrEqual(10);
  });

  it('⑤ 口径：证据里必须写明 base 与 gap（否则"同一个矩阵"无法复现）', () => {
    expect(ART.base).toContain('127.0.0.1');
    expect(ART.gapMs).toBeGreaterThan(0);
    expect(ART.total).toBeGreaterThanOrEqual(100);
  });
});
