/**
 * 月飞星引擎
 *
 * 计算月飞星入中宫、飞布九宫，以及月杀（暗建杀、剑锋杀）的推算。
 *
 * 规则：
 * - 子午卯酉年正月起八白
 * - 辰戌丑未年正月起五黄
 * - 寅申巳亥年正月起二黑
 * - 月星逐月**逆数**（B563 正锚：《玉匣记》歌诀「逆寻月份顺宫流」+
 *   显式例证「未年正月五黄入中，二月则用四绿入中」；旧递增实现废弃）
 */

import type { MonthlyShaResult } from '../types';

// ===== 地支分组 =====

/** 年支三组：0=子午卯酉（起八白），1=辰戌丑未（起五黄），2=寅申巳亥（起二黑） */
const YEAR_BRANCH_GROUPS: Record<string, number> = {
  '子': 0, '午': 0, '卯': 0, '酉': 0,
  '辰': 1, '戌': 1, '丑': 1, '未': 1,
  '寅': 2, '申': 2, '巳': 2, '亥': 2,
};

/** 正月基础星：组0=8白，组1=5黄，组2=2黑 */
const BASE_STARS = [8, 5, 2];

/** 洛书九宫飞星轨迹（从5中宫起，顺飞顺序）：5→6→7→8→9→1→2→3→4 */
const LUOSHU_FLIGHT_ORDER = [5, 6, 7, 8, 9, 1, 2, 3, 4];

/** 洛书九宫位置映射：
 *  index: 0=东南(巽), 1=南(离), 2=西南(坤),
 *         3=东(震),    4=中宫,   5=西(兑),
 *         6=东北(艮), 7=北(坎), 8=西北(乾)
 */
const PALACE_NAMES = ['巽宫(东南)', '离宫(南)', '坤宫(西南)', '震宫(东)', '中宫', '兑宫(西)', '艮宫(东北)', '坎宫(北)', '乾宫(西北)'];

/** 洛书元旦盘（九宫原始星数） */
const LUOSHU_BASE = [4, 9, 2, 3, 5, 7, 8, 1, 6];

// ===== 飞星吉凶定义 =====

/** 九星吉凶属性 */
const STAR_JIXIONG: Record<number, string> = {
  1: '一白贪狼——生气（吉）',
  2: '二黑巨门——病符（凶）',
  3: '三碧禄存——是非（凶）',
  4: '四绿文曲——文昌（吉）',
  5: '五黄廉贞——灾煞（大凶）',
  6: '六白武曲——偏财（吉）',
  7: '七赤破军——破败（凶）',
  8: '八白左辅——正财（大吉）',
  9: '九紫右弼——喜庆（吉）',
};

// ===== 辅助函数 =====

/**
 * 获取年支所属分组
 * @param yearBranch 年地支（子丑寅卯辰巳午未申酉戌亥）
 * @returns 分组索引 0/1/2
 */
export function getYearGroup(yearBranch: string): number {
  const group = YEAR_BRANCH_GROUPS[yearBranch];
  if (group === undefined) {
    throw new Error(`未知年支: ${yearBranch}，需为十二地支之一`);
  }
  return group;
}

/**
 * 将 1-9 数字规范化到 1-9 范围（飞星不用 0）
 */
function normalizeStar(n: number): number {
  const result = ((n - 1) % 9) + 1;
  return result <= 0 ? result + 9 : result;
}

// ===== 核心函数 =====

/**
 * 计算月飞星入中宫星数
 *
 * @param yearBranch 年地支
 * @param month 农历月份（1-12）
 * @returns 中宫飞星数（1-9）
 *
 * @example
 * getMonthFlyingStar('子', 1) // 8 (子年正月起八白)
 * getMonthFlyingStar('子', 2) // 7 (二月七赤，逐月逆数)
 * getMonthFlyingStar('未', 2) // 4 (未年正月五黄、二月四绿)
 */
export function getMonthFlyingStar(yearBranch: string, month: number): number {
  const yearGroup = getYearGroup(yearBranch);
  const baseStar = BASE_STARS[yearGroup];
  // 逐月逆数（每月递减1）：歌诀「逆寻月份顺宫流」
  return normalizeStar(baseStar - (month - 1));
}

/**
 * 月飞星飞布九宫（洛书轨迹顺飞）
 *
 * @param monthCenterStar 月飞中宫星数
 * @returns 九宫飞星数组（9个元素，按洛书轨迹排列）
 *
 * 洛书轨迹：中宫→乾→兑→艮→离→坎→坤→震→巽（顺飞）
 * 返回顺序：巽(0) 离(1) 坤(2) 震(3) 中(4) 兑(5) 艮(6) 坎(7) 乾(8)
 */
