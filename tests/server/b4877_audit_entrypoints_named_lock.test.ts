import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

/**
 * B4877 —— 6 个审计脚本"跑在 preflight 里，但**没有自己的名字**"
 *
 * 由来：B4876 用"有没有 npm 入口"判断归属，顺带发现这 6 个
 * `audit_*.mjs` **只被 `preflight_code_hygiene.mjs` 里 spawn**、**没有独立 npm 入口**
 * ⇒ `audit_gate_coverage`（按 npm script 名收集）**看不见它们**
 * ⇒ 哪天有人从 `preflight_code_hygiene` 删掉一条，**没有任何闸门会红**。
 *
 * B3892 的口径：「凡长期留在仓里的检查，都应有一条**名字能自解释**的 npm 脚本入口，
 * 否则下个会话会以为没有闸门」—— 本批补齐 6 条。
 */

const NEW_ENTRIES: Array<[string, string]> = [
  ['audit:client-api-contract', 'scripts/audit_client_api_contract.mjs'],
  ['audit:evidence-verdict', 'scripts/audit_evidence_verdict.mjs'],
  ['audit:probe-name-convention', 'scripts/audit_probe_name_convention.mjs'],
  ['audit:probe-nav-click', 'scripts/audit_probe_nav_click.mjs'],
  ['audit:probe-verdict', 'scripts/audit_probe_verdict.mjs'],
  ['audit:route-table-precision', 'scripts/audit_route_table_precision.mjs'],
];

describe('B4877 审计脚本都要有"名字能自解释"的 npm 入口', () => {
  it('① 6 条 npm 入口都存在且指向真实脚本 + 带 --gate', () => {
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
    for (const [name, script] of NEW_ENTRIES) {
      expect(pkg.scripts[name], `缺 ${name}`).toBeTruthy();
      expect(pkg.scripts[name]).toContain(script);
      expect(pkg.scripts[name]).toContain('--gate');
      expect(fs.existsSync(script), `${script} 不存在`).toBe(true);
    }
  });

  it('② 它们**仍然**被 `preflight_code_hygiene` 调用（补入口不等于从门禁摘掉）', () => {
    const hygiene = fs.readFileSync('scripts/preflight_code_hygiene.mjs', 'utf8');
    for (const [, script] of NEW_ENTRIES) {
      expect(hygiene, `${script} 不在代码卫生门禁里了`).toContain(script.replace('scripts/', ''));
    }
  });

  it('③ `audit:gate-coverage` 现在看得见它们：入口 ≥68 且未覆盖 0', () => {
    const out = execFileSync(process.execPath, ['scripts/audit_gate_coverage.mjs', '--json'], {
      encoding: 'utf8', timeout: 240_000,
      env: { ...process.env, GATE_COVERAGE_OUT: require('node:path').join(require('node:os').tmpdir(), `b4877_${process.pid}.json`) },
    });
    const d = JSON.parse(out.slice(out.indexOf('{')));
    expect(d.total).toBeGreaterThanOrEqual(68);
    expect(d.summary.uncovered).toBe(0);
    const names = new Set((d.rows as Array<{ name: string }>).map((r) => r.name));
    for (const [name] of NEW_ENTRIES) expect(names, `${name} 不在覆盖率清单里`).toContain(name);
  });

  it('④ **反证**：`gate_coverage` 的收集判据是 npm 名 —— 没有入口的脚本确实看不见', () => {
    // 造一个"只有文件、没有 npm 入口"的假设：判据常量在源码里
    const src = fs.readFileSync('scripts/audit_gate_coverage.mjs', 'utf8');
    expect(src).toContain('CANDIDATE_PREFIX');
    expect(src).toMatch(/Object\.entries\(scripts\)/);
  });

  it('⑤ 6 条都能独立跑通（不依赖 preflight 的上下文）', () => {
    for (const [name, script] of NEW_ENTRIES) {
      // 直接跑脚本（不经过 npm）也能 exit 0
      execFileSync(process.execPath, [script, '--gate'], {
        encoding: 'utf8', timeout: 240_000,
        env: { ...process.env, GATE_COVERAGE_OUT: require('node:path').join(require('node:os').tmpdir(), `b4877r_${process.pid}.json`) },
      });
    }
  });
});
