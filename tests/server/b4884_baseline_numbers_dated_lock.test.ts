import { describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { readAgentsCorpus } from '../../scripts/lib/agents_docs.mjs';

/**
 * B5065b —— **文件级超时**：本文件真跑 `preflight_code_hygiene` + 两个审计入口，
 * 实测 **61s**（单跑 61.95s，全量更慢），而 vitest 默认 `testTimeout` 是 **60s**
 * ⇒ **全量跑必红**（不是偶发，是阈值低于自身工作量）。
 * 口径（B4931/B4429）：重文件用**文件级** `vi.setConfig`（`describe(name, fn, timeout)` 本版本不生效）。
 *
 * **B5144 续**：本文件一度有**两处** `vi.setConfig`（180s 与 600s）—— 后者覆盖前者，
 * 表面上没问题，但任何"读第一个 testTimeout"的判据都会读到过期值（`b5135` ⑤ 就是这么被抓的）。
 * 现只保留下方**一处**（600s），并把原因写在那里。
 */

/**
 * B4884 —— 文档里的"门禁数字"必须**带批次/日期**，且能**从命令复现**
 *
 * 由来：B4883 发现"四片 ≈23,240"少算一片 —— 根因不是代码，是**引用口径**。
 * 同类风险：`AGENTS.md` 里"代码卫生 22/22 / 审计入口 71 / 判定型 32"这类数字
 * **加一个闸门就过期**，而读到的人会当成"当前状态"。
 *
 * 本批：
 * 1. `§15.71c` 的门禁数字**标"截至 B4880 的快照"**，并把**不变量**（三条恒为 0）与**会涨的数字**分开；
 * 2. 锁：①三个数字都能从命令复现（真跑）；②文档里那组数字**必须带"截至 B48xx"**；
 *    ③不变量恒为 0；④**反证**：把"截至"删掉，锁会红。
 */

const MD = 'AGENTS.md';

function runJson(cmd: string, args: string[]) {
  const out = execFileSync(process.execPath, [cmd, ...args], {
    encoding: 'utf8', timeout: 300_000,
    env: {
      ...process.env,
      GATE_COVERAGE_OUT: path.join(process.env.TEMP || '/tmp', `b4884_gc_${process.pid}.json`),
      GATE_EVIDENCE_OUT: path.join(process.env.TEMP || '/tmp', `b4884_ge_${process.pid}.json`),
    },
  });
  return JSON.parse(out.slice(out.indexOf('{')));
}

/**
 * B5135 —— 文件级超时 300s。
 *
 * 实测（整片并行跑 `server + utils` 共 3,795 用例时）：① 真跑 `preflight_code_hygiene.mjs`
 * 曾被拖到 **247s**（300s 后仍超时 ⇒ 现在 600s）。断言本身没错，是**环境争用**；
 * 代码卫生条目已涨到 31 条（含 lint / 批命 tsc / 性能预算），独占跑约 70–120s，并行下翻数倍。
 * 同 B5097 的处理（文件级 setConfig，不用逐条 it 参数）。
 */
vi.setConfig({ testTimeout: 600_000 });

describe('B4884 门禁数字要能复现、要带时间', () => {
  it('① 三个数字都能从命令复现（真跑）', () => {
    const hyg = execFileSync(process.execPath, ['scripts/preflight_code_hygiene.mjs'], {
      encoding: 'utf8', timeout: 600_000,
    });
    const m = hyg.match(/代码卫生：(\d+)\/(\d+) 条通过/);
    expect(m, '没拿到「代码卫生 X/Y 条通过」').toBeTruthy();
    const [pass, total] = [Number(m![1]), Number(m![2])];
    expect(pass).toBe(total);   // 当前应全通过

    const cov = runJson('scripts/audit_gate_coverage.mjs', ['--json']);
    expect(cov.total).toBeGreaterThanOrEqual(60);
    expect(cov.summary.uncovered).toBe(0);

    const ev = runJson('scripts/audit_gate_evidence.mjs', ['--json']);
    expect(ev.summary.gates).toBeGreaterThanOrEqual(30);
    expect(ev.summary.noRefutation).toBe(0);
  });

  it('② **文档里的门禁数字必须带「截至 B48xx」**（否则会被读成"当前"）', () => {
    const md = readAgentsCorpus(); // B5077：语料 = 主文件 + 历史归档
    const block = md.slice(md.indexOf('**五、门禁五条硬指标'), md.indexOf('**五、门禁五条硬指标') + 900);
    expect(block).toContain('截至 B48');
    // 反证：光秃秃的 `代码卫生 22/22` 不许原样出现（必须带"截至"）
    expect(block).not.toMatch(/^\s*代码卫生 \d+\/\d+ ｜/m);
  });

  it('③ **不变量必须恒为 0**（这三条不随批次变，可直接引用）', () => {
    const cov = runJson('scripts/audit_gate_coverage.mjs', ['--json']);
    expect(cov.summary.uncovered).toBe(0);
    const ev = runJson('scripts/audit_gate_evidence.mjs', ['--json']);
    expect(ev.summary.noRefutation).toBe(0);
    // 落点 / 剥注释 / 证据隔离 三条各自闸门 exit 0
    for (const s of ['scripts/audit_out_path_usage.mjs', 'scripts/audit_comment_strip_usage.mjs']) {
      execFileSync(process.execPath, [s, '--gate'], { encoding: 'utf8', timeout: 240_000 });
    }
  });

  it('④ **反证**：把"截至"删掉，② 的判据会红（不是恒真）', () => {
    const md = readAgentsCorpus(); // B5077：语料 = 主文件 + 历史归档
    const patched = md.replace(/截至 B4880/g, '');
    expect(patched).not.toBe(md);
    const block = patched.slice(patched.indexOf('**五、门禁五条硬指标'), patched.indexOf('**五、门禁五条硬指标') + 900);
    expect(block.includes('截至 B48')).toBe(false);   // 判据 ② 在这一份上必然失败
  });

  it('⑤ 复现命令写在文档里（读文档的人能自己核对）', () => {
    const md = readAgentsCorpus(); // B5077：语料 = 主文件 + 历史归档
    expect(md).toContain('node scripts/preflight_code_hygiene.mjs');
    expect(md).toContain('node scripts/audit_gate_coverage.mjs --json');
    expect(md).toContain('node scripts/audit_gate_evidence.mjs --json');
  });
});
