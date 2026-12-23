/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 皇极经世 · 体用关系分析
 * 基于本命卦（体卦）与值年卦（用卦）的五行生克制化
 * 参考邵雍《梅花易数》体用论
 *
 * 体用关系：
 *   体生用 → 泄气，耗费精力
 *   用生体 → 得助，有利
 *   体克用 → 可得，费力可得
 *   用克体 → 受制，不利
 *   比和   → 平稳
 */

import {
  HEXAGRAMS,
  HEXAGRAM_MAP,
  TRIGRAM_ELEMENT,
  type HexagramData,
} from './huangji_hexagrams.ts';
import { SHENG, KE } from './huangji_utils.ts';

// ═══════════════════════════════════════════
// 类型声明
// ═══════════════════════════════════════════

export type TiyongRelation = '生' | '克' | '比和' | '泄' | '耗';

export interface TiyongAnalysis {
  tiGua: string;            // 体卦（本命卦）名
  yongGua: string;          // 用卦（值年卦）名
  relation: TiyongRelation; // 体用关系
  relationDesc: string;     // 关系全称
  tiElement: string;        // 体卦五行
  yongElement: string;      // 用卦五行
  analysis: {
    summary: string;        // 体用关系总结
    career: string;         // 对事业的影响
    wealth: string;         // 对财运的影响
    health: string;         // 对健康的影响
  };
  score: number;            // 体用评分 0-100
  tiGuaData: HexagramData;  // 体卦完整数据
  yongGuaData: HexagramData; // 用卦完整数据
}

/** 体用关系详细结果（含互卦分析） */
export interface FullTiyongAnalysis extends TiyongAnalysis {
  huGua: string;            // 互卦名
  huElement: string;        // 互卦五行
  huRelation: TiyongRelation; // 互卦与体卦关系
  bianGua: string;          // 变卦名（用卦变爻后）
  bianElement: string;      // 变卦五行
  bianRelation: TiyongRelation; // 变卦与体卦关系
  overallFortune: '大吉' | '吉' | '平' | '凶' | '大凶';
}

// ═══════════════════════════════════════════
// 五行关系常量
// ═══════════════════════════════════════════

// SHENG / KE 五行生克常量统一从 huangji_utils 导入

/** 五行被生：B生A → A得生 */
const BEI_SHENG: Record<string, string> = {
  '金': '土', '水': '金', '木': '水', '火': '木', '土': '火',
};

/** 五行被克：B克A */
const BEI_KE: Record<string, string> = {
  '金': '火', '水': '土', '木': '金', '火': '水', '土': '木',
};

// ═══════════════════════════════════════════
// 核心关系判定
// ═══════════════════════════════════════════

/**
 * 判定体用五行关系
 * @param tiElem 体卦五行
 * @param yongElem 用卦五行
 */
function determineRelation(tiElem: string, yongElem: string): { relation: TiyongRelation; desc: string } {
  if (tiElem === yongElem) {
    return { relation: '比和', desc: `${tiElem}与${yongElem}比和，体用同气` };
  }
  // 体生用：tiElem 生 yongElem
  if (SHENG[tiElem] === yongElem) {
    return { relation: '泄', desc: `体${tiElem}生用${yongElem}，体气外泄` };
  }
  // 用生体：yongElem 生 tiElem
  if (BEI_SHENG[tiElem] === yongElem) {
    return { relation: '生', desc: `用${yongElem}生体${tiElem}，体得生助` };
  }
  // 体克用：tiElem 克 yongElem
  if (KE[tiElem] === yongElem) {
    return { relation: '耗', desc: `体${tiElem}克用${yongElem}，费力可得` };
  }
  // 用克体：yongElem 克 tiElem
  if (BEI_KE[tiElem] === yongElem) {
    return { relation: '克', desc: `用${yongElem}克体${tiElem}，体受克制` };
  }
  return { relation: '比和', desc: `${tiElem}与${yongElem}关系不明` };
}

/**
 * 获取卦的五行属性（取上卦五行为主）
 */
function getHexagramElement(hex: HexagramData): string {
  // B3963：五行查不到 ⇒ 空串（不再兜「土」；下游已按空串走“不判定”分支）
  return hex.element || TRIGRAM_ELEMENT[hex.upperTrigram] || '';
}

