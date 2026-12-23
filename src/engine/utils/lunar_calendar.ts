/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 标准公历转农历转换（基于 lunarInfo 数据表）
 *
 * 数据格式（每年一个数值）：
 *   bits 0-3:  闰月月份 (0=无闰月)
 *   bit  16:   闰月大小 (1=30天大月, 0=29天小月)，仅当有闰月时有效
 *   bits 4-15: 12个月的大小 (1=30天, 0=29天)，bit 15=正月, bit 4=腊月
 *
 * 基准：1857-01-26 = 农历1857年正月初一（B1188 扩展 1857-1899 带）
 *
 * 数据来源：jjonline/calendar.js（香港天文台农历数据）
 *
 * B601 勘误（2026-09-15，天文仲裁——Moshier 高精度月行朔日判定，与寿星天文历一致）：
 * 原表三处月长位错（共 8 个月朔望月长度错 1 天，下游紫微/邵子/铁板农历输入全错一天）：
 *   1933：0x06e95→0x16a95（闰五月 29→30 天，初一 06-23；六月 30→29 天，初一 07-23 00:02 BJT 朔）
 *   1996（农历）：0x055c0→0x05ac0（五月 29→30（初一 06-16），六月 30→29（07-16 00:13 BJT 朔），七月 29→30，八月 30→29（09-13 07:07 BJT 朔））
 *   2060：0x0a2e0→0x092e0（三月 30→29，四月 29→30（05-30 02:22 BJT 朔））
 * 原因：jjonline 表系转录误差；权威对拍源 lunar-typescript 1.8.6（寿星天文历算法）+ 本库 Moshier 月行双源一致。
 */

/** 农历1857-2100年信息表（1900-2100 为经过验证的公知数据表；B1188 扩展 1857-1899 带——
 *  lunar-typescript（寿星天文历算法）生成，与现表 1900-1949 段 50 年逐值交叉验证零分歧，
 *  历史 4 锚（孙 1866-11-12=十月初六/鲁迅 1881-09-25=八月初三/蒋 1887-10-31=九月十五/毛 1893-12-26=十一月十九）全对） */
