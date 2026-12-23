import { readFileSync, unlinkSync } from 'node:fs';
/**
 * B3599b — **协作式停机**（跨平台）
 *
 * B3599 给进程装了 SIGTERM 优雅停机，但实测在这台机器上**根本没触发**：
 * Windows 上 `process.kill(pid, 'SIGTERM')` 是 TerminateProcess 的模拟—— **信号不可捕获**，
 * 进程被直接杀死（实测 `stop:prod` 97ms 退出、日志里没有一行 `[shutdown]`）。
 * 也就是说：**在这个平台的每次发布，正在算的用户仍然被硬断**，SIGTERM 方案只在 POSIX 上有效。
 *
 * 所以再补一条**协作通道**：`POST /api/admin/shutdown`（ADMIN_TOKEN 守卫 + 仅本机来源）
 *   → 路由先回 200，再让控制器执行优雅停机（停收新连接、等在途请求、超时兜底）。
 * 停止脚本优先走这条通道；不通再退回 SIGTERM（POSIX 有守护进程的部署仍可用）。
 */
export interface ShutdownController {
  shutdown: (reason: string) => Promise<void>;
  isShuttingDown: () => boolean;
}

let controller: ShutdownController | null = null;
let requestedReason: string | null = null;

export function registerShutdownController(c: ShutdownController): void {
  controller = c;
}

/** 是否已注册（未注册时 admin 端点应如实报 501，而不是假装成功） */
export function hasShutdownController(): boolean {
  return controller !== null;
}

/**
 * 请求一次优雅停机。返回 true 表示"已被接受并开始执行"。
 * 重复调用是安全的：控制器内部会走"第二次信号 → 立即强制"的语义。
 */
export function requestShutdown(reason: string): boolean {
  if (!controller) return false;
  requestedReason = reason;
  void controller.shutdown(reason);
  return true;
}

/** 供测试/排障：最近一次请求原因 */
export function lastShutdownReason(): string | null {
  return requestedReason;
}

/** 供测试重置 */
export function __resetShutdownCtlForTest(): void {
  controller = null;
  requestedReason = null;
}

/**
 * B3599c — **停机请求哨兵文件**（零配置、跨平台，替代不可用的 SIGTERM 语义）
 *
 * 为什么还要第三条通道：Windows 上 SIGTERM 不可捕获（B3599b 已证），而 `POST /api/admin/shutdown`
 * 需要 `ADMIN_TOKEN`（本机生产**没配**，整条 admin 路由是 404）。所以停止脚本与进程之间用**文件**约定：
 *
 *   `server/data/shutdown.request.json` = `{ pid, reason, at }`
 *
 * 进程每 `intervalMs` 看一眼：`pid` 与自己一致 → 删文件 → 触发优雅停机；不一致（别的实例/过期请求）→ 忽略。
 * 安全性：能写这个文件的人本来就能直接杀进程，不引入新的攻击面（也不暴露任何网络端点）。
 */
export interface ShutdownWatcherOptions {
  file: string;
  intervalMs?: number;
  onRequest: (reason: string) => void;
  log?: (msg: string) => void;
}

export function startShutdownRequestWatcher(opts: ShutdownWatcherOptions): () => void {
  const intervalMs = opts.intervalMs ?? 500;
  const log = opts.log ?? (() => {});
  let stopped = false;
  let handling = false;

  const timer = setInterval(() => {
    if (stopped || handling) return;
    let raw: string;
    try { raw = readFileSync(opts.file, 'utf8'); } catch { return; }   // 没有请求文件：常态
    let req: { pid?: number; reason?: string };
    try { req = JSON.parse(raw); } catch { return; }
    if (Number(req?.pid) !== process.pid) return;                       // 不是给我的
    handling = true;
    try { unlinkSync(opts.file); } catch { /* 已被别人删掉也无所谓 */ }
    log(`[shutdown] 收到停机请求文件（reason=${req.reason ?? 'unknown'}）`);
    try { opts.onRequest(String(req.reason ?? 'file')); } catch (e) {
      log(`[shutdown] 处理停机请求失败: ${(e as Error)?.message ?? e}`);
    }
    handling = false;
  }, intervalMs);
  timer.unref?.();

  return () => { stopped = true; clearInterval(timer); };
}
