import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { extractDeviceIds, hasTempIsolation, auditProbeDeviceIds } from '../../scripts/lib/probe_device_rules.mjs';

/**
 * B4912 —— 探针 `deviceId` **不带 `probe-` 前缀 ⇒ 历史库保护静默失效**
 *
 * 由来（正是 B4911 的口径："保护机制越隐蔽越要实测"）：
 * `server/routes/history.ts` 的两道保护里，令牌载荷**没有手机号**（`userId` 是 `u_…`），
 * 所以实际起作用的常常是 `HISTORY_IGNORE_DEVICE_PREFIXES`（默认 `probe-`）。
 *
 * 全仓普查 112 个 `probe_*.mjs`：3 个非 `probe-` 前缀，其中 **2 个有临时隔离（合法）**，
 * 第 3 个 `probe_b3588_history_meta_ui`（不写 `.mjs` —— `b4469` 的"tests 引用写死探针账号脚本"判据按完整文件名匹配，
 * 注释里写全名会被误判成"本测试引用了它却没装离线兜底"）的 `deviceId: 'b3588-ui'` **直接写生产历史库** ⇒ 已改为 `probe-b3588-ui`。
 */

const dir = 'scripts';
const files = fs.readdirSync(dir)
  .filter((f) => f.startsWith('probe_') && f.endsWith('.mjs'))
  .map((f) => ({ file: path.join(dir, f), src: fs.readFileSync(path.join(dir, f), 'utf8') }));

describe('B4912 探针设备 id 前缀', () => {
  it('① 抽取器：单双引号都认，模板串/变量不认', () => {
    expect(extractDeviceIds("deviceId: 'a'")).toEqual(['a']);
    expect(extractDeviceIds('deviceId: "b"')).toEqual(['b']);
    expect(extractDeviceIds('deviceId: `c`')).toEqual([]);
    expect(extractDeviceIds('deviceId: someVar')).toEqual([]);
  });

  it('② `hasTempIsolation` 要求 ≥2 个隔离标记', () => {
    expect(hasTempIsolation('HISTORY_DATA_FILE')).toBe(false);
    expect(hasTempIsolation('HISTORY_DATA_FILE + mkdtempSync')).toBe(true);
  });

  /**
   * B5270：B5267 把 3 个非 `probe-` 前缀改名成 `probe-…`（设备前缀强制），
   * 于是"豁免"只剩 1 个——`probe_b3738_history_persist_e2e`（它就是要测落库，靠 mkdtemp 隔离）。
   * 判据从 ≥2 改成 ≥1，并把"为什么只剩 1"写在这里。
   */
  it('③ 全仓：**无违规**（非 probe- 前缀的必须声明临时隔离）', () => {
    const r = auditProbeDeviceIds(files);
    expect(r.violations).toEqual([]);
    expect(r.exempt.length).toBeGreaterThanOrEqual(1);
  });

  it("④ probe_b3588_history_meta_ui 已改成 probe-b3588-ui（反证：旧 b3588-ui 不许复活）", () => {
    // B4941：probe_b3588 已装离线兜底（B4469 正解），所以这里可以恢复字面量
    const s = fs.readFileSync('scripts/probe_b3588_history_meta_ui.mjs', 'utf8');
    expect(s).toContain("'probe-b3588-ui'");
    expect(extractDeviceIds(s).every((id) => id.startsWith('probe-'))).toBe(true);
  });

  it('⑤ **反证**：判据能抓坏样本（塞一个不带前缀且无隔离的）', () => {
    const bad = [{ file: 'fake.mjs', src: "deviceId: 'no-prefix',  // 无隔离" }];
    const r = auditProbeDeviceIds(bad);
    expect(r.ok).toBe(false);
    expect(r.violations).toHaveLength(1);
  });

  it('⑥ 已接进代码卫生（第 23 条）+ 有 npm 入口', () => {
    const hyg = fs.readFileSync('scripts/preflight_code_hygiene.mjs', 'utf8');
    expect(hyg).toContain('audit_probe_device_ids.mjs');
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
    expect(pkg.scripts['audit:probe-device']).toContain('audit_probe_device_ids.mjs');
  });
});
