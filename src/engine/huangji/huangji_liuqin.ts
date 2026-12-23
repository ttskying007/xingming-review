/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 皇极经世 · 六亲推断模块
 *
 * 基于本命卦的体用关系推断六亲属相，并与八字六亲交叉验证。
 *
 * 六亲对应规则（邵雍先天卦象体系）：
 *   父亲：乾卦/天/阳刚之象 → 体卦五行被克者（偏财/正财为父）
 *   母亲：坤卦/地/柔顺之象 → 生体卦五行者（正印/偏印为母）
 *   配偶：看夫妻宫对应卦象 → 体卦所克者（正财/偏财为妻，正官/七杀为夫）
 *   子女：看子女宫对应卦象 → 体卦所生者（食神/伤官为子女）
 *   兄弟：与体卦比和者 → 比肩/劫财
 */

import {
  HEXAGRAM_MAP,
  TRIGRAM_ELEMENT,
  type HexagramData,
} from './huangji_hexagrams.ts';
import {
  SHENG,
  KE,
  DIZHI_ELEMENT,
  getLiuqinYaoBranches,
  formatZodiacCandidates,
  type LiuqinCategory,
} from './huangji_utils.ts';

// ═══════════════════════════════════════════
// 类型声明
// ═══════════════════════════════════════════

/** 六亲属相 */
export type LiuqinRelation = '父亲' | '母亲' | '配偶' | '子女' | '兄弟';

/** 单个六亲推断结果 */
export interface LiuqinItem {
  relation: LiuqinRelation;
  guaXiang: string;           // 对应卦象
  element: string;            // 五行属性
  tiyongRelation: string;     // 与本命卦的体用关系
  confidence: number;         // 置信度 0-1
  baziConsistency: string;    // 八字交叉验证结论
  baziTenDeity?: string;      // 八字对应十神
  description: string;        // 综合描述
  zodiacCandidates?: string[]; // 候选属相（地支列表）
  zodiacText?: string;         // 候选属相格式化文本
}

/** 六亲完整推断结果 */
export interface HuangjiLiuqinResult {
  natalGua: string;           // 本命卦名
  natalElement: string;       // 本命卦五行
  liuqin: LiuqinItem[];       // 六亲推断列表
  overallConfidence: number;  // 整体置信度 0-1
  summary: string;            // 综合总结
}

/** 八字六亲输入（简化接口，避免强依赖） */
export interface BaziLiuqinInput {
  dayGan?: string;            // 日干
  yearGan?: string;           // 年干
  monthGan?: string;          // 月干
  hourGan?: string;           // 时干
  yearTenDeity?: string;      // 年柱十神
  monthTenDeity?: string;     // 月柱十神
  hourTenDeity?: string;      // 时柱十神
}

// ═══════════════════════════════════════════
// 五行被生/被克反向查找
// ═══════════════════════════════════════════

/** 五行被生：B生A → A得生 */
const BEI_SHENG: Record<string, string> = {
  '金': '土', '水': '金', '木': '水', '火': '木', '土': '火',
};

/** 五行被克：B克A */
const BEI_KE: Record<string, string> = {
  '金': '火', '水': '土', '木': '金', '火': '水', '土': '木',
};



/** 十神映射到六亲（通用规则） */
const TEN_DEITY_TO_LIUQIN: Record<string, LiuqinRelation> = {
  '正印': '母亲', '偏印': '母亲',
  '正财': '配偶', '偏财': '父亲',
  '正官': '配偶', '七杀': '配偶',
  '食神': '子女', '伤官': '子女',
  '比肩': '兄弟', '劫财': '兄弟',
};

// ═══════════════════════════════════════════
// 核心推断算法
// ═══════════════════════════════════════════

/**
 * 六亲爻与本命卦五行、六亲关系的映射。
 *
 * 京房纳甲体系中：
 *   父亲 → 偏财 → 妻财爻
 *   母亲 → 正印/偏印 → 父母爻
 *   配偶（妻）→ 正财 → 妻财爻；配偶（夫）→ 官杀 → 官鬼爻
 *   子女 → 食神/伤官 → 子孙爻
 *   兄弟 → 比肩/劫财 → 兄弟爻
 */
const RELATION_TO_LIUQIN: Record<LiuqinRelation, LiuqinCategory[]> = {
  '父亲': ['妻财'],
  '母亲': ['父母'],
  '配偶': ['妻财', '官鬼'],
  '子女': ['子孙'],
  '兄弟': ['兄弟'],
};

/**
 * B3962：生克表缺键（上游元素非法）时的六亲结果 —— **不判**，而不是落某个五行。
 */
function unresolvedLiuqin(relation: LiuqinRelation, natalElem: string) {
  return {
    guaXiang: '',
    element: '',
    tiyongRelation: '',
    description: `本命卦五行「${natalElem}」不在生克表内，${relation}五行不作判定。`,
    zodiacCandidates: [] as string[],
    zodiacText: '未判定',
  };
}

