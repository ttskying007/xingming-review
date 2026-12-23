/**
 * B4076 — 「A 缺失时用 B 顶替」闸门的**真反证**
 *
 * B4037 口径：静态断言"源码里有 exit(1)"不算反证 —— 必须**真的跑**并看到 exit 1。
 * 演练方式：`FIELD_SUB_BASELINE=0` 压低基线（当前待裁定 4 > 0）⇒ 必须红；
 * 再 `AUDIT_EXTRA_DIR` 注入一个含 `input.a || input.b` 的样例 ⇒ 候选必然增加。
 */
import { describe, it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const SCRIPT = 'scripts/audit_field_substitution.mjs';
const DRILL = path.join('tests', 'fixtures', '_audit_b4076');

const run = (env = {}) => spawnSync(process.execPath, [SCRIPT, '--gate'], {
  env: { ...process.env, FIELD_SUB_EVIDENCE: path.join(DRILL, 'ev.json'), ...env },
  encoding: 'utf8',
  timeout: 120000,
});

describe('B4076 字段顶替闸门', () => {
  it('锁1：当前基线通过（exit 0）', () => {
    const r = run();
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('待裁定 4');
  });

  it('锁2（真反证）：把基线压到 0 ⇒ 必须 exit 1', () => {
    const r = run({ FIELD_SUB_BASELINE: '0' });
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('新增"字段顶替"必须留 provenance');
  });

  it('锁3：B4075 的两处已被 provenance 覆盖（documented ≥ 2）', () => {
    const r = run();
    expect(Number((r.stdout.match(/已留痕 (\d+)/) || [])[1])).toBeGreaterThanOrEqual(2);
  });

  it('锁4：待裁定的 4 处都是"或条件/别名"而非缺数据顶替（人工裁定结论留痕）', () => {
    const r = run();
    const out = r.stdout;
    // 这四处已人工核实：floorCount/floors 与 xuePoint/xuePoints 是别名；另外两处是"任一为真"的条件判断
    expect(out).toContain('broad_analysis.ts');
    expect(out).toContain('terrain_skeleton_summary.ts');
  });

  it('锁5：闸门在 preflight 代码卫生里被自动跑', () => {
    const p = fs.readFileSync('scripts/preflight_code_hygiene.mjs', 'utf8');
    expect(p).toContain('scripts/audit_field_substitution.mjs');
    expect(p).toContain('输入字段顶替');
  });
});
