/**
 * 历史记录落盘（B4279）
 *
 * 两个真实问题：
 *  1. **`record.analysis` 存的是闭包里的旧 state**：`handleGenerate` 在 `await analyzeTechnicalTrendStream(...)`
 *     之后写 `analysis: analysis` —— 而 `analysis` 是**函数创建时的快照**（setState 异步），
 *     所以这条历史存的是**上一条命书**（或空串）。修法：用 stream 的**返回值**（`Promise<string>`）。
 *  2. **localStorage 超限会伪装成"推演失败"**：`localStorage.setItem(HISTORY, …)` 与推演在同一条 try 里，
 *     一旦 `QuotaExceededError`，catch 会把状态设为 ERROR —— 命书其实已经生成好了，用户却看到"推演失败"。
 *     修法：落盘单独 try/catch；超限时**按体积裁掉最旧记录**再重试一次，仍失败只告警不报错。
 *
 * 本模块只放**纯函数**（体积估算 / 裁剪），落盘本身留在调用方（便于 mock）。
 */

export interface HistoryLike {
  timestamp?: number;
  [key: string]: unknown;
}

/** 粗估一条记录序列化后的字节数（UTF-16 每字符 2 字节，只做"够用"的量级判断） */
export function estimateHistoryBytes(records: unknown): number {
  try {
    return JSON.stringify(records).length * 2;
  } catch {
    return 0;
  }
}

export interface CapResult<T> {
  records: T[];
  /** 被裁掉的条数 */
  dropped: number;
  /** 裁剪后估算字节 */
  bytes: number;
}

/**
 * 按预算裁剪（保留**最新**的若干条；默认预算 3.2MB，给 localStorage 5MB 留余量）。
 * 输入按"新→旧"排列（App 里就是 `[record, ...history]`）。
 */
export function capHistory<T>(records: T[], maxBytes = 3_200_000): CapResult<T> {
  if (!Array.isArray(records) || records.length === 0) {
    return { records: [], dropped: 0, bytes: 0 };
  }
  const total = estimateHistoryBytes(records);
  if (total <= maxBytes) return { records, dropped: 0, bytes: total };

  const kept: T[] = [];
  let bytes = 0;
  for (const r of records) {
    const b = estimateHistoryBytes(r);
    if (kept.length > 0 && bytes + b > maxBytes) break;
    kept.push(r);
    bytes += b;
  }
  return { records: kept, dropped: records.length - kept.length, bytes };
}
