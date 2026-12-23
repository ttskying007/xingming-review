/**
 * B3531 — 循环引用安全的 JSON 克隆
 *
 * 实据：`server/data/client_errors-2026-10-21.jsonl` 有 1 条
 *   「Converting circular structure to JSON --> starting at object …」
 * 可疑点：本地计算路径 `useAnalysis` 与阴宅 `useYinAnalysis` 都直接 `JSON.parse(JSON.stringify(result))`。
 * 命理报告里含**规则对象**（`condition` 闭包等），实测可能带回指引用 → 裸 `JSON.stringify` 直接抛错，
 * 整条「保存历史 / 透传报告」链路失败。
 *
 * 策略：
 *   1. 先按原样 `JSON.stringify`（绝大多数情况可序列化，行为零变化）；
 *   2. 抛错（循环引用）时才退到「去掉重复引用 + 去函数」的宽松模式，并 `console.warn` 留痕；
 *   3. 仍失败返回 `null`，由调用方决定降级（调用点原本就有 try/catch 兜底）。
 *
 * 诚实说明：宽松模式会**丢弃重复引用**（同一对象第二次出现处变为字段缺失），
 * 这是为了「不崩」付出的代价；正常数据不会走到这一分支。
 */
export function safeJsonClone<T>(value: T, label = 'safeJsonClone'): T | null {
  try {
    return JSON.parse(JSON.stringify(value)) as T;
  } catch (err) {
    const seen = new WeakSet<object>();
    try {
      const cloned = JSON.parse(
        JSON.stringify(value, (_key, v) => {
          if (typeof v === 'function') return undefined;
          if (v && typeof v === 'object') {
            if (seen.has(v as object)) return undefined;
            seen.add(v as object);
          }
          return v;
        }),
      ) as T;
      console.warn(`[${label}] 检测到循环引用，已按宽松模式序列化（重复引用被丢弃）`, err instanceof Error ? err.message : err);
      return cloned;
    } catch (err2) {
      console.error(`[${label}] 宽松序列化仍失败，返回 null`, err2 instanceof Error ? err2.message : err2);
      return null;
    }
  }
}
