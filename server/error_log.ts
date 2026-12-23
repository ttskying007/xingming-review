/**
 * B3498 — 服务端错误留痕（可观测性缺口）
 *
 * 起因（真实取证受阻）：2026-10-22 的 `user_activity-20261022.jsonl` 里有 **2 条
 * `POST /api/fengshui/yin` 500**（01:43:50、01:51:52），但**无从归因**——
 * activityLog 只记 status，不带异常文本；`server/data/prod_server*.log` 停在 2026-08-22。
 * 也就是说：线上出 500 时，我们只知道「某个请求失败了」，不知道「为什么」。
 *
 * 处置：把 `console.error` 的输出一并落到按天 JSONL（`server/data/server_errors-YYYY-MM-DD.jsonl`），
 * 这样现有的每一条 `console.error("... Error:", err)` 都自动成为可检索证据，不需要改几十处 catch。
 *
 * 边界（诚实）：
 *  - 只捕获 `console.error` 的第一段文本 + 序列化后的附加参数（截断 4000 字符），不是完整堆栈追踪器；
 *  - 写盘失败一律静默（日志不能反过来把服务搞崩）；
 *  - `ERROR_LOG=0` 可关闭；测试/CI 用 `ERROR_LOG_FILE` 指向临时文件隔离。
 */
import { appendFileSync, existsSync, mkdirSync, readdirSync, statSync, unlinkSync } from 'node:fs';
import { currentRequestContext, isProbeContext, probeIdentityFromEnv } from './request_context.ts';
import path from 'node:path';
import { REPO_ROOT } from './esm_paths.ts';   // B5642

const MAX_TEXT = 4000;
let installed = false;
let processHandlersAttached = false;

export function serverErrorLogPath(now = new Date()): string {
  const explicit = process.env.ERROR_LOG_FILE;
  if (explicit) return explicit;
  const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  return path.resolve(errorLogDir(), `server_errors-${day}.jsonl`);
}

/** 把一段错误文本追加到当日错误日志（永不抛错） */
export function appendServerError(text: string, extra?: unknown): void {
  if (process.env.ERROR_LOG === '0') return;
  try {
    // B3694：带上**请求身份**（能归因才谈得上"这是谁造成的错误"）。
    // 归因不到 → 不写 req 字段，下游一律按"真实错误"处理（默认从严）。
    const ctx = currentRequestContext();
    const probe = ctx ? isProbeContext(ctx, probeIdentityFromEnv().userIds, probeIdentityFromEnv().devicePrefixes) : false;
    const entry = {
      ts: Date.now(),
      // B3764：**记下是哪个进程写的**。发布自证第 ⑥ 条（近 10 分钟无真实错误）原本分不清
      // "当前进程还在出错"和"上一代进程崩过、已被重启终结"——后者会让每次修复后的复验
      // 白等 10 分钟（实测：EADDRINUSE 崩溃修好后仍红）。有 pid 才能分开说。
      pid: process.pid,
      text: String(text ?? '').slice(0, MAX_TEXT),
      ...(extra === undefined ? {} : { extra: safeSerialize(extra) }),
      ...(ctx
        ? {
          req: {
            ...(ctx.userId ? { userId: ctx.userId } : {}),
            ...(ctx.deviceId ? { deviceId: ctx.deviceId } : {}),
            ...(ctx.path ? { path: ctx.path } : {}),
            probe,
            // B3740：自报探针名（只有自报过才有）——便于区分是哪一个脚本造成的
            ...(ctx.probeName ? { probeName: ctx.probeName } : {}),
          },
        }
        : {}),
    };
    const file = serverErrorLogPath();
    const dir = path.dirname(file);
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    appendFileSync(file, JSON.stringify(entry) + '\n');
  } catch {
    /* 日志落盘失败不得影响服务 */
  }
}

function safeSerialize(v: unknown): string {
  try {
    if (v instanceof Error) return `${v.name}: ${v.message}\n${(v.stack ?? '').split('\n').slice(0, 6).join('\n')}`.slice(0, MAX_TEXT);
    if (typeof v === 'string') return v.slice(0, MAX_TEXT);
    return JSON.stringify(v).slice(0, MAX_TEXT);
  } catch {
    return String(v).slice(0, MAX_TEXT);
  }
}