/**
 * 根据本命卦五行推断某个六亲的卦象与体用关系，并给出京房纳甲地支候选。
 *
 * @param natalHex 本命卦数据
 * @param relation 六亲关系
 */
function inferLiuqinFromGua(
  natalHex: HexagramData,
  relation: LiuqinRelation,
): {
  guaXiang: string;
  element: string;
  tiyongRelation: string;
  description: string;
  zodiacCandidates: string[];
  zodiacText: string;
} {
  // B3962：本命卦五行未解析 ⇒ **不推六亲**（旧写法 `|| '土'` 会让四亲五行全按土生克推出）。
  // 四张生克表（BEI_KE/BEI_SHENG/KE/SHENG）均为 5 键全集，缺键只能是上游元素非法。
  const natalElem = natalHex.element || TRIGRAM_ELEMENT[natalHex.upperTrigram] || '';
  if (!natalElem) {
    return {
      guaXiang: '',
      element: '',
      tiyongRelation: '',
      description: `本命卦${natalHex.name}的五行未解析（上卦「${natalHex.upperTrigram}」不在八卦五行表内），六亲不作推断。`,
      zodiacCandidates: [],
      zodiacText: '未判定',
    };
  }

  // 传统体用五行解释（保留作为辅助）
  let targetElement: string | undefined;
  let tiyongRel: string;
  let guaXiang: string;
  let baseDesc: string;

  switch (relation) {
    case '父亲': {
      targetElement = BEI_KE[natalElem];
      if (!targetElement) return unresolvedLiuqin(relation, natalElem);
      tiyongRel = `${targetElement}克${natalElem}（克体为父·偏财）`;
      guaXiang = `乾（天/阳刚）→ 五行${targetElement}`;
      baseDesc = `本命卦${natalHex.name}五行属${natalElem}，克我者为父（偏财），父五行属${targetElement}。`;
      break;
    }
    case '母亲': {
      targetElement = BEI_SHENG[natalElem];
      if (!targetElement) return unresolvedLiuqin(relation, natalElem);
      tiyongRel = `${targetElement}生${natalElem}（生体为母·印绶）`;
      guaXiang = `坤（地/柔顺）→ 五行${targetElement}`;
      baseDesc = `本命卦${natalHex.name}五行属${natalElem}，生我者为母（印绶），母五行属${targetElement}。`;
      break;
    }
    case '配偶': {
      const keTarget = KE[natalElem];
      if (!keTarget) return unresolvedLiuqin(relation, natalElem);
      targetElement = keTarget;
      tiyongRel = `${natalElem}克${keTarget}（体克用为配偶·财星）/ 克我者为官杀`;
      const upper = natalHex.upperTrigram;
      const lower = natalHex.lowerTrigram;
      guaXiang = `${upper}/${lower} → 五行${keTarget}`;
      baseDesc = `本命卦${natalHex.name}五行属${natalElem}，我克者为妻财，克我者为官鬼。`;
      break;
    }
    case '子女': {
      targetElement = SHENG[natalElem];
      if (!targetElement) return unresolvedLiuqin(relation, natalElem);
      tiyongRel = `${natalElem}生${targetElement}（体生用为子女·食伤）`;
      guaXiang = `震/巽（长男/长女）→ 五行${targetElement}`;
      baseDesc = `本命卦${natalHex.name}五行属${natalElem}，我生者为子女（食伤），子女五行属${targetElement}。`;
      break;
    }
    case '兄弟': {
      targetElement = natalElem;
      tiyongRel = `${natalElem}与${targetElement}比和（比劫为兄弟）`;
      guaXiang = `本卦比和 → 五行${targetElement}`;
      baseDesc = `本命卦${natalHex.name}五行属${natalElem}，与我同类者为兄弟（比劫），兄弟五行属${targetElement}。`;
      break;
    }
  }

  // 京房纳甲：从对应六亲爻地支提取候选属相
  const categories = RELATION_TO_LIUQIN[relation];
  const candidates: string[] = [];
  for (const cat of categories) {
    const yaoBranches = getLiuqinYaoBranches(natalHex.name, cat);
    for (const yb of yaoBranches) {
      if (!candidates.includes(yb.branch)) candidates.push(yb.branch);
    }
  }

  // 若纳甲无明确候选，回退到体用五行对应的地支候选
  if (candidates.length === 0) {
    const elemBranches = Object.entries(DIZHI_ELEMENT)
      .filter(([, e]) => e === targetElement)
      .map(([b]) => b);
    candidates.push(...elemBranches);
  }

  const zodiacText = formatZodiacCandidates(candidates);
  const desc = `${relation}属相候选：${zodiacText}。${baseDesc}卦象取${guaXiang}。`;

  return {
    guaXiang,
    element: targetElement!,
    tiyongRelation: tiyongRel!,
    description: desc,
    zodiacCandidates: candidates,
    zodiacText,
  };
}

/**
 * 与八字六亲交叉验证
 *
 * @param relation 六亲关系
 * @param baziInput 八字六亲输入数据
 * @returns 一致性结论
 */
