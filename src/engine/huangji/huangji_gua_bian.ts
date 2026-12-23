/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 皇极经世 · 卦变体系（一爻至六爻全变）
 *
 * 卦变规则（源自《周易》古法）：
 *   一爻变 → 以本卦变爻的爻辞断
 *   二爻变 → 以本卦两个变爻的爻辞断，以上爻为主
 *   三爻变 → 以本卦和之卦的卦辞断
 *   四爻变 → 以之卦中两个不变爻的爻辞断
 *   五爻变 → 以之卦中不变爻的爻辞断
 *   六爻全变 → 乾坤用用九/用六，其他用之卦卦辞
 *
 * 变爻规则：阳爻变阴，阴爻变阳
 */

import {
  HEXAGRAMS,
  HEXAGRAM_MAP,
  TRIGRAM_ELEMENT,
  type HexagramData,
} from './huangji_hexagrams.ts';

// ═══════════════════════════════════════════
// 类型声明
// ═══════════════════════════════════════════

export interface SingleChange {
  yao: number;               // 变爻位 1-6
  resultHexagram: string;    // 之卦名
  resultHexagramData: HexagramData;
  interpretation: string;    // 爻变解读
}

export interface DoubleChange {
  yaos: number[];            // 两个变爻位
  resultHexagram: string;    // 之卦名
  resultHexagramData: HexagramData;
  primaryYao: number;        // 主爻（上爻）
  interpretation: string;
}

export interface MultiChange {
  yaos: number[];            // 变爻位
  resultHexagram: string;    // 之卦名
  resultHexagramData: HexagramData;
  interpretation: string;
}

export interface GuaBianResult {
  originalHexagram: string;  // 本卦名
  originalHexagramData: HexagramData;

  /** 一爻变（6种） */
  singleChanges: SingleChange[];

  /** 二爻变（15种） */
  doubleChanges: DoubleChange[];

  /** 三爻变（20种，概要） */
  tripleChanges: MultiChange[];

  /** 四爻变（15种，概要） */
  quadChanges: MultiChange[];

  /** 五爻变（6种，概要） */
  quintChanges: MultiChange[];

  /** 六爻全变（1种） */
  fullChange: {
    resultHexagram: string;
    resultHexagramData: HexagramData;
    interpretation: string;
  };

  /** 多爻变概要 */
  multiChangeSummary: string;

  /** 总计变卦数（6+15+20+15+6+1 = 63种 + 本卦 = 64卦全覆盖） */
  totalChanges: number;
}

// ═══════════════════════════════════════════
// 常量
// ═══════════════════════════════════════════

const XIANTIAN_ORDER = ['乾', '兑', '离', '震', '巽', '坎', '艮', '坤'] as const;

/** 爻位象征意义 */
const YAO_SYMBOLISM: Record<number, {
  position: string;   // 爻位名称
  role: string;       // 象征角色
  body: string;       // 身体对应
  domain: string;     // 主事范畴
}> = {
  1: { position: '初爻', role: '庶民/基层', body: '足/下肢', domain: '根基、起始、萌芽' },
  2: { position: '二爻', role: '大夫/中层', body: '腿/腹部', domain: '家宅、内务、配偶' },
  3: { position: '三爻', role: '三公/内外交界', body: '腰/股', domain: '进退、抉择、转折' },
  4: { position: '四爻', role: '诸侯/近君', body: '胸/背', domain: '辅弼、近臣、人际' },
  5: { position: '五爻', role: '君王/至尊', body: '面/五官', domain: '主宰、核心、决策' },
  6: { position: '上爻', role: '宗庙/极端', body: '首/顶', domain: '终极、结局、过亢' },
};

/** 爻位变动吉凶倾向（通用） */
const YAO_CHANGE_TENDENCY: Record<number, { tendency: string; score: number }> = {
  1: { tendency: '初动根基摇，吉凶未定，宜审慎起步', score: 55 },
  2: { tendency: '二动中位变，家宅内务波折，宜守中', score: 58 },
  3: { tendency: '三动交界险，进退两难，宜三思', score: 45 },
  4: { tendency: '四动近君位，人事大变，宜谨慎应对', score: 50 },
  5: { tendency: '五动君位变，核心转移，影响深远', score: 60 },
  6: { tendency: '上动物极反，过亢则悔，宜收敛', score: 38 },
};

