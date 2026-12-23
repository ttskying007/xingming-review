/**
 * B4030 — **闸门覆盖率**：有 npm 入口的审计脚本，要么被自动执行，要么写明为什么不能
 *
 * 由来（B3791 同族）：「没有读者的观测等于没有观测」。
 * 本仓有 28 个 `audit:*` / `check*` / `patrol*` / `verify:*` 入口，其中
 * `audit:require:gate` / `audit:unused-exports:gate` 建好后**只在会话里手动跑过** ——
 * 发布路径上没有任何强制，等于没有。
 *
 * 本锁：① 覆盖率闸门当前通过（未覆盖 0）；② 反证（未覆盖会红）；③ 白名单理由必须点到具体限制
 * ④ 新闸门已接进 `preflight_code_hygiene`（且它是 preflight 的一步）。
 */
import { describe, it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const OUT = path.join('tests/fixtures', '_audit_b4030', 'gate_coverage.json');

function run(env?: Record<string, string>): { code: number; json?: any } {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  const e = { ...process.env, GATE_COVERAGE_OUT: OUT, ...(env ?? {}) };
  const r = spawnSync(process.execPath, ['scripts/audit_gate_coverage.mjs', '--gate'], { env: e, encoding: 'utf8' });
  let json: any = null;
  try { json = JSON.parse(fs.readFileSync(OUT, 'utf8')); } catch { /* ignore */ }
  return { code: r.status ?? 1, json };
}

describe('B4030 闸门覆盖率', () => {
  it('锁1：当前未覆盖 0（每个入口要么自动执行、要么写明人工理由）', () => {
    const { code, json } = run();
    expect(code).toBe(0);
    expect(json?.summary?.uncovered).toBe(0);
    expect(json?.total).toBeGreaterThan(20);   // 扫描面不为空
    expect(json?.summary?.auto).toBeGreaterThan(15);
  });

  it('锁2：人工白名单的每条都写了理由（不许只列名字）', () => {
    const { json } = run();
    const manual = (json?.rows ?? []).filter((r: { verdict: string }) => r.verdict === 'manual-ok');
    expect(manual.length).toBeGreaterThan(2);
    for (const r of manual) {
      expect(typeof r.reason).toBe('string');
      expect(r.reason.length).toBeGreaterThan(12);
    }
  });

  it('锁3（反证）：临时塞一个无理由的新入口 ⇒ exit 1 并点名', () => {
    const pkgFile = 'package.json';
    const orig = fs.readFileSync(pkgFile, 'utf8');
    try {
      const pkg = JSON.parse(orig);
      pkg.scripts['audit:_tmp_b4030_probe'] = 'node scripts/does_not_matter.mjs';
      fs.writeFileSync(pkgFile, JSON.stringify(pkg, null, 2), 'utf8');
      const { code, json } = run();
      expect(code).toBe(1);
      expect(json?.summary?.uncovered).toBeGreaterThanOrEqual(1);
      expect((json?.rows ?? []).some((r: { name: string }) => r.name === 'audit:_tmp_b4030_probe')).toBe(true);
    } finally {
      fs.writeFileSync(pkgFile, orig, 'utf8');
    }
  });

  it('锁4：代码卫生步骤已接进 preflight（否则新闸门又会退化成“有入口没人跑”）', () => {
    const pre = fs.readFileSync('scripts/preflight.mjs', 'utf8');
    expect(pre).toContain('scripts/preflight_code_hygiene.mjs');
    const hygiene = fs.readFileSync('scripts/preflight_code_hygiene.mjs', 'utf8');
    expect(hygiene).toContain('audit_require_usage.mjs');
    expect(hygiene).toContain('audit_unused_exports.mjs');
    expect(hygiene).toContain('audit_gate_coverage.mjs');
  });
});
