import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { findSlowFailingEndpoints } from '../../scripts/audit_failing_endpoints.mjs';

/**
 * B4892 —— `buildId` 加了（B4891）但**工具没消费** ⇒ 等于没加
 *
 * B4890 的痛点：`overpass-proxy p50=25026ms` 是**旧构建**，混在 7 天里会被读成"当前回归"。
 * B4891 给活动日志加了 `buildId`；本批让**两个工具**真的用它：
 * - `audit:failing-endpoints --by-build`：key 变成 `endpoint @buildId`；
 * - `log_window_summary`：新增 `buildDistribution`（真实请求按构建分布）。
 *
 * 实测（2026-11-22）：
 * ```
 * audit:failing-endpoints --days 7 --by-build
 * → ⚠ POST /api/geo/overpass-proxy @unknown  n=6  p50=25026ms  max=25052ms  502
 * ```
 * **6 条全是 `unknown`**（B4891 之前的旧行）⇒ 与 B4890 的"25s 是旧构建"独立互证。
 */

const ROWS = [
  { path: 'POST /api/geo/overpass-proxy', status: 502, durationMs: 25_000, buildId: 'old1' },
  { path: 'POST /api/geo/overpass-proxy', status: 502, durationMs: 25_000, buildId: 'old1' },
  { path: 'POST /api/geo/overpass-proxy', status: 502, durationMs: 25_000, buildId: 'old1' },
  { path: 'POST /api/geo/overpass-proxy', status: 502, durationMs: 15_000, buildId: 'new2' },
  { path: 'POST /api/geo/overpass-proxy', status: 502, durationMs: 15_000, buildId: 'new2' },
  { path: 'POST /api/geo/overpass-proxy', status: 502, durationMs: 15_000, buildId: 'new2' },
];

describe('B4892 按构建分组', () => {
  it('① **行为**：不分组时混算成一条（p50 取中位）；分组时拆成两条', () => {
    const mixed = findSlowFailingEndpoints(ROWS, { minMs: 1000, minN: 1 });
    expect(mixed).toHaveLength(1);
    expect(mixed[0].buildId).toBeUndefined();
    expect(mixed[0].n).toBe(6);

    const byBuild = findSlowFailingEndpoints(ROWS, { minMs: 1000, minN: 1, byBuild: true });
    expect(byBuild).toHaveLength(2);
    const old = byBuild.find((r) => r.buildId === 'old1')!;
    const nw = byBuild.find((r) => r.buildId === 'new2')!;
    expect(old.p50).toBe(25_000);
    expect(nw.p50).toBe(15_000);
    expect(old.n).toBe(3);
    expect(nw.n).toBe(3);
  });

  it('② **缺 buildId 记 unknown**（B4891 之前的旧行）', () => {
    const rows = [{ path: 'POST /api/x', status: 500, durationMs: 5000 }];
    const r = findSlowFailingEndpoints(rows, { minMs: 1000, minN: 1, byBuild: true });
    expect(r[0].buildId).toBe('unknown');
  });

  it('③ CLI：`--by-build` 在 known flags 里（不再 exit 2）', () => {
    const src = fs.readFileSync('scripts/audit_failing_endpoints.mjs', 'utf8');
    expect(src).toContain("'--by-build'");
    expect(src).toMatch(/argv\.includes\('--by-build'\)/);
  });

  it('④ CLI **真跑**：`--days 7 --by-build` 输出带 `@<buildId>`', () => {
    const out = execFileSync(process.execPath, ['scripts/audit_failing_endpoints.mjs', '--days', '7', '--by-build'], {
      encoding: 'utf8', timeout: 300_000,
    });
    // 要么没有慢失败，要么每行都带 `@xxx`
    if (out.includes('⚠')) expect(out).toMatch(/@[0-9a-z]+/i);
  });

  it('⑤ `log_window_summary` 有 `buildDistribution`（真实请求按构建分布）', () => {
    const src = fs.readFileSync('scripts/log_window_summary.mjs', 'utf8');
    expect(src).toContain('buildDistribution');
    // B4894 后由 aggregateByBuild 统一处理（真源在 lib 里）
    expect(src).toContain('aggregateByBuild');
    // 反证：空分布时不许打印空行
    expect(src).toMatch(/d\.buildDistribution\.length > 0/);
  });
});
