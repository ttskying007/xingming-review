/**
 * B3711 — **出生时间必须先校验，再进引擎**
 *
 * 由来（B3709 同批扫描的第二轮：发"字段存在但值非法"的 body，这类请求真实客户端也会发）：
 * ```
 * POST /api/analyze        {birthDateTime:"not-a-date"}        → 500 完整分析失败: Invalid time value
 * POST /api/analyze/ziwei  {birthDateTime:"bad"}               → 500 紫微分析失败: Invalid time value
 * POST /api/analyze/bazi   {birthDateTime:"bad"}               → 500 八字分析失败: Invalid time value
 * POST /api/analyze/qizheng{birthDateTime:"bad"}               → 500 七政分析失败: Invalid time value
 * POST /api/analyze        {birthDateTime:"2024-13-45 99:99"}  → **200**（!!）
 * ```
 * 前四条是"该 400 却 500"；第五条更糟：**乱七八糟的日期被默默接受并算出一整份报告** ——
 * `new Date('2024-13-45 99:99')` 在 V8 里返回 Invalid Date，但上游某些路径用字符串截取
 * （`birthDateTime.split('-')`）而不是 Date 解析，于是 13 月 45 日 "算得出来"。
 * 对命理系统来说，**算出一份基于不存在日期的报告**比报错危险得多。
 *
 * 这里做两件事（纯函数，便于锁住）：
 *   ① `validateBirthDateTime(s)`：格式 + 真日历校验（含闰年、月日范围、时分范围、小时 24/60 边界）；
 *   ② `describeBirthInputProblem(s)`：给用户看的 400 文案（不泄露内部细节）。
 */

/** 支持区间：与引擎农历查表基准/上限对齐（见 lunar_calendar.ts） */
export const MIN_YEAR = 1857;
export const MAX_YEAR = 2100;

export interface BirthInputValidation {
  ok: boolean;
  /** 失败原因（给日志/开发看） */
  reason?: string;
  /** 规范化后的 `YYYY-MM-DD HH:mm` */
  normalized?: string;
}

