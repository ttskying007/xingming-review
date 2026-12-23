/**
 * B5137 —— **枚举器只认它自己的前缀**：新前缀的闸门会让覆盖率静默变小
 *
 * 现场（本会话自己踩的）：B5134 新增 `npm run report:test-freshness`，
 * `audit_gate_coverage.mjs` 的 `CANDIDATE_PREFIX = /^(audit:|check|patrol|smoke|verify:|prune)/`
 * **根本不认 `report:`** ⇒ 它不在 93 个入口里，而「未覆盖 0」照样绿。
 * 我当时是**把它改名成 `audit:`** 才让会计入 —— 那是绕过判据，不是修判据。
 *
 * 处置：把**全部** npm script 分四类（闸门自动 / 闸门人工 / 开发跑法 / 探测运维），
 * **未分类必须为 0**（`--gate` 时 exit 1）；并报"白名单幽灵条目"（登记了但脚本已删）。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PKG = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
const SRC = fs.readFileSync('scripts/audit_gate_coverage.mjs', 'utf8');

type Coverage = {
  classification: { counts: Record<string, number>; unclassified: string[]; ghost: string[] };
};
/**
 * **B5137 自我勘误**：本锁第一次跑整片时被 `check_evidence_isolation` 抓到 ——
 * 调用 `audit_gate_coverage.mjs` 没传落点开关，它会写 `docs/evidence/_tmp_b4030_gate_coverage.json`
 * （**tracking 证据**）⇒ "测试改写跟踪证据"。它是对的（B5093 同族）。
 * 现：一律传 `GATE_COVERAGE_OUT` 到临时目录。
 */
const EVIDENCE_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'b5137-ev-'));
const OUT = path.join(EVIDENCE_DIR, 'gate_coverage.json');
const run = (root?: string) => {
  const out = execFileSync(process.execPath, ['scripts/audit_gate_coverage.mjs', '--json'], {
    encoding: 'utf8',
    env: { ...(root ? { ...process.env, GATE_COVERAGE_ROOT: root } : process.env), GATE_COVERAGE_OUT: OUT },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  return JSON.parse(out.slice(out.indexOf('{'))) as Coverage;
};

describe('B5137 闸门覆盖率必须覆盖"全部 npm script"', () => {
  it('① 真跑：全部 npm script 都有分类，未分类 0，且四类之和等于脚本总数', () => {
    const j = run();
    const c = j.classification.counts;
    const total = Object.keys(PKG.scripts).length;
    expect(c.scripts).toBe(total);
    expect(c.gateAuto + c.gateManual + c.dev + c.manual).toBe(total);
    expect(c.unclassified).toBe(0);
    expect(j.classification.unclassified).toEqual([]);
  });

  it('② 反证·注入一个未登记脚本 ⇒ 未分类 1（判据不是恒真）', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'b5137-cov-'));
    const fake = { name: 'x', version: '0.0.0', scripts: { ...PKG.scripts, 'brand-new-gate': 'node nope.mjs' } };
    fs.writeFileSync(path.join(tmp, 'package.json'), JSON.stringify(fake, null, 2), 'utf8');
    const j = run(tmp);
    expect(j.classification.counts.unclassified).toBe(1);
    expect(j.classification.unclassified).toEqual(['brand-new-gate']);
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it('③ 反证·`--gate` 在未分类时 exit 1（否则"红"只是打印）', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'b5137-cov2-'));
    fs.writeFileSync(
      path.join(tmp, 'package.json'),
      JSON.stringify({ name: 'x', scripts: { ...PKG.scripts, 'brand-new-gate': 'node nope.mjs' } }, null, 2),
      'utf8',
    );
    let code = 0;
    try {
      execFileSync(process.execPath, ['scripts/audit_gate_coverage.mjs', '--gate'], {
        encoding: 'utf8',
        env: { ...process.env, GATE_COVERAGE_ROOT: tmp, GATE_COVERAGE_OUT: OUT },
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    } catch (e) {
      code = (e as { status?: number }).status ?? 1;
    }
    expect(code).toBe(1);
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it('④ 前提：`report:*` 类脚本若存在，必须被显式归类（不能靠改名躲过判据）', () => {
    const reportScripts = Object.keys(PKG.scripts).filter((n) => /^(report|probe|logs|trim|migrate):/.test(n));
    expect(reportScripts.length).toBeGreaterThan(0); // 现状：probe/logs/trim/migrate 都存在
    const j = run();
    const c = j.classification.counts;
    const known = (PKG.scripts ? Object.keys(PKG.scripts) : []).length;
    expect(c.unclassified).toBe(0);
    // 这些必须落进"闸门人工"或"探测运维"两类之一（即：**看得见**）
    expect(c.gateManual + c.manual).toBeGreaterThanOrEqual(reportScripts.length);
    expect(known).toBeGreaterThan(100);
  });

  it('⑤ 口径：分类判据必须在源码里写清四类，且幽灵条目只告警不阻断', () => {
    expect(SRC).toContain('B5137');
    expect(SRC).toContain('unclassified');
    expect(SRC).toContain('DEV_OPS');
    expect(SRC).toMatch(/if \(gate && out\.classification\.counts\.unclassified > 0\) process\.exit\(1\)/);
    // 幽灵只打 ⚠，不 exit
    expect(SRC).toContain('幽灵条目');
  });
});
