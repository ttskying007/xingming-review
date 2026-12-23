/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Ganzhi (干支) Core Utilities & Meta Configuration
 */

import { TIANGAN, BRANCHES as DIZHI } from "../constants.ts";

export { TIANGAN, DIZHI };

export const FIVE_ELEMENTS: Record<string, string> = {
  "甲": "木", "乙": "木", "丙": "火", "丁": "火", "戊": "土", "己": "土", "庚": "金", "辛": "金", "壬": "水", "癸": "水",
  "子": "水", "丑": "土", "寅": "木", "卯": "木", "辰": "土", "巳": "火", "午": "火", "未": "土", "申": "金", "酉": "金",
  "戌": "土", "亥": "水"
};

export const YIN_YANG = {
  "甲": "阳", "乙": "阴", "丙": "阳", "丁": "阴", "戊": "阳", "己": "阴", "庚": "阳", "辛": "阴", "壬": "阳", "癸": "阴",
  "子": "阳", "丑": "阴", "寅": "阳", "卯": "阴", "辰": "阳", "巳": "阴", "午": "阳", "未": "阴", "申": "阳", "酉": "阴",
  "戌": "阳", "亥": "阴"
} as const;

export const NAYIN_MAP: Record<string, string> = {
  "甲子": "海中金", "乙丑": "海中金", "丙寅": "炉中火", "丁卯": "炉中火", "戊辰": "大林木", "己巳": "大林木", "庚午": "路旁土", "辛未": "路旁土", "壬申": "剑锋金", "癸酉": "剑锋金",
  "甲戌": "山头火", "乙亥": "山头火", "丙子": "涧下水", "丁丑": "涧下水", "戊寅": "城头土", "己卯": "城头土", "庚辰": "白蜡金", "辛巳": "白蜡金", "壬午": "杨柳木", "癸未": "杨柳木",
  "甲申": "泉中水", "乙酉": "泉中水", "丙戌": "屋上土", "丁亥": "屋上土", "戊子": "霹雳火", "己丑": "霹雳火", "庚寅": "松柏木", "辛卯": "松柏木", "壬辰": "长流水", "癸巳": "长流水",
  "甲午": "砂石金", "乙未": "砂石金", "丙申": "山下火", "丁酉": "山下火", "戊戌": "平地木", "己亥": "平地木", "庚子": "壁上土", "辛丑": "壁上土", "壬寅": "金箔金", "癸卯": "金箔金",
  "甲辰": "覆灯火", "乙巳": "覆灯火", "丙午": "天河水", "丁未": "天河水", "戊申": "大驿土", "己酉": "大驿土", "庚戌": "钗钏金", "辛亥": "钗钏金", "壬子": "桑柘木", "癸丑": "桑柘木",
  "甲寅": "大溪水", "乙卯": "大溪水", "丙辰": "沙中土", "丁巳": "沙中土", "戊午": "天上火", "己未": "天上火", "庚申": "石榴木", "辛酉": "石榴木", "壬戌": "大海水", "癸亥": "大海水"
};

export interface Pillar {
  gan: string;
  zhi: string;
  ganzhi: string;
  elementGan: string;
  elementZhi: string;
  nayin: string;
}

export function get60Ganzhi(idx: number): string {
  const i = (idx % 60 + 60) % 60;
  return TIANGAN[i % 10] + DIZHI[i % 12];
}

export function findGanzhiIndex(ganzhi: string): number {
  for (let i = 0; i < 60; i++) {
    if (get60Ganzhi(i) === ganzhi) return i;
  }
  return 0;
}

export function createPillar(gan: string, zhi: string): Pillar {
  const gz = gan + zhi;
  return {
    gan,
    zhi,
    ganzhi: gz,
    // B3965：干支缺表 ⇒ 空串（旧写法兜「木」：未知干支会在面板显示成「X（木）」并被当木论）
    elementGan: FIVE_ELEMENTS[gan as keyof typeof FIVE_ELEMENTS] ?? '',
    elementZhi: FIVE_ELEMENTS[zhi as keyof typeof FIVE_ELEMENTS] ?? '',
    nayin: NAYIN_MAP[gz] || "未知"
  };
}

/**
 * B3003：旬空地支（自 bazi_engine.ts 迁入——getGanzhiEmpty 为纯干支查表函数，
 * 与引擎主链解耦；ziwei/qizheng 等轻消费方经本文件引用即可，无需拉起
 * engine-bazi 大 chunk。bazi_engine.ts 保留 re-export 兼容既有 bazi 系 import。
 * 语义与原实现逐字一致：旬首地支序 +10/+11。
 */
export function getGanzhiEmpty(gan: string, zhi: string): string[] {
  const gIdx = TIANGAN.indexOf(gan);
  const zIdx = DIZHI.indexOf(zhi);
  if (gIdx === -1 || zIdx === -1) return [];
  const headIdx = (zIdx - gIdx + 12) % 12;
  const empty1 = DIZHI[(headIdx + 10) % 12];
  const empty2 = DIZHI[(headIdx + 11) % 12];
  return [empty1, empty2];
}

/**
 * B3003：日干支序（儒略日数→60甲子序，自 bazi_engine.ts 迁入）——纯算术函数，
 * 供 huangji 等轻消费方免拉 engine-bazi 大 chunk。语义与原实现逐字一致。
 */
export function getGanzhiDayIndex(year: number, month: number, day: number, hour: number): number {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const A = Math.floor(y / 100);
  const B = Math.floor(A / 4);
  const C = 2 - A + B;
  const E = Math.floor(365.25 * (y + 4716));
  const F = Math.floor(30.6001 * (m + 1));
  let jdn = C + day + E + F - 1524.5;
  if (hour >= 23) {
    jdn += 1;
  }
  const dayIdx = (Math.floor(jdn + 0.5) + 49) % 60;
  return (dayIdx % 60 + 60) % 60;
}
