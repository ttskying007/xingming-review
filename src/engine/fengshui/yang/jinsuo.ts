/**
 * 金锁玉关风水引擎
 *
 * 核心规则：
 * 一二三四宫（坎坤震巽）要水（低洼/开阔/见水为吉）
 * 六七八九宫（乾兑艮离）要砂（高大/建筑/山丘为吉）
 * 砂水配合论吉凶
 */

import type { FengshuiSchoolPlugin, YangHouseInput, YinHouseInput, SchoolResult } from '../types';
import { traceMountainFallback } from './mountain_fallback_trace'; // B5619：山名→卦名兜底统一留痕

// ===== 常量 =====

/** 九宫方位与砂水要求 */
const PALACE_REQUIREMENTS: ReadonlyArray<{
  palace: string;
  direction: string;
  needs: 'water' | 'sand';
  guaName: string;
}> = [
  { palace: '一宫', direction: '北',   needs: 'water', guaName: '坎' },
  { palace: '二宫', direction: '西南', needs: 'water', guaName: '坤' },
  { palace: '三宫', direction: '东',   needs: 'water', guaName: '震' },
  { palace: '四宫', direction: '东南', needs: 'water', guaName: '巽' },
  { palace: '六宫', direction: '西北', needs: 'sand',  guaName: '乾' },
  { palace: '七宫', direction: '西',   needs: 'sand',  guaName: '兑' },
  { palace: '八宫', direction: '东北', needs: 'sand',  guaName: '艮' },
  { palace: '九宫', direction: '南',   needs: 'sand',  guaName: '离' },
];

/** 二十四山 → 八卦 */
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

// ===== 金锁玉关24山砂水论 =====

/** 金锁玉关24山砂水要求（基于过路阴阳·砂水篇） */
const JINSUO_24_MOUNTAINS: Record<string, { sha: string; water: string; score: number }> = {
  '壬': { sha: '宜低平', water: '宜见水', score: 7 },
  '子': { sha: '忌高大', water: '宜活水', score: 6 },
  '癸': { sha: '宜平坦', water: '宜聚水', score: 7 },
  '丑': { sha: '宜高大', water: '忌急流', score: 6 },
  '艮': { sha: '宜秀峰', water: '忌反弓', score: 8 },
  '寅': { sha: '宜饱满', water: '宜环抱', score: 7 },
  '甲': { sha: '宜圆润', water: '宜平静', score: 7 },
  '卯': { sha: '忌尖射', water: '宜弯曲', score: 6 },
  '乙': { sha: '宜方正', water: '宜清澈', score: 7 },
  '辰': { sha: '宜低平', water: '宜见水', score: 7 },
  '巽': { sha: '宜低平', water: '宜聚水', score: 8 },
  '巳': { sha: '宜低伏', water: '宜活水', score: 7 },
  '丙': { sha: '宜高大', water: '忌急流', score: 7 },
  '午': { sha: '宜秀峰', water: '忌反弓', score: 8 },
  '丁': { sha: '宜饱满', water: '宜环抱', score: 7 },
  '未': { sha: '宜低平', water: '宜见水', score: 6 },
  '坤': { sha: '宜低平', water: '宜聚水', score: 7 },
  '申': { sha: '宜低伏', water: '宜活水', score: 7 },
  '庚': { sha: '宜高大', water: '忌急流', score: 7 },
  '酉': { sha: '宜秀峰', water: '忌反弓', score: 8 },
  '辛': { sha: '宜饱满', water: '宜环抱', score: 7 },
  '戌': { sha: '宜高大', water: '忌急流', score: 7 },
  '乾': { sha: '宜高大', water: '忌反弓', score: 8 },
  '亥': { sha: '宜圆润', water: '宜弯曲', score: 7 },
};

