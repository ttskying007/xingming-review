/**
 * 杨公风水（赣南杨公风水术）引擎
 *
 * 核心算法：
 * 1. 龙法：来龙生旺休囚判定
 * 2. 穴法：点穴十二杖法简化
 * 3. 砂法：砂手高低远近评估
 * 4. 水法：杨公水法（十二长生水法+黄泉水法）
 * 5. 向法：立向与龙水配合
 */

import type { FengshuiSchoolPlugin, YangHouseInput, YinHouseInput, SchoolResult } from '../types';
import {
  MOUNTAIN_WUXING, TWENTY_FOUR_MOUNTAINS, TWELVE_STAGES,
  WUXING_SHENG, WUXING_KE,
} from '../constants';

// ===== 常量 =====

const MOUNTAINS_24 = [...TWENTY_FOUR_MOUNTAINS] as string[];
const STAGES = [...TWELVE_STAGES];

/** 四大局 */
const SANHE: Record<string, string> = {
  '申': '水', '子': '水', '辰': '水',
  '寅': '火', '午': '火', '戌': '火',
  '亥': '木', '卯': '木', '未': '木',
  '巳': '金', '酉': '金', '丑': '金',
};

/** 四大局长生位 */
const BUREAU_SHENGWEI: Record<string, string> = {
  '金': '巳', '木': '亥', '水': '申', '火': '寅',
};

/** 十二长生吉凶 */
const STAGE_LUCK: Record<string, 'auspicious' | 'neutral' | 'inauspicious'> = {
  '长生': 'auspicious', '沐浴': 'neutral', '冠带': 'auspicious',
  '临官': 'auspicious', '帝旺': 'auspicious', '衰': 'neutral',
  '病': 'inauspicious', '死': 'inauspicious', '墓': 'neutral',
  '绝': 'inauspicious', '胎': 'neutral', '养': 'neutral',
};

/** 黄泉水法 */
const HUANGQUAN: Record<string, string> = {
  '庚': '坤', '丁': '坤', '乙': '巽', '丙': '巽',
  '甲': '艮', '癸': '艮', '辛': '乾', '壬': '乾',
};

// ===== 龙法 =====

/** 来龙方向五行与坐山五行生克评估 */
function evaluateDragon(sitting: string, facing: string): {
  dragonElement: string;
  sittingElement: string;
  relation: string;
  status: string;
  score: number;
} {
  // B3864：两侧各自兜底后再比相等 ⇒ 都缺失会被判「比和/旺龙 +15」；先判解析成功
  const sittingElementRaw = MOUNTAIN_WUXING[sitting];
  const sittingElement = sittingElementRaw ?? '水';
  // 来龙方向：与朝向相反的方向
  const facingIdx = MOUNTAINS_24.indexOf(facing);
  const dragonIdx = (facingIdx + 12) % 24; // 对面
  const dragonMountain = MOUNTAINS_24[dragonIdx];
  const dragonElementRaw = MOUNTAIN_WUXING[dragonMountain];
  const dragonElement = dragonElementRaw ?? '水';
  const elementResolved = !!dragonElementRaw && !!sittingElementRaw;

  let relation: string;
  let status: string;
  let score = 0;

  if (!elementResolved) {
    // B3864：缺数据 ⇒ 不判旺/煞、不加不减（旧实现两侧都兜底成「水」⇒ 判「比和/旺龙」+15）
    relation = '未知';
    status = '无法判定';
    score = 0;
  } else if (dragonElement === sittingElement) {
    relation = '比和';
    status = '旺龙';
    score = 15;
  } else if (WUXING_SHENG[dragonElement] === sittingElement) {
    relation = '龙生山';
    status = '生龙';
    score = 20;
  } else if (WUXING_SHENG[sittingElement] === dragonElement) {
    relation = '山生龙';
    status = '泄龙';
    score = -5;
  } else if (WUXING_KE[dragonElement] === sittingElement) {
    relation = '龙克山';
    status = '煞龙';
    score = -20;
  } else if (WUXING_KE[sittingElement] === dragonElement) {
    relation = '山克龙';
    status = '困龙';
    score = -10;
  } else {
    relation = '无明显关系';
    status = '平龙';
    score = 5;
  }

  return { dragonElement, sittingElement, relation, status, score };
}

