/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 八字大运流年推算深化引擎 (Bazi Dayun-Liunian Deep Analysis Engine)
 * Task #307
 *
 * 在 bazi_dayun_detail.ts 基础上，构建完整的推算链路：
 *   1. 本命格局分析（日主强弱、格局类型、用神喜忌）
 *   2. 十神分布分析（四柱分布、力量对比）
 *   3. 神煞冲克关系（原局神煞、冲克关系）
 *   4. 大运十年总势（增强版，含古籍引用）
 *   5. 逐年流年分析（含事业/财运/感情/健康领域分析）
 *   6. 古籍引用（每条重要分析引用对应古籍出处）
 *   7. 反吟/伏吟检测（自动标注特殊情况）
 *   8. 流年与大运交互（综合影响分析）
 *
 * 依赖：bazi_engine、bazi_scoring、bazi_dayun_detail、bazi_patterns、
 *       bazi_yongshen、bazi_shishen_distribution、bazi_xinghai
 */

import {
  type BaziChart,
  type PillarData,
  getTenGod,
  ZHI_CANG_GAN,
  calculatePillarShensha,
} from "./bazi_engine.ts";
import {
  type BaziScoring,
} from "./bazi_scoring.ts";
import {
  type DayunDetail,
  generateDayunDetails,
} from "./bazi_dayun_detail.ts";
import { CLASH_MAP } from "../constants.ts";
import {
  SHENG_MAP, KE_MAP, getElement,
  elementThatGeneratesMe, elementThatOvercomesMe,
  elementIGenerate, elementIOvercome,
} from "./bazi_wuxing_utils.ts";
import { getBestPattern } from "./bazi_patterns.ts";
import { analyzeYongShen } from "./bazi_yongshen.ts";
import { analyzeXingHai } from "./bazi_xinghai.ts";

// ============================================================
// 一、接口定义
// ============================================================

/** 古籍引用 */
export interface ClassicalCitation {
  source: string;
  text: string;
  interpretation: string;
}

/** 本命格局分析 */
export interface NatalAnalysis {
  dayMaster: string;
  dayMasterElement: string;
  wangshuaiScore: number;
  wangshuaiLevel: string;
  dayMasterStrength: '极旺' | '偏旺' | '中和' | '偏弱' | '极弱';
  gejuName: string;
  gejuCategory: string;
  gejuDescription: string;
  gejuImplications: string;
  primaryYongShen: string;
  secondaryYongShen?: string;
  xiElements: string[];
  jiElements: string[];
  chouShen: string;
  xianShen: string[];
  yongshenMethod: string;
  yongshenReasoning: string;
  classicalCitations: ClassicalCitation[];
}

/** 十神分布项 */
export interface ShishenDistributionItem {
  shishen: string;
  count: number;
  surfaceCount: number;
  hiddenCount: number;
  palaces: string[];
  element: string;
  strength: '强' | '中' | '弱';
  reading: string;
}

/** 原局神煞冲克分析 */
export interface NatalShenshaAnalysis {
  pillarShensha: { pillar: string; shensha: string[] }[];
  jiShensha: string[];
  xiongShensha: string[];
  xinghaiItems: string[];
  interactions: string[];
  summary: string;
}

/** 流年领域分析 */
export interface LiunianDomainAnalysis {
  career: string;
  wealth: string;
  love: string;
  health: string;
}

/** 伏吟检测 */
export interface FuyinAnalysis {
  isFuyin: boolean;
  fuyinPillars: string[];
  description: string;
}

/** B2628 流年反吟分析（天克地冲）——《神峰通考》「返吟伏吟，哭泣淋淋。不伤自己，也损他人」：
 *  大运流年与原局天克地冲为返吟；大运层已有 detectFanyin，流年层在此补齐（流年天干克/被日干克 + 流年支冲日支） */
export interface LiunianFanyinAnalysis {
  isFanyin: boolean;
  keDirection: "流年克日干" | "日干克流年" | null;
  description: string;
  /** B2636：流年对年/月/时柱天克地冲展开（B2628 差距②）——
   *  《渊海子平》「冲破提纲，多亏父母，或是刑、或是离异」（月柱提纲）；「提纲有用，最怕刑冲」（L2255）。
   *  判定同日柱口径：流年干与柱干互克 + 流年支冲柱支（双向互克不区分谁克谁，柱干为受方记向） */
  pillarHits: Array<{
    pillar: "年柱" | "月柱" | "时柱";
    keDirection: "流年克柱干" | "柱干克流年";
    /** 提纲（月柱）命中时附经义标注 */
    isTiGang?: boolean;
  }>;
}

/**
 * B2636：流年对年/月/时柱天克地冲命中（纯函数单源）——
 * 判定同日柱口径：流年干与柱干互克 + 流年支冲柱支。
 * 供 DayunLiunianDetail 前端逐流年展示复用（引擎/前端单源防口径漂移）。
 */
export function liunianPillarFanyinHits(
  lnGan: string,
  lnZhi: string,
  chart: import('./bazi_engine').BaziChart,
): NonNullable<LiunianFanyinAnalysis['pillarHits']> {
  const lnEl = getElement(lnGan);
  const hits: NonNullable<LiunianFanyinAnalysis['pillarHits']> = [];
  const targets: Array<{ pillar: "年柱" | "月柱" | "时柱"; p: { gan: string; zhi: string } }> = [
    { pillar: "年柱", p: chart.year },
    { pillar: "月柱", p: chart.month },
    { pillar: "时柱", p: chart.hour },
  ];
  for (const { pillar, p } of targets) {
    const pEl = getElement(p.gan);
    const ganClash =
      !!lnEl && !!pEl && lnEl !== pEl &&
      (KE_MAP[lnEl] === pEl || KE_MAP[pEl] === lnEl);
    if (ganClash && CLASH_MAP[lnZhi] === p.zhi) {
      hits.push({
        pillar,
        keDirection: KE_MAP[lnEl!] === pEl ? "流年克柱干" : "柱干克流年",
        isTiGang: pillar === "月柱" ? true : undefined,
      });
    }
  }
  return hits;
}

/** 流年与大运交互分析 */
export interface LiunianDayunInteraction {
  ganRelation: string;
  zhiRelation: string;
  combinedEffect: string;
  isHarmonious: boolean;
  /** B2632：流年与大运天克地冲（流年干与大运干互克 + 流年支冲大运支）→ 反吟级警示
   *  《神峰通考》：「返吟伏吟，哭泣淋淋。不伤自己，也损他人」；「大运流年与原局天克地冲为返吟」——
   *  原实现只有冲/克分项文案无反吟语义（B2628 差距①登记项），本批补齐。 */
  isTianKeDiChong: boolean;
  fanyinNote: string;
}

