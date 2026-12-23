/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 节气精确计算模块
 * 基于 Jean Meeus《Astronomical Algorithms》简化 VSOP87 算法
 * 计算太阳黄经达到特定度数（每15°一个节气）的精确日期
 *
 * 当算法不适用时（year < 1583 或计算异常），自动回退到硬编码近似日期表
 */

/** 24节气名称（从小寒开始，按黄经285°起算，每15°一个） */
const SOLAR_TERM_NAMES = [
  '小寒', '大寒', '立春', '雨水', '惊蛰', '春分',
  '清明', '谷雨', '立夏', '小满', '芒种', '夏至',
  '小暑', '大暑', '立秋', '处暑', '白露', '秋分',
  '寒露', '霜降', '立冬', '小雪', '大雪', '冬至',
];

/** 节气对应太阳黄经度数（小寒=285°, 大寒=300°, 立春=315°, ...） */
const SOLAR_TERM_LONGITUDES = [
  285, 300, 315, 330, 345, 0,
  15, 30, 45, 60, 75, 90,
  105, 120, 135, 150, 165, 180,
  195, 210, 225, 240, 255, 270,
];

/** 角度转弧度 */
const DEG2RAD = Math.PI / 180;

/** 天文算法有效年份下限（格里高利历启用年份） */
const MIN_VALID_YEAR = 1583;

/**
 * 将角度归一化到 [0, 360)
 */
function normalizeAngle(deg: number): number {
  deg = deg % 360;
  return deg < 0 ? deg + 360 : deg;
}

/**
 * 公历日期转儒略日 (JD)
 * 基于 Meeus 算法第7章
 */
function dateToJD(year: number, month: number, day: number): number {
  if (month <= 2) {
    year -= 1;
    month += 12;
  }
  const A = Math.floor(year / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (year + 4716)) + Math.floor(30.6001 * (month + 1)) + day + B - 1524.5;
}

/**
 * 儒略日转公历日期
 */
function jdToDate(jd: number): { year: number; month: number; day: number } {
  const z = Math.floor(jd + 0.5);
  const a = z < 2299161 ? z : (() => {
    const alpha = Math.floor((z - 1867216.25) / 36524.25);
    return z + 1 + alpha - Math.floor(alpha / 4);
  })();
  const b = a + 1524;
  const c = Math.floor((b - 122.1) / 365.25);
  const d = Math.floor(365.25 * c);
  const e = Math.floor((b - d) / 30.6001);
  const day = b - d - Math.floor(30.6001 * e);
  const month = e < 14 ? e - 1 : e - 13;
  const year = month > 2 ? c - 4716 : c - 4715;
  return { year, month, day };
}

/**
 * 计算给定儒略日的太阳视黄经（简化VSOP87）
 * 基于 Meeus 第25章，精度约 ±0.01°
 * @returns 太阳黄经（度数，0-360）
 */
function solarLongitude(jd: number): number {
  const T = (jd - 2451545.0) / 36525.0;

  let L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
  L0 = normalizeAngle(L0);

  let M = 357.52911 + 35999.05029 * T - 0.0001537 * T * T;
  M = normalizeAngle(M);
  const Mrad = M * DEG2RAD;

  const C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(Mrad)
    + (0.019993 - 0.000101 * T) * Math.sin(2 * Mrad)
    + 0.000289 * Math.sin(3 * Mrad);

  const sunLon = L0 + C;

  const omega = 125.04 - 1934.136 * T;
  const lambda = sunLon - 0.00569 - 0.00478 * Math.sin(omega * DEG2RAD);

  return normalizeAngle(lambda);
}

/**
 * 用牛顿迭代法求解太阳黄经达到目标度数时的儒略日
 */