// ===== 穴法 =====

/** 简化点穴评估 */
function evaluateXue(sitting: string, buildingDesc: string): {
  xueType: string;
  score: number;
  notes: string;
} {
  const sittingElement = MOUNTAIN_WUXING[sitting] || '水';

  // 根据坐山五行和建筑描述进行简化判定
  if (buildingDesc.includes('平') || buildingDesc.includes('阔')) {
    return { xueType: '平阳穴', score: 10, notes: '平洋之地，气聚于中高之处' };
  }
  if (buildingDesc.includes('高') || buildingDesc.includes('山')) {
    return { xueType: '山龙穴', score: 12, notes: '山龙结穴，气聚于窝钳之处' };
  }

  // 默认按坐山五行判定
  const typeMap: Record<string, { type: string; notes: string }> = {
    '金': { type: '金星结穴', notes: '金形圆满，气聚于中' },
    '木': { type: '木星结穴', notes: '木形挺直，气聚于节' },
    '水': { type: '水星结穴', notes: '水形曲动，气聚于弯' },
    '火': { type: '火星结穴', notes: '火形尖锐，气聚于脚' },
    '土': { type: '土星结穴', notes: '土形方正，气聚于中' },
  };

  const info = typeMap[sittingElement] || { type: '平阳穴', notes: '平地结穴，气聚于微凸处' };
  return { xueType: info.type, score: 8, notes: info.notes };
}

// ===== 砂法 =====

/** 左右砂手评估 */
function evaluateSand(sitting: string, surroundDesc: string): {
  qinglong: { score: number; notes: string };
  baihu: { score: number; notes: string };
  overall: number;
} {
  const qinglong = { score: 50, notes: '' };
  const baihu = { score: 50, notes: '' };

  // 青龙（左砂）
  if (surroundDesc.includes('左高') || surroundDesc.includes('青龙') || surroundDesc.includes('左有')) {
    qinglong.score = 75;
    qinglong.notes = '青龙砂高大有力';
  } else if (surroundDesc.includes('左低') || surroundDesc.includes('左空')) {
    qinglong.score = 30;
    qinglong.notes = '青龙砂低弱或缺失';
  } else {
    qinglong.notes = '青龙砂情况不明';
  }

  // 白虎（右砂）
  if (surroundDesc.includes('右低') || surroundDesc.includes('白虎低')) {
    baihu.score = 70;
    baihu.notes = '白虎砂低伏，符合要求';
  } else if (surroundDesc.includes('右高') || surroundDesc.includes('白虎高')) {
    baihu.score = 35;
    baihu.notes = '白虎砂过高，有欺主之嫌';
  } else {
    baihu.notes = '白虎砂情况不明';
  }

  // 理想状态：青龙高、白虎低
  const idealBonus = qinglong.score > baihu.score ? 10 : -5;
  const overall = Math.round((qinglong.score + baihu.score) / 2 + idealBonus);

  return { qinglong, baihu, overall: Math.max(0, Math.min(100, overall)) };
}

// ===== 水法（十二长生水法） =====

/** 确定四大局 */
function determineBureau(sitting: string, facing: string): string {
  const sittingBureau = SANHE[sitting];
  if (sittingBureau) return sittingBureau;
  const facingBureau = SANHE[facing];
  if (facingBureau) return facingBureau;
  const wx = MOUNTAIN_WUXING[sitting] || '水';
  return ['金', '木', '水', '火'].includes(wx) ? wx : '水';
}

/** 十二长生分布到24山 */
function distributeStages(bureau: string): Record<string, string> {
  const startMountain = BUREAU_SHENGWEI[bureau] || '申';
  const startIdx = MOUNTAINS_24.indexOf(startMountain);
  if (startIdx < 0) return {};
  const result: Record<string, string> = {};
  for (let i = 0; i < STAGES.length; i++) {
    const m1Idx = (startIdx + i * 2) % 24;
    const m2Idx = (startIdx + i * 2 + 1) % 24;
    result[MOUNTAINS_24[m1Idx]] = STAGES[i];
    result[MOUNTAINS_24[m2Idx]] = STAGES[i];
  }
  return result;
}

