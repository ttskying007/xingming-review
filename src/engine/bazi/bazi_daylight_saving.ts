/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 中国夏令时处理引擎
 *
 * 中国曾于1986-1991年实施夏令时（DST），时钟拨快1小时。
 * 夏令时期间出生的人，其出生钟表时间需减1小时才能得到真实太阳时。
 *
 * 历年夏令时实施区间（B311 校勘：拨拨时刻均为凌晨 2 时，非 0 时）：
 *   1986年：5月4日 02:00 ~ 9月14日 02:00（首年特批 5月4日起）
 *   1987年：4月12日 02:00 ~ 9月13日 02:00
 *   1988年：4月17日 02:00 ~ 9月11日 02:00
 *     ★B311 修正：原表 4月10日系二手源（百科类）讹传；国务院办公厅
 *     《关于1988年夏时制起止时间的通知》明文「定于4月17日(星期日)凌晨2时开始，
 *     届时将钟表从2时拨到3时；9月11日(星期日)凌晨2时结束…」（北京市政府
 *     办公厅转发件，beijing.gov.cn 政策文件库原文存档）。
 *   1989年：4月16日 02:00 ~ 9月17日 02:00
 *   1990年：4月15日 02:00 ~ 9月16日 02:00
 *   1991年：4月14日 02:00 ~ 9月15日 02:00
 *   1992年起：未再实施
 *
 * 边界口径（B311）：拨拨发生在凌晨 2:00——
 *   开始日 00:00-01:59 钟面仍为标准时（不校正）；02:00 起为夏令时。
 *   结束日 00:00-01:59 钟面仍为夏令时（校正）；02:00 起为标准时。
 *   依据：timeanddate.com China 1986-1991 钟变记录 + IANA tz 邮件列表引
 *   政府公告「On 4 May, set the clocks ahead one hour at 2 am」/「2:00 am
 *   clocks were turned backward 1 hour」。
 */

// ═══════════════════════════════════════════════════════
// 夏令时区间配置表
// ═══════════════════════════════════════════════════════

interface DstPeriod {
  year: number;
  startMonth: number;
  startDay: number;
  endMonth: number;
  endDay: number;
}

const DST_PERIODS: DstPeriod[] = [
  { year: 1986, startMonth: 5,  startDay: 4,  endMonth: 9,  endDay: 14 },
  { year: 1987, startMonth: 4,  startDay: 12, endMonth: 9,  endDay: 13 },
  { year: 1988, startMonth: 4,  startDay: 17, endMonth: 9,  endDay: 11 }, // B311: 4/17（国务院通知原文），原 4/10 误
  { year: 1989, startMonth: 4,  startDay: 16, endMonth: 9,  endDay: 17 },
  { year: 1990, startMonth: 4,  startDay: 15, endMonth: 9,  endDay: 16 },
  { year: 1991, startMonth: 4,  startDay: 14, endMonth: 9,  endDay: 15 },
];

// ═══════════════════════════════════════════════════════
// 夏令时检测结果类型
// ═══════════════════════════════════════════════════════

export interface DSTResult {
  /** 是否处于夏令时期间 */
  isDST: boolean;
  /** 实际太阳时（夏令时期间减1小时） */
  adjustedHour: number;
  /** 原始钟表时间 */
  originalHour: number;
  /** 夏令时备注说明 */
  dstNote: string;
}

// ═══════════════════════════════════════════════════════
// 核心判定函数
// ═══════════════════════════════════════════════════════

/**
 * 检测指定出生时间是否落在中国夏令时实施区间内。
 *
 * @param year   公历年份
 * @param month  月份（1-12）
 * @param day    日（1-31）
 * @param hour   小时（0-23，整数，也可传小数如14.5代表14:30）
 * @returns DSTResult 夏令时校正结果
 *
 * 算法逻辑：
 *   1. 在 DST_PERIODS 表中查找年份；
 *   2. 若年份命中，将出生日期转为"年内日序号"（day of year），
 *      与夏令时起止日序号比较；
 *   3. 若落在区间内，adjustedHour = hour - 1；
 *   4. 否则 adjustedHour = hour（无校正）。
 *
 * 边界说明（B311 修订，拨拨时刻为凌晨 2:00）：
 *   - 开始日：钟面 02:00 拨到 03:00（02:00-02:59 钟面不存在）。
 *     开始日 00:00-01:59 钟面仍为标准时 → 不校正；02:00 起为夏令时。
 *   - 结束日：钟面 02:00 拨回 01:00（01:00-01:59 钟面出现两次，
 *     第一次为夏令时）。结束日 00:00-01:59 钟面仍为夏令时 → 校正；
 *     02:00 起为标准时。
 *   - 结束日 00:00-00:59（钟面夏令时）校正后为前一日 23:00-23:59；
 *     依命理早子时规则（23:00 起日柱进一日），前一日 23 时档与当日
 *     00 时档四柱等价，故 adjustedHour 保持原值不变（等价表示），
 *     日柱/时柱不受影响，dstNote 中明示。
 *   - 1988 年开始日为 4月17日（国务院通知原文），原 4月10日系二手讹传。
 */
