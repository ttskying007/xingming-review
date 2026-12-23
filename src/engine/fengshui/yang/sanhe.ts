/**
 * 三合派/杨公风水引擎
 *
 * 核心算法：
 * 1. 四大局判定（金/木/水/火局）——根据朝向或水口
 * 2. 十二长生水法：以来龙定局，分布到24山方位
 * 3. 龙水配合：龙要生旺，水要合局
 * 4. 黄泉水法基本判定
 */

import type { FengshuiSchoolPlugin, YangHouseInput, YinHouseInput, SchoolResult } from '../types';
import { MOUNTAIN_WUXING, TWELVE_STAGES, TWENTY_FOUR_MOUNTAINS } from '../constants';

// ===== 常量 =====

const FOUR_BUREAUS = ['金', '木', '水', '火'] as const;
type Bureau = typeof FOUR_BUREAUS[number];

const MOUNTAINS_24 = [...TWENTY_FOUR_MOUNTAINS] as string[];

/** 四大局长生位（精确到24山） */
const BUREAU_SHENGWEI_24: Record<Bureau, string> = {
  '金': '巳', '木': '亥', '水': '申', '火': '寅',
};

/** 二十四山 → 八卦（兼容旧接口） */
const MOUNTAIN_TO_GUA: Record<string, string> = {
  '壬': '坎', '子': '坎', '癸': '坎',
  '丑': '艮', '艮': '艮', '寅': '艮',
  '甲': '震', '卯': '震', '乙': '震',
  '辰': '巽', '巽': '巽', '巳': '巽',
  '丙': '离', '午': '离', '丁': '离',
  '未': '坤', '坤': '坤', '申': '坤',
  '庚': '兑', '酉': '兑', '辛': '兑',
  '戌': '乾', '乾': '乾', '亥': '乾',
};

const STAGES = [...TWELVE_STAGES];

const STAGE_LUCK: Record<string, 'auspicious' | 'neutral' | 'inauspicious'> = {
  '长生': 'auspicious', '沐浴': 'neutral', '冠带': 'auspicious',
  '临官': 'auspicious', '帝旺': 'auspicious', '衰': 'neutral',
  '病': 'inauspicious', '死': 'inauspicious', '墓': 'neutral',
  '绝': 'inauspicious', '胎': 'neutral', '养': 'neutral',
};

const SANHE: Record<string, Bureau> = {
  '申': '水', '子': '水', '辰': '水',
  '寅': '火', '午': '火', '戌': '火',
  '亥': '木', '卯': '木', '未': '木',
  '巳': '金', '酉': '金', '丑': '金',
};

/**
 * 黄泉水法
 * 庚丁坤上是黄泉，乙丙须防巽水先，
 * 甲癸向中休见艮，辛壬水路怕当乾。
 */
const HUANGQUAN_RULES: Record<string, string> = {
  '庚': '坤', '丁': '坤', '乙': '巽', '丙': '巽',
  '甲': '艮', '癸': '艮', '辛': '乾', '壬': '乾',
};

// ===== 核心算法 =====

function determineBureau(sitting: string, facing: string): Bureau {
  const sittingBureau = SANHE[sitting];
  if (sittingBureau) return sittingBureau;
  const facingBureau = SANHE[facing];
  if (facingBureau) return facingBureau;
  const wx = MOUNTAIN_WUXING[sitting] || '水';
  if (wx === '金' || wx === '木' || wx === '水' || wx === '火') return wx;
  return '水';
}

/** 计算十二长生位分布到24山（从长生位开始顺布，每个长生位跨2个山） */
function distributeStages24(bureau: Bureau): Record<string, string> {
  const MOUNTAINS: string[] = [...TWENTY_FOUR_MOUNTAINS];
  const startMountain = BUREAU_SHENGWEI_24[bureau];
  const startIdx = MOUNTAINS.indexOf(startMountain);
  if (startIdx < 0) return {};
  const result: Record<string, string> = {};
  for (let i = 0; i < STAGES.length; i++) {
    const m1Idx = (startIdx + i * 2) % 24;
    const m2Idx = (startIdx + i * 2 + 1) % 24;
    result[MOUNTAINS[m1Idx]] = STAGES[i];
    result[MOUNTAINS[m2Idx]] = STAGES[i];
  }
  return result;
}

/** 兼容旧接口：分布到8卦位 */
function distributeStagesGua(bureau: Bureau): Record<string, string> {
  const stages24 = distributeStages24(bureau);
  const guaStages: Record<string, string> = {};
  const guaCenter: Record<string, string> = {
    '坎': '子', '艮': '艮', '震': '卯', '巽': '巽',
    '离': '午', '坤': '坤', '兑': '酉', '乾': '乾',
  };
  for (const [gua, center] of Object.entries(guaCenter)) {
    if (stages24[center]) guaStages[gua] = stages24[center];
  }
  return guaStages;
}

