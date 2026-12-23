/**
 * 形法派风水引擎
 *
 * 核心算法：
 * 1. 道路与穴场关系（冲/射/环抱/反弓）
 * 2. 水体形态（玉带环腰/反弓水/直冲水）
 * 3. 建筑间关系（角煞/天斩煞/穿心煞）
 * 4. 山形配合法则
 */

import type { FengshuiSchoolPlugin, YangHouseInput, YinHouseInput, SchoolResult } from '../types';
import { MOUNTAIN_WUXING } from '../constants';

// ===== 形法规则库 =====

interface XingfaRule {
  pattern: string;
  condition: string;
  auspicious: boolean;
  severity: number;   // 0-10，数字越大影响越强
  advice: string;
  keywords: string[];
}

const XINGFA_RULES: XingfaRule[] = [
  // 道路相关
  { pattern: '路冲', condition: 'straight_road_facing', auspicious: false, severity: 9, advice: '宜设照壁或泰山石化解', keywords: ['路冲', '直路', '冲门', '直冲'] },
  { pattern: '环抱路', condition: 'curved_road_embracing', auspicious: true, severity: 3, advice: '道路环抱有情，吉利', keywords: ['环抱', '弯路', '有情'] },
  { pattern: '反弓路', condition: 'curved_road_receding', auspicious: false, severity: 7, advice: '反弓无情，宜种植化煞', keywords: ['反弓', '弓背', '反弓路'] },
  { pattern: '剪刀路', condition: 'fork_road', auspicious: false, severity: 8, advice: '路分两叉如剪刀，宜设屏风遮挡', keywords: ['剪刀', '分叉', '叉路'] },
  { pattern: '井字路', condition: 'cross_road', auspicious: false, severity: 5, advice: '四面来冲，主不安', keywords: ['井字', '十字', '交叉'] },

  // 水体相关
  { pattern: '玉带环腰', condition: 'curved_water_embracing', auspicious: true, severity: 5, advice: '玉带环腰，大吉大利', keywords: ['玉带', '环腰', '环抱水'] },
  { pattern: '反弓水', condition: 'curved_water_receding', auspicious: false, severity: 7, advice: '反弓水无情，主破财', keywords: ['反弓水', '水反弓', '弓背水'] },
  { pattern: '直冲水', condition: 'straight_water', auspicious: false, severity: 8, advice: '水直冲，主凶灾', keywords: ['直冲水', '水冲', '水直射'] },
  { pattern: '聚水', condition: 'water_gathering', auspicious: true, severity: 4, advice: '水聚明堂，主财运', keywords: ['聚水', '水池', '湖泊', '塘'] },
  { pattern: '瀑布声', condition: 'waterfall_nearby', auspicious: false, severity: 6, advice: '水声如哭，主忧事', keywords: ['瀑布', '水声', '急流'] },

  // 建筑间关系
  { pattern: '天斩煞', condition: 'gap_between_buildings', auspicious: false, severity: 8, advice: '两楼间隙风煞，宜遮挡化解', keywords: ['天斩', '两楼间', '缝隙'] },
  { pattern: '角煞', condition: 'building_corner_facing', auspicious: false, severity: 7, advice: '屋角冲射，宜用八卦镜化解', keywords: ['角煞', '屋角', '墙角', '尖角'] },
  { pattern: '穿心煞', condition: 'door_alignment', auspicious: false, severity: 8, advice: '前后门直线相通，宜设屏风', keywords: ['穿心', '三门一线', '直通'] },
  { pattern: '探头煞', condition: 'protruding_structure', auspicious: false, severity: 5, advice: '探头之物，主小人', keywords: ['探头', '突出', '探出'] },
  { pattern: '镰刀煞', condition: 'overpass_nearby', auspicious: false, severity: 7, advice: '高架桥如镰刀，主伤灾', keywords: ['镰刀', '高架', '天桥', '立交'] },
  { pattern: '孤峰煞', condition: 'isolated_tall', auspicious: false, severity: 6, advice: '孤高无依，主孤独', keywords: ['孤峰', '独高', '孤楼'] },
  { pattern: '对堂煞', condition: 'large_open_space', auspicious: false, severity: 4, advice: '明堂过大无聚气', keywords: ['对堂', '空旷', '无聚'] },

  // 山形配合
  { pattern: '朝案端正', condition: 'proper_table_mountain', auspicious: true, severity: 4, advice: '朝案有情，主官贵', keywords: ['朝山', '案山', '端正'] },
  { pattern: '龙虎环抱', condition: 'balanced_sides', auspicious: true, severity: 5, advice: '左右砂手环抱，大吉', keywords: ['龙虎', '环抱', '砂手', '青龙', '白虎'] },
  { pattern: '玄武高耸', condition: 'tall_backing', auspicious: true, severity: 4, advice: '后方有靠，主贵人', keywords: ['靠山', '后方高', '玄武'] },
  { pattern: '朱雀开阔', condition: 'open_front', auspicious: true, severity: 3, advice: '前方开阔，主发展', keywords: ['开阔', '明堂', '前方宽'] },
  { pattern: '逼压煞', condition: 'oppressive_nearby', auspicious: false, severity: 7, advice: '近处高大逼压，主困顿', keywords: ['逼压', '逼仄', '压迫'] },
  { pattern: '探头山', condition: 'peeking_mountain', auspicious: false, severity: 5, advice: '探头之山，主盗贼', keywords: ['探头山', '贼山', '窥探'] },
];