/** 增强的逐年流年概要项 */
export interface YearlyOverviewEnhanced {
  age: number;
  year: number;
  liunianGanZhi: string;
  score: number;
  summary: string;
  domainAnalysis: LiunianDomainAnalysis;
  dayunInteraction: LiunianDayunInteraction;
  classicalCitations: ClassicalCitation[];
  fuyinAnalysis: FuyinAnalysis;
  /** B2628 流年反吟（天克地冲）注记；无反吟时 isFanyin=false */
  fanyinAnalysis: LiunianFanyinAnalysis;
}

/** 增强的大运详批 */
export interface DayunDetailEnhanced extends DayunDetail {
  fuyinAnalysis: FuyinAnalysis;
  classicalCitations: ClassicalCitation[];
  enhancedYearly: YearlyOverviewEnhanced[];
}

/** 完整八字大运流年推算报告 */
export interface BaziDayunFullReport {
  natalAnalysis: NatalAnalysis;
  shishenDistribution: ShishenDistributionItem[];
  natalShensha: NatalShenshaAnalysis;
  dayunDetails: DayunDetailEnhanced[];
  classicalCitations: ClassicalCitation[];
  overallAssessment: string;
  /** B2628 流年反吟汇总（全部大运×流年层 fanyinAnalysis 扫描，前端汇总行消费） */
  liunianFanyinSummary: {
    total: number;
    years: Array<{ year: number; ganZhi: string; keDirection: "流年克日干" | "日干克流年"; dayunGanZhi: string }>;
    /** B2636：流年对年/月/时柱天克地冲展开（B2628 差距②）——含提纲（月柱）命中计数 */
    pillarHitTotal: number;
    pillarYears: Array<{
      year: number;
      ganZhi: string;
      hits: Array<{ pillar: "年柱" | "月柱" | "时柱"; keDirection: string; isTiGang?: boolean }>;
    }>;
  };
}

// ============================================================
// 二、古籍引用数据库
// ============================================================

interface ClassicalEntry {
  keyword: string;
  source: string;
  text: string;
  interpretation: string;
}

export const CLASSICAL_DB: ClassicalEntry[] = [
  // B351 语料锚定勘误：本表原引文多处系概括转述而非原文，出处亦有错标（详见 tests/engine/bazi_b351_dayun_citations_duipai.test.ts）。
  // 现全部替换为 docs/gj/txt/ 语料逐字可锚原文（子串级锚定，异体字如 綬/繫/隂/於/刼 保留语料原貌）。
  { keyword: '极旺', source: '《滴天髓》', text: '大凡旺之极者，宜泄而不宜克，宜顺其气势，弗悖其性也。', interpretation: '日主旺到极点时宜食伤泄秀、顺其气势，不宜官杀克制（阐微·任氏注）。' },
  { keyword: '偏旺', source: '《滴天髓》', text: '能知衰旺之真机，其于三命之奥，思过半矣。', interpretation: '判准日主衰旺是子平论命的核心方法（阐微·衰旺章原注）。' },
  { keyword: '中和', source: '《滴天髓》', text: '既识中和之正理，而于五行之妙，有全能焉。', interpretation: '中和之命五行流通，取用宜求平正（阐微·中和章）。' },
  { keyword: '偏弱', source: '《滴天髓》', text: '旺则宜泄宜伤，衰则喜帮喜助，子平之理也。', interpretation: '日主偏弱时宜取印星生扶、比劫帮身（阐微·衰旺章原注）。' },
  { keyword: '极弱', source: '《滴天髓》', text: '日主孤立无气，无地人元，绝无一毫生扶之意，财官强甚，乃为真从也。', interpretation: '日主极弱无根时宜从其势（阐微·从象章原注）。' },
  { keyword: '正官格', source: '《三命通会》', text: '正官者乃甲见辛乙见庚之例，隂阳配合，相制有用，成其道也。', interpretation: '正官为阴阳配合之正星，以月令本气为正（通会·论正官）。' },
  { keyword: '七杀格', source: '《子平真诠》', text: '煞以攻身，似非美物，而大贵之格，多存七煞。', interpretation: '七杀攻身似凶，控制得宜则为大贵之格（真诠·论偏官）。' },
  { keyword: '正财格', source: '《渊海子平》', text: '正财者，喜身旺、印綬，忌官星、忌倒食、忌身弱、比肩劫财。', interpretation: '正财格喜身旺印绶，最忌身弱与比劫分夺（渊海·论正财）。' },
  { keyword: '偏财格', source: '《渊海子平》', text: '偏财者，乃众人之财也，只恐兄弟姊妹有夺之，则福不全。', interpretation: '偏财为众人之财，忌比劫分夺（渊海·论偏财）。' },
  { keyword: '正印格', source: '《渊海子平》', text: '正印者，乃生我之身也。', interpretation: '正印为生我之神，如母护子（渊海·论六亲）。' },
  { keyword: '偏印格', source: '《渊海子平》', text: '忌倒食，恐伤其食神。', interpretation: '倒食即偏印，偏印克食神为枭神夺食（渊海·论食神）。' },
  { keyword: '食神格', source: '《渊海子平》', text: '食神者，生我财神之谓也。', interpretation: '食神为生我之同类，泄秀生财（渊海·论食神）。' },
  { keyword: '伤官格', source: '《渊海子平》', text: '伤官见官，为祸百端；若非疾病伤躯，必当官讼囚繫、子丧妻伤。', interpretation: '伤官不宜见正官，否则灾祸百出（渊海·论伤官）。' },
  { keyword: '从格', source: '《滴天髓》', text: '既从矣，当论所从之神。', interpretation: '从格命局须顺从主导五行之势，并细论所从之神（阐微·从象章）。' },
  { keyword: '专旺', source: '《滴天髓》', text: '曰从强，曰从弱，曰从势，曰一行得气，曰两气成形。', interpretation: '专旺格为单一五行极旺（一行得气），属从气势之变格（阐微）。' },
  { keyword: '建禄格', source: '《子平真诠》', text: '建禄月劫，透官而逢财印，透财而逢食伤，透煞而遇制伏，建禄月劫之格成也。', interpretation: '建禄月劫以月令为禄劫，透出官财印食则格成（真诠）。' },
  { keyword: '大运喜用', source: '《滴天髓》', text: '休囚系乎运，尤系乎岁，战冲视孰降，和好视孰切。', interpretation: '大运吉凶须结合流年参看（阐微·岁运章）。' },
  { keyword: '大运忌神', source: '《滴天髓》', text: '太岁一至，休咎即显。', interpretation: '忌神之运再逢冲战之岁，休咎立显（阐微·岁运章）。' },
  { keyword: '正官', source: '《三命通会》', text: '故正官为六格之首，止许一位，多则不宜。', interpretation: '正官为六格之首，以一位清纯为贵（通会·论正官）。' },
  { keyword: '七杀', source: '《子平真诠》', text: '煞用食制者，上也，煞旺食强而身健，极为贵格。', interpretation: '七杀以食神制伏为上格（真诠·论偏官）。' },
  { keyword: '正财', source: '《渊海子平》', text: '财多生官，要须身健。', interpretation: '财旺可生官，但须身强能任财（渊海·论正财）。' },
  { keyword: '偏财', source: '《渊海子平》', text: '偏财主人慷慨、不甚吝财。', interpretation: '偏财主人慷慨仗义，唯忌比劫分夺（渊海·论偏财）。' },
  { keyword: '正印', source: '《渊海子平》', text: '印綬见财，愈多愈灾。', interpretation: '印星保护日主，最忌财星坏印（渊海）。' },
  { keyword: '偏印', source: '《渊海子平》', text: '忌倒食，恐伤其食神。', interpretation: '偏印又名倒食，克食神为枭神夺食，主灾（渊海·论食神）。' },
  { keyword: '食神', source: '《渊海子平》', text: '命中带此者，主人财厚食丰、腹量宽洪。', interpretation: '食神主聪慧有口福，遇财星则富（渊海·论食神）。' },
  { keyword: '伤官', source: '《渊海子平》', text: '伤官用财者富。', interpretation: '伤官泄秀，生财则富；伤官不宜见正官（渊海）。' },
  { keyword: '比肩', source: '《渊海子平》', text: '比肩者，兄弟也。且如，甲见甲为兄，乙为弟妹。', interpretation: '比肩为兄弟之星，帮扶日主亦分夺财星（渊海·论兄弟姊妹）。' },
  { keyword: '劫财', source: '《渊海子平》', text: '官怕伤，财怕劫。', interpretation: '劫财分夺正偏财，主破耗（渊海）。' },
  { keyword: '反吟', source: '《神峰通考》', text: '返吟伏吟，哭泣淋淋。不伤自己，也损他人。', interpretation: '大运流年与原局天克地冲为返吟，主哭泣悲伤之事（神峰·引书云）。' },
  { keyword: '提纲', source: '《渊海子平》', text: '提纲有用，最怕刑冲；冲运则缓，冲用则凶。', interpretation: '月令提纲为命局用神所在，最忌刑冲破害；流年冲破提纲，根基动摇（渊海·论提纲）。' },
  { keyword: '冲提纲', source: '《渊海子平》', text: '冲破提纲，多亏父母，或是刑、或是离异。', interpretation: '月柱提纲被冲破，主父母亲缘有损或根基离析之兆（渊海）。' },
  { keyword: '伏吟', source: '《神峰通考》', text: '如子年生人，遇流年岁君是子，即为伏吟。', interpretation: '伏吟为流年干支与生年相同，主悲伤涕泣之事（神峰）。' },
  { keyword: '太岁', source: '《神峰通考》', text: '太岁，乃天中天子，甚不可犯之，若犯之则凶。', interpretation: '太岁为流年地支，是一年之主，不可冲犯（神峰·论太岁）。' },
  { keyword: '冲太岁', source: '《神峰通考》', text: '冲破岁君为祸，应如臣犯於君。', interpretation: '冲太岁之年如臣犯君，若无解救则恐有灾祸（神峰）。' },
  { keyword: '调候', source: '《滴天髓》', text: '天道有寒暖，发育万物，人道行之，不可过也。', interpretation: '命局需注意寒暖燥湿的调候平衡，适中而已（阐微·寒暖章）。' },
  { keyword: '通关', source: '《滴天髓》', text: '必得引用无合之神，及刑冲所间之物，前后上下，援引得来，能胜劫占之神，能补所缺之物，明见暗会，岁运相逢，乃为通关也。', interpretation: '通关用神使对立的两行得以流通化解（阐微·通关章）。' },
];