export function checkDaylightSaving(
  year: number,
  month: number,
  day: number,
  hour: number
): DSTResult {
  const originalHour = hour;

  // 快速排除：1986年之前或1991年之后，不可能有夏令时
  if (year < 1986 || year > 1991) {
    return {
      isDST: false,
      adjustedHour: originalHour,
      originalHour,
      dstNote: `${year}年不在中国夏令时实施年份（1986-1991）范围内，无需校正。`,
    };
  }

  // 查找该年的夏令时配置
  const period = DST_PERIODS.find((p) => p.year === year);
  if (!period) {
    return {
      isDST: false,
      adjustedHour: originalHour,
      originalHour,
      dstNote: `${year}年无夏令时配置记录，无需校正。`,
    };
  }

  // 计算"年内日序号"用于区间比较
  const dayOfYear = calcDayOfYear(year, month, day);
  const startDayOfYear = calcDayOfYear(year, period.startMonth, period.startDay);
  const endDayOfYear = calcDayOfYear(year, period.endMonth, period.endDay);

  // B311：拨拨时刻凌晨 2:00（钟面口径）
  // 开始日：钟面 >= 2 时为夏令时（0-2 时为拨快前的标准时）
  // 结束日：钟面 < 2 时为夏令时（拨回发生在 2:00）；其余日子按整日判定
  const afterStart = dayOfYear > startDayOfYear ||
    (dayOfYear === startDayOfYear && hour >= 2);
  const beforeEnd = dayOfYear < endDayOfYear ||
    (dayOfYear === endDayOfYear && hour < 2);
  const isDST = afterStart && beforeEnd;

  if (isDST) {
    const periodDesc =
      `${period.year}年${period.startMonth}月${period.startDay}日` +
      ` 至 ${period.endMonth}月${period.endDay}日（均凌晨2时拨拨）`;

    // 结束日与中段共同情形：钟面 00:00-00:59（夏令时）减 1 时跨午夜，
    // 真实标准时为前一日 23 时档；依早子时规则（23:00 起日柱进一日），
    // 前一日 23 时档与当日 00 时档四柱等价 → adjustedHour 保持原值
    //（等价表示，避免负数/日期回退传递），dstNote 明示。
    if (hour < 1) {
      return {
        isDST: true,
        adjustedHour: originalHour,
        originalHour,
        dstNote:
          `出生时间 ${originalHour.toFixed(1)}时 落在夏令时期间凌晨 0 时档` +
          `（${periodDesc}），减 1 时后为前一日 23 时档，依早子时规则` +
          `与当日 00 时档四柱等价，日柱/时柱无需位移。`,
      };
    }

    // 一般夏令时：钟表拨快了1小时，实际标准时应减1（含分钟的小数）
    const adjustedHour = originalHour - 1;
    return {
      isDST: true,
      adjustedHour,
      originalHour,
      dstNote:
        `出生时间 ${originalHour.toFixed(1)}时 落在中国夏令时期间` +
        `（${periodDesc}，时钟拨快1小时），` +
        `实际太阳时校正为 ${adjustedHour.toFixed(1)}时。`,
    };
  }

  return {
    isDST: false,
    adjustedHour: originalHour,
    originalHour,
    dstNote:
      `${year}年${month}月${day}日 不在夏令时区间` +
      `（${period.startMonth}月${period.startDay}日 ~ ${period.endMonth}月${period.endDay}日），无需校正。`,
  };
}

// ═══════════════════════════════════════════════════════
// 辅助函数：计算年内日序号
// ═══════════════════════════════════════════════════════

/**
 * 计算某年某月某日是该年的第几天（1-based）。
 * 例如 2026-01-01 → 1，2026-02-01 → 32。
 *
 * @param year  公历年份
 * @param month 月份（1-12）
 * @param day   日（1-31）
 * @returns 年内日序号（1-366）
 */
function calcDayOfYear(year: number, month: number, day: number): number {
  // 每月天数表（非闰年）
  const daysInMonth: number[] = [
    0, 31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31,
  ];

  // 闰年修正：能被4整除且不能被100整除，或能被400整除
  const isLeapYear =
    (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  if (isLeapYear) {
    daysInMonth[2] = 29;
  }

  let doy = 0;
  for (let m = 1; m < month; m++) {
    doy += daysInMonth[m];
  }
  doy += day;
  return doy;
}

// ═══════════════════════════════════════════════════════
// 辅助函数：批量检测（用于调试与验证）
// ═══════════════════════════════════════════════════════

/**
 * 批量检测夏令时状态，便于对一批出生数据进行批量校正。
 *
 * @param entries 出生时间条目数组
 * @returns DSTResult 数组
 */
export function batchCheckDaylightSaving(
  entries: { year: number; month: number; day: number; hour: number }[]
): DSTResult[] {
  return entries.map((e) => checkDaylightSaving(e.year, e.month, e.day, e.hour));
}

// ═══════════════════════════════════════════════════════
// 辅助函数：从日期字符串解析并检测
// ═══════════════════════════════════════════════════════

/**
 * 从标准日期时间字符串解析并检测夏令时。
 * 支持格式："YYYY-MM-DD HH:MM:SS" 或 "YYYY-MM-DDTHH:MM:SS"
 *
 * @param localDateTimeStr 本地日期时间字符串
 * @returns DSTResult
 */
export function checkDaylightSavingFromString(localDateTimeStr: string): DSTResult {
  // B3978：改用正则提取（支持 "YYYY-MM-DD HH:MM[:SS]"、"…T…"、以及带时区后缀 "+08:00"/"Z" 的 ISO 串）。
  // 解析失败仍显式报错（B3976：不兜 2000-01-01）。
  const m = String(localDateTimeStr ?? '')
    .trim()
    .match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/);
  if (!m) {
    throw new Error(`夏令时检测失败：无法解析日期时间「${String(localDateTimeStr)}」（期望 YYYY-MM-DD[ HH:MM[:SS]]）`);
  }
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const hour = m[4] === undefined ? 0 : Number(m[4]) + Number(m[5] ?? 0) / 60 + Number(m[6] ?? 0) / 3600;
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day) || !Number.isFinite(hour)) {
    throw new Error(`夏令时检测失败：日期时间「${String(localDateTimeStr)}」含非数分量`);
  }
  return checkDaylightSaving(year, month, day, hour);
}

