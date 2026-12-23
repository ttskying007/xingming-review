/**
 * 新三合派风水引擎
 *
 * 三合派现代变体，简化版三合水法：
 * - 以坐山三合局为核心
 * - 十二长生水法简化版
 * - 龙水配合评估
 * - 更注重实用性，减少复杂理论
 *
 * 注意：本模块为算法化实现，非逐字引自古籍原文。
 * sourceVerification: 'modern_composition'
 */

import type { FengshuiSchoolPlugin, YangHouseInput, YinHouseInput, SchoolResult } from '../types';
import { MOUNTAIN_WUXING, TWELVE_STAGES, TWENTY_FOUR_MOUNTAINS } from '../constants';

// ===== 三合局定义 =====

type Bureau = '金' | '木' | '水' | '火';

/** 三合局（申子辰合水、寅午戌合火、亥卯未合木、巳酉丑合金） */
const SANHE_BUREAU: Record<string, Bureau> = {
  '申': '水', '子': '水', '辰': '水',
  '寅': '火', '午': '火', '戌': '火',
  '亥': '木', '卯': '木', '未': '木',
  '巳': '金', '酉': '金', '丑': '金',
};

/** 各局长生位（新三合派沿用传统起始位） */
const BUREAU_SHENGWEI: Record<Bureau, string> = {
  '金': '巳', '木': '亥', '水': '申', '火': '寅',
};

const STAGES = [...TWELVE_STAGES];
const MOUNTAINS: string[] = [...TWENTY_FOUR_MOUNTAINS];

/** 十二长生吉凶（简化版：生旺为吉，死绝为凶，其余中性） */
const STAGE_LUCK: Record<string, 'auspicious' | 'neutral' | 'inauspicious'> = {
  '长生': 'auspicious', '沐浴': 'neutral', '冠带': 'auspicious',
  '临官': 'auspicious', '帝旺': 'auspicious', '衰': 'neutral',
  '病': 'inauspicious', '死': 'inauspicious', '墓': 'neutral',
  '绝': 'inauspicious', '胎': 'neutral', '养': 'neutral',
};

// ===== 核心算法 =====

/** 判定三合局（以坐山优先，其次朝向） */
function determineBureau(sitting: string, facing: string): Bureau {
  const sitBureau = SANHE_BUREAU[sitting];
  if (sitBureau) return sitBureau;
  const facBureau = SANHE_BUREAU[facing];
  if (facBureau) return facBureau;
  // 兜底：按坐山五行
  const wx = MOUNTAIN_WUXING[sitting] || '水';
  if (wx === '金' || wx === '木' || wx === '水' || wx === '火') return wx;
  return '水';
}

/** 分布十二长生到二十四山（从长生位起，每_stage_占2山） */
function distributeStages(bureau: Bureau): Record<string, string> {
  const startIdx = MOUNTAINS.indexOf(BUREAU_SHENGWEI[bureau]);
  if (startIdx < 0) return {};
  const result: Record<string, string> = {};
  for (let i = 0; i < STAGES.length; i++) {
    const idx1 = (startIdx + i * 2) % 24;
    const idx2 = (startIdx + i * 2 + 1) % 24;
    result[MOUNTAINS[idx1]] = STAGES[i];
    result[MOUNTAINS[idx2]] = STAGES[i];
  }
  return result;
}

/** 龙水配合评估（新三合简化版） */
function evaluateDragonWater(
  sitting: string,
  facing: string,
  bureau: Bureau,
): { score: number; notes: string[]; auspicious: string[]; inauspicious: string[] } {
  const notes: string[] = [];
  const auspicious: string[] = [];
  const inauspicious: string[] = [];
  let score = 55; // 新三合派基准略高（注重实用）
  const stages = distributeStages(bureau);

  // 坐山长生位
  const sitStage = stages[sitting] || '未知';
  const sitLuck = STAGE_LUCK[sitStage];
  notes.push(`坐山「${sitting}」处于${sitStage}位（${bureau}局）`);
  if (sitLuck === 'auspicious') {
    score += 15;
    auspicious.push(`坐山${sitting}（${sitStage}位，生旺吉利）`);
  } else if (sitLuck === 'inauspicious') {
    score -= 10;
    inauspicious.push(`坐山${sitting}（${sitStage}位，衰死不利）`);
  }

  // 朝向长生位
  const facStage = stages[facing] || '未知';
  const facLuck = STAGE_LUCK[facStage];
  notes.push(`朝向「${facing}」处于${facStage}位`);
  if (facLuck === 'auspicious') {
    score += 10;
    auspicious.push(`朝向${facing}（${facStage}位，朝向吉利）`);
  } else if (facLuck === 'inauspicious') {
    score -= 8;
    inauspicious.push(`朝向${facing}（${facStage}位，朝向不利）`);
  }

  // 帝旺位与墓库位
  const wangEntry = Object.entries(stages).find(([, s]) => s === '帝旺');
  if (wangEntry) {
    auspicious.push(`${wangEntry[0]}方为帝旺位，宜见来水`);
    notes.push(`${wangEntry[0]}方（帝旺）宜聚水旺财`);
  }
  const muEntry = Object.entries(stages).find(([, s]) => s === '墓');
  if (muEntry) {
    notes.push(`${muEntry[0]}方为墓库位，宜去水消煞`);
  }

  // 龙水配合：坐山五行与朝向五行生克
  const sitWx = MOUNTAIN_WUXING[sitting] || '水';
  const facWx = MOUNTAIN_WUXING[facing] || '火';
  const shengMap: Record<string, string> = { '木': '火', '火': '土', '土': '金', '金': '水', '水': '木' };
  if (shengMap[sitWx] === facWx) {
    score += 8;
    notes.push(`坐山${sitWx}生朝向${facWx}，龙水生配合佳`);
    auspicious.push('龙水五行相生配合');
  } else if (shengMap[facWx] === sitWx) {
    score += 5;
    notes.push(`朝向${facWx}生坐山${sitWx}，水龙反生可用`);
  }

  // 其余方位吉凶概览
  for (const [mountain, stage] of Object.entries(stages)) {
    if (mountain === sitting || mountain === facing) continue;
    const luck = STAGE_LUCK[stage];
    if (luck === 'auspicious') auspicious.push(`${mountain}方（${stage}，吉）`);
    else if (luck === 'inauspicious') inauspicious.push(`${mountain}方（${stage}，凶）`);
  }

  return { score: Math.max(0, Math.min(100, score)), notes, auspicious, inauspicious };
}

// ===== 插件导出 =====

export const xinsanhePlugin: FengshuiSchoolPlugin = {
  school: 'xinsanhe',
  name: '新三合派',
  analyze(input: YangHouseInput | YinHouseInput): SchoolResult {
    const yangInput = input as YangHouseInput;
    const sitting = yangInput.sitting || '子';
    const facing = yangInput.facing || '午';
    const bureau = determineBureau(sitting, facing);
    const stages = distributeStages(bureau);
    const result = evaluateDragonWater(sitting, facing, bureau);

    return {
      school: 'xinsanhe',
      schoolName: '新三合派',
      score: result.score,
      details: {
        bureau,
        twelveStages: stages,
        sittingStage: stages[sitting] || '未知',
        facingStage: stages[facing] || '未知',
      },
      auspicious: result.auspicious,
      inauspicious: result.inauspicious,
      recommendations: result.notes,
      // 新三合派为现代简化算法实现，非逐字古籍条文
      sourceVerification: 'modern_composition',
    };
  },
};
