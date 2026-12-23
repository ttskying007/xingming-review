/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 八字大运详批引擎 (Bazi Dayun Detailed Analysis Engine)
 *
 * 为每步大运生成完整详批：
 *   - 十神分析（天干十神 + 地支藏干主气十神 + 组合分析）
 *   - 大运神煞（大运干支引入的神煞）
 *   - 与原局四柱关系（生/克/合/冲/刑/害）
 *   - 用神匹配（喜/忌/闲/仇）
 *   - 逐年概要（10年流年评分与摘要）
 *   - 综合评分、总结与建议
 *
 * 依赖：bazi_engine（排盘、十神、神煞）、bazi_scoring（喜忌、评分）
 */

import {
  type BaziChart,
  type PillarData,
  getTenGod,
  get60Ganzhi,
  ZHI_CANG_GAN,
  calculatePillarShensha,
  getTwelveChangsheng,
} from "./bazi_engine.ts";
import { assessGaotou } from "./bazi_gaotou.ts"; // B1593 盖头说
import {
  type BaziScoring,
  type DayunScore,
  getXiJiElements,
  SAN_HE,
} from "./bazi_scoring.ts";
import { splitDayunHalves, type DayunHalf } from "./bazi_dayun_split.ts";
import { TIANGAN, BRANCHES as DIZHI, CLASH_MAP } from "../constants.ts";
import {
  SHENG_MAP, KE_MAP, getElement, elementThatGeneratesMe,
} from "./bazi_wuxing_utils.ts";
import {
  getNayin, getNayinElement,
} from "./bazi_nayin.ts";

// ============================================================
// 一、接口定义（含 Task #307 深化分析接口）
// ============================================================

/** 重点流年详批 */
export interface LiunianDetail {
  year: number;
  age: number;
  liunianGanZhi: string;
  score: number;
  shishen: string;             // 流年天干十神
  shensha: string[];           // 流年神煞
  relationWithYear: string;    // 与年柱关系
  relationWithMonth: string;   // 与月柱关系
  relationWithDay: string;     // 与日柱关系
  relationWithHour: string;    // 与时柱关系
  analysis: string;            // 深度分析文本
}

/** 单步大运详批 */
export interface DayunDetail {
  dayunGanZhi: string;            // 大运干支
  startAge: number;
  endAge: number;
  // ── 十二长生阶段 ──
  changshengStage: string;         // 十二长生阶段名（长生/沐浴/冠带/临官/帝旺/衰/病/死/墓/绝/胎/养）
  changshengReading: string;       // 十二长生阶段断语
  // ── 十神分析 ──
  dayunShishen: string;           // 大运天干对日主的十神
  dayunDizhiShishen: string;      // 大运地支藏干主气对日主的十神
  shishenAnalysis: string;        // 十神组合分析
  // ── 上运/下运细分（天干前5年执政 / 地支后5年执政） ──
  halves: DayunHalf[];
  // ── 神煞 ──
  dayunShensha: string[];         // 大运带来的神煞
  // ── 与原局关系 ──
  relations: {
    withYear: string;             // 与年柱关系（生/克/合/冲）
    withMonth: string;            // 与月柱关系
    withDay: string;              // 与日柱关系
    withHour: string;             // 与时柱关系
  };
  // ── 用神匹配 ──
  yongshenMatch: '喜' | '忌' | '闲' | '仇';
  // ── 逐年概要（10年） ──
  yearlyOverview: {
    age: number;
    year: number;
    liunianGanZhi: string;
    score: number;
    summary: string;
    /** B2632：流年×大运天克地冲反吟级警示（enhanceYearlyOverview 填充，可选保兼容原始层） */
    dayunInteraction?: import('./bazi_dayun_full_report.ts').LiunianDayunInteraction;
  }[];
  // ── 综合 ──
  score: number;                  // 大运综合评分 0-100
  summary: string;                // 大运总结
  advice: string;                 // 大运建议
  // ── 增强分析维度（optional） ──
  nayinAnalysis?: string;         // 大运纳音五行分析
  fanyinAnalysis?: string;        // 反吟检测与深度分析
  keyYears?: { best: LiunianDetail; worst: LiunianDetail };  // 重点流年详批
  hiddenRelations?: string;       // 大运与原局暗合/暗冲
  gaotouAnalysis?: { verdict: '吉' | '凶' | '平'; reason: string };  // B1593 盖头说（神峰通考）
}

// ============================================================
// 二、数据表
// ============================================================

/** 天干五合 */
const TIANGAN_HE: Record<string, string> = {
  '甲': '己', '乙': '庚', '丙': '辛', '丁': '壬', '戊': '癸',
  '己': '甲', '庚': '乙', '辛': '丙', '壬': '丁', '癸': '戊',
};

/** 地支六合（B737 收敛单源 constants.ts，B640/B716 延伸） */
import { LIU_HE as DIZHI_HE } from '../constants.ts';

/** 地支六害 */
// B739：LIU_HAI 收敛单源 constants.ts（B737 同构延伸）
import { LIU_HAI as DIZHI_HARM } from '../constants.ts';

/** 十神 → 五行（相对于日主） */
const TENGOD_ELEMENT_MAP: Record<string, string> = {
  '比肩': 'self', '劫财': 'self',
  '食神': 'output', '伤官': 'output',
  '偏财': 'wealth', '正财': 'wealth',
  '七杀': 'power', '正官': 'power',
  '偏印': 'resource', '正印': 'resource',
};

// B716：十神吉凶分类统一消费 geju_dayun_interaction 单源（B640 互锁裁定）
import { TENGOD_JI, TENGOD_XIONG } from './geju_dayun_interaction.ts';

// ============================================================
// 三、辅助函数
// ============================================================

/** 取地支藏干主气 */
function getMainCangGan(zhi: string): string {
  const cangs = ZHI_CANG_GAN[zhi] || [];
  return cangs[0] || '';
}

// ============================================================
// 四、用神匹配判定
// ============================================================

