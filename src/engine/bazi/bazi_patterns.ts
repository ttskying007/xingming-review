/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 子平八字特殊格局系统 (Bazi Special Pattern Detection Engine)
 *
 * 格局类型：
 *   - 正格（8种）：正官/七杀/正财/偏财/正印/偏印/食神/伤官
 *   - 从格（6种）：从财/从杀/从儿/从势/从强/从旺
 *   - 化格（5种）：甲己化土/乙庚化金/丙辛化水/丁壬化木/戊癸化火
 *   - 专旺格（5种）：曲直/炎上/稼穑/从革/润下
 *   - 其他特殊格：两神成象/暗合/拱禄/飞天禄马/井栏叉
 *
 * 参考：《子平真诠》《滴天髓》《三命通会》格局取法
 */

import {
  type BaziChart,
  type PillarData,
  getTenGod,
  ZHI_CANG_GAN,
  get60Ganzhi,
  findGanzhiIndex,
} from './bazi_engine.ts';
import type { BaziScoring } from './bazi_scoring.ts';
import {
  getElement,
  elementIOvercome as getKeElement,
  elementThatOvercomesMe as getKeMeElement,
  elementThatGeneratesMe as getShengElement,
  elementIGenerate as getShengMeTo,
} from './bazi_wuxing_utils.ts';
import { CLASH_MAP, LIU_HE, LIU_HAI, LIU_PO, SANXING_GROUPS } from '../constants.ts';
import { TIANGAN_WUHE } from './bazi_hehua.ts'; // B1305 单源：天干五合表
import { assessHuageGrade } from './bazi_huage_grade.ts'; // B1738 化格配支分等

/** 天干五合对集合（正反序共用；B1305 天地德合/君臣庆会判据用） */
const TIANGAN_WUHE_SET = new Set(
  TIANGAN_WUHE.flatMap(([a, b]) => [`${a}${b}`, `${b}${a}`]),
);
import {
  detectShiShiDeLing,
  detectChaoGongFuJia,
  detectShunNiWangShuai,
} from './bazi_structural.ts';

// ═══════════════════════════════════════════
// 类型声明
// ═══════════════════════════════════════════

export type PatternCategory = 'normal' | 'special' | 'congge' | 'huage';

export interface BaziCondition {
  type: 'yueling' | 'tougan' | 'element_count' | 'stem_combo' | 'no_element' | 'branch_combo' | 'wangshuai' | 'structural' | 'xingchong';
  description: string;
  check: (chart: BaziChart, scoring: BaziScoring) => boolean;
}

export interface BaziPattern {
  name: string;
  category: PatternCategory;
  conditions: BaziCondition[];
  breakConditions: BaziCondition[];
  description: string;
  implications: string;
  favorableElements: string[];
  source: string;
}

export interface DetectedBaziPattern {
  patternName: string;
  category: PatternCategory;
  matched: boolean;
  confidence: number;       // 0-1
  details: string;
  implications: string;
  favorableElements: string[];
  source: string;
  /** B497：命中的破格条件描述（诚信化审计标注：下游报告层可呈现「为何破格」） */
  breakReasons?: string[];
}

// ═══════════════════════════════════════════
// 辅助函数
// ═══════════════════════════════════════════

// getElement is imported from bazi_wuxing_utils.ts

/** 获取四柱天干列表（排除日主） */
function getOtherStems(chart: BaziChart): string[] {
  return [chart.year.gan, chart.month.gan, chart.hour.gan];
}

/** 获取四柱地支列表 */
function getAllBranches(chart: BaziChart): string[] {
  return [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi];
}

/** 统计某五行在四柱中出现的次数（天干+地支藏干） */
function countElement(chart: BaziChart, element: string): number {
  let count = 0;
  const stems = [chart.year.gan, chart.month.gan, chart.day.gan, chart.hour.gan];
  for (const s of stems) {
    if (getElement(s) === element) count++;
  }
  for (const zhi of getAllBranches(chart)) {
    const cangs = ZHI_CANG_GAN[zhi] || [];
    for (const cg of cangs) {
      if (getElement(cg) === element) count++;
    }
  }
  return count;
}

/** 检查某十神是否透干（年/月/时天干） */
function isShishenTougan(chart: BaziChart, dayGan: string, shishen: string): boolean {
  return getOtherStems(chart).some((s) => getTenGod(dayGan, s) === shishen);
}

// ── B492：破格维度工具（《千里命稿》八格破坏条款对拍实装）──
// 权威依据：①《千里命稿》「八格之破坏：正官为格（一）见伤官而无印（二）遇刑冲破害（三）杀来混杂；
// 七杀为格（一）遇刑冲破害…」；②《渊海子平》「如时干逢杀，乃官杀混杂。盖四柱有刑冲破害，皆未为吉」；
// ③《命理正宗》「官星正气、忌见刑冲」「岁月时中、大怕官杀混杂」；
// ④《子平真诠》「庚金混杂，乙以合之，合煞留官，是杂煞而取清」——混杂逢合取清不破。

const B492_ZHI_CHONG: Record<string, string> = {
  '子': '午', '丑': '未', '寅': '申', '卯': '酉', '辰': '戌', '巳': '亥',
  '午': '子', '未': '丑', '申': '寅', '酉': '卯', '戌': '辰', '亥': '巳',
};
// 三刑互刑对（寅巳申无恩/丑戌未恃势/子卯无礼）；辰午酉亥自刑需两支同见，单月支不判
const B492_XING_PAIRS: [string, string][] = [
  ['寅', '巳'], ['巳', '申'], ['寅', '申'],
  ['丑', '戌'], ['戌', '未'], ['丑', '未'],
  ['子', '卯'],
];
const B492_GAN_HE: Record<string, string> = {
  '甲': '己', '乙': '庚', '丙': '辛', '丁': '壬', '戊': '癸',
  '己': '甲', '庚': '乙', '辛': '丙', '壬': '丁', '癸': '戊',
};

/** 月令提纲（格局所在）被其余柱地支刑或冲。六破表无本地权威语料，按红线 4 不臆造 */
function isTigangXingchong(chart: BaziChart): boolean {
  const monthZhi = chart.month.zhi;
  return [chart.year.zhi, chart.day.zhi, chart.hour.zhi].some((z) =>
    B492_ZHI_CHONG[z] === monthZhi ||
    B492_XING_PAIRS.some(([a, b]) => (z === a && monthZhi === b) || (z === b && monthZhi === a)),
  );
}

/** 官杀混杂且无合杀取清：七杀透干，且他干无七杀之合神（《真诠》合煞留官） */
function isHunzaWithoutHe(chart: BaziChart, dayGan: string): boolean {
  const stems = getOtherStems(chart);
  const shaGan = stems.find((s) => getTenGod(dayGan, s) === '七杀');
  if (!shaGan) return false;
  const heGan = B492_GAN_HE[shaGan];
  return !stems.some((s) => s === heGan);
}

/** 日主身弱（《千里命稿》八格破坏「日干弱」前提，复用既有旺衰模型输出，不新造阈值） */
function isDayWeak(scoring: BaziScoring): boolean {
  return scoring.wangshuaiLevel === '偏弱' || scoring.wangshuaiLevel === '极弱';
}

/** 月令本气十神 */
function getYuelingShishen(chart: BaziChart, dayGan: string): string {
  const monthCangs = ZHI_CANG_GAN[chart.month.zhi] || [];
  if (monthCangs.length === 0) return '';
  return getTenGod(dayGan, monthCangs[0]);
}

/**
 * 透干取格：月令藏干中哪个在天干透出，即用该藏干的十神取格
 * 参考《子平真诠》：「用神专凭月令，月令藏干透出者取之」
 * 优先顺序：本气透干 > 中气透干 > 余气透干 > 无透干用本气
 */
function getYuelingTouganShishen(chart: BaziChart, dayGan: string): string {
  const monthCangs = ZHI_CANG_GAN[chart.month.zhi] || [];
  if (monthCangs.length === 0) return '';
  const tianGanList = [chart.year.gan, chart.month.gan, chart.hour.gan];
  // 按本气→中气→余气顺序检查透干
  for (const gan of monthCangs) {
    if (tianGanList.includes(gan)) {
      return getTenGod(dayGan, gan);
    }
  }
  // 无透干则用本气
  return getTenGod(dayGan, monthCangs[0]);
}

/** 检查月令是否为日干之禄（建禄格判定） */
function isMonthZhiLu(dayGan: string, monthZhi: string): boolean {
  const LU_MAP: Record<string, string> = {
    '甲': '寅', '乙': '卯', '丙': '巳', '丁': '午',
    '戊': '巳', '己': '午', '庚': '申', '辛': '酉', '壬': '亥', '癸': '子',
  };
  return LU_MAP[dayGan] === monthZhi;
}

/** 检查月令是否为日干之羊刃（月劫格判定） */
function isMonthZhiYangren(dayGan: string, monthZhi: string): boolean {
  const YANG_REN: Record<string, string> = {
    '甲': '卯', '丙': '午', '戊': '午', '庚': '酉', '壬': '子',
  };
  return YANG_REN[dayGan] === monthZhi;
}

/** 检查四柱中是否完全没有某五行 */
function hasNoElement(chart: BaziChart, element: string): boolean {
  const stems = [chart.year.gan, chart.month.gan, chart.day.gan, chart.hour.gan];
  if (stems.some((s) => getElement(s) === element)) return false;
  for (const zhi of getAllBranches(chart)) {
    const cangs = ZHI_CANG_GAN[zhi] || [];
    if (cangs.some((cg) => getElement(cg) === element)) return false;
  }
  return true;
}

/**
 * 检查日主在地支是否有根（任意藏干同五行即算）。
 * B498：原只查本气根，漏判中气/余气根（如甲见辰中乙）。语证《滴天髓阐微》真从原注：
 * 「日主孤立无气，无地人元，绝无一毫生扶之意，财官强甚，乃为真从也」——
 * 「无地人元」=地支藏干（人元）全无日主之根；辰中乙木亦为「一毫生扶」，真从不成。
 */
function hasDayMasterRootInBranches(chart: BaziChart): boolean {
  const dayElem = getElement(chart.day.gan);
  return getAllBranches(chart).some(zhi => {
    const cangs = ZHI_CANG_GAN[zhi] || [];
    return cangs.some(cg => getElement(cg) === dayElem);
  });
}

/** B1186：天干五合对（《三命通会》：甲己中正之合/乙庚仁义之合/丙辛威制/丁壬淫慝/戊癸无情） */
const STEM_PAIR_COMBOS: Array<[string, string]> = [['甲', '己'], ['乙', '庚'], ['丙', '辛'], ['丁', '壬'], ['戊', '癸']];

/** B1270：十干禄位支（甲禄寅/乙禄卯/丙戊禄巳/丁己禄午/庚禄申/辛禄酉/壬禄亥/癸禄子） */
const GANZHI_HELU_LUZHI: Record<string, string> = {
  甲: '寅', 乙: '卯', 丙: '巳', 戊: '巳', 丁: '午', 己: '午',
  庚: '申', 辛: '酉', 壬: '亥', 癸: '子',
};
/**
 * B1270：干支合禄格之合禄柱对（五行精纪引《八字金书》@79604 + 余仿次外推）。
 * 原文明列：甲→己亥、乙→庚戌、丙/戊→辛巳/丙申、丁/己→壬午/丁未。
 * 外推（模式：干五合日干 + 支六合本禄位 或 支即本禄位）+ 阎东叟书
 * 禄气亲帝坐段（@81513「壬人得丁亥，癸人得戊子」）互证：
 * 庚→乙巳、辛→丙辰、壬→丁巳/丁亥、癸→戊子。
 */
const GANZHI_HELU_PAIRS: Record<string, string[]> = {
  甲: ['己亥'],
  乙: ['庚戌'],
  丙: ['辛巳', '丙申'],
  戊: ['辛巳', '丙申'],
  丁: ['壬午', '丁未'],
  己: ['壬午', '丁未'],
  庚: ['乙巳'],
  辛: ['丙辰'],
  壬: ['丁巳', '丁亥'],
  癸: ['戊子'],
};
/** B1186：印星透干但被合去（与其它他干五合，合绊不生身）→ 从财格豁免。
 *  语证：《千里命稿》L1690 从财例「天干乙木被庚合…日干全无一点生气，是为从财格」。 */
function isYinCombinedAway(chart: BaziChart, dayElem: string): boolean {
  const yinElem = getShengElement(dayElem);
  const others = getOtherStems(chart);
  const yinStems = others.filter((s) => getElement(s) === yinElem);
  if (yinStems.length === 0) return false;
  return others.some((s) => yinStems.some((y) => {
    if (y === s) return false;
    return STEM_PAIR_COMBOS.some(([a, b]) => (y === a && s === b) || (y === b && s === a));
  }));
}

/** B1186：日主本气根检查（仅本气藏干算根——余气/墓库藏干不算「一点生气」：
 *  《千里命稿》从财例 L1690 戌中丁火仍判从财、从儿例 L1708 辰中癸水仍判从儿），
 *  局/方成员支豁免（支成财局/食伤局后本气随局转化，如从财2 巳酉丑会金局、从儿1 寅卯辰会东方）。 */
function hasDayMasterRootOutsideJu(chart: BaziChart, dayElem: string, juElem: string): boolean {
  const branches = getAllBranches(chart);
  const inSanhe = SANHE_FULL[juElem] || [];
  const inSanhui = SANHUI_FULL[juElem] || [];
  const juFull = inSanhe.length > 0 && (inSanhe.every(b => branches.includes(b)) || inSanhui.every(b => branches.includes(b)));
  return branches.some((zhi) => {
    if (juFull && (inSanhe.includes(zhi) || inSanhui.includes(zhi))) return false;
    const cangs = ZHI_CANG_GAN[zhi] || [];
    return cangs.length > 0 && getElement(cangs[0]) === dayElem;
  });
}

// ═══════════════════════════════════════════
// 格局定义库
// ═══════════════════════════════════════════