// ===== 核心算法 =====

/** 匹配形法规则 */
function matchRules(buildingDesc: string, surroundDesc: string): {
  matched: Array<{ rule: XingfaRule; evidence: string[] }>;
} {
  const combined = buildingDesc + ' ' + surroundDesc;
  const matched: Array<{ rule: XingfaRule; evidence: string[] }> = [];

  for (const rule of XINGFA_RULES) {
    const hits = rule.keywords.filter(kw => combined.includes(kw));
    if (hits.length > 0) {
      matched.push({ rule, evidence: hits });
    }
  }

  return { matched };
}

/** 四象评估（简化版，基于描述文本） */
function evaluateFourSymbols(surroundDesc: string, sitting: string): {
  scores: Record<string, number>;
  notes: string[];
} {
  const scores: Record<string, number> = {
    '青龙': 50, '白虎': 50, '朱雀': 50, '玄武': 50,
  };
  const notes: string[] = [];
  const sitEl = MOUNTAIN_WUXING[sitting] || '水';

  // 简单基于描述的关键词评估
  if (surroundDesc.includes('左高') || surroundDesc.includes('青龙')) {
    scores['青龙'] += 20;
    notes.push('左方（青龙）较高，符合要求');
  }
  if (surroundDesc.includes('右高') || surroundDesc.includes('白虎高')) {
    scores['白虎'] += 15;
    notes.push('右方（白虎）较高，白虎宜低');
  }
  if (surroundDesc.includes('后高') || surroundDesc.includes('靠山')) {
    scores['玄武'] += 20;
    notes.push('后方（玄武）有靠，吉利');
  }
  if (surroundDesc.includes('前低') || surroundDesc.includes('开阔')) {
    scores['朱雀'] += 15;
    notes.push('前方（朱雀）开阔，吉利');
  }

  // 坐山五行加成
  if (sitEl === '土' || sitEl === '金') {
    scores['玄武'] += 5; // 土金坐山利靠山
  }

  for (const key of Object.keys(scores)) {
    scores[key] = Math.max(0, Math.min(100, scores[key]));
  }

  return { scores, notes };
}

/** 形法派综合分析 */
function analyzeXingfa(input: YangHouseInput): SchoolResult {
  const buildingDesc = input.buildingDescription || '';
  const surroundDesc = input.surroundingDescription || '';
  const sitting = input.sitting || '子';

  const { matched } = matchRules(buildingDesc, surroundDesc);
  const fourSymbols = evaluateFourSymbols(surroundDesc, sitting);

  let score = 50;
  const auspicious: string[] = [];
  const inauspicious: string[] = [];
  const recommendations: string[] = [];
  const matchedPatterns: Array<Record<string, unknown>> = [];

  // 规则匹配评分
  for (const { rule, evidence } of matched) {
    matchedPatterns.push({
      pattern: rule.pattern,
      auspicious: rule.auspicious,
      severity: rule.severity,
      advice: rule.advice,
      evidence,
    });

    if (rule.auspicious) {
      const gain = rule.severity * 3;
      score += gain;
      auspicious.push(`${rule.pattern}：${rule.advice}`);
    } else {
      const loss = rule.severity * 2;
      score -= loss;
      inauspicious.push(`${rule.pattern}（严重度${rule.severity}/10）`);
      recommendations.push(rule.advice);
    }
  }

  // 四象评分
  const fourAvg = Object.values(fourSymbols.scores).reduce((a, b) => a + b, 0) / 4;
  score += (fourAvg - 50) * 0.3;

  for (const note of fourSymbols.notes) {
    recommendations.push(note);
  }

  // 综合建议
  const shaCount = matched.filter(m => !m.rule.auspicious).length;
  const jiCount = matched.filter(m => m.rule.auspicious).length;

  if (shaCount > 3) {
    recommendations.push('形煞较多，建议请专业风水师实地勘察并综合化解');
  }
  if (shaCount === 0 && jiCount === 0 && buildingDesc && surroundDesc) {
    recommendations.push('未检测到明显形法特征，建议结合理气派进行深入分析');
  }
  if (jiCount > shaCount) {
    recommendations.push('形法格局总体良好，注意保持现有有利格局');
  }

  score = Math.max(0, Math.min(100, Math.round(score)));

  return {
    school: 'xingfa',
    schoolName: '形法派',
    score,
    details: {
      matchedPatterns,
      fourSymbols: fourSymbols.scores,
      totalMatched: matched.length,
      auspiciousCount: jiCount,
      inauspiciousCount: shaCount,
    },
    auspicious,
    inauspicious,
    recommendations,
    passages: [
      '葬书·形势篇',
      '撼龙经·峦头论',
      '雪心赋·形法',
    ],
    sourceVerification: 'inferred',
  };
}

// ===== 插件导出 =====

export const xingfaPlugin: FengshuiSchoolPlugin = {
  school: 'xingfa',
  name: '形法派',
  analyze(input: YangHouseInput | YinHouseInput): SchoolResult {
    return analyzeXingfa(input as YangHouseInput);
  },
};
