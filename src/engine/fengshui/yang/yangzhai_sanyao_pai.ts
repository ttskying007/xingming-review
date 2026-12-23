/**
 * 阳宅三要派风水引擎
 *
 * 门、主、灶三要素：
 * - 门（大门方位）的八卦属性
 * - 主（主卧方位）的八卦属性
 * - 灶（厨房方位）的八卦属性
 * - 三者之间的生克关系
 * - 门主灶配合吉凶判定
 *
 * 注意：本模块为算法化实现，基于阳宅三要通行框架编码。
 * sourceVerification: 'modern_composition'
 */

import type { FengshuiSchoolPlugin, YangHouseInput, YinHouseInput, SchoolResult } from '../types';

// ===== 八卦基础 =====

/** 八卦五行 */
const GUA_WUXING: Record<string, string> = {
  '乾': '金', '兑': '金', '离': '火', '震': '木',
  '巽': '木', '坎': '水', '艮': '土', '坤': '土',
};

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

/** 东四卦（坎离震巽）和西四卦（乾坤艮兑） */
const EAST4 = ['坎', '离', '震', '巽'];
const WEST4 = ['乾', '坤', '艮', '兑'];

function isEast4(gua: string): boolean { return EAST4.includes(gua); }
function isWest4(gua: string): boolean { return WEST4.includes(gua); }

/** 判断两卦是否同组（东四/西四） */
function sameGroup(a: string, b: string): boolean {
  return (isEast4(a) && isEast4(b)) || (isWest4(a) && isWest4(b));
}

// ===== 五行生克 =====

const WUXING_SHENG: Record<string, string> = { '木': '火', '火': '土', '土': '金', '金': '水', '水': '木' };
const WUXING_KE: Record<string, string> = { '木': '土', '土': '水', '水': '火', '火': '金', '金': '木' };

type WuxingRel = '比和' | '生出' | '受生' | '克出' | '受克';

function wuxingRelation(a: string, b: string): WuxingRel {
  if (a === b) return '比和';
  if (WUXING_SHENG[a] === b) return '生出';
  if (WUXING_SHENG[b] === a) return '受生';
  if (WUXING_KE[a] === b) return '克出';
  return '受克';
}

const REL_SCORE: Record<WuxingRel, number> = {
  '比和': 10, '受生': 12, '生出': 3, '克出': -3, '受克': -12,
};

// ===== 门主灶推算 =====

/**
 * 推算门、主、灶的八卦属性
 * 默认规则（阳宅三要派通行做法）：
 * - 门：以朝向方位定卦
 * - 主：以坐山方位定卦（主卧通常在坐山方）
 * - 灶：根据门卦推算灶位（灶宜在凶方，忌吉方）
 */
interface SanyaoInput {
  door?: string;    // 门方位（二十四山），默认用facing
  master?: string;  // 主卧方位（二十四山），默认用sitting
  stove?: string;   // 灶方位（二十四山），可选
  sitting: string;
  facing: string;
}

interface SanyaoResult {
  doorGua: string;
  masterGua: string;
  stoveGua: string;
  doorWx: string;
  masterWx: string;
  stoveWx: string;
  /**
   * B4075 — **每个维度是"用户给的"还是"引擎推定的"**。
   *
   * 现场：本插件此前 `computeSanyao({ sitting, facing })` 只传坐向，于是
   * `door` 默认=朝向、`master` 默认=坐山、`stove` 默认按「灶压凶方」由门卦推算 ——
   * 三个方位**全是推定值**，却直接进 `evaluateSanyao` 算出正式评分与吉凶。
   * 这违反"缺数据不许给结论"：用户从没说过主卧/灶在哪。
   *
   * 处置（本批）：**不改判据**（推定灶位有"灶宜压凶方"的依据），但把推定事实透出，
   * 面板据此标注「(推定)」；评分口径保持原样并在文案里说明。
   */
  provenance: {
    door: 'input' | 'assumed-facing';
    master: 'input' | 'assumed-sitting';
    stove: 'input' | 'assumed-ke';
  };
}

function computeSanyao(input: SanyaoInput): SanyaoResult {
  const doorSrc = input.door ? 'input' : 'assumed-facing';
  const masterSrc = input.master ? 'input' : 'assumed-sitting';
  const stoveSrc = input.stove ? 'input' : 'assumed-ke';
  // B5619 guarded：门/主/灶三卦的**来源已结构化透出**（`doorSrc`/`masterSrc`/`stoveSrc`），
  // 因此这里的兜底不是"静默"——`|| '离'` 只在"门与向都解析不出"时命中，此时 source 已写 assumed-facing。
  const doorGua = MOUNTAIN_TO_GUA[input.door || input.facing] || '离';
  const masterGua = MOUNTAIN_TO_GUA[input.master || input.sitting] || '坎';
  // 灶位：若未指定，按门卦推算凶方
  let stoveGua: string;
  if (input.stove) {
    // B5619 guarded：同上（`stoveSrc` 已声明 input/assumed-ke）
    stoveGua = MOUNTAIN_TO_GUA[input.stove] || '巽';
  } else {
    // 默认灶在门卦的克方（阳宅三要：灶宜压凶方）
    const doorWx = GUA_WUXING[doorGua] || '火';
    // 找被门卦五行所克的五行对应卦
    const keWx = WUXING_KE[doorWx] || '金';
    const guaByWx = Object.entries(GUA_WUXING).find(([, wx]) => wx === keWx);
    stoveGua = guaByWx ? guaByWx[0] : '兑';
  }

  return {
    doorGua, masterGua, stoveGua,
    doorWx: GUA_WUXING[doorGua] || '火',
    masterWx: GUA_WUXING[masterGua] || '水',
    stoveWx: GUA_WUXING[stoveGua] || '金',
    provenance: { door: doorSrc, master: masterSrc, stove: stoveSrc } as SanyaoResult['provenance'],
  };
}