/**
 * 挂接 console.error 捕获（幂等）。之后任何 `console.error(...)` 都会同时写 JSONL，
 * 原有控制台输出保持不变（运维照旧看屏幕/进程日志）。
 */
export function installConsoleErrorCapture(): boolean {
  if (installed) return false;
  if (process.env.ERROR_LOG === '0') return false;
  installed = true;
  // B3501：启动时做一次保留期清理（默认 30 天）
  try { pruneServerErrorLogs(); } catch { /* 不阻断 */ }
  const orig = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    try {
      const [first, ...rest] = args;
      appendServerError(
        typeof first === 'string' ? first : safeSerialize(first),
        rest.length ? rest.map((a) => safeSerialize(a)).join(' ') : undefined,
      );
    } catch { /* 捕获失败不阻断原输出 */ }
    orig(...args);
  };
  return true;
}

/** 供测试：是否已挂接 */
export const __isErrorCaptureInstalled = () => installed;

/**
 * B3499 — 进程级异常也留痕（B3498 的差距①：此前只捕获 console.error）。
 *
 * 场景：路由里 `void asyncFn()` 抛错 / 定时器里抛错 → 走 unhandledRejection / uncaughtException，
 * 默认只打到 stderr；若部署方把 stderr 丢进轮转文件（本项目 `prod_server_err.log` 已停在 8-22），
 * 就等于没记。
 *
 * 口径（**已按实测修正**）：
 *  - `unhandledRejection`：**只记录、默认不退出**。⚠️ 这与 Node ≥15 的默认行为**不同**——
 *    Node 24 实测 `Promise.reject()` 未处理 → 进程 exit 1（`UNHANDLED_REJECTION_EXIT=1` 可恢复该默认）。
 *    选择 keep-alive 的理由：本部署没有进程守护（PM2/systemd），退出=站点直接下线；
 *    而单条未处理拒绝通常不足以让进程状态不可用。**代价**：可能会掩盖 bug —— 日志里有栈，需人工盯。
 *  - `uncaughtException`：记录后 **exit(1)**（保持「状态不可信就别硬撑」的默认语义）。
 *  - 幂等；`ERROR_LOG=0` 时不挂。
 */
export function attachProcessErrorHandlers(): boolean {
  if (processHandlersAttached) return false;
  if (process.env.ERROR_LOG === '0') return false;
  processHandlersAttached = true;
  process.on('unhandledRejection', (reason) => {
    appendServerError('[unhandledRejection]', reason);
    // 显式可选：恢复 Node ≥15 默认（未处理拒绝 → 退出），供有守护进程的部署使用
    if (process.env.UNHANDLED_REJECTION_EXIT === '1') {
      console.error('[unhandledRejection] UNHANDLED_REJECTION_EXIT=1 → 按 Node 默认语义退出');
      setTimeout(() => process.exit(1), 50).unref?.();
    }
  });
  process.on('uncaughtException', (err) => {
    // B3835：**EPIPE 不是业务崩溃**，是"写日志的那条管道断了"（日志轮转/磁盘满/父进程退出/管道被关）。
    // 本部署是 `nohup node dist/server.cjs > prod.log`，若 stdout 管道断掉，任何 console.log 都会抛 EPIPE
    // → 走到这里 → exit(1) → **站点静默下线**（没有守护进程）。所以 EPIPE 只留痕、不退出。
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === 'EPIPE') {
      appendServerError('[uncaughtException][EPIPE 已忽略]', err);
      return;
    }
    appendServerError('[uncaughtException]', err);
    // 交给默认终止语义：记录完成后退出（守护进程会拉起）
    process.exitCode = 1;
    setTimeout(() => process.exit(1), 50).unref?.();
  });
  /**
   * B3835：**stdout/stderr 的 error 事件必须在流上就地接住**。
   * `console.log` 写已关闭的管道时，错误可能由 `process.stdout` 的 'error' 事件抛出
   * （而不是走 uncaughtException）——不接就是进程级未捕获错误。这里统一吞 EPIPE 并留痕。
   */
  for (const [name, stream] of [['stdout', process.stdout], ['stderr', process.stderr]] as const) {
    stream.on('error', (err: NodeJS.ErrnoException) => {
      const c = err?.code;
      // 留痕但**不再往同一个流里写**（避免"写日志失败 → 又写日志 → 再失败"的死循环）
      try { appendServerError(`[${name}][EPIPE 已忽略]`, err); } catch { /* 落盘也失败就算了 */ }
      void c;
    });
  }
  return true;
}

