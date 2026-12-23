/**
 * B5135 —— **遍历仓库树的读/stat 助手**：文件在扫描途中消失就返回 `null`，不要抛。
 *
 * 由来（一次分片跑暴露三处同型）：
 * 跑 `npm run test:seg:server-utils`（3,740 用例并行，这个分片此前从未被验证过全绿）时，
 * 四条**无关的锁**被判红，真凶全是"别的测试在仓库树里临时写/改名/删文件"：
 *
 * | 判红的锁 | 报错 | 临时文件来自 |
 * |---|---|---|
 * | `b4923` ③ | `ENOENT tests\_tmp_b3786_probe_broken.test.ts` | `b3786` 锁2 写坏文件做反证 |
 * | `b4829` ⑤ | `ENOENT server\_tmp_b4025_probe.ts` | `b4025` 锁3 写无标记 require 做反证 |
 * | `b4877c` ④ | `ENOENT tests\server\.tmp_history_store.json.tmp` | 历史库测试的临时改名文件 |
 *
 * 结论：**扫描器不能假设"遍历时的树 == 读取时的树"**。
 * 三个审计脚本此前都直接 `fs.statSync` / `fs.readFileSync` ⇒ 谁在旁边写文件谁就崩。
 */
import fs from 'node:fs';

/** 读文本；不存在（含扫描途中被删）返回 `null`，其它错误照抛。 */
export function readOrNull(file) {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch (e) {
    if (e && (e.code === 'ENOENT' || e.code === 'ENOTDIR')) return null;
    throw e;
  }
}

/** `statSync` 的安全版；不存在返回 `null`。 */
export function statOrNull(file) {
  try {
    return fs.statSync(file);
  } catch (e) {
    if (e && (e.code === 'ENOENT' || e.code === 'ENOTDIR')) return null;
    throw e;
  }
}

/**
 * 遍历目录（跟随子目录），只收 `match(name)` 命中的文件；
 * **沿途消失的条目跳过**（不抛）。返回绝对路径数组。
 */
export function walkFiles(dir, match, out = []) {
  let names = [];
  try {
    names = fs.readdirSync(dir);
  } catch {
    return out;
  }
  for (const n of names) {
    const p = `${dir}/${n}`;
    const st = statOrNull(p);
    if (st === null) continue; // 扫描途中消失
    if (st.isDirectory()) walkFiles(p, match, out);
    else if (match(n)) out.push(p);
  }
  return out;
}
