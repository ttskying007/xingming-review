/**
 * 流年飞星叠加引擎
 *
 * 核心功能：
 * 1. 流年飞星盘与宅命盘叠加：将年飞星九宫分布与玄空宅命盘叠加分析
 * 2. 收山出煞：旺星收到坐山为吉、煞星出到朝向为吉的判定
 * 3. 同宫杀完整系统：8种同宫杀的完整判定
 * 4. 流年衰死重临：衰星(2黑)/死星(5黄)在流年重临某宫的判定
 * 5. 旺星到向：当运旺星(当前九运=9紫)在流年飞到向首的吉判定
 */

import type { LiunianFeixingResult, FlyingStarChart } from '../types';
import {
  NINE_STARS,
  FANGSHA_COMBOS,
  PERIOD_YEARS,
} from '../constants';
import { calcYearFlyingStar } from './liunian_data';

// ===== 内部常量 =====

/** 飞星飞行顺序（中→乾→兑→艮→离→坎→坤→震→巽） */
const FLY_PATH = [5, 6, 7, 8, 9, 1, 2, 3, 4];

/** 九宫 → 方位名 */
const PALACE_NAMES: Record<number, string> = {
  1: '北（坎）', 2: '西南（坤）', 3: '东（震）',
  4: '东南（巽）', 5: '中宫', 6: '西北（乾）',
  7: '西（兑）', 8: '东北（艮）', 9: '南（离）',
};

/** 24山 → 九宫序号 */
const MOUNTAIN_TO_PALACE: Record<string, number> = {
  '壬': 1, '子': 1, '癸': 1,
  '丑': 8, '艮': 8, '寅': 8,
  '甲': 3, '卯': 3, '乙': 3,
  '辰': 4, '巽': 4, '巳': 4,
  '丙': 9, '午': 9, '丁': 9,
  '未': 2, '坤': 2, '申': 2,
  '庚': 7, '酉': 7, '辛': 7,
  '戌': 6, '乾': 6, '亥': 6,
};

/** 九宫 → 宫位坐标 [row, col]（对应3×3数组） */
const PALACE_POS: Record<number, [number, number]> = {
  6: [0, 0], 7: [0, 1], 8: [0, 2],
  9: [1, 0], 5: [1, 1], 1: [1, 2],
  2: [2, 0], 3: [2, 1], 4: [2, 2],
};

// ===== 辅助函数 =====

/** 从入中星飞布九宫 */
function flyStarsFromCenter(centerStar: number): Record<number, number> {
  const result: Record<number, number> = {};
  let star = centerStar;
  for (let i = 0; i < 9; i++) {
    result[FLY_PATH[i]] = star;
    star = star >= 9 ? 1 : star + 1;
  }
  return result;
}

/** 确定当前元运 */
function getCurrentPeriod(year: number): number {
  for (let p = 9; p >= 1; p--) {
    const range = PERIOD_YEARS[p];
    if (range && year >= range[0] && year <= range[1]) return p;
  }
  return 9;
}

/** 星曜组合名 */
function getStarComboName(star1: number, star2: number): string {
  const combo = FANGSHA_COMBOS.find(
    c => (c.stars[0] === star1 && c.stars[1] === star2) ||
         (c.stars[0] === star2 && c.stars[1] === star1)
  );
  return combo?.name || '';
}

/** 判定星曜吉凶（考虑元运旺衰） */
function starJiXiong(star: number, period: number): string {
  const starInfo = NINE_STARS[star];
  /**
   * B5087 —— 星号不在表里时**不许给「凶」**（旧写 `return '凶'`）。
   * “保守默认”也是结论：用户会把它当成“今年这颗星是凶星”（B3900 同族）。
   * 返回「未判定」——调用方与面板都按未知处理。
   */
  if (!starInfo) return '未判定';

  // 当运旺星
  if (star === period) return '旺（当运大吉）';
  // 生气星（下一运旺星）
  const nextStar = (period % 9) + 1;
  if (star === nextStar) return '生气（次吉）';
  // 退气星
  const prevStar = ((period - 2 + 9) % 9) + 1;
  if (star === prevStar) return '退气（小凶）';
  // 衰死星
  if (star === 2) return '衰（病符，凶）';
  if (star === 5) return '死（灾煞，大凶）';

  return starInfo.auspicious ? '吉' : '凶';
}

// ===== 主函数 =====

/**
 * 流年飞星叠加分析
 *
 * @param natalChart 宅命盘（玄空飞星盘）
 * @param yearFlyingStar 流年飞星入中数字（如不传则自动计算）
 * @param sittingMountain 坐山（24山之一）
 * @param facingMountain 朝向（24山之一）
 * @param year 公历年份（可选）
 * @returns 流年飞星叠加分析结果
 */
