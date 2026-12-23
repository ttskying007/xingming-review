/** B4105：把 `scripts/lib/probe_keys.mjs` 桥到 vitest（.mjs 直接 import 在 tsconfig 下不稳） */
// @ts-expect-error - .mjs 无类型声明
export { dumpKeys, pickPath, describeShape, printShape } from '../../scripts/lib/probe_keys.mjs';
