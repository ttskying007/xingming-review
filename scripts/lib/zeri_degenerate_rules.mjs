/**
 * 择日"跨样本恒定"审计的**判据**（纯函数，无副作用）
 *
 * B4873b —— 从 `scripts/audit_zeri_degenerate.mjs` 抽出来的理由有两个：
 * 1. **判据要能被单测直接驱动**（脚本是 top-level await + import TS 引擎，vitest 里没法直接调）；
 * 2. 测试里"spawn 证据写手"会被 `check_evidence_isolation` 的 **±N 行窗口**误判
 *    （同一个坑 B3897 首版、B4873 首版都踩过）—— 抽成纯函数后测试**不需要 spawn**。
 */

/** 5 组输入：坐山 × 事由 × 年份 × 月份 各不相同 */
export const ZERI_CASES = [
  { label: '子山·开业·2026·全月', sitting: '子', event: '开业', year: 2026, months: [1, 12] },
  { label: '丑山·嫁娶·2026·全月', sitting: '丑', event: '嫁娶', year: 2026, months: [1, 12] },
  { label: '卯山·动土·2027·上半年', sitting: '卯', event: '动土', year: 2027, months: [1, 6] },
  { label: '酉山·入宅·2025·下半年', sitting: '酉', event: '入宅', year: 2025, months: [7, 12] },
  { label: '午山·开市·2028·春季', sitting: '午', event: '开市', year: 2028, months: [2, 5] },
];

/**
 * B4874 —— `findExtraRegistrations` 已上移到 `degenerate_fields.mjs`（三个审计共用一份，
 * B3870：同一不变量只许一份实现）。这里 re-export 保持既有 import 路径不变。
 */
export { findExtraRegistrations } from './degenerate_fields.mjs';
