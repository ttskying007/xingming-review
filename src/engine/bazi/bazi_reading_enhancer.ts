/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 八字断语命盘特异性增强引擎 (Bazi Reading Context Enhancer)
 *
 * 在保持原有断语库接口不变的前提下，根据命盘上下文（用神、日干、月令、格局）
 * 对断语进行特异性修饰，使同样的断语条件在不同命盘中输出差异化文本。
 *
 * 三大增强维度：
 *   1. enhanceReadingWithChartContext — 断语修饰（用神/日干/月令/格局）
 *   2. generatePatternDetailedAnalysis — 格局深度解读
 *   3. analyzeTenGodChain — 十神关系链分析
 */

import {
  type BaziChart,
  getTenGod,
  ZHI_CANG_GAN,
} from './bazi_engine.ts';
import type { BaziScoring } from './bazi_scoring.ts';
import type { BaziReading } from './bazi_readings.ts';
import type { DetectedBaziPattern } from './bazi_patterns.ts';
import { getElement } from './bazi_wuxing_utils.ts';
import { analyzeYongShen } from './bazi_yongshen.ts';

// ═══════════════════════════════════════════
// 辅助数据表
// ═══════════════════════════════════════════

/** 日干特性简表（用于断语中性格修饰） */
const DAYSTEM_TRAIT: Record<string, { element: string; trait: string; strength: string }> = {
  '甲': { element: '木', trait: '刚直仁义', strength: '如参天大树，栋梁之材' },
  '乙': { element: '木', trait: '柔韧灵秀', strength: '如花草藤蔓，以柔克刚' },
  '丙': { element: '火', trait: '热情光明', strength: '如太阳普照，温暖万物' },
  '丁': { element: '火', trait: '温文睿智', strength: '如灯烛之光，内敛深邃' },
  '戊': { element: '土', trait: '厚重诚信', strength: '如大地山川，承载万物' },
  '己': { element: '土', trait: '温润谦逊', strength: '如田园沃土，滋养有功' },
  '庚': { element: '金', trait: '刚毅果决', strength: '如刀剑之锋，削铁如泥' },
  '辛': { element: '金', trait: '精致优雅', strength: '如珠玉首饰，温润内涵' },
  '壬': { element: '水', trait: '聪慧豁达', strength: '如江河大海，包容百川' },
  '癸': { element: '水', trait: '灵巧内敛', strength: '如雨露甘霖，润物无声' },
};

/** 月令旺衰对十神力量的影响描述 */
const MONTH_SHISHEN_STRENGTH: Record<string, string> = {
  '旺': '得月令之气，力量充沛',
  '相': '受月令生扶，力量较强',
  '休': '月令泄气，力量减弱',
  '囚': '犯月令旺气，力量受挫',
  '死': '月令克泄交加，力量极弱',
};

/** 十神之间的生克关系描述（用于链式分析） */
const SHENG_CHAIN: [string, string, string][] = [
  ['比劫', '食伤', '比劫生食伤，自我才华得以发挥'],
  ['食伤', '财星', '食伤生财，才华转化为财富'],
  ['财星', '官杀', '财星生官，财富催生权势地位'],
  ['官杀', '印星', '官杀生印，权势化为学识庇护'],
  ['印星', '比劫', '印星生比劫，学识增强自身力量'],
];

const KE_CHAIN: [string, string, string][] = [
  ['比劫', '财星', '比劫克财，争夺破耗之象'],
  ['食伤', '官杀', '食伤制杀，才华制约权力'],
  ['财星', '印星', '财星破印，贪财坏义之忧'],
  ['官杀', '比劫', '官杀制比劫，权力约束竞争'],
  ['印星', '食伤', '印星制食伤，学识约束表达'],
];

// ═══════════════════════════════════════════
// 内部辅助函数
// ═══════════════════════════════════════════

