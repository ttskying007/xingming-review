/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 神峰通考·病药说 (BingYao Analysis Engine)
 *
 * 张楠独创的病药论命法：
 * - "病"：八字中过旺之五行，旺而无制则为病
 * - "药"：克制病之五行，有病有药反为贵命
 * - "有病方为贵，无伤不是奇；格中如去病，财禄两相随"
 *
 * 与格局法互补：格局论成格与否，病药论五行偏颇与救济。
 * 雕枯旺弱损益长生八法为病药说之具体运用。
 *
 * 参考：《神峰通考》张楠撰，病药说类编
 */

import { FIVE_ELEMENTS } from './ganzhi.ts';
import type { BaziChart, PillarData } from './bazi_engine.ts';
import { ZHI_CANG_GAN } from './bazi_engine.ts';

// ═══════════════════════════════════════════
// 类型声明
// ═══════════════════════════════════════════

export interface BingYaoResult {
  /** 病：八字中最旺的五行（过旺为病） */
  bing: {
    element: string;       // 病的五行
    strength: number;      // 病的力量（0-100）
    location: string;      // 病在哪个柱
    description: string;   // 病的描述
  };
  /** 药：克制病的五行 */
  yao: {
    element: string;       // 药的五行
    strength: number;      // 药的力量（0-100）
    location: string;      // 药在哪个柱（原局/大运/流年）
    description: string;
  };
  /** 是否有药 */
  hasYao: boolean;
  /** 药在原局中 */
  yaoInNatal: boolean;
  /** 药在大运中 */
  yaoInDayun: boolean;
  /** 雕枯旺弱损益长生八法 */
  eightMethods: EightMethod[];
  /** 综合分析 */
  analysis: string;
  /** 病药匹配度 0-100 */
  score: number;
}

export interface EightMethod {
  method: string;
  application: string;
  effect: string;
}

// ═══════════════════════════════════════════
// 五行生克关系
// ═══════════════════════════════════════════

const KE_MAP: Record<string, string> = {
  '金': '木', '木': '土', '土': '水', '水': '火', '火': '金',
};

const SHENG_MAP: Record<string, string> = {
  '金': '水', '水': '木', '木': '火', '火': '土', '土': '金',
};

/** 克我者（药的候选） */
function elementThatOvercomesMe(me: string): string {
  for (const k of Object.keys(KE_MAP)) {
    if (KE_MAP[k] === me) return k;
  }
  return '';
}

/** 我生者（泄病的候选） */
function elementIGenerate(me: string): string {
  return SHENG_MAP[me] || '';
}

/** 生我者（助病的因素） */
function elementThatGeneratesMe(me: string): string {
  for (const k of Object.keys(SHENG_MAP)) {
    if (SHENG_MAP[k] === me) return k;
  }
  return '';
}

// ═══════════════════════════════════════════
// 五行力量统计
// ═══════════════════════════════════════════

interface ElementStrength {
  element: string;
  strength: number;
  locations: string[];
  details: string[];
}

/**
 * 统计四柱中各五行的力量
 * 天干本气：10分  地支本气：8分  地支中气：4分  地支余气：2分
 * 月令加倍：月支本气额外+5分
 */
