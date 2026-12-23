/**
 * B1105 永久测试：扫描路径早拒黑名单（纯 mock，不依赖 supertest）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import type { Request, Response, NextFunction } from 'express';
import { createScanBlocker } from '../../server/middleware/scan_block.ts';

const blocker = createScanBlocker();

function run(path: string): { status?: number; body?: unknown; reached: boolean } {
  let status: number | undefined;
  let body: unknown;
  let reached = false;
  const res = {
    status(code: number) { status = code; return this; },
    json(b: unknown) { body = b; return this; },
  } as unknown as Response;
  const next: NextFunction = () => { reached = true; };
  blocker({ path } as unknown as Request, res, next);
  return { status, body, reached };
}

describe('B1105 扫描路径早拒黑名单', () => {
  /**
   * B1743 新增指纹（20260925 日志实测）：/api/.git-credentials、/api/.svn/entries、
   * /api/appsettings.json、/api/package.json（当时以 401 泄露鉴权层存在性，
   * 早拒后同 B1105 策略返回 404）。
   */
  const scanned = [
    '/api/.env', '/api/v1/.env', '/api/v2/.env', '/api/v3/.env',
    '/api/dev/.env', '/api/staging/.env',
    '/api/targets', '/api/postman', '/api/.git/config',
    '/api/wp-login.php', '/api/.aws/credentials',
    '/api/.git-credentials', '/api/.svn/entries',
    '/api/appsettings.json', '/api/package.json',
    '/api/vendor/phpunit/phpunit/src/Util/PHP/eval-stdin.php',
  ];
  for (const p of scanned) {
    it(`早拒 ${p} → 404 且不达下游`, () => {
      const r = run(p);
      expect(r.status).toBe(404);
      expect(r.body).toEqual({ error: 'Not Found' });
      expect(r.reached).toBe(false);
    });
  }

  it('不误伤业务路径（/api/analyze、/api/calculate 等）', () => {
    for (const p of ['/api/analyze', '/api/calculate', '/api/dem/elevation', '/api/license']) {
      const r = run(p);
      expect(r.reached).toBe(true);
      expect(r.status).toBeUndefined();
    }
  });

  it('server.ts 挂载锁：黑名单在 activityLogMiddleware 之前', () => {
    const src = readFileSync(new URL('../../server.ts', import.meta.url), 'utf-8');
    const iBlock = src.indexOf('app.use(createScanBlocker())');
    const iLog = src.indexOf('app.use(activityLogMiddleware)');
    expect(iBlock).toBeGreaterThan(-1);
    expect(iBlock).toBeLessThan(iLog);
  });
});
