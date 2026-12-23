/**
 * B3870 — 「兜底值参与比较」棘轮的**基线单一真源**
 *
 * 由来（B3869 的教训）：清零时一次打红 5 个锁 —— `b3863`…`b3868` 各自在断言里**写死**了当时的基线值
 * （24 / 22 / 18 / 13 / 10），基线一降，5 个文件同时红，而它们要表达的其实是**同一件事**：
 * "闸门现在应当是 0 命中"。
 *
 * 处置：基线值只在这里定义；锁只断言"脚本里的默认值与这里一致"或"当前命中数 ≤ 这里"，
 * 不再各自抄一份数字。**以后降档/清零只需改这一处。**
 */
export const FALLBACK_CMP_BASELINE_EXPECTED = 0;

/** 脚本里对应常量的字面量形态（默认值与 env 覆盖写法），供锁做源码断言 */
export const FALLBACK_CMP_BASELINE_SOURCE = `process.env.FALLBACK_CMP_BASELINE || ${FALLBACK_CMP_BASELINE_EXPECTED}`;
