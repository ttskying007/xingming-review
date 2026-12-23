/**
 * B4584 —— 依赖高危的**带期限豁免**：未登记必红、过期必红、critical 不许豁免
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { AUDIT_ALLOW, classifyVulnerabilities, todayIso } from '../../scripts/lib/deps_audit_allow.mjs';

describe('B4584 依赖豁免表', () => {
  it('① 12 项 high 全在豁免表里（分诊只放行已登记项）', () => {
    const vulns: Record<string, unknown> = {};
    for (const a of AUDIT_ALLOW) vulns[a.pkg] = { severity: a.severity };
    const r = classifyVulnerabilities(vulns, AUDIT_ALLOW, '2026-11-17');
    expect(r.blocking).toEqual([]);
    expect(r.expired).toEqual([]);
    expect(r.allowed).toHaveLength(AUDIT_ALLOW.length);
  });

  it('② 未登记的 high ⇒ 阻断；critical ⇒ 即使登记也不得豁免（不在表里 ⇒ 阻断）', () => {
    const r = classifyVulnerabilities(
      { 'new-high': { severity: 'high' }, 'some-crit': { severity: 'critical' } },
      AUDIT_ALLOW,
      '2026-11-17',
    );
    expect(r.blocking).toContain('new-high');
    expect(r.blocking).toContain('some-crit');
  });

  it('③ 过期 ⇒ expired 非空（门禁会因此重新红）', () => {
    const r = classifyVulnerabilities({ picomatch: { severity: 'high' } }, AUDIT_ALLOW, '2027-06-01');
    expect(r.expired).toContain('picomatch');
    expect(r.allowed[0].expired).toBe(true);
  });

  it('④ 每条豁免都必须写清 path + reason + recheckBy（防"白名单空转"）', () => {
    for (const a of AUDIT_ALLOW) {
      expect(a.path.length, a.pkg).toBeGreaterThan(8);
      expect(a.reason.length, a.pkg).toBeGreaterThan(20);
      expect(a.recheckBy).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(a.severity).toBe('high');   // critical 不许进这张表
    }
  });

  it('⑤ 门禁接线：脚本真的用豁免表，且过期分支存在', () => {
    const src = fs.readFileSync('scripts/check_deps_audit.mjs', 'utf8');
    expect(src).toContain('classifyVulnerabilities');
    expect(src).toContain('cls.expired');
    expect(src).toContain('cls.blocking');
  });

  it('⑥ 反证：今天（真实今天）若已过期 ⇒ classify 会报 expired（判据不是恒 false）', () => {
    const fake = [{ ...AUDIT_ALLOW[0], recheckBy: '2000-01-01' }];
    const r = classifyVulnerabilities({ [fake[0].pkg]: { severity: 'high' } }, fake, todayIso());
    expect(r.expired).toHaveLength(1);
  });
});
