/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 奇门遁甲参数常量表
 * 包含节气局数映射、九星、八门、八神、三奇六仪等基础数据
 */

// ============ 九宫相关 ============

/** 九宫名称（按洛书数序：坎1、坤2、震3、巽4、中5、乾6、兑7、艮8、离9） */
export const NINE_PALACES = [
  "坎一宫", "坤二宫", "震三宫", "巽四宫",
  "中五宫", "乾六宫", "兑七宫", "艮八宫", "离九宫"
];

/** 九宫对应地支 */
export const PALACE_DIZHI: Record<string, string[]> = {
  "坎一宫": ["子"],
  "坤二宫": ["未", "申"],
  "震三宫": ["卯"],
  "巽四宫": ["辰", "巳"],
  "中五宫": [],
  "乾六宫": ["戌", "亥"],
  "兑七宫": ["酉"],
  "艮八宫": ["丑", "寅"],
  "离九宫": ["午"],
};

/** 洛书九宫数序（排布顺序，跳过中五宫） */
export const LUOSHU_ORDER = [0, 7, 2, 5, 8, 3, 6, 1, 4]; // 宫索引：坎坤震巽(跳过)乾兑艮离
// 实际使用: 1坎->8艮->3震->4巽->9离->2坤->7兑->6乾 (顺排)
// 对应索引: [0, 7, 2, 3, 8, 1, 6, 5] 跳过4(中五宫)

/** 阳遁顺排九宫序（不含中五宫） */
export const YANG_ORDER = [0, 7, 2, 3, 8, 1, 6, 5]; // 坎→艮→震→巽→离→坤→兑→乾

/** 阴遁逆排九宫序（不含中五宫） */
export const YIN_ORDER = [5, 6, 1, 8, 3, 2, 7, 0]; // 乾→兑→坤→离→巽→震→艮→坎

// ============ 三奇六仪 ============

/** 三奇六仪（戊己庚辛壬癸丁丙乙）— 按此顺序排布 */
export const THREE_WONDERS_SIX_INSTRUMENTS = [
  "戊", "己", "庚", "辛", "壬", "癸", "丁", "丙", "乙"
];

/** 三奇（乙丙丁）— 吉 */
export const THREE_WONDERS = ["乙", "丙", "丁"];

/** 六仪（戊己庚辛壬癸） */
export const SIX_INSTRUMENTS = ["戊", "己", "庚", "辛", "壬", "癸"];

// ============ 九星 ============

/** 九星名称 */
export const NINE_STARS = [
  "天蓬", "天芮", "天冲", "天辅",
  "天禽", "天心", "天柱", "天任", "天英"
];

/** 九星原始宫位（按洛书数序，索引对应九星在NINE_STARS中的位置） */
// 天蓬-坎1，天芮-坤2，天冲-震3，天辅-巽4，天禽-中5，天心-乾6，天柱-兑7，天任-艮8，天英-离9
export const NINE_STARS_BASE_PALACE = [0, 1, 2, 3, 4, 5, 6, 7, 8];

/** 九星吉凶 */
export const STAR_LUCK: Record<string, "吉" | "凶" | "平"> = {
  "天蓬": "凶",
  "天芮": "凶",
  "天冲": "吉",
  "天辅": "吉",
  "天禽": "平",
  "天心": "吉",
  "天柱": "凶",
  "天任": "吉",
  "天英": "凶",
};

// ============ 八门 ============

/** 八门名称 */
export const EIGHT_DOORS = [
  "休门", "死门", "伤门", "杜门",
  "中", "开门", "惊门", "生门", "景门"
];

/** 八门原始宫位（不含中门） */
// 休-坎1，死-坤2，伤-震3，杜-巽4，(中5)，开-乾6，惊-兑7，生-艮8，景-离9
export const EIGHT_DOORS_BASE_PALACE = [0, 1, 2, 3, -1, 5, 6, 7, 8];

/** 八门吉凶 */
export const DOOR_LUCK: Record<string, "吉" | "凶" | "平"> = {
  "休门": "吉",
  "生门": "吉",
  "伤门": "凶",
  "杜门": "平",
  "景门": "平",
  "死门": "凶",
  "惊门": "凶",
  "开门": "吉",
};

// ============ 八神 ============

/** 八神名称 */
export const EIGHT_GODS = [
  "值符", "腾蛇", "太阴", "六合",
  "白虎", "玄武", "九地", "九天"
];

/** 八神吉凶 */
export const GOD_LUCK: Record<string, "吉" | "凶" | "平"> = {
  "值符": "吉",
  "腾蛇": "凶",
  "太阴": "吉",
  "六合": "吉",
  "白虎": "凶",
  "玄武": "凶",
  "九地": "平",
  "九天": "吉",
};

// ============ 旬首 ============

/** 六甲旬首：甲子戊、甲戌己、甲申庚、甲午辛、甲辰壬、甲寅癸 */
export const XUNSHOU = [
  { jia: "甲子", qi: "戊", dizhi: "子" },
  { jia: "甲戌", qi: "己", dizhi: "戌" },
  { jia: "甲申", qi: "庚", dizhi: "申" },
  { jia: "甲午", qi: "辛", dizhi: "午" },
  { jia: "甲辰", qi: "壬", dizhi: "辰" },
  { jia: "甲寅", qi: "癸", dizhi: "寅" },
];

// ============ 节气与局数映射 ============