function calcElementStrengths(chart: BaziChart): Record<string, ElementStrength> {
  const elements: Record<string, ElementStrength> = {
    '金': { element: '金', strength: 0, locations: [], details: [] },
    '木': { element: '木', strength: 0, locations: [], details: [] },
    '水': { element: '水', strength: 0, locations: [], details: [] },
    '火': { element: '火', strength: 0, locations: [], details: [] },
    '土': { element: '土', strength: 0, locations: [], details: [] },
  };

  const pillars: { name: string; data: PillarData }[] = [
    { name: '年柱', data: chart.year },
    { name: '月柱', data: chart.month },
    { name: '日柱', data: chart.day },
    { name: '时柱', data: chart.hour },
  ];

  for (const { name, data } of pillars) {
    // 天干
    const ganElem = FIVE_ELEMENTS[data.gan as keyof typeof FIVE_ELEMENTS];
    if (ganElem && elements[ganElem]) {
      elements[ganElem].strength += 10;
      elements[ganElem].locations.push(`${name}天干${data.gan}(${ganElem})`);
      elements[ganElem].details.push(`${name}${data.gan}透干+10`);
    }

    // 地支藏干
    const zhi = data.zhi;
    const cangGan = ZHI_CANG_GAN[zhi] || [zhi];
    // B3976：权重表按藏干个数构造，长度天然一致 —— 缺项即不变式失效，直接报错（不再兜 1 分）
    const weights = cangGan.length === 1 ? [8] : cangGan.length === 2 ? [6, 3] : [5, 2, 1];
    if (weights.length !== cangGan.length) {
      throw new Error(`藏干权重表长度不符：藏干 ${cangGan.length} 个，权重 ${weights.length} 项（${name}${zhi}）`);
    }
    for (let i = 0; i < cangGan.length; i++) {
      const cg = cangGan[i];
      const cgElem = FIVE_ELEMENTS[cg as keyof typeof FIVE_ELEMENTS];
      if (cgElem && elements[cgElem]) {
        const w = weights[i];
        // 月令加倍
        const bonus = (name === '月柱' && i === 0) ? 5 : 0;
        elements[cgElem].strength += w + bonus;
        elements[cgElem].locations.push(`${name}地支${zhi}藏${cg}(${cgElem})`);
        elements[cgElem].details.push(`${name}${zhi}藏${cg}+${w}${bonus ? '+月令5' : ''}`);
      }
    }
  }

  return elements;
}

// ═══════════════════════════════════════════
// 找病：最旺五行为病
// ═══════════════════════════════════════════

function findBing(elements: Record<string, ElementStrength>): ElementStrength {
  let maxElem: ElementStrength | null = null;
  for (const es of Object.values(elements)) {
    if (!maxElem || es.strength > maxElem.strength) {
      maxElem = es;
    }
  }
  return maxElem || elements['土'];
}

// ═══════════════════════════════════════════
// 找药：克病之五行
// ═══════════════════════════════════════════

interface YaoResult {
  element: string;
  strength: number;
  location: string;
  inNatal: boolean;
  inDayun: boolean;
}

function findYao(
  bingElem: string,
  elements: Record<string, ElementStrength>,
  chart: BaziChart,
): YaoResult {
  // 首选：克病之五行
  const keElem = elementThatOvercomesMe(bingElem);
  // 次选：泄病之五行
  const xieElem = elementIGenerate(bingElem);

  let yaoElem = keElem;
  let yaoStrength = elements[keElem]?.strength || 0;
  let yaoLocation = '';
  let inNatal = false;
  let inDayun = false;

  // 在原局中找克病五行
  if (yaoStrength > 0) {
    inNatal = true;
    yaoLocation = elements[keElem].locations.join('、');
  }

  // 若原局无药，看泄病五行——B2744 校验：泄神不得反克日主
  // （神峰通考病药说：药以去病而益于日主为义——探源 L543 纯土例喜木医，
  //   泄土之金若克水日干则助虐非药：如 癸日土病 泄土生金、金生水虽通关，
  //   但金直接克日主同类木? 保守口径：泄神若恰克日主（如土病泄金、金克木日? ）
  //   ——精确定义：KE_MAP[xieElem] === dayElement 时该泄神克日主，弃用记无药）
  if (!inNatal && xieElem && (elements[xieElem]?.strength || 0) > 0) {
    const dayElem = FIVE_ELEMENTS[chart.day.gan as keyof typeof FIVE_ELEMENTS];
    if (KE_MAP[xieElem] !== dayElem) {
      yaoElem = xieElem;
      yaoStrength = elements[xieElem].strength;
      inNatal = true;
      yaoLocation = elements[xieElem].locations.join('、');
    }
  }

  // 若原局仍无药，检查大运是否带来药
  if (!inNatal && chart.majorLucks && chart.majorLucks.length > 0) {
    for (const luck of chart.majorLucks) {
      const gz = luck.ganzhi;
      if (gz.length >= 2) {
        const luckGanElem = FIVE_ELEMENTS[gz[0] as keyof typeof FIVE_ELEMENTS];
        const luckZhiElem = FIVE_ELEMENTS[gz[1] as keyof typeof FIVE_ELEMENTS];
        if (luckGanElem === keElem || luckZhiElem === keElem) {
          inDayun = true;
          yaoElem = keElem;
          yaoStrength = 6;
          yaoLocation = `大运${gz}(${luck.age}岁起)`;
          break;
        }
      }
    }
    // 大运也无克病，看泄病
    if (!inDayun) {
      for (const luck of chart.majorLucks) {
        const gz = luck.ganzhi;
        if (gz.length >= 2) {
          const luckGanElem = FIVE_ELEMENTS[gz[0] as keyof typeof FIVE_ELEMENTS];
          const luckZhiElem = FIVE_ELEMENTS[gz[1] as keyof typeof FIVE_ELEMENTS];
          if (luckGanElem === xieElem || luckZhiElem === xieElem) {
            inDayun = true;
            yaoElem = xieElem || keElem;
            yaoStrength = 4;
            yaoLocation = `大运${gz}(${luck.age}岁起)泄病`;
            break;
          }
        }
      }
    }
  }

  return {
    element: yaoElem,
    strength: yaoStrength,
    location: yaoLocation || '原局及大运均未见',
    inNatal,
    inDayun,
  };
}