/** 获取月令本气十神 */
function getMonthBenqiTenGod(chart: BaziChart): string {
  const monthCangs = ZHI_CANG_GAN[chart.month.zhi] || [];
  if (monthCangs.length === 0) return '';
  return getTenGod(chart.day.gan, monthCangs[0]);
}

/**
 * 简化版月令旺衰判定（返回旺/相/休/囚/死）
 *
 * B342 勘误：囚/死判定互换修复。权威口径《三命一览命书》（docs/gj/txt/
 * sanche_yilan_mingshu.txt L199）：「乘时者、旺。所生者、相。生我者、休。
 * 克我者、囚。我克者、死。」且 L203 双例直证「金囚者，克我者囚也」「春土死者，
 * 我克者死也。春木旺，木克土则土死」——原实现 KE_MAP[monthElem]===shishenElem
 * （月令所克=我克者）误判'囚'、兜底承接'它克令'（克我者）误判'死'，二者恰好颠倒。
 * 以月令为主气：同我=旺；令生它=相；它生令=休；它克令=囚；令克它=死。
 */
export function getShishenMonthStrength(tenGodName: string, chart: BaziChart): string {
  const dayElem = getElement(chart.day.gan);
  const monthCangs = ZHI_CANG_GAN[chart.month.zhi] || [];
  if (monthCangs.length === 0) return '休';
  const monthElem = getElement(monthCangs[0]);

  // 根据十神对应的五行与月令五行的关系判定
  const SHENG_MAP: Record<string, string> = { '木': '火', '火': '土', '土': '金', '金': '水', '水': '木' };
  const KE_MAP: Record<string, string> = { '木': '土', '火': '金', '土': '水', '金': '木', '水': '火' };

  let shishenElem = '';
  switch (tenGodName) {
    case '比肩': case '劫财': shishenElem = dayElem; break;
    case '食神': case '伤官': shishenElem = SHENG_MAP[dayElem] || ''; break;
    case '正财': case '偏财': shishenElem = KE_MAP[dayElem] || ''; break;
    case '正官': case '七杀': {
      // 克我者
      for (const [k, v] of Object.entries(KE_MAP)) { if (v === dayElem) { shishenElem = k; break; } }
      break;
    }
    case '正印': case '偏印': {
      // 生我者
      for (const [k, v] of Object.entries(SHENG_MAP)) { if (v === dayElem) { shishenElem = k; break; } }
      break;
    }
  }

  if (!shishenElem) return '休';
  if (shishenElem === monthElem) return '旺';
  if (SHENG_MAP[monthElem] === shishenElem) return '相';
  if (SHENG_MAP[shishenElem] === monthElem) return '休';
  if (KE_MAP[shishenElem] === monthElem) return '囚'; // B342：它克令=克我者囚（原兜底误标'死'）
  if (KE_MAP[monthElem] === shishenElem) return '死'; // B342：令克它=我克者死（原误标'囚'）
  return '休';
}

/** 从断语文本中提取关键十神 */
function extractTenGodsFromReading(reading: BaziReading): string[] {
  const TEN_GODS = ['食神', '伤官', '正财', '偏财', '正官', '七杀', '正印', '偏印', '比肩', '劫财'];
  const found: string[] = [];
  const text = reading.conditions + reading.reading;
  for (const tg of TEN_GODS) {
    if (text.includes(tg)) found.push(tg);
  }
  // 也检查缩写形式
  if (text.includes('财') && !found.includes('正财') && !found.includes('偏财')) {
    found.push('财星');
  }
  if (text.includes('官') && !found.includes('正官') && !found.includes('七杀')) {
    found.push('官星');
  }
  if (text.includes('印') && !found.includes('正印') && !found.includes('偏印')) {
    found.push('印星');
  }
  return found;
}

