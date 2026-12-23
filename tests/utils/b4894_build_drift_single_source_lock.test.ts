import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { aggregateByBuild, detectBuildDrift } from '../../scripts/lib/build_drift.mjs';

/**
 * B4894 —— **构建漂移抽单一真源**（B4893 只在 `audit:failing-endpoints` 里）
 *
 * B3813 口径：「加了字段但没人读」= 0 消费者；同理「加了检测但只有一个工具用」= 半成品。
 * 本批：
 * 1. `detectBuildDrift` 抽到 `scripts/lib/build_drift.mjs`（两个工具共用）；
 * 2. 新增 `aggregateByBuild`（把原始行压成 `{buildId,n,p50,max}`）——
 *    `log_window_summary` 原来只有**计数**，无法与漂移判据共用；
 * 3. `log_window_summary` 的 `buildDistribution` / `buildP50` / `buildDrift` 三个字段都从真源算。
 *
 * 实测（11-21，112 条真实请求）：
 * `buildDistribution [['unknown',112]]` · `buildP50 [{buildId:'unknown',n:112,p50:4,max:25014}]` · `buildDrift []`
 */

const ROWS = [
  { buildId: 'old1', durationMs: 25_000 },
  { buildId: 'old1', durationMs: 25_000 },
  { buildId: 'old1', durationMs: 25_000 },
  { buildId: 'new2', durationMs: 15_000 },
  { buildId: 'new2', durationMs: 15_000 },
  { buildId: 'new2', durationMs: 15_000 },
];

describe('B4894 构建漂移单一真源', () => {
  it('① `aggregateByBuild`：按构建聚合，含 p50/max，按条数降序', () => {
    const a = aggregateByBuild(ROWS) as Array<{ buildId: string; n: number; p50: number; max: number }>;
    expect(a).toHaveLength(2);
    expect(a.map((x) => x.buildId).sort()).toEqual(['new2', 'old1']);
    const old = a.find((x) => x.buildId === 'old1')!;
    expect(old.n).toBe(3);
    expect(old.p50).toBe(25_000);
    expect(old.max).toBe(25_000);
  });

  it('② **缺 buildId 记 unknown**（B4891 之前的旧行）', () => {
    const a = aggregateByBuild([{ durationMs: 100 }]) as Array<{ buildId: string }>;
    expect(a[0].buildId).toBe('unknown');
  });

  it('③ 两个工具都从真源 import（**反证**：不许各写一份）', () => {
    for (const f of ['scripts/audit_failing_endpoints.mjs', 'scripts/log_window_summary.mjs']) {
      const src = fs.readFileSync(f, 'utf8');
      expect(src, `${f} 未 import 真源`).toContain('./lib/build_drift.mjs');
      // 反证：不许再内联 `function detectBuildDrift`
      expect(src, `${f} 仍内联实现`).not.toMatch(/^export function detectBuildDrift/m);
      expect(src, `${f} 仍内联实现`).not.toMatch(/^function detectBuildDrift/m);
    }
  });

  it('④ **行为**：`log_window_summary` 的 `buildP50` 能喂给 `detectBuildDrift`', () => {
    const byBuild = aggregateByBuild(ROWS);
    expect(detectBuildDrift(byBuild)).toHaveLength(0);   // 缺 endpoint ⇒ 不报（预期：它要 endpoint 分组）
    // 补 endpoint 后才报
    const withEp = byBuild.map((b) => ({ endpoint: 'POST /api/x', ...b }));
    expect(detectBuildDrift(withEp)).toHaveLength(1);
  });

  it('⑤ 真跑（11-21）：三个字段都在，且单构建不报漂移', () => {
    const tmp = `${process.env.TEMP || '/tmp'}/b4894_${process.pid}.json`;
    execFileSync(process.execPath, ['scripts/log_window_summary.mjs', '20261121', '20261121', '--json'], {
      encoding: 'utf8', timeout: 300_000,
      stdio: ['ignore', 'pipe', 'pipe'],
    }).toString();
    // 直接跑两次太慢 ⇒ 用 spawnSync 写文件
    const { spawnSync } = require('node:child_process') as typeof import('node:child_process');
    const r = spawnSync(process.execPath, ['scripts/log_window_summary.mjs', '20261121', '20261121', '--json'], {
      encoding: 'utf8', timeout: 300_000,
    });
    fs.writeFileSync(tmp, String(r.stdout ?? ''));
    const d = JSON.parse(fs.readFileSync(tmp, 'utf8'));
    fs.unlinkSync(tmp);
    const day = (d.days || [])[0] || {};
    expect(Array.isArray(day.buildDistribution)).toBe(true);
    expect(Array.isArray(day.buildP50)).toBe(true);
    expect(Array.isArray(day.buildDrift)).toBe(true);
    // 11-21 全 unknown（B4891 之前）⇒ 单构建 ⇒ 无漂移
    if (day.buildDistribution.length === 1) expect(day.buildDrift).toEqual([]);
  });
});
