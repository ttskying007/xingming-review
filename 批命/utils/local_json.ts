/**
 * localStorage 安全读取与历史记录校验（B4281）
 *
 * 现场两处硬伤：
 *  1. `App.tsx` 初始 state：`useState(() => JSON.parse(localStorage.getItem(HISTORY) || '[]'))`
 *     —— 一旦存的是**坏 JSON**（写入被截断、手工改坏、旧版本格式），`JSON.parse` 会在**首次渲染时抛错**，
 *     整个应用白屏，且用户连"清空历史"的入口都进不去（死锁）。
 *  2. 历史回放：`onClick={() => { setCandles(h.candles); setMetadata(h.metadata); … }}`
 *     —— 老记录可能缺 `candles/events/analysis/metadata`，回放后 `LifeChart` 或后续 `meta.pillars.map` 会崩。
 *
 * 本模块提供纯函数：`readJsonSafe()`（永不抛）、`isHistoryRecordLike()`/`sanitizeHistoryRecords()`（过滤坏记录）。
 * 诚实边界：校验只保证"结构够用"，不保证内容语义正确（那是引擎的事）。
 */

export interface StorageLike {
  getItem(key: string): string | null;
}

/** 读取并解析 JSON；任何异常/空值 → fallback（**永不抛**） */
export function readJsonSafe<T>(storage: StorageLike | null | undefined, key: string, fallback: T): T {
  try {
    const raw = storage?.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return (parsed ?? fallback) as T;
  } catch {
    return fallback;
  }
}

/** 历史记录是否"够用"（candles 为数组、analysis 为字符串、metadata 有 pillars 数组） */
export function isHistoryRecordLike(rec: unknown): boolean {
  if (!rec || typeof rec !== 'object') return false;
  const r = rec as Record<string, unknown>;
  if (!Array.isArray(r.candles)) return false;
  if (typeof r.analysis !== 'string') return false;
  const meta = r.metadata as Record<string, unknown> | undefined;
  if (!meta || typeof meta !== 'object') return false;
  if (!Array.isArray(meta.pillars)) return false;
  return true;
}

export interface SanitizeResult<T> {
  records: T[];
  dropped: number;
}

/** 过滤掉结构不完整的历史记录（保留原有顺序） */
export function sanitizeHistoryRecords<T>(records: unknown): SanitizeResult<T> {
  if (!Array.isArray(records)) return { records: [], dropped: 0 };
  const kept = records.filter(isHistoryRecordLike) as T[];
  return { records: kept, dropped: records.length - kept.length };
}

/** 元数据是否"够用"（gender 合法、pillars 为对象数组且每项有 stem/branch、firstLuckYear 为数字） */
export function isDestinyMetaLike(meta: unknown): boolean {
  if (!meta || typeof meta !== 'object') return false;
  const m = meta as Record<string, unknown>;
  if (m.gender !== 'male' && m.gender !== 'female') return false;
  if (typeof m.firstLuckYear !== 'number' || !Number.isFinite(m.firstLuckYear)) return false;
  if (!Array.isArray(m.pillars) || m.pillars.length === 0) return false;
  for (const p of m.pillars as unknown[]) {
    if (!p || typeof p !== 'object') return false;
    const q = p as Record<string, unknown>;
    if (typeof q.stem !== 'string' || typeof q.branch !== 'string') return false;
  }
  return true;
}

/**
 * 读一个"枚举型"字符串设置（theme / timeFrame 之类）。
 * 非法值（历史版本写过别的值、手工改过、空串）**不抛错**，直接回退 fallback —— 
 * 但会用 `onInvalid` 回调留痕（静默回退会让"设置没生效"无从排查）。
 */
export function readEnumSafe<T extends string>(
  storage: StorageLike | null | undefined,
  key: string,
  allowed: readonly T[],
  fallback: T,
  onInvalid?: (raw: string) => void,
): T {
  try {
    const raw = storage?.getItem(key);
    if (raw === null || raw === undefined || raw === '') return fallback;
    if ((allowed as readonly string[]).includes(raw)) return raw as T;
    onInvalid?.(raw);
    return fallback;
  } catch {
    return fallback;
  }
}

/** 读一段文本设置（裁剪首尾空白、限制长度，避免被异常超长串拖慢） */
export function readTextSafe(
  storage: StorageLike | null | undefined,
  key: string,
  fallback: string,
  maxLen = 20000,
): string {
  try {
    const raw = storage?.getItem(key);
    if (raw === null || raw === undefined) return fallback;
    const t = raw.trim();
    if (!t) return fallback;
    return t.length > maxLen ? t.slice(0, maxLen) : t;
  } catch {
    return fallback;
  }
}
