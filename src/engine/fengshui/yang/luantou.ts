/**
 * 形势派（峦头/形象/形法）风水引擎
 *
 * 核心算法：
 * 1. 基于输入的建筑形态描述和楼层分析建筑外形五行
 * 2. 基于周边描述的四象关键词匹配分析
 * 3. 根据坐向计算四个方向方位
 * 4. 综合坐向形势评估
 */

import { traceMountainFallback } from './mountain_fallback_trace';
import type { FengshuiSchoolPlugin, YangHouseInput, YinHouseInput, SchoolResult } from '../types';

// ===== 常量 =====

const BUILDING_SHAPES: Record<string, { element: string; luck: string }> = {
  '方': { element: '土', luck: '稳定，利于积蓄' },
  '圆': { element: '金', luck: '圆润，利于财运' },
  '尖': { element: '火', luck: '尖锐，利于名声但易生口舌' },
  '扁': { element: '木', luck: '扁平，利于文昌' },
  '曲': { element: '水', luck: '曲折，利于智慧' },
  '高': { element: '木', luck: '高耸，利于事业但易受风' },
};

const SHAPE_KEYWORDS: Record<string, string> = {
  '方形': '方', '方正': '方', '四方': '方', '正方': '方', '矩形': '方',
  '圆形': '圆', '圆弧': '圆', '穹顶': '圆', '弧形': '圆', '椭圆': '圆',
  '尖顶': '尖', '三角': '尖', '塔形': '尖', '锥形': '尖', '棱角': '尖',
  '扁平': '扁', '低矮': '扁', '横向': '扁', '宽阔': '扁',
  '弯曲': '曲', '波浪': '曲', '弧形墙': '曲', '不规则': '曲',
  '高层': '高', '摩天': '高', '塔楼': '高', '细长': '高',
};

const FOUR_SYMBOLS_CRITERIA: Record<string, { ideal: string; good: string; bad: string }> = {
  '青龙（左）': {
    ideal: '左侧有高大建筑或山丘，高于右侧',
    good: '左侧有适度建筑，与右侧平衡',
    bad: '左侧空旷无依或低于右侧',
  },
  '白虎（右）': {
    ideal: '右侧有低矮建筑，不压过左侧',
    good: '右侧建筑与左侧相近',
    bad: '右侧高大压过左侧（白虎抬头）',
  },
  '朱雀（前）': {
    ideal: '前方开阔，有明堂，视线远',
    good: '前方适度开阔',
    bad: '前方逼仄或有尖角冲射',
  },
  '玄武（后）': {
    ideal: '后方有靠山，高大稳固',
    good: '后方有建筑或地形依靠',
    bad: '后方空旷无靠',
  },
};

const SURROUNDING_KEYWORDS: { keywords: string[]; symbol: string; quality: 'ideal' | 'good' | 'bad'; score: number }[] = [
  { keywords: ['左边高楼', '左侧高大', '左有建筑', '青龙高', '左边山丘'], symbol: '青龙（左）', quality: 'ideal', score: 85 },
  { keywords: ['左边建筑', '左侧有楼'], symbol: '青龙（左）', quality: 'good', score: 65 },
  { keywords: ['左边空旷', '左侧无靠', '左边低'], symbol: '青龙（左）', quality: 'bad', score: 35 },
  { keywords: ['右边低矮', '右侧适中', '白虎低'], symbol: '白虎（右）', quality: 'ideal', score: 80 },
  { keywords: ['右边建筑', '右侧有楼'], symbol: '白虎（右）', quality: 'good', score: 60 },
  { keywords: ['右边高楼', '右侧高大', '白虎抬头', '白虎高'], symbol: '白虎（右）', quality: 'bad', score: 30 },
  { keywords: ['前方开阔', '视野好', '明堂', '前面空旷', '前方宽敞'], symbol: '朱雀（前）', quality: 'ideal', score: 85 },
  { keywords: ['前面适度', '前方一般'], symbol: '朱雀（前）', quality: 'good', score: 60 },
  { keywords: ['前方逼仄', '前面遮挡', '尖角冲射', '路冲', '前方拥挤'], symbol: '朱雀（前）', quality: 'bad', score: 25 },
  { keywords: ['后方有靠', '后面高楼', '靠山', '后方稳固', '后面山'], symbol: '玄武（后）', quality: 'ideal', score: 85 },
  { keywords: ['后面建筑', '后方有楼'], symbol: '玄武（后）', quality: 'good', score: 65 },
  { keywords: ['后方空旷', '后面空', '无靠山', '后方空虚'], symbol: '玄武（后）', quality: 'bad', score: 30 },
];