export function findClassicalCitations(keywords: string[]): ClassicalCitation[] {
  const results: ClassicalCitation[] = [];
  const seen = new Set<string>();
  for (const kw of keywords) {
    for (const entry of CLASSICAL_DB) {
      if (entry.keyword === kw && !seen.has(entry.source + entry.text)) {
        seen.add(entry.source + entry.text);
        results.push({
          source: entry.source,
          text: entry.text,
          interpretation: entry.interpretation,
        });
      }
    }
  }
  return results;
}

// ============================================================
// 三、天干地支关系表
// ============================================================

const TIANGAN_HE: Record<string, string> = {
  '甲': '己', '乙': '庚', '丙': '辛', '丁': '壬', '戊': '癸',
  '己': '甲', '庚': '乙', '辛': '丙', '壬': '丁', '癸': '戊',
};

// B737：LIU_HE 收敛单源 constants.ts（B640/B716 延伸）
import { LIU_HE as DIZHI_HE } from '../constants.ts';

// B739：LIU_HAI 收敛单源 constants.ts（B737 同构延伸）
import { LIU_HAI as DIZHI_HARM } from '../constants.ts';

// ============================================================
// 四、本命格局分析
// ============================================================

function analyzeNatalPattern(chart: BaziChart, scoring: BaziScoring): NatalAnalysis {
  const dayGan = chart.day.gan;
  const dayElement = getElement(dayGan);

  const wangshuaiScore = scoring.wangshuaiScore;
  const wangshuaiLevel = scoring.wangshuaiLevel;
  let dayMasterStrength: NatalAnalysis['dayMasterStrength'] = '中和';
  if (wangshuaiScore >= 80) dayMasterStrength = '极旺';
  else if (wangshuaiScore >= 60) dayMasterStrength = '偏旺';
  else if (wangshuaiScore >= 40) dayMasterStrength = '中和';
  else if (wangshuaiScore >= 20) dayMasterStrength = '偏弱';
  else dayMasterStrength = '极弱';

  const bestPattern = getBestPattern(chart, scoring);
  const gejuName = bestPattern?.patternName || scoring.geJuName || '正格待定';
  const gejuCategory = bestPattern?.category || '正格';
  const gejuDescription = bestPattern?.details || `${gejuName}，日主${dayElement}，旺衰分${wangshuaiScore.toFixed(1)}。`;
  const gejuImplications = bestPattern?.implications || '需结合大运流年综合判断。';

  const yongshenAnalysis = analyzeYongShen(chart, scoring);

  const citationKeywords: string[] = [dayMasterStrength, gejuName, '调候'];
  if (yongshenAnalysis.methodology === 'tongguan') citationKeywords.push('通关');
  if (yongshenAnalysis.methodology === 'tiaohou') citationKeywords.push('调候');
  const classicalCitations = findClassicalCitations(citationKeywords);

  return {
    dayMaster: dayGan,
    dayMasterElement: dayElement,
    wangshuaiScore,
    wangshuaiLevel,
    dayMasterStrength,
    gejuName,
    gejuCategory,
    gejuDescription,
    gejuImplications,
    primaryYongShen: yongshenAnalysis.primaryYongShen,
    secondaryYongShen: yongshenAnalysis.secondaryYongShen,
    xiElements: scoring.xiElements,
    jiElements: scoring.jiElements,
    chouShen: yongshenAnalysis.chouShen,
    xianShen: yongshenAnalysis.xianShen,
    yongshenMethod: yongshenAnalysis.methodology,
    yongshenReasoning: yongshenAnalysis.reasoning,
    classicalCitations,
  };
}