function crossValidateWithBazi(
  relation: LiuqinRelation,
  baziInput?: BaziLiuqinInput,
): { consistency: string; tenDeity?: string } {
  if (!baziInput) {
    return { consistency: '未提供八字数据，无法交叉验证' };
  }

  // 从八字十神中查找对应六亲
  const tenDeities = [
    baziInput.yearTenDeity,
    baziInput.monthTenDeity,
    baziInput.hourTenDeity,
  ].filter(Boolean) as string[];

  // 查找匹配该六亲关系的十神
  const matchedDeity = tenDeities.find(td => TEN_DEITY_TO_LIUQIN[td] === relation);

  if (matchedDeity) {
    return {
      consistency: `八字${matchedDeity}（${relation}）与皇极卦象推断一致，双系统验证通过`,
      tenDeity: matchedDeity,
    };
  }

  // 未找到直接匹配，检查是否有相关十神
  const relatedDeities = tenDeities.filter(td => TEN_DEITY_TO_LIUQIN[td]);
  if (relatedDeities.length > 0) {
    const related = relatedDeities.map(td => `${td}(${TEN_DEITY_TO_LIUQIN[td]})`).join('、');
    return {
      consistency: `八字中检测到${related}，与皇极${relation}推断存在间接关联，需综合判断`,
    };
  }

  return { consistency: '八字数据中未检测到明确六亲十神信息' };
}

// ═══════════════════════════════════════════
// 主函数
// ═══════════════════════════════════════════

/**
 * 基于本命卦分析六亲属相
 *
 * @param natalGua 本命卦（HexagramData 或卦名字符串）
 * @param baziInput 八字六亲输入（可选，用于交叉验证）
 * @returns HuangjiLiuqinResult
 */
export function analyzeHuangjiLiuqin(
  natalGua: HexagramData | string,
  baziInput?: BaziLiuqinInput,
): HuangjiLiuqinResult {
  // 统一获取 HexagramData
  // B3962：卦名查不到 ⇒ **不伪造乾卦**（旧写法 `|| { 上卦乾, 下卦乾, element:'金' }`
  // 会让六亲全按「乾为天·金」推断），改为直接返回未判定结果。
  const hex: HexagramData | null =
    typeof natalGua === 'string' ? HEXAGRAM_MAP[natalGua] ?? null : natalGua;
  if (!hex) {
    return {
      natalGua: typeof natalGua === 'string' ? natalGua : '',
      natalElement: '',
      liuqin: [],
      overallConfidence: 0,
      summary: `本命卦「${typeof natalGua === 'string' ? natalGua : '(未知)'}」未在六十四卦表中，六亲不作推断。`,
    };
  }

  // B3962：五行未解析 ⇒ 不推六亲（旧写法 `|| '土'`）
  const natalElement = hex.element || TRIGRAM_ELEMENT[hex.upperTrigram] || '';
  if (!natalElement) {
    return {
      natalGua: hex.name,
      natalElement: '',
      liuqin: [],
      overallConfidence: 0,
      summary: `本命卦「${hex.name}」五行未解析（上卦「${hex.upperTrigram}」不在八卦五行表内），六亲不作推断。`,
    };
  }

  const relations: LiuqinRelation[] = ['父亲', '母亲', '配偶', '子女', '兄弟'];
  const liuqinItems: LiuqinItem[] = [];

  let totalConfidence = 0;

  for (const relation of relations) {
    const guaResult = inferLiuqinFromGua(hex, relation);
    const baziValidation = crossValidateWithBazi(relation, baziInput);

    // 置信度：基础0.6 + 有八字验证+0.2 + 匹配十神+0.1
    let confidence = 0.6;
    if (baziValidation.tenDeity) confidence += 0.2;
    if (baziValidation.consistency.includes('一致')) confidence += 0.1;
    confidence = Math.min(confidence, 0.95);

    totalConfidence += confidence;

    liuqinItems.push({
      relation,
      guaXiang: guaResult.guaXiang,
      element: guaResult.element,
      tiyongRelation: guaResult.tiyongRelation,
      confidence,
      baziConsistency: baziValidation.consistency,
      baziTenDeity: baziValidation.tenDeity,
      description: guaResult.description,
      zodiacCandidates: guaResult.zodiacCandidates,
      zodiacText: guaResult.zodiacText,
    });
  }

  const overallConfidence = Math.round((totalConfidence / relations.length) * 100) / 100;

  // 综合总结：包含候选属相
  const liuqinSummary = liuqinItems
    .map(item => `${item.relation}：${item.zodiacText || item.element}（${Math.round(item.confidence * 100)}%）`)
    .join('；');

  const summary = `本命卦「${hex.name}」五行属${natalElement}，六亲推断：${liuqinSummary}。` +
    `整体置信度${Math.round(overallConfidence * 100)}%。` +
    (baziInput ? '已与八字十神交叉验证。' : '（未提供八字数据，仅基于卦象推断）');

  return {
    natalGua: hex.name,
    natalElement,
    liuqin: liuqinItems,
    overallConfidence,
    summary,
  };
}
