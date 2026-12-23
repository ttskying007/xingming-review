/**
 * 八字反推生辰（B10）— 已知四柱干支，反推可能的公历生辰候选
 *
 * 原理（与 bazi_engine.calculateBazi 同口径）：
 *   - 年柱：立春（太阳黄经 315°）分界——遍历 1/25-2/12 找黄经跨 315° 的首日；
 *   - 月柱：太阳黄经每 30° 一节气，月支 = floor((sunLong+105)%360/30)，五虎遁月干；
 *   - 日柱：getGanzhiDayIndex（JDN 基准，hour>=23 换日）；
 *   - 时柱：五鼠遁（日干 + 时支），时支按 2 小时间隔。
 *
 * 反推范围：默认 ±100 年（可配 fromYear/toYear）；先按日柱过滤再逐时辰匹配，
 * 结果按距基准年距离升序（近者优先）。
 * 局限：节气按"当日太阳黄经"近似（非时刻插值），节边界日 ±1 天可能误判月柱；
 * 中国 1986-1991 夏令时未校正（影响时柱边界）。前端以候选列表供用户筛选。
 */

import { TIANGAN, BRANCHES } from "../constants.ts";
import { getGanzhiDayIndex } from "./bazi_engine.ts";
import { calculateTrueSolarTime, getUtcFromLocal, getJulianDayFromUtc, sunApparentLongitudeDeg } from "../astro_ephemeris.ts";

/** 模块级 Intl.DateTimeFormat 缓存（P2-2 性能：getUtcFromLocal 每次 new 构造，百万次遍历时卡 UI） */
const _formatterCache = new Map<string, Intl.DateTimeFormat>();
function cachedFormatter(timeZone: string): Intl.DateTimeFormat {
  let f = _formatterCache.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
    });
    _formatterCache.set(timeZone, f);
  }
  return f;
}

// ═══════════════════════════════════════
// 类型
// ═══════════════════════════════════════

/** 反推候选（一个匹配的日期+时辰） */
export interface ReverseBirthCandidate {
  /** 公历日期 'YYYY-MM-DD' */
  date: string;
  /** 时辰起点小时（0-23；23 表示子时次日换日） */
  hour: number;
  /** 时柱干支（如 甲子） */
  hourGanzhi: string;
  /** 日柱干支（如 甲子） */
  dayGanzhi: string;
  /** 候选说明（距基准年距离/农历提示等） */
  note?: string;
}

/** 反推查询：目标四柱干支 */
export interface ReverseBirthQuery {
  yearGan: string;
  yearZhi: string;
  monthGan: string;
  monthZhi: string;
  dayGan: string;
  dayZhi: string;
  hourGan: string;
  hourZhi: string;
  /** 候选年份范围（缺省 ±100 年，围绕当前年） */
  fromYear?: number;
  toYear?: number;
  /** 返回上限（缺省 50） */
  maxResults?: number;
}

// ═══════════════════════════════════════
// 工具
// ═══════════════════════════════════════

const GAN = [...TIANGAN];
const ZHI = [...BRANCHES];

/** 某日某时（UTC）的太阳黄经（度，0-360），与 calculateBazi 同源精确时刻 */
function sunLongitudeOfExact(Y: number, M: number, D: number, hour: number): number {
  const utcMs = Date.UTC(Y, M - 1, D, hour, 0, 0);
  const jd = utcMs / 86400000 + 2440587.5;
  const t = (jd - 2451545.0) / 36525.0;
  // 批次76：统一口径——复用 astro_ephemeris.sunApparentLongitudeDeg（批次75 含章动+光行差）
  return sunApparentLongitudeDeg(jd);
}

/** 某日（UTC）太阳黄经（旧近似，保留向后兼容） */
function sunLongitudeOf(Y: number, M: number, D: number): number {
  return sunLongitudeOfExact(Y, M, D, 12);
}


/** 公历日期有效性（溢出返回 null） */
function validDate(Y: number, M: number, D: number): Date | null {
  const d = new Date(Date.UTC(Y, M - 1, D, 12, 0, 0));
  if (d.getUTCFullYear() !== Y || d.getUTCMonth() !== M - 1 || d.getUTCDate() !== D) return null;
  return d;
}

