/**
 * B4469 —— **测试的绿色不许依赖"探针账号还有授权"**
 *
 * 现场（2026-11-16 全量 `tests/server` 串行跑）：唯一红的是 `b3836`，报 `Unexpected end of JSON input`；
 * 而它 spawn 的 `audit_report_payload.mjs` 输出里写着 `✗ /api/calculate HTTP 403` ——
 * **探针账号的模块授权过期**（同族：B4458 注册 403、B4462 探针 0 请求、B4467 复检 0/5）。
 *
 * 全仓普查：`tests/` 会 spawn 的脚本里有 **47 个**仍写死探针账号登录（`13800002700` / `Probe2757#ok`）
 * ⇒ 某天账号一过期，"测试红"就与"功能回归"无法区分。
 *
 * 处置（最小侵入，不改各脚本的登录逻辑）：`scripts/lib/probe_auth.mjs` 的 `installOfflineProbeAuth()` ——
 * 只拦截 `POST /api/auth/login` **且 body.identifier 就是探针账号** 的请求，回一条离线现签的 `{token,user}`；
 * 其它请求原样透传；`PROBE_FORCE_LOGIN=1` 完全不拦截。
 * 47 个脚本各自加两行（import + 调用）。
 *
 * 判据：
 *  ① 行为：装上之后，探针账号登录被拦截（200 + 可用 token）；**其它账号仍走真实请求**（反证：不能被顺手放行）；
 *  ② `PROBE_FORCE_LOGIN=1` ⇒ 不拦截（真实登录链路仍可验证）；
 *  ③ **棘轮扫描**：`tests/` 引用、且文件里出现 `Probe2757` 的脚本，必须都装了兜底（当前 47 个，下限 40）；
 *  ④ `audit_report_payload.mjs` 改为直接用 `resolveProbeToken`（不再写死密码）。
 */
import { describe, it, expect, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { installOfflineProbeAuth } from '../../scripts/lib/probe_auth.mjs';
import { verifyToken } from '../../server/license_core';

const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true })
  .flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));

/** tests 里出现过的脚本路径（= 会被测试 spawn 的那些） */
function scriptsReferencedByTests(): string[] {
  const files = walk('tests').filter((f) => /\.(ts|tsx)$/.test(f));
  const set = new Set<string>();
  for (const f of files) {
    const t = fs.readFileSync(f, 'utf8');
    for (const m of t.matchAll(/scripts\/[A-Za-z0-9_\-]+\.mjs/g)) set.add(m[0]);
  }
  return [...set];
}

describe('B4469 测试不依赖探针账号授权（离线兜底）', () => {
  vi.unstubAllGlobals();   // B5195：先解除别人的 fetch stub 再取真 fetch
  const realFetch = globalThis.fetch;

  async function withPatched<T>(fn: (calls: string[]) => Promise<T>, env: Record<string, string> = {}): Promise<T> {
    const calls: string[] = [];
    const saved = { ...process.env };
    Object.assign(process.env, env);
    (globalThis as Record<string, unknown>).__xmsyProbeAuthInstalled = false;
    globalThis.fetch = ((input: unknown, init?: RequestInit) => {
      calls.push(typeof input === 'string' ? input : String((input as { url?: string })?.url ?? input));
      return Promise.resolve(new Response(JSON.stringify({ error: 'real-login-denied' }), { status: 401 }));
    }) as typeof fetch;
    try {
      installOfflineProbeAuth({ modules: ['mingli', 'fengshui'] });
      return await fn(calls);
    } finally {
      globalThis.fetch = realFetch;
      delete (globalThis as Record<string, unknown>).__xmsyProbeAuthInstalled;
      for (const k of Object.keys(env)) delete process.env[k];
      Object.assign(process.env, saved);
    }
  }

  it('① 探针账号登录被拦截（200 + 服务端可验的 token）；其它账号仍走真实请求', async () => {
    const secret = JSON.parse(fs.readFileSync('server/data/config.json', 'utf8')).license?.jwtSecret;
    expect(secret).toBeTruthy();
    await withPatched(async (calls) => {
      const r = await fetch('http://127.0.0.1:9/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b4469' }),
      });
      expect(r.status).toBe(200);
      const j = await r.json();
      expect(j.token).toBeTruthy();
      expect(verifyToken(j.token, secret!)?.deviceId).toBe('probe-b4469');
      expect(calls.length, '被拦截的请求不许出网').toBe(0);

      // 反证：别的账号必须走真实请求（返回上面桩的 401）
      const r2 = await fetch('http://127.0.0.1:9/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: '13900000000', password: 'x', deviceId: 'probe-b4469' }),
      });
      expect(r2.status).toBe(401);
      expect(calls.length).toBe(1);
    });
  });

  it('② PROBE_FORCE_LOGIN=1 ⇒ 不拦截（真实登录链路仍可验证）', async () => {
    await withPatched(async (calls) => {
      const r = await fetch('http://127.0.0.1:9/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b4469' }),
      });
      expect(r.status).toBe(401);
      expect(calls.length).toBe(1);
    }, { PROBE_FORCE_LOGIN: '1' });
  });

  it('③ 棘轮：tests 引用且写死探针账号的脚本都必须装兜底', () => {
    const refs = scriptsReferencedByTests().filter((s) => fs.existsSync(s));
    const hardCoded = refs.filter((s) => fs.readFileSync(s, 'utf8').includes('Probe2757'));
    const missing = hardCoded.filter((s) => !fs.readFileSync(s, 'utf8').includes('installOfflineProbeAuth'));
    expect(missing, `漏装离线兜底：${missing.join(', ')}`).toEqual([]);
    // 下限：这套机制覆盖的脚本数量（掉太多说明有人把兜底删了/换了写法）
    expect(hardCoded.length).toBeGreaterThanOrEqual(40);
  });

  it('④ audit_report_payload 直接走 resolveProbeToken（不再写死密码）', () => {
    const src = fs.readFileSync('scripts/audit_report_payload.mjs', 'utf8');
    expect(src).toContain('resolveProbeToken');
    expect(src).not.toContain('Probe2757');
  });
});
