/**
 * B5648 —— 紫微不变量审计的 **`--json` 出口**必须真的可解析。
 *
 * 背景（B4923 判据）：有 `--json` 出口的脚本，测试里必须真的 `JSON.parse` 过它；
 * `audit_ziwei_invariants.mjs`（2026-12-12）没有 JSON 结构锁 ⇒
 * `audit_json_outlet_coverage --gate` 的 uncovered 从 62 涨到 63（棘轮红）。
 *
 * 顺带修了它真正的毛病：引擎的 `[perf] …` 行混进 stdout ⇒ `--json | jq` 直接炸；
 * 现在 `--json` 模式会把 `PERF_LOG_MIN_MS` 抬高（perf_logger 的阈值是调用时现读）。
 *
 * 注意：本文件的调用写法要满足 B4924 的判据 —— `execFileSync(...脚本名...)` 的 ±12 行窗口内
 * 同时出现 `--json` 与 `JSON.parse`，所以**不要**把调用藏进通用 helper。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// 中文路径在 URL 里是 percent-encoded ⇒ 必须 fileURLToPath，不能直接取 pathname（首版 ENOENT）
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const ENV = { ...process.env, PERF_LOG_MIN_MS: '9999999' };
const TSX = 'node_modules/tsx/dist/cli.mjs';

describe('B5648 · audit_ziwei_invariants --json 结构锁', () => {
  it('stdout 是合法 JSON（没有 [perf] 之类的裸行混进来）', () => {
    const out = execFileSync(process.execPath, [TSX, 'scripts/audit_ziwei_invariants.mjs', '--json'], {
      cwd: ROOT, encoding: 'utf8', env: ENV, timeout: 180_000,
    });
    const j = JSON.parse(out);
    expect(out.trimStart().startsWith('{')).toBe(true);
    expect(j.ok).toBe(true);
    expect(j.birth).toBe('2000-01-01T12:00:00');
    expect(Array.isArray(j.checks)).toBe(true);
    expect(j.checks.length).toBeGreaterThanOrEqual(10);
  }, 180_000);   // 分片并行下 tsx+引擎编译会被拖慢，默认 60s 会超

  it('每项检查都有 id/ok/detail 三字段（消费端不用猜结构）', () => {
    const out = execFileSync(process.execPath, [TSX, 'scripts/audit_ziwei_invariants.mjs', '--json'], {
      cwd: ROOT, encoding: 'utf8', env: ENV, timeout: 180_000,
    });
    const j = JSON.parse(out);
    for (const c of j.checks) {
      expect(typeof c.id).toBe('string');
      expect(typeof c.ok).toBe('boolean');
      expect(typeof c.detail).toBe('string');
    }
    expect(j.checks.every((c: { ok: boolean }) => c.ok)).toBe(true);
  }, 180_000);

  it('多盘 sweep 也是合法 JSON；全绿时 checks 为空、ok 为 true', () => {
    const out = execFileSync(process.execPath, [TSX, 'scripts/audit_ziwei_invariants.mjs', '--json', '--sweep'], {
      cwd: ROOT, encoding: 'utf8', env: ENV, timeout: 180_000,
    });
    const j = JSON.parse(out);
    expect(j.ok).toBe(true);
    // sweep 模式只汇总**失败项**（全绿 ⇒ 空数组），消费端不必猜
    expect(Array.isArray(j.checks)).toBe(true);
    expect(j.checks.length).toBe(0);
  }, 300_000);   // 10 盘 sweep 实测 ~90s（默认 60s 会超）
});
