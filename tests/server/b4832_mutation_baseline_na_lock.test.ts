import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';

/**
 * B4832 —— **基线不可用 ⇒ 该端点本次不判定（NA）**，不许把"端点挂了"渲染成一串「✓ 4xx」
 *
 * 现场（`npm run probe:mutation`，11 条链 / 64 请求）：
 * ```
 * ⚠ /api/verify 基线非 2xx（ERR）—— 变异结果可能不可解释：AbortError: This operation was aborted
 *   400  14ms /api/verify  report 字符串（原 200）  ✓ 4xx
 *   400   7ms /api/verify  report 空对象（原 200）  ✓ 4xx
 * ```
 * 两个端点（`/api/verify`、`/api/diagnose`）的基线**会真调 LLM**（B4460b 实测 16–28s）；
 * 上游额度耗尽/变慢时基线直接 `AbortError` ⇒ 之后每条变异都回 400（**因为端点本身不可用**），
 * 但屏幕上是一串「✓ 4xx」—— 读者会把它读成"验证通过"。
 *
 * 口径（B4230）：**NA 是信息，不能冒充通过**。处置：基线不可用 ⇒ `skipped` + `continue`，
 * 汇总单列「跳过 N 个端点」，证据里带 `skipped[]`。
 */

const SRC = fs.readFileSync('scripts/probe_b4397_endpoint_mutation_sweep.mjs', 'utf8');

describe('B4832 变异扫描的基线不可用语义', () => {
  it('① 源码：基线不可用分支必须 `skipped.push` + `continue`（不能继续跑变异）', () => {
    const idx = SRC.indexOf('if (!okList.includes(base.status))');
    expect(idx).toBeGreaterThan(-1);
    const block = SRC.slice(idx, idx + 1200);
    expect(block).toContain('skipped.push(');
    expect(block).toContain('continue;');
    // 不许再只是打一条 ⚠
    expect(block).not.toContain('变异结果可能不可解释');
  });

  it('② 汇总与证据都带 skipped', () => {
    expect(SRC).toContain('跳过 ${skipped.length} 个端点');
    expect(SRC).toContain('results, bad, skipped');
  });

  /**
   * B4835 —— **整片里不跑这条**：`probe_b4397` 真跑 64 次请求（含 LLM 基线）在 545 文件并行下
   * 被拖到 **78.7s** ⇒ 触发全局超时假红（B3582/B3494 同族）。
   * 默认 skip，`LIVE_PROBE=1` 才跑（B3494 约定：依赖运行中实例的锁默认不跑）。
   */
  it.skipIf(process.env.LIVE_PROBE !== '1')('③ 行为：真跑一次，证据文件里必须有 `skipped` 数组（0 也合法；LIVE_PROBE=1 才跑）', () => {
    const out = path.join(os.tmpdir(), `b4832_mut_${process.pid}.json`);
    try {
      execFileSync(process.execPath, ['scripts/probe_b4397_endpoint_mutation_sweep.mjs'], {
        encoding: 'utf8', timeout: 600_000,
        env: { ...process.env, MUTATION_EVIDENCE: out, PROBE_BASE: process.env.PROBE_BASE || 'http://127.0.0.1:3000' },
      });
    } catch {
      /* 登录失败/端点异常时退出码非 0，不影响本断言（只读证据结构） */
    }
    if (!fs.existsSync(out)) return; // 实例不可用 ⇒ 跳过（不把环境缺失当失败）
    const j = JSON.parse(fs.readFileSync(out, 'utf8'));
    expect(Array.isArray(j.skipped)).toBe(true);
    // 跳过项若存在，必须带理由
    for (const s of j.skipped) {
      expect(typeof s.path).toBe('string');
      expect(String(s.reason).length).toBeGreaterThan(0);
    }
  });

  it('④ 反证：`bad` 与 `skipped` 是两个独立计数（跳过不许被算成问题）', () => {
    // 汇总行必须同时出现两者
    expect(SRC).toContain('问题 ${bad} 处');
    expect(SRC).toContain('跳过 ${skipped.length} 个端点');
    // 退出码只看 bad（NA 不改变退出码）
    expect(SRC).toContain('process.exit(bad > 0 ? 1 : 0)');
  });
});
