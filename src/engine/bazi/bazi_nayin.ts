/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 八字纳音论命系统 (Bazi Nayin Analysis Engine)
 *
 * 基于六十甲子纳音五行，分析四柱纳音生克关系，
 * 推断命格之祖荫、子女、夫妻、事业等象。
 *
 * 参考：《三命通会·纳音篇》《李虚中命书》《五行精纪》
 */

import { NAYIN_MAP, FIVE_ELEMENTS } from './ganzhi.ts';
import { isNayinFavorablePair, isNayinUnfavorablePair } from './bazi_nayin_jinglun.ts'; // B545：柱对喜忌接线（原 test-only 死数据入引擎）

// ═══════════════════════════════════════════
// 类型声明
// ═══════════════════════════════════════════

export interface NayinRelation {
  from: string;       // 来源柱（年/月/日/时）
  to: string;         // 目标柱
  fromNayin: string;  // 来源纳音（如"海中金"）
  toNayin: string;    // 目标纳音
  relation: '生' | '克' | '比和' | '泄' | '耗';
  description: string;
  /** B545：释六十甲子精论柱对喜忌注记（两柱同组时注入，直录 jinglun） */
  pairNote?: string;
}

export interface NayinAnalysis {
  yearNayin: string;         // 年柱纳音（如"海中金"）
  yearNayinElement: string;  // 纳音五行（金/木/水/火/土）
  monthNayin: string;        // 月柱纳音
  monthNayinElement: string;
  dayNayin: string;          // 日柱纳音
  dayNayinElement: string;
  hourNayin: string;         // 时柱纳音
  hourNayinElement: string;
  /** 纳音生克关系（四柱两两比较） */
  relations: NayinRelation[];
  /** 综合论断 */
  summary: string;
}

// 最小化柱数据接口，避免循环导入
interface MinimalChart {
  year:  { ganzhi: string };
  month: { ganzhi: string };
  day:   { ganzhi: string };
  hour:  { ganzhi: string };
}

// ═══════════════════════════════════════════
// 纳音五行映射（60甲子→五行）
// ═══════════════════════════════════════════

/** 从纳音名称提取五行（取末字）- 内部版本 */
function nayinElem(nayin: string): string {
  if (!nayin || nayin === '未知') return '';
  const last = nayin[nayin.length - 1];
  if (['金', '木', '水', '火', '土'].includes(last)) return last;
  return '';
}

// ═══════════════════════════════════════════
// 纳音五行生克规则
// ═══════════════════════════════════════════

const SHENG_MAP: Record<string, string> = { '金': '水', '水': '木', '木': '火', '火': '土', '土': '金' };
const KE_MAP: Record<string, string>    = { '金': '木', '木': '土', '土': '水', '水': '火', '火': '金' };

/**
 * 判断 from 五行对 to 五行的关系
 * 生：from 生 to（我生者为泄）
 * 克：from 克 to
 * 比和：同五行
 * 泄：from 被 to 生（to 生 from，from 泄）
 * 耗：from 被 to 克（to 克 from，from 耗）
 */
function getElementRelation(fromElem: string, toElem: string): '生' | '克' | '比和' | '泄' | '耗' {
  if (fromElem === toElem) return '比和';
  if (SHENG_MAP[fromElem] === toElem) return '生';
  if (KE_MAP[fromElem] === toElem) return '克';
  if (SHENG_MAP[toElem] === fromElem) return '泄';
  if (KE_MAP[toElem] === fromElem) return '耗';
  return '比和';
}

// ═══════════════════════════════════════════
// 纳音生克断语库
// ═══════════════════════════════════════════

/** 柱间关系断语 */
const PILLAR_RELATION_READINGS: Record<string, Record<string, string>> = {
  '年→月': {
    '生': '年纳音生月纳音，祖荫丰厚，父母得祖辈余荫，家道昌隆。',
    '克': '年纳音克月纳音，祖业与父母有刑克，早年家境不稳。',
    '比和': '年纳音与月纳音比和，家道稳固，父母与祖辈一脉相承。',
    '泄': '年纳音泄于月纳音，父母耗祖业，家道中落之象。',
    '耗': '年纳音耗于月纳音，祖业受损于父母辈，早年波折。',
  },
  '月→日': {
    '生': '月纳音生日纳音，父母荫庇，自身得家庭助力，命格稳固。',
    '克': '月纳音克日纳音，家庭与自身有刑克，青年多挫折。',
    '比和': '月纳音与日纳音比和，命格平稳，自身与家庭和顺。',
    '泄': '月纳音泄于日纳音，家庭资源耗于自身，需自立更生。',
    '耗': '月纳音耗于日纳音，家庭对自身有消耗，中年方稳。',
  },
  '日→时': {
    '生': '日纳音生时纳音，自身疼爱子女，晚年付出多。',
    '克': '日纳音克时纳音，子女叛逆或缘薄，晚年操心。',
    '比和': '日纳音与时纳音比和，子女和顺，晚年安稳。',
    '泄': '日纳音泄于时纳音，自身精力耗于子女，晚年宜保养。',
    '耗': '日纳音耗于时纳音，子女对自身有消耗，晚年需防破耗。',
  },
  '年→日': {
    '生': '年纳音生日纳音，祖上荫庇深厚，自身根基稳固。',
    '克': '年纳音克日纳音，祖辈与自身有刑克，命途多舛。',
    '比和': '年纳音与日纳音比和，命格稳固，一生平稳少波折。',
    '泄': '年纳音泄于日纳音，祖业难守，需白手起家。',
    '耗': '年纳音耗于日纳音，自身与祖业相耗，宜外出创业。',
  },
  '年→时': {
    '生': '年纳音生时纳音，祖上积德荫及子孙，子女有福。',
    '克': '年纳音克时纳音，祖辈与子女有刑克，家族传承有阻。',
    '比和': '年纳音与时纳音比和，家族世代和顺，子孙兴旺。',
    '泄': '年纳音泄于时纳音，祖业渐衰，子女需自立。',
    '耗': '年纳音耗于时纳音，家族对子女有消耗，宜另立门户。',
  },
  '月→时': {
    '生': '月纳音生时纳音，父母疼爱子女，家道传承有序。',
    '克': '月纳音克时纳音，父母与子女有刑克，家宅不宁。',
    '比和': '月纳音与时纳音比和，家庭和睦，子女顺遂。',
    '泄': '月纳音泄于时纳音，父母精力耗于子女，养育辛劳。',
    '耗': '月纳音耗于时纳音，家庭对子女有消耗，子女宜早独立。',
  },
};