/**
 * 节气→局数映射
 * 每个节气15天分三元（上元、中元、下元），对应不同局数
 * 阳遁：冬至→夏至（冬至一阳生）
 * 阴遁：夏至→冬至（夏至一阴生）
 */
export interface SolarTermJu {
  shangYuan: number;  // 上元局数
  zhongYuan: number;  // 中元局数
  xiaYuan: number;    // 下元局数
}

/** 阳遁节气局数（冬至后到夏至前） */
export const YANG_DUN_JU: Record<string, SolarTermJu> = {
  "冬至": { shangYuan: 1, zhongYuan: 7, xiaYuan: 4 },
  "小寒": { shangYuan: 2, zhongYuan: 8, xiaYuan: 5 },
  "大寒": { shangYuan: 3, zhongYuan: 9, xiaYuan: 6 },
  "立春": { shangYuan: 8, zhongYuan: 5, xiaYuan: 2 },
  "雨水": { shangYuan: 9, zhongYuan: 6, xiaYuan: 3 },
  "惊蛰": { shangYuan: 1, zhongYuan: 7, xiaYuan: 4 },
  "春分": { shangYuan: 3, zhongYuan: 9, xiaYuan: 6 },
  "清明": { shangYuan: 4, zhongYuan: 1, xiaYuan: 7 },
  "谷雨": { shangYuan: 5, zhongYuan: 2, xiaYuan: 8 },
  "立夏": { shangYuan: 4, zhongYuan: 1, xiaYuan: 7 },
  "小满": { shangYuan: 5, zhongYuan: 2, xiaYuan: 8 },
  "芒种": { shangYuan: 6, zhongYuan: 3, xiaYuan: 9 },
};

/** 阴遁节气局数（夏至后到冬至前） */
export const YIN_DUN_JU: Record<string, SolarTermJu> = {
  "夏至": { shangYuan: 9, zhongYuan: 3, xiaYuan: 6 },
  "小暑": { shangYuan: 8, zhongYuan: 2, xiaYuan: 5 },
  "大暑": { shangYuan: 7, zhongYuan: 1, xiaYuan: 4 },
  "立秋": { shangYuan: 2, zhongYuan: 5, xiaYuan: 8 },
  "处暑": { shangYuan: 1, zhongYuan: 4, xiaYuan: 7 },
  "白露": { shangYuan: 9, zhongYuan: 3, xiaYuan: 6 },
  "秋分": { shangYuan: 7, zhongYuan: 1, xiaYuan: 4 },
  "寒露": { shangYuan: 6, zhongYuan: 9, xiaYuan: 3 },
  "霜降": { shangYuan: 5, zhongYuan: 8, xiaYuan: 2 },
  "立冬": { shangYuan: 6, zhongYuan: 9, xiaYuan: 3 },
  "小雪": { shangYuan: 5, zhongYuan: 8, xiaYuan: 2 },
  "大雪": { shangYuan: 4, zhongYuan: 7, xiaYuan: 1 },
};

// ============ 天干地支工具 ============

/** 十天干 */
export const TIANGAN = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];

/** 十二地支 */
export const DIZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

/** 六十甲子 */
export const SIXTY_JIAZI: string[] = (() => {
  const result: string[] = [];
  for (let i = 0; i < 60; i++) {
    result.push(TIANGAN[i % 10] + DIZHI[i % 12]);
  }
  return result;
})();

/** 地支→旬首索引映射 */
export const DIZHI_TO_XUNSHOU: Record<string, number> = {
  "子": 0, "丑": 5, "寅": 5, "卯": 4, "辰": 4, "巳": 3,
  "午": 3, "未": 2, "申": 2, "酉": 1, "戌": 1, "亥": 0,
};

/**
 * 根据日干支查找所属旬首
 * @param dayGanZhi 日干支（如"甲子"）
 * @returns 旬首信息
 */
export function findXunShou(dayGanZhi: string): { jia: string; qi: string; dizhi: string; index: number } {
  const idx = SIXTY_JIAZI.indexOf(dayGanZhi);
  if (idx === -1) return { ...XUNSHOU[0], index: 0 };
  
  // 找旬首：往前找到甲X日
  let xunIdx = idx;
  while (xunIdx >= 0 && SIXTY_JIAZI[xunIdx][0] !== "甲") {
    xunIdx--;
  }
  if (xunIdx < 0) xunIdx = 0;
  
  const jiaGanZhi = SIXTY_JIAZI[xunIdx];
  const xunshouIdx = DIZHI_TO_XUNSHOU[jiaGanZhi[1]] ?? 0;
  return { ...XUNSHOU[xunshouIdx], index: xunshouIdx };
}

/**
 * 判断节气属于阳遁还是阴遁
 */
export function isYangDun(solarTerm: string): boolean {
  return solarTerm in YANG_DUN_JU;
}

/**
 * 获取节气对应的局数表
 */
/**
 * 节气 → 局数（阳遁/阴遁两表合并查）。
 *
 * @unwired 已知未接线（B4848）：起局主链在 `qimen_engine` 内直接查两张表并同时拿到阳遁/阴遁标记；本函数丢掉该标记，故未采用。
 */
export function getSolarTermJu(solarTerm: string): SolarTermJu | null {
  return YANG_DUN_JU[solarTerm] ?? YIN_DUN_JU[solarTerm] ?? null;
}