/** 正格（8种） */
const NORMAL_PATTERNS: BaziPattern[] = [
  {
    name: '正官格',
    category: 'normal',
    conditions: [{
      type: 'yueling',
      description: '月令透干为正官（或本气为正官）',
      check: (chart, _scoring) => {
        const touGanShishen = getYuelingTouganShishen(chart, chart.day.gan);
        return touGanShishen === '正官';
      },
    }],
    breakConditions: [
      {
        type: 'tougan',
        description: '伤官透干而无印制（《千里命稿》八格破坏：见伤官而无印）',
        check: (chart, _scoring) =>
          isShishenTougan(chart, chart.day.gan, '伤官') &&
          !isShishenTougan(chart, chart.day.gan, '正印') &&
          !isShishenTougan(chart, chart.day.gan, '偏印'),
      },
      {
        type: 'tougan',
        description: '杀来混杂而无合杀取清（《千里命稿》杀来混杂；《子平真诠》合煞留官则不破）',
        check: (chart, _scoring) => isHunzaWithoutHe(chart, chart.day.gan),
      },
      {
        type: 'xingchong',
        description: '月令提纲被刑冲（《命理正宗》官星正气忌见刑冲；六破表无权威语料未实装）',
        check: (chart, _scoring) => isTigangXingchong(chart),
      },
    ],
    description: '月令本气为正官，正气官星',
    implications: '为人端正守纪，有管理才能，适合公职。喜财印相辅，忌伤官见官。',
    favorableElements: ['财', '印'],
    source: '《子平真诠》：「八字用神，专凭月令。月令本气为正官，即取正官格。」',
  },
  {
    name: '七杀格',
    category: 'normal',
    conditions: [{
      type: 'yueling',
      description: '月令透干为七杀（或本气为七杀）',
      check: (chart, _scoring) => {
        const touGanShishen = getYuelingTouganShishen(chart, chart.day.gan);
        return touGanShishen === '七杀';
      },
    }],
    breakConditions: [
      {
        type: 'tougan',
        description: '食神制杀太过',
        check: (chart, scoring) => (scoring.tenGodScores['食神'] || 0) > 20,
      },
      {
        type: 'xingchong',
        description: '月令提纲被刑冲（《千里命稿》八格破坏：七杀为格遇刑冲破害）',
        check: (chart, _scoring) => isTigangXingchong(chart),
      },
    ],
    description: '月令本气为七杀，偏官当令',
    implications: '为人果断有魄力，具开创精神。喜食神制杀或羊刃合杀，忌官杀混杂。',
    favorableElements: ['食神', '印'],
    source: '《子平真诠》：「月令本气为七杀，即取七杀格。」',
  },
  {
    name: '正财格',
    category: 'normal',
    conditions: [{
      type: 'yueling',
      description: '月令透干为正财（或本气为正财）',
      check: (chart, _scoring) => {
        const touGanShishen = getYuelingTouganShishen(chart, chart.day.gan);
        return touGanShishen === '正财';
      },
    }],
    breakConditions: [
      {
        type: 'tougan',
        description: '比劫夺财',
        check: (chart, scoring) => (scoring.tenGodScores['比肩'] || 0) + (scoring.tenGodScores['劫财'] || 0) > 25,
      },
      {
        type: 'xingchong',
        description: '月令提纲被刑冲（《千里命稿》八格破坏：正偏财遇刑冲破害）',
        check: (chart, _scoring) => isTigangXingchong(chart),
      },
      {
        type: 'tougan',
        description: '日干弱而杀透财生（《千里命稿》：日干弱，七杀重，财又生杀）',
        check: (chart, scoring) => isDayWeak(scoring) && isShishenTougan(chart, chart.day.gan, '七杀'),
      },
    ],
    description: '月令本气为正财，财星当令',
    implications: '为人务实勤劳，经济观念强。喜官星护财，忌比劫夺财。',
    favorableElements: ['官', '食伤'],
    source: '《子平真诠》：「月令本气为正财，即取正财格。」',
  },
  {
    name: '偏财格',
    category: 'normal',
    conditions: [{
      type: 'yueling',
      description: '月令透干为偏财（或本气为偏财）',
      check: (chart, _scoring) => {
        const touGanShishen = getYuelingTouganShishen(chart, chart.day.gan);
        return touGanShishen === '偏财';
      },
    }],
    breakConditions: [
      {
        type: 'tougan',
        description: '劫财夺财',
        check: (chart, scoring) => (scoring.tenGodScores['劫财'] || 0) > 15,
      },
      {
        type: 'xingchong',
        description: '月令提纲被刑冲（《千里命稿》八格破坏：正偏财遇刑冲破害）',
        check: (chart, _scoring) => isTigangXingchong(chart),
      },
      {
        type: 'tougan',
        description: '日干弱而杀透财生（《千里命稿》：日干弱，七杀重，财又生杀）',
        check: (chart, scoring) => isDayWeak(scoring) && isShishenTougan(chart, chart.day.gan, '七杀'),
      },
    ],
    description: '月令本气为偏财，偏财当令',
    implications: '为人慷慨大方，善于经营。喜官星护财，忌劫财夺财。',
    favorableElements: ['官', '食伤'],
    source: '《子平真诠》：「月令本气为偏财，即取偏财格。」',
  },
  {
    name: '正印格',
    category: 'normal',
    conditions: [{
      type: 'yueling',
      description: '月令透干为正印（或本气为正印）',
      check: (chart, _scoring) => {
        const touGanShishen = getYuelingTouganShishen(chart, chart.day.gan);
        return touGanShishen === '正印';
      },
    }],
    breakConditions: [
      {
        type: 'tougan',
        description: '财星破印',
        check: (chart, scoring) => (scoring.tenGodScores['正财'] || 0) + (scoring.tenGodScores['偏财'] || 0) > 20,
      },
      {
        type: 'xingchong',
        description: '月令提纲被刑冲（《千里命稿》八格破坏：偏正印遇刑冲破害）',
        check: (chart, _scoring) => isTigangXingchong(chart),
      },
    ],
    description: '月令本气为正印，印星当令',
    implications: '为人慈祥好学，有长辈缘。喜官杀生印，忌财星破印。',
    favorableElements: ['官杀', '比劫'],
    source: '《子平真诠》：「月令本气为正印，即取正印格。」',
  },
  {
    name: '偏印格',
    category: 'normal',
    conditions: [{
      type: 'yueling',
      description: '月令透干为偏印（或本气为偏印）',
      check: (chart, _scoring) => {
        const touGanShishen = getYuelingTouganShishen(chart, chart.day.gan);
        return touGanShishen === '偏印';
      },
    }],
    breakConditions: [
      {
        type: 'tougan',
        description: '偏印夺食',
        check: (chart, scoring) => (scoring.tenGodScores['食神'] || 0) > 10 && (scoring.tenGodScores['偏印'] || 0) > 15,
      },
      {
        type: 'xingchong',
        description: '月令提纲被刑冲（《千里命稿》八格破坏：偏正印遇刑冲破害）',
        check: (chart, _scoring) => isTigangXingchong(chart),
      },
    ],
    description: '月令本气为偏印，枭神当令',
    implications: '为人精明内敛，多才多艺。喜偏财制枭，忌枭神夺食。',
    favorableElements: ['财', '比劫'],
    source: '《子平真诠》：「月令本气为偏印，即取偏印格。」',
  },
  {
    name: '食神格',
    category: 'normal',
    conditions: [{
      type: 'yueling',
      description: '月令透干为食神（或本气为食神）',
      check: (chart, _scoring) => {
        const touGanShishen = getYuelingTouganShishen(chart, chart.day.gan);
        return touGanShishen === '食神';
      },
    }],
    breakConditions: [
      {
        type: 'tougan',
        description: '偏印夺食',
        check: (chart, scoring) => (scoring.tenGodScores['偏印'] || 0) > 15,
      },
      {
        type: 'xingchong',
        description: '月令提纲被刑冲（《千里命稿》八格破坏：食神遇刑冲破害）',
        check: (chart, _scoring) => isTigangXingchong(chart),
      },
      {
        type: 'tougan',
        description: '日干弱而露杀（《千里命稿》：日干弱，食神生财，而又露杀）',
        check: (chart, scoring) => isDayWeak(scoring) && isShishenTougan(chart, chart.day.gan, '七杀'),
      },
    ],
    description: '月令本气为食神，食神当令',
    implications: '为人温和有礼，衣禄丰足。喜财星流通，忌枭神夺食。',
    favorableElements: ['财', '官'],
    source: '《子平真诠》：「月令本气为食神，即取食神格。」',
  },
  {
    name: '伤官格',
    category: 'normal',
    conditions: [{
      type: 'yueling',
      description: '月令透干为伤官（或本气为伤官）',
      check: (chart, _scoring) => {
        const touGanShishen = getYuelingTouganShishen(chart, chart.day.gan);
        return touGanShishen === '伤官';
      },
    }],
    breakConditions: [
      {
        type: 'tougan',
        description: '官星见伤官',
        check: (chart, scoring) => (scoring.tenGodScores['正官'] || 0) > 10,
      },
      {
        type: 'xingchong',
        description: '月令提纲被刑冲（《千里命稿》八格破坏：伤官遇刑冲破害）',
        check: (chart, _scoring) => isTigangXingchong(chart),
      },
    ],
    description: '月令本气为伤官，伤官当令',
    implications: '为人聪明活跃，才华横溢。喜佩印制伤或生财，忌官星见伤。',
    favorableElements: ['财', '印'],
    source: '《子平真诠》：「月令本气为伤官，即取伤官格。」',
  },
];

/** 从格（6种） */
const CONGGE_PATTERNS: BaziPattern[] = [
  {
    name: '从财格',
    category: 'congge',
    conditions: [
      { type: 'wangshuai', description: '日主极弱且地支无本气根（余气不算「一点生气」、财局成员支豁免；《千里命稿》L1690 戌中丁火仍从财；阈值 32 按书例边界 29.59/30.61/27.55 锚定，B1186）', check: (_c, s) => s.wangshuaiScore < 32 && !hasDayMasterRootOutsideJu(_c, getElement(_c.day.gan), getKeElement(getElement(_c.day.gan))) },
      { type: 'no_element', description: '他干无比劫印星透干（印星被五合合去者豁免——《千里命稿》从财例「乙木被庚合」仍从财；B498 修复：原调 hasNoElement(chart, dayElem) 含日干自身恒 false，从财格死区全库零成立）', check: (chart, _s) => {
        const dayElem = getElement(chart.day.gan);
        const yinElem = getShengElement(dayElem);
        const yinAway = isYinCombinedAway(chart, dayElem);
        return !getOtherStems(chart).some(s => getElement(s) === dayElem || (getElement(s) === yinElem && !yinAway));
      }},
      { type: 'element_count', description: '财星极旺', check: (chart, _s) => {
        const dayElem = getElement(chart.day.gan);
        const caiElem = getKeElement(dayElem);
        return countElement(chart, caiElem) >= 4;
      }},
    ],
    breakConditions: [{
      type: 'tougan',
      description: '比劫或印星透干破从（印被五合合去者豁免，B1186）',
      check: (chart, _s) => {
        const dayElem = getElement(chart.day.gan);
        const yinElem = getShengElement(dayElem);
        const yinAway = isYinCombinedAway(chart, dayElem);
        return getOtherStems(chart).some(s => getElement(s) === dayElem || (getElement(s) === yinElem && !yinAway));
      },
    }],
    description: '日主极弱无根，财星极旺，从财之势',
    implications: '富命之象，善于理财经营。大运行财官则发，行比劫印则破。',
    favorableElements: ['财', '官杀'],
    source: '《滴天髓》：「从象者，从其旺势也。」',
  },
  {
    name: '从杀格',
    category: 'congge',
    conditions: [
      { type: 'wangshuai', description: '日主极弱且地支无本气根（官杀局成员支豁免；阈值 32 按《千里命稿》书例边界锚定，B1186）', check: (_c, s) => s.wangshuaiScore < 32 && !hasDayMasterRootOutsideJu(_c, getElement(_c.day.gan), getKeMeElement(getElement(_c.day.gan))) },
      { type: 'element_count', description: '官杀极旺', check: (chart, _s) => {
        const dayElem = getElement(chart.day.gan);
        const guanElem = getKeMeElement(dayElem);
        return countElement(chart, guanElem) >= 4;
      }},
    ],
    breakConditions: [{
      type: 'tougan',
      description: '食伤制杀破从',
      check: (chart, _s) => {
        const dayElem = getElement(chart.day.gan);
        const shishangElem = getShengMeTo(dayElem);
        return getOtherStems(chart).some(s => getElement(s) === shishangElem);
      },
    }, {
      type: 'tougan',
      description: '印透有根化杀破从（《滴天髓·从象》「绝无一毫生扶之意乃为真从」；命例甲木透干不能弃命从杀）',
      check: (chart, _s) => {
        const dayElem = getElement(chart.day.gan);
        const yinElem = getShengElement(dayElem);
        // 印透他干且印行见于地支藏干（有根）；虚浮无根不破（《滴天髓》@97521 乙比虚浮仍真从）
        const yinTou = getOtherStems(chart).some(s => getElement(s) === yinElem);
        const yinRoot = getAllBranches(chart).some(z => (ZHI_CANG_GAN[z] || []).some(cg => getElement(cg) === yinElem));
        return yinTou && yinRoot;
      },
    }],
    description: '日主极弱无根，官杀极旺，从杀之势',
    implications: '贵命之象，有权势地位。大运行杀财则贵，行食伤印则败。',
    favorableElements: ['官杀', '财'],
    source: '《滴天髓》：「从象者，从其旺势也。」',
  },
  {
    name: '从儿格',
    category: 'congge',
    conditions: [
      { type: 'wangshuai', description: '日主极弱且地支无本气根（食伤局成员支豁免——《千里命稿》L1708 从儿例寅卯辰会方、辰中癸水仍从儿；阈值 32 按书例边界锚定，B1186）', check: (_c, s) => s.wangshuaiScore < 32 && !hasDayMasterRootOutsideJu(_c, getElement(_c.day.gan), getShengMeTo(getElement(_c.day.gan))) },
      { type: 'element_count', description: '食伤极旺', check: (chart, _s) => {
        const dayElem = getElement(chart.day.gan);
        const shishangElem = getShengMeTo(dayElem);
        return countElement(chart, shishangElem) >= 4;
      }},
    ],
    breakConditions: [{
      type: 'tougan',
      description: '印星制食伤破从',
      check: (chart, _s) => {
        const dayElem = getElement(chart.day.gan);
        const yinElem = getShengElement(dayElem);
        return getOtherStems(chart).some(s => getElement(s) === yinElem);
      },
    }],
    description: '日主极弱无根，食伤极旺，从儿之势',
    implications: '才命之象，才华出众。大运行食伤财则发，行印比则败。',
    favorableElements: ['食伤', '财'],
    source: '《滴天髓》：「从儿不论身强弱，只要吾儿再见儿。」',
  },
  {
    name: '从势格',
    category: 'congge',
    conditions: [
      { type: 'wangshuai', description: '日主极弱且地支无藏干根（《滴天髓》真从：无地人元绝无一毫生扶；阈值 32 按《千里命稿》从财/从儿书例边界锚定，B1186；从势无局归属，保留全藏干口径）', check: (_c, s) => s.wangshuaiScore < 32 && !hasDayMasterRootInBranches(_c) },
      { type: 'element_count', description: '财官食伤均旺', check: (chart, _s) => {
        const dayElem = getElement(chart.day.gan);
        const cai = countElement(chart, getKeElement(dayElem));
        const guan = countElement(chart, getKeMeElement(dayElem));
        const shishang = countElement(chart, getShengMeTo(dayElem));
        return cai >= 2 && guan >= 2 && shishang >= 2;
      }},
    ],
    breakConditions: [{
      type: 'tougan',
      description: '比劫印星破从',
      check: (chart, _s) => {
        const dayElem = getElement(chart.day.gan);
        const yinElem = getShengElement(dayElem);
        return getOtherStems(chart).some(s => getElement(s) === dayElem || getElement(s) === yinElem);
      },
    }],
    description: '日主极弱，财官食伤并旺，从其旺势',
    implications: '多才多能，富贵兼得。大运行顺势则发，逆势则败。',
    favorableElements: ['财', '官杀', '食伤'],
    source: '《滴天髓·从象》原文：「变者，必从五行之气势也，曰从财，曰从官杀，曰从食伤，曰从强，曰从弱，曰从势。」（B3338 校勘：旧引「从势不分财官食伤，只要大势归一」原书无此逐字句，系现代归纳）',
  },
  {
    name: '从强格',
    category: 'congge',
    conditions: [
      { type: 'wangshuai', description: '日主旺而不失令（《千里命稿》L1721「日主又不失令，绝无一毫财星官杀之气，谓之二人同心」；阈值 >50 按书例壬子癸卯甲子甲子 ws=55.10 实测锚定，B2602）', check: (_c, s) => s.wangshuaiScore > 50 },
      { type: 'no_element', description: '四柱仅有比劫印星，无财官食伤（书证 L1721「绝无一毫财星官杀之气」；食伤非破格构成项——L1723「食伤以有印绶冲克而必凶」属行运吉凶论，B2602 修正原把食伤误入破格）', check: (chart, _s) => {
        const dayGan = chart.day.gan;
        const allGans: string[] = [chart.year.gan, chart.month.gan, chart.hour.gan];
        for (const zhi of getAllBranches(chart)) {
          allGans.push(...(ZHI_CANG_GAN[zhi] || []));
        }
        return allGans.every(g => {
          const god = getTenGod(dayGan, g);
          return ['比肩', '劫财', '正印', '偏印'].includes(god);
        });
      }},
    ],
    breakConditions: [{
      type: 'element_count',
      description: '见财官破从（书证 L1723「一见财星官杀，谓之触怒强神，势尤殆矣」；食伤在原局有印冲克不破格，B2602）',
      check: (chart, _s) => {
        const dayGan = chart.day.gan;
        const allGans: string[] = [chart.year.gan, chart.month.gan, chart.hour.gan];
        for (const zhi of getAllBranches(chart)) {
          allGans.push(...(ZHI_CANG_GAN[zhi] || []));
        }
        return allGans.some(g => {
          const god = getTenGod(dayGan, g);
          return ['正财', '偏财', '正官', '七杀'].includes(god);
        });
      },
    }],
    description: '日主旺而不失令，四柱印绶比劫重重，从其强神（二人同心）',
    implications: '刚强果断，有领袖气质。大运行比劫印则发，行财官则破（食伤有印制亦凶）。',
    favorableElements: ['比劫', '印'],
    source: '《千里命稿》：「四柱印绶重重，比劫亦多，日主又不失令，绝无一毫财星官杀之气，谓之二人同心。宜顺而不宜逆，则即从强可也。」',
  },
  {
    name: '从旺格',
    category: 'congge',
    conditions: [
      { type: 'wangshuai', description: '日主旺之极（《千里命稿》L1716「旺之极矣，无财官伤食可取，唯有作从旺论」；阈值 >80）', check: (_c, s) => s.wangshuaiScore > 80 },
      { type: 'no_element', description: '四柱皆比劫、或有印绶之生，无财官伤食可取（主气口径：天干+四支主气十神⊆比劫印——书例癸卯乙卯甲寅乙亥 L1716「寅之禄」不拆丙戊余气仍「无财官伤食可取」；食伤余气不破：L1718「若局中印轻，逢伤食不妨」，B2602）', check: (chart, _s) => {
        const dayGan = chart.day.gan;
        const mainGans: string[] = [chart.year.gan, chart.month.gan, chart.hour.gan, chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi].map(g => g);
        return mainGans.every(g => {
          const god = getTenGod(dayGan, g);
          return ['比肩', '劫财', '正印', '偏印'].includes(god);
        });
      }},
    ],
    breakConditions: [{
      type: 'element_count',
      description: '见官杀犯旺破从（书证 L1718「逢官杀谓之犯旺，凶祸立至」全藏干口径；财星透干众利相争九死一生同破——书例寅中戊财余气不透不破，B2602）',
      check: (chart, _s) => {
        const dayGan = chart.day.gan;
        const allGans: string[] = [chart.year.gan, chart.month.gan, chart.hour.gan];
        for (const zhi of getAllBranches(chart)) {
          allGans.push(...(ZHI_CANG_GAN[zhi] || []));
        }
        const caigans: string[] = [chart.year.gan, chart.month.gan, chart.hour.gan];
        return allGans.some(g => ['正官', '七杀'].includes(getTenGod(dayGan, g))) ||
          caigans.some(g => ['正财', '偏财'].includes(getTenGod(dayGan, g)));
      },
    }],
    description: '日主旺之极，四柱比劫重重，绝无官杀之制，从其旺神',
    implications: '性格刚烈，独立自主。大运行比劫印则发，逢官杀犯旺凶祸立至，遇财星众利相争九死一生。',
    favorableElements: ['比劫', '印'],
    source: '《千里命稿》：「四柱皆比劫，绝无官杀之制，或有印绶之生，是旺之极者，只得从其旺神。」',
  },
];