function determineYongshenMatch(
  dayunGan: string,
  dayunZhi: string,
  dayGan: string,
  xiElements: string[],
  jiElements: string[],
  gejuCtx?: { wangshuaiScore: number; shangGuanTou: boolean; yinTou: boolean; fanNi?: { shishangEl: string; motherEl: string; keShishangEl: string; keMotherEl: string } }
): '喜' | '忌' | '闲' | '仇' {
  const ganElement = getElement(dayunGan);
  const zhiElement = getElement(dayunZhi);

  // ── B207 格局取运通道：与 calcDayunScores 维度4 翻转同口径 ──
  // ①伤官佩印（伤官格+身旺+运干印/官杀）②伤官见官（运干官杀+支非印）③杀印相生（身弱+官杀+印支）
  if (gejuCtx) {
    // ── B211 泛溺态干层湿燥之辨（优先于五行集合层）──
    // 语料：潘例用神段「若用丑中己土，非但不能制水，且激水之怒」（己阴土卑湿力薄）
    // vs 岁运段「四十五岁戊申运，以戊字最佳」；滴天髓阋微：戊土「高厚刚燥」，
    // 己土「卑湿之体」——制泛之行（土）运干分阳戊（堤岸止水→喜）/阴己（卑湿激怒→忌）。
    const fn = gejuCtx.fanNi;
    if (fn) {
      const gEl = getElement(dayunGan);
      if (gEl === fn.keShishangEl && gEl !== '') {
        if (dayunGan === '戊') return '喜'; // 阳土堤岸止水（潘例「以戊字最佳」）
        if (dayunGan === '己') return '忌'; // 阴土卑湿激怒（潘例「非但不能制水且激水之怒」）
      }
      if (gEl === fn.motherEl || gEl === fn.shishangEl) {
        // 助泛/泛溺之行运干本忌，但「运贵在於支取」（神峰通考，B206 已引）：
        // 支为救神（制泛行/断源行/泄泛行）时干坏支救判喜（潘例庚戌「戌中藏火土」快婿应期）；
        // 支同属泛溺面则判忌（潘例辛亥「及笄应多周折」）。
        const zEl = getElement(dayunZhi);
        const caiEl = (() => { // 泄食伤行（食伤之子）
          for (const el of ['金', '木', '水', '火', '土']) {
            if (el !== fn.shishangEl && elementThatGeneratesMe(el) === fn.shishangEl) return el;
          }
          return '';
        })();
        if (zEl && (zEl === fn.keShishangEl || zEl === fn.keMotherEl || zEl === caiEl)) return '喜';
        return '忌';
      }
    }
    const ganGodG = getTenGod(dayGan, dayunGan);
    const zhiMainG = (ZHI_CANG_GAN[dayunZhi] || [])[0];
    const zhiGodG = zhiMainG ? getTenGod(dayGan, zhiMainG) : '';
    const zhiIsYinG = ['正印', '偏印'].includes(zhiGodG);
    if (gejuCtx.shangGuanTou && gejuCtx.yinTou && gejuCtx.wangshuaiScore >= 60) {
      if (['正印', '偏印'].includes(ganGodG)) return '喜'; // 运喜逢印
      if (['正官', '七杀'].includes(ganGodG)) return zhiIsYinG ? '喜' : '忌'; // 官煞生印续格吉/伤官见官凶
    } else if (gejuCtx.wangshuaiScore <= 40 && ['正官', '七杀'].includes(ganGodG) && zhiIsYinG) {
      return '喜'; // 杀印相生功名显达
    }
  }

  // 十神角度辅助判断
  const ganGod = getTenGod(dayGan, dayunGan);
  const isJiGod = TENGOD_JI.includes(ganGod);
  const isXiongGod = TENGOD_XIONG.includes(ganGod);

  let xiCount = 0;
  let jiCount = 0;

  if (xiElements.includes(ganElement)) xiCount++;
  if (xiElements.includes(zhiElement)) xiCount++;
  if (jiElements.includes(ganElement)) jiCount++;
  if (jiElements.includes(zhiElement)) jiCount++;

  // 十神吉凶加权
  if (isJiGod && xiCount > 0) xiCount++;
  if (isXiongGod && jiCount > 0) jiCount++;

  if (xiCount >= 2) return '喜';
  if (jiCount >= 2) return '忌';
  if (xiCount > jiCount) return '喜';
  if (jiCount > xiCount) return '忌';
  // 食伤泄身有情但不算核心喜忌时为"闲"
  const godCategory = TENGOD_ELEMENT_MAP[ganGod];
  if (godCategory === 'output') return '闲';
  // 官杀克身但不属喜忌时为"仇"
  if (godCategory === 'power' && jiElements.length > 0) return '仇';
  return '闲';
}

// ============================================================
// 五、大运与原局单柱关系分析
// ============================================================