/** 水法评估 */
function evaluateWater(sitting: string, facing: string, surroundDesc: string): {
  score: number;
  sittingStage: string;
  facingStage: string;
  notes: string[];
  huangquan: { isHit: boolean; forbidden: string };
  auspicious: string[];
  inauspicious: string[];
} {
  const bureau = determineBureau(sitting, facing);
  const stages = distributeStages(bureau);
  const notes: string[] = [];
  const auspicious: string[] = [];
  const inauspicious: string[] = [];
  let score = 50;

  // 坐山长生位
  const sittingStage = stages[sitting] || '未知';
  const sitLuck = STAGE_LUCK[sittingStage];
  notes.push(`坐山${sitting}在${bureau}局中处于${sittingStage}位`);
  if (sitLuck === 'auspicious') {
    score += 15;
    auspicious.push(`坐山${sitting}（${sittingStage}位，生旺）`);
  } else if (sitLuck === 'inauspicious') {
    score -= 10;
    inauspicious.push(`坐山${sitting}（${sittingStage}位，衰死）`);
  }

  // 朝向长生位
  const facingStage = stages[facing] || '未知';
  const facLuck = STAGE_LUCK[facingStage];
  notes.push(`朝向${facing}在${bureau}局中处于${facingStage}位`);
  if (facLuck === 'auspicious') {
    score += 10;
    auspicious.push(`朝向${facing}（${facingStage}位，吉利）`);
  } else if (facLuck === 'inauspicious') {
    score -= 8;
    inauspicious.push(`朝向${facing}（${facingStage}位，不利）`);
  }

  // 帝旺位
  const wangMtn = Object.entries(stages).find(([, s]) => s === '帝旺');
  if (wangMtn) {
    auspicious.push(`${wangMtn[0]}方为帝旺位，宜来水聚财`);
  }

  // 黄泉水法
  const huangquanForbidden = HUANGQUAN[facing];
  const huangquanHit = !!huangquanForbidden;
  if (huangquanHit) {
    notes.push(`黄泉水法：朝向${facing}，${huangquanForbidden}方为黄泉煞位，忌此方来水`);
    inauspicious.push(`${huangquanForbidden}方（黄泉煞位）忌来水`);
    score -= 10;
  }

  // 水体描述匹配
  if (surroundDesc.includes('水') || surroundDesc.includes('河') || surroundDesc.includes('湖')) {
    if (surroundDesc.includes('环') || surroundDesc.includes('抱') || surroundDesc.includes('聚')) {
      score += 10;
      auspicious.push('水势环抱有聚，符合杨公水法吉格');
    } else if (surroundDesc.includes('冲') || surroundDesc.includes('直') || surroundDesc.includes('急')) {
      score -= 10;
      inauspicious.push('水势直冲或急流，不合杨公水法');
    }
  }

  score = Math.max(0, Math.min(100, score));

  return {
    score,
    sittingStage,
    facingStage,
    notes,
    huangquan: { isHit: huangquanHit, forbidden: huangquanForbidden || '' },
    auspicious,
    inauspicious,
  };
}

// ===== 向法 =====

/** 立向与龙水配合评估 */
function evaluateFacing(sitting: string, facing: string, dragonResult: ReturnType<typeof evaluateDragon>, waterResult: ReturnType<typeof evaluateWater>): {
  score: number;
  notes: string[];
} {
  const notes: string[] = [];
  let score = 50;

  // 坐向对立（应相差12位）
  const sitIdx = MOUNTAINS_24.indexOf(sitting);
  const facIdx = MOUNTAINS_24.indexOf(facing);
  const diff = Math.abs(sitIdx - facIdx);
  const isOpposite = diff === 12;

  if (isOpposite) {
    score += 15;
    notes.push(`坐${sitting}向${facing}，坐向正对，符合立向法则`);
  } else {
    score -= 10;
    notes.push(`坐${sitting}向${facing}，坐向不正对，需注意偏角影响`);
  }

  // 龙向配合
  if (dragonResult.status === '生龙' || dragonResult.status === '旺龙') {
    score += 10;
    notes.push(`来龙为${dragonResult.status}，配合立向更佳`);
  }

  // 水向配合
  if (waterResult.sittingStage === '长生' || waterResult.sittingStage === '帝旺') {
    score += 10;
    notes.push('坐山得长生或帝旺水，向法得当');
  }

  return { score: Math.max(0, Math.min(100, score)), notes };
}