const MOUNTAIN_DIR: Record<string, string> = {
  '壬': '北', '子': '北', '癸': '北',
  '丑': '东北', '艮': '东北', '寅': '东北',
  '甲': '东', '卯': '东', '乙': '东',
  '辰': '东南', '巽': '东南', '巳': '东南',
  '丙': '南', '午': '南', '丁': '南',
  '未': '西南', '坤': '西南', '申': '西南',
  '庚': '西', '酉': '西', '辛': '西',
  '戌': '西北', '乾': '西北', '亥': '西北',
};

function getFourSymbolDirections(sitting: string, facing: string): Record<string, string> {
  // B3860 留痕：方位兜底（北/南）会进峦头坐向判定
  const sitDir = MOUNTAIN_DIR[sitting] ?? traceMountainFallback('dir', sitting, '北');
  const facDir = MOUNTAIN_DIR[facing] ?? traceMountainFallback('dir', facing, '南');
  const dirOrder = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'];
  const sitIdx = dirOrder.indexOf(sitDir);
  const leftDir = sitIdx >= 0 ? dirOrder[(sitIdx + 3) % 8] : '东';
  const rightDir = sitIdx >= 0 ? dirOrder[(sitIdx + 5) % 8] : '西';
  return { '玄武（后）': sitDir, '朱雀（前）': facDir, '青龙（左）': leftDir, '白虎（右）': rightDir };
}

// ===== 核心算法 =====

function evaluateBuildingShape(floor: number, description?: string, totalFloors?: number): {
  shape: string; element: string; luck: string; score: number;
} {
  let shape = '方';
  if (description) {
    for (const [keyword, shapeType] of Object.entries(SHAPE_KEYWORDS)) {
      if (description.includes(keyword)) { shape = shapeType; break; }
    }
  }
  if (!description) {
    const effectiveFloors = totalFloors || floor;
    if (effectiveFloors <= 3) shape = '方';
    else if (effectiveFloors <= 6) shape = '扁';
    else if (effectiveFloors <= 12) shape = '高';
    else shape = '尖';
  }
  const info = BUILDING_SHAPES[shape] || BUILDING_SHAPES['方'];
  const floorScore = floor >= 3 && floor <= 12 ? 70 : 50;
  const descBonus = description ? 5 : 0;
  return { shape, element: info.element, luck: info.luck, score: floorScore + descBonus };
}

function evaluateFourSymbols(sitting: string, facing: string, surroundingDescription?: string): {
  evaluations: Record<string, string>; scores: Record<string, number>; score: number;
} {
  const directions = getFourSymbolDirections(sitting, facing);
  const evaluations: Record<string, string> = {};
  const scores: Record<string, number> = {};
  let totalScore = 0;
  let matchCount = 0;
  const symbols = ['玄武（后）', '朱雀（前）', '青龙（左）', '白虎（右）'];

  for (const symbol of symbols) {
    const dir = directions[symbol];
    let matched = false;
    if (surroundingDescription) {
      for (const kw of SURROUNDING_KEYWORDS) {
        if (kw.symbol === symbol) {
          for (const keyword of kw.keywords) {
            if (surroundingDescription.includes(keyword)) {
              evaluations[symbol] = `${dir}方：${FOUR_SYMBOLS_CRITERIA[symbol][kw.quality]}（基于"${keyword}"描述匹配）`;
              scores[symbol] = kw.score;
              totalScore += kw.score;
              matchCount++;
              matched = true;
              break;
            }
          }
          if (matched) break;
        }
      }
    }
    if (!matched) {
      evaluations[symbol] = `${dir}方：${FOUR_SYMBOLS_CRITERIA[symbol].good}（无具体环境描述，默认评估）`;
      scores[symbol] = 55;
      totalScore += 55;
      matchCount++;
    }
  }
  return { evaluations, scores, score: Math.round(totalScore / matchCount) };
}