function analyzeSinglePillarRelation(
  dayunGan: string,
  dayunZhi: string,
  pillar: PillarData,
  pillarName: string
): string {
  const dayunGanEl = getElement(dayunGan);
  const dayunZhiEl = getElement(dayunZhi);
  const pillarGanEl = getElement(pillar.gan);
  const pillarZhiEl = getElement(pillar.zhi);
  const parts: string[] = [];

  // 天干关系
  if (TIANGAN_HE[dayunGan] === pillar.gan) {
    parts.push(`${dayunGan}${pillar.gan}合`);
  } else if (dayunGanEl && pillarGanEl) {
    if (SHENG_MAP[dayunGanEl] === pillarGanEl) parts.push(`${dayunGan}生${pillar.gan}`);
    else if (KE_MAP[dayunGanEl] === pillarGanEl) parts.push(`${dayunGan}克${pillar.gan}`);
    else if (SHENG_MAP[pillarGanEl] === dayunGanEl) parts.push(`${pillar.gan}生${dayunGan}`);
    else if (KE_MAP[pillarGanEl] === dayunGanEl) parts.push(`${pillar.gan}克${dayunGan}`);
  }

  // 地支关系
  if (DIZHI_HE[dayunZhi] === pillar.zhi) {
    parts.push(`${dayunZhi}${pillar.zhi}合`);
  } else if (CLASH_MAP[dayunZhi] === pillar.zhi) {
    parts.push(`${dayunZhi}${pillar.zhi}冲`);
  } else if (DIZHI_HARM[dayunZhi] === pillar.zhi) {
    parts.push(`${dayunZhi}${pillar.zhi}害`);
  }
  // 三刑检查
  const xingPairs: [string[], string][] = [
    [['寅', '巳', '申'], '无恩之刑'],
    [['丑', '戌', '未'], '恃势之刑'],
  ];
  for (const [group, desc] of xingPairs) {
    if (group.includes(dayunZhi) && group.includes(pillar.zhi) && dayunZhi !== pillar.zhi) {
      parts.push(`${dayunZhi}${pillar.zhi}刑(${desc})`);
    }
  }
  // 子卯相刑
  if ((dayunZhi === '子' && pillar.zhi === '卯') || (dayunZhi === '卯' && pillar.zhi === '子')) {
    parts.push(`${dayunZhi}${pillar.zhi}刑(无礼之刑)`);
  }
  // 自刑
  if (dayunZhi === pillar.zhi && ['辰', '午', '酉', '亥'].includes(dayunZhi)) {
    parts.push(`${dayunZhi}${pillar.zhi}自刑`);
  }
  // 伏吟（干支完全相同）
  if (dayunGan === pillar.gan && dayunZhi === pillar.zhi) {
    parts.push(`伏吟${pillarName}`);
  }

  return parts.length > 0 ? parts.join('、') : `${pillarName}：无特殊关系`;
}

// ============================================================
// 六、十神组合分析
// ============================================================

function analyzeShishenCombination(
  dayGan: string,
  dayunGanGod: string,
  dayunZhiMainGod: string,
  chart: BaziChart
): string {
  const parts: string[] = [];

  // 基础组合描述
  parts.push(`天干${dayunGanGod}、地支${dayunZhiMainGod}`);

  // 与原局十神的交互
  const stemGods = [chart.year.gan, chart.month.gan, chart.hour.gan]
    .filter(g => g !== dayGan)
    .map(g => getTenGod(dayGan, g));

  // 财星互动
  const hasCai = stemGods.includes('正财') || stemGods.includes('偏财');
  if (['比肩', '劫财'].includes(dayunGanGod) && hasCai) {
    parts.push('比劫夺财，财运受损');
  }
  if (['食神', '伤官'].includes(dayunGanGod) && hasCai) {
    parts.push('食伤生财，财运亨通');
  }

  // 官杀互动
  const hasGuan = stemGods.includes('正官') || stemGods.includes('七杀');
  if (['食神', '伤官'].includes(dayunGanGod) && hasGuan) {
    parts.push('伤官见官，仕途有阻');
  }
  if (['正财', '偏财'].includes(dayunGanGod) && hasGuan) {
    parts.push('财生官杀，利于仕途');
  }

  // 印星互动
  const hasYin = stemGods.includes('正印') || stemGods.includes('偏印');
  if (['正印', '偏印'].includes(dayunGanGod) && !hasYin) {
    parts.push('大运补印，学业/贵人运增');
  }

  // 天干地支同气
  if (dayunGanGod === dayunZhiMainGod) {
    parts.push('干支同气，力量倍增');
  }

  // 天干生地支（干支气势连贯）
  if (dayunGanGod === dayunZhiMainGod) {
    // already handled via 干支同气
  }

  return parts.join('；');
}

// ============================================================
// 七、流年评分计算
// ============================================================

function calculateLiunianScore(
  dayunBaseScore: number,
  yearGan: string,
  yearZhi: string,
  xiElements: string[],
  jiElements: string[],
  dayGan: string,
  chart?: BaziChart
): number {
  const yearGanEl = getElement(yearGan);
  const yearZhiEl = getElement(yearZhi);
  let modifier = 0;
  const isSoft = xiElements.length > 0 && jiElements.length > 0;

  // 五行喜忌修正（提升系数到±0.12）
  if (xiElements.includes(yearGanEl)) modifier += Math.round(dayunBaseScore * 0.12);
  if (xiElements.includes(yearZhiEl)) modifier += Math.round(dayunBaseScore * 0.12);
  if (jiElements.includes(yearGanEl)) modifier -= Math.round(dayunBaseScore * 0.12);
  if (jiElements.includes(yearZhiEl)) modifier -= Math.round(dayunBaseScore * 0.12);

  // 十神吉凶修正
  const yearGod = getTenGod(dayGan, yearGan);
  if (TENGOD_JI.includes(yearGod)) modifier += 5;
  if (TENGOD_XIONG.includes(yearGod)) modifier -= 5;

  // 流年与原局直接关系修正
  if (chart) {
    // 流年冲日支: -8分
    if (CLASH_MAP[yearZhi] === chart.day.zhi) modifier -= 8;
    // 流年合日支: +8分
    const zhiHeMap: Record<string, string> = {
      '子': '丑', '丑': '子', '寅': '亥', '卯': '戌',
      '辰': '酉', '巳': '申', '午': '未', '未': '午',
      '申': '巳', '酉': '辰', '戌': '卯', '亥': '寅',
    };
    if (zhiHeMap[yearZhi] === chart.day.zhi) modifier += 8;
    // 流年与原局年柱天克地冲: -10分
    const yearPillarGanEl = getElement(chart.year.gan);
    if (yearGanEl && yearPillarGanEl) {
      const isTianKe = (yearGanEl !== yearPillarGanEl) && (
        (KE_MAP[yearGanEl] === yearPillarGanEl) || (KE_MAP[yearPillarGanEl] === yearGanEl)
      );
      const isDiChong = CLASH_MAP[yearZhi] === chart.year.zhi;
      if (isTianKe && isDiChong) modifier -= 10;
    }
  }

  // 中和局微调（不再是几乎无差异的微幅波动）
  if (!isSoft && xiElements.length === 0 && jiElements.length === 0) {
    modifier += Math.round(Math.sin(yearGan.charCodeAt(0) * 137 + yearZhi.charCodeAt(0) * 53) * 5);
  }

  const score = dayunBaseScore + modifier;
  return Math.max(0, Math.min(100, score));
}

