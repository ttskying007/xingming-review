import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { detectBuildDrift } from '../../scripts/lib/build_drift.mjs';   // B4894：抽单一真源

/**
 * B4893 —— **构建漂移自动检测**（B4890 的"25s vs 15s"人肉对比花了 5 轮）
 *
 * 判据：同端点跨构建 p50 **≥1.5×** 且 **≥5s 绝对差** 且两边 **n≥3** ⇒ 报。
 * **阈值标定**：B4890 实测 25s vs 15s = **1.67×**（若取 2 会漏）；5s 绝对差排除"1.5× 但只差 10ms"。
 */

const R = (endpoint: string, buildId: string, n: number, p50: number) => ({ endpoint, buildId, n, p50 });

describe('B4893 构建漂移', () => {
  it('① **真漂移**：25s(old) vs 15s(new) = 1.67× ≥1.5 且差 10s ⇒ 报，且指明谁慢', () => {
    const d = detectBuildDrift([R('POST /api/x', 'old', 5, 25_000), R('POST /api/x', 'new', 5, 15_000)]);
    expect(d).toHaveLength(1);
    expect(d[0].slowBuild).toBe('old');
    expect(d[0].fastBuild).toBe('new');
    expect(d[0].ratio).toBeCloseTo(1.67, 2);
    expect(d[0].slowP50).toBe(25_000);
  });

  it('② **噪声**：2.1s vs 2.0s（1.05× 且差 100ms）⇒ 不报', () => {
    expect(detectBuildDrift([R('POST /api/y', 'old', 5, 2_100), R('POST /api/y', 'new', 5, 2_000)])).toEqual([]);
  });

  it('③ **比值够但绝对差不够**：5.0s vs 3.4s（1.47× 且差 1.6s）⇒ 不报（比值 <1.5）', () => {
    expect(detectBuildDrift([R('POST /api/z', 'old', 5, 5_000), R('POST /api/z', 'new', 5, 3_400)])).toEqual([]);
    // 反证：把新构建压到 3.3s（1.52×）但绝对差仍 1.7s < 5s ⇒ 也不报
    expect(detectBuildDrift([R('POST /api/z', 'old', 5, 5_000), R('POST /api/z', 'new', 5, 3_300)])).toEqual([]);
  });

  it('④ **样本不足**：n=2 时不报（哪怕差 5×）', () => {
    expect(detectBuildDrift([R('POST /api/w', 'old', 2, 25_000), R('POST /api/w', 'new', 2, 5_000)])).toEqual([]);
  });

  it('⑤ `unknown` 与真构建可互比（"新构建立刻变慢"最该看见）', () => {
    const d = detectBuildDrift([R('POST /api/v', 'unknown', 5, 25_000), R('POST /api/v', 'abc1234', 5, 8_000)]);
    expect(d).toHaveLength(1);
    expect(d[0].slowBuild).toBe('unknown');
  });

  it('⑥ **反证**：默认阈值不是 2（取 2 会漏 B4890 的 1.67×）', () => {
    const src = fs.readFileSync('scripts/lib/build_drift.mjs', 'utf8');   // B4894：真源
    expect(src).toMatch(/minRatio \?\? 1\.5/);
    expect(src).toMatch(/minAbsMs \?\? 5000/);
  });

  it('⑦ CLI：`--by-build` 输出 `buildDrift`（JSON）+ 人类可读告警', () => {
    const out = execFileSync(process.execPath, ['scripts/audit_failing_endpoints.mjs', '--days', '7', '--by-build', '--json'], {
      encoding: 'utf8', timeout: 300_000,
    });
    const d = JSON.parse(out.slice(out.indexOf('{')));
    expect(d.byBuild).toBe(true);
    expect(Array.isArray(d.buildDrift)).toBe(true);
    const human = fs.readFileSync('scripts/audit_failing_endpoints.mjs', 'utf8');
    expect(human).toContain('构建漂移（同端点跨构建）');
  });
});
