/**
 * B5626 —— **统计型闸门的「分类完备」单一真源**。
 *
 * 三批现场（B5623 / B5624 / B5625）说明同一件事：
 * 统计类闸门的头号缺陷**不是算错，而是"少算的那部分没人要求它出现"**——
 * - B5623：`tracked 1944.9MB` 把 707MB ignored 算进来（量纲混用）；
 * - B5624：只列 top 15，12.6% 未归类；
 * - B5625：`44 + 62 + 0 = 106 ≠ 126`，20 个 `manual-ok` 隐形，且"改名成 probe_ 就能绕过棘轮"。
 *
 * 本模块把判据抽成两句可复用的话：
 *  1. `bucketArithmetic(counts, total)` —— **各类之和必须等于总数**（不等就报"缺哪一类"）；
 *  2. `ratchet(name, value, baseline)` —— 棘轮只能**钉在总数**上，且每类单独设上限；
 *     同时 `classifyOnly` 保证"某一类只能收某种名字"（如 manual-ok 只收 `probe_*`），
 *     堵住"改个名就消失"的逃逸通道。
 */

/**
 * 分类账本：给定 `[['covered', 44], ...]` 与总数，判断是否完备。
 *
 * @param {Array<[string, number]>} pairs 分类名 + 计数（顺序即打印顺序）
 * @param {number} total 总数（应为"被分类的全集"大小）
 * @returns {{sum: number, ok: boolean, missing: number, counts: Record<string, number>, detail: string}}
 */
export function bucketArithmetic(pairs, total) {
  const counts = Object.fromEntries(pairs.map(([k, v]) => [k, Number(v) || 0]));
  const sum = Object.values(counts).reduce((a, b) => a + b, 0);
  const missing = (Number(total) || 0) - sum;
  const detail = pairs.map(([k]) => `${k} ${counts[k]}`).join(' + ')
    + ` = ${sum}` + (missing === 0 ? ` = ${total} ✅` : ` ≠ ${total}（差 ${missing}）`);
  return { sum, ok: missing === 0, missing, counts, detail };
}

/**
 * 棘轮：只许降（或只许升），且**基线必须显式声明**（禁止 `?? 62` 这种藏在代码里的数字）。
 *
 * @param {string} name 指标名（打印用）
 * @param {number} value 实测
 * @param {number} baseline 基线（必须由调用方显式传入）
 * @param {'max'|'min'} [mode] `max`：value ≤ baseline 才算过（默认）；`min`：value ≥ baseline
 * @returns {{ok: boolean, message: string}}
 */
export function ratchet(name, value, baseline, mode = 'max') {
  const ok = mode === 'max' ? value <= baseline : value >= baseline;
  const arrow = mode === 'max' ? '只许降' : '只许升';
  return {
    ok,
    message: `${name} ${value} / 基线 ${baseline}（${arrow}）${ok ? '' : ' ✗ 越过棘轮'}`,
  };
}

/**
 * 某一类只允许收"符合命名"的项（ exemplo：`manual-ok` 只收 `probe_*`）。
 * 返回违规项；空数组 = 通过。
 *
 * @param {Array<{script?: string, name?: string}>} rows
 * @param {string} verdict 目标类别
 * @param {RegExp} allowed 允许的命名
 * @returns {string[]}
 */
export function classifyOnly(rows, verdict, allowed) {
  return (rows ?? [])
    .filter((r) => r?.verdict === verdict || r?.bucket === verdict)
    .map((r) => String(r.script ?? r.name ?? ''))
    .filter((n) => !allowed.test(n));
}