/** 24山砂水细分分析 */
function analyze24MountainSandWater(sitting: string): {
  mountains: Array<{
    name: string;
    shaAdvice: string;
    waterAdvice: string;
    score: number;
  }>;
  criticalPositions: string[];
} {
  const mountains: Array<{
    name: string;
    shaAdvice: string;
    waterAdvice: string;
    score: number;
  }> = [];
  const criticalPositions: string[] = [];

  const allMountains = [
    '壬', '子', '癸', '丑', '艮', '寅',
    '甲', '卯', '乙', '辰', '巽', '巳',
    '丙', '午', '丁', '未', '坤', '申',
    '庚', '酉', '辛', '戌', '乾', '亥',
  ];

  // B5619：坐山不认 ⇒ 按坎推演必须留痕（"坐山方位 +2 分"会判错宫）
  const sitGua = MOUNTAIN_TO_GUA[sitting] ?? traceMountainFallback('gua', sitting, '坎');

  for (const name of allMountains) {
    const info = JINSUO_24_MOUNTAINS[name];
    if (!info) continue;

    // B5619 guarded：`allMountains` 就是 24 山表本身，`MOUNTAIN_TO_GUA[name]` 恒命中
    const gua = MOUNTAIN_TO_GUA[name] || '';
    const isSitting = gua === sitGua;
    let adjustedScore = info.score;

    // 坐山宫位的山特别重要
    if (isSitting) {
      adjustedScore = Math.min(10, adjustedScore + 2);
      criticalPositions.push(`${name}（坐山方位）`);
    }

    mountains.push({
      name,
      shaAdvice: info.sha,
      waterAdvice: info.water,
      score: adjustedScore,
    });
  }

  return { mountains, criticalPositions };
}

// ===== 核心算法 =====

/**
 * 金锁玉关分析
 * 根据坐向确定各宫位的砂水要求，评估当前环境
 */
function analyzeJinsuo(sitting: string, facing: string): {
  score: number;
  palaceResults: Record<string, unknown>[];
  auspicious: string[];
  inauspicious: string[];
  recommendations: string[];
} {
  // B5619：坐/向不认 ⇒ 按坎/离推演必须留痕（九宫砂水要求整体错位）
  const sitGua = MOUNTAIN_TO_GUA[sitting] ?? traceMountainFallback('gua', sitting, '坎');
  const facGua = MOUNTAIN_TO_GUA[facing] ?? traceMountainFallback('gua', facing, '离');

  const palaceResults: Record<string, unknown>[] = [];
  const auspicious: string[] = [];
  const inauspicious: string[] = [];
  const recommendations: string[] = [];
  let score = 55; // 金锁玉关基础分

  for (const palace of PALACE_REQUIREMENTS) {
    const isSitting = palace.guaName === sitGua;
    const isFacing = palace.guaName === facGua;

    let palaceScore = 50;
    const notes: string[] = [];

    // 坐山宫位特殊评估
    if (isSitting) {
      if (palace.needs === 'sand') {
        palaceScore += 15;
        notes.push(`坐山${palace.direction}方宜砂（高大），坐山得砂主丁旺`);
        auspicious.push(`${palace.direction}方（坐山·宜砂）`);
      } else {
        palaceScore -= 5;
        notes.push(`坐山${palace.direction}方宜水，需有水或低开阔`);
      }
    }

    // 朝向宫位特殊评估
    if (isFacing) {
      if (palace.needs === 'water') {
        palaceScore += 12;
        notes.push(`朝向${palace.direction}方宜水（低洼），明堂见水主财旺`);
        auspicious.push(`${palace.direction}方（朝向·宜水）`);
      } else {
        palaceScore -= 5;
        notes.push(`朝向${palace.direction}方宜砂，门前有高大建筑`);
      }
    }

    // 通用砂水要求
    if (palace.needs === 'water') {
      recommendations.push(`${palace.direction}（${palace.palace}·${palace.guaName}卦）：宜水——需低洼开阔或见水`);
    } else {
      recommendations.push(`${palace.direction}（${palace.palace}·${palace.guaName}卦）：宜砂——需高大建筑或山丘`);
    }

    score += Math.round((palaceScore - 50) / 8);

    palaceResults.push({
      palace: palace.palace,
      direction: palace.direction,
      guaName: palace.guaName,
      needs: palace.needs,
      isSitting,
      isFacing,
      score: palaceScore,
      notes: notes.join('；'),
    });
  }

  // 坐向配合特别评估
  const sitPalace = PALACE_REQUIREMENTS.find(p => p.guaName === sitGua);
  const facPalace = PALACE_REQUIREMENTS.find(p => p.guaName === facGua);

  if (sitPalace && facPalace) {
    if (sitPalace.needs === 'sand' && facPalace.needs === 'water') {
      score += 10;
      recommendations.push('坐山宜砂、朝向宜水，砂水配合得当，为金锁玉关上佳格局');
    } else if (sitPalace.needs === 'water' && facPalace.needs === 'sand') {
      score -= 5;
      recommendations.push('坐山宜水、朝向宜砂，砂水反配，需通过布局调整');
    }
  }

  return {
    score: Math.max(0, Math.min(100, score)),
    palaceResults,
    auspicious,
    inauspicious,
    recommendations,
  };
}