const LUNAR_BASE_YEAR = 1857;
const LUNAR_INFO: number[] = [
  0x04d75, 0x049b0, 0x0a4b0, 0x1a4b3, 0x06a90, 0x0ad98, 0x06b50, 0x02b60, 0x19365, 0x09370, // 1857-1866
  0x04970, 0x06964, 0x0e4a0, 0x0ea6a, 0x0da90, 0x05ad0, 0x12ad6, 0x02ae0, 0x092e0, 0x0cad5, // 1867-1876
  0x0c950, 0x0d4a0, 0x1d4a3, 0x0b690, 0x057a7, 0x055b0, 0x025d0, 0x095b5, 0x092b0, 0x0a950, // 1877-1886
  0x0d954, 0x0b4a0, 0x0b550, 0x06d52, 0x055b0, 0x02776, 0x02570, 0x052b0, 0x0aaa5, 0x0e950, // 1887-1896
  0x06aa0, 0x0baa3, 0x0ab50, // 1897-1899
  0x04bd8, 0x04ae0, 0x0a570, 0x054d5, 0x0d260, 0x0d950, 0x16554, 0x056a0, 0x09ad0, 0x055d2, // 1900-1909
  0x04ae0, 0x0a5b6, 0x0a4d0, 0x0d250, 0x1d255, 0x0b540, 0x0d6a0, 0x0ada2, 0x095b0, 0x14977, // 1910-1919
  0x04970, 0x0a4b0, 0x0b4b5, 0x06a50, 0x06d40, 0x1ab54, 0x02b60, 0x09570, 0x052f2, 0x04970, // 1920-1929
  0x06566, 0x0d4a0, 0x0ea50, 0x16a95, 0x05ad0, 0x02b60, 0x186e3, 0x092e0, 0x1c8d7, 0x0c950, // 1930-1939（B601：1933 勘误——见下表注）
  0x0d4a0, 0x1d8a6, 0x0b550, 0x056a0, 0x1a5b4, 0x025d0, 0x092d0, 0x0d2b2, 0x0a950, 0x0b557, // 1940-1949
  0x06ca0, 0x0b550, 0x15355, 0x04da0, 0x0a5b0, 0x14573, 0x052b0, 0x0a9a8, 0x0e950, 0x06aa0, // 1950-1959
  0x0aea6, 0x0ab50, 0x04b60, 0x0aae4, 0x0a570, 0x05260, 0x0f263, 0x0d950, 0x05b57, 0x056a0, // 1960-1969
  0x096d0, 0x04dd5, 0x04ad0, 0x0a4d0, 0x0d4d4, 0x0d250, 0x0d558, 0x0b540, 0x0b6a0, 0x195a6, // 1970-1979
  0x095b0, 0x049b0, 0x0a974, 0x0a4b0, 0x0b27a, 0x06a50, 0x06d40, 0x0af46, 0x0ab60, 0x09570, // 1980-1989
  0x04af5, 0x04970, 0x064b0, 0x074a3, 0x0ea50, 0x06b58, 0x05ac0, 0x0ab60, 0x096d5, 0x092e0, // 1990-1999（B601：农历 1996 勘误，见下表注）
  0x0c960, 0x0d954, 0x0d4a0, 0x0da50, 0x07552, 0x056a0, 0x0abb7, 0x025d0, 0x092d0, 0x0cab5, // 2000-2009
  0x0a950, 0x0b4a0, 0x0baa4, 0x0ad50, 0x055d9, 0x04ba0, 0x0a5b0, 0x15176, 0x052b0, 0x0a930, // 2010-2019
  0x07954, 0x06aa0, 0x0ad50, 0x05b52, 0x04b60, 0x0a6e6, 0x0a4e0, 0x0d260, 0x0ea65, 0x0d530, // 2020-2029
  0x05aa0, 0x076a3, 0x096d0, 0x04afb, 0x04ad0, 0x0a4d0, 0x1d0b6, 0x0d250, 0x0d520, 0x0dd45, // 2030-2039
  0x0b5a0, 0x056d0, 0x055b2, 0x049b0, 0x0a577, 0x0a4b0, 0x0aa50, 0x1b255, 0x06d20, 0x0ada0, // 2040-2049
  0x14b63, 0x09370, 0x049f8, 0x04970, 0x064b0, 0x168a6, 0x0ea50, 0x06b20, 0x1a6c4, 0x0aae0, // 2050-2059
  0x092e0, 0x0d2e3, 0x0c960, 0x0d557, 0x0d4a0, 0x0da50, 0x05d55, 0x056a0, 0x0a6d0, 0x055d4, // 2060-2069（B601：农历 2060 勘误，见下表注）
  0x052d0, 0x0a9b8, 0x0a950, 0x0b4a0, 0x0b6a6, 0x0ad50, 0x055a0, 0x0aba4, 0x0a5b0, 0x052b0, // 2070-2079
  0x0b273, 0x06930, 0x07337, 0x06aa0, 0x0ad50, 0x14b55, 0x04b60, 0x0a570, 0x054e4, 0x0d160, // 2080-2089
  0x0e968, 0x0d520, 0x0daa0, 0x16aa6, 0x056d0, 0x04ae0, 0x0a9d4, 0x0a2d0, 0x0d150, 0x0f252, // 2090-2099
  0x0d520, // 2100
];

/** 农历年闰月月份 (0=无闰月) */
export function getLeapMonth(year: number): number {
  const idx = year - LUNAR_BASE_YEAR;
  if (idx < 0 || idx >= LUNAR_INFO.length) return 0;
  return LUNAR_INFO[idx] & 0xf;
}

