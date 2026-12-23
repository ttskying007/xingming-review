/**
 * B4388 —— **"自报了，但格式不对"= 没自报**；且两处判据曾经不一致（可被伪造）
 *
 * ① `smoke_prod` 传 `PROBE_NAME: 'smoke-prod-sweep'`（不含 `probe-` 前缀）⇒ 被 B4379 约定拒绝
 *    ⇒ `user_activity-20261113` 当天 **1,585 条 400**（20 点后仍有 490 条）没有 `probe:true`。
 * ② `server/request_context.ts` 的 `PROBE_NAME_RE` 是 `/^[A-Za-z0-9._-]{2,40}$/`（**任意名字**），
 *    而 `server_errors` 的 `req.probe` 由它决定、`verify:prod` 第⑥条会**忽略**探针行
 *    ⇒ 任何客户端发 `x-probe-name: whatever` 就能让真错误被跳过（B3694「归因不到从严」被绕开）。
 *
 * 判据（行为级 + 闸门级）：
 *  ① `readProbeName()`：`probe-*` / `b3709-sweep` 接受；`whatever` / `smoke-prod-sweep` 拒绝（返回 undefined）；
 *  ② `smoke_prod.mjs` 的 `PROBE_NAME` 必须是合规名；
 *  ③ 闸门 `audit_probe_name_convention.mjs`：干净树 exit 0、注入坏名 exit 1（真反证）；
 *  ④ 服务端两处源码都含同一约定片段（不许再各写一份）。
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const RC = fs.readFileSync('server/request_context.ts', 'utf8');

describe('B4388 探针自报名必须符合约定', () => {
  it('① readProbeName：合规名接受、任意名拒绝（伪造不了归因）', async () => {
    const mod: any = await import('../../server/request_context.ts');
    expect(mod.readProbeName({ 'x-probe-name': 'probe-smoke-sweep' })).toBe('probe-smoke-sweep');
    expect(mod.readProbeName({ 'x-probe-name': 'b3709-sweep' })).toBe('b3709-sweep');
    expect(mod.readProbeName({ 'x-probe-name': 'whatever' })).toBeUndefined();
    expect(mod.readProbeName({ 'x-probe-name': 'smoke-prod-sweep' })).toBeUndefined();
    expect(mod.readProbeName({ 'x-probe-name': '   ' })).toBeUndefined();
    expect(mod.readProbeName(undefined)).toBeUndefined();
  });

  it('② smoke_prod 的自报名合规（原值 smoke-prod-sweep 会被服务端拒绝）', () => {
    const smoke = fs.readFileSync('scripts/smoke_prod.mjs', 'utf8');
    const m = smoke.match(/PROBE_NAME:\s*'([^']+)'/);
    expect(m).toBeTruthy();
    expect(/^(?:probe[-_]|b\d{3,4})/i.test(m![1])).toBe(true);
    expect(m![1]).not.toBe('smoke-prod-sweep');
  });

  it('③ 反证：闸门对坏名字必须 exit 1（干净树 exit 0）', () => {
    const run = (extraDir?: string) => {
      try {
        execFileSync(process.execPath, ['scripts/audit_probe_name_convention.mjs', '--gate'], {
          env: { ...process.env, ...(extraDir ? { PROBE_NAME_EXTRA_DIR: extraDir } : {}), PROBE_NAME_EVIDENCE: 'tests/fixtures/_b4388_probe_names.json' },
          stdio: 'pipe',
        });
        return 0;
      } catch (e: any) { return e.status ?? 1; }
    };
    const dir = 'tests/fixtures/_b4388_drill';
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(`${dir}/bad.mjs`, "const H = { 'x-probe-name': 'not-ours' };\n", 'utf8');
    try {
      expect(run()).toBe(0);
      expect(run(dir)).toBe(1);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
      fs.rmSync('tests/fixtures/_b4388_probe_names.json', { force: true });
    }
  });

  it('④ 服务端两处都使用同一约定片段（判据复制两份必然漂移，B4348）', async () => {
    const snippet = String.raw`(?:probe[-_]|b\d{3,4})`;
    expect(RC).toContain(snippet);
    expect(fs.readFileSync('server/middleware/activityLog.ts', 'utf8')).toContain(snippet);
    // 宽松判据不许回来 —— **必须剥注释**：本批的说明文字里就引用了旧写法（B3905/B3897 同款）
    const { stripComments } = await import('../../scripts/audit_probe_name_convention.mjs');
    expect(stripComments(RC)).not.toContain('A-Za-z0-9._-]{2,40}$/');
  });
});