/** 获取十神分值（合并正偏） */
/** B344：导出供对拍测试锁（B342 遗留①官杀组勘误） */
export function getTenGodGroupScore(scoring: BaziScoring, groupName: string): number {
  switch (groupName) {
    case '财星': return (scoring.tenGodScores['正财'] || 0) + (scoring.tenGodScores['偏财'] || 0);
    // B344 勘误：analyzeTenGodChain 传组名 '官杀'，原仅 '官星' case → scores['官杀'] 恒 0，
    // 「官杀力量极弱或缺失」误判（正官+七杀之和才对）
    case '官星': case '官杀': return (scoring.tenGodScores['正官'] || 0) + (scoring.tenGodScores['七杀'] || 0);
    case '印星': return (scoring.tenGodScores['正印'] || 0) + (scoring.tenGodScores['偏印'] || 0);
    case '食伤': return (scoring.tenGodScores['食神'] || 0) + (scoring.tenGodScores['伤官'] || 0);
    case '比劫': return (scoring.tenGodScores['比肩'] || 0) + (scoring.tenGodScores['劫财'] || 0);
    default: return scoring.tenGodScores[groupName] || 0;
  }
}

// ═══════════════════════════════════════════
// 1. 断语修饰函数
// ═══════════════════════════════════════════

/**
 * 增强断语的命盘特异性
 *
 * 根据命盘上下文（用神、日干、月令旺衰、格局配合）对基础断语进行修饰，
 * 使同一条断语在不同命盘中输出差异化的分析文本。
 *
 * @param reading 基础断语条目
 * @param chart 八字排盘数据
 * @param scoring 五维评分结果
 * @returns 增强后的断语文本（在原断语基础上追加2-3句命盘特异性分析）
 */
export function enhanceReadingWithChartContext(
  reading: BaziReading,
  chart: BaziChart,
  scoring: BaziScoring,
): string {
  const baseReading = reading.reading;
  const enhancements: string[] = [];
  const dayGan = chart.day.gan;
  const dayTrait = DAYSTEM_TRAIT[dayGan];

  // ── A. 用神匹配增强 ──
  try {
    const yongshenResult = analyzeYongShen(chart, scoring);
    const yongshenElem = yongshenResult.primaryYongShen;
    const tenGods = extractTenGodsFromReading(reading);

    for (const tg of tenGods) {
      const score = getTenGodGroupScore(scoring, tg);
      if (score < 3) continue;

      // 检查该十神对应五行是否为用神
      let tgElem = '';
      const dayElem = getElement(dayGan);
      const SHENG_MAP: Record<string, string> = { '木': '火', '火': '土', '土': '金', '金': '水', '水': '木' };
      switch (tg) {
        case '比肩': case '劫财': case '比劫': tgElem = dayElem; break;
        case '食神': case '伤官': case '食伤': tgElem = SHENG_MAP[dayElem] || ''; break;
        case '正财': case '偏财': case '财星': tgElem = ({ '木': '土', '火': '金', '土': '水', '金': '木', '水': '火' })[dayElem] || ''; break;
        case '正官': case '七杀': case '官星':
          for (const [k, v] of Object.entries({ '木': '土', '火': '金', '土': '水', '金': '木', '水': '火' })) {
            if (v === dayElem) { tgElem = k; break; }
          }
          break;
        case '正印': case '偏印': case '印星':
          for (const [k, v] of Object.entries(SHENG_MAP)) {
            if (v === dayElem) { tgElem = k; break; }
          }
          break;
      }

      if (tgElem === yongshenElem) {
        enhancements.push(`${tg}恰为用神${yongshenElem}行，用神得力，此断语所示效果更为显著`);
        break;
      } else if (tgElem === yongshenResult.jiShen) {
        enhancements.push(`${tg}属忌神${yongshenResult.jiShen}行，此断语所示之象需多加防范`);
        break;
      }
    }
  } catch {
    // 用神分析失败时跳过此维度
  }

  // ── B. 日干特性增强 ──
  if (dayTrait) {
    const readText = reading.reading;
    if (readText.includes('性格') || readText.includes('为人') || readText.includes('主') && readText.length < 40) {
      enhancements.push(`日主${dayGan}${dayTrait.element}，${dayTrait.trait}，${dayTrait.strength}，此性格特征与断语相互印证`);
    }
  }

  // ── C. 月令旺衰增强 ──
  const tenGods = extractTenGodsFromReading(reading);
  for (const tg of tenGods.slice(0, 2)) {
    const strength = getShishenMonthStrength(tg, chart);
    const strengthDesc = MONTH_SHISHEN_STRENGTH[strength];
    if (strengthDesc && (strength === '旺' || strength === '死')) {
      const monthShishen = getMonthBenqiTenGod(chart);
      if (monthShishen === tg) {
        enhancements.push(`${tg}当月令，${strengthDesc}，断语所示效应明显${strength === '旺' ? '增强' : '削弱'}`);
      }
    }
  }

  // ── D. 格局配合增强 ──
  const patterns = scoring.geJuName;
  if (patterns && patterns !== '普通格局') {
    for (const tg of tenGods) {
      if (patterns.includes(tg.replace('星', '')) || patterns.includes(tg)) {
        enhancements.push(`命盘成${patterns}，与断语中${tg}相呼应，格局之力进一步强化此断语所示之象`);
        break;
      }
    }
  }

  // ── 组合输出 ──
  if (enhancements.length === 0) {
    return baseReading;
  }

  return baseReading + ' 【命盘特异性分析】' + enhancements.join('。') + '。';
}