export function analyzeLiunianFeixing(
  natalChart: FlyingStarChart | null,
  yearFlyingStar?: number,
  sittingMountain?: string,
  facingMountain?: string,
  year?: number,
): LiunianFeixingResult {
  const actualYear = year || new Date().getFullYear();
  const centerStar = yearFlyingStar || calcYearFlyingStar(actualYear);
  const period = getCurrentPeriod(actualYear);
  const yearPalaceStars = flyStarsFromCenter(centerStar);

  // ========== 1. 九宫叠加分析 ==========
  const yearPalaces: LiunianFeixingResult['yearPalaces'] = [];

  for (let p = 1; p <= 9; p++) {
    if (p === 5) continue;

    const yStar = yearPalaceStars[p] || centerStar;

    // 从宅命盘提取山星/向星
    let mountainStar = 5;
    let facingStar = 5;

    if (natalChart?.palaces) {
      const pos = PALACE_POS[p];
      if (pos) {
        const [r, c] = pos;
        mountainStar = natalChart.mountainStars?.[r]?.[c] ?? 5;
        facingStar = natalChart.facingStars?.[r]?.[c] ?? 5;
      }
    }

    // 流年星与山星组合名
    const comboName = getStarComboName(yStar, mountainStar) || getStarComboName(yStar, facingStar) || '';

    // 吉凶判定
    const jiXiong = starJiXiong(yStar, period);

    yearPalaces.push({
      palace: p,
      yearStar: yStar,
      mountainStar,
      facingStar,
      combo: comboName || `${NINE_STARS[yStar]?.name || yStar}临${PALACE_NAMES[p] || ''}`,
      ji_xiong: jiXiong,
    });
  }

  // ========== 2. 收山出煞 ==========
  let shanOk = false;
  let xiangOk = false;

  if (sittingMountain && facingMountain) {
    const sittingPalace = MOUNTAIN_TO_PALACE[sittingMountain] || 5;
    const facingPalace = MOUNTAIN_TO_PALACE[facingMountain] || 5;

    const sittingYearStar = yearPalaceStars[sittingPalace] || centerStar;
    const facingYearStar = yearPalaceStars[facingPalace] || centerStar;

    // 收山：旺星(当运星)到坐山为吉
    shanOk = sittingYearStar === period;

    // 出煞：煞星(2/5)到朝向为凶（煞出到向不理想）
    // 但传统说法"煞出到朝向"在某些情况下是泄煞为吉
    // 这里采用：旺星到朝向=吉，煞星到朝向=凶
    xiangOk = facingYearStar === period || (NINE_STARS[facingYearStar]?.auspicious ?? false);
  }

  const shouShanChuSha = {
    shanOk,
    xiangOk,
    description: shanOk && xiangOk
      ? '收山出煞皆佳：旺星到坐山，吉星到朝向，流年大利'
      : shanOk
        ? '收山佳：旺星到坐山主丁旺，但朝向未得旺星，财运稍弱'
        : xiangOk
          ? '出煞佳：吉星到朝向主财运亨通，但坐山未得旺星，丁口稍弱'
          : '收山出煞皆不佳：流年旺星既未到坐山也未到朝向，运势平淡',
  };

  // ========== 3. 衰死重临 ==========
  const shuaiChongLin: LiunianFeixingResult['shuaiChongLin'] = [];

  if (natalChart) {
    for (let p = 1; p <= 9; p++) {
      if (p === 5) continue;
      const pos = PALACE_POS[p];
      if (!pos) continue;
      const [r, c] = pos;

      const yearStar = yearPalaceStars[p] || centerStar;
      const natalMountain = natalChart.mountainStars?.[r]?.[c] ?? 5;
      const natalFacing = natalChart.facingStars?.[r]?.[c] ?? 5;

      // 衰星(2黑)或死星(5黄)在流年重临某宫（本命宫已有衰死星+流年又逢）
      if ((yearStar === 2 && (natalMountain === 2 || natalFacing === 2)) ||
          (yearStar === 5 && (natalMountain === 5 || natalFacing === 5))) {
        shuaiChongLin.push({
          palace: p,
          star: yearStar,
          description: `${yearStar === 2 ? '二黑病符' : '五黄灾煞'}重临${PALACE_NAMES[p]}，本命盘已有衰死星，流年再逢，凶上加凶`,
        });
      }
    }
  }

  // ========== 4. 旺星到向 ==========
  let wangXingDaoXiang = { isActive: false, description: '' };

  if (facingMountain) {
    const facingPalace = MOUNTAIN_TO_PALACE[facingMountain] || 5;
    const facingYearStar = yearPalaceStars[facingPalace] || centerStar;
    const currentPeriod = getCurrentPeriod(actualYear);

    if (facingYearStar === currentPeriod) {
      wangXingDaoXiang = {
        isActive: true,
        description: `${currentPeriod}运旺星（${NINE_STARS[currentPeriod]?.name}）流年飞到向首${facingMountain}方，大利财运，宜开门纳气`,
      };
    } else if (facingYearStar === ((currentPeriod % 9) + 1)) {
      wangXingDaoXiang = {
        isActive: true,
        description: `生气星（${NINE_STARS[facingYearStar]?.name}）流年飞到向首${facingMountain}方，次吉，财运有进`,
      };
    } else {
      wangXingDaoXiang = {
        isActive: false,
        description: `流年旺星未到向首${facingMountain}方，财运平平`,
      };
    }
  }

  // ========== 5. 同宫杀完整系统 ==========
  const tongGongSha: LiunianFeixingResult['tongGongSha'] = [];

  if (natalChart) {
    for (let p = 1; p <= 9; p++) {
      if (p === 5) continue;
      const pos = PALACE_POS[p];
      if (!pos) continue;
      const [r, c] = pos;

      const yearStar = yearPalaceStars[p] || centerStar;
      const natalMountain = natalChart.mountainStars?.[r]?.[c] ?? 5;
      const natalFacing = natalChart.facingStars?.[r]?.[c] ?? 5;
      const natalPeriod = natalChart.periodStars?.[r]?.[c] ?? 5;

      // 检测流年星与宅命盘各星的同宫杀
      const checkPairs: [number, number][] = [
        [yearStar, natalMountain],
        [yearStar, natalFacing],
        [yearStar, natalPeriod],
      ];

      for (const [s1, s2] of checkPairs) {
        for (const combo of FANGSHA_COMBOS) {
          if ((combo.stars[0] === s1 && combo.stars[1] === s2) ||
              (combo.stars[0] === s2 && combo.stars[1] === s1)) {
            // 避免重复添加
            const exists = tongGongSha.some(t => t.name === combo.name && t.palace === p);
            if (!exists) {
              tongGongSha.push({
                name: combo.name,
                palace: p,
                severity: combo.severity,
                description: `${combo.name}（${NINE_STARS[s1]?.name}+${NINE_STARS[s2]?.name}）在${PALACE_NAMES[p]}，${combo.description}`,
              });
            }
          }
        }
      }

      // 额外检测本命盘自身同宫杀（山星+向星）
      for (const combo of FANGSHA_COMBOS) {
        if ((combo.stars[0] === natalMountain && combo.stars[1] === natalFacing) ||
            (combo.stars[0] === natalFacing && combo.stars[1] === natalMountain)) {
          const exists = tongGongSha.some(t => t.name === combo.name && t.palace === p);
          if (!exists) {
            tongGongSha.push({
              name: combo.name + '（本命）',
              palace: p,
              severity: combo.severity,
              description: `本命盘${combo.name}（${NINE_STARS[natalMountain]?.name}+${NINE_STARS[natalFacing]?.name}）在${PALACE_NAMES[p]}，${combo.description}`,
            });
          }
        }
      }
    }
  }

  // ========== 6. 曜杀检测 ==========
  // 天曜杀：流年星与向星同宫（年星=向星）
  // 地曜杀：流年星与山星同宫（年星=山星）
  // 正曜杀：流年星、山星、向星三者同宫
  if (natalChart) {
    for (let p = 1; p <= 9; p++) {
      if (p === 5) continue;
      const pos = PALACE_POS[p];
      if (!pos) continue;
      const [r, c] = pos;

      const yearStar = yearPalaceStars[p] || centerStar;
      const natalMountain = natalChart.mountainStars?.[r]?.[c] ?? 5;
      const natalFacing = natalChart.facingStars?.[r]?.[c] ?? 5;

      // 正曜杀：三者同宫（最高优先级）
      if (yearStar === natalMountain && yearStar === natalFacing) {
        tongGongSha.push({
          name: '正曜杀',
          palace: p,
          severity: 5,
          description: `正曜杀：流年星${NINE_STARS[yearStar]?.name}与山星、向星三者同宫于${PALACE_NAMES[p]}，极凶`,
        });
      } else {
        // 天曜杀：年星=向星
        if (yearStar === natalFacing) {
          tongGongSha.push({
            name: '天曜杀',
            palace: p,
            severity: 4,
            description: `天曜杀：流年星${NINE_STARS[yearStar]?.name}与向星同宫于${PALACE_NAMES[p]}，主破财凶`,
          });
        }
        // 地曜杀：年星=山星
        if (yearStar === natalMountain) {
          tongGongSha.push({
            name: '地曜杀',
            palace: p,
            severity: 4,
            description: `地曜杀：流年星${NINE_STARS[yearStar]?.name}与山星同宫于${PALACE_NAMES[p]}，主伤丁凶`,
          });
        }
      }
    }
  }

  return {
    yearPalaces,
    shouShanChuSha,
    shuaiChongLin,
    wangXingDaoXiang,
    tongGongSha,
  };
}

/**
 * 从公历年份自动推算流年飞星叠加
 */
export function analyzeLiunianFeixingByYear(
  year: number,
  natalChart: FlyingStarChart | null,
  sittingMountain?: string,
  facingMountain?: string,
): LiunianFeixingResult {
  const yearStar = calcYearFlyingStar(year);
  return analyzeLiunianFeixing(natalChart, yearStar, sittingMountain, facingMountain, year);
}
