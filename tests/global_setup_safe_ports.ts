/**
 * B3707/B3731 — vitest 全局 setup：让 `listen(0)` 永远拿不到 Fetch 规范禁用的端口，
 * 且在"抽到的端口被占用"时**自动换一个重试**（否则换个假红）。
 *
 * 由来（B3707）：`license_pay.test.ts` / `b3588_history_meta_only_lock.test.ts` / `geo_proxy.test.ts`
 * 等用例整片红，报 `TypeError: fetch failed / Caused by: Error: bad port`，单跑必绿。
 * 根因：`app.listen(0)` 让系统随便给端口，而 **Fetch 规范禁止**一批端口（6000/6665-6669/10080…），
 * Node 的 `fetch` 直接拒绝；本机动态端口偶尔正好落在禁区。
 *
 * 由来（B3731）：B3707 改成"我们自己随机挑 41,000–48,999"之后，**引入了新的假红**
 * ——随机端口可能与同进程内另一个测试服务撞车（`EADDRINUSE`），而原设计（交给系统挑）永不撞车。
 * 实测整片 `tests/server` 偶发 `b3593_history_full_slim_lock` 锁3 失败，单跑必绿。
 *
 * 现在的做法：抽到端口后先监听；**若报 EADDRINUSE 就换一个重试**（最多 6 次），
 * 全失败才退回系统分配（`port 0`），不改变任何测试语义。
 *
 * 边界（诚实）：
 *  - 只在 vitest 里生效（`vitest.config.ts` 的 `setupFiles`），生产代码零影响；
 *  - 只替换 `port === 0`（显式端口一律不动）；
 *  - 端口从 41,000–48,999 里挑，避开 Fetch 禁区。
 */
import net from 'node:net';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { isFetchBlockedPort } from './fixtures/fetch_safe_server.ts';

/**
 * B5576 —— **测试进程内 spawn 的闸门脚本，证据一律写临时目录**。
 *
 * 此前只有"逐条测试记得传 env"这一层保护：漏一条，闸门脚本就把墙钟时间写回
 * `docs/evidence/` 下**已跟踪**的文件 ⇒ 每跑一次测试工作区就脏（实测 7 个文件）。
 * 这里在每个 worker 进程启动时统一注入 `XMSY_EVIDENCE_DIR`，`execFileSync` 的
 * `{...process.env}` 子进程自动继承 —— 漏传也不会污染仓库。
 *
 * 仍需逐条传的只剩"脚本只认专属变量"的情形（如 `DUP_OUT`），由各自测试负责。
 */
if (!process.env.XMSY_EVIDENCE_DIR) {
  const dir = path.join(os.tmpdir(), 'xmsy-test-evidence', `run-${process.pid}`);
  fs.mkdirSync(dir, { recursive: true });
  process.env.XMSY_EVIDENCE_DIR = dir;
}

const SAFE_MIN = 41_000;
const SAFE_MAX = 48_999;
const MAX_ATTEMPTS = 6;

function pickSafePort(): number {
  for (let i = 0; i < 50; i++) {
    const p = SAFE_MIN + Math.floor(Math.random() * (SAFE_MAX - SAFE_MIN));
    if (!isFetchBlockedPort(p)) return p;
  }
  return 0;
}

const originalListen = net.Server.prototype.listen;

function applyListen(server: net.Server, args: unknown[]): net.Server {
  return (originalListen as (...a: unknown[]) => net.Server).apply(server, args);
}

/** 带 EADDRINUSE 重试的 listen（测试侧语义不变：仍然是"随便给个可用端口"） */
function listenWithRetry(server: net.Server, args: unknown[], attemptsLeft: number): net.Server {
  const port = pickSafePort();
  if (port <= 0 || attemptsLeft <= 0) return applyListen(server, args);   // 放弃 → 交回系统分配

  const onError = (err: NodeJS.ErrnoException) => {
    if (err?.code !== 'EADDRINUSE') return;   // 其它错误照旧抛给测试
    server.removeListener('error', onError);
    // 端口被占：换一个重试（把 port 0 的语义恢复成"给我一个能用的"）
    listenWithRetry(server, args, attemptsLeft - 1);
  };
  server.once('error', onError);
  server.once('listening', () => server.removeListener('error', onError));

  const rest = args.slice(1);
  // 保持原有 host/backlog/cb 顺序：把第一个参数（0 或 {port:0}）换掉
  const head = args[0];
  if (head && typeof head === 'object') {
    return applyListen(server, [{ ...(head as Record<string, unknown>), port }, ...rest]);
  }
  return applyListen(server, [port, ...rest]);
}

function patched(this: net.Server, ...args: unknown[]): net.Server {
  const [first] = args;
  const isZeroPort =
    first === 0 ||
    (first && typeof first === 'object' && (first as { port?: number }).port === 0);
  if (!isZeroPort) return applyListen(this, args);   // 显式端口不动
  return listenWithRetry(this, args, MAX_ATTEMPTS);
}

// 幂等：多进程/多次加载不重复包装
const flag = '__xmsySafePortPatch';
if (!(net.Server.prototype as unknown as Record<string, unknown>)[flag]) {
  net.Server.prototype.listen = patched as unknown as typeof net.Server.prototype.listen;
  (net.Server.prototype as unknown as Record<string, unknown>)[flag] = true;
}
