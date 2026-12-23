/**
 * B4499 —— **总预算必须覆盖"打开 COG / 取图像"这两步**，不能只覆盖 `readRasters`
 *
 * 现场（真实用户 2026-11-16/17）：`GET /api/dem/copernicus` n=3、**p50 25,004ms、全 502/503**；
 * 复现（2.2° bbox / 5 瓦片）：**31.4s / 28.2s** 才返回，且返回的是 `degraded:true, resolution:951`
 * （overview 粗层）⇒ 客户端 B4417 会 `return null` 换 terrarium ⇒ **用户白等 30 秒还是没数据**。
 *
 * 根因（B4386 同族："deadline 只在批间检查等于没设"）：
 * - `readRasters` / `tiff.readRasters` 有 `readTimeoutFor()` 包着；
 * - 但 `getImageCached()`（内部要 **open COG + 若干 range 往返**）与 `getTiffObjectCached()` **没有任何限时**
 *   ⇒ 预算早就耗尽，仍在这里继续等 6s+。
 *
 * 处置：把"带期限的等待"抽成纯工具 `withDeadline(promise, ms, label)`，
 * 超时 reject 且**定时器 `unref`**（不拖住进程退出）；两处取数都用它。
 */

export class DeadlineExceededError extends Error {
  readonly label: string;
  readonly ms: number;
  constructor(label: string, ms: number) {
    super(`${label} 超时（预算 ${ms}ms）`);
    this.name = 'DeadlineExceededError';
    this.label = label;
    this.ms = ms;
  }
}

/**
 * 给任意 promise 加"硬期限"。
 * - `ms <= 0`：立即 reject（预算已耗尽时**不要再出站**）；
 * - 正常/异常都会清掉定时器，避免测试进程挂住。
 */
/**
 * B5670（复审 PERF-01 / 取消协议）—— **延迟启动 + AbortSignal**。
 *
 * `withDeadline(promise, …)` 只能"停止等待"，底层工作已经在跑（复审实测：0ms 仍执行一次预构造任务）。
 * 本函数先验预算：`ms <= 0` ⇒ **不启动工厂**；启动后超时 ⇒ `controller.abort()` 并把 signal 交给底层
 * （COG/fetch 支持时才能真正取消），拒绝的 `DeadlineExceededError` 带 `aborted=true`。
 */
export function withDeadlineFactory<T>(
  factory: (signal: AbortSignal) => Promise<T>,
  ms: number,
  label = 'operation',
): Promise<T> {
  const remaining = Number(ms);
  if (!Number.isFinite(remaining) || remaining <= 0) {
    // 预算已耗尽：**不要开新工作**（复审原话）
    return Promise.reject(new DeadlineExceededError(label, Math.max(0, Number(remaining) || 0)));
  }
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let work: Promise<T>;
  try {
    work = factory(controller.signal);
  } catch (e) {
    return Promise.reject(e);
  }
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      /**
       * 先 reject 再 abort：工厂里的 abort 监听常常**同步 resolve**（返回哨兵值），
       * 如果先 abort，race 会先看到 resolved，超时就被吞掉了（本批首跑实测）。
       */
      const err = new DeadlineExceededError(label, remaining);
      (err as DeadlineExceededError & { aborted?: boolean }).aborted = true;
      reject(err);
      try { controller.abort(); } catch { /* 已中止 */ }
    }, remaining);
    (timer as unknown as { unref?: () => void }).unref?.();
  });
  return Promise.race([work, timeout]).finally(() => {
    if (timer) clearTimeout(timer);
  }) as Promise<T>;
}

export function withDeadline<T>(promise: Promise<T>, ms: number, label = 'operation'): Promise<T> {
  if (!Number.isFinite(ms) || ms <= 0) {
    // 让调用方的 promise 自己跑完即可（不 await），此处直接失败
    void promise.catch(() => {});
    return Promise.reject(new DeadlineExceededError(label, Math.max(0, Number(ms) || 0)));
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new DeadlineExceededError(label, ms)), ms);
    // Node：不要让一个纯定时器拖住进程退出（浏览器里没有 unref，用可选调用）
    (timer as unknown as { unref?: () => void }).unref?.();
  });
  return Promise.race([promise, timeout]).finally(() => {
    if (timer) clearTimeout(timer);
  }) as Promise<T>;
}