// ═══════════════════════════════════════════
// 雕枯旺弱损益长生八法
// ═══════════════════════════════════════════

const EIGHT_METHODS_DATA: { method: string; condition: (bingStr: number, yaoStr: number) => boolean; application: string; effect: string }[] = [
  {
    method: '雕',
    condition: (b, y) => b > 30 && y > 0 && y < b * 0.3,
    application: '病旺药微，如雕刻未成器，需大运流年补药力',
    effect: '早年坎坷，待运而发',
  },
  {
    method: '枯',
    condition: (b, y) => b > 40 && y === 0,
    application: '病旺无药，如枯木无泉，难有生机',
    effect: '一生多蹇，需岁运救济',
  },
  {
    method: '旺',
    condition: (b, y) => b > 35 && y > 0 && y >= b * 0.5,
    application: '病旺药亦旺，如猛将遇良医，药到病除',
    effect: '大富大贵，有病方为贵',
  },
  {
    method: '弱',
    condition: (b, _y) => b < 15,
    application: '病弱无大患，五行相对均衡',
    effect: '平稳之命，无大起落',
  },
  {
    method: '损',
    condition: (b, y) => b > 30 && y > 0 && y >= b * 0.3 && y < b * 0.5,
    application: '病中药力不足，损益参半',
    effect: '中等之命，有得有失',
  },
  {
    method: '益',
    condition: (b, y) => b > 20 && y > 0 && y >= b * 0.5 && y <= b,
    application: '病药相当，益寿延年',
    effect: '中上之命，事业有成',
  },
  {
    method: '长生',
    condition: (b, y) => b > 20 && y > 0 && y >= b,
    application: '药力充沛，如长生之木，生生不息',
    effect: '上等之命，一生顺遂',
  },
  {
    method: '通变',
    condition: (_b, _y) => true, // 兜底
    application: '病药关系复杂，需通变论之',
    effect: '需结合格局大运综合论断',
  },
];

function calcEightMethods(bingStr: number, yaoStr: number): EightMethod[] {
  const matched: EightMethod[] = [];
  for (const m of EIGHT_METHODS_DATA) {
    if (m.condition(bingStr, yaoStr)) {
      matched.push({ method: m.method, application: m.application, effect: m.effect });
    }
  }
  return matched.length > 0 ? matched : [
    { method: '通变', application: '病药关系需通变论之', effect: '需结合全局分析' },
  ];
}

// ═══════════════════════════════════════════
// 病药描述生成
// ═══════════════════════════════════════════

const BING_DESCRIPTIONS: Record<string, string> = {
  '金': '金气过旺为病，主刚愎自用、刑伤克害、肺疾之忧',
  '木': '木气过旺为病，主固执倔强、肝胆之疾、克土损财',
  '水': '水气过旺为病，主漂泊不定、肾疾之忧、克火损官',
  '火': '火气过旺为病，主急躁暴烈、心脏之疾、克金损财',
  '土': '土气过旺为病，主愚钝固执、脾胃之疾、克水损智',
};