/** 农历年闰月天数 */
export function getLeapMonthDays(year: number): number {
  const idx = year - LUNAR_BASE_YEAR;
  if (idx < 0 || idx >= LUNAR_INFO.length) return 0;
  if (getLeapMonth(year) === 0) return 0;
  return (LUNAR_INFO[idx] & 0x10000) ? 30 : 29;
}

/** 农历年某月天数（非闰月） */
export function getLunarMonthDays(year: number, month: number): number {
  const idx = year - LUNAR_BASE_YEAR;
  if (idx < 0 || idx >= LUNAR_INFO.length) return 29;
  return (LUNAR_INFO[idx] & (0x10000 >> month)) ? 30 : 29;
}

/** 农历年总天数 */
export function getLunarYearDays(year: number): number {
  const idx = year - LUNAR_BASE_YEAR;
  if (idx < 0 || idx >= LUNAR_INFO.length) return 354;
  let sum = 348; // 12 * 29
  for (let i = 0x8000; i > 0x8; i >>= 1) {
    if (LUNAR_INFO[idx] & i) sum++;
  }
  return sum + getLeapMonthDays(year);
}

export interface LunarDateAccurate {
  year: number;
  month: number;
  day: number;
  isLeap: boolean;
}

/**
 * 公历转农历（精确查表法）
 *
 * 基准：1857-01-26 北京时间 = 农历1857年正月初一（B1188）
 * 适用于1900-2100年。
 *
 * 注意：必须使用固定 UTC+8（北京时间）计算天数差，避免本地时区历史数据
 *（如1900年的 LMT +8:05:52、1986-1991 年中国夏令时）导致日期偏差一天。
 */
export function solarToLunarAccurate(date: Date): LunarDateAccurate {
  // 北京时间1900-01-31 00:00:00 对应 UTC 1900-01-30 16:00:00
  const BASE_DATE_UTC = Date.UTC(1857, 0, 25, 16, 0, 0); // 北京时间1857-01-26 00:00 = 农历1857年正月初一
  const BEIJING_OFFSET_MS = 8 * 60 * 60 * 1000;

  // 将输入日期的年月日视为北京时间，转换为UTC时间戳后计算偏移
  const inputUtcMs = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - BEIJING_OFFSET_MS;
  let offset = Math.floor((inputUtcMs - BASE_DATE_UTC) / 86400000);

  // B1166 诚实守卫：查表基准此前为 1900-01-31 时，1900 前日期静默返回垃圾值（实测 1893-12-26
  // 返回 {year:1900, day:-2226}），下游紫微等农历引擎产出无效盘，改为显式抛错（B1188 扩展后基准 1857-01-26）。
  if (offset < 0) {
    throw new RangeError(
      `solarToLunarAccurate: 公历 ${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()} 早于查表基准 1857-01-26（数据表 1857-2100），不支持农历转换`,
    );
  }

  let year = LUNAR_BASE_YEAR;
  while (year <= 2100) {
    const yDays = getLunarYearDays(year);
    if (offset < yDays) break;
    offset -= yDays;
    year++;
  }

  if (year > 2100) {
    year = 2100;
  }

  let month = 1;
  let isLeap = false;
  const leap = getLeapMonth(year);

  while (month <= 12) {
    const mDays = getLunarMonthDays(year, month);
    if (offset < mDays) break;
    offset -= mDays;

    if (month === leap) {
      const lDays = getLeapMonthDays(year);
      if (offset < lDays) {
        isLeap = true;
        break;
      }
      offset -= lDays;
    }

    month++;
  }

  const day = offset + 1;
  return { year, month, day, isLeap };
}

/**
 * 某农历年是否有闰月。
 *
 * @unwired 已知未接线（B4851）：**一行包装**（`getLeapMonth(year) > 0`）；双历显示走 `solarToLunarAccurate`。
 */
export function isLunarLeapYearAccurate(year: number): boolean {
  return getLeapMonth(year) > 0;
}

// ── B304：前端双历显示 helper ─────────────────────────────

