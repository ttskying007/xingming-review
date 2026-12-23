/**
 * B3599 — **优雅停机**：SIGTERM 时不再把正在算的用户直接掐断
 *
 * 现状（改前）：`server.ts` 只有 `app.listen(...)`，**没有任何 SIGTERM/SIGINT 处理**。
 * 而 `npm run restart:prod` / `stop:prod` 发的正是 SIGTERM → Node 默认行为是**立即退出**：
 *   · 正在算的一发 `/api/calculate`（实测 4–13s）直接断连，用户看到"网络错误"；
 *   · 正在上传的 11MB 历史保存被打断；
 *   · worker 线程被硬杀，下一轮请求要重新冷启动。
 * 也就是说：**每次发布都在真实伤害当时的用户**，只是没人把这两件事联系起来。
 *
 * 这里做最小可用的一套：
 *   1. 第一次信号 → `server.close()`（停止接受新连接，已建立的继续跑完）；
 *   2. 超过 `timeoutMs`（默认 12s，覆盖一发整盘计算）→ `closeAllConnections()` 强制收尾并退出；
 *   3. 第二次信号 → 立刻强制退出（运维着急时不必等）；
 *   4. 退出前执行注册的 `onShutdown`（终止 engine worker 池等）。
 */
export interface GracefulLogger {
  (msg: string): void;
}

export interface GracefulShutdownDeps {
  /** 只需要 close/closeAllConnections（便于测试注入假 server） */
  server: { close: (cb: (err?: Error) => void) => void; closeAllConnections?: () => void };
  timeoutMs?: number;
  log?: GracefulLogger;
  /** 默认 process.exit；测试注入记录器 */
  exit?: (code: number) => void;
  /** 退出前清理（例如终止 worker 池）；抛错不影响退出 */
  onShutdown?: () => void | Promise<void>;
}

export interface GracefulController {
  shutdown: (signal: string) => Promise<void>;
  isShuttingDown: () => boolean;
  /** 供测试推进"强制退出定时器" */
  force: () => Promise<void>;
}

export function installGracefulShutdown(deps: GracefulShutdownDeps): GracefulController {
  const timeoutMs = deps.timeoutMs ?? 12_000;
  const log = deps.log ?? ((m: string) => console.log(m));
  const exit = deps.exit ?? ((code: number) => process.exit(code));

  let closing = false;
  let timer: NodeJS.Timeout | null = null;

  const cleanup = async () => {
    try { await deps.onShutdown?.(); } catch (e) {
      log(`[shutdown] 清理失败（不影响退出）: ${(e as Error)?.message ?? e}`);
    }
  };

  const force = async () => {
    if (timer) { clearTimeout(timer); timer = null; }
    log('[shutdown] 强制关闭所有连接并退出');
    try { deps.server.closeAllConnections?.(); } catch { /* 忽略 */ }
    await cleanup();
    exit(0);
  };

  const shutdown = async (signal: string) => {
    if (closing) {
      log(`[shutdown] 再次收到 ${signal} → 立即退出`);
      await force();
      return;
    }
    closing = true;
    log(`[shutdown] 收到 ${signal}：停止接收新请求，等待在途请求完成（最多 ${Math.round(timeoutMs / 1000)}s）`);
    // 超时兜底：必须自己兜，否则某个卡住的连接能让进程永远退不掉（部署会挂住）
    timer = setTimeout(() => { void force(); }, timeoutMs);
    timer.unref?.();

    await new Promise<void>((resolve) => {
      try {
        deps.server.close(() => resolve());
      } catch {
        resolve();
      }
    });
    if (timer) { clearTimeout(timer); timer = null; }
    log('[shutdown] 在途请求已结束，进程退出');
    await cleanup();
    exit(0);
  };

  return { shutdown, isShuttingDown: () => closing, force };
}
