/**
 * 九星飞泊风水引擎
 *
 * 以九星飞泊为核心：
 * 1. 确定年飞星入中宫
 * 2. 九星飞布九宫
 * 3. 各宫星曜吉凶判定
 * 4. 星曜组合分析
 * 5. 坐山/朝向宫位星曜特别评估
 * 6. 流年飞星叠加
 */

import type { FengshuiSchoolPlugin, YangHouseInput, YinHouseInput, SchoolResult } from '../types';
import { NINE_STARS } from '../constants';
import { resolveMoveInYear } from './move_in';

// ===== 九宫方位映射 =====

/** 洛书九宫位序号 → 方位名 */
const PALACE_NAMES: Record<number, string> = {
  1: '北（坎）', 2: '西南（坤）', 3: '东（震）',
  4: '东南（巽）', 5: '中宫', 6: '西北（乾）',
  7: '西（兑）', 8: '东北（艮）', 9: '南（离）',
};

/** 二十四山 → 所属九宫序号 */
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

// ===== 飞星飞布 =====

/** 飞星飞行顺序（中宫→乾→兑→艮→离→坎→坤→震→巽） */
const FLY_PATH = [5, 6, 7, 8, 9, 1, 2, 3, 4];

/** 从某星入中宫，顺飞九宫 */
function flyStars(centerStar: number): Record<number, number> {
  const result: Record<number, number> = {};
  let star = centerStar;
  for (let i = 0; i < 9; i++) {
    result[FLY_PATH[i]] = star;
    star = star >= 9 ? 1 : star + 1;
  }
  return result;
}

/** 年飞星入中宫计算：(11 - (年数各位之和 % 9)) % 9，若为0则取9 */
function yearFlyingStar(year: number): number {
  const digitSum = String(year).split('').reduce((sum, d) => sum + Number(d), 0);
  let center = (11 - (digitSum % 9)) % 9;
  if (center === 0) center = 9;
  return center;
}

// ===== 星曜组合（凶煞） =====

const STAR_COMBOS: Array<{ stars: [number, number]; name: string; desc: string; severity: number }> = [
  { stars: [2, 3], name: '斗牛煞', desc: '二黑三碧同宫，主口舌是非、官讼', severity: 3 },
  { stars: [2, 5], name: '二五交加', desc: '二黑五黄同宫，大凶，主疾病灾祸', severity: 5 },
  { stars: [3, 7], name: '穿心煞', desc: '三碧七赤同宫，主盗贼、口舌', severity: 3 },
  { stars: [5, 7], name: '紫黄毒药', desc: '五黄七赤同宫，主重病', severity: 4 },
  { stars: [2, 7], name: '二七同道', desc: '二黑七赤同宫，主火灾', severity: 3 },
  { stars: [1, 4], name: '一四同宫', desc: '一白四绿同宫，主文昌大利', severity: -3 },
  { stars: [1, 6], name: '一六共宗', desc: '一白六白同宫，主官贵', severity: -2 },
  { stars: [6, 8], name: '六八武发', desc: '六白八白同宫，主武职升迁', severity: -2 },
  { stars: [8, 9], name: '八九相逢', desc: '八白九紫同宫，主喜庆婚嫁', severity: -2 },
];

// ===== 核心分析 =====

interface JiuxingResult {
  yearStar: number;
  yearStarName: string;
  palaceStars: Record<number, number>;
  sittingPalace: number;
  facingPalace: number;
  sittingStar: number;
  facingStar: number;
  combos: Array<{ combo: string; desc: string; palace: string; severity: number }>;
  palaceDetails: Array<{ palace: string; star: number; starName: string; element: string; auspicious: boolean }>;
}

