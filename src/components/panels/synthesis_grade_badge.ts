/**
 * B4491 —— B4482 把置信度改成 `null`、等级改成 `'未定'` 之后，**消费方的兜底没跟上**：
 *
 * 现场（`CalibrationDashboard`）：
 * ```
 * 等级徽标：A→绿 / B→靛 / C→琥珀 / 其它→红  ⇒ '未定' 掉进 else，显示红底「未定等命局」（读起来像"差"）
 * 置信度：  {confidenceScore}%                ⇒ 渲染成「null%」
 * 标题：    「五步证据综合考评等等」            ⇒ 多了一个"等等"
 * ```
 * 口径：
 *  - `未定` 必须走**中性**样式并显示「未定（缺回测样本）」，**不许用危险色**；
 *  - `confidenceScore == null` ⇒ 显示「未定」而不是 `null%`；
 *  - 其余等级（A/B/C/D/E/F）照旧分级配色。
 *
 * 本模块是**纯函数**（面板只渲染），便于逐项锁。
 */

export interface GradeBadge {
  /** Tailwind 类名（背景+文字色） */
  cls: string;
  /** 徽标文案 */
  text: string;
  /** 语义档：good / mid / warn / unknown */
  tone: 'good' | 'mid' | 'warn' | 'unknown';
}

/** 等级 → 徽标（`未定`/空值 ⇒ 中性，绝不使用危险色） */
export function gradeBadge(grade: string | null | undefined): GradeBadge {
  const g = String(grade ?? '').trim();
  if (g === 'A') return { cls: 'bg-emerald-500/15 text-emerald-400', text: 'A 等命局', tone: 'good' };
  if (g === 'B') return { cls: 'bg-indigo-500/15 text-indigo-400', text: 'B 等命局', tone: 'good' };
  if (g === 'C') return { cls: 'bg-amber-500/15 text-amber-400', text: 'C 等命局', tone: 'mid' };
  if (g === 'D' || g === 'E' || g === 'F') return { cls: 'bg-rose-500/15 text-rose-400', text: `${g} 等命局`, tone: 'warn' };
  // '未定' / 缺省 / 未知
  return { cls: 'bg-slate-700/40 text-slate-300', text: '未定（缺回测样本）', tone: 'unknown' };
}

/** 置信度文案：null ⇒ 「未定」，**不许出现 `null%`** */
export function confidenceText(score: number | null | undefined): string {
  if (typeof score !== 'number' || !Number.isFinite(score)) return '未定（无回测样本）';
  return `${Math.round(score)}%`;
}