/** 化格（5种） */
const HUA_PATTERNS: BaziPattern[] = [
  {
    name: '甲己化土格',
    category: 'huage',
    conditions: [{
      type: 'stem_combo',
      description: '日干与月干甲己合化土',
      check: (chart, _s) => {
        const dayGan = chart.day.gan;
        const monthGan = chart.month.gan;
        return (dayGan === '甲' && monthGan === '己') || (dayGan === '己' && monthGan === '甲');
      },
    }, {
      type: 'yueling',
      description: '月令为辰戌丑未（四季土月，《滴天髓》原注：「甲日主生于四季…有一辰字，乃为化得真」），化气得令',
      check: (chart, _s) => ['辰', '戌', '丑', '未'].includes(chart.month.zhi),
    }, {
      type: 'branch_combo',
      description: '四柱地支见辰（得龙以运之，《滴天髓》：「又得龙以运之，此为真化矣」；任氏：「凡十干逢辰位，必干透化神，此一定不易之理」）',
      check: (chart, _s) => getAllBranches(chart).includes('辰'),
    }],
    breakConditions: [{
      type: 'element_count',
      description: '木旺破化',
      check: (chart, _s) => countElement(chart, '木') >= 3,
    }, {
      type: 'tougan',
      description: '争合妒合不化（《滴天髓·化象》：「有争合、妒合、分合之别……虽合不化」；真化须「独自相合」，年时干再透合神双方之干即争）',
      check: (chart, _s) => {
        const dayGan = chart.day.gan;
        const monthGan = chart.month.gan;
        return chart.year.gan === dayGan || chart.year.gan === monthGan ||
               chart.hour.gan === dayGan || chart.hour.gan === monthGan;
      },
    }],
    description: '甲己合化土，化气为土；《三命通会》论十干化气：喜戊辰时生四季月其土成象，不可见火（B1740）',
    implications: '化土者诚信厚重，化气成功则大贵。喜火土生扶，忌木克破化。',
    favorableElements: ['火', '土'],
    source: '《三命通会》：「甲己化土，中正之合。」',
  },
  {
    name: '乙庚化金格',
    category: 'huage',
    conditions: [{
      type: 'stem_combo',
      description: '日干与月干乙庚合化金',
      check: (chart, _s) => {
        const dayGan = chart.day.gan;
        const monthGan = chart.month.gan;
        return (dayGan === '乙' && monthGan === '庚') || (dayGan === '庚' && monthGan === '乙');
      },
    }, {
      type: 'yueling',
      description: '月令为申酉戌（秋月，《滴天髓》：「乙庚生于秋月…此为真化矣」），化气得令',
      check: (chart, _s) => ['申', '酉', '戌'].includes(chart.month.zhi),
    }, {
      type: 'branch_combo',
      description: '四柱地支见辰（得龙以运之，《滴天髓》：「又得龙以运之，此为真化矣」；任氏：「凡十干逢辰位，必干透化神，此一定不易之理」）',
      check: (chart, _s) => getAllBranches(chart).includes('辰'),
    }],
    breakConditions: [{
      type: 'element_count',
      description: '火旺破化',
      check: (chart, _s) => countElement(chart, '火') >= 3,
    }, {
      type: 'tougan',
      description: '争合妒合不化（《滴天髓·化象》：「有争合、妒合、分合之别……虽合不化」；真化须「独自相合」，年时干再透合神双方之干即争）',
      check: (chart, _s) => {
        const dayGan = chart.day.gan;
        const monthGan = chart.month.gan;
        return chart.year.gan === dayGan || chart.year.gan === monthGan ||
               chart.hour.gan === dayGan || chart.hour.gan === monthGan;
      },
    }],
    description: '乙庚合化金，化气为金；《三命通会》论十干化气：切要火为官，故喜丙丁巳午，忌见戊癸日时（B1740）',
    implications: '化金者刚毅果决，化气成功则威权。喜土金生扶，忌火克破化。',
    favorableElements: ['土', '金'],
    source: '《三命通会》：「乙庚化金，仁义之合。」',
  },
  {
    name: '丙辛化水格',
    category: 'huage',
    conditions: [{
      type: 'stem_combo',
      description: '日干与月干丙辛合化水',
      check: (chart, _s) => {
        const dayGan = chart.day.gan;
        const monthGan = chart.month.gan;
        return (dayGan === '丙' && monthGan === '辛') || (dayGan === '辛' && monthGan === '丙');
      },
    }, {
      type: 'yueling',
      description: '月令为亥子丑（冬月，《滴天髓》：「丙辛生于冬月…此为真化矣」），化气得令',
      check: (chart, _s) => ['亥', '子', '丑'].includes(chart.month.zhi),
    }, {
      type: 'branch_combo',
      description: '四柱地支见辰（得龙以运之，《滴天髓》：「又得龙以运之，此为真化矣」；任氏：「凡十干逢辰位，必干透化神，此一定不易之理」）',
      check: (chart, _s) => getAllBranches(chart).includes('辰'),
    }],
    breakConditions: [{
      type: 'element_count',
      description: '土旺破化',
      check: (chart, _s) => countElement(chart, '土') >= 3,
    }, {
      type: 'tougan',
      description: '争合妒合不化（《滴天髓·化象》：「有争合、妒合、分合之别……虽合不化」；真化须「独自相合」，年时干再透合神双方之干即争）',
      check: (chart, _s) => {
        const dayGan = chart.day.gan;
        const monthGan = chart.month.gan;
        return chart.year.gan === dayGan || chart.year.gan === monthGan ||
               chart.hour.gan === dayGan || chart.hour.gan === monthGan;
      },
    }],
    description: '丙辛合化水，化气为水；《三命通会》论十干化气：切要土为官，得辰戌丑未，忌见甲己日时（B1740）',
    implications: '化水者智慧圆融，化气成功则通达。喜金水生扶，忌土克破化。',
    favorableElements: ['金', '水'],
    source: '《三命通会》：「丙辛化水，威制之合。」',
  },
  {
    name: '丁壬化木格',
    category: 'huage',
    conditions: [{
      type: 'stem_combo',
      description: '日干与月干丁壬合化木',
      check: (chart, _s) => {
        const dayGan = chart.day.gan;
        const monthGan = chart.month.gan;
        return (dayGan === '丁' && monthGan === '壬') || (dayGan === '壬' && monthGan === '丁');
      },
    }, {
      type: 'yueling',
      description: '月令为寅卯辰（春月，《滴天髓》：「丁壬生于春月…此为真化矣」），化气得令',
      check: (chart, _s) => ['寅', '卯', '辰'].includes(chart.month.zhi),
    }, {
      type: 'branch_combo',
      description: '四柱地支见辰（得龙以运之，《滴天髓》：「又得龙以运之，此为真化矣」；任氏：「凡十干逢辰位，必干透化神，此一定不易之理」）',
      check: (chart, _s) => getAllBranches(chart).includes('辰'),
    }],
    breakConditions: [{
      type: 'element_count',
      description: '金旺破化',
      check: (chart, _s) => countElement(chart, '金') >= 3,
    }, {
      type: 'tougan',
      description: '争合妒合不化（《滴天髓·化象》：「有争合、妒合、分合之别……虽合不化」；真化须「独自相合」，年时干再透合神双方之干即争）',
      check: (chart, _s) => {
        const dayGan = chart.day.gan;
        const monthGan = chart.month.gan;
        return chart.year.gan === dayGan || chart.year.gan === monthGan ||
               chart.hour.gan === dayGan || chart.hour.gan === monthGan;
      },
    }],
    description: '丁壬合化木，化气为木；《三命通会》论十干化气：切要庚辛申酉为官，忌见乙庚日时（B1740）',
    implications: '化木者仁慈寿长，化气成功则发达。喜水木生扶，忌金克破化。',
    favorableElements: ['水', '木'],
    source: '《三命通会》：「丁壬化木，淫慝之合。」',
  },
  {
    name: '戊癸化火格',
    category: 'huage',
    conditions: [{
      type: 'stem_combo',
      description: '日干与月干戊癸合化火',
      check: (chart, _s) => {
        const dayGan = chart.day.gan;
        const monthGan = chart.month.gan;
        return (dayGan === '戊' && monthGan === '癸') || (dayGan === '癸' && monthGan === '戊');
      },
    }, {
      type: 'yueling',
      description: '月令为巳午未（夏月，《滴天髓》：「戊癸生于夏月…此为真化矣」），化气得令',
      check: (chart, _s) => ['巳', '午', '未'].includes(chart.month.zhi),
    }, {
      type: 'branch_combo',
      description: '四柱地支见辰（得龙以运之，《滴天髓》：「又得龙以运之，此为真化矣」；任氏：「凡十干逢辰位，必干透化神，此一定不易之理」）',
      check: (chart, _s) => getAllBranches(chart).includes('辰'),
    }],
    breakConditions: [{
      type: 'element_count',
      description: '水旺破化',
      check: (chart, _s) => countElement(chart, '水') >= 3,
    }, {
      type: 'tougan',
      description: '争合妒合不化（《滴天髓·化象》：「有争合、妒合、分合之别……虽合不化」；真化须「独自相合」，年时干再透合神双方之干即争）',
      check: (chart, _s) => {
        const dayGan = chart.day.gan;
        const monthGan = chart.month.gan;
        return chart.year.gan === dayGan || chart.year.gan === monthGan ||
               chart.hour.gan === dayGan || chart.hour.gan === monthGan;
      },
    }],
    description: '戊癸合化火，化气为火；《三命通会》论十干化气：切要壬癸亥子为官，忌见丙辛日时（B1740）',
    implications: '化火者礼义文明，化气成功则显达。喜木火生扶，忌水克破化。',
    favorableElements: ['木', '火'],
    source: '《三命通会》：「戊癸化火，无情之合。」',
  },
];

/** 专旺格（5种）
 * 批次38 按《三命通会》卷六收紧：入格要求地支三合局全或三会方全。
 * 批次72 原文直证（《渊海子平·论五行生克》本地殆知阁本@44646）：
 * 「亥卯未逢于甲乙，富贵无疑（曲直格）」「寅午戌遇于丙丁（炎上格）」
 * 「庚辛局全巳酉丑（从革格）」「壬癸格得申子辰（润下格）」「戊己局
 * 全四季（稼穡格）」「木全寅卯辰之方（曲直格）」「金备申酉戌之地
 * （从革格）」「水归亥子丑之源（润下格）」「火临巳午未之域（炎上格）」
 * ——三合局/三会方双口径获原文确证，现行实现逐格吻合。
 */
export const SANHE_FULL: Record<string, string[]> = { // B1742 导出复用（六合三合入命总断）
  木: ['亥', '卯', '未'],
  火: ['寅', '午', '戌'],
  金: ['巳', '酉', '丑'],
  水: ['申', '子', '辰'],
};
const SANHUI_FULL: Record<string, string[]> = {
  木: ['寅', '卯', '辰'],
  火: ['巳', '午', '未'],
  金: ['申', '酉', '戌'],
  水: ['亥', '子', '丑'],
};
function branchJuQuan(branches: string[], elem: string): boolean {
  if (elem === '土') return ['辰', '戌', '丑', '未'].every(b => branches.includes(b));
  return SANHE_FULL[elem].every(b => branches.includes(b)) ||
         SANHUI_FULL[elem].every(b => branches.includes(b));
}
/** B1186：专旺格破格计数——局/方成员支豁免。
 *  三合局/三会方成员是成格本体，非外来克破（语证：《三命通会》卷六「壬癸格得申子辰」——
 *  辰在局内不破水；《渊海子平》「全无庚辛申酉等字」指局外之字）。天干与局外支照常计数。 */