// ═══════════════════════════════════════════
// 核心工具函数
// ═══════════════════════════════════════════

/**
 * 获取卦的二进制编码（6位）
 * bit0=初爻, bit1=二爻, ..., bit5=上爻
 */
function hexToBits(hex: HexagramData): number {
  const upperIdx = XIANTIAN_ORDER.indexOf(hex.upperTrigram as typeof XIANTIAN_ORDER[number]);
  const lowerIdx = XIANTIAN_ORDER.indexOf(hex.lowerTrigram as typeof XIANTIAN_ORDER[number]);
  if (upperIdx === -1 || lowerIdx === -1) return 0;
  return (upperIdx << 3) | lowerIdx;
}

/**
 * 从6位二进制编码还原为卦
 */
function bitsToHex(bits: number): HexagramData {
  const lower = bits & 0x7;
  const upper = (bits >> 3) & 0x7;
  // B3968：索引必在 0-7（位运算保证）；找不到卦 ⇒ 显式报错（旧写法兜坤后回退 HEXAGRAMS[0] 乾为天）
  const upperName = XIANTIAN_ORDER[upper];
  const lowerName = XIANTIAN_ORDER[lower];
  if (!upperName || !lowerName) {
    throw new Error(`变卦还原失败：位编码 ${bits} 解析出上下卦（${String(upper)}/${String(lower)}）不在先天序 0-7 内`);
  }
  const found = HEXAGRAMS.find(
    g => g.upperTrigram === upperName && g.lowerTrigram === lowerName,
  );
  if (!found) {
    throw new Error(`变卦还原失败：上${upperName}下${lowerName} 不在六十四卦表内`);
  }
  return found;
}

/**
 * 对指定爻位取反（变爻）
 * @param bits 6位二进制
 * @param yaos 变爻位数组（1-6）
 */
function flipYaos(bits: number, yaos: number[]): number {
  let result = bits;
  for (const y of yaos) {
    result ^= (1 << (y - 1));
  }
  return result;
}

/**
 * 获取所有N选K的组合（用于二爻变、三爻变等）
 */
function getCombinations(n: number, k: number): number[][] {
  const result: number[][] = [];
  const combo: number[] = [];

  function backtrack(start: number) {
    if (combo.length === k) {
      result.push([...combo]);
      return;
    }
    for (let i = start; i <= n; i++) {
      combo.push(i);
      backtrack(i + 1);
      combo.pop();
    }
  }

  backtrack(1);
  return result;
}

/**
 * 判断指定爻位是阳爻还是阴爻
 * @param bits 6位二进制
 * @param yao 爻位（1-6）
 * @returns true=阳爻，false=阴爻
 */
function isYangYao(bits: number, yao: number): boolean {
  return ((bits >> (yao - 1)) & 1) === 1;
}

/**
 * 生成一爻变解读文本
 * 以本卦变爻的爻辞断
 */
function buildSingleChangeInterpretation(
  original: HexagramData,
  result: HexagramData,
  yao: number,
  bits: number,
): string {
  const sym = YAO_SYMBOLISM[yao] || YAO_SYMBOLISM[1];
  const tendency = YAO_CHANGE_TENDENCY[yao] || YAO_CHANGE_TENDENCY[1];
  const yaoType = isYangYao(bits, yao) ? '阳' : '阴';
  const changeType = yaoType === '阳' ? '阳变阴' : '阴变阳';

  return (
    `「${original.name}」${sym.position}${changeType}→「${result.name}」。` +
    `${sym.position}为${sym.role}之位，主${sym.domain}。` +
    `原为${yaoType}爻，${changeType}后，${tendency.tendency}。` +
    `之卦「${result.name}」（${TRIGRAM_ELEMENT[result.upperTrigram]}），${result.description}`
  );
}

/**
 * 生成二爻变解读文本
 * 以本卦两个变爻的爻辞断，以上爻为主
 */
