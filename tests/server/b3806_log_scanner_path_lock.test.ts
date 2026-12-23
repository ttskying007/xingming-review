/**
 * B3806 — 日志窗分类：**别的产品的 API 探测**必须算扫描器，不能算"真实用户"
 *
 * 实测（2026-10-27）：11 条被判"真实请求"，其中
 * `/api/v1/repos/search`（Gitea）、`/api/_content`（Payload）、`/api/trpc`、`/api/schema`、
 * `/api/auth/callback` 全部拿 401/404 —— 带浏览器 UA 的扫描器。
 * 它们被算成真实用户会让"今天有没有人用"这个数失真（B3688/B3692 同一条纪律：
 * **路径证据优先于 UA**）。
 *
 * 本锁用**临时行为日志**跑真实脚本，比对"扫描器 / 真实"两侧的计数。
 */
import { describe, it, expect } from 'vitest';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

function buildActivity(day: string, rows: unknown[]): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b3806-'));
  fs.writeFileSync(path.join(dir, `user_activity-${day}.jsonl`), rows.map((r) => JSON.stringify(r)).join('\n'), 'utf8');
  return dir;
}

function run(json: boolean, dir: string): Promise<{ code: number; out: string }> {
  const day = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  return new Promise((resolve) => {
    execFile(process.execPath, // B3994：脚本参数已是**位置日期**（B3947/B3948 后 `--from/--to` 会被白名单拒绝并 exit 2）
      ['scripts/log_window_summary.mjs', day, day, ...(json ? ['--json'] : [])], {
      cwd: process.cwd(),
      env: { ...process.env, ACTIVITY_LOG_DIR: dir },
      timeout: 60_000,
    }, (err, stdout, stderr) => {
      const code = err && typeof (err as { code?: number }).code === 'number' ? (err as { code: number }).code : 0;
      resolve({ code, out: `${stdout}${stderr}` });
    });
  });
}

const BROWSER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36';

describe('B3806 日志窗扫描器分类', () => {
  it('锁1（行为）：别的产品的 API 探测算扫描器；正常页面请求算真实', async () => {
    const day = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const rows = [
      // 扫描器：路径证据（Gitea / Payload / tRPC / NextAuth / schema）
      { type: 'request', ts: Date.now(), path: '/api/v1/repos/search', status: 401, ua: BROWSER_UA, ip: '203.0.113.9' },
      { type: 'request', ts: Date.now(), path: '/api/_content', status: 401, ua: BROWSER_UA, ip: '203.0.113.9' },
      { type: 'request', ts: Date.now(), path: '/api/trpc', status: 401, ua: BROWSER_UA, ip: '203.0.113.9' },
      { type: 'request', ts: Date.now(), path: '/api/schema', status: 401, ua: BROWSER_UA, ip: '203.0.113.9' },
      { type: 'request', ts: Date.now(), path: '/api/auth/callback', status: 404, ua: BROWSER_UA, ip: '203.0.113.9' },
      // 真实：自己的页面/接口（浏览器 UA、200）
      { type: 'request', ts: Date.now(), path: '/api/auth/session', status: 200, ua: BROWSER_UA, ip: '198.51.100.7' },
      { type: 'request', ts: Date.now(), path: '/api/health', status: 200, ua: BROWSER_UA, ip: '198.51.100.7' },
    ];
    const dir = buildActivity(day, rows);
    const { code, out } = await run(true, dir);
    expect(code).toBe(0);
    const parsed = JSON.parse(out.slice(out.indexOf('{'))) as { days: Array<{ scannerRequests: number; realRequests: number }> } | { days: Array<{ scannerRequests: number; realRequests: number }> };
    const d = parsed.days[0];
    expect(d.scannerRequests).toBe(5);
    expect(d.realRequests).toBe(2);
  });

  it('锁2：源码里这些路径都在"路径证据"正则内（改回旧列表会红）', () => {
    const src = fs.readFileSync('scripts/log_window_summary.mjs', 'utf8');
    for (const p of ['api\/v1\/repos', 'api\/_content', 'api\/trpc', 'api\/schema', 'api\/auth\/callback']) {
      expect(src, `缺少扫描器路径证据：${p}`).toContain(p);
    }
  });
});
