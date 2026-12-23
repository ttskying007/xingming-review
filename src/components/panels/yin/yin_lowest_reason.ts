/**
 * B4430 —— 「最低项 N（x 分）为什么」的选择逻辑**从 JSX 抽成纯模块**。
 *
 * 由来：B4411 引入这段逻辑时写在 `YinResultsPanel.tsx` 的 IIFE 里，B4420 的锁只能**复刻一份**
 * 过滤规则来断言 —— 仓内纪律「同一判据复制两份必然不一致」正是这种形态。抽出来后：
 * 面板只负责"插在哪"，规则单点可测。
 *
 * 规则（两批的口径合并，**语义不改**）：
 *  1. 取**最低那一维**（并列时按 龙→砂→水→穴→向 的固定顺序取前者，保持稳定）；
 *  2. 该维 `factors` 里先取**贡献 ≤ 0** 的（水维的加减分里，扣分项才是"原因"），最多 2 条；
 *  3. 若没有非正项（`facing` 维的 contribution 是**整维得分**，恒为正，B4420 的空档）⇒
 *     取**贡献最低的两项**；
 *  4. 仍为空 ⇒ 返回 null（面板据此不渲染，**不许硬造原因**）。
 */
export type YinDim = 'dragon' | 'sand' | 'water' | 'xue' | 'facing';

export interface YinFactor {
  name: string;
  measurement?: string;
  ideal?: string;
  contribution?: number;
  reasoning?: string;
  /**
   * **B5242 —— 设计上不计分的因子，绝不能当「最低项为什么」。**
   *
   * 现场：`龙脉长度（参考，不计分）`/`理想朝向（参考，不计分）`/`水系检测（状态，不计分）`
   * 等 5 条 `contribution: 0`（B5240 显式标记）—— 而本模块规则 2 取「贡献 ≤ 0」，它们**天然满足**，
   * 于是面板会把「龙脉长度 3.2km —— 仅作参考、未纳入评分」当成低分原因（自相矛盾）。
   */
  scoring?: boolean;
}

export interface YinLowestReason {
  dim: YinDim;
  /** 中文单字标签（龙/砂/水/穴/向） */
  label: string;
  /** 该维得分（用于标题「最低项 水（0 分）为什么」） */
  score: number;
  factors: YinFactor[];
}

export const YIN_DIM_ORDER: Array<[YinDim, string]> = [
  ['dragon', '龙'],
  ['sand', '砂'],
  ['water', '水'],
  ['xue', '穴'],
  ['facing', '向'],
];

export function pickLowestReason(input: {
  dimensions?: Partial<Record<YinDim, number>> | null;
  breakdowns?: Partial<Record<YinDim, { factors?: YinFactor[] } | undefined>> | null;
} | null | undefined): YinLowestReason | null {
  const dims = input?.dimensions;
  const bds = input?.breakdowns;
  if (!dims || !bds) return null;

  let lowest: { dim: YinDim; label: string; score: number } | null = null;
  for (const [dim, label] of YIN_DIM_ORDER) {
    const v = dims[dim];
    if (typeof v !== 'number' || !Number.isFinite(v)) continue; // 缺维不参与比较（不许当 0）
    if (!lowest || v < lowest.score) lowest = { dim, label, score: v };
  }
  /**
   * B4431 —— **取整后再对外**：实测 `sand` 维是 `10.999999999999996`（加权浮点累积），
   * 直接 `{score}` 渲染成 `10.999999999999996 分`（B3856「12.62298583984375°」同族）。
   * 比较仍用原值（保留排序精度），只在返回时取整。
   */
  if (lowest) lowest = { ...lowest, score: Math.round(lowest.score) };
  if (!lowest) return null;

  /**
   * **B5242：先剔掉 `scoring === false` 的因子**（参考/提示/状态，本就不计分）。
   * 它们 `contribution: 0` 天然满足下面的「≤ 0」，会被当成低分原因 ——
   * 面板就会出现「最低项 龙（x 分）为什么 · 龙脉长度（参考，不计分）…」，自相矛盾。
   */
  const allFactors = (bds[lowest.dim]?.factors ?? []) as YinFactor[];
  const all = allFactors.filter((f) => f.scoring !== false);
  let factors = all.filter((f) => (f.contribution ?? 0) <= 0).slice(0, 2); // trunc-ok: 纯函数只取最低 2 项（面板侧负责展示「为什么」）
  if (factors.length === 0) {
    factors = [...all].sort((a, b) => (a.contribution ?? 0) - (b.contribution ?? 0)).slice(0, 2); // trunc-ok: 纯函数兜底取最低 2 项（面板侧负责展示）
  }
  if (factors.length === 0) return null;

  return { ...lowest, factors };
}