/** 时支索引（0=子；与 bazi_engine 一致：23-0/0-1 子，1-3 丑 ...） */
function hourBranchIndex(hour: number): number {
  if (hour >= 23 || hour < 1) return 0;
  if (hour < 3) return 1;
  if (hour < 5) return 2;
  if (hour < 7) return 3;
  if (hour < 9) return 4;
  if (hour < 11) return 5;
  if (hour < 13) return 6;
  if (hour < 15) return 7;
  if (hour < 17) return 8;
  if (hour < 19) return 9;
  if (hour < 21) return 10;
  return 11;
}

/** 计算某公历日期+小时的八字四柱（与 calculateBazi 完全同源：本地→UTC→精确黄经时刻 + 真太阳时） */
function pillarsOfDateTime(
  Y: number,
  M: number,
  D: number,
  hour: number,
  longitude = 116.4,
  timeZone = 'Asia/Shanghai',
): { yearGan: string; yearZhi: string; monthGan: string; monthZhi: string; dayGan: string; dayZhi: string; hourGan: string; hourZhi: string } | null {
  if (!validDate(Y, M, D)) return null;
  // 本地时间 → UTC（用缓存 formatter，避免 Intl 构造开销；与 calculateBazi getUtcFromLocal 同语义）
  const fmt = cachedFormatter(timeZone);
  // 基线：假定本地字段即 UTC，再按 formatter 的本地分量差值校正
  const localIso = `${Y}-${String(M).padStart(2, '0')}-${String(D).padStart(2, '0')}T${String(hour).padStart(2, '0')}:00:00`;
  const testUtcMs = Date.UTC(Y, M - 1, D, hour, 0, 0);
  const parts = fmt.format(new Date(testUtcMs));
  // 'en-US' 格式：'M/D/YYYY, H:MM:SS'（hour12:false 可能有前导空格）
  const partsStr = parts.replace(/\u202f/g, ' ').replace(/\u2009/g, ' ');
  const [datePart, timePart] = partsStr.split(',');
  const [mStr, dStr, yStr] = datePart.trim().split('/');
  const [hStr] = timePart.trim().split(':');
  const localY = Number(yStr);
  const localM = Number(mStr);
  const localD = Number(dStr);
  const localH = Number(hStr.trim());
  // UTC 偏移 = 假定字段为 UTC 时的本地显示 - 期望本地字段
  const utcMs = testUtcMs - (Date.UTC(localY, localM - 1, localD, localH, 0, 0) - testUtcMs);
  const utcDate = new Date(utcMs);
  if (Number.isNaN(utcDate.getTime())) return null;
  const jd = getJulianDayFromUtc(utcDate);
  const t = (jd - 2451545.0) / 36525.0;
  // 批次76：统一口径——复用 astro_ephemeris.sunApparentLongitudeDeg（批次75 含章动+光行差）
  const sl = sunApparentLongitudeDeg(jd);

  // 年柱：立春时刻分界（精确：2 月内若黄经 <315° 则属前一年；3 月起必已过立春）
  const baziYear = (M <= 2 && sl < 315) ? Y - 1 : Y;
  const yearIdx = (((baziYear - 4) % 60) + 60) % 60;
  const yearGan = GAN[yearIdx % 10];
  const yearZhi = ZHI[yearIdx % 12];

  // 月柱：黄经区间（精确时刻）+ 五虎遁
  const monthZhiIdx = Math.floor((((sl + 105) % 360) + 360) % 360 / 30);
  const monthIdx = (monthZhiIdx + 10) % 12; // 寅月=0
  const yearGanIdx = GAN.indexOf(yearGan);
  const startMonthStemIdx = (2 * yearGanIdx + 2) % 10;
  const monthGan = GAN[(startMonthStemIdx + monthIdx) % 10];
  const monthZhi = ZHI[monthZhiIdx];

  // 日柱（hour>=23 换日；getGanzhiDayIndex 用本地日期+小时）
  const dayIdx = getGanzhiDayIndex(Y, M, D, hour);
  const dayGan = GAN[dayIdx % 10];
  const dayZhi = ZHI[dayIdx % 12];

  // 时柱：真太阳时（与 calculateBazi 一致），五鼠遁
  const { trueSolarClockDecimal } = calculateTrueSolarTime(utcDate, longitude);
  const hZhiIdx = hourBranchIndex(trueSolarClockDecimal);
  const dayGanIdx = GAN.indexOf(dayGan);
  const startHourStemIdx = (2 * dayGanIdx) % 10;
  const hourGan = GAN[(startHourStemIdx + hZhiIdx) % 10];
  const hourZhi = ZHI[hZhiIdx];

  return { yearGan, yearZhi, monthGan, monthZhi, dayGan, dayZhi, hourGan, hourZhi };
}