function countClashElementOutsideJu(chart: BaziChart, element: string, juElem: string): number {
  let count = 0;
  const stems = [chart.year.gan, chart.month.gan, chart.day.gan, chart.hour.gan];
  for (const s of stems) if (getElement(s) === element) count++;
  const branches = getAllBranches(chart);
  const inSanhe = SANHE_FULL[juElem] || [];
  const inSanhui = SANHUI_FULL[juElem] || [];
  const juFull = juElem === '土'
    ? true // 土局四库（辰戌丑未）皆为土位成员
    : inSanhe.every(b => branches.includes(b)) || inSanhui.every(b => branches.includes(b));
  for (const zhi of branches) {
    const isMember = juElem === '土'
      ? ['辰', '戌', '丑', '未'].includes(zhi)
      : juFull && (inSanhe.includes(zhi) || inSanhui.includes(zhi));
    if (isMember) continue;
    const cangs = ZHI_CANG_GAN[zhi] || [];
    for (const cg of cangs) if (getElement(cg) === element) count++;
  }
  return count;
}
const ZHUANWANG_PATTERNS: BaziPattern[] = [
  {
    name: '曲直格',
    category: 'special',
    conditions: [{
      type: 'element_count',
      description: '日干甲乙（本行木）——《三命通会》以日干本行+局全入格，印透不忌',
      check: (chart, _s) => getElement(chart.day.gan) === '木',
    }, {
      type: 'branch_combo',
      description: '地支成局：亥卯未三合局全或寅卯辰三会方全（《渊海子平》「亥卯未逢于甲乙」/「木全寅卯辰之方」，批次72 直证）',
      check: (chart, _s) => branchJuQuan(getAllBranches(chart), '木'),
    }],
    breakConditions: [{
      type: 'element_count',
      description: '金克破旺（局成员豁免，B1186）',
      check: (chart, _s) => countClashElementOutsideJu(chart, '金', '木') >= 2,
    }],
    description: '四柱全木，曲直成格',
    implications: '仁寿之象，如参天大树。喜水木生扶，忌金克破格。',
    favorableElements: ['水', '木'],
    source: '《三命通会》卷六：「曲直：甲乙日得亥卯未局，柱中湏有亥字带印为入格。」（批次38 原文校勘收紧）',
  },
  {
    name: '炎上格',
    category: 'special',
    conditions: [{
      type: 'element_count',
      description: '日干丙丁（本行火）——《三命通会》以日干本行+局全入格，印透不忌',
      check: (chart, _s) => getElement(chart.day.gan) === '火',
    }, {
      type: 'branch_combo',
      description: '地支成局：寅午戌三合局全或巳午未三会方全（《三命通会》卷六入格条件）',
      check: (chart, _s) => branchJuQuan(getAllBranches(chart), '火'),
    }],
    breakConditions: [{
      type: 'element_count',
      description: '水克破旺（局成员豁免，B1186）',
      check: (chart, _s) => countClashElementOutsideJu(chart, '水', '火') >= 2,
    }],
    description: '四柱全火，炎上成格',
    implications: '文明之象，如烈日当空。喜木火生扶，忌水克破格。',
    favorableElements: ['木', '火'],
    source: '《三命通会》卷六：「炎上：丙丁日遇寅午戌局，柱中湏有寅字带印为入格。」（批次38 原文校勘收紧）',
  },
  {
    name: '稼穑格',
    category: 'special',
    conditions: [{
      type: 'element_count',
      description: '日干戊己（本行土）——《三命通会》以日干本行+局全入格，印透不忌',
      check: (chart, _s) => getElement(chart.day.gan) === '土',
    }, {
      type: 'branch_combo',
      description: '地支成局：辰戌丑未四季全（《渊海子平》「戊己局全四季」，批次72 直证）',
      check: (chart, _s) => {

        const bs = getAllBranches(chart);

        // 口径一：辰戌丑未四库全（三命通会）；口径二：地支纯土位即成（《千里命稿》L1657「或四柱纯土」/L1662 稼穑例辰未未辰）

        return branchJuQuan(bs, '土') || bs.every(b => ['辰', '戌', '丑', '未'].includes(b));

      },
    }],
    breakConditions: [{
      type: 'element_count',
      description: '木克破旺（局成员豁免，B1186）',
      check: (chart, _s) => countClashElementOutsideJu(chart, '木', '土') >= 2,
    }],
    description: '四柱全土，稼穑成格',
    implications: '厚重之象，如大地承载。喜火土生扶，忌木克破格。',
    favorableElements: ['火', '土'],
    source: '《三命通会》总诀：「稼穑：戊巳局全四季。」（批次38 原文校勘收紧）',
  },
  {
    name: '从革格',
    category: 'special',
    conditions: [{
      type: 'element_count',
      description: '日干庚辛（本行金）——《三命通会》以日干本行+局全入格，印透不忌',
      check: (chart, _s) => getElement(chart.day.gan) === '金',
    }, {
      type: 'branch_combo',
      description: '地支成局：巳酉丑三合局全或申酉戌三会方全（《三命通会》卷六入格条件）',
      check: (chart, _s) => branchJuQuan(getAllBranches(chart), '金'),
    }],
    breakConditions: [{
      type: 'element_count',
      description: '火克破旺（局成员豁免，B1186）',
      check: (chart, _s) => countClashElementOutsideJu(chart, '火', '金') >= 2,
    }],
    description: '四柱全金，从革成格',
    implications: '肃杀之象，如秋金肃敛。喜土金生扶，忌火克破格。',
    favorableElements: ['土', '金'],
    source: '《滴天髓》：「金日，或方或局全，不杂火为从革。」（B3338 校勘：旧引《三命通会》卷六「从革：庚辛日见巳酉丑局」现库通会无此句）',
  },
  {
    name: '润下格',
    category: 'special',
    conditions: [{
      type: 'element_count',
      description: '日干壬癸（本行水）——《三命通会》以日干本行+局全入格，印透不忌',
      check: (chart, _s) => getElement(chart.day.gan) === '水',
    }, {
      type: 'branch_combo',
      description: '地支成局：申子辰三合局全或亥子丑三会方全（《三命通会》卷六入格条件）',
      check: (chart, _s) => branchJuQuan(getAllBranches(chart), '水'),
    }],
    breakConditions: [{
      type: 'element_count',
      description: '土克破旺（局成员豁免，B1186）',
      check: (chart, _s) => countClashElementOutsideJu(chart, '土', '水') >= 2,
    }],
    description: '四柱全水，润下成格',
    implications: '智慧之象，如江河奔流。喜金水生扶，忌土克破格。',
    favorableElements: ['金', '水'],
    source: '《三命通会》卷六：「润下：壬癸格得申子辰。」（批次38 原文校勘收紧）',
  },
];

/** 其他特殊格 */
const OTHER_SPECIAL_PATTERNS: BaziPattern[] = [
  {
    name: '两神成象格',
    category: 'special',
    conditions: [{
      type: 'element_count',
      description: '四柱仅有两种五行（各占一半）',
      check: (chart, _s) => {
        const elements = new Set<string>();
        const stems = [chart.year.gan, chart.month.gan, chart.day.gan, chart.hour.gan];
        stems.forEach(s => elements.add(getElement(s)));
        getAllBranches(chart).forEach(z => {
          (ZHI_CANG_GAN[z] || []).forEach(cg => elements.add(getElement(cg)));
        });
        return elements.size === 2;
      },
    }],
    breakConditions: [],
    description: '四柱仅有两种五行，两神成象',
    implications: '格局清奇，专一纯粹。喜顺势生扶，忌逆势克破。',
    favorableElements: [],
    source: '《滴天髓》：「两神成象，须要一神为用。」',
  },
  {
    name: '飞天禄马格',
    category: 'special',
    conditions: [
      {
        type: 'branch_combo',
        description: '《三命通会》四日：庚子/壬子/辛亥/癸亥',
        check: (chart, _s) => {
          const dayGZ = `${chart.day.gan}${chart.day.zhi}`;
          return ['庚子', '壬子', '辛亥', '癸亥'].includes(dayGZ);
        },
      },
      {
        type: 'branch_combo',
        description: '生十月/十一月（亥子月，冬水）',
        check: (chart, _s) => ['亥', '子'].includes(chart.month.zhi),
      },
      {
        type: 'branch_combo',
        description: '月时或年与日同支，方能并冲',
        check: (chart, _s) => [chart.year.zhi, chart.month.zhi, chart.hour.zhi].includes(chart.day.zhi),
      },
      {
        type: 'branch_combo',
        description: '柱无财官（官星显露则禄难飞冲）——天干口径',
        check: (chart, _s) => {
          const dayGan = chart.day.gan;
          const otherStems = [chart.year.gan, chart.month.gan, chart.hour.gan];
          return otherStems.every((g) => !['正财', '偏财', '正官', '七杀'].includes(getTenGod(dayGan, g)));
        },
      },
      {
        type: 'branch_combo',
        description: '一字合住禄马（子日：未/寅/戌合午；亥日：申/酉/丑合巳）',
        check: (chart, _s) => {
          const others = [chart.year.zhi, chart.month.zhi, chart.hour.zhi];
          const need = chart.day.zhi === '子' ? ['未', '寅', '戌'] : ['申', '酉', '丑'];
          return others.some((z) => need.includes(z));
        },
      },
    ],
    breakConditions: [
      {
        type: 'branch_combo',
        description: '填实：子日见午 / 亥日见巳——冲出之禄马填实减分',
        check: (chart, _s) => {
          const others = [chart.year.zhi, chart.month.zhi, chart.hour.zhi];
          return chart.day.zhi === '子' ? others.includes('午') : others.includes('巳');
        },
      },
      {
        type: 'branch_combo',
        description: '多合则不中：亥日合神（申/酉/丑）≥2 则过犹不及（原文仅于辛亥/癸亥日下言之）',
        check: (chart, _s) => {
          if (chart.day.zhi !== '亥') return false;
          const others = [chart.year.zhi, chart.month.zhi, chart.hour.zhi];
          return ['申', '酉', '丑'].filter((z) => others.includes(z)).length >= 2;
        },
      },
    ],
    description: '四日 + 亥子月（「生十月十一月」＝亥月纯阴／子月冬水，通会「十月亥纯阴也」）+ 同支并冲 + 柱无财官（天干）+ 一字合住禄马（子日未/寅/戌，亥日申/酉/丑）；破格：填实（子午/亥巳）、亥日多合不中（合神≥2）。羁绊（子见丑/亥见寅）按原文「贪合不能冲」处理为**不入格**（缺合住即不成立，等价结果）。未实装：「岁运见官减分」（岁运层，B3341 登记）',
    implications: '喜伤官食神及干文本运；一字合住禄马方不走了贵气；忌官星显露、合神羁绊、填实。',
    favorableElements: ['食伤', '比劫'],
    source: '《三命通会》：「…柱无财官方用，又须月时或年与日同支方能并冲，忌官星显露，禄难飞冲，合神羁绊，不能飞冲，要柱中有一字合住禄马方不走了贵气。」庚子日「柱要有未或寅戌但得一字合午为妙，若有丑羁绊子去贪合不能冲午中之禄……午字填实……减分数」；辛亥日「柱有申或酉丑但得一作合为妙，多则不中，有寅羁绊则亥贪合不能冲巳中之禄」。（B3338/B3339/B3341 校勘与条件实装）',
  },
  {
    name: '井栏叉格',
    category: 'special',
    conditions: [{
      type: 'branch_combo',
      description: '庚日全申子辰水局',
      check: (chart, _s) => {
        const dayGan = chart.day.gan;
        if (dayGan !== '庚') return false;
        const branches = getAllBranches(chart);
        return ['申', '子', '辰'].every(b => branches.includes(b));
      },
    }],
    breakConditions: [],
    description: '庚日生于申子辰月，全水局井栏叉',
    implications: '金水相生，清贵之命。喜金水生扶，忌火土克破。',
    favorableElements: ['金', '水'],
    source: '《三命通会》：「井栏叉格，庚日全申子辰。」',
  },
];