function analyzeLuantou(
  sitting: string, facing: string, floor: number,
  buildingDescription?: string, surroundingDescription?: string, totalFloors?: number,
): { score: number; details: Record<string, unknown>; auspicious: string[]; inauspicious: string[]; recommendations: string[] } {
  const recommendations: string[] = [];
  const auspicious: string[] = [];
  const inauspicious: string[] = [];

  const building = evaluateBuildingShape(floor, buildingDescription, totalFloors);
  recommendations.push(`建筑外形：${building.shape}形（${building.element}），${building.luck}`);
  if (buildingDescription) recommendations.push(`建筑描述分析：${buildingDescription}`);
  if (building.score >= 60) auspicious.push(`建筑${building.shape}形吉利`);

  const fourSymbols = evaluateFourSymbols(sitting, facing, surroundingDescription);
  for (const [key, val] of Object.entries(fourSymbols.evaluations)) {
    recommendations.push(`${key}：${val}`);
    if (fourSymbols.scores[key] >= 70) auspicious.push(`${key}形势良好`);
    else if (fourSymbols.scores[key] <= 40) inauspicious.push(`${key}形势不佳，需化解`);
  }
  if (surroundingDescription) recommendations.push(`周边环境描述：${surroundingDescription}`);

  // B3860 留痕：第二处方位兜底（与上方同一形态，锁要求"成对"都改）
  const sitDir2 = MOUNTAIN_DIR[sitting] ?? traceMountainFallback('dir', sitting, '北');
  const facDir2 = MOUNTAIN_DIR[facing] ?? traceMountainFallback('dir', facing, '南');
  recommendations.push(`坐${sitDir2}朝${facDir2}：需观察实际地形起伏`);

  if (floor >= 1 && floor <= 3) auspicious.push('低楼层接地气，利健康');
  else if (floor >= 4 && floor <= 9) auspicious.push('中楼层视野开阔，利事业');
  else if (floor >= 10) inauspicious.push('高楼层风大，气场不聚，需注意化解');

  const avgScore = Math.round((building.score + fourSymbols.score) / 2);
  return {
    score: Math.max(0, Math.min(100, avgScore)),
    details: {
      buildingShape: building, fourSymbols: fourSymbols.evaluations, fourSymbolScores: fourSymbols.scores,
      sittingDirection: sitDir2, facingDirection: facDir2, fourSymbolDirections: getFourSymbolDirections(sitting, facing),
    },
    auspicious, inauspicious, recommendations,
  };
}

// ===== 插件导出 =====

export const luantouPlugin: FengshuiSchoolPlugin = {
  school: 'luantou',
  name: '形势派',
  analyze(input: YangHouseInput | YinHouseInput): SchoolResult {
    const yangInput = input as YangHouseInput;
    const sitting = yangInput.sitting || '子';
    const facing = yangInput.facing || '午';
    const floor = yangInput.floor || 5;
    const result = analyzeLuantou(sitting, facing, floor, yangInput.buildingDescription, yangInput.surroundingDescription, yangInput.floors);
    return {
      school: 'luantou', schoolName: '形势派', score: result.score, details: result.details,
      auspicious: result.auspicious, inauspicious: result.inauspicious, recommendations: result.recommendations,
      passages: ['葬书·内篇·形势', '撼龙经·论龙脉形势', '疑龙经·论四象'],
      sourceVerification: 'paraphrased',
    };
  },
};
