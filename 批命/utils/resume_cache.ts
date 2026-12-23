/**
 * 断点续跑缓存治理（B4280）
 *
 * 现状：`analyzeTechnicalTrendStream` 用 `lifeKline_cache_<四柱>_<反馈历史>` 做**断点续跑**，
 * 每完成一段就 `setItem`，只在**成功收尾**时 `removeItem`。
 * 于是"中途失败/用户关页"的残留会永久留下——每份都可能含几十 KB 的 `fullAnalysis`，
 * 而 key 里带 `feedbackHistory`（用户可以反复追加反馈）⇒ **条目会一直长**，最终把 localStorage 吃满，
 * 反过来让 B4279 的历史裁剪也救不回来（历史写不进去）。
 *
 * 本模块只做**纯决策**：给定候选条目（key + 原值 + 解析出的 savedAt），
 * 决定保留哪些、删哪些；真正的 `removeItem` 留在调用方。
 *
 * 规则（同时满足）：
 *   ① **条数** ≤ maxEntries（默认 3）；
 *   ② **总字节** ≤ maxBytes（默认 2MB，估算 = 原始字符串长度 × 2）；
 *   ③ **最新一条永不删**（哪怕它自己就超预算——否则会边写边删、续跑永远失效）；
 *   ④ 缺 `savedAt` 的**旧格式条目**按"最旧"处理（先删），因为它们无法判断新鲜度。
 */

export const RESUME_CACHE_PREFIX = 'lifeKline_cache_';

export interface ResumeCacheEntry {
  key: string;
  /** localStorage 原始字符串 */
  raw: string;
  /** 写入时间（旧格式没有 ⇒ 0） */
  savedAt: number;
}

export interface PruneDecision {
  keep: string[];
  drop: string[];
  /** 估算保留字节 */
  keptBytes: number;
  /** 因条数被删的数量 */
  droppedByCount: number;
  /** 因字节超预算被删的数量 */
  droppedByBytes: number;
  /** 因旧格式（无 savedAt）被删的数量 */
  droppedLegacy: number;
}

/** 从原始字符串里解析 savedAt（解析失败 ⇒ 0） */
export function savedAtOf(raw: string): number {
  try {
    const obj = JSON.parse(raw) as { savedAt?: unknown };
    const v = obj?.savedAt;
    return typeof v === 'number' && Number.isFinite(v) ? v : 0;
  } catch {
    return 0;
  }
}

const bytesOf = (raw: string) => raw.length * 2;

/** 决策：保留哪些续跑缓存 */
export function pruneResumeCache(
  entries: ResumeCacheEntry[],
  opts: { maxEntries?: number; maxBytes?: number } = {},
): PruneDecision {
  const maxEntries = opts.maxEntries ?? 3;
  const maxBytes = opts.maxBytes ?? 2_000_000;
  const out: PruneDecision = { keep: [], drop: [], keptBytes: 0, droppedByCount: 0, droppedByBytes: 0, droppedLegacy: 0 };
  if (!Array.isArray(entries) || entries.length === 0) return out;

  // 新 → 旧（savedAt 相同则按 key 稳定排序，保证可测）
  const sorted = [...entries].sort((a, b) => (b.savedAt - a.savedAt) || a.key.localeCompare(b.key));

  for (const e of sorted) {
    const isNewest = out.keep.length === 0;
    if (isNewest) {
      out.keep.push(e.key);
      out.keptBytes += bytesOf(e.raw);
      continue;
    }
    if (e.savedAt === 0) {
      out.drop.push(e.key);
      out.droppedLegacy++;
      continue;
    }
    if (out.keep.length >= maxEntries) {
      out.drop.push(e.key);
      out.droppedByCount++;
      continue;
    }
    if (out.keptBytes + bytesOf(e.raw) > maxBytes) {
      out.drop.push(e.key);
      out.droppedByBytes++;
      continue;
    }
    out.keep.push(e.key);
    out.keptBytes += bytesOf(e.raw);
  }
  return out;
}
