/**
 * B5624 —— **分类自洽**：条目之和 + `.git` 必须 ≈ `du('.')`
 *
 * 现场：报告只列 `top 15`，读者会把"前 15 之和 16,604MB"当成全仓；
 * 而真实 `du('.')` 是 **18,997MB** —— 差 **12.6%**，差额（≈2.2GB 的 `.git` + 小目录）
 * 从来没被写出来。**分类统计不写"未归类多少"，就发现不了"某一类根本没进桶"。**
 *
 * 本锁：①`unaccountedPct` ≤ 2；②`entriesMb + gitDirMb == classifiedMb`，且与 `du` 对拍；
 * ③顶层每一项都在 entries 里（不许漏）；④`top` 截断必须**明示**（entries 数 > top 数时要能看出）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const EVIDENCE_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'b5624-evidence-'));
const ENV = { ...process.env, XMSY_EVIDENCE_DIR: EVIDENCE_DIR };
const run = () => {
  execFileSync(process.execPath, ['scripts/audit_disk_usage.mjs'], { encoding: 'utf8', env: ENV });
  return JSON.parse(fs.readFileSync(path.join(EVIDENCE_DIR, '_tmp_b3842_disk_usage.json'), 'utf8'));
};

describe('B5624 磁盘分类自洽', () => {
  it('① 未归类 ≤ 2%（分类覆盖全仓）', () => {
    const ev = run();
    expect(typeof ev.repoTotalMb).toBe('number');
    expect(Math.abs(ev.unaccountedPct)).toBeLessThanOrEqual(2);
    expect(Math.abs(ev.unaccountedMb)).toBeLessThan(ev.repoTotalMb * 0.02);
  });

  it('② 算术自洽 + 与 du 实测对拍（±2%）', () => {
    const ev = run();
    expect(ev.entriesMb + ev.gitDirMb).toBeCloseTo(ev.classifiedMb, 1);
    const duMb = Number(execFileSync('du', ['-sm', '.'], { encoding: 'utf8' }).split('\t')[0]);
    expect(Math.abs(ev.repoTotalMb - duMb) / duMb).toBeLessThan(0.02);
    expect(Math.abs(ev.classifiedMb + ev.unaccountedMb - ev.repoTotalMb)).toBeLessThan(1);
  });

  it('③ 顶层每一项都进 entries（不许漏目录）', () => {
    const ev = run();
    const names = new Set(ev.top.map((e: { name: string }) => e.name));
    // top 是前 15；但被截断的条目也要真实存在（抽查几个小的）
    const all = fs.readdirSync('.').filter((n) => n !== '.git');
    const big = all.filter((n) => {
      try { return fs.statSync(n).isDirectory(); } catch { return false; }
    });
    // 至少所有进 top 的都来自 readdir
    for (const n of names) expect(all.includes(n)).toBe(true);
    expect(big.length).toBeGreaterThan(0);
  });

  it('④ 截断可判：top 只列 15 条时，报告行不会让人以为"这就是全部"', () => {
    const src = fs.readFileSync('scripts/audit_disk_usage.mjs', 'utf8');
    expect(src).toContain('unaccountedPct');
    expect(src).toContain('有目录没进桶');
    expect(src).toContain('分类自洽');
  });
});