/** 杂格（20+种） */
const ZAGE_PATTERNS: BaziPattern[] = [
  {
    name: '食神制杀格',
    category: 'special',
    conditions: [
      { type: 'tougan', description: '食神透干', check: (chart, _s) => isShishenTougan(chart, chart.day.gan, '食神') },
      { type: 'tougan', description: '七杀透干', check: (chart, _s) => isShishenTougan(chart, chart.day.gan, '七杀') },
    ],
    breakConditions: [
      { type: 'tougan', description: '枭神夺食', check: (chart, _s) => isShishenTougan(chart, chart.day.gan, '偏印') },
    ],
    description: '食神透干且有力制七杀，主威权',
    implications: '食神制杀，主武职贵显，有统御之才。忌枭神夺食破格。',
    favorableElements: ['食神', '比劫'],
    source: '《子平真诠》：「食神制杀，英雄独压万人。」',
  },
  {
    name: '伤官配印格',
    category: 'special',
    conditions: [
      { type: 'tougan', description: '伤官透干', check: (chart, _s) => isShishenTougan(chart, chart.day.gan, '伤官') },
      { type: 'tougan', description: '正印透干', check: (chart, _s) => isShishenTougan(chart, chart.day.gan, '正印') },
    ],
    breakConditions: [
      { type: 'tougan', description: '财星破印', check: (chart, s) => (s.tenGodScores['正财'] || 0) + (s.tenGodScores['偏财'] || 0) > 20 },
    ],
    description: '伤官透干有印星制化，主才华',
    implications: '伤官配印，文章锦绣，学业有成。宜从事学术教育，忌财星破印。',
    favorableElements: ['印', '比劫'],
    source: '《滴天髓》：「伤官配印，文章显达。」',
  },
  {
    name: '财官双美格',
    category: 'special',
    conditions: [
      { type: 'tougan', description: '财星透干', check: (chart, _s) =>
        isShishenTougan(chart, chart.day.gan, '正财') || isShishenTougan(chart, chart.day.gan, '偏财') },
      { type: 'tougan', description: '官星透干', check: (chart, _s) =>
        isShishenTougan(chart, chart.day.gan, '正官') || isShishenTougan(chart, chart.day.gan, '七杀') },
    ],
    breakConditions: [
      { type: 'tougan', description: '伤官克官', check: (chart, _s) => isShishenTougan(chart, chart.day.gan, '伤官') },
    ],
    description: '财星生官，官星有力，名利双收',
    implications: '财官双美，富贵之命。主名利双收，一生顺遂。忌伤官克破。',
    favorableElements: ['财', '官'],
    source: '《滴天髓》：「财官双美，福禄并尊。」',
  },
  {
    name: '杀印相生格',
    category: 'special',
    conditions: [
      { type: 'tougan', description: '七杀透干', check: (chart, _s) => isShishenTougan(chart, chart.day.gan, '七杀') },
      { type: 'tougan', description: '印星透干', check: (chart, _s) =>
        isShishenTougan(chart, chart.day.gan, '正印') || isShishenTougan(chart, chart.day.gan, '偏印') },
    ],
    breakConditions: [
      { type: 'tougan', description: '财星破印', check: (chart, s) => (s.tenGodScores['正财'] || 0) + (s.tenGodScores['偏财'] || 0) > 20 },
    ],
    description: '七杀生印，印生身，化杀为权',
    implications: '杀印相生，主文武双全，权势显赫。宜军警法律，忌财星破印。',
    favorableElements: ['印', '比劫'],
    source: '《子平真诠》：「杀印相生，功名显达。」',
  },
  {
    name: '官印相生格',
    category: 'special',
    conditions: [
      { type: 'tougan', description: '正官透干', check: (chart, _s) => isShishenTougan(chart, chart.day.gan, '正官') },
      { type: 'tougan', description: '正印透干', check: (chart, _s) => isShishenTougan(chart, chart.day.gan, '正印') },
    ],
    breakConditions: [
      { type: 'tougan', description: '伤官克官', check: (chart, _s) => isShishenTougan(chart, chart.day.gan, '伤官') },
    ],
    description: '正官生正印，正印生身，名利双收',
    implications: '官印相生，仕途通达，科甲出身。宜政治行政，忌伤官见官。',
    favorableElements: ['官', '印'],
    source: '《子平真诠》：「官印相生，名正言顺。」',
  },
  {
    name: '两气成象格',
    category: 'special',
    conditions: [{
      type: 'element_count',
      description: '四柱两种五行对峳，各占一半',
      check: (chart, _s) => {
        const elements = new Map<string, number>();
        const stems = [chart.year.gan, chart.month.gan, chart.day.gan, chart.hour.gan];
        stems.forEach(s => { const e = getElement(s); elements.set(e, (elements.get(e) || 0) + 1); });
        for (const zhi of getAllBranches(chart)) {
          const cangs = ZHI_CANG_GAN[zhi] || [];
          for (const cg of cangs) { const e = getElement(cg); elements.set(e, (elements.get(e) || 0) + 1); }
        }
        if (elements.size !== 2) return false;
        const counts = Array.from(elements.values());
        return counts.every(c => c >= 2);
      },
    }],
    breakConditions: [],
    description: '两种五行对峳，各成声势',
    implications: '两气成象，格局清奇。专一纯粹，喜顺势生扶。',
    favorableElements: [],
    source: '《滴天髓》：「两气合而成象者，其象专一。」',
  },
  {
    name: '暗合格',
    category: 'special',
    conditions: [{
      type: 'branch_combo',
      description: '地支暗合成局',
      check: (chart, _s) => {
        const branches = getAllBranches(chart);
        const anhePairs = [['寅', '午'], ['午', '寅'], ['卯', '申'], ['申', '卯'], ['巳', '酉'], ['酉', '巳'], ['子', '巳'], ['巳', '子'], ['午', '亥'], ['亥', '午']];
        return anhePairs.some(([a, b]) => branches.includes(a) && branches.includes(b));
      },
    }],
    breakConditions: [],
    description: '地支暗合成局，主暗中得力',
    implications: '暗合格成，主有暗中贵人相助，或得意外之财。',
    favorableElements: [],
    source: '《三命通会》：「暗合者，暗中合好也。」',
  },
  {
    name: '拱禄格',
    category: 'special',
    conditions: [{
      type: 'branch_combo',
      description: '日时支拱出日干之禄',
      check: (chart, _s) => {
        const LU_MAP: Record<string, string> = { '甲': '寅', '乙': '卯', '丙': '巳', '丁': '午', '戊': '巳', '己': '午', '庚': '申', '辛': '酉', '壬': '亥', '癸': '子' };
        const lu = LU_MAP[chart.day.gan];
        if (!lu) return false;
        const dayZhi = chart.day.zhi;
        const hourZhi = chart.hour.zhi;
        const branches = getAllBranches(chart);
        if (branches.includes(lu)) return false; // 禄神已现，不拱
        const DIZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
        const dIdx = DIZHI.indexOf(dayZhi);
        const hIdx = DIZHI.indexOf(hourZhi);
        const luIdx = DIZHI.indexOf(lu);
        return (dIdx + 1) % 12 === luIdx && (hIdx - 1 + 12) % 12 === luIdx;
      },
    }],
    breakConditions: [],
    description: '日时支拱出日干之禄，主贵',
    implications: '拱禄格成，主一生衣食丰足，禄位稳固。忌禄神填实破格。',
    favorableElements: ['比劫', '印'],
    source: '《三命通会》：「又有拱禄拱贵格宜细详之。」（通行解「日时支拱出日干禄神」为归纳，非原书逐字；B3338 校勘）',
  },
  {
    name: '壬骑龙背格',
    category: 'special',
    conditions: [{
      type: 'branch_combo',
      description: '壬辰日柱',
      check: (chart, _s) => chart.day.ganzhi === '壬辰',
    }],
    breakConditions: [
      { type: 'element_count', description: '火土太旺', check: (chart, _s) => countElement(chart, '火') + countElement(chart, '土') >= 4 },
    ],
    description: '壬辰日柱，壬水坐龙背（辰为龙）',
    implications: '壬骑龙背，主贵人有威，权势显赫。喜金水生扶，忌火土克破。',
    favorableElements: ['金', '水'],
    source: '《三命通会》：「壬辰日，壬骑龙背，主大贵。」',
  },
  {
    // B1265：三命通会·六壬趋艮格语证实装（docs/gj/txt/sanming_tonghui.txt 在仓）
    name: '六壬趋艮格',
    category: 'special',
    conditions: [{
      type: 'branch_combo',
      description: '六壬日见甲寅时，合出亥中壬禄即暗禄格',
      check: (chart, _s) => chart.day.gan === '壬' && chart.hour.ganzhi === '甲寅',
    }],
    breakConditions: [
      { type: 'branch_combo', description: '亥字填实（原文：忌亥字填实）', check: (chart, _s) => getAllBranches(chart).includes('亥') },
      { type: 'branch_combo', description: '申冲寅（原文：怕冲刑尅破）', check: (chart, _s) => getAllBranches(chart).includes('申') },
      { type: 'element_count', description: '官煞透干（原文：忌官煞损身；壬之官煞=土）', check: (chart, _s) => getOtherStems(chart).some((g) => g === '戊' || g === '己') },
    ],
    description: '六壬日见甲寅时，寅合出亥中壬禄（暗禄格）',
    implications: '壬寅、壬辰二日为正格（原文）。经云「明禄不如暗禄是也」。忌官煞损身，亥填实、申冲破则格败。',
    favorableElements: ['财', '印'],
    source: '《三命通会》：「此格乃六壬日见甲寅时合出亥中壬禄即暗禄格…壬寅壬辰二日为正…忌亥字塡实怕冲刑尅破…忌官煞损身。」',
  },
  {
    // B1265：三命通会·六甲趋乾格语证实装
    name: '六甲趋乾格',
    category: 'special',
    conditions: [{
      type: 'branch_combo',
      description: '六甲日见亥时（亥为乾宫，亥有壬禄为印）',
      check: (chart, _s) => chart.day.gan === '甲' && chart.hour.zhi === '亥',
    }],
    breakConditions: [
      { type: 'branch_combo', description: '卯合亥破格（原文：柱有卯合亥即不能合寅中禄矣）', check: (chart, _s) => getAllBranches(chart).includes('卯') },
      { type: 'branch_combo', description: '巳酉丑金神局全（原文：身弱遇巳酉丑局金神太多歳运重见生灾）', check: (chart, _s) => { const b = getAllBranches(chart); return b.includes('巳') && b.includes('酉') && b.includes('丑'); } },
    ],
    description: '六甲日生亥时，趋乾向禄（亥中壬禄为印）',
    implications: '透印绶为佳（眞宝赋）；透印忌财、身旺喜财（原注两说并存）。相心赋：六甲趋乾主仁慈刚介心平。',
    favorableElements: ['印'],
    source: '《三命通会》：「甲见亥时亥有壬禄为印喜见辛金生印不喜见财柱有卯合亥即不能合寅中禄矣…趋干六甲最为竒甲日生人得亥时。」',
  },
  {
    // B1265：三命通会·天元暗禄格语证实装
    name: '天元暗禄格',
    category: 'special',
    conditions: [{
      type: 'branch_combo',
      description: '庚寅、乙巳、丙申、己亥四日（原文：此格取庚寅乙巳丙申己亥四日）',
      check: (chart, _s) => ['庚寅', '乙巳', '丙申', '己亥'].includes(chart.day.ganzhi),
    }],
    breakConditions: [],
    description: '日主自坐支中暗邀官禄（天元暗禄）',
    implications: '原文各日喜忌详备：庚日取寅中长生火气自尅出为官；乙巳坐长生之金为官；岁运同论。柱中再见相应引透更佳。',
    favorableElements: [],
    source: '《三命通会》：「天元暗禄 此格取庚寅乙巳丙申己亥四日如庚日取丁火为正官年月时中不见丁则无官矣喜庚自坐寅寅中有长生火气庚自尅出为官。」',
  },
  {
    // B1270：五行精纪·干支合禄格语证实装（引《八字金书》，docs/gj/txt/wuxing_jingji.txt @79604）
    name: '干支合禄格',
    category: 'special',
    conditions: [{
      type: 'branch_combo',
      description: '日干本禄位，年/月/时柱见本禄干支同体或天干五合+地支六合本禄位之对（原文：甲禄在寅见甲寅己亥，乙禄在卯见乙卯庚戌，丙戊禄在巳见辛巳丙申，丁己禄在午见壬午丁未，余仿次）',
      check: (chart, _s) => {
        const d = chart.day.gan;
        const lu = GANZHI_HELU_LUZHI[d];
        if (!lu) return false;
        const others = [chart.year.ganzhi, chart.month.ganzhi, chart.hour.ganzhi];
        const same = d + lu; // 本禄干支同体（甲寅日主遇他柱甲寅）
        const pairs = GANZHI_HELU_PAIRS[d] ?? [];
        return others.some((gz) => gz === same || pairs.includes(gz));
      },
    }],
    breakConditions: [],
    description: '日干本禄位得同体或双合（干五合+支六合）柱（干支合禄）',
    implications: '原文：凡值此主官职崇重，台辅之命。丙戊同禄巳、丁己同禄午系原文并列借用（丙/丁日两组合均满足双合逻辑；戊/己日按原文并列实装不作改写）；余仿次外推与阎东叟书禄气亲帝坐段（壬得丁亥、癸得戊子）互证。原文未载破格条件，不设。',
    favorableElements: ['官', '印'],
    source: '《五行精纪》引《八字金书》：「【干支合禄格】如甲禄在寅，见甲寅，己亥，乙禄在卯见乙卯庚戌，丙戊禄在巳，见辛巳丙申，丁己禄在午，见壬午丁未，余仿次，凡值此主官职崇重，台辅之命。」',
  },
  {
    // B1265：三命通会·子遥巳禄格语证实装（喜忌篇）
    name: '子遥巳禄格',
    category: 'special',
    conditions: [{
      type: 'branch_combo',
      description: '甲子日甲子时（原文：此格以甲子日甲子时）',
      check: (chart, _s) => chart.day.ganzhi === '甲子' && chart.hour.ganzhi === '甲子',
    }],
    breakConditions: [
      { type: 'branch_combo', description: '庚辛透干或申酉支现（原文：畏庚辛申酉）', check: (chart, _s) => { const b = getAllBranches(chart); return getOtherStems(chart).some((g) => g === '庚' || g === '辛') || b.includes('申') || b.includes('酉'); } },
      { type: 'branch_combo', description: '丑绊子（原文：丑绊子不能遥矣）', check: (chart, _s) => getAllBranches(chart).includes('丑') },
      { type: 'branch_combo', description: '午冲子（原文：年月大怕有午冲子）', check: (chart, _s) => getAllBranches(chart).includes('午') },
    ],
    description: '甲子日甲子时，二子中癸水遥合巳中戊土（虚邀官星）',
    implications: '原文：甲日得官星戊方得合癸，是谓巳酉丑三合会起官星局。畏庚辛申酉丑午，岁运同论。',
    favorableElements: ['印'],
    source: '《三命通会》引《喜忌篇》：「甲子日再遇子时畏庚辛申酉丑午此格以甲子日甲子时…二子中癸水能遥合巳中戊土。」',
  },
  {
    // B1265：三命通会·丑遥巳禄格语证实装（喜忌篇）
    name: '丑遥巳禄格',
    category: 'special',
    conditions: [{
      type: 'branch_combo',
      description: '辛丑或癸丑日，柱中多逢丑地（原文：此格只有辛丑癸丑二日…柱中多逄丑地）',
      check: (chart, _s) => ['辛丑', '癸丑'].includes(chart.day.ganzhi) && getAllBranches(chart).filter((z) => z === '丑').length >= 2,
    }],
    breakConditions: [
      { type: 'branch_combo', description: '子字绊丑（原文：忌见子绊）', check: (chart, _s) => getAllBranches(chart).includes('子') },
      { type: 'branch_combo', description: '未冲丑（原文：未冲）', check: (chart, _s) => getAllBranches(chart).includes('未') },
      { type: 'branch_combo', description: '巳字填实（原文：巳字塡实不过虚名虚利）', check: (chart, _s) => getAllBranches(chart).includes('巳') },
      { type: 'branch_combo', description: '辛日忌丙丁透（原文：辛日无丙丁巳午之纯粹方可）', check: (chart, _s) => chart.day.gan === '辛' && getOtherStems(chart).some((g) => g === '丙' || g === '丁') },
    ],
    description: '辛丑癸丑二日柱中多丑，丑刑（破）出巳中丙戊之禄，辛癸遥合得官星',
    implications: '原文：辛丑日宜生秋月、癸丑日宜生冬月，柱中金水多方合此局。经云：辛癸日合禄平生富有余。忌子绊未冲巳填实。',
    favorableElements: ['印'],
    source: '《三命通会》引《喜忌篇》：「辛癸日多逄丑地不喜官星…此格只有辛丑癸丑二日辛以丙为官癸以戊为官丙戊禄在巳惟丑能破巳。」',
  },
  {
    // B1266：三命通会·刑合得禄格语证实装（喜忌篇）
    name: '刑合得禄格',
    category: 'special',
    conditions: [{
      type: 'branch_combo',
      description: '六癸日时逢寅位（原文：此格以六癸日为主…用时上甲寅刑出巳中戊土）',
      check: (chart, _s) => chart.day.gan === '癸' && chart.hour.zhi === '寅',
    }],
    breakConditions: [
      { type: 'branch_combo', description: '年月干戊己透（原文：歳月怕戊己二方/官煞显露则减分数）', check: (chart, _s) => chart.year.gan === '戊' || chart.year.gan === '己' || chart.month.gan === '戊' || chart.month.gan === '己' },
      { type: 'branch_combo', description: '月令偏正官位（原文：若月令在偏正官位即不以时喜忌言矣；癸之官=土，辰戌丑未土月）', check: (chart, _s) => ['辰', '戌', '丑', '未'].includes(chart.month.zhi) },
    ],
    description: '六癸日时逢寅位，甲寅刑出巳中戊土为癸之官星',
    implications: '原文：喜见财星或印助，行财印刑冲会合皆美。歳运填实或福气已过则凶。柱有戊巳字时中喜逢空亡（原注语境待考，不设为破格）。',
    favorableElements: ['财', '印'],
    source: '《三命通会》引《喜忌篇》：「六癸日时逄寅位歳月怕戊己二方…时上甲寅刑出巳中戊土是癸日得官星也。」',
  },
  {
    name: '六乙鼠贵格',
    category: 'special',
    conditions: [{
      type: 'branch_combo',
      description: '乙日见子时',
      check: (chart, _s) => chart.day.gan === '乙' && chart.hour.zhi === '子',
    }],
    breakConditions: [
      { type: 'element_count', description: '金太旺克木', check: (chart, _s) => countElement(chart, '金') >= 4 },
    ],
    description: '乙日见子时，六乙鼠贵',
    implications: '六乙鼠贵，主聪明多才，文贵显达。喜水木生扶，忌金旺克破。',
    favorableElements: ['水', '木'],
    source: '《三命通会》：「六乙日生逢子时，六乙鼠贵。」',
  },
  {
    name: '六阴朝阳格',
    category: 'special',
    conditions: [{
      type: 'branch_combo',
      description: '辛日见戊子时',
      check: (chart, _s) => chart.day.gan === '辛' && chart.hour.ganzhi === '戊子',
    }],
    breakConditions: [
      { type: 'element_count', description: '火太旺', check: (chart, _s) => countElement(chart, '火') >= 3 },
    ],
    description: '辛日见戊子时，六阴朝阳',
    implications: '六阴朝阳，主晚运极佳，老来富贵。喜金水，忌火土。',
    favorableElements: ['金', '水'],
    source: '《三命通会》：「辛日戊子时，六阴朝阳格。」',
  },
  {
    name: '魁昨格',
    category: 'special',
    conditions: [{
      type: 'branch_combo',
      description: '庚辰/庚戌/壬辰/戊戌日柱',
      check: (chart, _s) => ['庚辰', '庚戌', '壬辰', '戊戌'].includes(chart.day.ganzhi),
    }],
    breakConditions: [
      { type: 'element_count', description: '财官太旺', check: (chart, s) => (s.tenGodScores['正财'] || 0) + (s.tenGodScores['正官'] || 0) > 25 },
    ],
    description: '庚辰/庚戌/壬辰/戊戌日柱，魁昨坐命',
    implications: '魁昨格成，主刚毅果断，有威权。忌财官太旺破格。男忌魁昨，女忌魁昨。',
    favorableElements: ['比劫', '印'],
    source: '《三命通会》：「魁昨者，刚毅之星也。」',
  },
  {
    name: '日贵格',
    category: 'special',
    conditions: [{
      type: 'branch_combo',
      description: '丁酉/丁亥/癸巳/癸卯日柱',
      check: (chart, _s) => ['丁酉', '丁亥', '癸巳', '癸卯'].includes(chart.day.ganzhi),
    }],
    breakConditions: [],
    description: '丁酉/丁亥/癸巳/癸卯日柱，日坐贵人',
    implications: '日贵格成，主一生多贵人相助，逢凶化吉。宜文教政治。',
    favorableElements: ['官', '印'],
    source: '《三命通会》：「日贵者，日坐天乙贵人也。」',
  },
  {
    name: '金神格',
    category: 'special',
    conditions: [{
      type: 'branch_combo',
      description: '乙丑/己巳/癸酉时柱',
      check: (chart, _s) => ['乙丑', '己巳', '癸酉'].includes(chart.hour.ganzhi),
    }],
    breakConditions: [
      { type: 'element_count', description: '火太旺', check: (chart, _s) => countElement(chart, '火') >= 4 },
    ],
    description: '乙丑/己巳/癸酉时柱，金神入命',
    implications: '金神格成，主刚毅有才。喜火制金则贵，忌火太旺破格。',
    favorableElements: ['火', '土'],
    source: '《三命通会》：「金神者，乙丑己巳癸酉也。」',
  },
  {
    name: '时上偏财格',
    category: 'special',
    conditions: [
      { type: 'tougan', description: '时柱偏财透干', check: (chart, _s) => getTenGod(chart.day.gan, chart.hour.gan) === '偏财' },
    ],
    breakConditions: [
      { type: 'tougan', description: '劫财夺财', check: (chart, _s) => isShishenTougan(chart, chart.day.gan, '劫财') },
    ],
    description: '时柱偏财透干，主晚运发财',
    implications: '时上偏财，主晚年发财，经商致富。忌劫财夺财破格。',
    favorableElements: ['官', '食伤'],
    source: '《三命通会》：「时上偏财，晚年发福。」',
  },
  {
    name: '时上一位贵格',
    category: 'special',
    conditions: [
      { type: 'tougan', description: '时柱七杀独透', check: (chart, _s) => getTenGod(chart.day.gan, chart.hour.gan) === '七杀' },
      { type: 'tougan', description: '其他柱无七杀', check: (chart, _s) =>
        getTenGod(chart.day.gan, chart.year.gan) !== '七杀' && getTenGod(chart.day.gan, chart.month.gan) !== '七杀' },
    ],
    breakConditions: [
      { type: 'tougan', description: '食神制杀太过', check: (chart, s) => (s.tenGodScores['食神'] || 0) > 20 },
    ],
    description: '时柱七杀独透，一位为贵',
    implications: '时上一位贵，主子女有出息，晚年得权势。忌食神制杀太过。',
    favorableElements: ['印', '比劫'],
    source: '《三命通会》：「时上一位贵，独杀为权。」',
  },
  {
    name: '杂气财官格',
    category: 'special',
    conditions: [
      { type: 'yueling', description: '辰戌丑未月生', check: (chart, _s) => ['辰', '戌', '丑', '未'].includes(chart.month.zhi) },
      { type: 'tougan', description: '财官透干', check: (chart, _s) =>
        (isShishenTougan(chart, chart.day.gan, '正财') || isShishenTougan(chart, chart.day.gan, '偏财')) &&
        (isShishenTougan(chart, chart.day.gan, '正官') || isShishenTougan(chart, chart.day.gan, '七杀')) },
    ],
    breakConditions: [
      { type: 'tougan', description: '伤官克官', check: (chart, _s) => isShishenTougan(chart, chart.day.gan, '伤官') },
    ],
    description: '辰戌丑未月生，财官透干',
    implications: '杂气财官，主中年后发财，官运亨通。忌伤官克破官星。',
    favorableElements: ['财', '官'],
    source: '《子平真诠》：「杂气财官，辰戌丑未月生。」',
  },
  {
    name: '从儿格（食伤旺极）',
    category: 'congge',
    conditions: [
      { type: 'wangshuai', description: '日主极弱', check: (_c, s) => s.wangshuaiScore < 15 },
      { type: 'element_count', description: '食伤极旺', check: (chart, _s) => {
        const dayElem = getElement(chart.day.gan);
        const shishangElem = getShengMeTo(dayElem);
        return countElement(chart, shishangElem) >= 5;
      }},
      { type: 'no_element', description: '无印星', check: (chart, _s) => {
        const dayElem = getElement(chart.day.gan);
        const yinElem = getShengElement(dayElem);
        return hasNoElement(chart, yinElem);
      }},
    ],
    breakConditions: [
      { type: 'tougan', description: '印星透干破从', check: (chart, _s) => {
        const dayElem = getElement(chart.day.gan);
        const yinElem = getShengElement(dayElem);
        return getOtherStems(chart).some(s => getElement(s) === yinElem);
      }},
    ],
    description: '食伤旺极，日主极弱，从儿之势更纯',
    implications: '从儿格纯者，才华绝世。大运行食伤财则大发，行印比则败。',
    favorableElements: ['食伤', '财'],
    source: '《滴天髓》：「从儿不论身强弱，只要吾儿再见儿。」',
  },
  {
    name: '建禄格',
    category: 'normal',
    conditions: [{
      type: 'yueling',
      description: '月令为日干之禄',
      check: (chart, _s) => {
        const LU_MAP: Record<string, string> = { '甲': '寅', '乙': '卯', '丙': '巳', '丁': '午', '戊': '巳', '己': '午', '庚': '申', '辛': '酉', '壬': '亥', '癸': '子' };
        return LU_MAP[chart.day.gan] === chart.month.zhi;
      },
    }],
    breakConditions: [],
    description: '月令为日干之禄，建禄当令',
    implications: '建禄格成，主自身强健。喜财官为用，忌比劫夺财。',
    favorableElements: ['财', '官'],
    source: '《子平真诠》：「建禄生提月，财官喜透天。」',
  },
  {
    name: '月劫格',
    category: 'normal',
    conditions: [{
      type: 'yueling',
      description: '月令为日干之羊刃',
      check: (chart, _s) => {
        const YANG_REN: Record<string, string> = { '甲': '卯', '丙': '午', '戊': '午', '庚': '酉', '壬': '子' };
        return YANG_REN[chart.day.gan] === chart.month.zhi;
      },
    }],
    breakConditions: [],
    description: '月令为日干之羊刃，月劫当令',
    implications: '月劫格成，主自身强健刚烈。喜官杀制刃，忌无制放纵。',
    favorableElements: ['官杀', '食伤'],
    source: '《子平真诠》：「月令羊刃，取月劫格。」',
  },
  {
    name: '天马行空格',
    category: 'special',
    conditions: [{
      type: 'branch_combo',
      description: '四柱驿马重叠且食伤旺',
      check: (chart, _s) => {
        const dayElem = getElement(chart.day.gan);
        const shishangElem = getShengMeTo(dayElem);
        const branches = getAllBranches(chart);
        const yimaBranches = ['寅', '申', '巳', '亥'];
        const yimaCount = branches.filter(b => yimaBranches.includes(b)).length;
        return yimaCount >= 2 && countElement(chart, shishangElem) >= 2;
      },
    }],
    breakConditions: [],
    description: '驿马重叠且食伤旺，主奔波四方',
    implications: '天马行空，主一生奔波劳碌，宜外出发展。动中求财，宜商业。',
    favorableElements: ['食伤', '财'],
    source: '《三命通会》：「驿马逢生，天马行空。」',
  },
  {
    name: '天地德合格',
    category: 'special',
    conditions: [{
      type: 'stem_combo',
      description: '日柱与月柱或时柱天地合',
      check: (chart, _s) => {
        const dayGan = chart.day.gan;
        const dayZhi = chart.day.zhi;
        const HE_GAN: Record<string, string> = { '甲': '己', '己': '甲', '乙': '庚', '庚': '乙', '丙': '辛', '辛': '丙', '丁': '壬', '壬': '丁', '戊': '癸', '癸': '戊' };
        const HE_ZHI: Record<string, string> = { '子': '丑', '丑': '子', '寅': '亥', '亥': '寅', '卯': '戌', '戌': '卯', '辰': '酉', '酉': '辰', '巳': '申', '申': '巳', '午': '未', '未': '午' };
        const checkHe = (gan: string, zhi: string) => HE_GAN[dayGan] === gan && HE_ZHI[dayZhi] === zhi;
        return checkHe(chart.month.gan, chart.month.zhi) || checkHe(chart.hour.gan, chart.hour.zhi);
      },
    }],
    breakConditions: [],
    description: '日柱与月柱或时柱天地合，主德合',
    implications: '天地德合，主人缘极佳，一生和顺，多得贵人相助。',
    favorableElements: [],
    source: '《三命通会》：「天地德合，一生和顺。」',
  },
];