/** 纳音五行综合格局断语 */
const NAYIN_SUMMARY_READINGS: Record<string, string> = {
  '四柱纳音全金': '四柱纳音皆属金，性刚毅果断，为人仗义，宜武职或技术，忌火旺破格。',
  '四柱纳音全木': '四柱纳音皆属木，性仁慈宽厚，好学上进，宜文教或医药，忌金旺破格。',
  '四柱纳音全水': '四柱纳音皆属水，性聪慧灵活，善于变通，宜经商或文艺，忌土旺破格。',
  '四柱纳音全火': '四柱纳音皆属火，性热情光明，礼仪端正，宜政治或演艺，忌水旺破格。',
  '四柱纳音全土': '四柱纳音皆属土，性厚重诚信，稳重踏实，宜地产或农业，忌木旺破格。',
  '纳音金木相克': '四柱纳音金木相克，主筋骨损伤或肝胆之疾，一生多争斗。',
  '纳音水火相克': '四柱纳音水火相克，主心肾不交或眼疾，感情多波折。',
  '纳音金水相生': '四柱纳音金水相生，主聪慧多才，文武双全，一生顺遂。',
  '纳音水木相生': '四柱纳音水木相生，主仁寿双全，学业有成，家道昌隆。',
  '纳音木火相生': '四柱纳音木火相生，主文明礼义，才华出众，名声远扬。',
  '纳音火土相生': '四柱纳音火土相生，主诚信厚重，事业稳固，晚年丰足。',
  '纳音土金相生': '四柱纳音土金相生，主刚毅有为，财禄丰盈，官运亨通。',
};

// ═══════════════════════════════════════════
// 主分析函数
// ═══════════════════════════════════════════

/**
 * 分析四柱纳音生克关系
 * @param chart 八字排盘数据（仅需 year/month/day/hour.ganzhi）
 * @returns NayinAnalysis 纳音论命分析结果
 */
export function analyzeNayin(chart: MinimalChart): NayinAnalysis {
  const yearNayin  = NAYIN_MAP[chart.year.ganzhi]  || '未知';
  const monthNayin = NAYIN_MAP[chart.month.ganzhi] || '未知';
  const dayNayin   = NAYIN_MAP[chart.day.ganzhi]   || '未知';
  const hourNayin  = NAYIN_MAP[chart.hour.ganzhi]  || '未知';

  const yearElem  = nayinElem(yearNayin);
  const monthElem = nayinElem(monthNayin);
  const dayElem   = nayinElem(dayNayin);
  const hourElem  = nayinElem(hourNayin);

  const pillars = [
    { name: '年', nayin: yearNayin,  elem: yearElem },
    { name: '月', nayin: monthNayin, elem: monthElem },
    { name: '日', nayin: dayNayin,   elem: dayElem },
    { name: '时', nayin: hourNayin,  elem: hourElem },
  ];

  // 两两比较（6组）
  const pairs: [number, number, string][] = [
    [0, 1, '年→月'],
    [1, 2, '月→日'],
    [2, 3, '日→时'],
    [0, 2, '年→日'],
    [0, 3, '年→时'],
    [1, 3, '月→时'],
  ];

  const relations: NayinRelation[] = [];
  for (const [fi, ti, key] of pairs) {
    const fromP = pillars[fi];
    const toP   = pillars[ti];
    if (!fromP.elem || !toP.elem) continue;
    const rel = getElementRelation(fromP.elem, toP.elem);
    const reading = PILLAR_RELATION_READINGS[key]?.[rel] || '';
    // B545：jinglun 柱对喜忌（两柱干支同入一组精论时注入）
    const fromGz = chart[fi === 0 ? 'year' : fi === 1 ? 'month' : fi === 2 ? 'day' : 'hour'].ganzhi;
    const toGz = chart[ti === 0 ? 'year' : ti === 1 ? 'month' : ti === 2 ? 'day' : 'hour'].ganzhi;
    const pairNote =
      isNayinFavorablePair(fromGz, toGz).map(h => `【喜】${h.by}${h.note}`).join('；') ||
      isNayinUnfavorablePair(fromGz, toGz).map(h => `【忌】${h.by}${h.note}`).join('；') ||
      undefined;
    relations.push({
      from: fromP.name,
      to: toP.name,
      fromNayin: fromP.nayin,
      toNayin: toP.nayin,
      relation: rel,
      description: reading,
      // B545：纳音释六十甲子精论柱对喜忌（jinglun 直录，两柱同组时注入）
      ...(pairNote ? { pairNote } : {}),
    });
  }

  // 综合论断
  const summary = buildSummary(pillars, relations);

  return {
    yearNayin,
    yearNayinElement: yearElem,
    monthNayin,
    monthNayinElement: monthElem,
    dayNayin,
    dayNayinElement: dayElem,
    hourNayin,
    hourNayinElement: hourElem,
    relations,
    summary,
  };
}

// ═══════════════════════════════════════════
// 综合论断生成
// ═══════════════════════════════════════════

function buildSummary(
  pillars: { name: string; nayin: string; elem: string }[],
  relations: NayinRelation[],
): string {
  const parts: string[] = [];

  // 1. 检查四柱纳音是否全同五行
  const elems = pillars.map(p => p.elem).filter(Boolean);
  if (elems.length === 4) {
    const allSame = elems.every(e => e === elems[0]);
    if (allSame) {
      const key = `四柱纳音全${elems[0]}`;
      if (NAYIN_SUMMARY_READINGS[key]) parts.push(NAYIN_SUMMARY_READINGS[key]);
    }
  }

  // 2. 检查两两相克/相生特殊组合
  const shengPairs = ['金水', '水木', '木火', '火土', '土金'];
  const kePairs    = ['金木', '水火', '木土', '土水', '火金'];
  const elemSet = new Set(elems);
  const elemArr = Array.from(elemSet).join('');

  for (const pair of shengPairs) {
    if (elemArr.includes(pair[0]) && elemArr.includes(pair[1])) {
      const key = `纳音${pair}相生`;
      if (NAYIN_SUMMARY_READINGS[key]) parts.push(NAYIN_SUMMARY_READINGS[key]);
    }
  }
  for (const pair of kePairs) {
    if (elemArr.includes(pair[0]) && elemArr.includes(pair[1])) {
      const key = `纳音${pair}相克`;
      if (NAYIN_SUMMARY_READINGS[key]) parts.push(NAYIN_SUMMARY_READINGS[key]);
    }
  }

  // 3. 取最重要关系断语（年→月，月→日，日→时）
  const keyRelations = relations.filter(r =>
    ['年→月', '月→日', '日→时'].includes(`${r.from}→${r.to}`)
  );
  for (const rel of keyRelations) {
    if (rel.description) parts.push(rel.description);
  }

  if (parts.length === 0) {
    parts.push(`年纳音${pillars[0].nayin}，月纳音${pillars[1].nayin}，日纳音${pillars[2].nayin}，时纳音${pillars[3].nayin}。纳音五行错综，需综合论之。`);
  }

  return parts.join('；');
}

// ═══════════════════════════════════════════
// 辅助导出（供其他模块使用）
// ═══════════════════════════════════════════

/** 根据干支获取纳音 */
export function getNayin(ganzhi: string): string {
  return NAYIN_MAP[ganzhi] || '未知';
}

/** 获取纳音五行 */
export function getNayinElement(nayin: string): string {
  if (!nayin || nayin === '未知') return '';
  const last = nayin[nayin.length - 1];
  if (['金', '木', '水', '火', '土'].includes(last)) return last;
  return '';
}

/** 获取所有60甲子纳音列表 */
export function getAllNayin(): Record<string, string> {
  return { ...NAYIN_MAP };
}