// ═══════════════════════════════════════════
// 2. 格局深度解读
// ═══════════════════════════════════════════

/** 日干与格局配合的特异性描述表 */
const PATTERN_DAYSTEM_ANALYSIS: Record<string, Record<string, string>> = {
  '正官格': {
    '甲': '正官为辛金，甲木遇辛金正官如松柏经霜愈翠，主仕途顺遂有威权',
    '乙': '正官为庚金，乙木遇庚金如藤绕钢架，柔中有刚，主文职清贵',
    '丙': '正官为癸水，丙火遇癸水如日照雨雾，光芒内敛，主聪明有学问',
    '丁': '正官为壬水，丁火遇壬水如灯映江河，借势增辉，主因贵人显达',
    '戊': '正官为乙木，戊土遇乙木如沃野得嘉禾，厚积薄发，主官运亨通',
    '己': '正官为甲木，己土遇甲木如田园植大树，依托成势，主因贵人提携',
    '庚': '正官为丁火，庚金遇丁火如矿经炉炼，百炼成钢，主武职权贵',
    '辛': '正官为丙火，辛金遇丙火如珠映日光，光彩照人，主科甲出身',
    '壬': '正官为己土，壬水遇己土如江流田园，有序疏导，主管理才能',
    '癸': '正官为戊土，癸水遇戊土如雨润大地，泽被苍生，主德高望重',
  },
  '七杀格': {
    '甲': '七杀为庚金，甲木遇庚金如松遇斧削，虽苦而成器，主开创有功',
    '乙': '七杀为辛金，乙木遇辛金如花遭霜打，需有制化方吉',
    '丙': '七杀为壬水，丙火遇壬水如日映江湖，水火既济，主大智大勇',
    '丁': '七杀为癸水，丁火遇癸水如灯遇暴雨，需有印护方安',
    '戊': '七杀为甲木，戊土遇甲木如山生巨木，开疆拓土，主武职显赫',
    '庚': '七杀为丙火，庚金遇丙火如铁入洪炉，锻炼成器，主大权在握',
  },
  '食神格': {
    '甲': '食神为丙火，甲木生丙火如大树开花，才华外显，主文才出众',
    '丙': '食神为戊土，丙火生戊土如日照大地，厚德载物，主食禄丰厚',
    '庚': '食神为壬水，庚金生壬水如金生水起，源远流长，主聪明多智',
    '壬': '食神为甲木，壬水生甲木如水育嘉木，生生不息，主才华横溢',
  },
  '正财格': {
    '甲': '正财为己土，甲木克己土如树扎根沃土，稳健积累，主勤俭致富',
    '丙': '正财为辛金，丙火克辛金如日照珠宝，精雕细琢，主因技艺致富',
    '庚': '正财为乙木，庚金克乙木如斧修花木，取之有度，主正当财运',
  },
  '正印格': {
    '甲': '正印为癸水，癸水滋甲木如甘霖润大树，学业有成，主科名显赫',
    '丙': '正印为乙木，乙木生丙火如薪助炉火，文火相承，主学术传承',
    '庚': '正印为己土，己土生庚金如矿藏沃土，深厚蕴藉，主厚积薄发',
    '壬': '正印为辛金，辛金生壬水如珠润江河，源清流远，主智慧通达',
  },
};

