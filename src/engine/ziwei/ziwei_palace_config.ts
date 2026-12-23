/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 紫微斗数宫位配置
 * 包含：十二宫名称、五行局对照表、三方四正、对宫关系
 */

import { TIANGAN, BRANCHES as DIZHI } from "../constants.ts";

export { TIANGAN, DIZHI };

// ============================================================================
// 一、十二宫名称（从命宫开始顺时针排列）
// 紫微斗数十二事项宫的固定顺序：
// 命宫 → 兄弟 → 夫妻 → 子女 → 财帛 → 疾厄 → 迁移 → 交友 → 官禄 → 田宅 → 福德 → 父母
// ============================================================================
export const PALACE_NAMES = [
  "命宫",
  "兄弟",
  "夫妻",
  "子女",
  "财帛",
  "疾厄",
  "迁移",
  "交友",
  "官禄",
  "田宅",
  "福德",
  "父母",
] as const;

// 关键事项宫在 PALACE_NAMES 中的索引
export const PALACE_INDEX: Record<string, number> = {
  "命宫": 0,
  "兄弟": 1,
  "夫妻": 2,
  "子女": 3,
  "财帛": 4,
  "疾厄": 5,
  "迁移": 6,
  "交友": 7,
  "官禄": 8,
  "田宅": 9,
  "福德": 10,
  "父母": 11,
};

// ============================================================================
// 二、五行局对照表（由命宫纳音确定局数）
// 纳音五行 → 局数：水2、木3、金4、土5、火6
// ============================================================================
export const WUXING_JU_TABLE: Record<string, number> = {
  "海中金": 4, "炉中火": 6, "大林木": 3, "路旁土": 5, "剑锋金": 4,
  "山头火": 6, "涧下水": 2, "城头土": 5, "白蜡金": 4, "杨柳木": 3,
  "泉中水": 2, "屋上土": 5, "霹雳火": 6, "松柏木": 3, "长流水": 2,
  "砂石金": 4, "山下火": 6, "平地木": 3, "壁上土": 5, "金箔金": 4,
  "覆灯火": 6, "天河水": 2, "大驿土": 5, "钗钏金": 4, "桑柘木": 3,
  "大溪水": 2, "沙中土": 5, "天上火": 6, "石榴木": 3, "大海水": 2,
};

// 局数 → 五行名称
export const JU_WUXING_NAME: Record<number, string> = {
  2: "水二局",
  3: "木三局",
  4: "金四局",
  5: "土五局",
  6: "火六局",
};

// ============================================================================
// 三、三方四正关系
// 三方：本宫 + 顺时针第4宫 + 顺时针第8宫（三合宫）
// 四正：三方 + 对宫（本宫 + 6）
// 三方四正 = {本宫, 本宫+4, 本宫+8, 本宫+6}
// ============================================================================
export const SANFANG: Record<number, number[]> = {
  0: [4, 8],    // 命宫的三合宫：财帛、官禄
  1: [5, 9],    // 兄弟的三合宫：疾厄、田宅
  2: [6, 10],   // 夫妻的三合宫：迁移、福德
  3: [7, 11],   // 子女的三合宫：交友、父母
  4: [8, 0],    // 财帛的三合宫：官禄、命宫
  5: [9, 1],    // 疾厄的三合宫：田宅、兄弟
  6: [10, 2],   // 迁移的三合宫：福德、夫妻
  7: [11, 3],   // 交友的三合宫：父母、子女
  8: [0, 4],    // 官禄的三合宫：命宫、财帛
  9: [1, 5],    // 田宅的三合宫：兄弟、疾厄
  10: [2, 6],   // 福德的三合宫：夫妻、迁移
  11: [3, 7],   // 父母的三合宫：子女、交友
};

