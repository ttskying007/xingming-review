/**
 * B4494 —— `synthesisJudgement` 里两条**恒定结论句**的如实化
 *
 * 现场（B4493 跨盘恒定审计首次跑出来的）：
 * ```ts
 * conflictResolution: maleficAspectsCount > auspiciousAspectsCount
 *   ? "难星凶煞侵凌，宜守正防微以解之"
 *   : "吉星三合照临，逢凶化吉，福星解难",          // ← 0 组 vs 0 组 也走这里：**缺数据给吉**
 * cannotConcludeReason: canConclude ? undefined : "历史回测契合度低于 55% 阈值…",  // ← 无样本也这么说：**指标根本不存在**
 * ```
 * 口径（B3863/B3864/B3907 同族）：
 *  - **两侧都为 0 ⇒ 不裁断**（不是"吉"）；且必须写出组数，让人能核对；
 *  - `accuracyVal === null`（无回测样本）与"低于 55% 阈值"是**两件事**，不许共用一句话。
 *
 * 本模块是纯函数：引擎只负责传计数，便于逐项锁（不改变任何分数/等级）。
 */

/** 约 69 组相位网络里，吉/凶组数 → 一句化解建议（0/0 不裁断） */
export function describeConflictResolution(auspicious: number, malefic: number): string {
  const a = Number.isFinite(auspicious) ? Math.max(0, Math.round(auspicious)) : 0;
  const m = Number.isFinite(malefic) ? Math.max(0, Math.round(malefic)) : 0;
  if (a + m === 0) return '未检出可用吉凶相位（吉 0 / 凶 0 组）⇒ 不作吉凶裁断';
  if (m > a) return `难星凶煞侵凌（吉 ${a} / 凶 ${m} 组），宜守正防微以解之`;
  return `吉多于凶（吉 ${a} / 凶 ${m} 组），宜借势进取、逢凶化吉`;
}

/**
 * 不能下结论的原因：**无样本** ≠ **契合度低于阈值**
 * @param accuracy 回测契合度 0–1；`null` = 无回测样本
 * @param canConclude 是否达到可断阈值
 */
export function describeCannotConclude(accuracy: number | null | undefined, canConclude: boolean): string | undefined {
  if (canConclude) return undefined;
  if (accuracy === null || accuracy === undefined || !Number.isFinite(accuracy)) {
    return '未提供历史回测样本（0 条大事）⇒ 无法计算契合度，不作定盘/断事判断。';
  }
  return `历史回测契合度 ${Math.round(accuracy * 100)}% 低于 55% 阈值，生辰有待校准定盘。`;
}
