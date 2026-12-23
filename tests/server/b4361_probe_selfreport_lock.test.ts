/**
 * B4361 —— Playwright 探针在活动日志里与真实用户**无法区分**（工具据此误报）
 *
 * 现场（2026-11-13）：B4360 的工具报 `POST /api/dem/elevation n=27 p50=4,637ms`（"真实用户还在等 4.6 秒"），
 * 我据此差点去改一个没坏的降级路径。查那 27 条：UA 是**真 Chrome**（Playwright 默认）、
 * `ip 127.0.0.1`（反代本来就是这样）、`userId=anonymous`、`referer` 被截成 `/` ——
 * **四个维度全都无法与真实用户区分**。
 *
 * 处置：
 *  ① 活动日志支持**探针自报**：请求带 `x-probe: 1`（或 `?__probe=1`）⇒ 日志行带 `probe: true`；
 *  ② 35 个 Playwright 探针统一加 `extraHTTPHeaders: { 'x-probe': '1' }`；
 *  ③ `audit:failing-endpoints` 优先按 `probe === true` 排除（UA 判据保留为兜底）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const MID = fs.readFileSync('server/middleware/activityLog.ts', 'utf8');
const TOOL = fs.readFileSync('scripts/audit_failing_endpoints.mjs', 'utf8');

describe('B4361 探针自报身份', () => {
  it('① 中间件：认 `x-probe: 1` / `?__probe=1`，写入 `probe: true`（其它请求不带该字段）', () => {
    expect(MID).toContain("req.headers['x-probe'] === '1'");
    expect(MID).toContain("String(req.query?.__probe ?? '') === '1'");
    expect(MID).toMatch(/\.\.\.\(.*\? \{ probe: true \} : \{\}\)/s);
  });

  it('② 工具：优先按 `probe === true` 排除（UA 兜底）', () => {
    expect(TOOL).toContain('r?.probe === true');
    expect(TOOL).toContain('SCRIPT_UA.test');
  });

  it('③ 探针群：所有 Playwright 探针都带 `x-probe`（35 个，允许后续新增漏一个时这里变红）', () => {
    const dir = 'scripts';
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.mjs'));
    const withContext = files.filter((f) => fs.readFileSync(path.join(dir, f), 'utf8').includes('browser.newContext('));
    expect(withContext.length).toBeGreaterThanOrEqual(30);
    const missing = withContext.filter((f) => !fs.readFileSync(path.join(dir, f), 'utf8').includes("'x-probe'"));
    expect(missing).toEqual([]);
  });

  it('④ 反证：带 `probe:true` 的失败**不计入**；不带的自报字段仍按 UA 规则判（真用户 500 会计入）', () => {
    const rows = [
      // 探针自报（真 Chrome UA，靠 UA 分不出来）
      ...Array.from({ length: 5 }, () => ({ type: 'request', ua: 'Mozilla/5.0 (Windows NT 10.0) Chrome/131', probe: true, path: 'POST /api/dem/elevation', status: 502, durationMs: 12000 })),
      // 真用户（无 probe 字段）
      ...Array.from({ length: 4 }, () => ({ type: 'request', ua: 'Mozilla/5.0 (Windows NT 10.0) Chrome/131', path: 'POST /api/dem/elevation', status: 502, durationMs: 12000 })),
    ];
    // 用 CLI + fixture，确保走的是真实代码路径
    const os = require('node:os');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b4361-'));
    try {
      fs.writeFileSync(path.join(dir, 'user_activity-20260101.jsonl'), rows.map((r) => JSON.stringify(r)).join('\n') + '\n', 'utf8');
      const out = execFileSync(process.execPath, ['scripts/audit_failing_endpoints.mjs', '--days', '1', '--json'], {
        encoding: 'utf8', env: { ...process.env, ACTIVITY_LOG_DIR: dir },
      });
      const j = JSON.parse(out);
      const hit = j.found.find((f: { endpoint: string }) => f.endpoint === 'POST /api/dem/elevation');
      expect(hit).toBeTruthy();
      expect(hit.n).toBe(4);        // ← 只有 4 条真用户；自报 5 条被排除
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }, 30000);

  /**
   * B4379 —— `x-probe-name`（B3740 的脚本自报约定）也要被活动日志认作探针，
   * 但**只认本仓命名约定**（`probe-*` / `b####`），否则任何外部请求加个头就能把错误"洗成探针"。
   */
  it('⑤ `x-probe-name` 认本仓命名（probe-/b####），拒绝任意值（防外部自标）', () => {
    expect(MID).toContain("req.headers['x-probe-name']");
    expect(MID).toContain('probe[-_]');
    // 源码里是正则字面量 `b\d{3,4}`：用 fromCharCode 拼，避免测试自身的转义歧义
    expect(MID).toContain('b' + String.fromCharCode(92) + 'd{3,4}');
    // 反例在源码层面能看出来：不是"只看是否非空"
    expect(MID).not.toMatch(/String\(req\.headers\['x-probe-name'\] \?\? ''\)\.trim\(\) !== ''/);
  });
});
