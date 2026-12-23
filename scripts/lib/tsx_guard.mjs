/**
 * B5209 —— **"本脚本需要 tsx"要说在错误信息里**（B5208 的类化）
 *
 * 由来：scripts/ 里有 3 个脚本会动态 import TS 引擎（src 下的 .ts 模块），
 * 必须用 `tsx` 跑。用 `node` 直跑时抛的是裸 `ERR_MODULE_NOT_FOUND: … date_selection/zeri_classic_link`
 * —— 失败信息里**没有下一步**（B5107 同条）。
 *
 * 用法：
 * ```js
 * import { loadTs } from './lib/tsx_guard.mjs';
 * const { comprehensiveSelection } = await loadTs('../src/engine/date_selection/index.ts');
 * ```
 * 非"环境类"错误照抛（不许吞）。
 */
const HINTS = (script) => [
  `[tsx] 本脚本需要 tsx（它 import TS 引擎 ${script}）：`,
  '       推荐：用 package.json 里对应的 `npm run …`（入口已带 tsx）',
  `       或：npx tsx ${script.replace(/^\.\.\//, '')}`,
];

/**
 * **动态 import 的相对路径是相对"本文件"解析的**（B5209 首版就栽在这：把 `../src/…` 交给 helper，
 * 它从 `scripts/lib/` 起算 ⇒ 解析到 `scripts/src/…`，于是连 tsx 都报 ERR_MODULE_NOT_FOUND）。
 * 所以必须由**调用者**把 `import.meta.url` 传进来，helper 用 `new URL(spec, callerUrl)` 解析。
 *
 * @param {string} callerUrl 调用者的 `import.meta.url`
 * @param {string} spec 相对调用者的 TS 模块路径（如 `../src/engine/processor.ts`）
 * @returns {Promise<any>} 模块命名空间
 */
export async function loadTs(callerUrl, spec) {
  const href = new URL(spec, callerUrl).href;
  try {
    return await import(href);
  } catch (e) {
    const code = String((e && e.code) || '');
    if (code === 'ERR_MODULE_NOT_FOUND' || code === 'ERR_UNKNOWN_FILE_EXTENSION') {
      for (const line of HINTS(spec)) console.error(line);
      process.exit(2);
    }
    throw e;
  }
}
