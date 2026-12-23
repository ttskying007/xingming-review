/**
 * B4995 / B4997 —— **可观测台账的字段：要么被机器读，要么写明"只给人看"**
 *
 * ## 为什么
 * B4993 我加了 `medianClean` 就出现"打印了但判据没用它"（B4994 才补读者）；
 * 同文件的 `degradedNames`（B4992）至今只给人看 —— 那**合理**（名字用于人工追查），
 * 但**没人写明**时，下个会话要么当死字段、要么硬接进判据造成误判。
 *
 * ## 口径（B4997 修正：从"全量登记"改成"只登记 human 档"）
 * 首版要求 **21 个字段全部登记**，代价是我得手写 21 条理由，而且写错就是假阴性。
 * 现改成：**字段清单从数据文件自动派生**，只要求"**找不到机器读者**的字段必须在此声明 `human` + 理由"。
 * - 新字段若有人读 ⇒ 什么都不用做（自动通过）；
 * - 新字段若没人读 ⇒ 闸门红，除非在此写明理由。
 * 这样负担落在真正需要解释的那一侧，也不会因为登记表过期而产生假红。
 */
export const HUMAN_ONLY = {
  'history.degradedNames':
    '人工追查"这次缺 OSM 的是哪几座"；不进判据是因为"哪几座降级"本身不改变分数口径（drift 只认数量差）',
  'history.minClean':
    '随 medianClean 一起记录的对照值；判据只用 medianClean（避免两处阈值分叉）',
};

/** 该字段是否被声明为"只给人看"（闸门用） */
export function isHumanOnly(ledger, field) {
  return Object.prototype.hasOwnProperty.call(HUMAN_ONLY, `${ledger}.${field}`);
}

/** human 档必须写够理由（≥8 字） */
export function humanReasonOk(ledger, field) {
  const why = HUMAN_ONLY[`${ledger}.${field}`];
  if (why === undefined) return true; // 没声明 ⇒ 归 machine 档处理
  return typeof why === 'string' && why.trim().length >= 8;
}

/**
 * 受检台账（B4997 从 1 个扩到 4 个：history / yin_perf / calc_perf / server_errors）。
 * `file` 为 glob 式前缀，`exclude` 是"写它的一方"（不算读者）。
 */
export const LEDGERS = [
  { key: 'history', dir: 'docs/evidence', prefix: 'famous_tomb_baseline_history', exclude: /audit_famous_tomb_scores/ },
  { key: 'yinPerf', dir: 'server/data', prefix: 'yin_perf-', exclude: /yin_perf_store|yin_perf_summary/ },
  { key: 'calcPerf', dir: 'server/data', prefix: 'calc_perf', exclude: /calc_perf_record/ },
  { key: 'serverErrors', dir: 'server/data', prefix: 'server_errors-', exclude: /error_log/ },
];