/** 供测试：是否已挂进程级处理 */
export const __areProcessHandlersAttached = () => processHandlersAttached;

/**
 * B3501 — 错误日志保留策略（补 B3498/B3499 的「不轮转」差距）
 *
 * 问题：`server_errors-YYYY-MM-DD.jsonl` 按天新增、**只增不减**。B3498 刚修掉「每请求都写一行」的假日志，
 * 但真出问题时（例如某个 500 循环）文件会快速膨胀，而没有任何清理机制。
 *
 * 口径：
 *  - 保留 `ERROR_LOG_KEEP_DAYS`（默认 **30 天**），更早的 `server_errors-*.jsonl` 删除；
 *  - 只处理文件名严格匹配 `server_errors-YYYY-MM-DD.jsonl` 的普通文件，别的一概不碰；
 *  - 设置 `ERROR_LOG_FILE`（测试/自定义路径）时**不清理**，避免误删别人的目录；
 *  - 任何异常静默（清理失败不影响服务）。
 */
export function pruneServerErrorLogs(keepDays = Number(process.env.ERROR_LOG_KEEP_DAYS || 30)): { deleted: number; kept: number } {
  const out = { deleted: 0, kept: 0 };
  if (process.env.ERROR_LOG_FILE) return out;      // 自定义路径：不动目录
  if (process.env.ERROR_LOG === '0') return out;
  if (!Number.isFinite(keepDays) || keepDays <= 0) return out;
  try {
    const dir = errorLogDir();
    if (!existsSync(dir)) return out;
    const cutoff = Date.now() - keepDays * 24 * 3600 * 1000;
    for (const name of readdirSync(dir)) {
      const m = /^server_errors-(\d{4})-(\d{2})-(\d{2})\.jsonl$/.exec(name);
      if (!m) continue;
      const fileDay = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
      const full = `${dir}/${name}`;
      try {
        // 以「文件名日期」为准（进程停机期间不会写），同时要求 mtime 也早于 cutoff（双保险）
        if (fileDay < cutoff && statSync(full).mtimeMs < cutoff) {
          unlinkSync(full);
          out.deleted += 1;
        } else {
          out.kept += 1;
        }
      } catch { out.kept += 1; }
    }
  } catch { /* 清理失败不影响服务 */ }
  return out;
}

function errorLogDir(): string {
  if (process.env.ERROR_LOG_DIR) return process.env.ERROR_LOG_DIR;
  // B3503：日志目录**锚定仓库根**，不依赖 cwd。
  // 起因：线上 400 探针打完却没生成 server_errors 文件——若进程 cwd 不是仓库根（例如从别处 `node dist/server.cjs`），
  //   cwd 相对路径会把日志写到别的地方，等于「留痕机制在线上静默失效」。
  // 定位规则：dev 时本文件在 <root>/server/error_log.ts（__dirname=<root>/server，上一级即仓库根）；
  //   打包后本文件在 <root>/dist/server.cjs（__dirname=<root>/dist，上一级同样即仓库根）。
  //   只有两种情况都不成立时（如 vitest 的 tests/server）才回退 cwd。
  const rootCandidate = REPO_ROOT;   // B5642：ESM 安全（不依赖 __dirname）
  if (existsSync(path.join(rootCandidate, 'server'))) return path.join(rootCandidate, 'server', 'data');
  return path.resolve(process.cwd(), 'server', 'data');
}