// ===== 综合分析 =====

function analyzeYanggong(input: YangHouseInput): SchoolResult {
  const sitting = input.sitting || '子';
  const facing = input.facing || '午';
  const buildingDesc = input.buildingDescription || '';
  const surroundDesc = input.surroundingDescription || '';

  const dragon = evaluateDragon(sitting, facing);
  const xue = evaluateXue(sitting, buildingDesc);
  const sand = evaluateSand(sitting, surroundDesc);
  const water = evaluateWater(sitting, facing, surroundDesc);
  const facingResult = evaluateFacing(sitting, facing, dragon, water);

  // 五要素综合评分（加权平均）
  const dragonScore = Math.max(0, Math.min(100, 50 + dragon.score));
  const xueScore = Math.max(0, Math.min(100, 50 + xue.score));
  const sandScore = sand.overall;
  const waterScore = water.score;
  const facingScore = facingResult.score;

  // 龙20%、穴15%、砂20%、水25%、向20%
  const totalScore = Math.round(
    dragonScore * 0.20 +
    xueScore * 0.15 +
    sandScore * 0.20 +
    waterScore * 0.25 +
    facingScore * 0.20
  );

  const auspicious = [...water.auspicious];
  const inauspicious = [...water.inauspicious];
  const recommendations: string[] = [...water.notes, ...facingResult.notes];

  // 龙法建议
  recommendations.push(`龙法：来龙${dragon.status}，${dragon.relation}`);
  if (dragon.score > 0) auspicious.push(`来龙${dragon.status}（${dragon.relation}）`);
  if (dragon.score < 0) inauspicious.push(`来龙${dragon.status}（${dragon.relation}）`);

  // 穴法建议
  recommendations.push(`穴法：${xue.xueType}，${xue.notes}`);

  // 砂法建议
  recommendations.push(`砂法：青龙(${sand.qinglong.score}分) ${sand.qinglong.notes}；白虎(${sand.baihu.score}分) ${sand.baihu.notes}`);
  if (sand.qinglong.score > 60) auspicious.push('青龙砂有力');
  if (sand.baihu.score < 40) inauspicious.push('白虎砂问题需关注');

  // 黄泉警告
  if (water.huangquan.isHit) {
    recommendations.push(`⚠ 黄泉水法警告：${water.huangquan.forbidden}方忌来水`);
  }

  return {
    school: 'yanggong',
    schoolName: '杨公风水',
    score: Math.max(0, Math.min(100, totalScore)),
    details: {
      dragon: { element: dragon.dragonElement, status: dragon.status, relation: dragon.relation, score: dragonScore },
      xue: { type: xue.xueType, notes: xue.notes, score: xueScore },
      sand: { qinglong: sand.qinglong, baihu: sand.baihu, score: sandScore },
      water: { bureau: determineBureau(sitting, facing), sittingStage: water.sittingStage, facingStage: water.facingStage, huangquan: water.huangquan, score: waterScore },
      facingResult: { notes: facingResult.notes, score: facingScore },
      sitting,
      facing,
    },
    auspicious,
    inauspicious,
    recommendations,
    passages: [
      '撼龙经·龙法',
      '疑龙经·穴法',
      '杨公水法·十二长生水法',
      '天玉经·向法',
    ],
    sourceVerification: 'paraphrased',
  };
}

// ===== 插件导出 =====

export const yanggongPlugin: FengshuiSchoolPlugin = {
  school: 'yanggong',
  name: '杨公风水',
  analyze(input: YangHouseInput | YinHouseInput): SchoolResult {
    return analyzeYanggong(input as YangHouseInput);
  },
};
