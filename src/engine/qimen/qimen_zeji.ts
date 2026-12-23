/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 奇门遁甲值符值使转盘与择吉扫描（G7.3d）
 * - extractZhiFuZhiShi：从排盘结果提取值符/值使落宫（转盘可视化数据源）
 * - analyzeZeji：以目标日为起点逐时辰排盘，按星/门/神吉凶与空亡/三奇加减分，
 *   输出逐日吉凶汇总与吉时推荐
 */

import { generateQimenChart } from "./qimen_engine";
import {
  STAR_LUCK,
  DOOR_LUCK,
  NINE_PALACES,
  PALACE_DIZHI,
  THREE_WONDERS,
} from "./qimen_params";
import type { QimenChart, QimenInput } from "./qimen_engine";

const SHICHEN = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

/** 小时(0-23) → 时辰索引（子0…亥11） */
function shichenIndex(hour: number): number {
  if (hour === 23 || hour === 0) return 0;
  return Math.floor((hour + 1) / 2);
}

// ============ 值符值使转盘 ============

export interface ZhiFuZhiShiInfo {
  zhiFuStar: string;
  zhiShiDoor: string;
  /** 值符落宫（神盘"值符"所在宫索引 0-8） */
  zhiFuPalace: number;
  /** 值使落宫（人盘值使门所在宫索引 0-8） */
  zhiShiPalace: number;
  zhiFuPalaceName: string;
  zhiShiPalaceName: string;
  /** 值符/值使落宫是否逢空亡 */
  zhiFuKong: boolean;
  zhiShiKong: boolean;
}

/**
 * 提取值符/值使落宫（转盘可视化数据源）
 * - 值符：神盘（shenPan）中八神"值符"所在宫
 * - 值使：人盘（renPan）中值使门所在宫
 */
export function extractZhiFuZhiShi(chart: QimenChart): ZhiFuZhiShiInfo {
  const zf = chart.shenPan.find((c) => c.god === "值符");
  const zs = chart.renPan.find((c) => c.door === chart.zhiShi);
  const zhiFuPalace = zf?.palaceIndex ?? 0;
  const zhiShiPalace = zs?.palaceIndex ?? zhiFuPalace;
  const kongOf = (idx: number) =>
    (PALACE_DIZHI[NINE_PALACES[idx]] ?? []).some((dz) => chart.kongWang.includes(dz));
  return {
    zhiFuStar: chart.zhiFu,
    zhiShiDoor: chart.zhiShi,
    zhiFuPalace,
    zhiShiPalace,
    zhiFuPalaceName: NINE_PALACES[zhiFuPalace],
    zhiShiPalaceName: NINE_PALACES[zhiShiPalace],
    zhiFuKong: kongOf(zhiFuPalace),
    zhiShiKong: kongOf(zhiShiPalace),
  };
}

// ============ 择吉扫描 ============

export type ZejiLevel = "吉" | "平" | "凶";

export interface ZejiEntry {
  year: number;
  month: number;
  day: number;
  hour: number;
  hourLabel: string;
  hourGanZhi: string;
  /** 综合评分 0-10 */
  score: number;
  level: ZejiLevel;
  /** 值符星 */
  star: string;
  /** 值符宫门 */
  door: string;
  /** 值符宫神 */
  god: string;
  /** 值使门 */
  zhiShiDoor: string;
  /** 值符落宫名 */
  palaceName: string;
  /** 吉凶原因逐条说明 */
  reason: string[];
}

export interface ZejiDaySummary {
  date: string;
  dayGanZhi: string;
  avgScore: number;
  level: ZejiLevel;
  entries: ZejiEntry[];
  best: ZejiEntry | null;
  /** 吉时（score >= 7）列表 */
  bestHours: string[];
}

export interface ZejiOptions {
  /** 扫描天数，默认 7 */
  days?: number;
  /** 首日起始时辰（0-23），默认 0（子时） */
  startHour?: number;
  /** 排盘类型，默认 hour */
  type?: QimenInput["type"];
}

const LUCK_POINTS: Record<"吉" | "平" | "凶", number> = { 吉: 2, 平: 1, 凶: 0 };

