/**
 * B5100 —— 奇门面板的两个**时间取值**问题
 *
 * ## ① `toISOString()` 是 UTC，不是本地时间
 * 原代码：
 * ```ts
 * const [customDate, setCustomDate] = useState(() => new Date().toISOString().slice(0, 16));
 * …
 * const handleRefresh = () => setCustomDate(new Date().toISOString().slice(0, 16));
 * ```
 * `toISOString()` 返回 **UTC**（`2026-11-26T05:30Z`），而 `<input type="datetime-local">` 与
 * `new Date('2026-11-26T05:30')`（无时区后缀）都按**本地时间**解释 ⇒
 * 在东八区，面板默认/刷新出来的时刻比真实时刻**早 8 小时**。
 * 时家奇门对时辰敏感：早 8 小时 ⇒ 时柱可能差 4 位 ⇒ **整张盘都不同**，而界面看起来完全正常。
 *
 * ## ② `birthDate` / `birthTime` 传进来了却没用
 * `App.tsx` 把用户出生日期/时间传给 `QimenPanel`（`birthDate` / `birthTime`），
 * 但组件里这两个 prop **一次也没被读过**（死 prop）——
 * 于是"先点奇门、后点排盘"时，看到的是**当前时刻**的盘，而不是命主的本命时盘。
 *
 * 本模块把「该用哪个时刻」抽成纯函数，两处（初始值 / 刷新）共用一份口径。
 */

import { localDateTimeValue } from '../../utils/local_time';

const pad2 = (n: number) => String(n).padStart(2, '0');

/** 兼容旧导入点：实现已上移到 `utils/local_time`（B5100 单一真源） */
export { localDateTimeValue };

/**
 * 面板初始时刻：**优先用户出生日期+时间**（命主本命时盘），
 * 缺失或非法则退回 `now`（调用方保证 `now` 合法）。
 */
export function initialQimenDateTime(
  birthDate?: string | null,
  birthTime?: string | null,
  now?: Date,
): string {
  const fallback = localDateTimeValue(now ?? new Date());
  const dm = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(birthDate ?? '').trim());
  // 允许 `HH:mm` 与 `HH:mm:ss`（输入框/接口两种形态）
  const tm = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(String(birthTime ?? '').trim());
  if (!dm || !tm) return fallback;
  const y = Number(dm[1]);
  const mo = Number(dm[2]);
  const d = Number(dm[3]);
  const h = Number(tm[1]);
  const mi = Number(tm[2]);
  if (!(y >= 1857 && y <= 2100)) return fallback; // 与引擎农历表能力一致
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59) return fallback;
  return `${y}-${pad2(mo)}-${pad2(d)}T${pad2(h)}:${pad2(mi)}`;
}
