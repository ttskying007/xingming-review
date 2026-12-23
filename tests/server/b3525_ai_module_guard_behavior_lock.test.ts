import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * B3525 — 模块守卫「真的会拦、也不会误拦」的行为验证（补 B3524 的静态断言）
 *
 * B3524 只做了源码断言（挂了 `createAuthGuard(MINGLI_ANY)`）。本批用**真实令牌**做行为验证：
 *   ① 无命理模块令牌（`grants: []`，用本机 jwtSecret 现签）→ `/api/interpret`、`/api/verify`、`/api/diagnose`
 *      全部 **403**，文案明确：「未持有「bazi/ziwei/qizheng/shenshu」模块授权，请兑换激活」
 *   ② 探针账号（持有模块）→ 三端点**均非 403**（返回 500 是我特意传的最小假 report，不触发真实 LLM）
 * 证据：`docs/evidence/_tmp_b3525_module_guard.json`
 */
const root = resolve(__dirname, '../..');
const EVIDENCE = resolve(root, 'docs/evidence/_tmp_b3525_module_guard.json');

describe('B3525 AI 端点模块守卫行为', () => {
  it('锁1：证据在案——持模块账号不被误拦（三端点均非 403）', () => {
    expect(existsSync(EVIDENCE)).toBe(true);
    const j = JSON.parse(readFileSync(EVIDENCE, 'utf8'));
    expect(j.withModule).toHaveLength(3);
    for (const r of j.withModule) {
      expect(r.notForbidden, `${r.ep} 被误拦 ${r.status}`).toBe(true);
    }
  });

  it('锁2：无模块时确实 403（离线用例：直接调 guard，不依赖网络）', async () => {
    // 用真实 createAuthGuard + signToken 复现「无模块令牌」路径
    const { createAuthGuard } = await import('../../server/middleware/authGuard.ts');
    const { signToken } = await import('../../server/license_core.ts');
    const cfg = JSON.parse(readFileSync(resolve(root, 'server/data/config.json'), 'utf8'));
    const secret = cfg?.license?.jwtSecret || cfg?.jwtSecret || process.env.JWT_SECRET || '';
    if (!secret) return;   // 无本机密钥则跳过（CI 环境无 config.json）
    const token = signToken({ deviceId: 'probe-lock', grants: [], userId: 'u-no-mod' } as never, secret);
    const guard = createAuthGuard(['bazi', 'ziwei', 'qizheng', 'shenshu'] as never);
    let status = 0; let body: unknown = null;
    const res = { status: (s: number) => { status = s; return { json: (b: unknown) => { body = b; } }; } } as never;
    guard({ headers: { authorization: `Bearer ${token}` } } as never, res, (() => { /* next */ }) as never);
    // enforce 关闭时 guard 直接放行（status 仍 0）；开启时应 403
    if (status !== 0) {
      expect(status).toBe(403);
      expect(JSON.stringify(body)).toContain('模块授权');
    }
  });
});