/** 单时辰综合评分：值符星/值符宫门/值使门/空亡/天盘三奇 五项（各 0-2，满分 10） */
function scoreEntry(chart: QimenChart): Omit<ZejiEntry, "year" | "month" | "day" | "hour" | "hourLabel"> {
  const info = extractZhiFuZhiShi(chart);
  const star = chart.tianPan[info.zhiFuPalace]?.tianPanStar ?? chart.zhiFu;
  const door = chart.renPan[info.zhiFuPalace]?.door ?? "中";
  const god = chart.shenPan[info.zhiFuPalace]?.god ?? "值符";
  const zhiShiDoor = chart.renPan[info.zhiShiPalace]?.door ?? chart.zhiShi;

  const reason: string[] = [];
  let score = 0;

  // B4000：**缺表不再按「平」记 1 分** —— 旧写法让“未收录的星/门”白拿 1 分（满分 10 里占 1/10），
  // 而“平”在这里是**具体结论**（中性吉凶）。现在缺表 ⇒ 该分项不计分 + 文案写明。
  // 1. 值符星吉凶
  const starLuck = STAR_LUCK[star];
  if (starLuck) { score += LUCK_POINTS[starLuck]; reason.push(`值符临${star}（${starLuck}）`); }
  else reason.push(`值符临${star}（吉凶未收录，不计分）`);

  // 2. 值符宫门吉凶（中五宫寄坤二按平论 —— 这是**有依据的寄宫规则**，不是兜底）
  const doorLuck = door === "中" ? "平" : DOOR_LUCK[door];
  if (doorLuck) { score += LUCK_POINTS[doorLuck]; reason.push(`${info.zhiFuPalaceName}门临${door}（${doorLuck}）`); }
  else reason.push(`${info.zhiFuPalaceName}门临${door}（吉凶未收录，不计分）`);

  // 3. 值使门吉凶
  const zsLuck = DOOR_LUCK[zhiShiDoor];
  if (zsLuck) { score += LUCK_POINTS[zsLuck]; reason.push(`值使${info.zhiShiDoor}落${info.zhiShiPalaceName}（${zsLuck}）`); }
  else reason.push(`值使${info.zhiShiDoor}落${info.zhiShiPalaceName}（吉凶未收录，不计分）`);

  // 4. 值符落宫空亡
  if (info.zhiFuKong) {
    reason.push("值符落宫逢空亡（-2）");
  } else {
    score += 2;
    reason.push("值符落宫不逢空亡");
  }

  // 5. 天盘三奇得位（乙丙丁）
  const sanqi = chart.tianPan.filter(
    (c) => c.tianPanQi && THREE_WONDERS.includes(c.tianPanQi),
  ).length;
  score += Math.min(2, sanqi);
  if (sanqi > 0) reason.push(`天盘三奇${sanqi}位得位（+${Math.min(2, sanqi)}）`);

  const level: ZejiLevel = score >= 7 ? "吉" : score >= 4 ? "平" : "凶";
  return {
    hourGanZhi: chart.hourGanZhi,
    score,
    level,
    star,
    door,
    god,
    zhiShiDoor,
    palaceName: info.zhiFuPalaceName,
    reason,
  };
}

/**
 * 择吉扫描：从目标日起逐时辰排盘评分
 * @param base 起始日期
 * @returns 逐日吉凶汇总（含吉时推荐）
 */
export function analyzeZeji(
  base: { year: number; month: number; day: number },
  options?: ZejiOptions,
): ZejiDaySummary[] {
  const days = options?.days ?? 7;
  const startHour = options?.startHour ?? 0;
  const type = options?.type ?? "hour";
  const baseDate = new Date(base.year, base.month - 1, base.day);
  const summaries: ZejiDaySummary[] = [];

  for (let d = 0; d < days; d++) {
    const date = new Date(baseDate);
    date.setDate(date.getDate() + d);
    const entries: ZejiEntry[] = [];
    let dayGanZhi = "";

    for (let i = 0; i < 12; i++) {
      const hour = (startHour + i * 2) % 24;
      const chart = generateQimenChart({
        year: date.getFullYear(),
        month: date.getMonth() + 1,
        day: date.getDate(),
        hour,
        type,
      });
      if (i === 0) dayGanZhi = chart.dayGanZhi;
      const partial = scoreEntry(chart);
      entries.push({
        ...partial,
        hourLabel: `${SHICHEN[shichenIndex(hour)]}时`,
        year: date.getFullYear(),
        month: date.getMonth() + 1,
        day: date.getDate(),
        hour,
      });
    }

    const best = [...entries].sort((a, b) => b.score - a.score)[0] ?? null;
    const bestHours = entries.filter((e) => e.score >= 7).map((e) => e.hourLabel);
    const avgScore = Math.round(
      entries.reduce((s, e) => s + e.score, 0) / entries.length,
    );
    const level: ZejiLevel = avgScore >= 6 ? "吉" : avgScore >= 4 ? "平" : "凶";

    summaries.push({
      date: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`,
      dayGanZhi,
      avgScore,
      level,
      entries,
      best,
      bestHours,
    });
  }

  return summaries;
}
