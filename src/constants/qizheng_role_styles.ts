/**
 * B1007：七政四余「恩用仇难体平」角色配色**单一来源**（B640 类改造）
 *
 * 由来（枚举对拍审计）：引擎 `QizhengStarRole` 的 role 取值为
 *   `"恩" | "用" | "仇" | "难" | "体" | "平"`
 * 六个（见 `qizheng_liunian_engine.ts`），但两个消费面板各持一份映射：
 *   · `QizhengLiunianPanel.ROLE_STYLES`：**6 键齐全**且带 `|| ROLE_STYLES["平"]` 兜底 ✓
 *   · `QizhengPanel.EYCN_STYLES`：**缺「平」**且**无兜底** ⇒ 一旦以「平」为键查表，
 *     className 会拼出 `...undefined`（徽章无样式）——当前仅因该处遍历固定 5 标签而未暴露，
 *     属**潜在缺口**（引擎已把「平」列为合法值）。
 *
 * 现口径：两面板共用本文件的单一映射（键集与引擎 role 全集一致），
 * 并以 `roleStyle()` 提供**未知值兜底**，避免再次出现「查表落空 → 无样式」。
 */

/** 引擎 `QizhengStarRole` 的全部合法取值（与 qizheng_liunian_engine.ts 类型定义保持一致） */
export const QIZHENG_ROLES = ['体', '恩', '用', '仇', '难', '平'] as const;
export type QizhengRole = (typeof QIZHENG_ROLES)[number];

/** 角色 → Tailwind 徽章样式（深色主题 Astrolabe Dark 口径） */
export const QIZHENG_ROLE_STYLES: Record<QizhengRole, string> = {
  恩: 'text-emerald-400 bg-emerald-950/30 border-emerald-900/30',
  用: 'text-cyan-400 bg-cyan-950/30 border-cyan-900/30',
  仇: 'text-amber-400 bg-amber-950/30 border-amber-900/30',
  难: 'text-rose-400 bg-rose-950/30 border-rose-900/30',
  体: 'text-indigo-400 bg-indigo-950/30 border-indigo-900/30',
  平: 'text-slate-400 bg-slate-900/30 border-slate-800',
};

/** 取角色样式；未知取值回退「平」（中性色），**不再返回 undefined** */
export function roleStyle(role: string | undefined | null): string {
  if (role && (QIZHENG_ROLES as readonly string[]).includes(role)) {
    return QIZHENG_ROLE_STYLES[role as QizhengRole];
  }
  return QIZHENG_ROLE_STYLES['平'];
}
