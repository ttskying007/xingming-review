/**
 * B3825b — 巡检内存阈值**按实测峰值标定**（不是拍数字）
 *
 * 实测（2026-10-27，本机）：空载 265MB ｜ 4 次阴宅 350MB ｜ 3 次完整分析 **1,031MB**（heap 308）｜
 * 历史值 6 次完整分析 1,189MB。规则：上限 ≈ 实测峰值 × 1.3–1.5，且显著小于 `maxHeapMb`(4288)。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const SRC = fs.readFileSync('scripts/health_patrol.mjs', 'utf8');

describe('B3825b 阈值标定', () => {
  it('锁1：默认阈值按实测峰值定（rss 1600 / heap 900），且注释里留有实测依据', () => {
    expect(SRC).toContain("rssMb: Number(process.env.PATROL_RSS_MB || 1600),");
    expect(SRC).toContain("heapUsedMb: Number(process.env.PATROL_HEAP_MB || 900),");
    expect(SRC).toContain('3 次完整 `/api/analyze` 后 rss **1,031MB**');
    expect(SRC).toContain('上限 ≈ 实测峰值 × 1.3–1.5');
  });

  it('锁2：约 80% 阈值时提前 WARN（不要等到 FAIL 才发现）', () => {
    expect(SRC).toContain("'memory_peak_near_cap'");
    expect(SRC).toContain('TH.rssMb * 0.8');
  });

  it('锁3（行为）：阈值可 env 覆盖——把上限压到 1MB 必须 FAIL', () => {
    const run = (env: Record<string, string>) => {
      try {
        const out = execFileSync(process.execPath, ['scripts/health_patrol.mjs', '--json'], {
          cwd: process.cwd(), encoding: 'utf8', timeout: 60_000, env: { PATROL_PANELS_LAST_RUN: 'tests/fixtures/_tmp_absent_panels.json', ...process.env, ...env },   // B4904：不存在的 fixtures 路径（不读真实台账）
        });
        return { code: 0, out };
      } catch (e) {
        const err = e as { status?: number; stdout?: string };
        return { code: err.status ?? -1, out: String(err.stdout ?? '') };
      }
    };
    const r = run({ PATROL_RSS_MB: '1' });
    expect(r.code).toBe(1);
    const parsed = JSON.parse(r.out.slice(r.out.indexOf('{'))) as { results: Array<{ code: string }> };
    expect(parsed.results.some((x) => x.code === 'rss_high')).toBe(true);
  });
});