// ============================================================
// 八、流年摘要生成
// ============================================================

function generateYearlySummary(
  liunianGanZhi: string,
  score: number,
  dayGan: string,
  dayunGan: string,
  dayunZhi: string
): string {
  const gan = liunianGanZhi[0];
  const zhi = liunianGanZhi[1];
  const yearGod = getTenGod(dayGan, gan);
  const yearElement = getElement(gan);
  const dayunElement = getElement(dayunGan);
  const parts: string[] = [];

  // 十神主题
  const godThemes: Record<string, string> = {
    '比肩': '合作竞争增多', '劫财': '防破财或人际纠纷',
    '食神': '创造力旺盛，口福佳', '伤官': '求变心切，言辞锋利',
    '偏财': '偏财运起，意外之财', '正财': '正财稳固，薪资有望',
    '七杀': '压力与挑战并存', '正官': '事业运上升，贵人提携',
    '偏印': '学习新技能，灵感涌现', '正印': '学业/证书/母亲相关好事',
  };
  parts.push(godThemes[yearGod] || `${yearGod}年`);

  // 评分等级
  if (score >= 80) parts.push('运势上佳');
  else if (score >= 65) parts.push('运势平稳向好');
  else if (score >= 50) parts.push('运势中等');
  else if (score >= 35) parts.push('运势低迷，宜守不宜攻');
  else parts.push('运势较差，需韬光养晦');

  // 与大运关系
  if (SHENG_MAP[yearElement] === dayunElement) {
    parts.push('流年生大运，顺势而为');
  } else if (KE_MAP[yearElement] === dayunElement) {
    parts.push('流年克大运，阻力增大');
  }

  return parts.join('，');
}

// ============================================================
// 九、大运总结与建议
// ============================================================

function generateDayunSummary(
  dayunGanZhi: string,
  dayunShishen: string,
  dayunDizhiShishen: string,
  yongshenMatch: string,
  dayunScore: number,
  shensha: string[],
  relations: Record<string, string>,
  shishenAnalysis: string
): string {
  const parts: string[] = [];
  parts.push(`大运${dayunGanZhi}（${dayunShishen}/${dayunDizhiShishen}）`);

  // 用神匹配
  const matchDesc: Record<string, string> = {
    '喜': '大运为喜用，总体吉利顺遂',
    '忌': '大运为忌神，多有阻碍波折',
    '闲': '大运为闲神，影响较小',
    '仇': '大运为仇神，需防暗箭小人',
  };
  parts.push(matchDesc[yongshenMatch] || '');

  // 评分等级
  if (dayunScore >= 80) parts.push('此步大运上佳，宜积极进取');
  else if (dayunScore >= 60) parts.push('此步大运中上，稳步发展');
  else if (dayunScore >= 40) parts.push('此步大运中等，宜守成为主');
  else if (dayunScore >= 20) parts.push('此步大运偏弱，韬光养晦');
  else parts.push('此步大运低迷，蛰伏待机');

  // 神煞影响
  const jiShensha = shensha.filter(s => !['羊刃', '阳刃', '劫煞', '劫杀', '亡神', '空亡',
    '三刑', '大耗', '灾煞', '血刃', '飞刃', '阴刃', '天狗', '病符', '白虎',
    '死符', '天厄', '天哭', '大杀', '勾神', '绞杀', '孤辰', '寡宿',
    '五鬼', '六害', '小耗', '天耗', '地耗', '贯索', '阑干', '飞廉',
    '黄幡', '披头', '擎天', '豹尾', '卷舌', '吞陷', '咸池'].includes(s));
  const xiongShensha = shensha.filter(s => !jiShensha.includes(s));

  if (jiShensha.length > 0) parts.push(`吉神加持：${jiShensha.join('、')}`);
  if (xiongShensha.length > 0) parts.push(`凶煞干扰：${xiongShensha.join('、')}`);

  // 十神分析摘要
  if (shishenAnalysis) parts.push(shishenAnalysis);

  // 关键冲合
  const clashParts = Object.entries(relations)
    .filter(([, r]) => r.includes('冲') || r.includes('合') || r.includes('刑') || r.includes('伏吟'))
    .map(([k, r]) => r);
  if (clashParts.length > 0) parts.push(`关键互动：${clashParts.join('；')}`);

  return parts.join('。') + '。';
}

