/**
 * B3687 锁：依赖安全门禁（把 "audit = 0" 从"今天做到了"变成"每天都会被告知"）
 *
 * 由来：2026-10-25 一天内把 `npm audit` 从 8 项（high 4）压到 **0**（B3685/B3686），
 * 但**没有任何机制阻止它悄悄涨回去**——一次 `npm i` 拉进新传递依赖就够了。
 *
 * 判据：critical/high > 0 → 失败；moderate/low → 只提示；离线 → 不阻断（`AUDIT_STRICT_NETWORK=1` 时严格）。
 * 锁用 `AUDIT_JSON_FILE` 喂假 audit JSON，跑真逻辑、不联网。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { countsFromAudit, verdict } from '../../scripts/check_deps_audit.mjs';

const ROOT = process.cwd();
const SCRIPT = path.join(ROOT, 'scripts', 'check_deps_audit.mjs');

function auditJson(counts: Record<string, number>) {
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  return JSON.stringify({ auditReportVersion: 2, vulnerabilities: {}, metadata: { vulnerabilities: { ...counts, total } } });
}

function runWith(json: string, env: Record<string, string> = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b3687-'));
  const file = path.join(dir, 'audit.json');
  fs.writeFileSync(file, json, 'utf8');
  const r = spawnSync(process.execPath, [SCRIPT, '--json'], {
    cwd: ROOT, encoding: 'utf8',
    env: { ...process.env, AUDIT_JSON_FILE: file, PREFLIGHT_SKIP_AUDIT: '', ...env },
  });
  fs.rmSync(dir, { recursive: true, force: true });
  return { code: r.status, out: `${r.stdout ?? ''}`, err: `${r.stderr ?? ''}` };
}

describe('B3687 依赖安全门禁', () => {
  it('锁1：0 漏洞 → 通过（exit 0）', () => {
    const r = runWith(auditJson({ info: 0, low: 0, moderate: 0, high: 0, critical: 0 }));
    expect(r.code).toBe(0);
    expect(JSON.parse(r.out.trim().split('\n').pop()!).ok).toBe(true);
  });

  it('锁2：有 high → **失败**（exit 1，并说明是 high）', () => {
    const r = runWith(auditJson({ info: 0, low: 0, moderate: 0, high: 2, critical: 0 }));
    expect(r.code).toBe(1);
    const j = JSON.parse(r.out.trim().split('\n').pop()!);
    expect(j.ok).toBe(false);
    expect(j.reason).toContain('high 2');
  });

  it('锁3：有 critical → 失败（优先报 critical）', () => {
    const r = runWith(auditJson({ info: 0, low: 0, moderate: 1, high: 1, critical: 1 }));
    expect(r.code).toBe(1);
    expect(JSON.parse(r.out.trim().split('\n').pop()!).reason).toContain('critical 1');
  });

  it('锁4：只有 moderate → **提示不阻断**（传递依赖可能暂无修复版）', () => {
    const r = runWith(auditJson({ info: 0, low: 0, moderate: 3, high: 0, critical: 0 }));
    expect(r.code).toBe(0);
    const j = JSON.parse(r.out.trim().split('\n').pop()!);
    expect(j.ok).toBe(true);
    expect(j.reason).toContain('moderate');
  });

  it('锁5：audit 输出缺 metadata.vulnerabilities → 失败（不许"读不到就当没事"）', () => {
    const r = runWith(JSON.stringify({ auditReportVersion: 2, vulnerabilities: {} }));
    expect(r.code).toBe(1);
  });

  it('锁6：纯函数 —— countsFromAudit / verdict 语义固定', () => {
    expect(countsFromAudit({ metadata: { vulnerabilities: { info: 0, low: 1, moderate: 2, high: 3, critical: 4 } } }))
      .toEqual({ info: 0, low: 1, moderate: 2, high: 3, critical: 4, total: 10 });
    expect(countsFromAudit({})).toBe(null);
    expect(verdict({ info: 0, low: 0, moderate: 0, high: 0, critical: 0, total: 0 })).toEqual({ ok: true, reason: '0 项漏洞' });
    expect(verdict(null).ok).toBe(false);
  });

  it('锁7：已接进 preflight（第 ⑦ 步）+ 可临时跳过', () => {
    const pf = fs.readFileSync(path.join(ROOT, 'scripts', 'preflight.mjs'), 'utf8');
    expect(pf).toContain('check_deps_audit.mjs');
    expect(pf).toContain('依赖安全');
    const skip = runWith(auditJson({ info: 0, low: 0, moderate: 0, high: 5, critical: 5 }), { PREFLIGHT_SKIP_AUDIT: '1' });
    expect(skip.code).toBe(0);
    expect(skip.out).toContain('跳过');
  });
});