export function flyMonthStars(monthCenterStar: number): number[] {
  const stars: number[] = new Array(9);

  // 飞星顺序（宫位索引）：中(4) → 乾(8) → 兑(5) → 艮(6) → 离(1) → 坎(7) → 坤(2) → 震(3) → 巽(0)
  const flightPath = [4, 8, 5, 6, 1, 7, 2, 3, 0];

  for (let i = 0; i < 9; i++) {
    const palaceIndex = flightPath[i];
    stars[palaceIndex] = normalizeStar(monthCenterStar + i);
  }

  return stars;
}

/**
 * 获取九宫名称
 */
/**
 * 紫白飞星宫名。
 *
 * B3936：原名 `getPalaceName`，与 `shop_layout_engine.shopPalaceName`（**门店九宫名**）同名不同表 ⇒ 改名。
 */
export function yuefeixingPalaceName(palaceIndex: number): string {
  return PALACE_NAMES[palaceIndex] ?? `未知宫(${palaceIndex})`;
}

/**
 * 获取星吉凶描述
 */
export function getStarJiXiong(star: number): string {
  return STAR_JIXIONG[star] ?? `${star}号星（未知）`;
}

// ===== 月杀判定 =====

/**
 * 月杀分析：暗建杀、剑锋杀、月飞星与宅星同宫冲突
 *
 * @param monthFlyingStars 月飞星九宫数组（由 flyMonthStars 生成）
 * @param natalChart 宅命盘（包含山星/向星九宫数组）
 * @returns 月杀分析结果
 *
 * 暗建杀：月建地支所在宫位与五黄同宫
 * 剑锋杀：月飞二黑或五黄落坐山或朝向宫位
 * 月飞星冲突：月飞星与宅命盘山星/向星构成凶组合（如2+5、3+7、5+5等）
 */
export function analyzeMonthlySha(
  monthFlyingStars: number[],
  natalChart: { mountainStars: number[]; facingStars: number[]; sitting?: string; facing?: string },
): MonthlyShaResult {
  // 暗建杀判定：找五黄所在宫位
  const wuhuangPalace = monthFlyingStars.indexOf(5);
  const anjianSha: MonthlyShaResult['anjianSha'] = {
    active: wuhuangPalace >= 0,
    palace: wuhuangPalace >= 0 ? wuhuangPalace : -1,
  };

  // 剑锋杀判定：月飞二黑或五黄落坐山/朝向宫位
  const jianfengSha: MonthlyShaResult['jianfengSha'] = { active: false, palace: -1 };

  // 坐山和朝向宫位索引映射
  const directionToPalace: Record<string, number> = {
    '坎': 7, '壬': 7, '子': 7, '癸': 7,
    '艮': 6, '丑': 6, '寅': 6,
    '震': 3, '甲': 3, '卯': 3, '乙': 3,
    '巽': 0, '辰': 0, '巳': 0,
    '离': 1, '丙': 1, '午': 1, '丁': 1,
    '坤': 2, '未': 2, '申': 2,
    '兑': 5, '庚': 5, '酉': 5, '辛': 5,
    '乾': 8, '戌': 8, '亥': 8,
  };

  const sittingPalace = natalChart.sitting ? (directionToPalace[natalChart.sitting] ?? -1) : -1;
  const facingPalace = natalChart.facing ? (directionToPalace[natalChart.facing] ?? -1) : -1;

  if (sittingPalace >= 0) {
    const sittingStar = monthFlyingStars[sittingPalace];
    if (sittingStar === 2 || sittingStar === 5) {
      jianfengSha.active = true;
      jianfengSha.palace = sittingPalace;
    }
  }
  if (!jianfengSha.active && facingPalace >= 0) {
    const facingStar = monthFlyingStars[facingPalace];
    if (facingStar === 2 || facingStar === 5) {
      jianfengSha.active = true;
      jianfengSha.palace = facingPalace;
    }
  }

  // 月飞星与宅星冲突检测
  // 凶组合：2+5（病+灾）、3+7（是非+破败）、5+5（双五黄）、2+3（病+是非）
  const CONFLICT_COMBOS = new Set(['2,5', '5,2', '3,7', '7,3', '5,5', '2,3', '3,2']);
  const monthStarConflicts: MonthlyShaResult['monthStarConflicts'] = [];

  for (let i = 0; i < 9; i++) {
    const monthStar = monthFlyingStars[i];
    const mountainStar = natalChart.mountainStars[i] ?? 0;
    const facingStar = natalChart.facingStars[i] ?? 0;

    const combo1 = `${monthStar},${mountainStar}`;
    const combo2 = `${monthStar},${facingStar}`;

    const conflictStars: number[] = [];
    if (CONFLICT_COMBOS.has(combo1)) conflictStars.push(mountainStar);
    if (CONFLICT_COMBOS.has(combo2)) conflictStars.push(facingStar);

    if (conflictStars.length > 0) {
      monthStarConflicts.push({ palace: i, stars: [monthStar, ...conflictStars] });
    }
  }

  return { anjianSha, jianfengSha, monthStarConflicts };
}