/** 60甲子纳音按五行分类 */
export function getNayinByElement(): Record<string, string[]> {
  const result: Record<string, string[]> = { '金': [], '木': [], '水': [], '火': [], '土': [] };
  for (const [gz, ny] of Object.entries(NAYIN_MAP)) {
    const elem = nayinElem(ny);
    if (elem && result[elem]) result[elem].push(`${gz}(${ny})`);
  }
  return result;
}

// ═══════════════════════════════════════════
// 60甲子详细取象数据库（五行精纪）
// ═══════════════════════════════════════════

export interface NayinDetailedImage {
  jiazi: string;           // 甲子
  nayin: string;           // 纳音名
  element: string;         // 纳音五行
  image: string;           // 取象描述
  /** 三命通会原文（论纳音取象篇） */
  classicalText: string;
  characteristics: string; // 性格特征
  favorable: string;       // 喜什么
  unfavorable: string;     // 忌什么
  careerHint: string;      // 职业暗示
  fortuneHint: string;     // 财运暗示
  /** 古籍来源 */
  source: string;
  /** 来源验证类型 */
  sourceVerification: 'traditional';
  /** 可验证来源URL */
  sourceUrl: string;
}

export interface SanyuanAnalysis {
  /** 干为禄（天元） */
  tianganLu: { element: string; state: string; analysis: string };
  /** 支为命（地元） */
  dizhiMing: { element: string; state: string; analysis: string };
  /** 纳音为身（人元） */
  nayinShen: { element: string; state: string; analysis: string };
  /** 三元综合 */
  comparison: string;
  /** B3911：任一元的**长生状态**未解析时，三元综合分不作数（`null`），下游不得当 0 或 50 用 */
  overallScore: number | null;
  /** B3911：三元是否都解析成功（未解析时 comparison 与三条分析都写明"不做裁断"） */
  resolved: boolean;
}

/** 三命通会来源常量 */
const SMT_SOURCE = '三命通会';
const SMT_VERIFICATION: 'traditional' = 'traditional';
const SMT_URL = 'https://zh.wikisource.org/zh-hans/%E4%B8%89%E5%91%BD%E9%80%9A%E6%9C%83';

