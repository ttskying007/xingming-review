/**
 * B3688 锁：**探针识别不能按 IP 判断**（本部署下真实用户也是 127.0.0.1）
 *
 * 由来：2026-10-25 用旧规则（`ip === '127.0.0.1' || ua === 'node'`）跑出「真实用户 0」，
 * 而原始行里 `userId = u_13738318316`（手机号派生 = 真人账号）在 10-22/23/24 都有请求——
 * 它们经本机反代/隧道进来 → ip=127.0.0.1 → 被当成"我自己的探针"而隐形。
 * 后果：日报说"没有真实用户"，事实上是**分类器把用户藏了**。
 *
 * 新口径按"谁在发请求"：脚本 UA（node/curl/…，含空 UA）／`HeadlessChrome`／探针账号 → 探针；
 * 其余带 `Mozilla/5.0` 的 → 真实用户（**不看 IP**）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const ROOT = process.cwd();
const SCRIPT = path.join(ROOT, 'scripts', 'log_window_summary.mjs');

const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36';
const HEADLESS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/141.0.0.0 Safari/537.36';

function row(over: Record<string, unknown>) {
  return JSON.stringify({ type: 'request', ts: Date.parse('2026-10-25T01:00:00Z'), status: 200, durationMs: 10, ...over });
}

/** 造一天日志，跑脚本 --json，返回该天的汇总 */
function summarize(rows: string[]) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b3688-'));
  fs.writeFileSync(path.join(dir, 'user_activity-20261025.jsonl'), rows.join('\n') + '\n', 'utf8');
  const r = spawnSync(process.execPath, [SCRIPT, '20261025', '--json'], {
    cwd: ROOT, encoding: 'utf8',
    env: { ...process.env, ACTIVITY_LOG_DIR: dir },
  });
  fs.rmSync(dir, { recursive: true, force: true });
  const j = JSON.parse(r.stdout);
  return j.days[0];
}

describe('B3688 日志分类：按 UA/账号，不按 IP', () => {
  it('锁1：浏览器 UA + ip=127.0.0.1 → **算真实用户**（旧规则会当探针藏掉）', () => {
    const d = summarize([row({ ip: '127.0.0.1', ua: CHROME, path: 'POST /api/fengshui/yin', status: 200 })]);
    expect(d.realRequests).toBe(1);
    expect(d.probeRequests).toBe(0);
  });

  it('锁2：scripted UA（node/curl/空）与无头浏览器 → 探针', () => {
    const d = summarize([
      row({ ua: 'node', path: 'POST /api/analyze' }),
      row({ ua: 'curl/8.18.0', path: 'GET /api/health' }),
      row({ ua: '', path: 'GET /api/health' }),
      row({ ua: HEADLESS, path: 'POST /api/fengshui/yin' }),
      row({ ua: 'python-requests/2.31', path: 'GET /api/health' }),
    ]);
    expect(d.probeRequests).toBe(5);
    expect(d.realRequests).toBe(0);
  });

  it('锁3：探针账号（默认 u_mv1yg78j_ip1kp9tu）即使带浏览器 UA 也算探针', () => {
    const d = summarize([row({ ip: '127.0.0.1', ua: CHROME, userId: 'u_mv1yg78j_ip1kp9tu', path: 'POST /api/analyze' })]);
    expect(d.probeRequests).toBe(1);
    expect(d.realRequests).toBe(0);
  });

  it('锁4：真人账号 + 浏览器 UA → 真实（这是旧规则丢掉的那批：u_13738318316）', () => {
    const d = summarize([row({ ip: '127.0.0.1', ua: CHROME, userId: 'u_13738318316', path: 'POST /api/fengshui/yin', status: 200 })]);
    expect(d.realRequests).toBe(1);
  });

  it('锁5：扫描器路径（sonicos / cmdb / gql / auto_login）算扫描器，不污染"真实用户错误率"', () => {
    const d = summarize([
      row({ ua: CHROME, path: 'GET /api/sonicos/auth', status: 401 }),
      row({ ua: CHROME, path: 'GET /api/v2/cmdb/system/admin', status: 401 }),
      row({ ua: CHROME, path: 'GET /api/v1/auto_login', status: 401 }),
      row({ ua: CHROME, path: 'POST /api/gql', status: 401 }),
    ]);
    expect(d.scannerRequests).toBe(4);
    expect(d.realRequests).toBe(0);
  });

  it('锁6：源码里不许再出现"按 IP 判探针"的写法（能力锁，不锁位置）', () => {
    const src = fs.readFileSync(SCRIPT, 'utf8');
    expect(src).not.toMatch(/ip\s*===\s*'127\.0\.0\.1'/);
    expect(src).toContain('HeadlessChrome');
    expect(src).toContain('LOG_PROBE_USER_IDS');
  });
});

/**
 * B3688b — **分类优先级**：路径证据 > 自报扫描器 UA > 脚本 UA > 浏览器 UA
 *
 * 首版把"先判探针后判扫描器"写反了：`curl` 打 `/.env` 被算成"我自己的探针"（从扫描器里消失）；
 * 改成"扫描优先"后又把 `curl` 打正常接口算成扫描器（污染扫描器计数）。
 * 正解：`SCANNER_UA` 只收**自报扫描/探测工具**的 UA（detect/scanner/nmap/nikto/…），
 * 通用脚本 UA（curl/wget/python-requests/go-http-client）默认是探针，**除非路径可疑**。
 */
describe('B3688b 分类优先级', () => {
  it('锁7：curl 打正常接口 → 探针；curl 打 /.env → 扫描器（同一 UA，不同路径）', () => {
    const d = summarize([
      row({ ua: 'curl/8.18.0', path: 'GET /api/health', status: 200 }),
      row({ ua: 'curl/8.18.0', path: 'GET /.env', status: 404 }),
      row({ ua: 'python-requests/2.31', path: 'GET /api/health', status: 200 }),
    ]);
    expect(d.probeRequests).toBe(2);
    expect(d.scannerRequests).toBe(1);
    expect(d.realRequests).toBe(0);
  });
});
