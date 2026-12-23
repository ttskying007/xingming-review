/**
 * B5169 —— **探针自报身份的唯一真源**（`x-probe: 1` + `x-probe-name: b####`）
 *
 * 由来（B5168）：6 条 `ua=node` 的审计请求被记成 `probe:false / user:Y` 的"真实用户"，
 * 把"草稿 401 次数"从 1 喂到 7 ⇒ 产品指标被我们自己的体检改写（而且方向永远是"看起来更糟"）。
 *
 * `server/middleware/activityLog.ts` 的识别规则：
 *   - `x-probe: '1'`，或
 *   - `x-probe-name` 以 `probe-` / `b####` 开头（本仓命名约定，任意外部字符串不许把错误标成探针）
 *
 * 用法：
 * ```js
 * import { probeHeaders } from './lib/probe_headers.mjs';
 * fetch(url, { headers: { ...probeHeaders('b5169-calc-segments'), ... } });
 * ```
 *
 * @param {string} name 探针名（**必须以 `b####` 或 `probe-` 开头**，否则服务端不认）
 * @returns {Record<string,string>}
 */
export function probeHeaders(name) {
  const safe = /^(?:probe[-_]|b\d{3,4})/i.test(String(name ?? '')) ? String(name) : `probe-${String(name ?? 'unknown')}`;
  return { 'x-probe': '1', 'x-probe-name': safe };
}