function buildDoubleChangeInterpretation(
  original: HexagramData,
  result: HexagramData,
  yaos: number[],
  bits: number,
): string {
  const sortedYaos = [...yaos].sort((a, b) => a - b);
  const primaryYao = sortedYaos[sortedYaos.length - 1]; // 上爻为主
  const secondaryYao = sortedYaos[0];

  const pSym = YAO_SYMBOLISM[primaryYao] || YAO_SYMBOLISM[1];
  const sSym = YAO_SYMBOLISM[secondaryYao] || YAO_SYMBOLISM[1];
  const pType = isYangYao(bits, primaryYao) ? '阳' : '阴';
  const sType = isYangYao(bits, secondaryYao) ? '阳' : '阴';

  return (
    `「${original.name}」${sSym.position}（${sType}变）与${pSym.position}（${pType}变）同动→「${result.name}」。` +
    `二爻变以上爻（${pSym.position}）为主断：${pSym.position}为${pSym.role}，主${pSym.domain}。` +
    `${sSym.position}为辅，主${sSym.domain}。上下联动，变化较深。` +
    `之卦「${result.name}」（${TRIGRAM_ELEMENT[result.upperTrigram]}），${result.description}`
  );
}

/**
 * 生成三爻变解读文本
 * 以本卦和之卦的卦辞断
 */
function buildTripleChangeInterpretation(
  original: HexagramData,
  result: HexagramData,
  yaos: number[],
): string {
  const yaoNames = yaos.sort((a, b) => a - b)
    .map(y => YAO_SYMBOLISM[y]?.position || `${y}爻`)
    .join('、');

  return (
    `「${original.name}」${yaoNames}三爻同动→「${result.name}」。` +
    `三爻变以本卦与之卦的卦辞合断：` +
    `本卦「${original.name}」—${original.description} ` +
    `之卦「${result.name}」—${result.description} ` +
    `本之两卦合参，方得全貌。`
  );
}

/**
 * 生成四爻变解读文本
 * 以之卦中两个不变爻的爻辞断
 */
function buildQuadChangeInterpretation(
  original: HexagramData,
  result: HexagramData,
  yaos: number[],
  resultBits: number,
): string {
  // 找出之卦中两个不变的爻位
  const unchangedYaos: number[] = [];
  for (let y = 1; y <= 6; y++) {
    if (!yaos.includes(y)) unchangedYaos.push(y);
  }

  const uNames = unchangedYaos.map(y => YAO_SYMBOLISM[y]?.position || `${y}爻`).join('、');

  return (
    `「${original.name}」四爻同动→「${result.name}」。` +
    `四爻变以之卦「${result.name}」中两个不变爻（${uNames}）的爻辞断。` +
    `变化剧烈，仅余两爻不动，以静制动、以不变应万变为要。` +
    `之卦「${result.name}」（${TRIGRAM_ELEMENT[result.upperTrigram]}），${result.description}`
  );
}

/**
 * 生成五爻变解读文本
 * 以之卦中不变爻的爻辞断
 */
function buildQuintChangeInterpretation(
  original: HexagramData,
  result: HexagramData,
  yaos: number[],
  resultBits: number,
): string {
  // 找出之卦中唯一不变的爻位
  let unchangedYao = 1;
  for (let y = 1; y <= 6; y++) {
    if (!yaos.includes(y)) { unchangedYao = y; break; }
  }

  const sym = YAO_SYMBOLISM[unchangedYao] || YAO_SYMBOLISM[1];

  return (
    `「${original.name}」五爻同动→「${result.name}」。` +
    `五爻变以之卦「${result.name}」中唯一不变爻（${sym.position}）的爻辞断。` +
    `${sym.position}为${sym.role}，主${sym.domain}，独此一爻不动，` +
    `为变化中的定海神针，万般变化皆围绕此爻展开。` +
    `之卦「${result.name}」（${TRIGRAM_ELEMENT[result.upperTrigram]}），${result.description}`
  );
}

/**
 * 生成六爻全变解读文本
 * 乾坤用用九/用六，其他用之卦卦辞
 */
function buildFullChangeInterpretation(
  original: HexagramData,
  result: HexagramData,
): string {
  if (original.name === '乾') {
    return (
      `「乾」六爻全变→「坤」。用九：见群龙无首，吉。` +
      `纯阳极而变阴，刚极则柔，群龙无首反为大吉之象。` +
      `六爻全变为天地翻覆之变，宜以柔克刚、退而自保。`
    );
  }
  if (original.name === '坤') {
    return (
      `「坤」六爻全变→「乾」。用六：利永贞。` +
      `纯阴极而变阳，柔极则刚，永守正道方为有利。` +
      `六爻全变为阴阳颠倒之变，宜顺势转化、否极泰来。`
    );
  }
  return (
    `「${original.name}」六爻全变→「${result.name}」。` +
    `六爻全变为极端之变，以之卦「${result.name}」卦辞断。` +
    `${result.description} ` +
    `物极必反，本卦之象全消，之卦之象全显，当以全新格局审视当前处境。`
  );
}

