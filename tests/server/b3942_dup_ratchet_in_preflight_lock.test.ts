/**
 * B3942 — 重复导出函数棘轮（8）接进 preflight
 *
 * 由来：B3924 建立了普查与棘轮锁（`b3924`），但那只是**单测里**的约束；
 * B3929–B3936 四次收敛把数字压到 8 之后，需要一个"每次发版都会跑"的闸门，
 * 否则这条不变量仍靠"记得跑 vitest"。
 *
 * 口径：`DUP_BASELINE` 可覆盖（演练用），基线必须与 `b3924` 的单测基线一致（单一真源精神：改一处、两边同步）。
 */
import { describe, it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';

const PRE = fs.readFileSync('scripts/preflight.mjs', 'utf8');
const SCRIPT = fs.readFileSync('scripts/audit_duplicate_engine_functions.mjs', 'utf8');
const LOCK = fs.readFileSync('tests/engine/b3924_duplicate_engine_functions_lock.test.ts', 'utf8');
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };

describe('B3942 重复函数棘轮进门禁', () => {
  it('锁1：preflight 里有这一步，且排在 build 之前（纯静态先跑）', () => {
    const iDup = PRE.indexOf("'--gate-dup'");
    const iBuild = PRE.indexOf("['run', 'build']") >= 0 ? PRE.indexOf("['run', 'build']") : PRE.indexOf("'vite build + server bundle'");
    expect(iDup).toBeGreaterThan(-1);
    expect(iBuild).toBeGreaterThan(-1);
    expect(iDup).toBeLessThan(iBuild);
  });

  it('锁2：脚本支持 --gate-dup 与 DUP_BASELINE 覆盖（演练用）', () => {
    expect(SCRIPT).toContain("process.argv.includes('--gate-dup')");
    expect(SCRIPT).toContain('process.env.DUP_BASELINE');
    expect(SCRIPT).toContain('process.exit(1)');
  });

  it('锁3：两处基线同为 8（改一处必须同步另一处）', () => {
    expect(pkg.scripts['audit:dup-functions:gate']).toBe('node scripts/audit_duplicate_engine_functions.mjs --gate-dup');
    expect(SCRIPT).toContain('Number(process.env.DUP_BASELINE || 8)');
    expect(LOCK).toContain('const BASELINE = 8;');
  });

  it('锁4（B4037·真反证 / B4098 长效化）：**负数基线** ⇒ 闸门立刻红（验判据机制，不依赖基线非零）', () => {
    /**
     * B4098 — 原写法用 `DUP_BASELINE: '0'` 让"重复数 > 0"成立；
     * **一旦重复函数真降到 0，`0 > 0` 为假 ⇒ 这条反证永远绿（假绿）**。
     * 改负基线 = 验"超基线必红"这个机制，与当前数值无关。
     */
    const r = spawnSync(process.execPath, ['scripts/audit_duplicate_engine_functions.mjs', '--gate-dup'], {
      // B4927：显式落点（闸门判据）
      env: { ...process.env, DUP_OUT: 'tests/fixtures/_tmp_b3942_dup.json', DUP_BASELINE: '-1' },
      encoding: 'utf8',
    });
    expect(r.status).toBe(1);
    // 并且要能说出"超了多少"，不是静默 exit 1
    const out = String(r.stdout ?? '') + String(r.stderr ?? '');
    expect(out.length).toBeGreaterThan(20);
  });
});