const YAO_DESCRIPTIONS: Record<string, string> = {
  '金': '金为药，可克木之病，裁剪成器',
  '木': '木为药，可疏土之病，疏通壅塞',
  '水': '水为药，可制火之病，既济调候',
  '火': '火为药，可炼金之病，熔炼成材',
  '土': '土为药，可制水之病，堤防有度',
};

// ═══════════════════════════════════════════
// 综合分析生成
// ═══════════════════════════════════════════

function buildAnalysis(
  bing: ElementStrength,
  yao: YaoResult,
  methods: EightMethod[],
): string {
  const parts: string[] = [];

  parts.push(`【病药说】此命${bing.element}气最旺（${bing.strength}分），以${bing.element}为病。`);

  // B2744：神峰通考病药三层判语（语证 mingli_tanyuan.txt L543——
  // 「病重而得药大富大贵之人也，病轻而得药略富略贵之人也，无病而无药不富不贵之人也」）
  const heavy = bing.strength > 40;
  const mild = bing.strength > 15 && bing.strength <= 40;
  if (yao.inNatal) {
    parts.push(`原局有${yao.element}为药（${yao.strength}分），药在${yao.location}。`);
    if (heavy) {
      parts.push('病重而得药，大富大贵之人也；"有病方为贵，无伤不是奇"。');
    } else if (mild) {
      parts.push('病轻而得药，略富略贵之人也；"有病方为贵，无伤不是奇"。');
    } else {
      parts.push('五行均衡无重病而原局有救济之神，命局平和，"有病方为贵，无伤不是奇"之反证。');
    }
  } else if (yao.inDayun) {
    parts.push(`原局无药，然大运${yao.location}带来${yao.element}药。`);
    parts.push(heavy ? '病重而运至药来，中年后发富发贵。' : '运至药来，中年后渐入佳境。');
  } else {
    parts.push(`原局及大运均未见${yao.element}药，病无药治。`);
    parts.push(heavy ? '"格中无去病，财禄两难随"，重病无药，一生多蹇。' : '"格中无去病，财禄两难随"，一生多蹇。');
  }

  if (methods.length > 0) {
    const mainMethod = methods[0];
    parts.push(`八法属"${mainMethod.method}"：${mainMethod.application}，${mainMethod.effect}。`);
  }

  return parts.join('');
}

// ═══════════════════════════════════════════
// 病药评分计算
// ═══════════════════════════════════════════

function calcBingYaoScore(
  bingStr: number,
  yaoStr: number,
  inNatal: boolean,
  inDayun: boolean,
): number {
  let score = 50; // 基准分

  if (bingStr <= 15) {
    // 无明显病症，五行相对均衡
    score = 65;
  } else if (inNatal) {
    // 有病有药
    const ratio = yaoStr / Math.max(bingStr, 1);
    if (ratio >= 0.8) score = 90; // 药力充沛
    else if (ratio >= 0.5) score = 80; // 病药相当
    else if (ratio >= 0.3) score = 70; // 药力不足
    else score = 60; // 药力微弱
  } else if (inDayun) {
    // 大运有药
    score = 65;
  } else {
    // 无药
    if (bingStr > 40) score = 35; // 重病无药
    else if (bingStr > 25) score = 45; // 中病无药
    else score = 55; // 轻病无药
  }

  return Math.max(0, Math.min(100, score));
}

