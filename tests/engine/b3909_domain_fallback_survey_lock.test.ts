/**
 * B3909 — 风水之外的**全域**静默兜底普查（verdict 档清零）
 *
 * 风水域已被 B3856–B3907 清到 `other 20`，但"缺数据落成具体结论"不是风水专有。
 * 复用同一份普查（`AUDIT_SCAN_DIRS`）逐域扫描 11 个命理域后，`verdict` 档（吉凶/格局/季节/旺衰/断语）
 * 共 10 处，本批全部收拾：神煞象义、月令十神描述、长生解读×2、月令季节、格局名、土旺档位、十神性格、斗首旺衰。
 *
 * 判据演进（B3909b）：**诚实的哨兵不算 verdict** —— "未判定/待考/未在表/不明/未定格"正是想要的答案，
 * 若把它们算进最高风险档，闸门会逼着人去改文案而不是改判断。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const GATE = 'scripts/audit_domain_fallbacks.mjs';
const ISO = 'tests/fixtures/_audit_b3909';
/** B5576：汇总证据进临时目录（此前写仓库内跟踪文件，墙钟一变工作区就脏）。 */
const SUMMARY = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'b3909-')), 'summary.json');

function run(env: Record<string, string> = {}) {
  let code = 0;
  let stdout = '';
  try {
    stdout = execFileSync(process.execPath, [GATE, '--gate-verdict'], {
      encoding: 'utf8',
      env: { ...process.env, AUDIT_SUMMARY_FILE: SUMMARY, ...env },
    });
  } catch (e) {
    code = (e as { status?: number }).status ?? 1;
    stdout = String((e as { stdout?: string }).stdout ?? '');
  }
  return { code, stdout };
}

describe('B3909 全域兜底普查', () => {
  it('锁1：verdict 档为 0（闸门 exit 0），且普查**不是恒空**', () => {
    const { code, stdout } = run();
    expect(code).toBe(0);
    expect(stdout).toContain('verdict 0');
    const summary = JSON.parse(fs.readFileSync(SUMMARY, 'utf8'));
    // B3994：原断言 `> 500` 是 B3909 建时的实测（536–650 处）；B3960–B3993 清了 246 处后总数 290。
    // 这里改为**结构性**断言：扫描确在做（总量仍上百 + 三档非空），否则“清零”可能只是扫描坏了。
    expect(summary.total).toBeGreaterThan(200);
    expect(summary.verdict).toBe(0);
    expect(summary.proper).toBe(0);
    expect(summary.numeric).toBeLessThanOrEqual(3);
    expect(summary.zeroish).toBeGreaterThan(100);
    expect(summary.verdict).toBe(0);
    // 每个域都跑到了（不是某个域 0 处 = 没扫到）
    for (const d of ['bazi', 'ziwei', 'huangji']) expect(summary.byDomain[d].total).toBeGreaterThan(3);
  });

  it('锁2（反证）：塞一个"缺数据给吉"的兜底 ⇒ gate exit 1', () => {
    const dir = `${ISO}/bad_domain`;
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      `${dir}/bad.ts`,
      [
        'const X_VERDICT: Record<string, string> = {',
        "  'a': '吉',",
        '};',
        "export const f = (k: string) => X_VERDICT[k] || '凶';",
        '',
      ].join(String.fromCharCode(10)),
    );
    try {
      // B5303：反证必须把 summary/报告都指到临时落点，否则会覆盖 git 里那份真报告
      const antiSummary = 'docs/evidence/_tmp_b3909_antiprobe.json';
      const antiDoc = 'docs/evidence/_tmp_b3909_antiprobe.md';
      const { code, stdout } = run({
        AUDIT_DOMAINS: 'bad',
        AUDIT_SCAN_DIR_OVERRIDE: dir,
        AUDIT_SUMMARY_FILE: antiSummary,
        AUDIT_DOC_FILE: antiDoc,
      });
      expect(code).toBe(1);
      expect(stdout).toContain('verdict 1');
      // 反证报告落在临时文件，且真的写到了那里
      expect(fs.readFileSync(antiDoc, 'utf8')).toContain('扫描域：bad');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
      fs.rmSync('docs/evidence/_tmp_b3909_antiprobe.json', { force: true });
      fs.rmSync('docs/evidence/_tmp_b3909_antiprobe.md', { force: true });
    }
  });

  it('锁3：报告与样本口径一致（10 处验证档的处置都在源码里）', () => {
    const doc = fs.readFileSync('docs/全域静默兜底普查_20261028.md', 'utf8');
    expect(doc).toContain('全域静默兜底普查');
    // B5303：反证跑完，正式报告不许变成「bad」扫描
    expect(doc).not.toContain('扫描域：bad');
    expect(doc).toContain('verdict');
    const checks: Array<[string, string]> = [
      ['src/engine/bazi/bazi_annual_reading.ts', '象义待考'],
      ['src/engine/bazi/bazi_liuyue.ts', "SEASON_MAP[monthZhi] ??"],
      ['src/engine/bazi/bazi_scoring.ts', '未定格'],
      ['src/engine/bazi/bazi_sishi_wangxiang.ts', "'未判定'"],
      ['src/engine/bazi/bazi_dayun_detail.ts', '运势未判定'],
      ['src/engine/bazi/bazi_taisui.ts', '运势未判定'],
      ['src/engine/bazi/bazi_verification.ts', '性格特征未判定'],
      ['src/engine/date_selection/doushou.ts', "wcx[doushouWuxing] ??"],
    ];
    for (const [file, needle] of checks) expect(fs.readFileSync(file, 'utf8'), file).toContain(needle);
  });
});