function findSolarTermJD(year: number, targetLongitude: number): number {
  const springEquinoxJD = dateToJD(year, 3, 20);

  let deltaLon = targetLongitude - 0;
  if (deltaLon < 0) deltaLon += 360;
  const approxJD = springEquinoxJD + deltaLon / 0.9856;

  let jd = approxJD;
  for (let i = 0; i < 50; i++) {
    const lon = solarLongitude(jd);
    let diff = lon - targetLongitude;
    if (diff > 180) diff -= 360;
    if (diff < -180) diff += 360;
    if (Math.abs(diff) < 0.0001) break;
    jd -= diff / 0.9856;
  }

  return jd;
}

/**
 * 计算指定年份某个节气的精确日期
 * @throws 当年份 < 1583 时抛出 RangeError
 */
export function calculateSolarTermDate(year: number, termIndex: number): Date {
  if (year < MIN_VALID_YEAR) {
    throw new RangeError(
      `年份 ${year} 早于格里高利历有效年份 ${MIN_VALID_YEAR}，VSOP87 算法不适用，请使用近似日期表`
    );
  }
  const targetLon = SOLAR_TERM_LONGITUDES[termIndex];
  const jd = findSolarTermJD(year, targetLon);
  const { year: y, month: m, day: d } = jdToDate(Math.floor(jd + 0.5));
  return new Date(y, m - 1, d);
}

/**
 * 计算指定年份全部24节气的精确日期
 */
export function calculateAllSolarTerms(year: number): Array<{ name: string; date: Date }> {
  return SOLAR_TERM_NAMES.map((name, idx) => ({
    name,
    date: calculateSolarTermDate(year, idx),
  }));
}

// ============ 近似 Fallback 日期表 ============

/** 节气近似日期表（公历），用于 VSOP87 不适用时的 fallback */
export const APPROXIMATE_SOLAR_TERM_DATES: Array<{ month: number; day: number; name: string }> = [
  { month: 1, day: 6, name: '小寒' },
  { month: 1, day: 20, name: '大寒' },
  { month: 2, day: 4, name: '立春' },
  { month: 2, day: 19, name: '雨水' },
  { month: 3, day: 6, name: '惊蛰' },
  { month: 3, day: 21, name: '春分' },
  { month: 4, day: 5, name: '清明' },
  { month: 4, day: 20, name: '谷雨' },
  { month: 5, day: 6, name: '立夏' },
  { month: 5, day: 21, name: '小满' },
  { month: 6, day: 6, name: '芒种' },
  { month: 6, day: 21, name: '夏至' },
  { month: 7, day: 7, name: '小暑' },
  { month: 7, day: 23, name: '大暑' },
  { month: 8, day: 7, name: '立秋' },
  { month: 8, day: 23, name: '处暑' },
  { month: 9, day: 8, name: '白露' },
  { month: 9, day: 23, name: '秋分' },
  { month: 10, day: 8, name: '寒露' },
  { month: 10, day: 23, name: '霜降' },
  { month: 11, day: 7, name: '立冬' },
  { month: 11, day: 22, name: '小雪' },
  { month: 12, day: 7, name: '大雪' },
  { month: 12, day: 22, name: '冬至' },
];

/**
 * 使用近似日期表确定节气（fallback）
 */
export function getApproximateSolarTerm(month: number, day: number): string {
  let result = '冬至';
  for (const t of APPROXIMATE_SOLAR_TERM_DATES) {
    if (month > t.month || (month === t.month && day >= t.day)) {
      result = t.name;
    } else {
      break;
    }
  }
  return result;
}

/**
 * 使用近似日期表获取节气起始日期（fallback）
 */
export function getApproximateSolarTermStartDate(year: number, month: number, day: number): Date {
  let termMonth = 12;
  let termDay = 22;
  for (const t of APPROXIMATE_SOLAR_TERM_DATES) {
    if (month > t.month || (month === t.month && day >= t.day)) {
      termMonth = t.month;
      termDay = t.day;
    } else {
      break;
    }
  }
  return new Date(year, termMonth - 1, termDay);
}

// ============ 精确算法（内含 fallback 保护） ============

/**
 * 根据公历日期确定当前所处节气
 * 精确版：使用天文算法计算当年和前一年节气
 * 当 VSOP87 不适用时（year < 1583 或计算异常），自动回退到近似日期表
 * @param year 公历年
 * @param month 公历月（1-12）
 * @param day 公历日
 * @returns 当前节气名称
 */