// ===== 插件导出 =====

export const jinsuoPlugin: FengshuiSchoolPlugin = {
  school: 'jinsuo',
  name: '金锁玉关',

  analyze(input: YangHouseInput | YinHouseInput): SchoolResult {
    const yangInput = input as YangHouseInput;
    /**
     * B5619：**必须传原始输入**。旧写法先 `|| '子'` / `|| '午'` 归一，再查 `MOUNTAIN_TO_GUA`，
     * 于是 `traceMountainFallback('gua', …)` 是**死代码**（B5617/B5618 同型第三次）。
     * 缺坐向时九宫砂水要求会整体错位（"坐山方宜砂 +15"挂到坎宫）。
     */
    const sittingInput = String(yangInput.sitting ?? '');
    const facingInput = String(yangInput.facing ?? '');
    const sittingResolved = Boolean(MOUNTAIN_TO_GUA[sittingInput]);
    const facingResolved = Boolean(MOUNTAIN_TO_GUA[facingInput]);
    const sitting = sittingResolved ? sittingInput : '子';
    const facing = facingResolved ? facingInput : '午';

    const result = analyzeJinsuo(
      sittingResolved ? sitting : sittingInput,
      facingResolved ? facing : facingInput,
    );
    const sandWater24 = analyze24MountainSandWater(sitting);

    return {
      school: 'jinsuo',
      schoolName: '金锁玉关',
      score: result.score,
      details: {
        palaces: result.palaceResults,
        sandWater24: sandWater24.mountains,
        criticalPositions: sandWater24.criticalPositions,
        /** B5619：坐向来源（与 B5615–B5618 同构） */
        sittingProvenance: {
          source: sittingResolved && facingResolved ? 'input' : 'assumed',
          assumed: !(sittingResolved && facingResolved),
          assumedSitting: !sittingResolved,
          assumedFacing: !facingResolved,
        },
        ...((sittingResolved && facingResolved)
          ? {}
          : {
              provenanceNote: `未提供坐向（坐山「${sittingInput || '空'}」/向「${facingInput || '空'}」），金锁盘按子山午向推演——九宫砂水要求与吉方结论仅供参考`,
            }),
      },
      auspicious: result.auspicious,
      inauspicious: result.inauspicious,
      recommendations: [
        ...((sittingResolved && facingResolved)
          ? []
          : ['坐向未提供，本盘按子山午向推演，金锁玉关砂水结论仅供参照（补填坐向后重算）']),
        ...result.recommendations,
      ],
      passages: [
        '金锁玉关经',
        '过路阴阳·砂水篇',
      ],
      sourceVerification: 'inferred',
    };
  },
};
