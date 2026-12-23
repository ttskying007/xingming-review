/**
 * B4746 —— 导出（PDF/打印）里的"综合建议"不该只印前 8 条。
 *
 * 由来：真实阴宅报告 `results[0].recommendations` 实测 **14 条**，而旧实现 `.slice(0, 8)`
 * ⇒ 后 6 条（地形类型/坐向、范围不足提示、砂手不足、坐向五行相克…）**在导出件里整段消失**，
 * 而面板是全量渲染的 —— 同一份分析，导出与面板内容不一致。
 *
 * 判据：**逐条保留**（文本量可忽略），上限只做安全阀；被截断时必须**明写还有几条**
 * （"未导出 ≠ 没有"）。
 */
export interface ExportRecommendationPick {
  items: string[];
  /** 被安全阀截掉的条数（0 = 未截断） */
  dropped: number;
}

export function pickExportRecommendations(
  recs: readonly unknown[] | null | undefined,
  max = 40,
): ExportRecommendationPick {
  const all = (recs ?? []).map((r) => String(r ?? '')).filter((s) => s.trim().length > 0);
  const cap = Math.max(1, Math.floor(max));
  if (all.length <= cap) return { items: all, dropped: 0 };
  return { items: all.slice(0, cap), dropped: all.length - cap };
}
