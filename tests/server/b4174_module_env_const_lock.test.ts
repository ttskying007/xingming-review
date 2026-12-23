/**
 * B4174 — 模块级 env 常量必须**有测试钩子**（本月两次假红的形态）
 *
 * - B4171：`const TTL = Number(process.env.X ?? 60000)` ⇒ 测试改 env 不生效，锁3 假红；
 * - B4173：`const RPS = Number(process.env.Y ?? 2)` ⇒ `reset(0)` 改不动，锁3 实测仍等 506ms。
 *
 * 全仓 17 处此类常量；其中 `history.ts` 的 `HISTORY_IGNORE_DEVICE_PREFIXES` **是唯一没有钩子的**，
 * 且与 `request_context.ts:83` 的函数读取**不一致**（同变量两种读法）⇒ 已统一为函数读取。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';

const SCRIPT = 'scripts/audit_module_env_consts.mjs';

describe('B4174 模块级 env 常量的可测性', () => {
  it('锁1：审计脚本存在且当前**无缺口**（--gate 通过）', () => {
    expect(fs.existsSync(SCRIPT)).toBe(true);
    const out = execFileSync(process.execPath, [SCRIPT, '--json'], { encoding: 'utf8', maxBuffer: 8 << 20 });
    const j = JSON.parse(out);
    expect(j.needsFix).toBe(0);
    expect(j.total).toBeGreaterThan(10);   // 确有这类常量，不是扫描器失灵
  });

  it('锁2：`history.ts` 用**函数读取**（与 request_context 对齐），不再是模块常量', () => {
    const src = fs.readFileSync('server/routes/history.ts', 'utf8');
    expect(src).toContain('const historyIgnoreDevicePrefixes = ()');
    expect(src).toContain('historyIgnoreDevicePrefixes().some(');
    // 不许再出现"顶层 const ... process.env.HISTORY_IGNORE_DEVICE_PREFIXES"
    expect(src).not.toMatch(/^const HISTORY_IGNORE_DEVICE_PREFIXES =/m);
  });

  it('锁3（反证）：压低基线 ⇒ 闸门必须 exit 1（不是"永远绿"）', () => {
    // 把基线设成 -1 ⇒ needsFix(0) > -1 ⇒ 必须红
    const r = spawnSync(process.execPath, [SCRIPT, '--gate'], {
      encoding: 'utf8', env: { ...process.env, MODULE_ENV_CONST_BASELINE: '-1' },
    });
    expect(r.status).toBe(1);
    expect(`${r.stdout}${r.stderr}`).toMatch(/不许新增|基线 -1/);
  });

  it('锁4：两处读**同一个变量**（防止一边改了名字另一边漏掉）', () => {
    const a = fs.readFileSync('server/routes/history.ts', 'utf8');
    const b = fs.readFileSync('server/request_context.ts', 'utf8');
    expect(a).toContain('process.env.HISTORY_IGNORE_DEVICE_PREFIXES');
    expect(b).toContain('process.env.HISTORY_IGNORE_DEVICE_PREFIXES');
  });
});
