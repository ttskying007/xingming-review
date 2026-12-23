import type { YangHouseInput, YinHouseInput } from '../types';

/**
 * B5565 —— 入住年解析的单一入口。
 *
 * 现场：`moveInDate` 在 `YangHouseInput` 里，但只有奇门读了；玄空/九星/大运/大卦/蒋氏
 * 都只读 `moveInYear` ⇒ 用户填日期时被静默当成"没填"，落到当前年/2024 默认。
 *
 * 语义：`moveInYear` 优先；否则取 `moveInDate` 前 4 位；都没有返回 fallback（调用方决定）。
 */
export function resolveMoveInYear(
  input: YangHouseInput | YinHouseInput | null | undefined,
  fallback?: number,
): number | undefined {
  const src = input as { moveInYear?: unknown; moveInDate?: unknown } | null | undefined;
  const explicit = Number(src?.moveInYear);
  if (Number.isFinite(explicit) && explicit > 0) return explicit;
  const raw = src?.moveInDate;
  if (raw != null && String(raw).trim()) {
    const y = Number(String(raw).slice(0, 4));
    if (Number.isFinite(y) && y > 0) return y;
  }
  return fallback;
}