function generateDayunAdvice(
  dayunShishen: string,
  yongshenMatch: string,
  dayunScore: number,
  shensha: string[]
): string {
  const adviceParts: string[] = [];

  // 基于用神匹配
  if (yongshenMatch === '喜') {
    adviceParts.push('此运为喜用，可大胆进取，把握机遇');
  } else if (yongshenMatch === '忌') {
    adviceParts.push('此运为忌，宜低调保守，避免冒进');
  } else if (yongshenMatch === '仇') {
    adviceParts.push('此运为仇神，防暗箭小人，凡事三思而后行');
  } else {
    adviceParts.push('此运影响较小，顺势而为即可');
  }

  // 基于十神
  const godAdvice: Record<string, string> = {
    '比肩': '注意合作纠纷，防兄弟朋友破财',
    '劫财': '谨防破财、争产、感情第三者介入',
    '食神': '利于创作、饮食、投资，但勿过度享乐',
    '伤官': '才华横溢但口舌是非多，宜收敛锋芒',
    '偏财': '偏财运佳，但来快去快，宜及时锁定利润',
    '正财': '正财稳固，踏实经营方有长远收益',
    '七杀': '压力催生动力，有制化则化权为贵，否则防灾',
    '正官': '利于考试升迁、遵纪守法，忌投机取巧',
    '偏印': '利于学习、研究、玄学修行，防孤独抑郁',
    '正印': '利于学业、置业、婚姻，贵人运佳',
    '日主': '', // 不应出现
  };
  const ga = godAdvice[dayunShishen];
  if (ga) adviceParts.push(ga);

  // 基于神煞
  if (shensha.includes('天乙贵人')) adviceParts.push('贵人运旺，多结交良师益友');
  if (shensha.includes('驿马')) adviceParts.push('驿马星动，出行/搬迁/出差频繁');
  if (shensha.includes('桃花')) adviceParts.push('桃花旺盛，已婚者防外遇');
  if (shensha.includes('羊刃') || shensha.includes('阳刃')) adviceParts.push('羊刃当头，防血光手术、冲动行事');
  if (shensha.includes('空亡')) adviceParts.push('空亡之运，事多虚浮不实，宜修心养性');
  if (shensha.includes('大耗')) adviceParts.push('大耗入运，开支增大，宜节俭理财');
  if (shensha.includes('华盖')) adviceParts.push('华盖入运，利于艺术/宗教/学术');
  if (shensha.includes('天喜') || shensha.includes('红鸾')) adviceParts.push('喜庆之星，利于婚恋添丁');

  return adviceParts.join('。') + '。';
}

// ============================================================
// 九·一、大运纳音五行分析
// ============================================================

/**
 * 分析大运干支纳音五行与原局日干纳音的生克关系
 */
function analyzeDayunNayin(dayunGanZhi: string, chart: BaziChart): string {
  const dayunNayin = getNayin(dayunGanZhi);
  const dayunNayinEl = getNayinElement(dayunNayin);
  const dayNayin = getNayin(chart.day.ganzhi);
  const dayNayinEl = getNayinElement(dayNayin);

  if (!dayunNayinEl || !dayNayinEl) return '';

  const parts: string[] = [];
  parts.push(`大运${dayunGanZhi}纳音「${dayunNayin}」(${dayunNayinEl})，日柱纳音「${dayNayin}」(${dayNayinEl})`);

  if (dayunNayinEl === dayNayinEl) {
    parts.push('纳音比和，大运与自身气场和谐，运势平稳顺遂');
  } else if (SHENG_MAP[dayunNayinEl] === dayNayinEl) {
    parts.push('大运纳音生日柱纳音，得外力滋养，运势渐旺，贵人运佳');
  } else if (SHENG_MAP[dayNayinEl] === dayunNayinEl) {
    parts.push('日柱纳音生大运纳音，自身精力泄耗，宜防过度付出');
  } else if (KE_MAP[dayunNayinEl] === dayNayinEl) {
    parts.push('大运纳音克日柱纳音，外部压力增大，宜韬光养晦');
  } else if (KE_MAP[dayNayinEl] === dayunNayinEl) {
    parts.push('日柱纳音克大运纳音，自身克制运势，事倍功半');
  }

  return parts.join('，') + '。';
}

// ============================================================
// 九·二、反吟检测与深度分析
// ============================================================

/**
 * 反吟 = 大运天干克日干 + 大运地支冲日支（天克地冲）
 * 与伏吟（干支完全相同）区分，反吟主变动、反复、波折
 */
function detectFanyin(dayunGan: string, dayunZhi: string, chart: BaziChart): string {
  const dayGan = chart.day.gan;
  const dayZhi = chart.day.zhi;
  const dayunGanEl = getElement(dayunGan);
  const dayGanEl = getElement(dayGan);

  // 天干相克检测（大运天干克日干 或 日干克大运天干）
  const isTianKe = dayunGanEl && dayGanEl && dayunGanEl !== dayGanEl && (
    KE_MAP[dayunGanEl] === dayGanEl || KE_MAP[dayGanEl] === dayunGanEl
  );
  // 地支相冲检测
  const isDiChong = CLASH_MAP[dayunZhi] === dayZhi;

  if (!isTianKe || !isDiChong) return '';

  const keDirection = KE_MAP[dayunGanEl] === dayGanEl
    ? `大运${dayunGan}(${dayunGanEl})克日干${dayGan}(${dayGanEl})`
    : `日干${dayGan}(${dayGanEl})克大运${dayunGan}(${dayunGanEl})`;

  const parts: string[] = [];
  parts.push(`反吟（天克地冲）：${keDirection}，大运${dayunZhi}冲日支${dayZhi}`);
  parts.push('反吟主变动反复，此运多波折起伏，事业感情易生变故');

  if (KE_MAP[dayunGanEl] === dayGanEl) {
    parts.push('大运天干克日主，外部压力直逼自身，宜守不宜攻');
  } else {
    parts.push('日主克大运天干，自身主动求变，但阻力重重');
  }

  // B2638：大运对年/月/时柱天克地冲展开（B2636 差距②同源语义）——《渊海子平》
  // 「冲破提纲，多亏父母，或是刑、或是离异」「提纲有用，最怕刑冲」；判定口径与流年层
  // liunianPillarFanyinHits 一致（运干与柱干互克 + 运支冲柱支），此处仅追加文字注记。
  const pillarParts: string[] = [];
  let hasTiGang = false;
  const pillarTargets: Array<{ name: string; p: { gan: string; zhi: string } }> = [
    { name: '年柱', p: chart.year },
    { name: '月柱', p: chart.month },
    { name: '时柱', p: chart.hour },
  ];
  for (const { name, p } of pillarTargets) {
    const pEl = getElement(p.gan);
    const ganClash = dayunGanEl && pEl && dayunGanEl !== pEl &&
      (KE_MAP[dayunGanEl] === pEl || KE_MAP[pEl] === dayunGanEl);
    if (ganClash && CLASH_MAP[dayunZhi] === p.zhi) {
      if (name === '月柱') { hasTiGang = true; pillarParts.push('月柱（提纲）'); }
      else pillarParts.push(name);
    }
  }
  if (pillarParts.length > 0) {
    parts.push(hasTiGang
      ? `大运干支亦天克地冲${pillarParts.join('、')}——冲破提纲多亏父母，防根基与六亲宫位动摇（渊海子平）`
      : `大运干支亦天克地冲${pillarParts.join('、')}——防对应宫位六亲波动（渊海子平）`);
  }

  parts.push('建议此运稳中求变，避免冲动决策，防口舌是非');
  return parts.join('，') + '。';
}

