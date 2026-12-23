/**
 * B4814 —— 探针"会不会红"的闸门 + **一次判据纠错**。
 *
 * B4813 台账称"110 个探针里 48 个没有失败路径"——错在判据：只找 `process.exit(1)`，
 * 漏掉本仓最常见的**三元退出** `process.exit(out.ok ? 0 : 1)` 与 `lib/probe_assert` 的 `finish()`。
 * 按三条口径重算：**106 有失败路径 / 4 报告型（登记理由）/ 未判定 0**。
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  PROBE_REPORT_ONLY,
  auditProbeVerdicts,
  findStaleRegistrations,
  findUnjudgedProbes,
  hasFailPath,
} from '../../scripts/lib/probe_verdict_rules.mjs';

const ROOT = path.resolve(__dirname, '../..');
const loadProbes = () => {
  const dir = path.join(ROOT, 'scripts');
  return fs.readdirSync(dir)
    .filter((f) => /^probe_.*\.mjs$/.test(f))
    .map((f) => ({ file: f, src: fs.readFileSync(path.join(dir, f), 'utf8') }));
};

describe('B4814 探针判定闸门', () => {
  it('① 判据三态：lib/三元/常量 0 分别如何判定', () => {
    expect(hasFailPath("import { createProbeReport } from './lib/probe_assert.mjs';")).toBe(true);
    expect(hasFailPath('process.exit(out.ok ? 0 : 1);')).toBe(true);       // 曾被漏掉的那一类
    expect(hasFailPath('process.exit(applicable ? 3 : 1);')).toBe(true);
    expect(hasFailPath('process.exit(1);')).toBe(true);
    // 反证：只 exit(0) 不算"会红"
    expect(hasFailPath('process.exit(0);')).toBe(false);
    expect(hasFailPath('console.log(out);')).toBe(false);
  });

  it('② 真仓库：未判定 0、多余登记 0（110 个探针）', () => {
    const probes = loadProbes();
    expect(probes.length).toBeGreaterThan(100);
    expect(findUnjudgedProbes(probes)).toEqual([]);
    expect(findStaleRegistrations(probes)).toEqual([]);
    const rows = auditProbeVerdicts(probes);
    expect(rows.filter((r) => r.hasFail).length).toBeGreaterThanOrEqual(100);
    expect(rows.filter((r) => !r.hasFail && r.registered).length).toBe(4);
  });

  it('③ 反证：塞一个"只打印不退出"的探针 ⇒ 被抓', () => {
    const bad = [{ file: 'probe_new.mjs', src: 'console.log(JSON.stringify({ ok: false }));' }];
    expect(findUnjudgedProbes(bad)).toEqual(['probe_new.mjs']);
    // 加上三元退出 ⇒ 放行
    expect(findUnjudgedProbes([{ file: 'probe_new.mjs', src: 'process.exit(out.ok ? 0 : 1);' }])).toEqual([]);
  });

  it('④ 反证（白名单腐化）：登记了"报告型"但其实有失败路径 ⇒ 必须被点名', () => {
    const stale = [{
      file: 'probe_analyze_memory.mjs', // 已在登记表里
      src: 'process.exit(out.ok ? 0 : 1);',
    }];
    expect(findStaleRegistrations(stale)).toEqual(['probe_analyze_memory.mjs']);
  });

  it('⑤ 登记的理由必须够长（≥8 字）且逐个可读', () => {
    for (const [file, reason] of Object.entries(PROBE_REPORT_ONLY)) {
      expect(reason.length, `${file} 的理由太短`).toBeGreaterThanOrEqual(8);
      expect(/测量|判据|参考|调用方/.test(reason), `${file} 的理由要说明"为什么不需要判据"`).toBe(true);
    }
    expect(Object.keys(PROBE_REPORT_ONLY)).toHaveLength(4);
  });

  it('⑥ 接线：preflight 代码卫生里有这一步，且端到端 --gate --json 通过', async () => {
    const hygiene = fs.readFileSync(path.join(ROOT, 'scripts/preflight_code_hygiene.mjs'), 'utf8');
    expect(hygiene).toContain("script: 'scripts/audit_probe_verdict.mjs'");
    expect(hygiene).toContain("name: '探针判定（会红或已注明报告型）'");
    const { execFileSync } = await import('node:child_process');
    const out = execFileSync(process.execPath, ['scripts/audit_probe_verdict.mjs', '--gate', '--json'], {
      cwd: ROOT, encoding: 'utf8',
    });
    const j = JSON.parse(out);
    expect(j.unjudged).toEqual([]);
    expect(j.staleRegistrations).toEqual([]);
    expect(j.scanned).toBeGreaterThan(100);
  });
});