// ============================================================
// 五、十神分布分析
// ============================================================

const ALL_SHISHEN = ['正官', '七杀', '正财', '偏财', '正印', '偏印', '食神', '伤官', '比肩', '劫财'];

function shishenToElement(shishen: string, dayGan: string): string {
  const dayEl = getElement(dayGan);
  switch (shishen) {
    case '比肩': case '劫财': return dayEl;
    case '食神': case '伤官': return elementIGenerate(dayEl);
    case '偏财': case '正财': return elementIOvercome(dayEl);
    case '七杀': case '正官': return elementThatOvercomesMe(dayEl);
    case '偏印': case '正印': return elementThatGeneratesMe(dayEl);
    default: return '';
  }
}

function generateShishenReading(shishen: string, count: number, palaces: string[]): string {
  if (count === 0) return `${shishen}未现四柱，此十神所主之事需待大运流年补之。`;
  const palaceStr = palaces.join('、');
  if (count >= 3) {
    return `${shishen}在四柱中出现${count}次（${palaceStr}），力量强旺，此十神所主之事尤为突出。`;
  } else if (count === 2) {
    return `${shishen}在四柱中出现${count}次（${palaceStr}），力量适中，此十神所主之事有明显影响。`;
  } else {
    return `${shishen}在四柱中出现${count}次（${palaceStr}），力量偏弱，此十神所主之事影响有限。`;
  }
}

function analyzeNatalShishenDistribution(chart: BaziChart): ShishenDistributionItem[] {
  const dayGan = chart.day.gan;
  const pillars: { name: string; data: PillarData }[] = [
    { name: '年柱', data: chart.year },
    { name: '月柱', data: chart.month },
    { name: '日柱', data: chart.day },
    { name: '时柱', data: chart.hour },
  ];

  const shishenMap: Record<string, { surfacePalaces: string[]; hiddenPalaces: string[] }> = {};
  for (const ss of ALL_SHISHEN) {
    shishenMap[ss] = { surfacePalaces: [], hiddenPalaces: [] };
  }

  for (const pillar of pillars) {
    if (pillar.data.gan !== dayGan) {
      const tg = getTenGod(dayGan, pillar.data.gan);
      shishenMap[tg]?.surfacePalaces.push(pillar.name);
    } else {
      shishenMap['比肩']?.surfacePalaces.push(pillar.name);
    }

    const cangGan = ZHI_CANG_GAN[pillar.data.zhi] || [];
    for (const cg of cangGan) {
      if (cg !== dayGan) {
        const tg = getTenGod(dayGan, cg);
        shishenMap[tg]?.hiddenPalaces.push(pillar.name);
      } else {
        shishenMap['比肩']?.hiddenPalaces.push(pillar.name);
      }
    }
  }

  const results: ShishenDistributionItem[] = [];
  for (const ss of ALL_SHISHEN) {
    const data = shishenMap[ss];
    const surfaceCount = data.surfacePalaces.length;
    const hiddenCount = data.hiddenPalaces.length;
    const totalCount = surfaceCount + hiddenCount;
    const allPalaces = [...new Set([...data.surfacePalaces, ...data.hiddenPalaces])];
    const el = shishenToElement(ss, dayGan);
    const strength: ShishenDistributionItem['strength'] =
      totalCount >= 3 ? '强' : totalCount >= 2 ? '中' : '弱';

    results.push({
      shishen: ss,
      count: totalCount,
      surfaceCount,
      hiddenCount,
      palaces: allPalaces,
      element: el,
      strength,
      reading: generateShishenReading(ss, totalCount, allPalaces),
    });
  }

  return results;
}

// ============================================================
// 六、原局神煞冲克分析
// ============================================================

function analyzeNatalShenshaConflicts(chart: BaziChart): NatalShenshaAnalysis {
  const dayGan = chart.day.gan;
  const yearZhi = chart.year.zhi;
  const dayZhi = chart.day.zhi;
  const yearGan = chart.year.gan;
  const monthZhi = chart.month.zhi;

  const pillars: { name: string; data: PillarData }[] = [
    { name: '年柱', data: chart.year },
    { name: '月柱', data: chart.month },
    { name: '日柱', data: chart.day },
    { name: '时柱', data: chart.hour },
  ];

  const pillarShensha: { pillar: string; shensha: string[] }[] = [];
  const jiShenshaSet = new Set<string>();
  const xiongShenshaSet = new Set<string>();

  const jiList = ['天乙贵人', '天德', '月德', '禄神', '禄勋', '驿马', '将星',
    '文昌', '华盖', '天喜', '红鸾', '国印', '天厨', '天贵', '玉贵',
    '岁合', '天德合', '紫微', '金舆', '天医', '太极贵人', '福德'];

  for (const pillar of pillars) {
    const shensha = pillar.data.shensha || calculatePillarShensha(
      pillar.data.zhi, yearZhi, dayZhi, dayGan, yearGan, monthZhi
    );
    pillarShensha.push({ pillar: pillar.name, shensha: [...shensha] });
    for (const ss of shensha) {
      if (jiList.includes(ss)) jiShenshaSet.add(ss);
      else xiongShenshaSet.add(ss);
    }
  }

  const xingHaiResult = analyzeXingHai(chart);
  const xinghaiItems: string[] = [];
  const interactions: string[] = [];

  for (const item of xingHaiResult.items) {
    xinghaiItems.push(
      `${item.type}（${item.subtype}）：参与柱位${item.pillars.join('、')}，地支${item.dizhiList.join('、')}，${item.effect}。出处：${item.source}`
    );
  }

  const zhiList = pillars.map(p => p.data.zhi);
  for (let i = 0; i < zhiList.length; i++) {
    for (let j = i + 1; j < zhiList.length; j++) {
      if (CLASH_MAP[zhiList[i]] === zhiList[j]) {
        interactions.push(`${pillars[i].name}地支${zhiList[i]}与${pillars[j].name}地支${zhiList[j]}相冲，主变动波折。`);
      }
      if (DIZHI_HE[zhiList[i]] === zhiList[j]) {
        interactions.push(`${pillars[i].name}地支${zhiList[i]}与${pillars[j].name}地支${zhiList[j]}相合，主和谐有情。`);
      }
      if (DIZHI_HARM[zhiList[i]] === zhiList[j]) {
        interactions.push(`${pillars[i].name}地支${zhiList[i]}与${pillars[j].name}地支${zhiList[j]}相害，主暗中受损。`);
      }
    }
  }

  if (jiShenshaSet.has('天乙贵人') && jiShenshaSet.has('文昌')) {
    interactions.push('天乙贵人与文昌同现，主聪明好学，有贵人扶持学业。');
  }
  if (xiongShenshaSet.has('羊刃') || xiongShenshaSet.has('阳刃')) {
    interactions.push('原局有羊刃，性刚果断，须防刑伤血光。');
  }
  if (xiongShenshaSet.has('空亡')) {
    interactions.push('原局有空亡，凡事宜踏实，防虚浮不实。');
  }

  const jiCount = jiShenshaSet.size;
  const xiongCount = xiongShenshaSet.size;
  let summary: string;
  if (jiCount > xiongCount && jiCount > 0) {
    summary = `原局神煞以吉神为主（${jiCount}吉${xiongCount}凶），整体命格偏向吉利，逢凶化吉之象。`;
  } else if (xiongCount > jiCount && xiongCount > 0) {
    summary = `原局神煞以凶煞偏多（${jiCount}吉${xiongCount}凶），须注意化解凶煞影响，行善积德可减其害。`;
  } else {
    summary = `原局神煞吉凶参半（${jiCount}吉${xiongCount}凶），运势起伏各有，需结合大运流年综合判断。`;
  }
  if (xingHaiResult.items.length > 0) {
    summary += `另检测到${xingHaiResult.items.length}项刑害冲克，需注意对应方面的影响。`;
  }

  return {
    pillarShensha,
    jiShensha: [...jiShenshaSet],
    xiongShensha: [...xiongShenshaSet],
    xinghaiItems,
    interactions,
    summary,
  };
}