const LUNAR_MONTH_CN = ["正", "二", "三", "四", "五", "六", "七", "八", "九", "十", "冬", "腊"];
const LUNAR_DAY_CN = [
  "初一", "初二", "初三", "初四", "初五", "初六", "初七", "初八", "初九", "初十",
  "十一", "十二", "十三", "十四", "十五", "十六", "十七", "十八", "十九", "二十",
  "廿一", "廿二", "廿三", "廿四", "廿五", "廿六", "廿七", "廿八", "廿九", "三十",
];

/**
 * 农历日中文标签（如「闰二月十一」）。年份以数字呈现：农历年与干支年的界限
 * 在立春/正月初一之间存在口径差，显示层不作干支臆断（红线：年以立春换
 * 属四柱推算口径，与农历年序标注分离）。
 */
export function lunarDayLabelCN(month: number, day: number, isLeap: boolean): string {
  const prefix = isLeap ? "闰" : "";
  const m = LUNAR_MONTH_CN[month - 1] ?? `${month}`;
  const d = LUNAR_DAY_CN[day - 1] ?? `${day}`;
  return `${prefix}${m}月${d}`;
}

/** 农历日总数（闰月传 isLeap），供前端日序选择器限量 */
export function lunarMonthDaysOf(year: number, month: number, isLeap: boolean): number {
  if (isLeap) return getLeapMonthDays(year);
  return getLunarMonthDays(year, month);
}

/**
 * 农历转公历（B304：逆向换算，供前端农历直录输入）
 *
 * 与 solarToLunarAccurate 同源查表（jjonline/calendar.js 数据表 + B1188 扩展 1857-1899），
 * 返回值为该农历日北京时间 00:00 对应的 Date（UTC 时刻）。
 * 非法输入（月日越界/闰月不存在）返回 null，由调用方提示。
 */
export function lunarToSolarAccurate(
  lunarYear: number,
  lunarMonth: number,
  lunarDay: number,
  isLeap = false
): Date | null {
  if (lunarYear < LUNAR_BASE_YEAR || lunarYear > 2100) return null;
  if (lunarMonth < 1 || lunarMonth > 12) return null;
  if (lunarDay < 1 || lunarDay > 30) return null;

  const leap = getLeapMonth(lunarYear);
  if (isLeap && leap !== lunarMonth) return null; // 该年此月无闰
  if (!isLeap && lunarDay > getLunarMonthDays(lunarYear, lunarMonth)) return null;
  if (isLeap && lunarDay > getLeapMonthDays(lunarYear)) return null;

  // 累计从农历正月初一（基准日）起的总天数
  const BASE_DATE_UTC = Date.UTC(1857, 0, 25, 16, 0, 0); // 农历1857年正月初一（北京时间，B1188）
  let offset = 0;
  for (let y = LUNAR_BASE_YEAR; y < lunarYear; y++) offset += getLunarYearDays(y);
  for (let m = 1; m < lunarMonth; m++) {
    offset += getLunarMonthDays(lunarYear, m);
    // B309 修复：闰月年目标平月位于闰月之后（m ≥ leap）须跨过闰月天数，
    // 否则闰月后所有平月日期整体提前 29-30 天（回归实测：2025 年 131/365 天、
    // 2023 年 256/365 天 solar↔lunar 往返破裂）。isLeap 时前有校验保证
    // lunarMonth === leap，循环 m < lunarMonth 不会触达 leap，无重复加日。
    if (m === leap) offset += getLeapMonthDays(lunarYear);
  }
  if (isLeap) {
    // 闰月初一 = 平月 leap 次日（校验已保证 leap === lunarMonth）
    offset += getLunarMonthDays(lunarYear, lunarMonth);
  }
  offset += lunarDay - 1;

  const utcMs = BASE_DATE_UTC + offset * 86400000;
  // 返回以北京时间为准的日历日：构造 UTC+8 零点对应的 Date
  return new Date(utcMs + 8 * 60 * 60 * 1000);
}
