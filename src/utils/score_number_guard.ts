/**
 * B5647（延续审计 SIG-05 的同类清扫）—— 分数进入合成前的**有限性护栏**。
 *
 * 背景：`typeof x === 'number'` 放不过 `NaN`/`Infinity`：
 *   - `NaN` 会沿 `+`/`Math.round` 传播，最后渲染成 `NaN` 或让整条 K 线塌空；
 *   - `Infinity` 会被 `Math.min(100, x)` 钳成 100，把"数据坏了"显示成"满分"。
 * 审计 SIG-05 已修七政年度分；本模块把**同一判据**用于人生 K 线综合分的所有子项，
 * 避免"某个引擎吐了 NaN ⇒ 整条曲线不可读"。
 *
 * 口径：**只做有限性护栏，不改权重、不改方向语义**（方向/置信度/中性填充的产品定义
 * 仍待裁定 —— 审计 SCORE-07）。
 */

/** 取有限数值；非数值 / NaN / ±Infinity 一律回退到 fallback（默认中性 50） */
export function finiteScoreOr(value: unknown, fallback = 50): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** 把分数钳到 [0, 100]；非有限值先回退再钳（避免 NaN 穿透） */
export function clampScore(value: unknown, fallback = 50): number {
  const v = finiteScoreOr(value, fallback);
  return Math.max(0, Math.min(100, v));
}
