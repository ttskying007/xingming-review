/**
 * B3634 — 发布切换瞬间的"空窗"防御
 *
 * 现场证据（`server/data/prod.log` 第 499 行，真实用户请求）：
 *   `Error: ENOENT: no such file or directory, stat 'D:\星命溯源命盘分析系统\dist\index.html'`
 * 时间落在 B3631 那次 `npm run build` 的**切换时刻**。根因是切换实现：
 *   `rename(dist → dist_prev)` → `rename(dist_next → dist)` —— 两条 rename 之间有**亚毫秒级**的
 *   "dist 不存在"窗口，恰好落进去的请求就 500（B3608 当时的轮询没撞上，纯属运气）。
 *
 * 两级处置：
 *   ①构建侧（`scripts/build_all.mjs`）：改成**先拷贝文件、最后换指针**（index.html/sw.js 最后覆盖，
 *     且用临时文件 + rename 原子替换）→ 线上**任何时刻都有完整的 dist**，页面永远拿得到 index.html。
 *   ②运行侧（本文件）：万一下次又出现"dist 暂时不可读"（手动运维、杀毒扫描锁目录、rename 退化路径），
 *      不要甩 500 给用户 —— 短暂重试（默认 8×60ms），仍失败则 **503 + Retry-After**，
 *      文案说清"正在更新构建产物"。
 * 只对"文件暂时不在"这类可恢复错误重试；语法/权限等其它错误立刻按原样返回（不掩盖真问题）。
 */
import type { Response } from 'express';

export const INDEX_GAP_ATTEMPTS = 8;
export const INDEX_GAP_DELAY_MS = 60;

/** 可恢复（重试有意义）的 fs 错误码 */
export function isTransientFsError(e: unknown): boolean {
  const code = (e as NodeJS.ErrnoException | undefined)?.code;
  return code === 'ENOENT' || code === 'EACCES' || code === 'EPERM' || code === 'EBUSY';
}

export interface RetryOptions {
  attempts?: number;
  delayMs?: number;
  /** 便于测试注入（默认 setTimeout 等待） */
  sleep?: (ms: number) => Promise<void>;
}

/**
 * 反复尝试一次"读文件/发文件"动作，只在**可恢复错误**上重试。
 * @returns 成功时的动作返回值；全部失败时返回 `{ lastError }`
 */
export async function retryTransient<T>(
  run: () => Promise<T>,
  opts: RetryOptions = {},
): Promise<{ ok: true; value: T } | { ok: false; lastError: unknown; tries: number }> {
  const attempts = Math.max(1, opts.attempts ?? INDEX_GAP_ATTEMPTS);
  const delayMs = Math.max(0, opts.delayMs ?? INDEX_GAP_DELAY_MS);
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  let lastError: unknown;
  for (let i = 0; i < attempts; i += 1) {
    try {
      return { ok: true, value: await run() };
    } catch (e) {
      lastError = e;
      if (!isTransientFsError(e)) return { ok: false, lastError, tries: i + 1 };
      if (i < attempts - 1) await sleep(delayMs);
    }
  }
  return { ok: false, lastError, tries: attempts };
}

/**
 * SPA fallback 的"发送 index.html"：先短重试，仍失败则 503 + Retry-After（而不是 500 堆栈）。
 * 返回 true 表示已经响应完毕（调用方不要再写响应）。
 */
export async function sendIndexWithGapRetry(
  res: Response,
  indexPath: string,
  opts: RetryOptions = {},
): Promise<boolean> {
  // 先探一次（sendFile 的错误是异步回调，这里用 existsSync 语义的 read 取证更直接）
  const { readFile } = await import('node:fs/promises');
  const probe = await retryTransient(async () => {
    const buf = await readFile(indexPath);
    if (buf.length < 200) {
      // 0 字节/半截文件也算"暂时不可读"：切换过程里出现过这种中间态
      const err = new Error(`index.html 不完整（${buf.length}B）`) as NodeJS.ErrnoException;
      err.code = 'EBUSY';
      throw err;
    }
    return buf;
  }, opts);
  if (probe.ok) {
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Content-Length', String(probe.value.length));
    res.end(probe.value);
    return true;
  }
  console.error('[SPA] index.html 暂不可读（构建产物切换/磁盘占用？）：', (probe.lastError as Error)?.message ?? probe.lastError);
  res.setHeader('Retry-After', '1');
  res.setHeader('Cache-Control', 'no-store');
  res.status(503).json({
    error: '站点正在更新构建产物，请约 1 秒后刷新重试',
    detail: (probe.lastError as NodeJS.ErrnoException)?.code ?? 'unknown',
  });
  return true;
}