// ============================================================
// 七、流年领域分析
// ============================================================

function analyzeLiunianDomains(
  liunianGanZhi: string,
  dayGan: string,
  xiElements: string[],
  jiElements: string[],
  chart: BaziChart,
): LiunianDomainAnalysis {
  const gan = liunianGanZhi[0];
  const zhi = liunianGanZhi[1];
  const yearGod = getTenGod(dayGan, gan);
  const yearGanEl = getElement(gan);
  const yearZhiEl = getElement(zhi);

  const isXi = xiElements.includes(yearGanEl) || xiElements.includes(yearZhiEl);
  const isJi = jiElements.includes(yearGanEl) || jiElements.includes(yearZhiEl);

  const domainMap: Record<string, { career: string; wealth: string; love: string; health: string }> = {
    '正官': {
      career: '事业运上升，利于升迁、考试、职称评定，有贵人提携。',
      wealth: '正财稳固，薪资收入有望提升，理财宜稳健保守。',
      love: '感情稳定，利于婚恋，女命正官为夫星，感情有进展。',
      health: '身体总体平稳，注意肝胆系统保养，勿过度劳累。',
    },
    '七杀': {
      career: '压力与挑战并存，若原局有制化则化权为贵，事业突破；无制则防小人是非。',
      wealth: '偏财机遇与风险并存，投资需格外谨慎，不宜冒进。',
      love: '感情波折较多，女命七杀为偏夫，须防感情纠纷。',
      health: '注意意外伤害、血光，肝胆及神经系统需保养。',
    },
    '正财': {
      career: '事业稳定发展，利于正当职业经营，薪资有增。',
      wealth: '正财运旺，收入稳定增长，利于储蓄理财。',
      love: '男命正财为妻，感情有缘分，已婚者夫妻和睦。',
      health: '脾胃系统需注意，饮食宜规律，勿暴饮暴食。',
    },
    '偏财': {
      career: '事业上可能有意外机遇，适合投资创业或副业发展。',
      wealth: '偏财运起，有意外之财，但来快去快，宜及时锁定利润。',
      love: '感情上可能有新的缘分，已婚者须防外遇桃花。',
      health: '注意心血管及呼吸系统，勿过度操劳。',
    },
    '正印': {
      career: '利于学业、考试、进修、证书获取，有长辈贵人提携。',
      wealth: '财运平稳，利于置业、购房等不动产投资。',
      love: '感情上有长辈关怀，利于相亲介绍，婚姻有长辈支持。',
      health: '身体有庇护之象，但注意头部及脾胃保养。',
    },
    '偏印': {
      career: '思维活跃，灵感涌现，利于研究、创作、玄学等领域。',
      wealth: '财运一般，偏门行业或有收获，正财则平淡。',
      love: '感情上较为孤僻内向，须主动沟通增进了解。',
      health: '注意精神压力大、失眠多梦，肝胆系统需调养。',
    },
    '食神': {
      career: '创造力旺盛，利于艺术、文化、餐饮、教育等行业发展。',
      wealth: '食神生财，财运亨通，投资经营多有收获。',
      love: '感情丰富，口福好，利于社交增进感情。',
      health: '身体状态良好，口福佳，但注意勿过度享乐致胖。',
    },
    '伤官': {
      career: '才华横溢但口舌是非多，宜收敛锋芒，适合自由职业或创意行业。',
      wealth: '伤官生财，有赚钱门路，但花销也大，宜量入为出。',
      love: '感情上求变心切，口舌争执多，须注意沟通方式。',
      health: '注意呼吸系统及口腔问题，情绪波动大需调节。',
    },
    '比肩': {
      career: '合作机会增多，但也有竞争，宜选志同道合者合作。',
      wealth: '财运一般，防因合作纠纷或朋友借贷破财。',
      love: '感情上有竞争者介入之象，须维护好感情关系。',
      health: '身体精力充沛，但注意过度运动受伤。',
    },
    '劫财': {
      career: '事业上防竞争激烈、同事暗算，宜低调行事。',
      wealth: '破财风险增大，防投资失误、借贷不还、意外开支。',
      love: '感情上须防第三者介入，已婚者注意维护婚姻。',
      health: '注意外伤、血光，四肢及肝胆系统需保养。',
    },
  };

  const domain = domainMap[yearGod] || {
    career: '事业运势平稳，无大起伏。',
    wealth: '财运平淡，量入为出即可。',
    love: '感情运势一般，顺其自然。',
    health: '健康状况平稳，注意日常保养。',
  };

  const careerParts = [domain.career];
  const wealthParts = [domain.wealth];
  const loveParts = [domain.love];
  const healthParts = [domain.health];

  if (isXi) {
    careerParts.push('因流年五行合喜用，整体运势加分。');
    wealthParts.push('财运因喜用神到位而提升。');
  } else if (isJi) {
    careerParts.push('因流年五行犯忌神，整体运势减分。');
    wealthParts.push('财运因忌神当令而有损。');
  }

  if (CLASH_MAP[zhi] === chart.day.zhi) {
    loveParts.push('流年冲日支（婚姻宫），感情或住所有变动之象。');
    healthParts.push('流年冲日支，注意身体健康，防意外。');
  }

  return {
    career: careerParts.join(''),
    wealth: wealthParts.join(''),
    love: loveParts.join(''),
    health: healthParts.join(''),
  };
}

