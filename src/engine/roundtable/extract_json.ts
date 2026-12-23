/**
 * LLM 输出 JSON 提取（通用化）
 *
 * 从 LLM 回复中提取 JSON（容忍 ```json 围栏/前后杂文/截断）。
 * 从 vision_assist.extractVisionJson 抽离为通用工具，供圆桌编排/视觉辅助共用。
 */

/** 从 LLM 文本中提取 JSON 对象（返回 null 表示未找到/解析失败） */
export function extractJsonObject(raw: string): unknown | null {
  if (!raw) return null;
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = fenced ? fenced[1] : raw;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1));
  } catch {
    return null;
  }
}

/** 从 LLM 文本中提取 JSON 数组（用于多条目输出；null 表示未找到） */
export function extractJsonArray(raw: string): unknown[] | null {
  if (!raw) return null;
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = fenced ? fenced[1] : raw;
  const start = candidate.indexOf('[');
  const end = candidate.lastIndexOf(']');
  if (start < 0 || end <= start) return null;
  try {
    const v = JSON.parse(candidate.slice(start, end + 1));
    return Array.isArray(v) ? v : null;
  } catch {
    return null;
  }
}

/** 安全读字符串字段（容忍缺省） */
export function strField(obj: unknown, key: string, fallback = ''): string {
  if (typeof obj !== 'object' || obj === null) return fallback;
  const v = (obj as Record<string, unknown>)[key];
  return typeof v === 'string' ? v : fallback;
}

/** 安全读数字字段（容忍缺省/越界 clamp） */
export function numField(obj: unknown, key: string, fallback: number, min?: number, max?: number): number {
  if (typeof obj !== 'object' || obj === null) return fallback;
  const v = (obj as Record<string, unknown>)[key];
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  if (min !== undefined && v < min) return min;
  if (max !== undefined && v > max) return max;
  return v;
}

/** 安全读布尔字段 */
export function boolField(obj: unknown, key: string, fallback = false): boolean {
  if (typeof obj !== 'object' || obj === null) return fallback;
  const v = (obj as Record<string, unknown>)[key];
  return typeof v === 'boolean' ? v : fallback;
}

/** 安全读数组字段（过滤非对象条目） */
export function arrField(obj: unknown, key: string): Record<string, unknown>[] {
  if (typeof obj !== 'object' || obj === null) return [];
  const v = (obj as Record<string, unknown>)[key];
  if (!Array.isArray(v)) return [];
  return v.filter((x): x is Record<string, unknown> => typeof x === 'object' && x !== null);
}
