/**
 * B5238 —— **`--json` 出口的结构没有闸门**（106 个脚本只有 24 个被验过）
 *
 * 现场：`audit_json_outlet_coverage` 报 uncovered 74 / no-test 8。
 * 查下去 no-test **8 个全是 Playwright 浏览器探针**（人工跑，CI 不起浏览器）
 * ⇒ 把"人工执行"混进"没测"，会让真问题（有测试但没验 `--json` 结构）被淹掉。
 *
 * 处置：`probe_*` 归 `manual-ok`（20 个）；其余按 **棘轮 62 只许降**。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';

const run = (env: Record<string, string> = {}) => {
  let code = 0;
  let out = '';
  try {
    out = execFileSync(process.execPath, ['scripts/audit_json_outlet_coverage.mjs', '--gate'], {
      encoding: 'utf8', timeout: 180_000, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, ...env },
    });
  } catch (e) {
    code = (e as { status?: number }).status ?? 1;
    out = String((e as { stdout?: string }).stdout ?? '') + String((e as { stderr?: string }).stderr ?? '');
  }
  return { code, out };
};

describe('B5238 --json 出口覆盖棘轮', () => {
  it('① 现状：uncovered 62 ≤ 基线，且 no-test 为 0（探针已归 manual-ok）', () => {
    const { code, out } = run();
    expect(code).toBe(0);
    expect(out).toContain('no-test 0');
    expect(out).toMatch(/uncovered (\d+)/);
    const uncovered = Number((/uncovered (\d+)/.exec(out) ?? [])[1]);
    expect(uncovered).toBeLessThanOrEqual(62);
    expect(out).toContain('manual-ok（浏览器探针）：20');
  });

  it('② 反证：把基线调低 ⇒ 必须红（棘轮真会响）', () => {
    const { code, out } = run({ JSON_OUTLET_UNCOVERED_BASELINE: '1' });
    expect(code).toBe(1);
    expect(out).toContain('新加 --json 出口却没验结构');
  });

  it('③ 分类口径：probe_* 一律 manual-ok（不参与 uncovered 计数）', () => {
    const out = execFileSync(process.execPath, ['scripts/audit_json_outlet_coverage.mjs', '--json'], {
      encoding: 'utf8', timeout: 180_000, stdio: ['ignore', 'pipe', 'pipe'],
    });
    const j = JSON.parse(out.slice(out.indexOf('{'))) as { rows: Array<{ script: string; verdict: string }> };
    const probes = j.rows.filter((r) => /^probe_/.test(r.script));
    expect(probes.length).toBeGreaterThan(10);
    expect(probes.every((r) => r.verdict === 'manual-ok')).toBe(true);
    expect(j.rows.some((r) => r.verdict === 'no-test')).toBe(false);
  });
});
