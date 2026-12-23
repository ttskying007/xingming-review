/**
 * B4912 —— **探针设备 id 必须以 `probe-` 开头**（否则 B3662 的历史库保护静默失效）
 *
 * 背景：`server/routes/history.ts` 有两道保护，任一命中即跳过写库：
 * - `HISTORY_IGNORE_USERS`（探针账号）
 * - `HISTORY_IGNORE_DEVICE_PREFIXES`（默认 `probe-`）
 * 而**令牌里的 userId 是 `u_…` 形态**，手机号不在载荷里 ⇒ 实际起作用的常常是**设备前缀**。
 * 一旦某个探针把 `deviceId` 写成 `e2e-b3738`，它就会**真的往历史库写**，且没有任何报错。
 *
 * 例外（唯一一个）：**"就是要测落库"的探针** —— 它必须自己用临时目录隔离
 * （`HISTORY_DATA_FILE` / `HISTORY_FULL_DIR` / `LICENSE_DATA_FILE` + 独立 `PORT`），
 * 例如 `probe_b3738_history_persist_e2e.mjs`（`deviceId: 'e2e-b3738'` + `mkdtempSync`）。
 */

/** 从探针源码里抽 `deviceId: '…'` 字面量（忽略模板串/变量） */
export function extractDeviceIds(src) {
  const out = [];
  const re = /deviceId\s*:\s*'([^']+)'/g;
  let m;
  while ((m = re.exec(src)) !== null) out.push(m[1]);
  const re2 = /deviceId\s*:\s*"([^"]+)"/g;
  while ((m = re2.exec(src)) !== null) out.push(m[1]);
  return out;
}

/** 该探针是否声明了"临时数据隔离"（四件套至少两个） */
export function hasTempIsolation(src) {
  const marks = ['HISTORY_DATA_FILE', 'HISTORY_FULL_DIR', 'LICENSE_DATA_FILE', 'mkdtempSync'];
  return marks.filter((k) => src.includes(k)).length >= 2;
}

/**
 * @param {Array<{file:string, src:string}>} files
 * @returns {{ok:boolean, violations:Array<{file:string,deviceId:string}>, exempt:Array<{file:string,deviceId:string}>}}
 */
export function auditProbeDeviceIds(files) {
  const violations = [];
  const exempt = [];
  for (const f of files) {
    for (const id of extractDeviceIds(f.src)) {
      if (id.startsWith('probe-')) continue;
      if (hasTempIsolation(f.src)) exempt.push({ file: f.file, deviceId: id });
      else violations.push({ file: f.file, deviceId: id });
    }
  }
  return { ok: violations.length === 0, violations, exempt };
}