// ═══════════════════════════════════════════
// 主检测函数
// ═══════════════════════════════════════════

/** 结构格局（需求④：朝拱辅夹/顺逆旺衰/失时得令/强弱旺衰败） */
const STRUCTURAL_PATTERNS: BaziPattern[] = [
  {
    name: '得令身强', category: 'normal',
    conditions: [{ type: 'structural', description: '月令同五行', check: c => detectShiShiDeLing(c).deLing }],
    breakConditions: [],
    description: '日主得月令本气，根基深固', implications: '有担当、抗压力强，喜顺用泄秀', favorableElements: ['食伤', '财'], source: '《子平真诠》',
  },
  {
    name: '失令身弱', category: 'normal',
    conditions: [{ type: 'structural', description: '月令克我', check: c => detectShiShiDeLing(c).level === '失令' }],
    breakConditions: [],
    description: '日主失令（月令克我），气机偏弱', implications: '宜寻印比生扶，忌财官重压', favorableElements: ['印', '比劫'], source: '《子平真诠》',
  },
  {
    name: '拱贵夹禄', category: 'special',
    conditions: [{ type: 'structural', description: '地支拱夹出中神', check: c => detectChaoGongFuJia(c).pairs.length > 0 }],
    breakConditions: [],
    description: '四柱地支拱夹，中神暗藏贵气', implications: '暗贵潜藏，遇岁运填实则应', favorableElements: [], source: '《滴天髓》',
  },
  {
    name: '顺用成势', category: 'normal',
    conditions: [{ type: 'structural', description: '身强顺用', check: (c, s) => detectShunNiWangShuai(c, s).mode === '顺用' }],
    breakConditions: [],
    description: '身旺成势，顺泄为美', implications: '喜食伤生财，流通全局', favorableElements: ['食伤', '财'], source: '《穷通宝鉴》',
  },
  {
    name: '逆用成贵', category: 'normal',
    conditions: [{ type: 'structural', description: '身弱逆用', check: (c, s) => detectShunNiWangShuai(c, s).mode === '逆用' }],
    breakConditions: [],
    description: '身弱须扶，逆补为贵', implications: '喜印比帮身，忌财官再克', favorableElements: ['印', '比劫'], source: '《穷通宝鉴》',
  },
];

/**
 * B1301：命海全编卷八「子平诸格集解诗断」外格补充（識典古籍 HY1442 chapter
 * 1kobozbi23jms，B1297 jina 代理整卷落盘 docs/gj/txt/minghai_quanbian_juan8.txt）。
 * 仅实装起例明确的五格（日德/玄武当权/天元一气/两干不杂/支辰一字）；
 * OCR 讹字照录：𫝕=辰、戍/戌混排、士=壬、曰=日、巳=己。
 * 未实装登记：时墓（B1306 实装）、天地德合/君臣庆会/三合聚集/神藏煞没/四位纯全
 * （B1305 实装）、凤凰干/凤凰支/时墓（B1306 实装）、六位相乘（B1312 实装）；
 * 仍归档：赶禄栏马（单例歧义）、集福发福（「生旺之气/支干吉会之气/禄为福贵之气」
 * 判据定性多支无明文起例，不可规则化——B1312 裁定维持归档）、
 * 五行俱足/一气为垣（B1313 实装，真气两读/扩展判据归档注记）。
 */
