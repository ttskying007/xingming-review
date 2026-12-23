/**
 * B5642 —— **ESM 安全路径**（`__filename` / `__dirname` 在 ESM 里不存在）。
 *
 * 现场（2026-12-19，用户 `npm run dev` 直接崩）：
 * ```
 * server/yin_worker_client.ts:22  const IS_BUNDLED = /\.cjs$/.test(__filename);
 * ReferenceError: __filename is not defined in ES module scope
 * ```
 * `package.json` 是 `"type": "module"`，tsx 以 ESM 载入 `.ts` ⇒ `__filename/__dirname` **未定义**；
 * 而 esbuild 打包成 `dist/server.cjs` 时它们又存在。所以同一份源码要**两种形态都能跑**。
 *
 * 为什么不直接用 `import.meta.url`：esbuild 的 CJS 输出里 `import.meta` 是空对象（不是 URL），
 * 打包后反而会拿到 undefined；用 `process.argv[1]` 判断"入口是 .cjs 还是 .ts"更稳，且两种形态一致。
 *
 * 口径：
 *  - `IS_BUNDLED`：入口文件以 `.cjs` 结尾（`node dist/server.cjs`）⇒ true；`tsx server.ts` ⇒ false；
 *  - `THIS_DIR`：本模块所在目录（dev `<root>/server`、打包 `<root>/dist`）；
 *  - `REPO_ROOT`：仓库根（两种形态都指向同一个 `<root>`）；
 *  - 入口是 vitest/其他 node_modules 可执行文件时（`process.argv[1]` 在 node_modules 下），**退回 cwd**
 *    —— 测试都在仓库根跑，这样 `THIS_DIR=<root>/server`、`REPO_ROOT=<root>` 依然成立。
 */
import path from 'node:path';

const entry = process.argv[1] ? path.resolve(process.argv[1]) : '';
const entryFromDeps = entry === '' || /[\\/]node_modules[\\/]/.test(entry);

/** 是否运行在 esbuild 打包产物里（`dist/server.cjs`） */
export const IS_BUNDLED = !entryFromDeps && /\.cjs$/i.test(entry);

/** 入口所在目录：dev = 仓库根（server.ts 在根），打包 = `<root>/dist` */
const entryDir = entryFromDeps ? process.cwd() : path.dirname(entry);

/** 本模块目录：dev `<root>/server`；打包 `<root>/dist` */
export const THIS_DIR = IS_BUNDLED ? entryDir : path.resolve(entryDir, 'server');

/** 仓库根：dev `<root>`；打包 `<root>`（THIS_DIR 的上一级同样是根） */
export const REPO_ROOT = path.resolve(THIS_DIR, '..');
