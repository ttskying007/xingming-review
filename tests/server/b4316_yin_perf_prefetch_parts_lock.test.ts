/**
 * B4316 —— B4305 的 `client.prefetchParts` 在运维工具里**没有读者**
 *
 * 现状：`scripts/yin_perf_summary.mjs`（`npm run logs:yin-perf`）只汇总 `client.prefetchMs` 总数，
 * 于是"用户等了 20 秒"只能看出"慢在预取"，看不出**是 water / roads / bridgeTower 哪一条**。
 * B4315 已在巡检里点名，但**排查时用的工具**（能看逐行明细的那个）还缺这一段。
 *
 * 实测输出（`--real-only`，n=4）：
 * ```
 * 三件套：water p50 20402 ｜ roads p50 8879 ｜ bridgeTower p50 11022
 * 最慢项分布：bridgeTower×2 ｜ water×1
 * ```
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const SRC = fs.readFileSync('scripts/yin_perf_summary.mjs', 'utf8');

describe('B4316 预取三件套进运维汇总', () => {
  it('① 源码：读 client.prefetchParts 的三个键，并统计 slowest/failed', () => {
    expect(SRC).toContain("['waterMs', 'roadsMs', 'bridgeTowerMs']");
    expect(SRC).toContain('r?.client?.prefetchParts?.[k]');
    expect(SRC).toContain('slowestHist');
    expect(SRC).toContain('failedKinds');
    expect(SRC).toContain('三件套：');
  });

  it('② 端到端：--json 输出含 prefetchParts（有数据时按 key 给 p50）', () => {
    const out = execFileSync(process.execPath, ['scripts/yin_perf_summary.mjs', '--real-only', '--json'], {
      encoding: 'utf8', maxBuffer: 16 * 1024 * 1024,
    });
    const j = JSON.parse(out);
    expect('prefetchParts' in j).toBe(true);
    const pp = j.prefetchParts;
    if (pp === null) return;      // 该窗口没有带分段的行 ⇒ 合法
    expect(pp.parts).toBeTruthy();
    const anyKey = ['waterMs', 'roadsMs', 'bridgeTowerMs'].some((k) => pp.parts[k] && typeof pp.parts[k].p50 === 'number');
    expect(anyKey).toBe(true);
    expect(typeof pp.slowestHist).toBe('object');
  });

  it('③ 反证：无分段数据时必须是 null（不能编一个 {} 出来冒充"有数据"）', () => {
    // 用一个必然没有 yin_perf 行的目录跑：应得到 prefetchParts === null 且不崩
    fs.mkdirSync('tests/fixtures/_audit_b4316', { recursive: true });
    const tmp = fs.mkdtempSync('tests/fixtures/_audit_b4316/empty-');
    const out = execFileSync(process.execPath, ['scripts/yin_perf_summary.mjs', '--json'], {
      encoding: 'utf8', maxBuffer: 8 * 1024 * 1024,
      env: { ...process.env, YIN_PERF_DIR: tmp },
    });
    const j = JSON.parse(out);
    expect(j.prefetchParts ?? null).toBeNull();
    fs.rmSync(tmp, { recursive: true, force: true });
  });
});