/**
 * 推导互卦
 * 互卦取法：二三四爻为下卦，三四五爻为上卦
 */
function deriveHuGua(hex: HexagramData): HexagramData {
  const xiantianOrder = ['乾', '兑', '离', '震', '巽', '坎', '艮', '坤'];
  const upperIdx = xiantianOrder.indexOf(hex.upperTrigram);
  const lowerIdx = xiantianOrder.indexOf(hex.lowerTrigram);
  if (upperIdx === -1 || lowerIdx === -1) return hex;

  // 六爻二进制：bit0=初爻(下), ..., bit5=上爻
  const bits = (upperIdx << 3) | lowerIdx;

  // 互卦下卦 = 2,3,4爻 (bit1,bit2,bit3)
  const huLower = ((bits >> 1) & 0x1) | ((bits >> 1) & 0x2) | ((bits >> 1) & 0x4);
  // 互卦上卦 = 3,4,5爻 (bit2,bit3,bit4)
  const huUpper = ((bits >> 2) & 0x1) | ((bits >> 2) & 0x2) | ((bits >> 2) & 0x4);

  const huUpperName = xiantianOrder[huUpper] || hex.upperTrigram;
  const huLowerName = xiantianOrder[huLower] || hex.lowerTrigram;

  return HEXAGRAMS.find(
    g => g.upperTrigram === huUpperName && g.lowerTrigram === huLowerName,
  ) || hex;
}

/**
 * 推导变卦（用卦指定爻位变）
 */
function deriveBianGua(hex: HexagramData, bianYao: number): HexagramData {
  const xiantianOrder = ['乾', '兑', '离', '震', '巽', '坎', '艮', '坤'];
  const upperIdx = xiantianOrder.indexOf(hex.upperTrigram);
  const lowerIdx = xiantianOrder.indexOf(hex.lowerTrigram);
  if (upperIdx === -1 || lowerIdx === -1) return hex;

  let bits = (upperIdx << 3) | lowerIdx;
  bits ^= (1 << (bianYao - 1));

  const newLower = bits & 0x7;
  const newUpper = (bits >> 3) & 0x7;
  const newUpperName = xiantianOrder[newUpper] || hex.upperTrigram;
  const newLowerName = xiantianOrder[newLower] || hex.lowerTrigram;

  return HEXAGRAMS.find(
    g => g.upperTrigram === newUpperName && g.lowerTrigram === newLowerName,
  ) || hex;
}

// ═══════════════════════════════════════════
// 体用分析文本库
// ═══════════════════════════════════════════

