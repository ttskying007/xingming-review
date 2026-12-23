/**
 * B4241 — 阴宅 `details` 缺口分类的**纯函数**（供 `audit_details_read_gaps.mjs` 与锁共用）
 *
 * ## 为什么抽出来
 * 这个审计脚本已被校准 **4 次**，每次都因为"判据在脚本里、只能靠读源码断定"：
 * 1. 递归取键的深度不够（数组元素那一层漏）——B4071；
 * 2. 用 `\b` 做边界（heredoc 把它写成退格符）——B3862；
 * 3. 把**类型声明/入参读取**当成产出；
 * 4. **生产者清单只列了 2 个文件**，而 `avgDist/startDist/midDist/endDist/isConvexToXue`
 *    是在 `water_method.ts` 里以**对象字面量简写**产出的 ⇒ 一直被误报"引擎完全不产出"。
 *
 * ## 判据（每条都能单测）
 * - `makeProduced(src)`：`k:`/`k: `（显式赋值或类型声明）**或**简写位置（前 `{`/`,`/`(`、后 `,`/`}`）。
 *   注意"简写位置"比"源码里出现过这个名字"严得多——后者会把 `const avgDist = …`、参数名、注释都算进来。
 * - `classifyGaps(...)`：把缺失键分成 `really`（真缺）/ `registered`（已登记有理由）/ `conditional`（条件产出）。
 */

/** 简写属性出现位置：`{ a, b }` / `{ a: 1, b }` / `(a, b)` 里的独立成员 */
const WS_CLASS = '[' + String.fromCharCode(32, 9, 10, 13) + ']*';
export const shorthandRe = (k) => new RegExp('[{,(]' + WS_CLASS + k + WS_CLASS + '[,}]');

export function makeProduced(producerSrc) {
  const src = String(producerSrc ?? '');
  return (k) =>
    src.includes(`${k}:`) || src.includes(`${k}: `) || shorthandRe(k).test(src);
}

/** 已登记缺口（每条都必须写清"为什么不算缺"） */
export const DEFAULT_KNOWN_GAPS = {
  dragonVeinTree: '面板侧由 dragonVeins 纯构造（B4071：避免引擎重复透出大对象）',
  yaoStars: '无数据来源，已诚实登记（B4161），不臆造',
};

/**
 * @param {{ readKeys: string[]|Set<string>, presentKeys: Set<string>|string[], producerSrc: string, knownGaps?: Record<string,string> }} p
 * @returns {{ really: string[], registered: {key:string,reason:string}[], conditional: string[] }}
 */
export function classifyGaps({ readKeys, presentKeys, producerSrc, knownGaps = DEFAULT_KNOWN_GAPS }) {
  const present = presentKeys instanceof Set ? presentKeys : new Set(presentKeys ?? []);
  const produced = makeProduced(producerSrc);
  const missing = [...readKeys].filter((k) => !present.has(k)).sort();
  const registered = [];
  const really = [];
  const conditional = [];
  for (const k of missing) {
    if (produced(k)) conditional.push(k);
    else if (knownGaps[k]) registered.push({ key: k, reason: knownGaps[k] });
    else really.push(k);
  }
  return { really, registered, conditional };
}