// ============================================================
// 九·三、重点流年详批
// ============================================================

/**
 * 选取每步大运中评分最高和最低的各1个流年，做深度分析
 */
function analyzeKeyLiunian(
  yearlyOverview: DayunDetail['yearlyOverview'],
  dayGan: string,
  yearZhi: string,
  dayZhi: string,
  chart: BaziChart
): { best: LiunianDetail; worst: LiunianDetail } | undefined {
  if (yearlyOverview.length === 0) return undefined;

  // 找评分最高和最低的流年
  let bestIdx = 0;
  let worstIdx = 0;
  for (let i = 1; i < yearlyOverview.length; i++) {
    if (yearlyOverview[i].score > yearlyOverview[bestIdx].score) bestIdx = i;
    if (yearlyOverview[i].score < yearlyOverview[worstIdx].score) worstIdx = i;
  }

  const buildDetail = (item: typeof yearlyOverview[0], label: string): LiunianDetail => {
    const lnGan = item.liunianGanZhi[0];
    const lnZhi = item.liunianGanZhi[1];
    const shishen = getTenGod(dayGan, lnGan);
    const lnGanEl = getElement(lnGan);
    const lnZhiEl = getElement(lnZhi);

    // 流年神煞
    const shensha = calculatePillarShensha(lnZhi, yearZhi, dayZhi, dayGan, chart.year.gan, chart.month.zhi);

    // 流年与原局四柱逐一关系
    const relYear = analyzeSinglePillarRelation(lnGan, lnZhi, chart.year, '年柱');
    const relMonth = analyzeSinglePillarRelation(lnGan, lnZhi, chart.month, '月柱');
    const relDay = analyzeSinglePillarRelation(lnGan, lnZhi, chart.day, '日柱');
    const relHour = analyzeSinglePillarRelation(lnGan, lnZhi, chart.hour, '时柱');

    // 深度分析文本
    const analysisParts: string[] = [];
    analysisParts.push(`${label}流年${item.liunianGanZhi}（${item.year}年，${item.age}岁），评分${item.score}`);
    analysisParts.push(`十神${shishen}，五行${lnGanEl}/${lnZhiEl}`);

    // 十神主题
    const godThemes: Record<string, string> = {
      '比肩': '合作竞争增多，兄弟朋友相关事务频繁',
      '劫财': '防破财争产，感情波折，人际纠纷',
      '食神': '创造力旺盛，利于艺术饮食投资',
      '伤官': '求变心切，才华横溢但口舌是非多',
      '偏财': '偏财运起，意外之财，投机需谨慎',
      '正财': '正财稳固，薪资收入有望提升',
      '七杀': '压力与挑战并存，有制化则化权为贵',
      '正官': '事业运上升，贵人提携，利于升迁',
      '偏印': '学习新技能，灵感涌现，利于研究',
      '正印': '学业证书相关好事，贵人运佳',
    };
    analysisParts.push(godThemes[shishen] || `${shishen}主导之年`);

    // 神煞摘要
    if (shensha.length > 0) {
      analysisParts.push(`流年神煞：${shensha.join('、')}`);
    }

    // 关键互动
    const keyRels = [relYear, relMonth, relDay, relHour]
      .filter(r => !r.includes('无特殊关系'));
    if (keyRels.length > 0) {
      analysisParts.push(`关键互动：${keyRels.join('；')}`);
    }

    return {
      year: item.year,
      age: item.age,
      liunianGanZhi: item.liunianGanZhi,
      score: item.score,
      shishen,
      shensha,
      relationWithYear: relYear,
      relationWithMonth: relMonth,
      relationWithDay: relDay,
      relationWithHour: relHour,
      analysis: analysisParts.join('，') + '。',
    };
  };

  return {
    best: buildDetail(yearlyOverview[bestIdx], '最佳'),
    worst: buildDetail(yearlyOverview[worstIdx], '最差'),
  };
}

// ============================================================
// 九·四、大运与原局暗合/暗冲
// ============================================================

/**
 * 分析大运地支与原局天干的暗合，以及大运地支藏干与原局地支藏干的暗冲
 */
function analyzeHiddenRelations(dayunGan: string, dayunZhi: string, chart: BaziChart): string {
  const parts: string[] = [];
  const dayunCangGan = ZHI_CANG_GAN[dayunZhi] || [];
  const pillars: { name: string; gan: string; zhi: string }[] = [
    { name: '年柱', gan: chart.year.gan, zhi: chart.year.zhi },
    { name: '月柱', gan: chart.month.gan, zhi: chart.month.zhi },
    { name: '日柱', gan: chart.day.gan, zhi: chart.day.zhi },
    { name: '时柱', gan: chart.hour.gan, zhi: chart.hour.zhi },
  ];

  // 1. 大运地支藏干与原局天干暗合
  for (const pillar of pillars) {
    for (const cg of dayunCangGan) {
      if (TIANGAN_HE[cg] === pillar.gan) {
        parts.push(`大运${dayunZhi}中${cg}与${pillar.name}天干${pillar.gan}暗合`);
      }
    }
  }

  // 2. 大运地支藏干与原局地支藏干暗冲
  for (const pillar of pillars) {
    const pillarCangGan = ZHI_CANG_GAN[pillar.zhi] || [];
    for (const dcg of dayunCangGan) {
      for (const pcg of pillarCangGan) {
        const dcgEl = getElement(dcg);
        const pcgEl = getElement(pcg);
        if (dcgEl && pcgEl && dcgEl !== pcgEl && (
          KE_MAP[dcgEl] === pcgEl || KE_MAP[pcgEl] === dcgEl
        )) {
          // 只取主气（第一个藏干）的暗冲，避免过多输出
          if (dcg === dayunCangGan[0] && pcg === pillarCangGan[0]) {
            parts.push(`大运${dayunZhi}主气${dcg}与${pillar.name}${pillar.zhi}主气${pcg}暗冲`);
          }
        }
      }
    }
  }

  // 3. 大运天干与原局地支藏干暗合
  for (const pillar of pillars) {
    const pillarCangGan = ZHI_CANG_GAN[pillar.zhi] || [];
    for (const pcg of pillarCangGan) {
      if (TIANGAN_HE[dayunGan] === pcg) {
        parts.push(`大运天干${dayunGan}与${pillar.name}${pillar.zhi}中${pcg}暗合`);
      }
    }
  }

  if (parts.length === 0) return '';
  return '暗合暗冲：' + parts.join('；') + '。暗合主暗中助力或牵绊，暗冲主潜在变动与冲突，需结合全局综合判断。';
}

