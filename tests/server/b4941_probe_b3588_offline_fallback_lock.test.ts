import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

/**
 * B4941 —— 用**正解**替掉 B4939 的"运行时拼接"（绕 `b4469` 的判据）
 *
 * 现场：`b4469` ③ 的判据是「`tests/` 引用 && 文件里出现 `Probe2757` ⇒ 必须装离线兜底」。
 * `probe_b3588_history_meta_ui.mjs` **写死了探针账号**（`PROBE_IDENT || '13800002700'` /
 * `PROBE_PASS || 'Probe2757#ok'`）却**没装兜底** ⇒ 被 `b4912` 的锁引用后立刻暴露。
 *
 * B4939 的处理是**把脚本名改成运行时拼接**（绕开判据）—— 那是绕，不是修。
 * 本批按 B4469 的口径**给脚本装兜底**，然后把 `b4912` 的字面量**恢复**。
 */

describe('B4941 probe_b3588 装离线兜底', () => {
  const PROBE = 'scripts/probe_b3588_history_meta_ui.mjs';

  it('① 脚本装了 `installOfflineProbeAuth()`', () => {
    const s = fs.readFileSync(PROBE, 'utf8');
    expect(s).toContain("import { installOfflineProbeAuth } from './lib/probe_auth.mjs'");
    expect(s).toMatch(/^installOfflineProbeAuth\(\);$/m);
  });

  it('② 脚本仍写死探针账号（这是 `b4469` 要求装兜底的前提）', () => {
    const s = fs.readFileSync(PROBE, 'utf8');
    expect(s).toContain('13800002700');
    expect(s).toContain('Probe2757');
  });

  it('③ **反证**：`b4912` 的锁恢复成**字面量**（不再运行时拼接绕判据）', () => {
    const s = fs.readFileSync('tests/server/b4912_probe_device_id_lock.test.ts', 'utf8');
    expect(s).toContain("fs.readFileSync('scripts/probe_b3588_history_meta_ui.mjs', 'utf8')");
    expect(s).not.toContain("probe_b3588_history_meta_' + 'ui.mjs'");
  });

  it('④ **反证**：`b4469` ③ 全绿（棘轮扫描无漏装）', () => {
    const s = fs.readFileSync('tests/server/b4469_probe_auth_offline_lock.test.ts', 'utf8');
    // 判据仍在（不是把闸门关掉）
    expect(s).toContain('installOfflineProbeAuth');
    expect(s).toContain('Probe2757');
  });
});