/** 支持 `YYYY-MM-DD HH:mm` / `YYYY-MM-DDTHH:mm` / `YYYY/MM/DD HH:mm` / 可省略时分 */
const RE = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[ T](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?$/;

function daysInMonth(year: number, month: number): number {
  // 只用真日历（含 1582 格里高利改历前的近似——本系统只接受近代年份，不做儒略历分支）
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function validateBirthDateTime(raw: unknown): BirthInputValidation {
  if (typeof raw !== 'string' || !raw.trim()) return { ok: false, reason: 'birthDateTime 缺失或不是字符串' };
  const s = raw.trim();
  const m = RE.exec(s);
  if (!m) {
    return { ok: false, reason: `birthDateTime 格式不支持（期望 YYYY-MM-DD HH:mm）: ${s.slice(0, 40)}` };
  }
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const hour = m[4] === undefined ? 0 : Number(m[4]);
  const minute = m[5] === undefined ? 0 : Number(m[5]);
  const second = m[6] === undefined ? 0 : Number(m[6]);

  // 年份范围：**按引擎真实能力定**，不是我拍一个整数。
  // `src/engine/utils/lunar_calendar.ts` 的农历查表基准是 1857-01-26，数据表到 2100；
  // 早于 1857 会抛 `RangeError`（B1166/B1188 的诚实守卫），晚于 2100 没有表。
  // 首版我写 1900 下限 → 把 1857–1899 的古例（《滴天髓》一类命例）误拒了，属于"用自己的直觉覆盖引擎能力"。
  if (year < MIN_YEAR || year > MAX_YEAR) {
    return { ok: false, reason: `年份超出支持范围 ${MIN_YEAR}–${MAX_YEAR}（农历查表基准 1857-01-26，数据表至 2100）: ${year}` };
  }
  if (month < 1 || month > 12) return { ok: false, reason: `月份非法: ${month}` };
  // 下界精确到日：农历查表基准是 1857-01-26，早一天就抛 RangeError
  if (year === MIN_YEAR && (month < 1 || (month === 1 && day < 26))) {
    return { ok: false, reason: `早于农历查表基准 1857-01-26，无法转换` };
  }
  const dim = daysInMonth(year, month);
  if (day < 1 || day > dim) return { ok: false, reason: `${year} 年 ${month} 月只有 ${dim} 天，收到 ${day} 日` };
  if (hour > 23) return { ok: false, reason: `小时非法: ${hour}（0–23）` };
  if (minute > 59) return { ok: false, reason: `分钟非法: ${minute}（0–59）` };
  if (second > 59) return { ok: false, reason: `秒非法: ${second}（0–59）` };

  // 交叉验证：Date 解析出的字段必须与我们解析的一致（防"'2024-02-30' 被 Date 滚动成 3-01"）
  const d = new Date(`${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00`);
  if (Number.isNaN(d.getTime())) return { ok: false, reason: '日期无法解析为有效时刻' };
  // 注意：`new Date("YYYY-MM-DDTHH:mm")` 按**本地时区**解析，所以要用本地分量比对
  // （首版用了 getUTC* → 在 UTC+8 下正常输入会被误判"滚动成前一天"，锁当场抓到）。
  if (d.getFullYear() !== year || d.getMonth() + 1 !== month || d.getDate() !== day
      || d.getHours() !== hour || d.getMinutes() !== minute) {
    return { ok: false, reason: `日期字段被滚动（${year}-${month}-${day} ${hour}:${minute} → ${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()} ${d.getHours()}:${d.getMinutes()}）` };
  }

  const pad = (n: number) => String(n).padStart(2, '0');
  return { ok: true, normalized: `${year}-${pad(month)}-${pad(day)} ${pad(hour)}:${pad(minute)}` };
}

/** 给用户看的 400 文案（带具体原因，便于自查） */
export function describeBirthInputProblem(raw: unknown): { error: string; kind: 'bad_request'; retryable: false; detail?: string } {
  const v = validateBirthDateTime(raw);
  return {
    error: `出生时间不合法，请检查后重试（期望格式 YYYY-MM-DD HH:mm，例如 1990-05-20 08:30）`,
    kind: 'bad_request',
    retryable: false,
    ...(v.reason ? { detail: v.reason } : {}),
  };
}

/**
 * B4401 —— **`timeZone` 与 `gender` 的取值校验**（实测 `/api/analyze` 单字段变异）。
 *
 * ```
 * 500  timeZone:'Mars/Base'  → 「完整分析失败：服务暂时异常」（引擎在 Intl/时区换算处抛错）
 * 200  gender:'x'            → 按"非 female"分支算完整份报告（女命分析等静默不生效）
 * ```
 * 判据：给了就必须是**合法时区**（用 `Intl.DateTimeFormat` 试一次，浏览器与 Node 同一套 IANA 名）
 * / **合法性别**（male/female/男/女）。缺省仍由调用方给默认值（不在此拦）。
 */
export function validateBirthPerspective(input: unknown): string | null {
  const o = (input ?? {}) as Record<string, unknown>;
  const tz = o.timeZone;
  if (tz !== undefined && tz !== null && tz !== '') {
    if (typeof tz !== 'string') return `timeZone 必须是字符串（IANA 时区名），收到 ${typeof tz}`;
    try {
      // 只验合法性：非法名会抛 RangeError
      new Intl.DateTimeFormat('en-US', { timeZone: tz });
    } catch {
      return `timeZone 不是合法 IANA 时区名：${tz.slice(0, 40)}（例如 Asia/Shanghai）`;
    }
  }
  const g = o.gender;
  if (g !== undefined && g !== null && g !== '') {
    if (typeof g !== 'string') return `gender 必须是字符串，收到 ${typeof g}`;
    if (!['male', 'female', '男', '女'].includes(g)) {
      return `gender 只能是 male/female（或 男/女），收到：${g.slice(0, 16)}`;
    }
  }
  return null;
}

/**
 * B4402 —— **奇门四柱分量**（`year/month/day/hour` 四个数字）：只判了"是数值"。
 *
 * 实测 `/api/analyze/qimen`（基线 200/29ms）：
 * ```
 * 200  hour:99 ｜ 200  month:13 ｜ 200  day:0
 * ```
 * 也就是说"不存在的日期"照样排出一张奇门盘 —— 用户会当成真结论。
 * 判据：年份 **1857–2100**（与引擎农历表能力一致，见 `birth_input_validation` 既有口径）、
 * 月 1–12、日 **按真实日历**（含闰年；`day:31` 在小月要拒）、时 0–23，且都必须是整数。
 */
export function validateQimenParts(input: unknown): string | null {
  const o = (input ?? {}) as Record<string, unknown>;
  const get = (k: string): number | null | 'missing' => {
    const v = o[k];
    if (typeof v !== 'number' || !Number.isFinite(v)) return 'missing';
    return v;
  };
  const y = get('year'), mo = get('month'), d = get('day'), h = get('hour');
  const missing = (['year', 'month', 'day', 'hour'] as const).filter((k) => get(k) === 'missing');
  if (missing.length) {
    return `缺少或非法的入参：${missing.join(', ')}（需数字：year/month/day/hour）`;
  }
  const year = y as number, month = mo as number, day = d as number, hour = h as number;
  if (!Number.isInteger(year) || year < 1857 || year > 2100) return `year 超出范围：收到 ${year}，应为 1857–2100 的整数`;
  if (!Number.isInteger(month) || month < 1 || month > 12) return `month 超出范围：收到 ${month}，应为 1–12`;
  if (!Number.isInteger(day) || day < 1 || day > 31) return `day 超出范围：收到 ${day}，应为 1–31`;
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) return `hour 超出范围：收到 ${hour}，应为 0–23`;
  // 真实日历校验（`2023-02-30` / `2023-04-31` 这类必须拒）
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (probe.getUTCFullYear() !== year || probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day) {
    return `${year} 年 ${month} 月没有 ${day} 日（请检查日期）`;
  }
  return null;
}
