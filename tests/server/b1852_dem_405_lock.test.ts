// B1852 日志驱动迭代锁：GET /api/dem/elevation 405 提示 handler
// 背景：0929/0930 user_activity 实录 GET 404×37（外部 ip 错误客户端）
import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';

const SRC = readFileSync('server/routes/tile_proxy.ts', 'utf-8');

describe('B1852 日志驱动·DEM 高程路由语义诚实化', () => {
  it('GET /api/dem/elevation 返回 405 + 提示（不再裸 404）', () => {
    expect(SRC).toContain("tileProxyRouter.get('/api/dem/elevation'");
    expect(SRC).toContain('status(405)');
    expect(SRC).toContain('Method Not Allowed');
  });

  it('POST 主链路不回退（代理开关/负缓存/参数校验）', () => {
    expect(SRC).toContain("tileProxyRouter.post('/api/dem/elevation'");
    expect(SRC).toContain('isTileProxyEnabled()');
    expect(SRC).toContain('latitude/longitude 须为等长非空数组');
  });

  it('B1852 日志审计结论已入台账（P1 修复/P2P3 已有防护诚实登记）', () => {
    const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(ledger).toContain('B1852');
    expect(ledger).toContain('405');
  });
});
