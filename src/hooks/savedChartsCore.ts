/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// ─── 存盘纯逻辑核心（无 React 依赖）───────────────────────────────
// 供 useSavedCharts.ts 使用；独立成文件以便在 node 测试环境中直接 import 测试。

export function byteLength(str: string): number {
  // UTF-8 精确字节数：Blob 在浏览器与 node 18+ 中均可用
  return new Blob([str]).size;
}

export interface CleanupResult<T> {
  kept: T[];
  removedIds: string[];
}

/**
 * 按从旧到新删除条目，直到序列化体积 ≤ targetBytes（O(n) 而非 O(n²)）：
 * 1. 数组级 stringify 一次得初始体积；
 * 2. 每条单次 stringify 预计算体积（O(n)），按从旧到新累积扣除，一次到位；
 * 3. 分隔符估算为渐进上界（估算 ≥ 实际），停止时实际体积必然 ≤ target，无需二次验证。
 * 返回被删除的条目 id 列表。
 */
export function cleanupOldest<T extends { id: string }>(entries: T[], targetBytes: number): CleanupResult<T> {
  if (entries.length === 0) {
    return { kept: [], removedIds: [] };
  }
  // 数组级 stringify（唯一一次全量序列化）
  const initialSize = byteLength(JSON.stringify(entries));
  if (initialSize <= targetBytes) {
    return { kept: [...entries], removedIds: [] };
  }

  // 每条预计算体积（单条 stringify，参数非数组，O(n)）
  const sizes = entries.map(e => byteLength(JSON.stringify(e)));

  const removedIds: string[] = [];
  let removedBytes = 0;
  let keepFrom = 0;
  // 从旧到新（索引 0 最旧）累积扣除，一次到位；至少保留最新 1 条。
  // 体积估算为渐进上界：初始体积含全部 (n-1) 个逗号分隔符，实际保留数组分隔符更少，
  // 故估算 ≥ 实际，while 停止时实际体积必然 ≤ target，无需第 2 次数组级验证，
  // 也不存在 kept.length>1 仍超限的兜底场景（该兜底分支为死代码，已删除）。
  while (keepFrom < entries.length - 1 && initialSize - removedBytes > targetBytes) {
    removedBytes += sizes[keepFrom];
    removedIds.push(entries[keepFrom].id);
    keepFrom++;
  }

  const kept = entries.slice(keepFrom);

  return { kept, removedIds };
}

/** 本地存储清理目标体积（单一常量来源，供 useSavedCharts 引用，避免双处定义漂移） */
export const TARGET_CLEANUP_BYTES = 2 * 1024 * 1024;

/** 兼容旧导出的公开别名（供 useSavedCharts re-export，签名与存储语义兼容） */
export function tryCleanupOldEntries<T extends { id: string }>(
  entries: T[],
  targetBytes?: number,
): CleanupResult<T> {
  return cleanupOldest(entries, targetBytes ?? TARGET_CLEANUP_BYTES);
}

// ─── 防抖持久化调度器（纯 TS，无 React）──────────────────────────

export interface DebouncedPersister<T> {
  /** 合并写入：延迟 delayMs 后触发一次 onFlush，期间多次调用只保留最后一次数据 */
  schedule(data: T): void;
  /** 立即触发一次 onFlush（若有 pending 数据），并取消未到期的定时器 */
  flush(): void;
  /** 销毁：取消定时器并清空 pending，之后不再触发任何回调 */
  dispose(): void;
}

export interface DebouncedPersisterOptions<T> {
  delayMs: number;
  onFlush: (data: T) => void;
}

export function createDebouncedPersister<T>(opts: DebouncedPersisterOptions<T>): DebouncedPersister<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let pending: T | undefined;
  let disposed = false;

  const run = (): void => {
    timer = null;
    if (disposed) return;
    if (pending !== undefined) {
      const data = pending;
      pending = undefined;
      opts.onFlush(data);
    }
  };

  return {
    schedule(data: T): void {
      if (disposed) return;
      pending = data;
      if (timer === null) {
        timer = setTimeout(run, opts.delayMs);
      }
    },
    flush(): void {
      if (disposed) return;
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
      run();
    },
    dispose(): void {
      disposed = true;
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
      pending = undefined;
    },
  };
}