const MINGHAI_JUAN8_PATTERNS: BaziPattern[] = [
  {
    // B1301：日德格（卷八原文：此格止有五日，壬戍、庚𫝕、丙辰、甲寅、戊辰，
    // 喜逢居禄身旺之地，忌见刑冲破害之乡）
    name: '日德格',
    category: 'special',
    conditions: [{
      type: 'branch_combo',
      description: '壬戌/庚辰/丙辰/甲寅/戊辰五日（卷八照录；戍/戌 OCR 混排归一为戌）',
      check: (chart, _s) => ['壬戌', '庚辰', '丙辰', '甲寅', '戊辰'].includes(chart.day.ganzhi),
    }],
    breakConditions: [
      { type: 'branch_combo', description: '日支被六冲（原文：忌见刑冲破害之乡）',
        check: (chart, _s) => [chart.year.zhi, chart.month.zhi, chart.hour.zhi].some((z) => CLASH_MAP[z] === chart.day.zhi) },
    ],
    description: '壬戌/庚辰/丙辰/甲寅/戊辰五日坐命，日德',
    implications: '喜逢居禄身旺之地，运逢身旺心意美；忌刑冲破害（原文：克战孤贫危险甚，纵教得志也难升）。',
    favorableElements: ['比劫', '印'],
    source: '《命海全编》卷八子平诸格集解：「日德格。此格止有五日，壬戌、庚辰、丙辰、甲寅、戊辰，是喜逢居禄身旺之地，忌见刑冲破害之乡。」',
  },
  {
    // B1301：玄武当权格（卷八原文：以壬癸二日为主，值寅午戌火局为财，
    // 辰戌丑未为官是也——壬寅、壬午、壬戌、癸未、癸丑、癸巳日；忌冲）
    name: '玄武当权格',
    category: 'special',
    conditions: [{
      type: 'branch_combo',
      description: '壬癸日坐寅午戌（火局为财）/辰戌丑未（为官）——壬寅、壬午、壬戌、癸未、癸丑、癸巳六日（士=壬 OCR 归一）',
      check: (chart, _s) => ['壬', '癸'].includes(chart.day.gan) &&
        ['寅', '午', '戌', '辰', '丑', '未'].includes(chart.day.zhi),
    }],
    breakConditions: [
      { type: 'branch_combo', description: '日支被六冲（原文：忌冲击）',
        check: (chart, _s) => [chart.year.zhi, chart.month.zhi, chart.hour.zhi].some((z) => CLASH_MAP[z] === chart.day.zhi) },
    ],
    description: '壬癸日坐寅午戌辰戌丑未，玄武当权（火局为财、四库为官）',
    implications: '财官双得之格；诗断「财星得遇堪为福，官煞如临有祸缠」（混杂时忌），忌冲击破格。',
    favorableElements: ['财', '官'],
    source: '《命海全编》卷八子平诸格集解：「玄武当权格，此格以壬癸二日为主，值寅午戌火局为财，辰戌丑未为官是也。」',
  },
  {
    // B1301：天元一气（卷八原文例：四重陽水四重寅，離坎交争旺氣嬴）
    name: '天元一气格',
    category: 'special',
    conditions: [{
      type: 'branch_combo',
      description: '年月日时四柱天干一字（卷八例：四重阳水四重寅）',
      check: (chart, _s) => {
        const g = [chart.year.gan, chart.month.gan, chart.day.gan, chart.hour.gan];
        return new Set(g).size === 1;
      },
    }],
    breakConditions: [],
    description: '四柱天干一字，天元一气',
    implications: '纯一不杂之象，吉凶随全局配置论（卷八诗断例：四重阳水四重寅，离坎交争旺气嬴——同干多支仍有战克伏吟之辨）。',
    favorableElements: [],
    source: '《命海全编》卷八子平诸格集解：「天元一气，四重阳水四重寅，离坎交争旺气嬴。」',
  },
  {
    // B1301：两干不杂（卷八原文：此格乃谓年月日时连占两干，纯一而不杂也，又谓之两干连珠格）
    name: '两干不杂格',
    category: 'special',
    conditions: [{
      type: 'branch_combo',
      description: '年月日时四柱天干仅两字（纯一不杂）',
      check: (chart, _s) => {
        const g = [chart.year.gan, chart.month.gan, chart.day.gan, chart.hour.gan];
        return new Set(g).size === 2;
      },
    }],
    breakConditions: [],
    description: '四柱天干连占两干不杂（又名两干连珠）',
    implications: '纯一而不杂也（卷八照录）；吉凶随干之喜忌与全局配置论，原文未展开不装。',
    favorableElements: [],
    source: '《命海全编》卷八子平诸格集解：「两干不杂，此格乃谓年月日时连占两干，纯一而不杂也，又谓之两干连珠格。」',
  },
  {
    // B1301：支辰一字（卷八原文：此格年月日时四位，支辰一字，不杂者为贵之命也）
    name: '支辰一字格',
    category: 'special',
    conditions: [{
      type: 'branch_combo',
      description: '年月日时四柱地支一字',
      check: (chart, _s) => {
        const z = [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi];
        return new Set(z).size === 1;
      },
    }],
    breakConditions: [],
    description: '四柱地支一字，支辰一字',
    implications: '不杂者为贵之命也（卷八照录）；原文未展开吉凶细则不装。',
    favorableElements: [],
    source: '《命海全编》卷八子平诸格集解：「支辰一字，此格年月日时四位，支辰一字，不杂者为贵之命也。」',
  },
  // ── B1305：卷八剩余候选第二批（天地德合/君臣庆会/三合聚集/神藏煞没/四位纯全）──
  {
    // B1305：天地德合（卷八原文：「凡支干俱合，是爲天地德合。假如甲子見己丑，
    // 乃天干甲與己合……地支子與丑合……此乃天地德合之格也」）
    name: '天地德合格',
    category: 'special',
    conditions: [{
      type: 'stem_combo',
      description: '任两柱天干五合且地支六合（支干俱合）',
      check: (chart, _s) => {
        const p = [chart.year, chart.month, chart.day, chart.hour];
        for (let i = 0; i < 4; i++) {
          for (let j = i + 1; j < 4; j++) {
            const ganHe = TIANGAN_WUHE_SET.has(`${p[i].gan}${p[j].gan}`) || TIANGAN_WUHE_SET.has(`${p[j].gan}${p[i].gan}`);
            const zhiHe = LIU_HE[p[i].zhi] === p[j].zhi || LIU_HE[p[j].zhi] === p[i].zhi;
            if (ganHe && zhiHe) return true;
          }
        }
        return false;
      },
    }],
    breakConditions: [],
    description: '四柱中任两柱天干五合且地支六合',
    implications: '干为天之清气得贤人之心，支为地之厚载得众人之心，支干俱合为天地德合（卷八照录）。',
    favorableElements: [],
    source: '《命海全编》卷八子平诸格集解：「凡支干俱合，是爲天地德合。假如甲子見己丑……此乃天地德合之格也。」',
  },
  {
    // B1305：君臣庆会（卷八原文：「以干爲君之象，支爲臣之義，干支俱合，
    // 在一旬之内見之，是爲君臣慶會。假如甲戌見巳卯，戊辰見癸酉之類」）
    name: '君臣庆会格',
    category: 'special',
    conditions: [{
      type: 'stem_combo',
      description: '任两柱支干俱合且同旬（一甲之内）',
      check: (chart, _s) => {
        const p = [chart.year, chart.month, chart.day, chart.hour];
        for (let i = 0; i < 4; i++) {
          for (let j = i + 1; j < 4; j++) {
            const ganHe = TIANGAN_WUHE_SET.has(`${p[i].gan}${p[j].gan}`) || TIANGAN_WUHE_SET.has(`${p[j].gan}${p[i].gan}`);
            const zhiHe = LIU_HE[p[i].zhi] === p[j].zhi || LIU_HE[p[j].zhi] === p[i].zhi;
            if (!ganHe || !zhiHe) continue;
            const di = findGanzhiIndex(`${p[i].gan}${p[i].zhi}`);
            const dj = findGanzhiIndex(`${p[j].gan}${p[j].zhi}`);
            if (di >= 0 && dj >= 0 && Math.floor(di / 10) === Math.floor(dj / 10)) return true;
          }
        }
        return false;
      },
    }],
    breakConditions: [],
    description: '支干俱合且两柱同一旬（一甲之内）',
    implications: '君臣庆会，人臣近君（卷八照录）。',
    favorableElements: [],
    source: '《命海全编》卷八子平诸格集解：「干支俱合，在一旬之内見之，是爲君臣慶會。假如甲戌見巳卯，戊辰見癸酉之類。」',
  },
  {
    // B1305：三合聚集（卷八原文：「或干辰帶三位，支辰帶三位，納音帶三位，
    // 皆云三合聚集」；例：三乙干/三寅支/三木纳音）
    name: '三合聚集格',
    category: 'special',
    conditions: [{
      type: 'element_count',
      description: '干/支/纳音任一帶三位',
      check: (chart, _s) => {
        const gans = [chart.year.gan, chart.month.gan, chart.day.gan, chart.hour.gan];
        const zhis = [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi];
        const nys = [chart.year.nayin, chart.month.nayin, chart.day.nayin, chart.hour.nayin]
          .map((ny) => ny?.slice(-1));
        const maxDup = (a: (string | undefined)[]) => Math.max(...[...new Set(a)].map((x) => a.filter((y) => y === x).length));
        return maxDup(gans) >= 3 || maxDup(zhis) >= 3 || maxDup(nys) >= 3;
      },
    }],
    breakConditions: [],
    description: '天干/地支/纳音任一同一字（行）三位',
    implications: '干支纳音带三位皆云三合聚集（卷八照录）。',
    favorableElements: [],
    source: '《命海全编》卷八子平诸格集解：「或干辰帶三位，支辰帶三位，納音帶三位，皆云三合聚集。」（OCR：三今=三合）',
  },
  {
    // B1305：神藏煞没（卷八原文：「陽則甲庚丙壬全，陰則乙辛丁癸全……
    // 不論刑害衝破，皆爲吉氣」）
    name: '神藏煞没格',
    category: 'special',
    conditions: [{
      type: 'tougan',
      description: '四干为阳组甲庚丙壬全或阴组乙辛丁癸全',
      check: (chart, _s) => {
        const gans = new Set([chart.year.gan, chart.month.gan, chart.day.gan, chart.hour.gan]);
        const yang = gans.size === 4 && ['甲', '庚', '丙', '壬'].every((g) => gans.has(g));
        const yin = gans.size === 4 && ['乙', '辛', '丁', '癸'].every((g) => gans.has(g));
        return yang || yin;
      },
    }],
    breakConditions: [],
    description: '四柱天干甲庚丙壬全（阳）或乙辛丁癸全（阴）',
    implications: '大凶神至此而遁藏，四恶煞遇兹而寂没，不论刑害冲破皆为吉气（卷八照录）。',
    favorableElements: [],
    source: '《命海全编》卷八子平诸格集解：「陽則甲庚、丙壬全，陰則乙辛、丁癸全……不論刑害衝破，皆爲吉氣。」',
  },
  {
    // B1305：四位纯全（卷八原文：寅申巳亥全=四生/生气；子午卯酉全=四正/
    // 旺气；辰戌丑未全=四墓/财气，「若於年月日時上得之，則富貴」）
    name: '四位纯全格',
    category: 'special',
    conditions: [{
      type: 'branch_combo',
      description: '四支为寅申巳亥/子午卯酉/辰戌丑未全',
      check: (chart, _s) => {
        const z = new Set([chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi]);
        const groups = [
          ['寅', '申', '巳', '亥'],
          ['子', '午', '卯', '酉'],
          ['辰', '戌', '丑', '未'],
        ];
        return groups.some((g) => g.every((b) => z.has(b)) && z.size === 4);
      },
    }],
    breakConditions: [],
    description: '四柱地支四生/四正/四墓全',
    implications: '四生带生气驿马学堂、四正带旺气、四墓带财气华盖正印，年月日时得之则富贵（卷八照录）。',
    favorableElements: [],
    source: '《命海全编》卷八子平诸格集解：「帶寅申巳亥全者……帶子午卯酉全者……帶辰戌丑未全者……若於年月日時上得之，則富貴。」',
  },
  // ── B1306：卷八剩余第三批（凤凰干/凤凰支/时墓）──
  {
    // B1306：凤凰干（卷八原文：「兩甲合一已，兩巳合一甲之類是也，又如兩乙合一庚，
    // 兩庚合一乙」——五合对任一侧两见、另一侧相见）
    name: '凤凰干格',
    category: 'special',
    conditions: [{
      type: 'stem_combo',
      description: '天干五合对任一侧两见且另一侧相见',
      check: (chart, _s) => {
        const cnt: Record<string, number> = {};
        for (const g of [chart.year.gan, chart.month.gan, chart.day.gan, chart.hour.gan]) cnt[g] = (cnt[g] ?? 0) + 1;
        return TIANGAN_WUHE.some(([a, b]) =>
          (cnt[a] === 2 && (cnt[b] ?? 0) >= 1) || (cnt[b] === 2 && (cnt[a] ?? 0) >= 1),
        );
      },
    }],
    breakConditions: [],
    description: '两干合一干（五合对 2+1 分布）',
    implications: '两甲合一己、两乙合一庚之类，倣例而推之（卷八照录）。',
    favorableElements: [],
    source: '《命海全编》卷八子平诸格集解：「兩甲合一已，兩巳合一甲之類是也，又如兩乙合一庚，兩庚合一乙。」（OCR：已=己）',
  },
  {
    // B1306：凤凰支（卷八原文：「兩子合一丑，兩丑合一子，兩合一、一合兩之類」）
    name: '凤凰支格',
    category: 'special',
    conditions: [{
      type: 'branch_combo',
      description: '地支六合对任一侧两见且另一侧相见',
      check: (chart, _s) => {
        const cnt: Record<string, number> = {};
        for (const z of [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi]) cnt[z] = (cnt[z] ?? 0) + 1;
        for (const z of Object.keys(cnt)) {
          const he = LIU_HE[z];
          if (cnt[z] === 2 && he && (cnt[he] ?? 0) >= 1) return true;
        }
        return false;
      },
    }],
    breakConditions: [],
    description: '两支合一支（六合对 2+1 分布）',
    implications: '两子合一丑、两丑合一子，倣例而推之（卷八照录）。',
    favorableElements: [],
    source: '《命海全编》卷八子平诸格集解：「兩子合一丑，兩丑合一子，兩合一、一合兩之類是也。」',
  },
  {
    // B1306：时墓（卷八原文：「夫時墓之論，謂財官入庫之謂也，要刑衝破害
    // 以開局鑰，其人必發」「少年不發墓中人也」「𫝕戍丑未一同推」）
    name: '时墓格',
    category: 'special',
    conditions: [{
      type: 'tougan',
      description: '时支四库且藏干含日干之财官（财官入库）',
      check: (chart, _s) => {
        const hz = chart.hour.zhi;
        if (!['辰', '戌', '丑', '未'].includes(hz)) return false;
        const cangs = ZHI_CANG_GAN[hz] || [];
        return cangs.some((cg) => ['正财', '偏财', '正官', '七杀'].includes(getTenGod(chart.day.gan, cg)));
      },
    }],
    breakConditions: [{
      type: 'xingchong',
      description: '无刑冲破害开库钥（压伏不发，少年不發）',
      check: (chart, _s) => {
        const hz = chart.hour.zhi;
        const others = [chart.year.zhi, chart.month.zhi, chart.day.zhi];
        const isKey = (z: string) =>
          CLASH_MAP[z] === hz || CLASH_MAP[hz] === z ||
          LIU_HAI[z] === hz || LIU_HAI[hz] === z ||
          LIU_PO.some(([a, b]) => (a === z && b === hz) || (b === z && a === hz)) ||
          SANXING_GROUPS.some((g) => g.includes(z) && g.includes(hz));
        return !others.some(isKey);
      },
    }],
    description: '时支为辰戌丑未且藏干含日干财官',
    implications: '财官入库，要刑冲破害以开局钥，其人必发；无钥压伏则少年不发（卷八照录；无钥按 B497 体例降置信度标注非破格除名）。',
    favorableElements: [],
    source: '《命海全编》卷八子平诸格集解：「夫時墓之論，謂財官入庫之謂也，要刑衝破害以開局鑰……若問財官墓庫時，𫝕戍丑未一同推。」',
  },
  {
    // B1312：六位相乘（卷八原文：「○六位相乘，此謂年月曰侍胎。命六位相乘，
    // 合起十二支申，無有欠缺也」——年月日时+胎元+命宫六位地支两两相合成六合全。
    // 例句 OCR 混排不可靠（「寅，與亥合辰，與酉合午」錯落），仅取判据主干：
    // 六位支可两两配对成三对六合、无缺。
    // 数据依赖：chart.taigong.taiyuan/minggong（BaziEngine 胎元命宫展开，
    // B1305 遗留候选今实装）；taigong 缺位时不可评估返回 false（诚实标注）。
    name: '六位相乘格',
    category: 'special',
    conditions: [{
      type: 'branch_combo',
      description: '年月日时胎命六位地支两两相合成六合全（三对无缺）',
      check: (chart, _s) => {
        const tp = chart.taigong;
        if (!tp?.taiyuan?.dizhi || !tp?.minggong?.dizhi) return false;
        const pool = [
          chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi,
          tp.taiyuan.dizhi, tp.minggong.dizhi,
        ];
        // 贪心配对：任取一对互为六合即移除；池空=三对六合全无缺
        let progressed = true;
        while (pool.length > 0 && progressed) {
          progressed = false;
          for (let i = 0; i < pool.length && !progressed; i++) {
            for (let j = i + 1; j < pool.length && !progressed; j++) {
              const a = pool[i], b = pool[j];
              if (LIU_HE[a] === b || LIU_HE[b] === a) {
                pool.splice(j, 1);
                pool.splice(i, 1);
                progressed = true;
              }
            }
          }
        }
        return pool.length === 0;
      },
    }],
    breakConditions: [],
    description: '年月日时胎元命宫六位地支两两相合成六合全',
    implications: '合起十二支，无有欠缺（卷八照录）；例句 OCR 混排不可靠，判据取主干。胎元命宫数据缺位时不可评估不计入（诚实标注）。',
    favorableElements: [],
    source: '《命海全编》卷八子平诸格集解：「○六位相乘，此謂年月曰侍胎。命六位相乘，合起十二支申，無有欠缺也。」',
  },
  {
    // B1313：五行俱足（语证锚：bazi_source_passages 同集解流文本 OCR 完好：
    // 「五行俱足谓年月日时胎带金木水火土或眞气或纳音而三元有气」例
    // 甲子金戊辰木丁巳土丁未水己未火胎；命海卷八同段 OCR 混排不可校勘。
    // 两读照录：壶中子云「不论胎乃取当生眞气而圆之……昧者添胎月一辰纳音则误」
    // ——但同段例证均含胎纳音，主判据取纳音含胎版，眞气版归档不装。
    // 「相生不死绝福神递互乘之方贵/自死自绝无救不入格」细化判据语义未展开，归档注记。）
    name: '五行俱足格',
    category: 'special',
    conditions: [{
      type: 'element_count',
      description: '年月日时胎五位纳音五行含全（金木水火土各一）',
      check: (chart, _s) => {
        const tp = chart.taigong;
        if (!tp?.taiyuan?.nayin) return false;
        const set = new Set([
          chart.year.nayin.slice(-1), chart.month.nayin.slice(-1),
          chart.day.nayin.slice(-1), chart.hour.nayin.slice(-1),
          tp.taiyuan.nayin.slice(-1),
        ]);
        return set.size === 5;
      },
    }],
    breakConditions: [],
    description: '年月日时胎五纳音五行全（金木水火土各一）',
    implications: '又称全逄五库；须相生不死绝方贵（细化判据归档注记）；壶中子真气两读照录（本装纳音含胎版）。',
    favorableElements: [],
    source: '子平诸格集解流（bazi_source_passages 锚）：「五行俱足谓年月日时胎带金木水火土或眞气或纳音而三元有气，又谓之全逄五库。」',
  },
  {
    // B1313：一气为根（同段：「一气为根谓年月日时胎纳音纯金纯木纯水纯火纯土是也」
    // 例甲子癸酉辛巳乙未+甲子胎纯金。纯一气纳音版可规则化；
    // 「若木人得寅卯辰…一气亦是/干支全一气」扩展判据归档注记。）
    name: '一气为根格',
    category: 'special',
    conditions: [{
      type: 'element_count',
      description: '年月日时胎五位纳音纯一气（同一五行）',
      check: (chart, _s) => {
        const tp = chart.taigong;
        if (!tp?.taiyuan?.nayin) return false;
        const els = [
          chart.year.nayin.slice(-1), chart.month.nayin.slice(-1),
          chart.day.nayin.slice(-1), chart.hour.nayin.slice(-1),
          tp.taiyuan.nayin.slice(-1),
        ];
        return els.every((e) => e === els[0]);
      },
    }],
    breakConditions: [],
    description: '年月日时胎五纳音纯一气',
    implications: '【赋云】一气为根则刺史吏部；得禄马地支一气/干支全一气尤妙（扩展判据归档注记）。',
    favorableElements: [],
    source: '子平诸格集解流（bazi_source_passages 锚）：「一气为根谓年月日时胎纳音纯金纯木纯水纯火纯土是也。」',
  },
];