// ============================================================
// 十、主函数：生成大运详批
// ============================================================

/**
 * 生成每步大运的完整详批
 * @param baziChart 八字排盘数据
 * @param baziScoring 八字五维评分数据（含喜忌神、大运评分等）
 * @returns DayunDetail[]
 */
export function generateDayunDetails(
  baziChart: BaziChart,
  baziScoring: BaziScoring
): DayunDetail[] {
  const dayGan = baziChart.day.gan;
  const xiElements = baziScoring.xiElements;
  const jiElements = baziScoring.jiElements;
  const yearZhi = baziChart.year.zhi;
  const dayZhi = baziChart.day.zhi;
  const yearGan = baziChart.year.gan;
  const monthZhi = baziChart.month.zhi;

  const results: DayunDetail[] = [];

  for (const luck of baziChart.majorLucks) {
    const gan = luck.ganzhi[0];
    const zhi = luck.ganzhi[1];

    // ── 1. 十神分析 ──
    const dayunShishen = getTenGod(dayGan, gan);
    const mainCangGan = getMainCangGan(zhi);
    const dayunDizhiShishen = mainCangGan ? getTenGod(dayGan, mainCangGan) : '';

    // ── 1.5 上运/下运细分（天干前5年 / 地支后5年） ──
    const halves = splitDayunHalves(luck.ganzhi, baziChart);

    // ── 2. 大运神煞 ──
    const dayunShensha = calculatePillarShensha(zhi, yearZhi, dayZhi, dayGan, yearGan, monthZhi);

    // ── 3. 十神组合分析 ──
    const shishenAnalysis = analyzeShishenCombination(dayGan, dayunShishen, dayunDizhiShishen, baziChart);

    // ── 4. 与原局关系 ──
    const relations = {
      withYear: analyzeSinglePillarRelation(gan, zhi, baziChart.year, '年柱'),
      withMonth: analyzeSinglePillarRelation(gan, zhi, baziChart.month, '月柱'),
      withDay: analyzeSinglePillarRelation(gan, zhi, baziChart.day, '日柱'),
      withHour: analyzeSinglePillarRelation(gan, zhi, baziChart.hour, '时柱'),
    };

    // ── 5. 用神匹配 ──
    // B207：传入格局/旺衰上下文，伤官佩印/伤官见官/杀印相生三通道与评分层同口径
    const luTouDet = [baziChart.year.gan, baziChart.month.gan, baziChart.hour.gan];
    let yongshenMatch = determineYongshenMatch(gan, zhi, dayGan, xiElements, jiElements,
      {
        wangshuaiScore: baziScoring.wangshuaiScore,
        shangGuanTou: luTouDet.some(sg => getTenGod(dayGan, sg) === '伤官'),
        yinTou: luTouDet.some(sg => ['正印', '偏印'].includes(getTenGod(dayGan, sg))),
        // B211：泛溺态元数据（B209 通道触发时携带），供干层湿燥之辨
        fanNi: (baziScoring as any).xiJiMeta?.fanNi,
      });
    // B206①：运支会三合局时以局气判（《千里命稿》「迨辰运之曾成水局……宜其平地声雷」）
    // 成局即变：辰运本土，与原局申子凑局后以水论。软喜忌重叠行以纯喜/纯忌为准。
    // B206②：冲提纲为用时判忌（《渊海》「月令提纲不可冲」；韦判「寅运冲申终属不利」），
    // 纯喜用才判忌（软重叠行不罚——兰英史辛丑真值校准）。
    {
      const otherZhis = [baziChart.year.zhi, baziChart.month.zhi, baziChart.day.zhi, baziChart.hour.zhi];
      const formedSanhe = SAN_HE.find(sh => sh.branches.includes(zhi)
        && sh.branches.filter(b => b !== zhi && otherZhis.includes(b)).length === 2);
      if (formedSanhe) {
        const isXi = xiElements.includes(formedSanhe.element) && !jiElements.includes(formedSanhe.element);
        const isJi = jiElements.includes(formedSanhe.element) && !xiElements.includes(formedSanhe.element);
        // 运贵在支取（《神峰通考》明文）；《滴天髓阐微》「运途乃我所临之地，故以地支为重。
        // 要天干不背，相生相扶为美」——成局后局气主导，天干相背（如丙辰运丙火忌干）
        // 不夺局气之吉（韦判「迨辰运之曾成水局……宜其平地声雷」同口径）。
        if (isXi) yongshenMatch = '喜';
        else if (isJi) yongshenMatch = '忌';
      } else if (CLASH_MAP[zhi] === baziChart.month.zhi) {
        const monthMainEl = getElement((ZHI_CANG_GAN[baziChart.month.zhi] || [])[0] || '');
        if (xiElements.includes(monthMainEl) && !jiElements.includes(monthMainEl)) yongshenMatch = '忌';
      }
    }

    // ── 6. 综合评分 ──
    // 从 baziScoring.dayunScores 获取基础分
    const matchingDayun = baziScoring.dayunScores.find(
      ds => ds.ganZhi === luck.ganzhi
    );
    let dayunBaseScore = matchingDayun
      ? matchingDayun.score
      : Math.round(baziScoring.dayunScores.reduce((a, d) => a + d.score, 0) / Math.max(1, baziScoring.dayunScores.length));

    // 神煞修正（±10 范围）
    let shenshaModifier = 0;
    for (const ss of dayunShensha) {
      const jiList = ['天乙贵人', '禄神', '禄勋', '驿马', '将星', '文昌',
        '华盖', '天喜', '红鸾', '国印', '天厨', '天贵', '玉贵',
        '岁合', '岁殿', '岁驾', '天德', '月德', '紫微'];
      if (jiList.includes(ss)) shenshaModifier += 2;
      const xiongList = ['羊刃', '阳刃', '劫煞', '劫杀', '亡神', '桃花',
        '空亡', '大耗', '灾煞', '三刑', '血刃', '飞刃', '阴刃',
        '天狗', '病符', '白虎', '死符'];
      if (xiongList.includes(ss)) shenshaModifier -= 2;
    }
    shenshaModifier = Math.max(-10, Math.min(10, shenshaModifier));

    // 用神匹配修正
    let yongshenModifier = 0;
    if (yongshenMatch === '喜') yongshenModifier = 10;
    else if (yongshenMatch === '忌') yongshenModifier = -10;
    else if (yongshenMatch === '仇') yongshenModifier = -5;

    // 冲合修正
    let relationModifier = 0;
    const allRelations = Object.values(relations).join(' ');
    if (allRelations.includes('冲')) relationModifier -= 5;
    if (allRelations.includes('合')) relationModifier += 5;
    if (allRelations.includes('刑')) relationModifier -= 3;
    if (allRelations.includes('伏吟')) relationModifier -= 3;
    relationModifier = Math.max(-10, Math.min(10, relationModifier));

    const dayunScore = Math.max(0, Math.min(100,
      Math.round(dayunBaseScore + shenshaModifier + yongshenModifier + relationModifier)
    ));

    // ── 7. 逐年概要 ──
    const yearlyOverview: DayunDetail['yearlyOverview'] = [];
    for (let i = 0; i < 10; i++) {
      const year = luck.startYear + i;
      const age = luck.age + i;
      const yearIdx = (((year - 4) % 60) + 60) % 60;
      const liunianGanZhi = get60Ganzhi(yearIdx);
      const yearGanChar = liunianGanZhi[0];
      const yearZhiChar = liunianGanZhi[1];

      const lnScore = calculateLiunianScore(
        dayunScore, yearGanChar, yearZhiChar, xiElements, jiElements, dayGan, baziChart
      );

      const summary = generateYearlySummary(
        liunianGanZhi, lnScore, dayGan, gan, zhi
      );

      yearlyOverview.push({
        age,
        year,
        liunianGanZhi,
        score: lnScore,
        summary,
      });
    }

    // ── 8. 总结与建议 ──
    const summary = generateDayunSummary(
      luck.ganzhi, dayunShishen, dayunDizhiShishen,
      yongshenMatch, dayunScore, dayunShensha, relations, shishenAnalysis
    );
    const advice = generateDayunAdvice(dayunShishen, yongshenMatch, dayunScore, dayunShensha);

    // ── 十二长生阶段 ──
    const changshengStage = getTwelveChangsheng(dayGan, zhi);
    const changshengReadingsMap: Record<string, string> = {
      '长生': '主有创建作新之事，万物萌发之象',
      '沐浴': '主桃花、变动、不稳定',
      '冠带': '主学业有成，名声渐起',
      '临官': '主兴盛快乐，发福进财',
      '帝旺': '主鼎盛至极，需防物极必反',
      '衰': '主气势渐退，宜守不宜攻',
      '病': '主多退败、破财、疾病',
      '死': '主骨肉死丧，百事蹇塞',
      '墓': '主收藏积蓄，宜静待时',
      '绝': '主至暗时刻，需耐心等待',
      '胎': '主新机遇孕育，否极泰来',
      '养': '主修养蓄力，准备出发',
    };
    // B3909：查不到阶段解读 ⇒ "未判定"（旧写法"运势平稳"是个偏吉结论）
    const changshengReading = changshengReadingsMap[changshengStage] || `运势未判定（长生阶段「${changshengStage}」不在解读表内）`;
    
    results.push({
      dayunGanZhi: luck.ganzhi,
      startAge: luck.age,
      endAge: luck.age + 9,
      changshengStage,
      changshengReading,
      dayunShishen,
      dayunDizhiShishen,
      shishenAnalysis,
      halves,
      dayunShensha,
      relations,
      yongshenMatch,
      yearlyOverview,
      score: dayunScore,
      summary,
      advice,
      // ── 增强分析维度 ──
      nayinAnalysis: analyzeDayunNayin(luck.ganzhi, baziChart),
      fanyinAnalysis: detectFanyin(gan, zhi, baziChart),
      keyYears: analyzeKeyLiunian(yearlyOverview, dayGan, yearZhi, dayZhi, baziChart),
      hiddenRelations: analyzeHiddenRelations(gan, zhi, baziChart),
      gaotouAnalysis: gaotouStep(baziChart, luck.ganzhi),
    });
  }

  return results;
}

/** B1593 盖头说单步判定（assessGaotou 单源封装） */
function gaotouStep(
  chart: BaziChart,
  ganzhi: string | undefined,
): { verdict: '吉' | '凶' | '平'; reason: string } | undefined {
  if (!ganzhi) return undefined;
  const step = assessGaotou(chart, [{ ganzhi }]).steps[0];
  return step ? { verdict: step.verdict, reason: step.reason } : undefined;
}
