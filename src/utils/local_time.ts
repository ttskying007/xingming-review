/**
 * B5100 —— 「本地时间」格式化**单一真源**
 *
 * 由来：`toISOString()` 返回 **UTC**，而它的很多用例其实是"本地语义"：
 * - 奇门面板的 `datetime-local` 初值/刷新（东八区差 8 小时 ⇒ 时柱差好几位，盘整个不同）；
 * - 阳宅奇门风水的 `timeSource` 文案（与同处 4 行内的 `getFullYear/getHours` **自相矛盾**）；
 * - 导出文件名里的日期（本地 00:00–08:00 会显示成**昨天的日期**）。
 *
 * 因此把「按本地墙钟格式化」集中到这里；需要 UTC（如日志时间戳、ISO 存储）时继续用 `toISOString()`。
 */

const pad2 = (n: number) => String(n).padStart(2, '0');

const valid = (d: Date) => d instanceof Date && Number.isFinite(d.getTime());

/** `YYYY-MM-DD`（本地） */
export function localDateOnly(d: Date = new Date()): string {
  if (!valid(d)) return '';
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/** `YYYY-MM-DDTHH:mm`（本地）—— `<input type="datetime-local">` 需要的形态 */
export function localDateTimeValue(d: Date = new Date()): string {
  if (!valid(d)) return '';
  return `${localDateOnly(d)}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/** `YYYY-MM-DD_HH-mm-ss`（本地）—— 适合做文件名后缀 */
export function localFileStamp(d: Date = new Date()): string {
  if (!valid(d)) return '';
  return `${localDateOnly(d)}_${pad2(d.getHours())}-${pad2(d.getMinutes())}-${pad2(d.getSeconds())}`;
}
