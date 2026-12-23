import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { spawnSync } from 'node:child_process';

/**
 * B4897 —— 「构建分布」在**单构建 unknown 时静默**（11-21 的 112 条人看不到）
 *
 * 首版条件：`buildDistribution.length > 1 || [0][0] !== 'unknown'`
 * ⇒ **单构建且全 unknown 时不打印** ⇒ 用户不知道"该日日志未含 buildId"（B4891 之前的行）。
 *
 * 修：**只要有真实请求就打印**，全 unknown 时**明确标注原因**（不是沉默）。
 * 这是 B4896 的延伸：**"没有输出"和"没有数据"要能区分**。
 */

describe('B4897 构建分布始终可见', () => {
  it('① 源码：条件改成 `length > 0`（不再要求 >1 或非 unknown）', () => {
    const src = fs.readFileSync('scripts/log_window_summary.mjs', 'utf8');
    expect(src).toMatch(/if \(d\.buildDistribution\.length > 0\) \{/);
    // 反证：老条件不许复活
    expect(src).not.toMatch(/buildDistribution\.length > 1 \|\|/);
  });

  it('② 源码：全 unknown 时必须带原因说明', () => {
    const src = fs.readFileSync('scripts/log_window_summary.mjs', 'utf8');
    expect(src).toContain('全 unknown：该日日志未含 buildId，B4891 之前的行');
    expect(src).toMatch(/allUnknown/);
  });

  it('③ **真跑（11-21，全 unknown）**：输出含「构建分布：unknown×N（全 unknown…）」', () => {
    const out = execFileSync(process.execPath, ['scripts/log_window_summary.mjs', '20261121', '20261121'], {
      encoding: 'utf8', timeout: 300_000,
    });
    expect(out).toMatch(/构建分布：unknown×\d+（全 unknown：该日日志未含 buildId，B4891 之前的行）/);
  });

  it('④ **反证**：漂移行仍受 `if (driftLine)` 控制（无漂移不打印空行）', () => {
    const r = spawnSync(process.execPath, ['scripts/log_window_summary.mjs', '20261121', '20261121'], {
      encoding: 'utf8', timeout: 300_000,
    });
    expect(String(r.stdout ?? '')).not.toContain('构建漂移');
  });

  it('⑤ 11-21 只有一个构建 ⇒ 不会误报"跨构建"', () => {
    const out = execFileSync(process.execPath, ['scripts/log_window_summary.mjs', '20261121', '20261121'], {
      encoding: 'utf8', timeout: 300_000,
    });
    const line = out.split(/\r?\n/).find((l) => l.includes('构建分布')) ?? '';
    expect(line).toContain('unknown×112');
  });
});
