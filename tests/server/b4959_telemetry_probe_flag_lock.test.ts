import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

/**
 * B4959 —— **`/api/telemetry` 必须写 `probe`**（B4957 的真缺陷补锁）
 *
 * B4957 修了"探针的前端打点污染真实统计"（`calc`/`stay`/`map`/`geo`/`layout` 全部），
 * 但**当时只改了代码、没加锁** ⇒ 下一批动 `telemetry.ts` 时很容易又丢掉。
 *
 * 实测（跑 `probe_store_layout_recheck` 后）：
 * ```
 * calc    {"probe":true,"keys":["engine","phase","ok"]}
 * layout  {"probe":true,"keys":["width","depth","height"]}
 * geo     {"probe":true,"keys":["site","lat","lng"]}
 * ```
 * ⇒ **一个改动点覆盖了所有 type**（`recordActivity(...)` 是唯一的写入口）。
 */

describe('B4959 telemetry 写 probe', () => {
  const SRC = 'server/routes/telemetry.ts';

  it('① 用与 `server_errors` 同一套口径判定（`currentRequestContext` + `isProbeContext`）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toContain('currentRequestContext');
    expect(s).toContain('isProbeContext');
    expect(s).toContain('function isProbeRequest()');
  });

  it('② `recordActivity` 调用点带 `probe: true`（命中时）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toMatch(/isProbeRequest\(\) \? \{ probe: true \} : \{\}/);
  });

  it('③ **反证**：`isProbeRequest` **不是**只按 UA 判（要覆盖账号/设备前缀/自报）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    const i = s.indexOf('function isProbeRequest');
    const body = s.slice(i, i + 700);
    expect(body).toContain('LOG_PROBE_USER_IDS');
    expect(body).toContain('HISTORY_IGNORE_DEVICE_PREFIXES');
    // 反证：不许自己写一套 UA 正则（必须复用 isProbeContext）
    expect(body).not.toMatch(/HeadlessChrome/);
  });

  it('④ **反证**：`client-error` 那条路径**不**受影响（它有自己的 dir 逻辑，且本来就该记）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toContain('client_errors-');
  });
});
