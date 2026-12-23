import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { stripComments } from '../../scripts/lib/comment_strip.mjs';

/**
 * B4913 —— **测试里 spawn 真探针 = 潜在出站**（B3831d「重 e2e 必须零出站」）
 *
 * 逐个人工核对 4 处（全仓只有 4 个测试真的 spawn `scripts/probe_*`），三种安全形态：
 *
 * | 测试 | 形态 | 为什么不出站 |
 * |---|---|---|
 * | `b3714` | `PROBE_SELFTEST=1` | 打**不存在的路径** ⇒ 只验证"扫描器能抓到违规" |
 * | `b4397` | `PROBE_PASS: 'definitely-wrong'` | 登录必然失败 ⇒ 提前退出 |
 * | `b4832` | `it.skipIf(LIVE_PROBE !== '1')` | 默认跳过（B3494 约定） |
 * | `b4244` | **不是真 spawn** | 它只是 `expect(SMOKE).toContain("spawn(...")` 读源码 |
 *
 * ⇒ **负结论**：没有"测试默认就会真出站"的探针。
 * 本锁把 4 处的安全形态各钉一条，防止将来把 `skipIf` 删掉。
 */

const ROOT = process.cwd();

/** 找出真的 spawn/exec 了 `scripts/probe_*` 的测试文件（排除"只在字符串里提到"的） */
function realSpawners(): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { walk(p); continue; }
      if (!e.name.endsWith('.test.ts') && !e.name.endsWith('.test.tsx')) continue;
      const src = fs.readFileSync(p, 'utf8');
      /**
       * 真 spawn 的形态：`spawn/exec(process.execPath, ['scripts/probe_…'`。
       * ⚠️ 必须**先抹掉字符串字面量** —— 否则 `expect(SMOKE).toContain("spawn(process.execPath, ...[")`
       * 这种"字符串里提到 spawn"会被误判成真 spawn（本批实测两次）。
       * B4914：改用 `maskStringLiterals`（单一真源，别再手工剔 `expect` 行）。
       */
      /**
       * 为什么这里**不用** `maskStringLiterals`（B4914 有它，本文件不用）：
       * 抹掉字符串会把 `'scripts/probe_…'`（探针路径）一起抹掉，于是"spawn 的是不是探针"判不出来；
       * 而改成"①真 spawn + ②文件里提到 probe"又太宽 —— 实测把 `b4008`/`b4348`/`b4363`
       * （spawn 的是 `health_patrol` / `audit_*`）也算了进来。
       *
       * 这里要的是"**同一个调用里的字面量**"，所以组合两件事：
       * `stripComments`（剥注释）+ **剔除断言行**（`expect(…)` 里的同形字符串是"证据"而非"调用"）。
       */
      const NL = String.fromCharCode(10);
      const code = stripComments(src).split(NL).filter((l) => !/^\s*expect\(/.test(l)).join(NL);
      if (/(?:spawn|execFileSync|execSync)\(\s*process\.execPath\s*,\s*\[\s*'scripts\/probe_/.test(code)) {
        out.push(path.relative(ROOT, p).split(String.fromCharCode(92)).join('/'));
      }
    }
  };
  walk(path.join(ROOT, 'tests'));
  return out;
}

describe('B4913 测试里 spawn 探针的安全性', () => {
  it('① 全仓只有 **3 处**真 spawn（第 4 处 b4244 只是字符串里提到 —— ⑤ 反证）', () => {
    expect(realSpawners().sort()).toEqual([
      'tests/server/b3714_api_input_sweep_gate_lock.test.ts',
      'tests/server/b4397_mutation_sweep_lock.test.ts',
      'tests/server/b4832_mutation_baseline_na_lock.test.ts',
    ]);
  });

  it('② `b3714` 走 `PROBE_SELFTEST=1`（打不存在的路径，不出站）', () => {
    const s = fs.readFileSync('tests/server/b3714_api_input_sweep_gate_lock.test.ts', 'utf8');
    expect(s).toContain("PROBE_SELFTEST: '1'");
  });

  it('③ `b4397` 用错密码（登录必失败 ⇒ 提前退出）', () => {
    const s = fs.readFileSync('tests/server/b4397_mutation_sweep_lock.test.ts', 'utf8');
    expect(s).toContain("PROBE_PASS: 'definitely-wrong'");
  });

  it('④ `b4832` 有 `skipIf`（默认不跑，B3494 约定）', () => {
    const s = fs.readFileSync('tests/server/b4832_mutation_baseline_na_lock.test.ts', 'utf8');
    expect(s).toMatch(/it\.skipIf\(process\.env\.LIVE_PROBE !== '1'\)/);
  });

  it('⑤ **反证**：`b4244` 不是真 spawn（它是 `expect(...).toContain("spawn(...")`）', () => {
    const s = fs.readFileSync('tests/server/b4244_mingli_panel_content_lock.test.ts', 'utf8');
    expect(s).toContain('expect(SMOKE).toContain');
    // 真 spawn 必须带 process.execPath 实参；b4244 里没有
    // 与 ① 同口径：剥注释 + 剔除断言行
    const NL2 = String.fromCharCode(10);
    const code = stripComments(s).split(NL2).filter((l) => !/^\s*expect\(/.test(l)).join(NL2);
    expect(code).not.toMatch(/(?:spawn|execFileSync|execSync)\(\s*process\.execPath\s*,\s*\[\s*'scripts\/probe_/);
  });
});