// ============================================================
// 八、伏吟检测
// ============================================================

function detectFuyin(
  externalGan: string,
  externalZhi: string,
  chart: BaziChart,
): FuyinAnalysis {
  const externalGanZhi = externalGan + externalZhi;
  const pillars: { name: string; gan: string; zhi: string }[] = [
    { name: '年柱', gan: chart.year.gan, zhi: chart.year.zhi },
    { name: '月柱', gan: chart.month.gan, zhi: chart.month.zhi },
    { name: '日柱', gan: chart.day.gan, zhi: chart.day.zhi },
    { name: '时柱', gan: chart.hour.gan, zhi: chart.hour.zhi },
  ];

  const fuyinPillars: string[] = [];
  for (const pillar of pillars) {
    if (pillar.gan === externalGan && pillar.zhi === externalZhi) {
      fuyinPillars.push(pillar.name);
    }
  }

  const isFuyin = fuyinPillars.length > 0;
  let description = '';
  if (isFuyin) {
    description = `伏吟检测：${externalGanZhi}与原局${fuyinPillars.join('、')}干支相同。`;
    description += '伏吟主悲伤涕泣、重复之事，凡事多有反复拖延之象。';
    if (fuyinPillars.includes('日柱')) {
      description += '伏吟日柱，尤其注意自身健康及婚姻感情之反复。';
    }
    if (fuyinPillars.includes('年柱')) {
      description += '伏吟年柱，注意长辈健康及祖上之事。';
    }
    description += '《神峰通考》云："返吟伏吟，哭泣淋淋。不伤自己，也损他人。"宜守不宜进，修心养性为上。';
  } else {
    description = `${externalGanZhi}与原局无伏吟。`;
  }

  return { isFuyin, fuyinPillars, description };
}

// ============================================================
// 九、流年与大运交互分析
// ============================================================

function analyzeLiunianDayunInteraction(
  liunianGan: string,
  liunianZhi: string,
  dayunGan: string,
  dayunZhi: string,
): LiunianDayunInteraction {
  const lnGanEl = getElement(liunianGan);
  const lnZhiEl = getElement(liunianZhi);
  const dyGanEl = getElement(dayunGan);
  const dyZhiEl = getElement(dayunZhi);

  const parts: string[] = [];

  let ganRelation = '无明显关系';
  if (TIANGAN_HE[liunianGan] === dayunGan) {
    ganRelation = `${liunianGan}与${dayunGan}天干相合`;
    parts.push('天干相合，流年与大运气场融合，做事多有助力。');
  } else if (KE_MAP[lnGanEl] === dyGanEl) {
    ganRelation = `${liunianGan}克${dayunGan}（流年天干克大运天干）`;
    parts.push('流年克大运天干，多有阻力波折，需多努力方可突破。');
  } else if (KE_MAP[dyGanEl] === lnGanEl) {
    ganRelation = `${dayunGan}克${liunianGan}（大运天干克流年天干）`;
    parts.push('大运克流年天干，运势受压制，宜低调守成。');
  } else if (SHENG_MAP[lnGanEl] === dyGanEl) {
    ganRelation = `${liunianGan}生${dayunGan}（流年生大运）`;
    parts.push('流年生大运天干，有付出回报之象，但自身消耗亦大。');
  } else if (SHENG_MAP[dyGanEl] === lnGanEl) {
    ganRelation = `${dayunGan}生${liunianGan}（大运生流年）`;
    parts.push('大运生流年天干，运势得到助力，事半功倍。');
  } else if (liunianGan === dayunGan) {
    ganRelation = `${liunianGan}与${dayunGan}天干相同`;
    parts.push('天干相同，力量叠加，该五行所主之事尤为突出。');
  }

  let zhiRelation = '无明显关系';
  if (liunianZhi === dayunZhi) {
    zhiRelation = `${liunianZhi}与${dayunZhi}地支相同（伏吟）`;
    parts.push('地支相同为伏吟，凡事多有反复拖延之象。');
  } else if (CLASH_MAP[liunianZhi] === dayunZhi) {
    zhiRelation = `${liunianZhi}冲${dayunZhi}（地支相冲）`;
    parts.push('地支相冲，流年与大运气场冲突，变动频繁，需防意外。');
  } else if (DIZHI_HE[liunianZhi] === dayunZhi) {
    zhiRelation = `${liunianZhi}与${dayunZhi}地支相合`;
    parts.push('地支相合，流年与大运和谐，凡事顺遂。');
  } else if (DIZHI_HARM[liunianZhi] === dayunZhi) {
    zhiRelation = `${liunianZhi}害${dayunZhi}（地支相害）`;
    parts.push('地支相害，暗中受损，须防小人暗算。');
  }

  const hasClash = zhiRelation.includes('冲') || zhiRelation.includes('害') || ganRelation.includes('克');
  const hasHarmony = zhiRelation.includes('合') || ganRelation.includes('合') || ganRelation.includes('生大运') || ganRelation.includes('大运生');
  const isHarmonious = hasHarmony && !hasClash;

  // B2632：流年×大运天克地冲 → 反吟级警示（语义升级，冲/克分项文案保留）
  const isGanKe = ganRelation.includes('克');
  const isZhiChong = zhiRelation.includes('冲');
  const isTianKeDiChong = isGanKe && isZhiChong;
  const fanyinNote = isTianKeDiChong
    ? `流年与大运天克地冲（反吟）：《神峰通考》云"返吟伏吟，哭泣淋淋。不伤自己，也损他人"——流年干支与大运干支互换冲击，此年内外交攻，变动剧烈，防事业感情重大波折`
    : '';

  let combinedEffect: string;
  if (isHarmonious) {
    combinedEffect = '流年与大运整体和谐，气场顺畅，此年宜积极进取，把握机遇。';
  } else if (hasClash && hasHarmony) {
    combinedEffect = '流年与大运喜忧参半，有合有冲，需具体分析所涉事项灵活应对。';
  } else if (hasClash) {
    combinedEffect = '流年与大运气场冲突，此年宜守不宜攻，韬光养晦为上策。';
  } else {
    combinedEffect = '流年与大运关系平淡，顺势而为即可，无大起大落。';
  }

  return {
    ganRelation,
    zhiRelation,
    combinedEffect: combinedEffect + ' ' + parts.join(''),
    isHarmonious,
    isTianKeDiChong,
    fanyinNote,
  };
}