/** 60甲子详细取象（全覆盖30组纳音×2柱，原文引自三命通会·论纳音取象） */
const NAYIN_DETAILED_DB: Record<string, NayinDetailedImage> = {
  // ── 金六组 ──
  '甲子': { jiazi: '甲子', nayin: '海中金', element: '金', image: '金之在水，其光内敛，潜龙在渊', classicalText: '甲子乙丑何以取象为海中之金？盖气在包藏，有名无形，犹人之在母腹也', characteristics: '性格深沉内敛，才华深藏不露，少年老成', favorable: '喜火炼方成器，喜木疏土显金', unfavorable: '忌水旺金沉，忌土重金埋', careerHint: '宜学术研究、技术开发，厚积薄发型', fortuneHint: '早年财运平淡，中年后渐入佳境', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '乙丑': { jiazi: '乙丑', nayin: '海中金', element: '金', image: '金藏海底，需磨砺方见光芒', classicalText: '甲子乙丑何以取象为海中之金？盖气在包藏，有名无形，犹人之在母腹也', characteristics: '性格温和坚忍，外柔内刚，善于积累', favorable: '喜火炼金成器，喜贵人提携', unfavorable: '忌水多金寒，忌孤独无援', careerHint: '宜金融财务、精密技术，稳扎稳打型', fortuneHint: '财运稳健，善于理财，晚年丰足', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '壬申': { jiazi: '壬申', nayin: '剑锋金', element: '金', image: '金之极利，如剑之锋，锐不可当', classicalText: '壬申癸酉气盛物极，当施收敛之功，颖脱锋锐之刃。盖申酉金之正位，干值壬癸，金水淬砺，故取象剑锋而金之功用极矣', characteristics: '性格刚毅果决，锋芒毕露，勇往直前', favorable: '喜水洗涤增辉，喜木泄秀', unfavorable: '忌火旺销熔，忌金多争锋', careerHint: '宜军警法律、外科医生，果断决策型', fortuneHint: '财运起伏大，敢冒险则大得大失', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '癸酉': { jiazi: '癸酉', nayin: '剑锋金', element: '金', image: '金淬于水，锋利无比', classicalText: '壬申癸酉气盛物极，当施收敛之功，颖脱锋锐之刃。盖申酉金之正位，干值壬癸，金水淬砺，故取象剑锋而金之功用极矣', characteristics: '性格精密细致，思维敏锐，追求完美', favorable: '喜水润金明，喜火适度锻炼', unfavorable: '忌土重金埋，忌木多损耗', careerHint: '宜精密工程、金融分析，技术专家型', fortuneHint: '财运精于算计，积少成多', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '庚辰': { jiazi: '庚辰', nayin: '白蜡金', element: '金', image: '金在矿中，未经锻炼，质朴天然', classicalText: '庚辰辛巳以金居火土之地，气已发生，金尚在矿，寄形生养之乡，受西方之正色，乃曰白蜡金', characteristics: '性格质朴纯真，未经雕琢，潜力巨大', favorable: '喜火锻炼成器，喜水洗涤显辉', unfavorable: '忌土重埋没，忌金多混杂', careerHint: '宜矿业资源、原材料行业，待开发型', fortuneHint: '财运需遇贵人开发，否则怀才不遇', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '辛巳': { jiazi: '辛巳', nayin: '白蜡金', element: '金', image: '金遇火地，受炼有益，终成大器', classicalText: '庚辰辛巳以金居火土之地，气已发生，金尚在矿，寄形生养之乡，受西方之正色，乃曰白蜡金', characteristics: '性格外圆内方，经磨砺后坚韧不拔', favorable: '喜适度火炼，喜水调和', unfavorable: '忌火旺销熔，忌水多金寒', careerHint: '宜冶金制造、珠宝行业，精炼型', fortuneHint: '财运先苦后甜，中年后大发', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '甲午': { jiazi: '甲午', nayin: '砂石金', element: '金', image: '金杂砂石，需淘洗方见真金', classicalText: '甲午乙未则气已成，物质自坚实，混于沙而别于沙，居于火而炼于火，乃曰沙中金也', characteristics: '性格混杂多变，需历练方定方向', favorable: '喜水淘洗见真，喜火锻炼', unfavorable: '忌土多混杂，忌木多消耗', careerHint: '宜矿业淘金、资源回收，筛选型', fortuneHint: '财运起伏不定，需善于甄别机会', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '乙未': { jiazi: '乙未', nayin: '砂石金', element: '金', image: '金在土中，待发掘之象', classicalText: '甲午乙未则气已成，物质自坚实，混于沙而别于沙，居于火而炼于火，乃曰沙中金也', characteristics: '性格内敛含蓄，待时而动', favorable: '喜水淘洗，喜贵人发掘', unfavorable: '忌土重埋没，忌火旺克金', careerHint: '宜地质勘探、考古研究，发掘型', fortuneHint: '财运暗藏，需遇伯乐方显', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '庚戌': { jiazi: '庚戌', nayin: '钗钏金', element: '金', image: '金已成形，如钗钏之饰，精巧华美', classicalText: '庚戌辛亥则金气藏伏，形体已残，锻炼首饰，已成其状，藏之闺阁，无所施为，而金之功用毕，故曰庚戌辛亥钗钏金', characteristics: '性格精致优雅，注重外表，审美独到', favorable: '喜水洗涤增辉，喜土适度生金', unfavorable: '忌火旺销熔，忌金多争辉', careerHint: '宜珠宝设计、艺术装饰，精致型', fortuneHint: '财运佳，善经营奢侈品或高端行业', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '辛亥': { jiazi: '辛亥', nayin: '钗钏金', element: '金', image: '金饰入水，光彩照人', classicalText: '庚戌辛亥则金气藏伏，形体已残，锻炼首饰，已成其状，藏之闺阁，无所施为，而金之功用毕，故曰庚戌辛亥钗钏金', characteristics: '性格聪慧灵动，外表光鲜，内在丰富', favorable: '喜水映金辉，喜火适度', unfavorable: '忌水旺金沉，忌土重浊', careerHint: '宜外交公关、艺术表演，光彩型', fortuneHint: '财运好，善于社交中生财', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '壬寅': { jiazi: '壬寅', nayin: '金箔金', element: '金', image: '金薄如箔，装饰华美', classicalText: '壬寅癸卯绝地存金，气尚柔弱，薄若缯缟，故曰金泊金', characteristics: '性格外华内虚，注重外表，善于装饰', favorable: '喜土生金，喜火适度', unfavorable: '忌火旺销熔，忌水多金寒', careerHint: '宜装饰装潢、印刷包装，装饰型', fortuneHint: '财运靠外表经营，注重形象获利', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '癸卯': { jiazi: '癸卯', nayin: '金箔金', element: '金', image: '金箔贴木，华而不实', classicalText: '壬寅癸卯绝地存金，气尚柔弱，薄若缯缟，故曰金泊金', characteristics: '性格灵活巧妙，善于点缀美化', favorable: '喜土生金，喜水润泽', unfavorable: '忌火旺销熔，忌木多耗金', careerHint: '宜工艺美术、装饰设计，点缀型', fortuneHint: '财运靠技艺取胜，精致经营', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  // ── 木六组 ──
  '戊辰': { jiazi: '戊辰', nayin: '大林木', element: '木', image: '木势成片，力量庞大，宜栋梁之用', classicalText: '戊辰己巳则气不成量，物已及时，枝叶茂盛，郁然成林，取其木之盛也，故曰大林木', characteristics: '性格宽厚包容，志向远大，有领袖气质', favorable: '喜水滋润，喜火温暖', unfavorable: '忌金旺伐木，忌土重压木', careerHint: '宜建筑业、大型企业领导，栋梁型', fortuneHint: '财运稳固，事业有成，中晚年丰厚', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '己巳': { jiazi: '己巳', nayin: '大林木', element: '木', image: '木得火暖，生机盎然', classicalText: '戊辰己巳则气不成量，物已及时，枝叶茂盛，郁然成林，取其木之盛也，故曰大林木', characteristics: '性格温和热情，善于协调，人缘极佳', favorable: '喜火暖木荣，喜水润泽', unfavorable: '忌金旺伤木，忌火过旺焚木', careerHint: '宜教育培训、人力资源，培育型', fortuneHint: '财运稳定，人际关系带来财运', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '壬午': { jiazi: '壬午', nayin: '杨柳木', element: '木', image: '木在火地，柔韧随风', classicalText: '壬午癸未，木至午而死，至未而墓，故杨柳盛夏叶凋，枝干微弱，取其性之柔也，故曰杨柳木', characteristics: '性格柔韧灵活，善于变通，随风而动', favorable: '喜水滋养，喜土培根', unfavorable: '忌火旺焚木，忌金旺折木', careerHint: '宜文艺创作、媒体传播，灵活型', fortuneHint: '财运随势而变，善于把握时机', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '癸未': { jiazi: '癸未', nayin: '杨柳木', element: '木', image: '木得水润，枝叶繁茂', classicalText: '壬午癸未，木至午而死，至未而墓，故杨柳盛夏叶凋，枝干微弱，取其性之柔也，故曰杨柳木', characteristics: '性格温润多情，才思敏捷，文艺天赋', favorable: '喜水滋木荣，喜火暖局', unfavorable: '忌金旺伤木，忌土重压根', careerHint: '宜文学艺术、设计创意，才华型', fortuneHint: '财运波动，以才华取胜', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '庚寅': { jiazi: '庚寅', nayin: '松柏木', element: '木', image: '木之坚贞，如松柏之傲雪', classicalText: '庚寅辛卯则气已乘阳，得栽培之势力其为状也，奈居金下，凡金与霜素坚，木居下得其旺，岁寒后凋，取其性之坚也，故曰松柏木', characteristics: '性格坚毅不屈，品性高洁，不畏艰难', favorable: '喜水滋润，喜土培根', unfavorable: '忌火旺焚木，忌金旺伤干', careerHint: '宜军政界、学术研究，坚贞型', fortuneHint: '财运稳健，越捷越勇终成', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '辛卯': { jiazi: '辛卯', nayin: '松柏木', element: '木', image: '木受金裁，反成栋梁', classicalText: '庚寅辛卯则气已乘阳，得栽培之势力其为状也，奈居金下，凡金与霜素坚，木居下得其旺，岁寒后凋，取其性之坚也，故曰松柏木', characteristics: '性格刚柔并济，经磨砺后成器', favorable: '喜适度金裁剪，喜水滋润', unfavorable: '忌金旺过度，忌火旺焚身', careerHint: '宜法律纪律、管理岗位，规制型', fortuneHint: '财运先紧后松，严格自律致富', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '戊戌': { jiazi: '戊戌', nayin: '平地木', element: '木', image: '木在平地，待春风而生', classicalText: '戊戌己亥，气归藏伏，阴阳闭塞，木气归根，伏乎土中，故曰平地木也', characteristics: '性格平稳踏实，不喜冒险，稳步前行', favorable: '喜水润泽，喜火暖局', unfavorable: '忌金旺克木，忌土多压木', careerHint: '宜农业园艺、地产行业，稳健型', fortuneHint: '财运平稳，积少成多', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '己亥': { jiazi: '己亥', nayin: '平地木', element: '木', image: '木得水润，平地逢源', classicalText: '戊戌己亥，气归藏伏，阴阳闭塞，木气归根，伏乎土中，故曰平地木也', characteristics: '性格平和宽厚，得助力而生长', favorable: '喜水滋木，喜贵人扶持', unfavorable: '忌火旺耗木，忌金旺折木', careerHint: '宜水利工程、环保行业，滋养型', fortuneHint: '财运平稳有源，持续不断', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '壬子': { jiazi: '壬子', nayin: '桑柘木', element: '木', image: '木为蚕桑，利在养蚕织丝', classicalText: '壬子癸丑何以取象桑柘木？盖气居盘屈，形状未伸，居于水地，蚕衰之月，桑柘受气，取其时之生也', characteristics: '性格勤劳朴实，善于经营细水长流', favorable: '喜水滋润，喜火暖局', unfavorable: '忌金旺伤木，忌土重压木', careerHint: '宜纺织业、食品加工，实用型', fortuneHint: '财运细水长流，勤劳致富', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '癸丑': { jiazi: '癸丑', nayin: '桑柘木', element: '木', image: '木在湿土，根基稳固', classicalText: '壬子癸丑何以取象桑柘木？盖气居盘屈，形状未伸，居于水地，蚕衰之月，桑柘受气，取其时之生也', characteristics: '性格沉稳踏实，根深蒂固', favorable: '喜水木相生，喜火适度', unfavorable: '忌金旺伤木，忌土多埋根', careerHint: '宜农业养殖、丝绸纺织，实业型', fortuneHint: '财运稳固，靠实业积累', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '庚申': { jiazi: '庚申', nayin: '石榴木', element: '木', image: '木受金克，果实累累', classicalText: '庚申辛酉，五行属金而纳音属木，以相克取之。盖木性辛者，唯石榴木；申酉气归静肃，物渐成实，木居金地，其味成辛，故曰石榴木', characteristics: '性格坚韧，历经磨难后硕果累累', favorable: '喜适度金修剪，喜水滋润', unfavorable: '忌金旺过度，忌火旺焚木', careerHint: '宜医药行业、食品加工，收获型', fortuneHint: '财运先难后易，苦尽甘来', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '辛酉': { jiazi: '辛酉', nayin: '石榴木', element: '木', image: '木在金地，受裁成果', classicalText: '庚申辛酉，五行属金而纳音属木，以相克取之。盖木性辛者，唯石榴木；申酉气归静肃，物渐成实，木居金地，其味成辛，故曰石榴木', characteristics: '性格精致内敛，成果丰硕', favorable: '喜水泄金生木，喜火暖局', unfavorable: '忌金旺太重，忌土多压木', careerHint: '宜科研学术、医药行业，成果型', fortuneHint: '财运靠专业积累，晚年丰厚', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  // ── 水六组 ──
  '丙子': { jiazi: '丙子', nayin: '涧下水', element: '水', image: '水在山涧，清澈灵秀', classicalText: '丙子丁丑何以取象涧下水？盖气未通济，高段非水流之所，卑湿乃水就之乡，由地中行，故曰涧下水', characteristics: '性格清秀灵动，思维敏捷，聪慧过人', favorable: '喜金生水续源，喜木泄秀', unfavorable: '忌土旺堵水，忌火旺蒸干', careerHint: '宜学术研究、咨询顾问，清智型', fortuneHint: '财运清贵，以智慧取胜', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '丁丑': { jiazi: '丁丑', nayin: '涧下水', element: '水', image: '水在土中，暗流涌动', classicalText: '丙子丁丑何以取象涧下水？盖气未通济，高段非水流之所，卑湿乃水就之乡，由地中行，故曰涧下水', characteristics: '性格深沉含蓄，内在丰富，不外露', favorable: '喜金生水，喜木疏通', unfavorable: '忌土重堵水，忌火旺蒸干', careerHint: '宜地下资源、隐蔽行业，暗流型', fortuneHint: '财运暗藏，不露富但实有', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '甲申': { jiazi: '甲申', nayin: '泉中水', element: '水', image: '水源不竭，泉涌而出', classicalText: '甲申乙酉，气息安静，子母同位，出而不穷，汲而不竭，乃曰井泉水', characteristics: '性格活泼积极，源源不断，精力充沛', favorable: '喜金生水续源，喜木泄秀', unfavorable: '忌土旺堵水，忌火旺蒸干', careerHint: '宜水源工程、饮料行业，源泉型', fortuneHint: '财运持续有源，不怕失败', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '乙酉': { jiazi: '乙酉', nayin: '泉中水', element: '水', image: '水在金地，得金生而源远', classicalText: '甲申乙酉，气息安静，子母同位，出而不穷，汲而不竭，乃曰井泉水', characteristics: '性格聪慧细腻，得贵人助力', favorable: '喜金生水，喜火暖局', unfavorable: '忌土多浊水，忌木多吸水', careerHint: '宜金融投资、教育培训，得助型', fortuneHint: '财运得贵人相助，源远流长', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '壬辰': { jiazi: '壬辰', nayin: '长流水', element: '水', image: '水势绵长，如江河之流', classicalText: '壬辰癸巳，势极东南，气傍离宫，火明势盛，水得归库，盈科后进，乃曰长流水也', characteristics: '性格坚韧不拔，持之以恒，志向远大', favorable: '喜金生水续源，喜木泄秀', unfavorable: '忌土旺堵水，忌火旺蒸发', careerHint: '宜航运物流、水利行业，长远型', fortuneHint: '财运绵长不断，适合长线投资', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '癸巳': { jiazi: '癸巳', nayin: '长流水', element: '水', image: '水遇火地，水火既济', classicalText: '壬辰癸巳，势极东南，气傍离宫，火明势盛，水得归库，盈科后进，乃曰长流水也', characteristics: '性格灵活变通，刚柔并济', favorable: '喜金生水，喜火调候', unfavorable: '忌火旺蒸干，忌土多浊水', careerHint: '宜医药养生、心理咨询，调和型', fortuneHint: '财运灵活多变，善于转化', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '丙午': { jiazi: '丙午', nayin: '天河水', element: '水', image: '水在天上，如雨露甘霖', classicalText: '丙午丁未，气当升降，在高明火位，有水沛然作霖，以济火中之水，惟天上乃有，故曰天河水', characteristics: '性格高尚脱俗，恩泽四方', favorable: '喜金生水源，喜木承露', unfavorable: '忌土旺浊水，忌火旺蒸散', careerHint: '宜慈善公益、教育培训，施恩型', fortuneHint: '财运来路正，名利双收', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '丁未': { jiazi: '丁未', nayin: '天河水', element: '水', image: '天水润土，万物滋生', classicalText: '丙午丁未，气当升降，在高明火位，有水沛然作霖，以济火中之水，惟天上乃有，故曰天河水', characteristics: '性格温厚润泽，善于滋养他人', favorable: '喜金生水，喜木泄秀', unfavorable: '忌土多浊水，忌火旺蒸发', careerHint: '宜农业灌溉、环境工程，润泽型', fortuneHint: '财运平稳，惠及他人', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '甲寅': { jiazi: '甲寅', nayin: '大溪水', element: '水', image: '水势浩大，如溪涧奔流', classicalText: '甲寅乙卯，气出阳明，水势恃源，东流滔注，其势浸大，故曰大溪水', characteristics: '性格豪放不羁，志向远大，行动力强', favorable: '喜金生水续源，喜木疏导', unfavorable: '忌土旺堵水，忌火旺蒸干', careerHint: '宜户外运动、冒险投资，豪放型', fortuneHint: '财运大起大落，敢为者得', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '乙卯': { jiazi: '乙卯', nayin: '大溪水', element: '水', image: '水在木地，水木清华', classicalText: '甲寅乙卯，气出阳明，水势恃源，东流滔注，其势浸大，故曰大溪水', characteristics: '性格温和儒雅，文采斐然', favorable: '喜金生水，喜木泄秀', unfavorable: '忌土多浊水，忌火旺蒸散', careerHint: '宜文学教育、出版传媒，文雅型', fortuneHint: '财运以文取财，清贵之命', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '壬戌': { jiazi: '壬戌', nayin: '大海水', element: '水', image: '水势极旺，如大海浩瀚', classicalText: '壬戌癸亥，天门之地，气归闭塞，水历遍而不趋，势归乎宁谧之位，来之不穷，纳之不溢，乃曰大海水也', characteristics: '性格宽宏大量，胸怀天下，包容万物', favorable: '喜金生水源，喜木泄秀', unfavorable: '忌土多浊水，忌火旺蒸干', careerHint: '宜国际贸易、航海事业，宏大型', fortuneHint: '财运宏大，适合大规模经营', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '癸亥': { jiazi: '癸亥', nayin: '大海水', element: '水', image: '水之极处，汪洋无际', classicalText: '壬戌癸亥，天门之地，气归闭塞，水历遍而不趋，势归乎宁谧之位，来之不穷，纳之不溢，乃曰大海水也', characteristics: '性格深沉广博，智慧如海', favorable: '喜金生水，喜木泄秀', unfavorable: '忌土旺堵水，忌火旺蒸干', careerHint: '宜哲学宗教、深学研究，智慧渊博型', fortuneHint: '财运深厚，不可限量', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  // ── 火六组 ──
  '丙寅': { jiazi: '丙寅', nayin: '炉中火', element: '火', image: '火势集中，力量专一，宜炼金成器', classicalText: '丙寅丁卯，气渐发辉，因薪而显，阴阳为治，天地为炉，乃曰炉中火也', characteristics: '性格热情专注，精力集中，有熔炼之力', favorable: '喜木生火，喜金受炼成器', unfavorable: '忌水旺灭火，忌土多晦火', careerHint: '宜冶炼制造、烹饪行业，专注型', fortuneHint: '财运集中有力，一门深入则大成', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '丁卯': { jiazi: '丁卯', nayin: '炉中火', element: '火', image: '火得木生，炉火纯青', classicalText: '丙寅丁卯，气渐发辉，因薪而显，阴阳为治，天地为炉，乃曰炉中火也', characteristics: '性格温文尔雅，内心热烈', favorable: '喜木生火，喜金受炼', unfavorable: '忌水灭火，忌土晦光', careerHint: '宜教育文化、技术研发，精研型', fortuneHint: '财运稳健，以技术取胜', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '甲戌': { jiazi: '甲戌', nayin: '山头火', element: '火', image: '火在山头，光芒远照', classicalText: '甲戌乙亥谓之山头火者，山乃藏形，头乃投光，内明外暗，隐而不显，飞光投乾，归于休息之中，故曰山头火也', characteristics: '性格豪迈奔放，志向高远，名声远扬', favorable: '喜木生火，喜金映辉', unfavorable: '忌水灭火，忌土晦光', careerHint: '宜政治演艺、公众人物，远照型', fortuneHint: '财运来势猛，名利远播', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '乙亥': { jiazi: '乙亥', nayin: '山头火', element: '火', image: '火遇水地，需木通关', classicalText: '甲戌乙亥谓之山头火者，山乃藏形，头乃投光，内明外暗，隐而不显，飞光投乾，归于休息之中，故曰山头火也', characteristics: '性格外热内冷，表里不一', favorable: '喜木通关，喜火暖局', unfavorable: '忌水旺灭火，忌金多泄火', careerHint: '宜外交谈判、协调工作，调和型', fortuneHint: '财运起伏，需善于调和', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '丙申': { jiazi: '丙申', nayin: '山下火', element: '火', image: '火在山下，如地热熔岩', classicalText: '丙申丁酉，气息形藏，势力韬光，龟缩兑位，力微体弱，明不及远，乃曰山下火也', characteristics: '性格外表平静内心热烈，潜力巨大', favorable: '喜木生火，喜土适度', unfavorable: '忌水旺灭火，忌金多泄火', careerHint: '宜地下工程、矿业开发，潜力型', fortuneHint: '财运暗藏爆发力，不鸣则已', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '丁酉': { jiazi: '丁酉', nayin: '山下火', element: '火', image: '火炼金明，交相辉映', classicalText: '丙申丁酉，气息形藏，势力韬光，龟缩兑位，力微体弱，明不及远，乃曰山下火也', characteristics: '性格精明干练，善于理财', favorable: '喜木生火，喜金映辉', unfavorable: '忌水灭火，忌土晦光', careerHint: '宜金融投资、珠宝行业，精明型', fortuneHint: '财运好，善于投资获利', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '戊子': { jiazi: '戊子', nayin: '霹雳火', element: '火', image: '火势猛烈，如雷电交加', classicalText: '戊子己丑何以取象霹雳火？盖气在一阳，形居水位，水中之火，非神龙则无，故曰霹雳火', characteristics: '性格暴烈急躁，行动力极强', favorable: '喜木生火，喜水既济', unfavorable: '忌水旺灭火，忌土多晦火', careerHint: '宜军事体育、竞技行业，猛烈型', fortuneHint: '财运大起大落，一夜暴富或暴贫', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '己丑': { jiazi: '己丑', nayin: '霹雳火', element: '火', image: '火在土中，蕴而不发', classicalText: '戊子己丑何以取象霹雳火？盖气在一阳，形居水位，水中之火，非神龙则无，故曰霹雳火', characteristics: '性格沉稳中藏烈性，一触即发', favorable: '喜木生火，喜金泄秀', unfavorable: '忌水灭火，忌土多晦火', careerHint: '宜爆破工程、能源行业，蕴藏型', fortuneHint: '财运暗藏爆发力，厚积薄发', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '甲辰': { jiazi: '甲辰', nayin: '覆灯火', element: '火', image: '火势微弱，如灯之照', classicalText: '甲辰乙巳，气形盛地，势定高冈，传明继晦，子母相承，乃曰覆灯火也', characteristics: '性格内敛含蓄，才华深藏', favorable: '喜木生火，喜油添续', unfavorable: '忌风吹灭（忌水），忌土晦光', careerHint: '宜夜间工作、学术研究，灯照型', fortuneHint: '财运平稳但不大，细水长流', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '乙巳': { jiazi: '乙巳', nayin: '覆灯火', element: '火', image: '灯遇火地，光辉倍增', classicalText: '甲辰乙巳，气形盛地，势定高冈，传明继晦，子母相承，乃曰覆灯火也', characteristics: '性格内秀外明，才华得以展现', favorable: '喜木生火，喜火助势', unfavorable: '忌水灭火，忌金多泄火', careerHint: '宜文艺展示、灯光设计，辉映型', fortuneHint: '财运得助力而增辉', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '戊午': { jiazi: '戊午', nayin: '天上火', element: '火', image: '火势极旺，如太阳当空', classicalText: '戊午己未，气过阳宫，重离相会，炳灵交光，发辉炎上，乃曰天上火也', characteristics: '性格光明磊落，热情洋溢，领导力强', favorable: '喜木生火，喜水既济', unfavorable: '忌水旺灭火，忌金多泄火', careerHint: '宜政界领袖、公众人物，光明型', fortuneHint: '财运极旺，如日中天', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '己未': { jiazi: '己未', nayin: '天上火', element: '火', image: '火在天上，余晖照耀', classicalText: '戊午己未，气过阳宫，重离相会，炳灵交光，发辉炎上，乃曰天上火也', characteristics: '性格温暖宽厚，善于照顾他人', favorable: '喜木生火，喜金映辉', unfavorable: '忌水灭火，忌土晦光', careerHint: '宜社会福利、慈善事业，照耀型', fortuneHint: '财运温暖稳定，惠及众人', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  // ── 土六组 ──
  '庚午': { jiazi: '庚午', nayin: '路旁土', element: '土', image: '土在路旁，任人践踏，实用之土', classicalText: '庚午辛未，气当承形，物以路彰，有形可质，有物可彰，乃曰路傍土也', characteristics: '性格务实勤劳，任劳任怨', favorable: '喜火暖土，喜金泄秀', unfavorable: '忌木旺克土，忌水多冲散', careerHint: '宜基础建设、交通行业，实用型', fortuneHint: '财运靠勤劳积累，脚踏实地', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '辛未': { jiazi: '辛未', nayin: '路旁土', element: '土', image: '土得金泄，质地精良', classicalText: '庚午辛未，气当承形，物以路彰，有形可质，有物可彰，乃曰路傍土也', characteristics: '性格细腻精致，善于细节处理', favorable: '喜火暖土，喜金适度', unfavorable: '忌木旺克土，忌水多冲散', careerHint: '宜精细施工、品质管理，精致型', fortuneHint: '财运稳健，靠品质取胜', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '戊寅': { jiazi: '戊寅', nayin: '城头土', element: '土', image: '土筑城墙，防御坚固', classicalText: '戊寅己卯，气能成物，功以育物，发乎根，壮乎萼蕊，乃曰城头土也', characteristics: '性格稳重可靠，有防御意识，善于守成', favorable: '喜火暖土，喜金泄秀', unfavorable: '忌木旺克土，忌水多冲堒', careerHint: '宜安保防御、地产行业，守护型', fortuneHint: '财运稳固，善于守财', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '己卯': { jiazi: '己卯', nayin: '城头土', element: '土', image: '土遇木克，城墙有损', classicalText: '戊寅己卯，气能成物，功以育物，发乎根，壮乎萼蕊，乃曰城头土也', characteristics: '性格外稳内忧，有危机意识', favorable: '喜火暖土化木，喜金泄秀', unfavorable: '忌木旺克土，忌水多冲散', careerHint: '宜修缮维护、保险行业，修补型', fortuneHint: '财运有波折，需防患未然', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '丙戌': { jiazi: '丙戌', nayin: '屋上土', element: '土', image: '土盖屋顶，庇佑家人', classicalText: '丙戌丁亥，气成物府，事以美圆，阴阳历遍，势得其间，乃曰屋上土也', characteristics: '性格温厚顾家，善于保护他人', favorable: '喜火暖土，喜木适度疏土', unfavorable: '忌水多冲漏，忌金多泄土', careerHint: '宜建筑装修、房产行业，庇佑型', fortuneHint: '财运与房产相关，置业为佳', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '丁亥': { jiazi: '丁亥', nayin: '屋上土', element: '土', image: '土在水上，需防渗漏', classicalText: '丙戌丁亥，气成物府，事以美圆，阴阳历遍，势得其间，乃曰屋上土也', characteristics: '性格谨慎小心，有防患意识', favorable: '喜火暖土，喜金泄秀', unfavorable: '忌水旺冲土，忌木旺克土', careerHint: '宜防水工程、物业管理，防护型', fortuneHint: '财运需谨慎守，防漏财', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '庚子': { jiazi: '庚子', nayin: '壁上土', element: '土', image: '土抹墙壁，装饰美化', classicalText: '庚子辛丑何以取象壁上土？气居闭塞，物尚包藏，掩形遮体，内外不交，故曰壁上土', characteristics: '性格灵活善变，善于装饰', favorable: '喜火暖土，喜金泄秀', unfavorable: '忌水多冲落，忌木旺克土', careerHint: '宜室内装饰、美术设计，美化型', fortuneHint: '财运靠美化增值', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '辛丑': { jiazi: '辛丑', nayin: '壁上土', element: '土', image: '土在金地，质地坚硬', classicalText: '庚子辛丑何以取象壁上土？气居闭塞，物尚包藏，掩形遮体，内外不交，故曰壁上土', characteristics: '性格坚韧不拔，外表朴实', favorable: '喜火暖土，喜木适度', unfavorable: '忌金多泄土，忌水多冲散', careerHint: '宜建筑材料、陶瓷行业，坚实型', fortuneHint: '财运坚实稳固', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '戊申': { jiazi: '戊申', nayin: '大驿土', element: '土', image: '土在驿站，交通要道', classicalText: '戊申己酉，气以归息，物当收敛，龟缩退闲，美而无事，乃曰大驿土也', characteristics: '性格活跃好动，善于交际往来', favorable: '喜火暖土，喜金泄秀', unfavorable: '忌木旺克土，忌水多冲散', careerHint: '宜商业贸易、物流运输，交通型', fortuneHint: '财运靠流动生财', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '己酉': { jiazi: '己酉', nayin: '大驿土', element: '土', image: '土遇金泄，通达四方', classicalText: '戊申己酉，气以归息，物当收敛，龟缩退闲，美而无事，乃曰大驿土也', characteristics: '性格精明干练，善于经营', favorable: '喜火暖土，喜金适度', unfavorable: '忌木旺克土，忌水多冲散', careerHint: '宜商业经营、金融行业，通达型', fortuneHint: '财运通达，善于经营获利', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '丙辰': { jiazi: '丙辰', nayin: '沙中土', element: '土', image: '土在沙中，混合多变', classicalText: '丙辰丁巳，气以承阳，发生已过，成齐未来，乃曰沙中土也', characteristics: '性格灵活多变，善于适应环境', favorable: '喜火暖土，喜木固土', unfavorable: '忌水多冲散，忌金多泄土', careerHint: '宜混合经营、多元投资，多变型', fortuneHint: '财运多变，需灵活应对', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
  '丁巳': { jiazi: '丁巳', nayin: '沙中土', element: '土', image: '土得火暖，质地坚固', classicalText: '丙辰丁巳，气以承阳，发生已过，成齐未来，乃曰沙中土也', characteristics: '性格温暖坚实，有定力', favorable: '喜火暖土，喜金泄秀', unfavorable: '忌水多冲散，忌木旺克土', careerHint: '宜陶瓷工艺、温泉行业，暖固型', fortuneHint: '财运温暖稳固', source: SMT_SOURCE, sourceVerification: SMT_VERIFICATION, sourceUrl: SMT_URL },
};

/** 获取60甲子详细取象 */
/**
 * 取单个纳音的详象（`NAYIN_DETAILED_IMAGES` 查表）。
 *
 * @unwired 已知未接线（B4848）：主链用 `getNayin(柱)` 取纳音名，详象仅供展示扩展；面板/导出当前不列详象。
 */
export function getNayinDetailedImage(jiazi: string): NayinDetailedImage | null {
  return NAYIN_DETAILED_DB[jiazi] || null;
}

/** 获取所有60甲子详细取象 */
/**
 * 取全部纳音详象表。
 *
 * @unwired 已知未接线（B4848）：同上（全表查询器）；若将来要做「纳音详象」面板，从这里接。
 */
export function getAllNayinDetailedImages(): Record<string, NayinDetailedImage> {
  return { ...NAYIN_DETAILED_DB };
}

// ═══════════════════════════════════════════
// 三元分论法
// ═══════════════════════════════════════════

/** 十二长生状态判定（B2885 导出供紫微卷三纳音篇复用） */
export function getChangshengState(element: string, zhi: string): string {
  const states: Record<string, Record<string, string>> = {
    '金': { '巳': '长生', '午': '沐浴', '未': '冠带', '申': '临官', '酉': '帝旺', '戌': '衰', '亥': '病', '子': '死', '丑': '墓', '寅': '绝', '卯': '胎', '辰': '养' },
    '木': { '亥': '长生', '子': '沐浴', '丑': '冠带', '寅': '临官', '卯': '帝旺', '辰': '衰', '巳': '病', '午': '死', '未': '墓', '申': '绝', '酉': '胎', '戌': '养' },
    '水': { '申': '长生', '酉': '沐浴', '戌': '冠带', '亥': '临官', '子': '帝旺', '丑': '衰', '寅': '病', '卯': '死', '辰': '墓', '巳': '绝', '午': '胎', '未': '养' },
    '火': { '寅': '长生', '卯': '沐浴', '辰': '冠带', '巳': '临官', '午': '帝旺', '未': '衰', '申': '病', '酉': '死', '戌': '墓', '亥': '绝', '子': '胎', '丑': '养' },
    '土': { '寅': '长生', '卯': '沐浴', '辰': '冠带', '巳': '临官', '午': '帝旺', '未': '衰', '申': '病', '酉': '死', '戌': '墓', '亥': '绝', '子': '胎', '丑': '养' },
  };
  return states[element]?.[zhi] || '未知';
}

const STATE_SCORES: Record<string, number> = {
  '长生': 80, '沐浴': 65, '冠带': 70, '临官': 85, '帝旺': 90,
  '衰': 45, '病': 35, '死': 20, '墓': 30, '绝': 15, '胎': 50, '养': 55,
};

/**
 * 三元分论法分析
 * 干为禄（天元）、支为命（地元）、纳音为身（人元）
 * 三元比较：主胜于本多出资荫，本胜于主当自卓立
 */
export function analyzeSanyuan(chart: MinimalChart): SanyuanAnalysis {
  const dayGZ = chart.day.ganzhi;
  const dayGan = dayGZ[0];
  const dayZhi = dayGZ[1];
  const dayNayin = NAYIN_MAP[dayGZ] || '未知';

  const tgElement = FIVE_ELEMENTS[dayGan as keyof typeof FIVE_ELEMENTS] || '';
  const dzElement = FIVE_ELEMENTS[dayZhi as keyof typeof FIVE_ELEMENTS] || '';
  const nyElement = nayinElem(dayNayin);

  // 三元状态（以日支判定）
  const tgState = getChangshengState(tgElement, dayZhi);
  const dzState = getChangshengState(dzElement, dayZhi);
  const nyState = getChangshengState(nyElement, dayZhi);

  // B3911：旧写法 `|| 50` 会把"状态没查到"换算成"中等/根基一般"这种**具体判断**，
  // 还会让"主胜于本/本胜于主"的裁断凭空成立（50 vs 30 ⇒ 判主胜）。
  const tgScore = STATE_SCORES[tgState];
  const dzScore = STATE_SCORES[dzState];
  const nyScore = STATE_SCORES[nyState];
  if (tgScore === undefined || dzScore === undefined || nyScore === undefined) {
    return {
      tianganLu: {
        element: tgElement,
        state: tgState,
        analysis: `日干${dayGan}(${tgElement})的长生状态「${tgState}」未在评分表中，本元不做旺衰裁断。`,
      },
      dizhiMing: {
        element: dzElement,
        state: dzState,
        analysis: `日支${dayZhi}(${dzElement})的长生状态「${dzState}」未在评分表中，本元不做旺衰裁断。`,
      },
      nayinShen: {
        element: nyElement,
        state: nyState,
        analysis: `纳音${dayNayin}(${nyElement})的长生状态「${nyState}」未在评分表中，本元不做旺衰裁断。`,
      },
      comparison: '三元状态未全部解析，主本强弱与纳音身元**不作裁断**（缺数据不给结论）',
      overallScore: null,
      resolved: false,
    };
  }

  // 主（天元干禄）vs 本（地元支命）
  let comparison = '';
  if (tgScore > dzScore + 10) {
    comparison = '主胜于本，多出资荫。天干禄元强于地支命元，得祖荫父辈之力，早年顺遂。';
  } else if (dzScore > tgScore + 10) {
    comparison = '本胜于主，当自卓立。地支命元强于天干禄元，需白手起家，中年后发达。';
  } else {
    comparison = '主本相当，自力更生。天干地支力量均衡，一生平稳，靠自己努力。';
  }

  // 人元（纳音身）与主本比较
  if (nyScore > Math.max(tgScore, dzScore) + 10) {
    comparison += '纳音身元最旺，内在修为深厚，大器晚成。';
  } else if (nyScore < Math.min(tgScore, dzScore) - 10) {
    comparison += '纳音身元最弱，需注重内在修养，补足短板。';
  }

  const overallScore = Math.round((tgScore + dzScore + nyScore) / 3);

  return {
    tianganLu: {
      element: tgElement,
      state: tgState,
      analysis: `日干${dayGan}(${tgElement})居${tgState}之地，禄元${tgScore >= 70 ? '旺相' : tgScore >= 40 ? '中等' : '衰弱'}，主${tgScore >= 70 ? '得祖荫助力' : tgScore >= 40 ? '自力更生' : '需艰苦奋斗'}。`,
    },
    dizhiMing: {
      element: dzElement,
      state: dzState,
      analysis: `日支${dayZhi}(${dzElement})居${dzState}之地，命元${dzScore >= 70 ? '旺相' : dzScore >= 40 ? '中等' : '衰弱'}，主${dzScore >= 70 ? '根基深厚' : dzScore >= 40 ? '根基一般' : '根基薄弱'}。`,
    },
    nayinShen: {
      element: nyElement,
      state: nyState,
      analysis: `纳音${dayNayin}(${nyElement})居${nyState}之地，身元${nyScore >= 70 ? '旺相' : nyScore >= 40 ? '中等' : '衰弱'}，主${nyScore >= 70 ? '内在修为深厚' : nyScore >= 40 ? '内在一般' : '需修身养性'}。`,
    },
    comparison,
    overallScore,
    resolved: true,
  };
}