// ═══════════════════════════════════════════
// 主函数
// ═══════════════════════════════════════════

/**
 * 分析指定卦的完整卦变体系（一爻至六爻全变）
 *
 * @param hexagramName 卦名（如"乾"、"坤"、"屯"等）
 * @returns GuaBianResult 完整卦变分析
 */
export function analyzeGuaBian(hexagramName: string): GuaBianResult {
  // B3968：卦名缺表 ⇒ 显式报错（旧写法 `|| HEXAGRAMS[0]` 会把未知卦整段当成乾为天变卦）
  const original = HEXAGRAM_MAP[hexagramName];
  if (!original) {
    throw new Error(`卦变分析失败：卦名「${hexagramName}」不在六十四卦表内`);
  }
  const bits = hexToBits(original);

  // ── 一爻变（C(6,1) = 6种）──
  const singleChanges: SingleChange[] = [];
  for (let y = 1; y <= 6; y++) {
    const newBits = flipYaos(bits, [y]);
    const resultHex = bitsToHex(newBits);
    singleChanges.push({
      yao: y,
      resultHexagram: resultHex.name,
      resultHexagramData: resultHex,
      interpretation: buildSingleChangeInterpretation(original, resultHex, y, bits),
    });
  }

  // ── 二爻变（C(6,2) = 15种）──
  const doubleChanges: DoubleChange[] = [];
  const doubleCombos = getCombinations(6, 2);
  for (const yaos of doubleCombos) {
    const newBits = flipYaos(bits, yaos);
    const resultHex = bitsToHex(newBits);
    const sortedYaos = [...yaos].sort((a, b) => a - b);
    doubleChanges.push({
      yaos: sortedYaos,
      resultHexagram: resultHex.name,
      resultHexagramData: resultHex,
      primaryYao: sortedYaos[sortedYaos.length - 1],
      interpretation: buildDoubleChangeInterpretation(original, resultHex, sortedYaos, bits),
    });
  }

  // ── 三爻变（C(6,3) = 20种）──
  const tripleChanges: MultiChange[] = [];
  const tripleCombos = getCombinations(6, 3);
  for (const yaos of tripleCombos) {
    const newBits = flipYaos(bits, yaos);
    const resultHex = bitsToHex(newBits);
    tripleChanges.push({
      yaos: [...yaos].sort((a, b) => a - b),
      resultHexagram: resultHex.name,
      resultHexagramData: resultHex,
      interpretation: buildTripleChangeInterpretation(original, resultHex, [...yaos]),
    });
  }

  // ── 四爻变（C(6,4) = 15种）──
  const quadChanges: MultiChange[] = [];
  const quadCombos = getCombinations(6, 4);
  for (const yaos of quadCombos) {
    const newBits = flipYaos(bits, yaos);
    const resultHex = bitsToHex(newBits);
    quadChanges.push({
      yaos: [...yaos].sort((a, b) => a - b),
      resultHexagram: resultHex.name,
      resultHexagramData: resultHex,
      interpretation: buildQuadChangeInterpretation(original, resultHex, [...yaos], newBits),
    });
  }

  // ── 五爻变（C(6,5) = 6种）──
  const quintChanges: MultiChange[] = [];
  const quintCombos = getCombinations(6, 5);
  for (const yaos of quintCombos) {
    const newBits = flipYaos(bits, yaos);
    const resultHex = bitsToHex(newBits);
    quintChanges.push({
      yaos: [...yaos].sort((a, b) => a - b),
      resultHexagram: resultHex.name,
      resultHexagramData: resultHex,
      interpretation: buildQuintChangeInterpretation(original, resultHex, [...yaos], newBits),
    });
  }

  // ── 六爻全变（1种）──
  const fullBits = flipYaos(bits, [1, 2, 3, 4, 5, 6]);
  const fullResultHex = bitsToHex(fullBits);
  const fullChange = {
    resultHexagram: fullResultHex.name,
    resultHexagramData: fullResultHex,
    interpretation: buildFullChangeInterpretation(original, fullResultHex),
  };

  // ── 多爻变概要 ──
  const totalChanges = singleChanges.length + doubleChanges.length +
    tripleChanges.length + quadChanges.length + quintChanges.length + 1;

  // 统计之卦覆盖情况
  const resultSet = new Set<string>();
  for (const c of singleChanges) resultSet.add(c.resultHexagram);
  for (const c of doubleChanges) resultSet.add(c.resultHexagram);
  for (const c of tripleChanges) resultSet.add(c.resultHexagram);
  for (const c of quadChanges) resultSet.add(c.resultHexagram);
  for (const c of quintChanges) resultSet.add(c.resultHexagram);
  resultSet.add(fullChange.resultHexagram);

  const multiChangeSummary =
    `「${original.name}」卦变体系：` +
    `一爻变${singleChanges.length}种、二爻变${doubleChanges.length}种、` +
    `三爻变${tripleChanges.length}种、四爻变${quadChanges.length}种、` +
    `五爻变${quintChanges.length}种、六爻全变1种，` +
    `共${totalChanges}种变化，涉及${resultSet.size}个不同之卦。` +
    `断卦时依变爻数量取不同断法：一爻看变爻辞、二爻看两变以上为主、` +
    `三爻看本之卦辞、四爻看之卦不变爻、五爻看之卦唯一不变爻、六爻全变看用九用六或之卦卦辞。`;

  return {
    originalHexagram: original.name,
    originalHexagramData: original,
    singleChanges,
    doubleChanges,
    tripleChanges,
    quadChanges,
    quintChanges,
    fullChange,
    multiChangeSummary,
    totalChanges,
  };
}

