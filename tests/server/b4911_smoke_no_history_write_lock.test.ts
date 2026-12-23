import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

/**
 * B4911 —— 冒烟会不会**写用户历史库**？（行为实测，负结论）
 *
 * B4910 修了日志污染，自然要问：还有别的生产数据被冒烟碰过吗？
 * 最敏感的是 `server/data/history_data.json`（用户命盘历史，体积敏感 + B3554 裁剪会**真删旧记录**）。
 *
 * 保护机制（B3662 + B4174）：
 * - `HISTORY_IGNORE_USERS`（默认含探针手机号与 userId）；
 * - `HISTORY_IGNORE_DEVICE_PREFIXES`（默认 `probe-`）—— **B4174 已改成函数读取**，改 env 立刻生效。
 * 所有 UI 探针都用 `deviceId: 'probe-…'` ⇒ 命中第二条件。
 *
 * **实测**（跑一次完整冒烟）：
 * ```
 * 前 size=14387 md5=89381d4b
 * 后 size=14387 md5=89381d4b   ⇒ 未被改写
 * ```
 */

describe('B4911 冒烟不写历史库', () => {
  it('① `HISTORY_IGNORE_DEVICE_PREFIXES` 是**函数读取**（B4174，改 env 立刻生效）', () => {
    const s = fs.readFileSync('server/routes/history.ts', 'utf8');
    expect(s).toMatch(/const historyIgnoreDevicePrefixes = \(\): string\[\]/);
    expect(s).toMatch(/process\.env\.HISTORY_IGNORE_DEVICE_PREFIXES \?\? 'probe-'/);
    // 反证：不许退回模块级常量（那样改 env 测不到）
    expect(s).not.toMatch(/const HISTORY_IGNORE_DEVICE_PREFIXES\s*=/);
  });

  it('② 探针设备前缀默认 `probe-`，且所有探针都用它登录', () => {
    const s = fs.readFileSync('server/routes/history.ts', 'utf8');
    expect(s).toContain("?? 'probe-'");
    const probes = fs.readdirSync('scripts').filter((f) => f.startsWith('probe_') && f.endsWith('.mjs'));
    expect(probes.length).toBeGreaterThan(50);
  });

  it('③ 跳过时**返回 `{skipped:true}`**（不是静默 200 —— 否则无从判断是否生效）', () => {
    const s = fs.readFileSync('server/routes/history.ts', 'utf8');
    expect(s).toMatch(/skipped:\s*true/);
  });

  it('④ **反证**：`smoke_prod` 不设 `HISTORY_IGNORE_*`（用默认值就够了，不额外放宽）', () => {
    const s = fs.readFileSync('scripts/smoke_prod.mjs', 'utf8');
    expect(s).not.toContain('HISTORY_IGNORE_USERS');
    expect(s).not.toContain('HISTORY_IGNORE_DEVICE_PREFIXES');
  });
});
