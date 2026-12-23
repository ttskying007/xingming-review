/**
 * B4226 — **"引擎跳过"要分确定性/瞬时**，否则一份瞬时失败的报告会被缓存永久固化
 *
 * ## 起点（B4222 的镜像面）
 * 阴宅那边刚修完「降级报告被缓存」（`shouldCacheYinReport`），聚合报告侧同样有风险：
 * `moduleSkips` 的三个来源（紫微 / 邵子 / 六爻）**全部在 `catch` 里产生**（B3998），
 * 也就是说报告里"某板块缺失"可能来自两类完全不同的原因：
 *
 * | 类别 | 例子 | 重算有用吗 |
 * |---|---|---|
 * | **表缺项 / 参数非法**（确定性） | `紫微排盘失败：年支「X」不在十二支表内`、`六十四卦表缺少卦名` | **没用**（下次一样失败） |
 * | **引擎异常**（瞬时/未知） | `TypeError: Cannot read properties of undefined`、OOM 包装 | **有用**（可能只是那一次） |
 *
 * 而聚合报告会被缓存（`/api/calculate` 的 `calculate_cache`，B3.1）⇒
 * 只要瞬时失败发生一次，**那份缺了板块的报告就会被反复命中**，用户重算也拿不到。
 *
 * ## 处置（保守）
 * `classifySkipCause(reason)`：**只把"明确的表/参数问题"判为确定性**，其余（含未知）一律
 * 当 **瞬时**（`engine-error`）⇒ 不入缓存。宁可多算几次，也不要把瞬间的坏结果钉死。
 *
 * 边界（诚实）：这是**基于错误文案的分类**，因此：
 * - 文案改了要同步（锁里有样例表）；
 * - 未知一律按"瞬时"处理（方向明确：错在**多算**，不在"悄悄留下坏报告"）。
 */

export type SkipCause = 'table-gap' | 'engine-error';

/**
 * 确定性跳过的文案特征（**必须保守**：拿不准就不加）。
 * 依据是本仓真实的 throw 文案（ziwei/shaozi/liuyao 引擎里的表校验分支）。
 */
const TABLE_GAP_PATTERNS: RegExp[] = [
  /**
   * B4226b — **农历表越界**（实测文案，2026-11-10）：
   * `solarToLunarAccurate: 公历 1857-1-1 早于查表基准 1857-01-26（数据表 1857-2100），不支持农历转换`
   * 这是**输入决定**的（同一个生辰每次都一样），本该可缓存；
   * 首版漏了它 ⇒ 这类请求每次白算 ~9.9s（实测两次 9,877ms / 9,588ms 全量重算）。
   */
  /早于查表基准/,
  /晚于查表基准/,
  /不支持农历转换/,
  /不在[^，。]{0,20}表内/,        // 「年支「X」不在十二支表内」「纳音不在五行局表内」
  /表缺少/,                        // 「六十四卦表缺少卦名」
  /表不完整/,                      // 「CODE_TO_TRIGRAM 表不完整」
  /超出[^，。]{0,20}范围/,         // 「超出辟卦表范围(181~930)」
  /必须是正整数/,                  // 参数非法（数字起卦）
  /不在先天八卦数/,                // 参数越界
];

export function classifySkipCause(reason: string | null | undefined): SkipCause {
  const s = String(reason ?? '').trim();
  if (!s) return 'engine-error';   // 空原因 = 不知道发生了什么 ⇒ 按瞬时（不许当"可缓存"）
  for (const re of TABLE_GAP_PATTERNS) {
    if (re.test(s)) return 'table-gap';
  }
  return 'engine-error';
}

/** 报告里的 moduleSkips 条目（`cause` 由处理器补上） */
export interface ModuleSkipLike {
  module: string;
  reason: string;
  cause?: SkipCause;
}

/**
 * 聚合报告是否**允许进缓存**。
 *
 * 判据：任一 `moduleSkips` 条目的原因是"瞬时"（`engine-error`）⇒ 不缓存。
 * 反证：没有任何 skip ⇒ 必须允许（否则所有正常报告都不缓存，"修 bug"会变成"关缓存"）。
 */
export function shouldCacheAggregateReport(report: unknown): { cache: boolean; reason: string } {
  const r = (report ?? {}) as { moduleSkips?: unknown };
  const skips = Array.isArray(r.moduleSkips) ? (r.moduleSkips as ModuleSkipLike[]) : [];
  if (!skips.length) return { cache: true, reason: 'ok' };
  const transient = skips.filter((s) => (s?.cause ?? classifySkipCause(s?.reason)) === 'engine-error');
  if (transient.length) {
    return {
      cache: false,
      reason: `moduleSkips 含瞬时失败：${transient.map((s) => `${s.module}(${String(s.reason).slice(0, 40)})`).join('；')}`,
    };
  }
  return { cache: true, reason: `仅表缺项（${skips.map((s) => s.module).join('/')}），确定性失败可缓存` };
}