// ============================================================
// 十、增强逐年流年分析
// ============================================================

function enhanceYearlyOverview(
  dayunDetail: DayunDetail,
  dayunGan: string,
  dayunZhi: string,
  chart: BaziChart,
  scoring: BaziScoring,
): YearlyOverviewEnhanced[] {
  const xiElements = scoring.xiElements;
  const jiElements = scoring.jiElements;

  return dayunDetail.yearlyOverview.map((yearItem) => {
    const lnGan = yearItem.liunianGanZhi[0];
    const lnZhi = yearItem.liunianGanZhi[1];

    const domainAnalysis = analyzeLiunianDomains(
      yearItem.liunianGanZhi, chart.day.gan, xiElements, jiElements, chart
    );

    const dayunInteraction = analyzeLiunianDayunInteraction(
      lnGan, lnZhi, dayunGan, dayunZhi
    );

    const yearGod = getTenGod(chart.day.gan, lnGan);
    const citations = findClassicalCitations([yearGod]);
    if (dayunInteraction.zhiRelation.includes('冲')) {
      citations.push(...findClassicalCitations(['太岁']));
    }
    if (dayunInteraction.zhiRelation.includes('伏吟')) {
      citations.push(...findClassicalCitations(['伏吟']));
    }
    // B2632：流年×大运天克地冲（反吟级）→ 补《神峰通考》返吟伏吟引文（text 去重）
    if (dayunInteraction.isTianKeDiChong && !citations.some((c) => c.text.includes('返吟伏吟'))) {
      citations.push(...findClassicalCitations(['反吟']));
    }

    const fuyinAnalysis = detectFuyin(lnGan, lnZhi, chart);

    // B2628 流年反吟（天克地冲）：流年天干与日干互克 + 流年支冲日支 → 反吟注记（口径与大运层 detectFanyin 同）
    const lnGanElF = getElement(lnGan);
    const dayGanElF = getElement(chart.day.gan);
    const isTianKeF =
      !!lnGanElF &&
      !!dayGanElF &&
      lnGanElF !== dayGanElF &&
      (KE_MAP[lnGanElF] === dayGanElF || KE_MAP[dayGanElF] === lnGanElF);
    const isDiChongF = CLASH_MAP[lnZhi] === chart.day.zhi;
    const isFanyin = isTianKeF && isDiChongF;
    // B2636 流年对年/月/时柱天克地冲展开（B2628 差距②）——《渊海子平》「冲破提纲，多亏父母」「提纲有用，最怕刑冲」
    // 单源复用 liunianPillarFanyinHits（前端 DayunLiunianDetail 同源）
    const pillarHits = liunianPillarFanyinHits(lnGan, lnZhi, chart);
    const fanyinAnalysis: LiunianFanyinAnalysis = {
      isFanyin,
      keDirection: !isFanyin
        ? null
        : KE_MAP[lnGanElF!] === dayGanElF
          ? "流年克日干"
          : "日干克流年",
      description: isFanyin
        ? `反吟（天克地冲）：${lnGan}(${lnGanElF})与日干${chart.day.gan}(${dayGanElF})天干相克，${lnZhi}冲日支${chart.day.zhi}——返吟伏吟，哭泣淋淋；此年多波折起伏，事业感情易生变故，防口舌是非（神峰通考）`
        : "",
      pillarHits,
    };
    // B2636：年/月/时柱命中注记（与日柱反吟独立成语义层）
    if (pillarHits.length > 0) {
      const tigangHit = pillarHits.find((h) => h.pillar === "月柱");
      const parts = pillarHits.map(
        (h) => `${h.pillar}（流年${lnGan}${lnZhi}，${h.keDirection}${h.pillar === "月柱" ? "，冲破提纲" : ""}）`,
      );
      fanyinAnalysis.description = isFanyin
        ? fanyinAnalysis.description
        : `流年天克地冲${parts.join("、")}——返吟伏吟，哭泣淋淋${tigangHit ? "；提纲有用最怕刑冲，冲破提纲多亏父母，防根基动摇与长辈亲缘之变（渊海子平）" : "；防六亲宫位波动（渊海子平）"}`;
      if (!citations.some((c) => c.text.includes("返吟伏吟"))) {
        citations.push(...findClassicalCitations(["反吟"]));
      }
      if (tigangHit && !citations.some((c) => c.text.includes("提纲"))) {
        citations.push(...findClassicalCitations(["提纲"]));
      }
    }
    if (isFanyin && !citations.some((c) => c.text.includes("返吟伏吟"))) {
      citations.push(...findClassicalCitations(["反吟"]));
    }

    return {
      age: yearItem.age,
      year: yearItem.year,
      liunianGanZhi: yearItem.liunianGanZhi,
      score: yearItem.score,
      summary: yearItem.summary,
      domainAnalysis,
      dayunInteraction,
      classicalCitations: citations,
      fuyinAnalysis,
      fanyinAnalysis,
    };
  });
}

// ============================================================
// 十一、主函数：生成完整大运流年推算报告
// ============================================================

/**
 * 生成完整的八字大运流年推算报告
 *
 * 包含8个分析层次：
 * 1. 本命格局分析  2. 十神分布  3. 神煞冲克
 * 4. 大运十年总势  5. 逐年流年分析  6. 古籍引用
 * 7. 反吟/伏吟检测  8. 流年与大运交互
 */
