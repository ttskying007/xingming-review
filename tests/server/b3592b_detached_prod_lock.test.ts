/**
 * B3592b 锁：生产进程必须**脱离启动它的会话**（detached），并且只能按 pid 精准停止
 *
 * 事故（今天两次）：从工具会话/终端里 `npm run start:prod`，`stdio:'inherit'` 让生产子进程
 * 绑在调用会话上——**调用一结束（会话被回收），生产进程跟着没了**，站点 000，
 * 而我又拿 `/api/health` 当"线上好不好"的唯一判据，于是把"我自己怎么启动的"读成了"线上故障"。
 *
 * 另一条同源教训（B3575）：停止生产**禁止**用命令行通配（`*dist/server.cjs*`）——那次把监听 3000 的
 * 生产一起杀了，站点 520 了几小时。所以这里同时锁 `stop:prod`：只按 `prod.pid` 里的**一个** pid 做事。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const ROOT = process.cwd();
const START = path.join(ROOT, 'scripts', 'start_prod.mjs');
const STOP = path.join(ROOT, 'scripts', 'stop_prod.mjs');
const START_SRC = readFileSync(START, 'utf8');
const STOP_SRC = readFileSync(STOP, 'utf8');

const PORT = 3197;

async function healthy(): Promise<boolean> {
  try {
    const r = await fetch(`http://127.0.0.1:${PORT}/api/health`, { signal: AbortSignal.timeout(2000) });
    return r.ok;
  } catch { return false; }
}

describe('B3592b 生产进程脱离会话', () => {
  it('锁1：start_prod 默认 detached + unref + 日志落盘，且后台模式不删 pid 文件', () => {
    expect(START_SRC).toContain('detached: !FOREGROUND');
    expect(START_SRC).toContain('child.unref()');
    expect(START_SRC).toContain('PROD_LOG_FILE');
    // 后台模式父进程退出时**不能**清 pid（否则 restart/stop 找不到）
    expect(START_SRC).toMatch(/if \(FOREGROUND\) process\.on\('exit', cleanupPid\)/);
    expect(START_SRC).toContain('FOREGROUND');
  });

  it('锁2：stop_prod 只按 pid 文件精准停止（不做任何匹配式查杀）', () => {
    expect(STOP_SRC).toContain('PROD_PID_FILE');
    expect(STOP_SRC).toContain("process.kill(pid, 'SIGTERM')");
    // 禁止按命令行/进程名匹配的查杀（B3575 事故）——只认"真的要执行外部查杀命令"，
    // 注释里写"禁止 CommandLine 通配"不算违规
    expect(STOP_SRC).not.toContain('taskkill');
    expect(STOP_SRC).not.toContain('wmic');
    expect(STOP_SRC).not.toContain('pkill');
    expect(STOP_SRC).not.toMatch(/execSync\(|spawnSync\(|spawn\(/);
    // 唯一的终止手段就是 process.kill(pid, …)
    const kills = STOP_SRC.match(/process\.kill\(/g) ?? [];
    expect(kills.length).toBeGreaterThanOrEqual(2);
  });

  it('锁3：真跑——脚本退出后生产仍然活着，且能被 stop:prod 精准停掉', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'b3592b-'));
    const pidFile = path.join(dir, 'prod.pid');
    const logFile = path.join(dir, 'prod.log');
    const env = {
      ...process.env,
      PORT: String(PORT),
      PROD_PID_FILE: pidFile,
      PROD_LOG_FILE: logFile,
      SKIP_FRESHNESS: '1',            // 测试环境可能在改代码，产物新鲜度不属本锁关注点
      APP_URL: `http://127.0.0.1:${PORT}`,
    };
    try {
      // 1) 启动：脚本自身必须在数秒内退出（不能把自己变成常驻前台）
      const t0 = Date.now();
      execFileSync(process.execPath, [START], { cwd: ROOT, env, encoding: 'utf8', timeout: 60_000 });
      const startMs = Date.now() - t0;
      expect(startMs).toBeLessThan(30_000);

      // 2) 关键断言：脚本已退出（回到这里即为退出），生产仍健康 → 证明已脱离会话
      let up = false;
      for (let i = 0; i < 40; i++) {
        if (await healthy()) { up = true; break; }
        await new Promise((r) => setTimeout(r, 500));
      }
      expect(up, '脚本退出后生产应仍在服务（detached 生效）').toBe(true);
      expect(existsSync(pidFile), 'pid 文件必须保留').toBe(true);
      const pid = Number(readFileSync(pidFile, 'utf8').trim());
      expect(pid).toBeGreaterThan(0);
      expect(pid, '生产 pid 不能等于启动脚本自身').not.toBe(process.pid);

      // 3) 精准停止：只这个 pid，端口释放
      const out = spawnSync(process.execPath, [STOP], { cwd: ROOT, env, encoding: 'utf8', timeout: 60_000 });
      // B3599：stop_prod 现在会在 JSON 之后再打一行"站点已下线"提醒 → 取以 { 开头的那一行
      const jsonLine = out.stdout.split('\n').map((l) => l.trim()).filter((l) => l.startsWith('{')).pop() as string;
      const j = JSON.parse(jsonLine);
      expect(j.ok).toBe(true);
      expect(j.pid).toBe(pid);
      expect(await healthy()).toBe(false);
    } finally {
      try {
        if (existsSync(pidFile)) {
          const pid = Number(readFileSync(pidFile, 'utf8').trim());
          if (Number.isFinite(pid) && pid > 0) process.kill(pid, 'SIGKILL');
        }
      } catch { /* 忽略 */ }
      rmSync(dir, { recursive: true, force: true });
    }
  }, 180_000);
});