/** 各关系的事业/财运/健康/总结文本 */
const RELATION_TEXTS: Record<TiyongRelation, {
  summary: string[];
  career: string[];
  wealth: string[];
  health: string[];
  baseScore: number;
}> = {
  '生': {
    summary: [
      '用卦生体卦，外缘助力，运势得生扶，诸事顺遂。',
      '用生体为得助之象，天时地利人和齐聚，贵人运旺。',
      '体卦得用卦之生，如鱼得水，外部环境对自身有利。',
    ],
    career: [
      '事业得贵人提携，晋升机遇频现，宜主动出击把握。',
      '工作顺遂，上级赏识，同事和睦，合作有成。',
      '创业得助力，项目推进顺利，宜扩大规模。',
    ],
    wealth: [
      '财运亨通，正偏财俱佳，投资收益丰厚。',
      '进财渠道多元，意外之财可期，理财得法。',
      '财源广进，合作生财，宜积极拓展业务。',
    ],
    health: [
      '身心康泰，精力充沛，旧疾有望痊愈。',
      '体魄强健，免疫力提升，宜坚持锻炼保持。',
      '健康状况良好，注意养生可延年益寿。',
    ],
    baseScore: 82,
  },
  '克': {
    summary: [
      '用卦克体卦，外力压制，运势受制，宜韬光养晦。',
      '用克体为受制之象，外部环境对自身不利，压力增大。',
      '体卦被用卦所克，如逆水行舟，须加倍谨慎应对。',
    ],
    career: [
      '事业受阻，竞争激烈，小人暗算，宜低调行事。',
      '工作压力大，上司苛责，同事关系紧张，需忍让。',
      '创业遇阻碍，合作方不可靠，宜暂缓扩张。',
    ],
    wealth: [
      '财运低迷，破财风险高，投资宜保守。',
      '进财困难，开支增大，需严控预算防漏财。',
      '偏财不利，赌博投机必损，宜守正财。',
    ],
    health: [
      '身心疲惫，压力过大，注意防范旧疾复发。',
      '免疫力下降，易感外邪，宜加强营养休息。',
      '健康亮红灯，需定期体检，防患于未然。',
    ],
    baseScore: 35,
  },
  '比和': {
    summary: [
      '体用比和，运势平稳，不偏不倚，宜守成。',
      '比和之象，内外和谐，运势中庸，无大起落。',
      '体用同气，如镜照影，平顺安稳，宜稳中求进。',
    ],
    career: [
      '事业平稳发展，无大突破亦无大挫折，宜深耕。',
      '工作按部就班，团队协作顺畅，宜巩固现有成果。',
      '创业守成为上，不宜冒进，宜优化内部管理。',
    ],
    wealth: [
      '财运平稳，收支平衡，无大进大出。',
      '正财稳定，偏财一般，宜稳健理财。',
      '财不大来亦不大去，适合储蓄积累。',
    ],
    health: [
      '健康状况平稳，无大碍，宜保持规律作息。',
      '身体素质中等，注意季节交替时保养。',
      '心理健康良好，情绪稳定，宜培养兴趣爱好。',
    ],
    baseScore: 62,
  },
  '泄': {
    summary: [
      '体卦生用卦，体气外泄，精力外耗，付出多于回报。',
      '体生用为泄气之象，自身付出虽多但收获有限。',
      '体卦之气流向用卦，如泉水外涌，需防精力透支。',
    ],
    career: [
      '工作付出多但回报有限，宜量力而行避免过劳。',
      '事业投入大但见效慢，需耐心等待成果。',
      '乐于助人但需注意自身，防被利用消耗。',
    ],
    wealth: [
      '开支增大，财来财去，宜节俭防漏。',
      '投资回报低于预期，需谨慎评估风险。',
      '借钱予人恐难收回，宜量力施助。',
    ],
    health: [
      '精力透支，易疲劳，需注意休息补充元气。',
      '体力消耗大，注意营养均衡，防亚健康。',
      '心火旺盛，宜清淡饮食，调养脾胃。',
    ],
    baseScore: 48,
  },
  '耗': {
    summary: [
      '体卦克用卦，费力可得，如以力取物，虽得亦劳。',
      '体克用为耗气之象，虽能克制但自身消耗亦大。',
      '以体之力克服用卦，如搬石填海，费力而后可得。',
    ],
    career: [
      '事业需加倍努力方可有成，竞争激烈但能胜出。',
      '工作中虽有主导权但需耗费大量心力，宜合理分配精力。',
      '创业初期艰难，但凭实力可逐步打开局面。',
    ],
    wealth: [
      '求财费力，需付出大量劳动方可有所得。',
      '投资需深入研究方可获利，盲目则损。',
      '正财靠辛勤劳动获得，非轻易之财。',
    ],
    health: [
      '因劳累过度而伤身，需注意劳逸结合。',
      '体力消耗较大，宜适当进补，防气血两亏。',
      '争强好胜易致肝火旺盛，宜调心养性。',
    ],
    baseScore: 52,
  },
};

// ═══════════════════════════════════════════
// 评分微调
// ═══════════════════════════════════════════

/**
 * 根据卦气分差值微调评分
 */
function calcScoreModifier(tiEnergy: number, yongEnergy: number, relation: TiyongRelation): number {
  const diff = yongEnergy - tiEnergy;

  switch (relation) {
    case '生':
      // 用卦越强，生体越有力 → 正修正
      return Math.round(Math.max(-10, Math.min(10, diff * 0.15)));
    case '克':
      // 用卦越强，克体越重 → 负修正
      return Math.round(Math.max(-15, Math.min(5, -diff * 0.2)));
    case '比和':
      // 能量越接近越稳 → 差值小则正修正
      return Math.round(Math.max(-5, Math.min(5, 5 - Math.abs(diff) * 0.1)));
    case '泄':
      // 用卦越强，泄体越重 → 负修正
      return Math.round(Math.max(-10, Math.min(5, -diff * 0.12)));
    case '耗':
      // 体卦越强，耗用越易 → 正修正
      return Math.round(Math.max(-5, Math.min(10, diff * 0.1)));
    default:
      return 0;
  }
}