export function getExactSolarTerm(year: number, month: number, day: number): string {
  try {
    const currentDate = new Date(year, month - 1, day);

    const prevYearTerms = calculateAllSolarTerms(year - 1);
    const currYearTerms = calculateAllSolarTerms(year);

    const allTerms = [
      ...prevYearTerms.map(t => ({ ...t, sortDate: t.date.getTime() })),
      ...currYearTerms.map(t => ({ ...t, sortDate: t.date.getTime() })),
    ].sort((a, b) => a.sortDate - b.sortDate);

    const currentTime = currentDate.getTime();
    let result = '冬至';

    for (let i = 0; i < allTerms.length; i++) {
      if (currentTime >= allTerms[i].sortDate) {
        result = allTerms[i].name;
      } else {
        break;
      }
    }

    return result;
  } catch {
    // VSOP87 不适用（year < 1583 或其他异常），回退到近似表
    return getApproximateSolarTerm(month, day);
  }
}

/**
 * 获取当前节气的起始日期（精确版）
 * 当 VSOP87 不适用时，自动回退到近似日期表
 * @param year 公历年
 * @param month 公历月（1-12）
 * @param day 公历日
 * @returns 节气起始日期
 */
export function getExactSolarTermStartDate(year: number, month: number, day: number): Date {
  try {
    const currentDate = new Date(year, month - 1, day);

    const prevYearTerms = calculateAllSolarTerms(year - 1);
    const currYearTerms = calculateAllSolarTerms(year);

    const allTerms = [
      ...prevYearTerms.map(t => ({ ...t, sortDate: t.date.getTime() })),
      ...currYearTerms.map(t => ({ ...t, sortDate: t.date.getTime() })),
    ].sort((a, b) => a.sortDate - b.sortDate);

    const currentTime = currentDate.getTime();
    let resultDate = new Date(year - 1, 11, 22);

    for (let i = 0; i < allTerms.length; i++) {
      if (currentTime >= allTerms[i].sortDate) {
        resultDate = allTerms[i].date;
      } else {
        break;
      }
    }

    return resultDate;
  } catch {
    return getApproximateSolarTermStartDate(year, month, day);
  }
}

/**
 * 根据节气确定农历月份（以节气定月界）
 * 立春=正月(寅)，惊蛰=二月(卯)，清明=三月(辰)...以此类推
 * 内含 fallback：VSOP87 不可用时自动使用近似表
 * @param year 公历年
 * @param month 公历月
 * @param day 公历日
 * @returns 月支索引（0=寅/正月, 1=卯/二月, ..., 11=丑/十二月）
 */
export function getSolarTermMonthBranch(year: number, month: number, day: number): number {
  const solarTerm = getExactSolarTerm(year, month, day);

  const termToMonthBranch: Record<string, number> = {
    '立春': 0, '雨水': 0,
    '惊蛰': 1, '春分': 1,
    '清明': 2, '谷雨': 2,
    '立夏': 3, '小满': 3,
    '芒种': 4, '夏至': 4,
    '小暑': 5, '大暑': 5,
    '立秋': 6, '处暑': 6,
    '白露': 7, '秋分': 7,
    '寒露': 8, '霜降': 8,
    '立冬': 9, '小雪': 9,
    '大雪': 10, '冬至': 10,
    '小寒': 11, '大寒': 11,
  };

  return termToMonthBranch[solarTerm] ?? 0;
}

/**
 * 根据节气确定农历年份（以立春为年界）
 * 内含 fallback：VSOP87 不可用时自动使用近似表
 * @param year 公历年
 * @param month 公历月
 * @param day 公历日
 * @returns 农历年份（用于干支计算）
 */
export function getSolarTermYear(year: number, month: number, day: number): number {
  const solarTerm = getExactSolarTerm(year, month, day);
  if (solarTerm === '小寒' || solarTerm === '大寒') {
    return year - 1;
  }
  return year;
}
