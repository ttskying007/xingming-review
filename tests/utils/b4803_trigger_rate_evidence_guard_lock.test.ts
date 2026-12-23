/**
 * B4803 —— 触发率审计的**证据落点**：一次"不判定"的运行不许覆盖上一次可判定基线。
 *
 * 现场：写证据在 gate 之前 ⇒ 10/12 降级（exit 3 不判定）那次把
 * `_tmp_b4042_trigger_rate.json` 覆盖成一片 0%，而它正是"有输入"时的基线（B3838/B3899 同族）。
 * 处置：`chooseTriggerRateEvidencePath()` 纯函数 —— `no-verdict ⇒ _degraded.json（isBaseline:false）`。
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { chooseTriggerRateEvidencePath, triggerRateGate } from '../../scripts/lib/trigger_rate_gate.mjs';

const ROOT = path.resolve(__dirname, '../..');
const SCRIPT = path.join(ROOT, 'scripts/audit_judgement_trigger_rate.mjs');
const EVIDENCE = path.join(ROOT, 'docs/evidence/_tmp_b4042_trigger_rate.json');

describe('B4803 不判定的运行不许覆盖可判定基线', () => {
  it('① 三态走不同落点，只有可判定的才 isBaseline', () => {
    expect(chooseTriggerRateEvidencePath({ verdict: 'no-verdict' })).toEqual({
      path: 'docs/evidence/_tmp_b4042_trigger_rate_degraded.json',
      isBaseline: false,
    });
    expect(chooseTriggerRateEvidencePath({ verdict: 'ok' })).toEqual({
      path: 'docs/evidence/_tmp_b4042_trigger_rate.json',
      isBaseline: true,
    });
    expect(chooseTriggerRateEvidencePath({ verdict: 'fail', canonical: 'x.json' })).toEqual({ path: 'x.json', isBaseline: true });
    // 无 --gate 的手工跑（ad-hoc）也算基线
    expect(chooseTriggerRateEvidencePath({ verdict: 'ad-hoc', canonical: 'y.json' }).isBaseline).toBe(true);
  });

  it('② 反证：把 no-verdict 也指回 canonical ⇒ 覆盖就会发生（判据必须能区分）', () => {
    const canonical = 'docs/evidence/_tmp_b4042_trigger_rate.json';
    const okPath = chooseTriggerRateEvidencePath({ verdict: 'ok', canonical }).path;
    const noPath = chooseTriggerRateEvidencePath({ verdict: 'no-verdict', canonical }).path;
    expect(okPath).not.toBe(noPath); // 二者必须不同，否则"不判定"会顶掉基线
    expect(noPath).toContain('_degraded');
  });

  it('③ 与 gate 联动：降级 > 1/3 ⇒ no-verdict（不是"0% 触发"）', () => {
    const v = triggerRateGate({ okCount: 12, degradedPlots: 10, rows: [] });
    expect(v.code).toBe(3);
    expect(v.kind).toBe('degraded');
    const { isBaseline } = chooseTriggerRateEvidencePath({ verdict: 'no-verdict' });
    expect(isBaseline).toBe(false);
    // 反证：降级恰好 4/12（= 1/3，未超）⇒ 可判定
    expect(triggerRateGate({ okCount: 12, degradedPlots: 4, rows: [] }).code).toBe(0);
  });

  it('④ 源码：写盘必须在 gate 判定之后（位置断言，不许回到"先写后判"）', () => {
    const src = fs.readFileSync(SCRIPT, 'utf8');
    const gateAt = src.indexOf('const verdict = GATE');
    const writeAt = src.indexOf('fs.writeFileSync(path.join(process.cwd(), outFile)');
    expect(gateAt).toBeGreaterThan(0);
    expect(writeAt).toBeGreaterThan(gateAt);
    expect(src).toContain('chooseTriggerRateEvidencePath(');
  });

  it('⑤ 现有基线证据必须是"可判定"的那份（verdict ok / 降级 ≤ 1/3）', () => {
    if (!fs.existsSync(EVIDENCE)) return; // 证据缺失 ⇒ skip
    const ev = JSON.parse(fs.readFileSync(EVIDENCE, 'utf8'));
    expect(['ok', 'fail', 'ad-hoc']).toContain(ev.verdict);
    expect(ev.degradedPlots).toBeLessThanOrEqual(Math.ceil(ev.totalSites / 3));
  });
});
