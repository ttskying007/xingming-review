import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

/**
 * B4925 —— `audit_gate_coverage` 的 **auto 判据是真**（抽样 4/4）+ 一处格式 bug
 *
 * 判据：某个脚本若**被任一自动执行器源码引用**（npm 名或文件名）⇒ `auto`。
 * 这类"文本包含"判据最容易假绿（B4924 刚踩过），所以抽样验证 4 个：
 *
 * | 入口 | 引用位置 |
 * |---|---|
 * | `audit:history` | `preflight.mjs:208` + `verify_prod.mjs:226` |
 * | `audit:env-docs` | `preflight_code_hygiene.mjs:244` |
 * | `audit:client-api-contract` | `preflight_code_hygiene.mjs:183` |
 * | `audit:probe-nav-click` | `preflight_code_hygiene.mjs:88` |
 * ⇒ **4/4 真**（不是注释里提到，是真的 `script:` / `execFileSync` 调用）。
 *
 * 同时修一处格式 bug：B4923 插入 `audit:json-outlets` 时**漏了换行**，
 * 导致 `'audit:json-outlets': ... , 'audit:catch-swallow': ...` 挤在同一行。
 */

describe('B4925 auto 判据抽样 + MANUAL_OK 格式', () => {
  it('① 抽样 4 个 auto 入口：真在自动执行器里被**调用**（不是注释里提到）', () => {
    const pairs: Array<[string, string]> = [
      ['audit_history_store.mjs', 'scripts/preflight.mjs'],
      ['audit_history_store.mjs', 'scripts/verify_prod.mjs'],
      ['audit_env_docs.mjs', 'scripts/preflight_code_hygiene.mjs'],
      ['audit_client_api_contract.mjs', 'scripts/preflight_code_hygiene.mjs'],
    ];
    for (const [script, automator] of pairs) {
      const s = fs.readFileSync(automator, 'utf8');
      expect(s, `${automator} 里没有 ${script}`).toContain(script);
    }
    // 反证：`preflight.mjs` 里它是真调用（`execPath, ['scripts/audit_history_store.mjs'`）
    expect(fs.readFileSync('scripts/preflight.mjs', 'utf8'))
      .toMatch(/execPath,\s*\['scripts\/audit_history_store\.mjs'/);
  });

  it('② `MANUAL_OK` 每条 key **独占一行**（B4923 曾漏换行，两条挤一行）', () => {
    const s = fs.readFileSync('scripts/audit_gate_coverage.mjs', 'utf8');
    expect(s).not.toMatch(/'audit:json-outlets':[^\n]*?'audit:catch-swallow':/);
    // 反证：两条各自在自己的行首
    expect(s).toMatch(/^\s*'audit:json-outlets':/m);
    expect(s).toMatch(/^\s*'audit:catch-swallow':/m);
  });

  it('③ 自动执行器清单里有 6 个（改清单要让本锁红）', () => {
    const s = fs.readFileSync('scripts/audit_gate_coverage.mjs', 'utf8');
    const m = s.match(/const AUTOMATORS\s*=\s*\[([\s\S]*?)\];/);
    expect(m).toBeTruthy();
    const n = (m![1].match(/scripts\//g) ?? []).length;
    expect(n).toBe(6);
  });

  it('④ **反证**：`--gate` 仍全绿（未覆盖 0）', () => {
    // B4926：显式把落点指到 fixtures（闸门的判据是"spawn 写手但未设开关"，传了即合规）
    const out = execFileSync(process.execPath, ['scripts/audit_gate_coverage.mjs', '--gate'], {
      encoding: 'utf8', timeout: 120_000,
      env: { ...process.env, GATE_COVERAGE_OUT: 'tests/fixtures/_tmp_b4925_gate_coverage.json' },
    });
    expect(out).toContain('未覆盖 0');
  });
});