/**
 * 获取指定卦在指定变爻位下的爻变解读
 *
 * @param hexagram 卦名
 * @param changingYaos 变爻位数组（1-6）
 * @returns 解读文本
 */
export function getYaoBianInterpretation(
  hexagram: string,
  changingYaos: number[],
): string {
  // B3968：卦名缺表 ⇒ 显式报错（旧写法兜乾为天）
  const original = HEXAGRAM_MAP[hexagram];
  if (!original) {
    throw new Error(`爻变解读失败：卦名「${hexagram}」不在六十四卦表内`);
  }
  const bits = hexToBits(original);
  const sortedYaos = [...changingYaos].sort((a, b) => a - b);
  const count = sortedYaos.length;

  if (count === 0) return `「${original.name}」无变爻，以本卦卦辞断：${original.description}`;

  const newBits = flipYaos(bits, sortedYaos);
  const resultHex = bitsToHex(newBits);

  if (count === 1) {
    return buildSingleChangeInterpretation(original, resultHex, sortedYaos[0], bits);
  }
  if (count === 2) {
    return buildDoubleChangeInterpretation(original, resultHex, sortedYaos, bits);
  }
  if (count === 3) {
    return buildTripleChangeInterpretation(original, resultHex, sortedYaos);
  }
  if (count === 4) {
    return buildQuadChangeInterpretation(original, resultHex, sortedYaos, newBits);
  }
  if (count === 5) {
    return buildQuintChangeInterpretation(original, resultHex, sortedYaos, newBits);
  }
  if (count >= 6) {
    return buildFullChangeInterpretation(original, resultHex);
  }

  return `「${original.name}」变爻${sortedYaos.join('、')}→「${resultHex.name}」：${resultHex.description}`;
}

/**
 * 批量分析所有64卦的卦变（用于验证64卦全覆盖）
 * @returns 各卦之卦覆盖统计
 */
export function verifyAllHexagramCoverage(): {
  totalHexagrams: number;
  coverageMap: Record<string, number>;
} {
  const coverageMap: Record<string, number> = {};

  for (const hex of HEXAGRAMS) {
    const result = analyzeGuaBian(hex.name);
    coverageMap[hex.name] = result.totalChanges;

    // 统计之卦覆盖
    const resultSet = new Set<string>();
    for (const c of result.singleChanges) resultSet.add(c.resultHexagram);
    for (const c of result.doubleChanges) resultSet.add(c.resultHexagram);
    for (const c of result.tripleChanges) resultSet.add(c.resultHexagram);
    for (const c of result.quadChanges) resultSet.add(c.resultHexagram);
    for (const c of result.quintChanges) resultSet.add(c.resultHexagram);
    resultSet.add(result.fullChange.resultHexagram);
    coverageMap[hex.name] = resultSet.size;
  }

  return {
    totalHexagrams: HEXAGRAMS.length,
    coverageMap,
  };
}