function checkHuangquan(facing: string): { isHuangquan: boolean; forbidden: string; notes: string } {
  const forbidden = HUANGQUAN_RULES[facing];
  if (forbidden) {
    return {
      isHuangquan: true, forbidden,
      notes: `朝向${facing}，${forbidden}方为黄泉煞位，忌此方来水。古诀云：向为${facing}时忌${forbidden}方水来`,
    };
  }
  return { isHuangquan: false, forbidden: '', notes: '' };
}

function evaluateDragonWater(sitting: string, facing: string, bureau: Bureau): {
  score: number; notes: string[]; auspicious: string[]; inauspicious: string[];
} {
  const notes: string[] = [];
  const auspicious: string[] = [];
  const inauspicious: string[] = [];
  let score = 50;
  const stages24 = distributeStages24(bureau);

  // 坐山十二长生位
  const sitStage = stages24[sitting] || '未知';
  const sitLuck = STAGE_LUCK[sitStage];
  notes.push(`坐山${sitting}处于${sitStage}位`);
  if (sitLuck === 'auspicious') { score += 15; auspicious.push(`坐山${sitting}（${sitStage}位，生旺）`); }
  else if (sitLuck === 'inauspicious') { score -= 10; inauspicious.push(`坐山${sitting}（${sitStage}位，衰死）`); }

  // 朝向十二长生位
  const facStage = stages24[facing] || '未知';
  const facLuck = STAGE_LUCK[facStage];
  notes.push(`朝向${facing}处于${facStage}位`);
  if (facLuck === 'auspicious') { score += 10; auspicious.push(`朝向${facing}（${facStage}位，吉利）`); }
  else if (facLuck === 'inauspicious') { score -= 8; inauspicious.push(`朝向${facing}（${facStage}位，不利）`); }

  notes.push(`${bureau}局：龙水配合以${bureau}行为基准`);

  const wangMountain = Object.entries(stages24).find(([, s]) => s === '帝旺');
  if (wangMountain) { auspicious.push(`${wangMountain[0]}方（帝旺位）宜来水`); notes.push(`${wangMountain[0]}方为帝旺位，宜见来水聚财`); }

  const muMountain = Object.entries(stages24).find(([, s]) => s === '墓');
  if (muMountain) notes.push(`${muMountain[0]}方为墓库位，宜去水消煞`);

  // 各24山方位吉凶汇总
  for (const [mountain, stage] of Object.entries(stages24)) {
    if (mountain === sitting || mountain === facing) continue;
    const luck = STAGE_LUCK[stage];
    if (luck === 'auspicious') auspicious.push(`${mountain}方（${stage}）`);
    else if (luck === 'inauspicious') inauspicious.push(`${mountain}方（${stage}）`);
  }

  // 黄泉水法
  const huangquan = checkHuangquan(facing);
  if (huangquan.isHuangquan) {
    notes.push(`⚠ 黄泉水法：${huangquan.notes}`);
    inauspicious.push(`${huangquan.forbidden}方（黄泉煞位）忌来水`);
    score -= 10;
  }

  return { score: Math.max(0, Math.min(100, score)), notes, auspicious, inauspicious };
}

// ===== 插件导出 =====

export const sanhePlugin: FengshuiSchoolPlugin = {
  school: 'sanhe',
  name: '三合派',
  analyze(input: YangHouseInput | YinHouseInput): SchoolResult {
    const yangInput = input as YangHouseInput;
    const sitting = yangInput.sitting || '子';
    const facing = yangInput.facing || '午';
    const bureau = determineBureau(sitting, facing);
    const stages24 = distributeStages24(bureau);
    const stagesGua = distributeStagesGua(bureau);
    const result = evaluateDragonWater(sitting, facing, bureau);
    const huangquan = checkHuangquan(facing);
    return {
      school: 'sanhe', schoolName: '三合派', score: result.score,
      details: {
        bureau, twelveStages24: stages24, twelveStages: stagesGua,
        sittingStage: stages24[sitting] || '未知', facingStage: stages24[facing] || '未知',
        huangquan: huangquan.isHuangquan ? { forbidden: huangquan.forbidden, notes: huangquan.notes } : null,
      },
      auspicious: result.auspicious, inauspicious: result.inauspicious, recommendations: result.notes,
      passages: ['地理五诀·卷一·龙法', '地理五诀·卷二·水法', '杨公水法·十二长生水法'],
      sourceVerification: 'paraphrased',
    };
  },
};