// 对宫关系（本宫 + 6，即180度对面的宫位）
export const DUIGONG: Record<number, number> = {
  0: 6,   // 命宫 ↔ 迁移
  1: 7,   // 兄弟 ↔ 交友
  2: 8,   // 夫妻 ↔ 官禄
  3: 9,   // 子女 ↔ 田宅
  4: 10,  // 财帛 ↔ 福德
  5: 11,  // 疾厄 ↔ 父母
  6: 0,   // 迁移 ↔ 命宫
  7: 1,   // 交友 ↔ 兄弟
  8: 2,   // 官禄 ↔ 夫妻
  9: 3,   // 田宅 ↔ 子女
  10: 4,  // 福德 ↔ 财帛
  11: 5,  // 父母 ↔ 疾厄
};

// 获取某宫的三方四正（包含本宫）
export function getSanFangSiZheng(palaceIndex: number): number[] {
  const sanfang = SANFANG[palaceIndex] || [];
  // B3985：对宫缺表 ⇒ 报错（旧写法兜 0：对宫被当成子宫，三方四正整体变形）
  const duigong = DUIGONG[palaceIndex];
  if (duigong === undefined) throw new Error(`对宫定位失败：宫序 ${String(palaceIndex)} 不在对宫表内`);
  return [palaceIndex, ...sanfang, duigong];
}

// 获取某宫的三合宫（不含本宫和对宫）
export function getSanFang(palaceIndex: number): number[] {
  return SANFANG[palaceIndex] || [];
}

// 获取对宫
export function getDuiGong(palaceIndex: number): number {
  return DUIGONG[palaceIndex] ?? palaceIndex;
}

// ============================================================================
// 四、地支属性
// ============================================================================
export interface DizhiProperty {
  branch: string;       // 地支名
  wuxing: string;       // 五行
  yinYang: string;      // 阴阳
  direction: string;    // 方位
  zodiac: string;       // 生肖
}

export const DIZHI_PROPERTIES: DizhiProperty[] = [
  { branch: "子", wuxing: "水", yinYang: "阳", direction: "正北", zodiac: "鼠" },
  { branch: "丑", wuxing: "土", yinYang: "阴", direction: "东北", zodiac: "牛" },
  { branch: "寅", wuxing: "木", yinYang: "阳", direction: "东北", zodiac: "虎" },
  { branch: "卯", wuxing: "木", yinYang: "阴", direction: "正东", zodiac: "兔" },
  { branch: "辰", wuxing: "土", yinYang: "阳", direction: "东南", zodiac: "龙" },
  { branch: "巳", wuxing: "火", yinYang: "阴", direction: "东南", zodiac: "蛇" },
  { branch: "午", wuxing: "火", yinYang: "阳", direction: "正南", zodiac: "马" },
  { branch: "未", wuxing: "土", yinYang: "阴", direction: "西南", zodiac: "羊" },
  { branch: "申", wuxing: "金", yinYang: "阳", direction: "西南", zodiac: "猴" },
  { branch: "酉", wuxing: "金", yinYang: "阴", direction: "正西", zodiac: "鸡" },
  { branch: "戌", wuxing: "土", yinYang: "阳", direction: "西北", zodiac: "狗" },
  { branch: "亥", wuxing: "水", yinYang: "阴", direction: "西北", zodiac: "猪" },
];

// ============================================================================
// 五、五虎遁月表（由年干定月干起点）
// 正月（寅月）的天干：
// 甲己年→丙寅, 乙庚年→戊寅, 丙辛年→庚寅, 丁壬年→壬寅, 戊癸年→甲寅
// 起始天干索引 = ((yearGanIndex % 5) * 2 + 2) % 10
// ============================================================================
export const WUHU_DUN_START: Record<string, number> = {
  "甲": 2,  // 丙
  "己": 2,  // 丙
  "乙": 4,  // 戊
  "庚": 4,  // 戊
  "丙": 6,  // 庚
  "辛": 6,  // 庚
  "丁": 8,  // 壬
  "壬": 8,  // 壬
  "戊": 0,  // 甲
  "癸": 0,  // 甲
};

// 十二时辰名称
export const SHICHEN_NAMES = [
  "子时", "丑时", "寅时", "卯时", "辰时", "巳时",
  "午时", "未时", "申时", "酉时", "戌时", "亥时",
] as const;