// ═══════════════════════════════════════
// 主入口
// ═══════════════════════════════════════

/**
 * 已知四柱反推公历生辰候选。
 * 按日柱过滤（每天一次 getGanzhiDayIndex）→ 命中日再枚举 24 个整点时柱匹配。
 * 结果按距当前年距离升序，最多 maxResults 条。
 */
export function reverseSearchBirthBazi(q: ReverseBirthQuery): ReverseBirthCandidate[] {
  const now = new Date().getFullYear();
  const fromYear = q.fromYear ?? now - 100;
  const toYear = q.toYear ?? now + 100;
  const maxResults = q.maxResults ?? 50;

  const target = {
    yearGan: q.yearGan, yearZhi: q.yearZhi,
    monthGan: q.monthGan, monthZhi: q.monthZhi,
    dayGan: q.dayGan, dayZhi: q.dayZhi,
    hourGan: q.hourGan, hourZhi: q.hourZhi,
  };
  if (!target.yearGan || !target.dayGan || !target.hourGan) return [];

  const results: ReverseBirthCandidate[] = [];

  for (let Y = fromYear; Y <= toYear; Y++) {
    if (results.length >= maxResults * 2) break; // 超额保护（仍继续遍历到超 2 倍再提前终止）
    for (let M = 1; M <= 12; M++) {
      const daysInMonth = new Date(Date.UTC(Y, M, 0)).getUTCDate();
      for (let D = 1; D <= daysInMonth; D++) {
        // 日柱预过滤（hour 用 12 代表当日；23 点换日另算）
        const dayIdx = getGanzhiDayIndex(Y, M, D, 12);
        const dayGan = GAN[dayIdx % 10];
        const dayZhi = ZHI[dayIdx % 12];
        if (dayGan !== target.dayGan || dayZhi !== target.dayZhi) continue;

        // 日柱命中：枚举 24 个整点（覆盖子时 23 点换日与各时辰起点）
        for (let hour = 0; hour < 24; hour++) {
          const p = pillarsOfDateTime(Y, M, D, hour);
          if (!p) continue;
          if (
            p.yearGan !== target.yearGan || p.yearZhi !== target.yearZhi ||
            p.monthGan !== target.monthGan || p.monthZhi !== target.monthZhi ||
            p.hourGan !== target.hourGan || p.hourZhi !== target.hourZhi
          ) continue;
          const date = `${Y}-${String(M).padStart(2, "0")}-${String(D).padStart(2, "0")}`;
          const dist = Math.abs(Y - now);
          results.push({
            date,
            hour,
            hourGanzhi: `${p.hourGan}${p.hourZhi}`,
            dayGanzhi: `${p.dayGan}${p.dayZhi}`,
            note: `距今年 ${dist} 年`,
          });
        }
      }
    }
  }

  // 去重（同日期同小时保留一个）+ 按距当前年距离排序
  const seen = new Set<string>();
  const unique: ReverseBirthCandidate[] = [];
  for (const r of results) {
    const key = `${r.date}|${r.hour}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(r);
  }
  unique.sort((a, b) => {
    const dA = Math.abs(parseInt(a.date.slice(0, 4), 10) - now);
    const dB = Math.abs(parseInt(b.date.slice(0, 4), 10) - now);
    return dA - dB || a.date.localeCompare(b.date) || a.hour - b.hour;
  });
  return unique.slice(0, maxResults);
}