function analyzeJiuxingFeipo(input: YangHouseInput): JiuxingResult {
  const { sitting, facing } = input;
  // B5565：moveInDate 也要生效
  const year = resolveMoveInYear(input, new Date().getFullYear())!;
  const yearStar = yearFlyingStar(year);
  const palaceStars = flyStars(yearStar);

  const sittingPalace = MOUNTAIN_TO_PALACE[sitting] || 5;
  const facingPalace = MOUNTAIN_TO_PALACE[facing] || 5;
  const sittingStar = palaceStars[sittingPalace] || 5;
  const facingStar = palaceStars[facingPalace] || 5;

  // 星曜组合分析
  const combos: Array<{ combo: string; desc: string; palace: string; severity: number }> = [];
  for (const combo of STAR_COMBOS) {
    for (let p = 1; p <= 9; p++) {
      if (p === 5) continue;
      // 检查相邻宫位或同宫（简化：检查该宫是否有组合中的两颗星）
      // 实际上飞泊中每宫只有一颗星，组合需看坐向两宫的关系
      if (
        (palaceStars[sittingPalace] === combo.stars[0] && palaceStars[facingPalace] === combo.stars[1]) ||
        (palaceStars[sittingPalace] === combo.stars[1] && palaceStars[facingPalace] === combo.stars[0])
      ) {
        combos.push({
          combo: combo.name,
          desc: combo.desc,
          palace: '坐向宫',
          severity: combo.severity,
        });
        break;
      }
    }
  }

  // 九宫详情
  const palaceDetails: Array<{ palace: string; star: number; starName: string; element: string; auspicious: boolean }> = [];
  for (let p = 1; p <= 9; p++) {
    const star = palaceStars[p] || 5;
    const starInfo = NINE_STARS[star] || { name: '未知', element: '土', auspicious: false };
    palaceDetails.push({
      palace: PALACE_NAMES[p],
      star,
      starName: starInfo.name,
      element: starInfo.element,
      auspicious: starInfo.auspicious,
    });
  }

  return {
    yearStar,
    yearStarName: NINE_STARS[yearStar]?.name || '未知',
    palaceStars,
    sittingPalace,
    facingPalace,
    sittingStar,
    facingStar,
    combos,
    palaceDetails,
  };
}

// ===== 评分 =====

function scoreJiuxingFeipo(result: JiuxingResult): {
  score: number;
  recommendations: string[];
  auspicious: string[];
  inauspicious: string[];
} {
  const recs: string[] = [];
  const auspicious: string[] = [];
  const inauspicious: string[] = [];
  let s = 55;

  // 坐山宫星曜
  const sittingInfo = NINE_STARS[result.sittingStar] || { name: '未知', auspicious: false };
  if (sittingInfo.auspicious) {
    s += 15;
    auspicious.push(`坐山宫${sittingInfo.name}（吉星）`);
    recs.push(`坐山得${sittingInfo.name}，主丁旺`);
  } else {
    s -= 10;
    inauspicious.push(`坐山宫${sittingInfo.name}（凶星）`);
    recs.push(`坐山得${sittingInfo.name}，需在坐方摆放化煞之物`);
  }

  // 朝向宫星曜
  const facingInfo = NINE_STARS[result.facingStar] || { name: '未知', auspicious: false };
  if (facingInfo.auspicious) {
    s += 15;
    auspicious.push(`朝向宫${facingInfo.name}（吉星）`);
    recs.push(`朝向得${facingInfo.name}，主财旺`);
  } else {
    s -= 10;
    inauspicious.push(`朝向宫${facingInfo.name}（凶星）`);
    recs.push(`朝向得${facingInfo.name}，门前宜设屏风或化煞物`);
  }

  // 星曜组合
  for (const combo of result.combos) {
    if (combo.severity > 0) {
      s -= combo.severity * 3;
      inauspicious.push(combo.combo);
      recs.push(`${combo.combo}：${combo.desc}`);
    } else {
      s -= combo.severity * 3; // severity为负数，减去负数=加分
      auspicious.push(combo.combo);
      recs.push(`${combo.combo}：${combo.desc}`);
    }
  }

  // 吉方统计
  const jiCount = result.palaceDetails.filter(p => p.auspicious).length;
  recs.push(`九宫中吉星占${jiCount}宫，吉方位可善加利用`);

  recs.push(`流年${result.yearStarName}入中宫，全年以此星为主导`);

  return { score: Math.max(0, Math.min(100, s)), recommendations: recs, auspicious, inauspicious };
}

// ===== 插件导出 =====

export const jiuxingfeipoPlugin: FengshuiSchoolPlugin = {
  school: 'jiuxingfeipo',
  name: '九星飞泊',

  analyze(input: YangHouseInput | YinHouseInput): SchoolResult {
    const yangInput = input as YangHouseInput;
    const result = analyzeJiuxingFeipo(yangInput);
    const { score, recommendations, auspicious, inauspicious } = scoreJiuxingFeipo(result);

    return {
      school: 'jiuxingfeipo',
      schoolName: '九星飞泊',
      score,
      details: result as unknown as Record<string, unknown>,
      auspicious,
      inauspicious,
      recommendations,
      passages: [
        '紫白诀·年飞星',
        '飞星赋',
      ],
      sourceVerification: 'inferred',
    };
  },
};