// ═══════════════════════════════════════════
// 主函数
// ═══════════════════════════════════════════

/**
 * 分析体用关系（基础版）
 * @param birthHexagramName 本命卦（体卦）名
 * @param yearHexagramName 值年卦（用卦）名
 * @returns TiyongAnalysis
 */
export function analyzeTiyong(birthHexagramName: string, yearHexagramName: string): TiyongAnalysis {
  const tiGuaData = HEXAGRAM_MAP[birthHexagramName] || HEXAGRAMS[0];
  const yongGuaData = HEXAGRAM_MAP[yearHexagramName] || HEXAGRAMS[0];

  const tiElement = getHexagramElement(tiGuaData);
  const yongElement = getHexagramElement(yongGuaData);

  const { relation, desc } = determineRelation(tiElement, yongElement);
  const texts = RELATION_TEXTS[relation];

  // 随机选择文本（基于卦序确定性选择，避免随机）
  const textIdx = (tiGuaData.number + yongGuaData.number) % texts.summary.length;
  const scoreMod = calcScoreModifier(tiGuaData.energy, yongGuaData.energy, relation);
  const score = Math.max(0, Math.min(100, texts.baseScore + scoreMod));

  return {
    tiGua: birthHexagramName,
    yongGua: yearHexagramName,
    relation,
    relationDesc: desc,
    tiElement,
    yongElement,
    analysis: {
      summary: texts.summary[textIdx],
      career: texts.career[textIdx],
      wealth: texts.wealth[textIdx],
      health: texts.health[textIdx],
    },
    score,
    tiGuaData,
    yongGuaData,
  };
}

/**
 * 完整体用分析（含互卦、变卦）
 * @param birthHexagramName 本命卦名
 * @param yearHexagramName 值年卦名
 * @param bianYao 变爻位（1-6），可选
 * @returns FullTiyongAnalysis
 */
export function analyzeFullTiyong(
  birthHexagramName: string,
  yearHexagramName: string,
  bianYao?: number,
): FullTiyongAnalysis {
  const base = analyzeTiyong(birthHexagramName, yearHexagramName);

  // 互卦分析（基于用卦）
  const huGua = deriveHuGua(base.yongGuaData);
  const huElement = getHexagramElement(huGua);
  const huRel = determineRelation(base.tiElement, huElement);

  // 变卦分析
  const effectiveBianYao = bianYao ?? 1;
  const bianGua = deriveBianGua(base.yongGuaData, effectiveBianYao);
  const bianElement = getHexagramElement(bianGua);
  const bianRel = determineRelation(base.tiElement, bianElement);

  // 综合运势判定
  const totalScore = base.score * 0.6 + RELATION_TEXTS[huRel.relation].baseScore * 0.2 + RELATION_TEXTS[bianRel.relation].baseScore * 0.2;
  let overallFortune: FullTiyongAnalysis['overallFortune'];
  if (totalScore >= 78) overallFortune = '大吉';
  else if (totalScore >= 62) overallFortune = '吉';
  else if (totalScore >= 45) overallFortune = '平';
  else if (totalScore >= 30) overallFortune = '凶';
  else overallFortune = '大凶';

  return {
    ...base,
    huGua: huGua.name,
    huElement,
    huRelation: huRel.relation,
    bianGua: bianGua.name,
    bianElement,
    bianRelation: bianRel.relation,
    overallFortune,
  };
}

/**
 * 批量分析：本命卦与多个值年卦的体用关系
 * @param birthHexagramName 本命卦名
 * @param yearHexagramNames 值年卦名数组
 */
export function batchAnalyzeTiyong(
  birthHexagramName: string,
  yearHexagramNames: string[],
): TiyongAnalysis[] {
  return yearHexagramNames.map(name => analyzeTiyong(birthHexagramName, name));
}

/**
 * 获取所有64卦与指定本命卦的体用关系概览
 * @param birthHexagramName 本命卦名
 */
export function getTiyongOverview(birthHexagramName: string): Record<string, TiyongRelation> {
  const result: Record<string, TiyongRelation> = {};
  for (const hex of HEXAGRAMS) {
    const analysis = analyzeTiyong(birthHexagramName, hex.name);
    result[hex.name] = analysis.relation;
  }
  return result;
}