/**
 * 格局深度解读
 *
 * 根据格局类型 + 日干 + 用神组合，生成2-3句定制化分析，
 * 替代原有千篇一律的 implications 文本。
 *
 * @param pattern 已检测到的格局
 * @param chart 八字排盘数据
 * @param scoring 五维评分结果
 * @returns 格局深度解读文本（2-3句定制化分析）
 */
export function generatePatternDetailedAnalysis(
  pattern: DetectedBaziPattern,
  chart: BaziChart,
  scoring: BaziScoring,
): string {
  const parts: string[] = [];
  const dayGan = chart.day.gan;
  const patternName = pattern.patternName;

  // ── A. 格局+日干特异性分析 ──
  // 提取基础格局名（去掉"格"后缀用于查表）
  const baseName = patternName.replace('格', '') + '格';
  const daystemMap = PATTERN_DAYSTEM_ANALYSIS[baseName] || PATTERN_DAYSTEM_ANALYSIS[patternName];
  if (daystemMap && daystemMap[dayGan]) {
    parts.push(daystemMap[dayGan]);
  }

  // ── B. 用神配合分析 ──
  try {
    const yongshenResult = analyzeYongShen(chart, scoring);
    const yongshenElem = yongshenResult.primaryYongShen;
    const favorable = pattern.favorableElements || [];

    // 检查用神五行与格局喜用是否一致
    for (const fav of favorable) {
      // 喜用元素可能是十神名或五行名，做宽泛匹配
      if (fav.includes(yongshenElem) || yongshenElem.includes(fav)) {
        parts.push(`用神取${yongshenElem}行，恰与${patternName}喜用${fav}相合，格局用神一致，锦上添花`);
        break;
      }
    }

    // 检查月令是否助力格局
    const monthShishen = getMonthBenqiTenGod(chart);
    if (patternName.includes(monthShishen.replace('正', '').replace('偏', ''))) {
      parts.push(`月令${chart.month.zhi}本气${monthShishen}，正为格局核心，月令真神得用`);
    }
  } catch {
    // 跳过
  }

  // ── C. 格局置信度与纯度评价 ──
  if (pattern.confidence >= 0.9) {
    parts.push(`${patternName}置信度${(pattern.confidence * 100).toFixed(0)}%，格局清纯无破，为命局最大特色`);
  } else if (pattern.confidence >= 0.7) {
    parts.push(`${patternName}置信度${(pattern.confidence * 100).toFixed(0)}%，格局有力但略有瑕疵，大运配合得宜仍可发挥`);
  } else {
    parts.push(`${patternName}置信度${(pattern.confidence * 100).toFixed(0)}%，格局不甚纯粹，需结合大运流年方显其力`);
  }

  // ── D. 如完全无特异性内容，使用基础implications ──
  if (parts.length === 0) {
    return pattern.implications;
  }

  return parts.join('。') + '。';
}