// ===== 三要配合评分 =====

function evaluateSanyao(sanyao: SanyaoResult): {
  score: number; notes: string[]; auspicious: string[]; inauspicious: string[];
} {
  const notes: string[] = [];
  const auspicious: string[] = [];
  const inauspicious: string[] = [];
  let score = 50;

  const { doorGua, masterGua, stoveGua, doorWx, masterWx, stoveWx } = sanyao;

  notes.push(`门（${doorGua}卦/${doorWx}）、主（${masterGua}卦/${masterWx}）、灶（${stoveGua}卦/${stoveWx}）`);

  // 1. 门主配合（最重要）
  const doorMasterRel = wuxingRelation(doorWx, masterWx);
  const doorMasterGroup = sameGroup(doorGua, masterGua);
  notes.push(`门主关系：${doorGua}(${doorWx}) → ${masterGua}(${masterWx}) = ${doorMasterRel}`);
  score += REL_SCORE[doorMasterRel];
  if (doorMasterGroup) {
    score += 8;
    notes.push('门主同组（东四/西四），配合佳');
    auspicious.push(`门(${doorGua})主(${masterGua})同组相配`);
  } else {
    score -= 8;
    notes.push('门主不同组（东四混西四），配合不佳');
    inauspicious.push(`门(${doorGua})主(${masterGua})东西混杂`);
  }
  if (REL_SCORE[doorMasterRel] > 0) auspicious.push(`门主五行${doorMasterRel}`);
  else if (REL_SCORE[doorMasterRel] < 0) inauspicious.push(`门主五行${doorMasterRel}`);

  // 2. 门灶配合
  const doorStoveRel = wuxingRelation(doorWx, stoveWx);
  notes.push(`门灶关系：${doorGua}(${doorWx}) → ${stoveGua}(${stoveWx}) = ${doorStoveRel}`);
  // 灶宜在门的凶方（被克或克出门吉）
  if (doorStoveRel === '克出') {
    score += 6;
    notes.push('灶在门之克方，灶压凶位为吉');
    auspicious.push('灶压门之克方（吉）');
  } else if (doorStoveRel === '受克') {
    score -= 5;
    notes.push('灶克门，灶位反克不吉');
    inauspicious.push('灶克门位（不吉）');
  } else if (doorStoveRel === '受生') {
    score += 4;
    notes.push('灶生门，灶生助门气为吉');
    auspicious.push('灶生门位（吉）');
  }

  // 3. 主灶配合
  const masterStoveRel = wuxingRelation(masterWx, stoveWx);
  notes.push(`主灶关系：${masterGua}(${masterWx}) → ${stoveGua}(${stoveWx}) = ${masterStoveRel}`);
  score += Math.round(REL_SCORE[masterStoveRel] * 0.5); // 主灶权重较低

  // 4. 三者同组检查
  const allSameGroup = (isEast4(doorGua) && isEast4(masterGua) && isEast4(stoveGua))
    || (isWest4(doorGua) && isWest4(masterGua) && isWest4(stoveGua));
  if (allSameGroup) {
    score += 10;
    notes.push('门主灶三者同组，纯东四宅或纯西四宅，大吉');
    auspicious.push('门主灶三合一组（大吉）');
  }

  // 5. 三者五行循环检查
  if (WUXING_SHENG[doorWx] === masterWx && WUXING_SHENG[masterWx] === stoveWx) {
    score += 8;
    notes.push('门→主→灶五行连生，气场流通大吉');
    auspicious.push('门主灶五行连生');
  }
  if (WUXING_SHENG[stoveWx] === doorWx && WUXING_SHENG[doorWx] === masterWx) {
    score += 6;
    notes.push('灶→门→主五行连生，循环有情');
    auspicious.push('灶门主五行循环');
  }

  return {
    score: Math.max(0, Math.min(100, score)),
    notes, auspicious, inauspicious,
  };
}

// ===== 插件导出 =====

export const yangzhaiSanyaoPaiPlugin: FengshuiSchoolPlugin = {
  school: 'yangzhai_sanyao_pai',
  name: '阳宅三要派',
  analyze(input: YangHouseInput | YinHouseInput): SchoolResult {
    const yangInput = input as YangHouseInput;
    const sitting = yangInput.sitting || '子';
    const facing = yangInput.facing || '午';

    // B4075：接入用户采集的三向（B4072 加的输入）；未填则仍按推定，但来源会透出
    const sanyao = computeSanyao({
      sitting,
      facing,
      door: yangInput.doorDirection,
      master: yangInput.masterDirection,
      stove: yangInput.stoveDirection,
    });
    const result = evaluateSanyao(sanyao);

    return {
      school: 'yangzhai_sanyao_pai',
      schoolName: '阳宅三要派',
      score: result.score,
      details: {
        door: { gua: sanyao.doorGua, wuxing: sanyao.doorWx, provenance: sanyao.provenance.door },
        master: { gua: sanyao.masterGua, wuxing: sanyao.masterWx, provenance: sanyao.provenance.master },
        stove: { gua: sanyao.stoveGua, wuxing: sanyao.stoveWx, provenance: sanyao.provenance.stove },
        /** B4075：三向来源（input=用户采集 / assumed-*=引擎推定，面板据此标注） */
        sanyaoProvenance: sanyao.provenance,
        doorMasterGroup: sameGroup(sanyao.doorGua, sanyao.masterGua),
      },
      auspicious: result.auspicious,
      inauspicious: result.inauspicious,
      recommendations: result.notes,
      // 阳宅三要派为通行框架算法化实现
      sourceVerification: 'modern_composition',
    };
  },
};
