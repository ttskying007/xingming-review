/**
 * B4296 —— **"audit 没跑成" ≠ "audit 跑成且有漏洞"**（一次网络抖动不该拦住发布）
 *
 * 现场（2026-11-11）：`npm run preflight` 第 ⑦ 步 26.4s 后判红，提示
 * 「audit 输出里没有 metadata.vulnerabilities（npm 版本行为变化？）」；而单独跑
 * `node scripts/check_deps_audit.mjs` 立刻绿（11.6s）。
 * 复核：`npm audit --json` 在 **registry 不可达**时仍输出 JSON（`{"message":"502 Bad Gateway - POST …","method":"POST","uri":…}`）
 * 并以非 0 退出 ⇒ `runAudit()` 认为"拿到 JSON 就说明在线" ⇒ 走 `!counts` 的**阻断**分支，
 * 与文档规则「离线不阻断（`AUDIT_STRICT_NETWORK=1` 才严格）」相反。
 *
 * 处置：新增 `isAuditUnavailable(audit)` —— 有 `metadata.vulnerabilities` ⇒ 真跑成；
 * 否则看 `error` 或 npm 的裸错误体（message+uri 且含 502/ECONN/ENOTFOUND/401/403…）⇒ 视为"不可用"，
 * 走与离线一致的分支（默认 ⏭ 不阻断，`AUDIT_STRICT_NETWORK=1` 时 ✗ 阻断）。
 * **仍保留阻断**：有计数且 high/critical > 0 时必须红（本批不改这条）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { isAuditUnavailable, countsFromAudit, verdict } from '../../scripts/check_deps_audit.mjs';

const SCRIPT = fs.readFileSync('scripts/check_deps_audit.mjs', 'utf8');

const okAudit = { metadata: { vulnerabilities: { info: 0, low: 1, moderate: 12, high: 0, critical: 0, total: 13 } } };

describe('B4296 依赖审计的"不可用"判定', () => {
  it('① 有 metadata.vulnerabilities ⇒ 可用（哪怕全是 moderate）', () => {
    expect(isAuditUnavailable(okAudit)).toBe(false);
    expect(verdict(countsFromAudit(okAudit)).ok).toBe(true);
  });

  it('② npm 裸错误体（502 + uri）⇒ 不可用（本次 preflight 红的真身）', () => {
    const realShape = {
      message: '502 Bad Gateway - POST http://127.0.0.1:9/-/npm/v1/security/advisories/bulk',
      method: 'POST',
      uri: 'http://127.0.0.1:9/-/npm/v1/security/advisories/bulk',
      headers: { connection: ['keep-alive'] },
    };
    expect(isAuditUnavailable(realShape)).toBe(true);
  });

  it('③ {error:{code:ENOTFOUND}} 与 {error:{code:E401}} 都算不可用', () => {
    expect(isAuditUnavailable({ error: { code: 'ENOTFOUND', message: 'getaddrinfo ENOTFOUND registry.npmjs.org' } })).toBe(true);
    expect(isAuditUnavailable({ error: { code: 'E401', message: '401 Unauthorized' } })).toBe(true);
  });

  it('④ 既不认识又没计数 ⇒ **不猜**：仍按阻断处理（防 npm 行为变化被静默忽略）', () => {
    expect(isAuditUnavailable({ foo: 'bar' })).toBe(false);
    expect(verdict(countsFromAudit({ foo: 'bar' })).ok).toBe(false);
  });

  it('⑤ 真漏洞仍然阻断：high=2 ⇒ verdict.ok === false', () => {
    const bad = { metadata: { vulnerabilities: { info: 0, low: 0, moderate: 0, high: 2, critical: 0, total: 2 } } };
    expect(verdict(countsFromAudit(bad)).ok).toBe(false);
    expect(isAuditUnavailable(bad)).toBe(false); // 有计数，绝不能被当成"不可用"
  });

  it('⑥ 脚本里必须有"不可用 ⇒ 默认不阻断 / 严格才阻断"的执行分支', () => {
    expect(SCRIPT).toContain('if (isAuditUnavailable(audit)) {');
    expect(SCRIPT).toContain('const strict = process.env.AUDIT_STRICT_NETWORK === \'1\';');
    expect(SCRIPT).toMatch(/return strict \? 1 : 0;/);
  });

  it('⑦ 反证：把「不可用」误判成「可用」，② 会红（判据非恒真）', () => {
    const realShape = { message: '502 Bad Gateway - POST x', uri: '/-/npm/v1/security/advisories/bulk' };
    // 只要 isAuditUnavailable 的实现被删/改坏，这里就会退化成 false 并被下面的断言抓住
    expect(isAuditUnavailable(realShape)).toBe(true);
  });
});
