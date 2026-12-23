/**
 * B3764 — 线上真实中断：`EADDRINUSE` 让发布把站点打下线，且"修好了"在门禁上看不出来
 *
 * 两件事一起锁：
 *  1. **端口被"进程外"瞬时连接占住要能重试**（实测占用者是本机代理 verge-mihomo.exe 的一条
 *     出站连接恰好用了本地端口 3000）——原实现直接 uncaughtException → 站点下线。
 *  2. **`server_errors` 行要带 pid**，否则发布自证第 ⑥ 条分不清"现役进程出错"与
 *     "上一代进程崩过、已被重启终结"——后者会让每次修复后的复验白等 10 分钟。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { splitRecentErrorsByProcess } from '../../scripts/lib/prod_check_rules.mjs';

describe('B3764 端口占用重试', () => {
  it('锁1（源码）：EADDRINUSE 走重试而不是直接退出，且其它错误仍退出', () => {
    const s = fs.readFileSync(path.join(process.cwd(), 'server.ts'), 'utf8');
    expect(s).toContain("err?.code === 'EADDRINUSE'");
    expect(s).toContain('PORT_BIND_RETRIES');
    expect(s).toContain('PORT_BIND_RETRY_MS');
    expect(s).toContain('setTimeout(() => listenOnce(attempt + 1)');
    // 重试必须留痕（不许变成"启动慢 20s"的沉默）
    expect(s).toMatch(/端口 \$\{PORT\} 被占用（第 \$\{attempt\}/);
    // 其它错误仍 fail-fast（B3781 后日志带上总次数与"已用尽"说明；这里只锁"说明 + 退出"）
    expect(s).toMatch(/监听失败（attempt \$\{attempt\}\/\$\{slowTotal\}，已用尽快\+慢重试）[\s\S]{0,80}process\.exit\(1\)/);
  });

  it('锁2（源码）：listen 回调里才注册优雅停机（重试后会重新注册，不会挂在废弃的 server 上）', () => {
    const s = fs.readFileSync(path.join(process.cwd(), 'server.ts'), 'utf8');
    const idx = s.indexOf('const listenOnce = (attempt: number): void => {');
    expect(idx).toBeGreaterThan(0);
    // B4818 给 `app.listen` 上方插入了双栈 JSDoc（约 500 字符）⇒ 窗口 800 截断，扩到 2000
    const block = s.slice(idx, idx + 2000);
    expect(block).toContain('httpServerRef = server;');
    expect(block).toContain('installShutdownHandlers();');
  });
});

describe('B3764 错误行带 pid + 按进程分流', () => {
  it('锁3（行为）：console.error 落盘的行带当前进程 pid', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b3764-'));
    const file = path.join(dir, 'err.jsonl');
    const prev = process.env.ERROR_LOG_FILE;
    process.env.ERROR_LOG_FILE = file;
    const { installConsoleErrorCapture } = await import('../../server/error_log');
    installConsoleErrorCapture();
    console.error('b3764 探针错误');
    await new Promise((r) => setTimeout(r, 50));
    const rows = fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
    if (prev === undefined) delete process.env.ERROR_LOG_FILE; else process.env.ERROR_LOG_FILE = prev;
    fs.rmSync(dir, { recursive: true, force: true });
    expect(rows.length).toBeGreaterThanOrEqual(1);
    expect(rows[rows.length - 1].pid).toBe(process.pid);
  });

  it('锁4（行为）：上一代 pid 的错误只提示、现役 pid 判失败、**缺 pid 的旧行算现役**', () => {
    const now = Date.now();
    const rows = [
      { ts: now - 1000, pid: 111, text: '老进程崩了 listen EADDRINUSE' },
      { ts: now - 1000, pid: 222, text: '现役进程错误' },
      { ts: now - 1000, text: '历史格式（没有 pid）' },
      { ts: now - 1000, pid: 222, text: '[uri] 400 malformed path' }, // 良性
      { ts: now - 3600_000, pid: 222, text: '窗口外' },
    ];
    const r = splitRecentErrorsByProcess(rows, now - 600_000, 222);
    expect(r.current.map((x: { text: string }) => x.text)).toEqual(['现役进程错误', '历史格式（没有 pid）']);
    expect(r.previous.map((x: { text: string }) => x.text)).toEqual(['老进程崩了 listen EADDRINUSE']);
    expect(r.benign).toBe(1);
  });

  it('锁5（源码）：verify:prod 用分流结果判定，并把遗留行打成 ⚠ 提示', () => {
    const s = fs.readFileSync(path.join(process.cwd(), 'scripts', 'verify_prod.mjs'), 'utf8');
    expect(s).toContain('splitRecentErrorsByProcess(rows, cutoff, curPid)');
    expect(s).toContain('上一代进程');
    expect(s).toContain('近期无服务端错误');
  });
});
