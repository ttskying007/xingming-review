/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Shared Constants Module — 全局共享常量
 * 消除跨文件的重复定义，所有引擎层文件应从此处导入。
 *
 * B640/B716 单源收口计划（B744 后六面全毕，各面守门测试在案）：
 * ① TIANGAN/BRANCHES 干支基础 ② CLASH_MAP 六冲（B737）③ LIU_HE 六合（B737）
 * ④ LIU_HAI 六害（B739）⑤ LIU_PO 六破（B743）⑥ SANXING_GROUPS+ZIXING_BRANCHES
 * 三刑组+自刑（B742）⑦ CHANGSHENG_START 长生起点含方向（B741）。
 * 收口原则：bazi 系内同名同值表收敛至此单源；跨系同名异义表不收口（B628 分野）；
 * 局部定义禁绝由 b737/b739/b741/b742/b743 源码级守门测试固化。
 */

// 天干数组
export const TIANGAN = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];

// 地支数组
export const BRANCHES = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

// 地支六冲关系
export const CLASH_MAP: Record<string, string> = {
  "子": "午", "丑": "未", "寅": "申", "卯": "酉", "辰": "戌", "巳": "亥",
  "午": "子", "未": "丑", "申": "寅", "酉": "卯", "戌": "辰", "亥": "巳"
};

// 地支六合关系（B737 新增：LIU_HE 单源收口，B717 逐位一致证后收敛；B640/B716 延伸）
export const LIU_HE: Record<string, string> = {
  "子": "丑", "丑": "子", "寅": "亥", "亥": "寅",
  "卯": "戌", "戌": "卯", "辰": "酉", "酉": "辰",
  "巳": "申", "申": "巳", "午": "未", "未": "午"
};

// 地支六害关系（B739 新增：LIU_HAI 单源收口，B723 逐位一致证后收敛；B640/B716 延伸）
export const LIU_HAI: Record<string, string> = {
  "子": "未", "未": "子", "丑": "午", "午": "丑",
  "寅": "巳", "巳": "寅", "卯": "辰", "辰": "卯",
  "申": "亥", "亥": "申", "酉": "戌", "戌": "酉"
};

// 五行长生起点表（B741 新增：单源收口，B720 逐位一致证后收敛；B640/B716 延伸）
// 甲长生在亥（顺行）、乙在午（逆行）……阳顺阴逆；通行口径《渊海子平》五行长生诀
export const CHANGSHENG_START: Record<string, { startZhi: string; direction: number }> = {
  "甲": { startZhi: "亥", direction: 1 },
  "丙": { startZhi: "寅", direction: 1 },
  "戊": { startZhi: "寅", direction: 1 },
  "庚": { startZhi: "巳", direction: 1 },
  "壬": { startZhi: "申", direction: 1 },
  "乙": { startZhi: "午", direction: -1 },
  "丁": { startZhi: "酉", direction: -1 },
  "己": { startZhi: "酉", direction: -1 },
  "辛": { startZhi: "子", direction: -1 },
  "癸": { startZhi: "卯", direction: -1 }
};

// 三刑组表（B742 新增：单源收口，B723 两处同构证后收敛；B640/B716 延伸）
// 寅巳申无恩之刑/丑戌未恃势之刑/子卯无礼之刑；自刑四支：辰午酉亥
export const SANXING_GROUPS: ReadonlyArray<readonly [string, string, string, string]> = [
  ["寅", "巳", "申", "无恩之刑"],
  ["丑", "戌", "未", "恃势之刑"],
  ["子", "卯", "子", "无礼之刑"]
];
export const ZIXING_BRANCHES: readonly string[] = ["辰", "午", "酉", "亥"];

// 地支六破对表（B743 新增：单源收口，B723 逐位一致证后收敛；B640/B716 延伸）
export const LIU_PO: ReadonlyArray<readonly [string, string]> = [
  ["子", "酉"], ["丑", "辰"], ["寅", "亥"],
  ["卯", "午"], ["巳", "申"], ["未", "戌"]
];

// 默认经纬度（杭州）
export const DEFAULT_LONGITUDE = 120.15;
export const DEFAULT_LATITUDE = 30.28;
