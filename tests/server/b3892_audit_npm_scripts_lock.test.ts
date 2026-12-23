/**
 * B3892 — 闸门脚本必须有 npm 入口（"有闸门"≠"找得到闸门"）
 *
 * 今天新建的五个闸门/清理脚本此前只能手打 `node scripts/xxx.mjs`，下个会话很难确认有哪几个闸门。
 * 本锁保证：①六条 npm 脚本都在；②每条都指向**存在**的脚本文件；③闸门类脚本带 `--gate` 的版本存在。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };

const EXPECTED: Record<string, string> = {
  'audit:fallbacks': 'scripts/audit_fengshui_silent_fallbacks.mjs',
  'audit:fallbacks:gate': 'scripts/audit_fengshui_silent_fallbacks.mjs --gate',
  'audit:fallback-compare': 'scripts/audit_fallback_comparisons.mjs --gate',
  'audit:fallback-domains': 'scripts/check_fallback_whitelist_domains.mjs',
  'audit:fallback-domains:gate': 'scripts/check_fallback_whitelist_domains.mjs --classify --gate',
  'prune:tmp': 'scripts/prune_tmp_artifacts.mjs',
  'audit:evidence-isolation': 'scripts/check_evidence_isolation.mjs --gate',
  // B4005：本会话新增/此前漏登记的三条 —— “有闸门”必须同时“找得到闸门”（B3892 本意）
  'audit:domain-fallbacks:gate': 'scripts/audit_domain_fallbacks.mjs --gate-verdict --gate-proper --gate-numeric',
  'audit:ternary-else': 'scripts/audit_ternary_else_fallbacks.mjs --gate',
  'audit:zeroish': 'scripts/audit_zeroish_fallbacks.mjs --gate',
  'audit:hidden-modules': 'scripts/audit_hidden_module_readiness.mjs',
  'audit:smoke-coverage': 'scripts/audit_smoke_panel_coverage.mjs',
  // B4574：截断可见性闸门（导出/报告的 slice 必须带提示）
  'audit:truncation': 'scripts/audit_truncation_visibility.mjs',
};

describe('B3892 闸门 npm 入口', () => {
  it('锁1：六条脚本都登记且指向真实文件', () => {
    for (const [name, cmd] of Object.entries(EXPECTED)) {
      expect(pkg.scripts[name], `缺 npm 脚本 ${name}`).toBe(`node ${cmd}`);
      const file = cmd.split(' ')[0];
      expect(fs.existsSync(file), `${name} 指向的文件不存在：${file}`).toBe(true);
    }
  });

  it('锁2：闸门类都保留"不带 --gate"的只读版本（便于看清单）', () => {
    expect(pkg.scripts['audit:fallbacks']).not.toContain('--gate');
    expect(pkg.scripts['audit:fallback-domains']).not.toContain('--gate');
    expect(pkg.scripts['audit:fallbacks:gate']).toContain('--gate');
    expect(pkg.scripts['audit:fallback-domains:gate']).toContain('--classify --gate');
  });

  it('锁3：审计总报告里有复跑清单（第九节），且提到 npm 命令', () => {
    const md = fs.readFileSync('docs/风水兜底审计总报告_20261028.md', 'utf8');
    expect(md).toContain('## 九、复跑命令');
    expect(md).toContain('npm run audit:fallbacks');
    expect(md).toContain('npm run prune:tmp');
  });
});
