/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface PalaceTemplate {
  branch: string;       // 子、丑、寅、卯等
  chineseZodiac: string;// 十二生肖
  direction: string;    // 地盘指向
  traditionalRuler: string; // 地盘宫主星 (如 子丑属土、寅亥属木、卯戌属火、辰酉属金、巳申属水、午属日、未属月)
  defaultSign: string;  // 对应黄道星座
}

export const PALACE_CONFIG: Record<string, PalaceTemplate> = {
  "子": { branch: "子", chineseZodiac: "鼠", direction: "正北", traditionalRuler: "土星", defaultSign: "宝瓶座" },
  "丑": { branch: "丑", chineseZodiac: "牛", direction: "东北北", traditionalRuler: "土星", defaultSign: "摩羯座" },
  "寅": { branch: "寅", chineseZodiac: "虎", direction: "东北东", traditionalRuler: "木星", defaultSign: "人马座" },
  "卯": { branch: "卯", chineseZodiac: "兔", direction: "正东", traditionalRuler: "火星", defaultSign: "天蝎座" },
  "辰": { branch: "辰", chineseZodiac: "龙", direction: "东南东", traditionalRuler: "金星", defaultSign: "天秤座" },
  "巳": { branch: "巳", chineseZodiac: "蛇", direction: "东南南", traditionalRuler: "水星", defaultSign: "双子座" },
  "午": { branch: "午", chineseZodiac: "马", direction: "正南", traditionalRuler: "太阳", defaultSign: "狮子座" },
  "未": { branch: "未", chineseZodiac: "羊", direction: "西南南", traditionalRuler: "太阴", defaultSign: "巨蟹座" },
  "申": { branch: "申", chineseZodiac: "猴", direction: "西南西", traditionalRuler: "水星", defaultSign: "处女座" },
  "酉": { branch: "酉", chineseZodiac: "鸡", direction: "正西", traditionalRuler: "金星", defaultSign: "金牛座" },
  "戌": { branch: "戌", chineseZodiac: "狗", direction: "西北西", traditionalRuler: "火星", defaultSign: "白羊座" },
  "亥": { branch: "亥", chineseZodiac: "猪", direction: "西北北", traditionalRuler: "木星", defaultSign: "双鱼座" }
};

// 十二宫名称标准循序（逆时针或顺时针）
// 命宫 -> 财帛 -> 兄弟 -> 田宅 -> 男女 -> 奴仆 -> 夫妻 -> 疾厄 -> 迁移 -> 官禄 -> 福德 -> 相貌
export const PALACE_NAMES = [
  "命宫",
  "财帛",
  "兄弟",
  "田宅",
  "男女",
  "奴仆",
  "夫妻",
  "疾厄",
  "迁移",
  "官禄",
  "福德",
  "相貌"
];