// ═══════════════════════════════════════════
// 3. 十神关系链分析
// ═══════════════════════════════════════════

/**
 * 十神关系链分析
 *
 * 分析十神之间的生克链（如财→官→印→身的连锁关系），
 * 输出一段200字左右的链式分析文本。
 *
 * @param chart 八字排盘数据
 * @param scoring 五维评分结果
 * @returns 十神关系链分析文本（约200字）
 */
export function analyzeTenGodChain(
  chart: BaziChart,
  scoring: BaziScoring,
): string {
  const groups = ['比劫', '食伤', '财星', '官杀', '印星'] as const;
  const scores: Record<string, number> = {};
  for (const g of groups) {
    scores[g] = getTenGodGroupScore(scoring, g);
  }

  // 找出有力十神（分值 > 5）
  const strong = groups.filter(g => scores[g] > 5).sort((a, b) => scores[b] - scores[a]);
  const weak = groups.filter(g => scores[g] <= 5 && scores[g] > 0);
  const absent = groups.filter(g => scores[g] === 0);

  const parts: string[] = [];

  // ── A. 相生链分析 ──
  const activeChains: string[] = [];
  for (const [from, to, desc] of SHENG_CHAIN) {
    if (scores[from] > 3 && scores[to] > 3) {
      activeChains.push(desc);
    }
  }

  if (activeChains.length > 0) {
    parts.push(`命局十神相生链活跃：${activeChains.join('；')}`);

    // 检查是否形成连续相生（如食伤→财→官）
    const chainOrder = ['比劫', '食伤', '财星', '官杀', '印星'];
    let maxChainLen = 0;
    let maxChainStart = -1;
    for (let i = 0; i < chainOrder.length; i++) {
      let len = 0;
      for (let j = i; j < chainOrder.length - 1; j++) {
        if (scores[chainOrder[j]] > 3 && scores[chainOrder[j + 1]] > 3) {
          len++;
        } else {
          break;
        }
      }
      if (len > maxChainLen) {
        maxChainLen = len;
        maxChainStart = i;
      }
    }

    if (maxChainLen >= 2) {
      const chainSlice = chainOrder.slice(maxChainStart, maxChainStart + maxChainLen + 1);
      parts.push(`形成「${chainSlice.join('→')}」连续相生之势，五行流通有情，命局气机畅达`);
    }
  }

  // ── B. 相克链分析 ──
  const activeKe: string[] = [];
  for (const [from, to, desc] of KE_CHAIN) {
    if (scores[from] > 5 && scores[to] > 3) {
      activeKe.push(desc);
    }
  }

  if (activeKe.length > 0) {
    parts.push(`相克链方面：${activeKe.join('；')}`);
  }

  // ── C. 最强十神对的影响 ──
  if (strong.length >= 2) {
    const top1 = strong[0];
    const top2 = strong[1];
    parts.push(`命局以${top1}（${scores[top1].toFixed(0)}分）和${top2}（${scores[top2].toFixed(0)}分）为最有力的十神组合，二者共同主导命主的人生格局`);
  }

  // ── D. 缺失环节分析 ──
  if (absent.length > 0) {
    parts.push(`十神中${absent.join('、')}力量极弱或缺失，形成命局的薄弱环节，${absent.includes('官杀') ? '事业权位方面需多借助外力' : absent.includes('财星') ? '财运方面需注重积累' : absent.includes('印星') ? '学业贵人方面较为薄弱' : '需在大运流年中补足'}`);
  }

  // 保底输出
  if (parts.length === 0) {
    const dayGan = chart.day.gan;
    const monthShishen = getMonthBenqiTenGod(chart);
    return `命局十神力量较为均衡，月令${chart.month.zhi}本气${monthShishen}主导命局。日主${dayGan}以${monthShishen}为核心展开人生格局，五行流通尚可，无明显断链之处。`;
  }

  return parts.join('。') + '。';
}