/** B2745：从格病药旁路结果（诚实注记：从格不立病药，顺其旺势） */
function buildCongGeResult(chart: BaziChart, geJuName: string): BingYaoResult {
  const elements = calcElementStrengths(chart);
  const sorted = Object.values(elements).sort((a, b) => b.strength - a.strength);
  const strongest = sorted[0];
  const weakest = sorted[sorted.length - 1];
  // 从格顺势之神：从强/从旺顺势（旺神为用），从弱弃势（弱极从财官）
  const desc = geJuName === '从弱格'
    ? `此命${geJuName}（日主无根无帮，弃命从势）——从格不立病药：局中${strongest.element}旺为所从之势而非「病」，顺之则吉逆之则凶。`
    : `此命${geJuName}（日主旺极顺势）——从格不立病药：局中${strongest.element}旺极即「势」，顺其旺势为用，不可克治（克之犯旺）。`;
  return {
    bing: {
      element: strongest.element,
      strength: strongest.strength,
      location: strongest.locations.slice(0, 3).join('、'),
      description: `从格不以此旺神为病——${strongest.element}为${geJuName}所从之势`,
    },
    yao: {
      element: '',
      strength: 0,
      location: '从格无药（不治病）',
      description: '从格以顺其旺势为用，无治病之药可立',
    },
    hasYao: false,
    yaoInNatal: false,
    yaoInDayun: false,
    eightMethods: [
      { method: '通变', application: '从格病药法不适用（顺其旺势为用）', effect: `以${geJuName}论命，行运喜顺从之神、忌克犯旺势` },
    ],
    analysis: `【病药说·从格旁路】${desc}神峰通考病药说以「有病方为贵」论偏枯之救，从格之势非病，强立药医反乖从义（红线 4：方法论边界诚实标注）。最弱之${weakest.element}虽孤，从格不以孤为病。`,
    score: 75, // 从格本身为贵格（bazi_scoring L1655 +12 同源），病药评分取中性偏上
  };
}

// ═══════════════════════════════════════════
// 主分析函数
// ═══════════════════════════════════════════

/**
 * 分析八字病药说
 * @param chart 八字排盘数据（BaziChart）
 * @returns BingYaoResult 病药分析结果
 *
 * 算法步骤：
 * 1. 统计四柱五行力量
 * 2. 找出最旺五行为"病"
 * 3. 在四柱中找克制病的五行为"药"
 * 4. 如果原局无药，看大运流年是否带来药
 * 5. "有病方为贵，无伤不是奇"——有病有药反而是好命
 */
export function analyzeBingYao(chart: BaziChart, scoring?: { geJuName?: string }): BingYaoResult {
  // B2745：从格前置旁路——神峰病药法不适用从格（从强/从弱/从旺以顺其旺势为用，
  // 局中旺神即「势」非「病」，强立病药反乖从义；bazi_scoring.geJuName 单源判定）
  const geJuName = scoring?.geJuName || '';
  const isCongGe = geJuName === '从强格' || geJuName === '从弱格' || geJuName === '从旺格';
  if (isCongGe) {
    return buildCongGeResult(chart, geJuName);
  }
  // 1. 统计五行力量
  const elements = calcElementStrengths(chart);

  // 2. 找病（最旺五行）
  const bingElem = findBing(elements);
  const bingElement = bingElem.element;
  const bingStrength = bingElem.strength;
  const bingLocation = bingElem.locations.slice(0, 3).join('、');
  const bingDescription = BING_DESCRIPTIONS[bingElement] || `${bingElement}气过旺为病`;

  // 3. 找药（克病之五行）
  const yaoResult = findYao(bingElement, elements, chart);
  const yaoDescription = yaoResult.element
    ? (YAO_DESCRIPTIONS[yaoResult.element] || `${yaoResult.element}为药`)
    : '无药可治';

  // 4. 八法判定
  const eightMethods = calcEightMethods(bingStrength, yaoResult.strength);

  // 5. 综合分析
  const analysis = buildAnalysis(bingElem, yaoResult, eightMethods);

  // 6. 评分
  const score = calcBingYaoScore(bingStrength, yaoResult.strength, yaoResult.inNatal, yaoResult.inDayun);

  return {
    bing: {
      element: bingElement,
      strength: bingStrength,
      location: bingLocation,
      description: bingDescription,
    },
    yao: {
      element: yaoResult.element,
      strength: yaoResult.strength,
      location: yaoResult.location,
      description: yaoDescription,
    },
    hasYao: yaoResult.inNatal || yaoResult.inDayun,
    yaoInNatal: yaoResult.inNatal,
    yaoInDayun: yaoResult.inDayun,
    eightMethods,
    analysis,
    score,
  };
}