export function generateFullDayunReport(
  baziChart: BaziChart,
  baziScoring: BaziScoring,
): BaziDayunFullReport {
  // 1. 本命格局分析
  const natalAnalysis = analyzeNatalPattern(baziChart, baziScoring);

  // 2. 十神分布分析
  const shishenDistribution = analyzeNatalShishenDistribution(baziChart);

  // 3. 神煞冲克分析
  const natalShensha = analyzeNatalShenshaConflicts(baziChart);

  // 4-8. 大运详批（含逐年流年增强分析）
  const dayunDetails = generateDayunDetails(baziChart, baziScoring);
  const enhancedDayunDetails: DayunDetailEnhanced[] = dayunDetails.map((detail) => {
    const dayunGan = detail.dayunGanZhi[0];
    const dayunZhi = detail.dayunGanZhi[1];

    // 7. 大运伏吟检测
    const fuyinAnalysis = detectFuyin(dayunGan, dayunZhi, baziChart);

    // 6. 大运古籍引用
    const citationKeywords: string[] = [detail.dayunShishen];
    if (detail.yongshenMatch === '喜') citationKeywords.push('大运喜用');
    else if (detail.yongshenMatch === '忌') citationKeywords.push('大运忌神');
    if (detail.fanyinAnalysis) citationKeywords.push('反吟');
    if (fuyinAnalysis.isFuyin) citationKeywords.push('伏吟');
    // B1596：盖头说古籍引用联动（凶/吉才推，平运不推）
    if (detail.gaotouAnalysis && detail.gaotouAnalysis.verdict !== '平') citationKeywords.push('盖头');
    const classicalCitations = findClassicalCitations(citationKeywords);

    // 5+8. 增强逐年分析（含领域分析、大运交互、古籍引用、伏吟检测）
    const enhancedYearly = enhanceYearlyOverview(
      detail, dayunGan, dayunZhi, baziChart, baziScoring
    );

    return {
      ...detail,
      fuyinAnalysis,
      classicalCitations,
      enhancedYearly,
    };
  });

  // 全局古籍引用汇总
  const allCitations: ClassicalCitation[] = [];
  const seenCitations = new Set<string>();
  const addCitations = (citations: ClassicalCitation[]) => {
    for (const c of citations) {
      const key = c.source + c.text;
      if (!seenCitations.has(key)) {
        seenCitations.add(key);
        allCitations.push(c);
      }
    }
  };
  addCitations(natalAnalysis.classicalCitations);
  for (const dy of enhancedDayunDetails) {
    addCitations(dy.classicalCitations);
    for (const yr of dy.enhancedYearly) {
      addCitations(yr.classicalCitations);
    }
  }

  // 综合总评
  const overallParts: string[] = [];
  overallParts.push(
    `${natalAnalysis.dayMaster}（${natalAnalysis.dayMasterElement}）日主，` +
    `${natalAnalysis.dayMasterStrength}之命，格局为${natalAnalysis.gejuName}。`
  );
  overallParts.push(
    `正用神${natalAnalysis.primaryYongShen}，忌神${natalAnalysis.jiElements.join('、')}。`
  );

  const goodDayun = enhancedDayunDetails.filter(d => d.yongshenMatch === '喜');
  const badDayun = enhancedDayunDetails.filter(d => d.yongshenMatch === '忌');
  if (goodDayun.length > 0) {
    overallParts.push(
      `大运中喜用运共${goodDayun.length}步（${goodDayun.map(d => d.dayunGanZhi).join('、')}），运势顺遂。`
    );
  }
  if (badDayun.length > 0) {
    overallParts.push(
      `大运中忌神运共${badDayun.length}步（${badDayun.map(d => d.dayunGanZhi).join('、')}），需谨慎应对。`
    );
  }

  const fanyinCount = enhancedDayunDetails.filter(d => d.fanyinAnalysis).length;
  const fuyinCount = enhancedDayunDetails.filter(d => d.fuyinAnalysis.isFuyin).length;
  if (fanyinCount > 0 || fuyinCount > 0) {
    overallParts.push(
      `大运中检测到反吟${fanyinCount}步、伏吟${fuyinCount}步，对应时期需格外谨慎，防变动波折。`
    );
  }
  // B1596：盖头说汇总（神峰通考）——盖头伤药凶运步数统计
  const gaotouFierce = enhancedDayunDetails.filter(d => d.gaotouAnalysis?.verdict === '凶');
  if (gaotouFierce.length > 0) {
    overallParts.push(
      `大运中盖头伤药之运共${gaotouFierce.length}步（${gaotouFierce.map(d => d.dayunGanZhi).join('、')}），据神峰通考盖头说，运干盖头则药神被伤，需防原局所喜被制。`
    );
  }

  overallParts.push(
    `《滴天髓》云："能知衰旺之真机，其于三命之奥，思过半矣。"此命${natalAnalysis.yongshenReasoning}`
  );

  // B2628 流年反吟汇总（全部大运×流年层扫描，供前端汇总行/审计锁消费）
  const liunianFanyinSummary: BaziDayunFullReport["liunianFanyinSummary"] = {
    total: 0,
    years: [],
    pillarHitTotal: 0, // B2636
    pillarYears: [],
  };
  for (const d of enhancedDayunDetails) {
    for (const y of d.enhancedYearly) {
      if (y.fanyinAnalysis.isFanyin && y.fanyinAnalysis.keDirection) {
        liunianFanyinSummary.total++;
        liunianFanyinSummary.years.push({
          year: y.year, ganZhi: y.liunianGanZhi,
          keDirection: y.fanyinAnalysis.keDirection, dayunGanZhi: d.dayunGanZhi,
        });
      }
      // B2636：年/月/时柱天克地冲命中扫描
      const ph = y.fanyinAnalysis.pillarHits;
      if (ph.length > 0) {
        liunianFanyinSummary.pillarHitTotal += ph.length;
        liunianFanyinSummary.pillarYears.push({
          year: y.year, ganZhi: y.liunianGanZhi,
          hits: ph.map(h => ({ pillar: h.pillar, keDirection: h.keDirection, isTiGang: h.isTiGang })),
        });
      }
    }
  }
  if (liunianFanyinSummary.total > 0) {
    overallParts.push(
      `流年中天克地冲（反吟）共${liunianFanyinSummary.total}年（${liunianFanyinSummary.years.map(y => `${y.year}${y.ganZhi}`).join('、')}），返吟主哭泣淋淋，对应流年防变动波折。`
    );
  }
  // B2636：年/月/时柱命中统计句（提纲单独点名）
  if (liunianFanyinSummary.pillarHitTotal > 0) {
    const tigangYears = liunianFanyinSummary.pillarYears
      .filter(y => y.hits.some(h => h.pillar === '月柱'))
      .map(y => `${y.year}${y.ganZhi}`);
    const pyList = liunianFanyinSummary.pillarYears
      .map(y => `${y.year}${y.ganZhi}(${y.hits.map(h => h.pillar).join('/')})`)
      .join('、');
    overallParts.push(
      `流年对年/月/时柱天克地冲共${liunianFanyinSummary.pillarHitTotal}柱次（${pyList}），冲破提纲多亏父母、提纲有用最怕刑冲（渊海子平），对应宫位六亲防波动。`
      + (tigangYears.length > 0 ? `其中冲提纲${tigangYears.length}年（${tigangYears.join('、')}），尤防根基动摇。` : '')
    );
  }

  return {
    natalAnalysis,
    shishenDistribution,
    natalShensha,
    dayunDetails: enhancedDayunDetails,
    classicalCitations: allCitations,
    overallAssessment: overallParts.join(''),
    liunianFanyinSummary,
  };
}