/** 所有格局定义 */
const ALL_PATTERNS: BaziPattern[] = [
  ...STRUCTURAL_PATTERNS,
  ...ZHUANWANG_PATTERNS,
  ...HUA_PATTERNS,
  ...CONGGE_PATTERNS,
  ...OTHER_SPECIAL_PATTERNS,
  ...ZAGE_PATTERNS,
  ...MINGHAI_JUAN8_PATTERNS,
  ...NORMAL_PATTERNS,
];

/**
 * 检测八字格局
 * 按优先级检测：专旺格 > 化格 > 从格 > 其他特殊格 > 正格
 *
 * @param chart BaziChart 八字排盘数据
 * @param scoring BaziScoring 五维评分结果
 * @returns DetectedBaziPattern[] 已检测到的格局列表（按匹配置信度排序）
 */
export function detectBaziPatterns(
  chart: BaziChart,
  scoring: BaziScoring,
): DetectedBaziPattern[] {
  const results: DetectedBaziPattern[] = [];

  for (const pattern of ALL_PATTERNS) {
    // 检查成立条件
    const conditionResults = pattern.conditions.map((c) => c.check(chart, scoring));
    const allConditionsMet = conditionResults.every(Boolean);

    if (!allConditionsMet) continue;

    // 检查破格条件
    const breakResults = pattern.breakConditions.map((c) => c.check(chart, scoring));
    const hasBreak = breakResults.some(Boolean);
    // B497：收集命中破格条目的具体描述（原只写通用文案，破格原因不可见）
    const hitBreakReasons = hasBreak
      ? pattern.breakConditions.filter((_, i) => breakResults[i]).map((c) => c.description)
      : [];

    // 置信度计算
    const metCount = conditionResults.filter(Boolean).length;
    const totalCount = conditionResults.length;
    let confidence = totalCount > 0 ? metCount / totalCount : 1;

    // 破格降低置信度
    if (hasBreak) confidence *= 0.4;

    // 特殊格局置信度更高
    if (pattern.category === 'special' && !hasBreak) confidence = Math.min(1, confidence + 0.1);
    if (pattern.category === 'huage' && !hasBreak) confidence = Math.min(1, confidence + 0.1);

    if (confidence < 0.3) continue;

    // B1738 化格配支分等（《神峰通考·人元消息赋》L3026）：化格成立且无破格时，
    // 以月支查分等表（甲己寅未上…）附注上/中/下品级；丁壬原文缺/月支不在等组时不附注。
    let huageGradeNote = '';
    if (pattern.category === 'huage' && !hasBreak) {
      const hg = assessHuageGrade(chart);
      if (hg && hg.grade) huageGradeNote = `；配支分等：月支${hg.basisZhi}属${hg.grade}等（《人元消息赋》）`;
    }

    const details = hasBreak
      ? `${pattern.name}：条件满足但存在破格因素，格局不纯。`
      : `${pattern.name}：条件满足，格局成立。${huageGradeNote}`;

    results.push({
      patternName: pattern.name,
      category: pattern.category,
      matched: true,
      confidence: Math.round(confidence * 100) / 100,
      details,
      implications: pattern.implications,
      favorableElements: pattern.favorableElements,
      source: pattern.source,
      ...(hasBreak ? { breakReasons: hitBreakReasons } : {}),
    });
  }

  // 按置信度排序
  results.sort((a, b) => b.confidence - a.confidence);

  return results;
}

/**
 * 格局竞合与取格优先级解析
 *
 * 参考《子平真诠》取格法则：
 *   1. 月令本气透干为正格首选（正官/七杀/正财/偏财/正印/偏印/食神/伤官）
 *   2. 从格优先于正格（当日主极弱 wangshuaiScore < 30 时）
 *   3. 化格需严格条件（合化成功且无破格才取）
 *   4. 专旺格需日主极旺（wangshuaiScore > 70 时）
 *   5. 格局"清"者优先（无破格、无混杂、confidence高）
 *   6. 建禄格/月劫格独立化：月令为禄或刃时优先取建禄/月劫格
 *
 * @param patterns 已检测到的格局列表（由 detectBaziPatterns 返回）
 * @param chart 八字排盘数据
 * @param scoring 五维评分结果
 * @returns 竞合后取定的最佳格局，若无可取格局则返回 null
 */
export function resolvePatternPriority(
  patterns: DetectedBaziPattern[],
  chart: BaziChart,
  scoring: BaziScoring,
): DetectedBaziPattern | null {
  if (patterns.length === 0) return null;
  if (patterns.length === 1) return patterns[0];

  const dayGan = chart.day.gan;
  const wangshuai = scoring.wangshuaiScore;
  const yuelingShishen = getYuelingTouganShishen(chart, dayGan);
  const monthGanShishen = getTenGod(dayGan, chart.month.gan);

  // 判断月令本气是否透干（月干十神 = 月令本气十神，或年月时天干透出月令本气对应十神）
  const yuelingTouGan =
    monthGanShishen === yuelingShishen ||
    getOtherStems(chart).some((s) => getTenGod(dayGan, s) === yuelingShishen);

  // 判断日主强弱分界
  // B1186：极弱阈值与从格构成阈值 32 对齐（《千里命稿》从财2 wangshuai=30.61 应判 congge 优先）；极旺阈值与专旺格对齐
  const isDayExtremelyWeak = wangshuai < 32;
  const isDayExtremelyStrong = wangshuai > 70;

  interface ScoredPattern {
    pattern: DetectedBaziPattern;
    priority: number; // 综合优先级分数
  }

  const scored: ScoredPattern[] = patterns.map((p) => {
    let priority = 0;

    // ── A. 类别基础分 ──
    switch (p.category) {
      case 'congge':
        // 从格：从弱格日主极弱时优先，从强/从旺格日主极旺时优先
        if (['从强格', '从旺格'].includes(p.patternName)) {
          priority += isDayExtremelyStrong ? 100 : 40;
        } else {
          priority += isDayExtremelyWeak ? 100 : 40;
        }
        break;
      case 'huage':
        // 化格：需严格条件，confidence>=0.8才高分
        priority += p.confidence >= 0.8 ? 90 : 30;
        break;
      case 'special':
        // 专旺格（曲直/炎上等）需日主极旺
        if (['曲直格', '炎上格', '稼穑格', '从革格', '润下格'].includes(p.patternName)) {
          priority += isDayExtremelyStrong ? 85 : 25;
        } else {
          // 其他杂格（食神制杀/伤官配印等）
          priority += 60;
          // 拱贵夹禄为宽泛补充格局，让位于语义更精确的拱禄格
          if (p.patternName === '拱贵夹禄') {
            priority -= 15;
          }
        }
        break;
      case 'normal':
        // 正格基础分
        priority += 50;
        // 结构格局（得令/失令/顺用/逆用）为补充格局，不与正格同权竞争
        if (['得令身强', '失令身弱', '顺用成势', '逆用成贵'].includes(p.patternName)) {
          priority -= 15;
        }
        // 月令本气透干加分（子平真诠取格第一优先）
        if (yuelingTouGan && p.patternName.includes(yuelingShishen)) {
          priority += 30;
        }
        break;
    }

    // ── B. 建禄格/月劫格独立化优先 ──
    // 当月令为禄或刃时，建禄格/月劫格具有独立地位
    // 但仅在无更强格局（从格/化格/专旺）竞争时才优先
    if (p.patternName === '建禄格' || p.patternName === '月劫格') {
      const hasStrongerPattern = patterns.some(
        (other) =>
          other !== p &&
          (other.category === 'congge' || other.category === 'huage') &&
          other.confidence >= 0.7,
      );
      if (!hasStrongerPattern) {
        priority += 25; // 独立化加成
      }
      // 若日主极旺（建禄/月劫本身旺），额外加分
      if (isDayExtremelyStrong) priority += 10;
    }

    // ── C. 格局"清"度加成 ──
    // confidence已反映破格惩罚（hasBreak时 *0.4），此处进一步奖励纯净格局
    priority *= p.confidence;

    // 无破格因素（confidence >= 0.8）额外奖励
    if (p.confidence >= 0.9) priority += 8;
    else if (p.confidence >= 0.7) priority += 4;

    // ── D. 日主强弱与格局匹配度 ──
    // 从格 + 日主极弱 = 完美匹配（从弱格）
    if (p.category === 'congge' && isDayExtremelyWeak && !['从强格', '从旺格'].includes(p.patternName)) priority += 15;
    // 从强格/从旺格 + 日主极旺 = 完美匹配
    if (p.category === 'congge' && isDayExtremelyStrong && ['从强格', '从旺格'].includes(p.patternName)) priority += 15;
    // 专旺 + 日主极旺 = 完美匹配
    if (
      p.category === 'special' &&
      ['曲直格', '炎上格', '稼穑格', '从革格', '润下格'].includes(p.patternName) &&
      isDayExtremelyStrong
    ) {
      priority += 15;
    }

    // ── E. 专旺/从旺重叠消歧（B2602）──
    // B2602 从旺格放行印绶后，印透+支会方局的曲直类盘会同时命中专旺格与从旺格。
    // 《千里命稿》书序消歧：支全一方之气（会方/会局，一行秀气气势更纯）归专旺五格（L1636-1672），
    // 从旺仅当「四柱皆比劫」无方局时可立（L1711-1716）；书例曲直1/2（寅卯辰/亥卯未全）用神=本行忌金。
    // 故当专旺五格与从旺/从强格同时成立且专旺 confidence 完整时，专旺优先。
    if (
      p.category === 'special' &&
      ['曲直格', '炎上格', '稼穑格', '从革格', '润下格'].includes(p.patternName) &&
      p.confidence >= 0.8 &&
      patterns.some(o => o !== p && o.category === 'congge' && ['从强格', '从旺格'].includes(o.patternName))
    ) {
      priority += 25;
    }

    return { pattern: p, priority };
  });

  // 按优先级降序排列
  scored.sort((a, b) => b.priority - a.priority);

  return scored[0].pattern;
}

/**
 * 获取最佳格局（使用格局竞合优先级逻辑）
 *
 * 替代旧版仅按 confidence 排序的简单逻辑。
 */
export function getBestPattern(
  chart: BaziChart,
  scoring: BaziScoring,
): DetectedBaziPattern | null {
  const patterns = detectBaziPatterns(chart, scoring);
  return resolvePatternPriority(patterns, chart, scoring);
}

/**
 * 获取所有格局定义（供UI展示）
 */
export function getAllPatternDefinitions(): BaziPattern[] {
  return [...ALL_PATTERNS];
}
