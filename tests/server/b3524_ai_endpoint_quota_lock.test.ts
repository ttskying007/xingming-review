import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { RATE_LIMITS, RATE_LIMIT_DESC } from '../../server/middleware/rateLimit.ts';

/**
 * B3524 — AI 端点配额 + 模块授权（此前只有全局登录守卫）
 *
 * 发现：`/api/interpret`、`/api/verify`、`/api/diagnose`、`/api/chat` 都是**直接触发 LLM** 的端点，
 * 但除了 `/api/roundtable`（6/min）之外**没有任何限流**；模块守卫也只挂在 analyze/calculate/fengshui 上。
 * 即：一个登录用户（或泄露的探针账号）可以无限烧上游额度；`/api/interpret` 单次实测 11–70s（多端点重试）。
 *
 * 处置：新增 `aiInterpret`（6/min）· `aiVerify`（6/min）· `aiDiagnose`（3/min，实测单次 58s）· `aiChat`（30/min），
 * 并对 interpret/verify/diagnose 加 `createAuthGuard(MINGLI_ANY)`（它们都消费命理报告）；chat 保持通用不加模块守卫。
 *
 * 实测（dist :3138）：`/api/diagnose` 连打 5 次 → 状态序列 `500,500,500,429,429`（配额 3/min 生效）；
 * `/api/chat` 首次 400（缺参，非 429）。
 */
const root = resolve(__dirname, '../..');
const server = readFileSync(resolve(root, 'server.ts'), 'utf8');

describe('B3524 AI 端点配额', () => {
  it('锁1：四个 AI 端点都有独立限流桶，且管理页描述同步', () => {
    for (const k of ['aiInterpret', 'aiVerify', 'aiDiagnose', 'aiChat'] as const) {
      expect(RATE_LIMITS[k]).toBeTruthy();
      expect(RATE_LIMIT_DESC[k]).toBeTruthy();
    }
  });

  it('锁2：server.ts 把限流挂到对应路径上', () => {
    for (const [path, key] of [
      ['/api/interpret', 'aiInterpret'],
      ['/api/verify', 'aiVerify'],
      ['/api/diagnose', 'aiDiagnose'],
      ['/api/chat', 'aiChat'],
    ] as const) {
      expect(server, `${path} 缺限流`).toContain(`app.use("${path}", RATE_LIMITS.${key})`);
    }
  });

  it('锁3：interpret/verify/diagnose 有命理模块守卫（与 /api/analyze 同口径），chat 不加', () => {
    for (const p of ['/api/interpret', '/api/verify', '/api/diagnose']) {
      expect(server, `${p} 缺模块守卫`).toContain(`app.use("${p}", createAuthGuard([...MINGLI_ANY]))`);
    }
    expect(server).not.toContain('app.use("/api/chat", createAuthGuard');
  });

  it('锁4：模块守卫必须定义在 MINGLI_ANY 之后（避免 TDZ）', () => {
    const declIdx = server.indexOf('const MINGLI_ANY');
    const guardIdx = server.indexOf('app.use("/api/interpret", createAuthGuard');
    expect(declIdx).toBeGreaterThan(-1);
    expect(guardIdx).toBeGreaterThan(declIdx);
  });
});
