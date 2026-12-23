/**
 * B4098 — 闸门反证必须**长效**（不依赖"基线 > 0"）
 *
 * B4097 现场：`b4091` 锁7 用 `CATCH_SWALLOW_BASELINE=0` 让"待裁定 > 0"成立；
 * 待裁定归零后 `0 > 0` 为假 ⇒ **反证永远绿（假绿）**。
 * 同类（B3869）：基线写死多处，清零时一次打红 5 个锁。
 *
 * 处置：这类反证改成**负数基线**（验"超基线必红"这个机制，与当前数值无关）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

const SCRIPT = 'scripts/audit_gate_evidence_durability.mjs';

const run = (env = {}) => spawnSync(process.execPath, [SCRIPT, '--gate'], {
  env: { ...process.env, GATE_DURABILITY_EVIDENCE: 'tests/fixtures/_audit_b4098/ev.json', ...env },
  encoding: 'utf8',
  timeout: 120000,
});

describe('B4098 反证长效性', () => {
  it('锁1：当前没有 fragile 反证（exit 0，基线 0）', () => {
    const r = run();
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('fragile）0');
  });

  it('锁2（真反证·验机制）：负数基线 ⇒ exit 1（0 > -1 必须红）', () => {
    const r = run({ GATE_DURABILITY_BASELINE: '-1' });
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('反证不要依赖');
  });

  it('锁3：b3942 的反证已改负数基线（B4098 实证修复）', () => {
    const src = fs.readFileSync('tests/server/b3942_dup_ratchet_in_preflight_lock.test.ts', 'utf8');
    expect(src).toContain("DUP_BASELINE: '-1'");
    // 只检查**代码行**（注释里保留"原写法是 '0'"的说明是刻意的，B3937：文档也是被锁引用的面，
    // 但这里的意图是"不要再用 0 做反证"，不是"不许提这个字符串"）
    const codeLines = src.split(String.fromCharCode(10)).filter((l) => !/^\s*(\*|\/\/)/.test(l));
    expect(codeLines.join(String.fromCharCode(10))).not.toContain("DUP_BASELINE: '0'");
  });

  it('锁4：已接进 preflight 代码卫生（有入口就必须自动跑）', () => {
    const p = fs.readFileSync('scripts/preflight_code_hygiene.mjs', 'utf8');
    expect(p).toContain('scripts/audit_gate_evidence_durability.mjs');
    expect(p).toContain('闸门反证长效性');
  });
});
