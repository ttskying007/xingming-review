/**
 * B3948 — **未知参数必须报错**（闸门脚本的"静默容错"是假绿来源）
 *
 * 由来：B3947 修了 `log_window_summary` 的静默过滤。普查后发现同类风险更严重的一档：
 * 闸门脚本普遍用 `process.argv.includes('--gate')` 判断开关 —— 如果我把 `--gate` 打成 `--gates`，
 * 脚本会**静默退化成"只报告、不判定"**并 exit 0 ⇒ **一个看起来绿的闸门，其实什么都没拦**。
 *
 * 本模块提供统一校验：`assertKnownFlags(process.argv, ['--gate', ...])`，
 * 未知参数 ⇒ 打印用法（由调用方给）⇒ `exit 2`。
 *
 * 注意：**不要**把这里做成"默认允许"——白名单式校验的意义就是"新参数必须显式登记"。
 */

/**
 * @param {string[]} argv 原始的 `process.argv`（会自行 slice(2)）
 * @param {string[]} known 允许的参数（精确匹配，含 `--gate-dup` 这类连字符名）
 * @param {string} [usage] 打印给用户的用法行
 */
export function assertKnownFlags(argv, known, usage) {
  const allowed = new Set(known);
  const unknown = argv
    .slice(2)
    .filter((a) => a.startsWith('-') && !allowed.has(a));
  if (unknown.length === 0) return;
  console.error(`✗ 未知参数：${unknown.join(' ')}`);
  if (usage) console.error(`用法：${usage}`);
  console.error(`  · 允许的参数：${known.join(' ') || '（无）'}`);
  console.error('  · 参数写错时脚本会静默退化成"只报告不判定"——因此这里直接失败');
  process.exit(2);
}
