/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 八字胎元/命宫/身宫展开论断引擎
 * 基于现有 bazi_taigong.ts 基础计算，展开三宫详批
 *
 * 一、胎元详批：先天禀赋、母体环境、体质特征
 * 二、命宫详批：精神内核、性格本质、一生趋向
 * 三、身宫详批：后天行为、外在表现、事业趋向
 * 四、三宫互动：五行流通、冲合关系、综合论断
 *
 * ★B330 勘误（审计修复）：①炉中火纳音论断混入英文「warmth」，改中文
 * 「温照」（实锤：中文论断文本污染）；②语料锚补注：胎元概念锚《渊海
 * 子平》「五行绝处，即是『胎元』；生日逢之，名曰『受气』」
 * （yuanhai_ziping.txt 实锚）；命宫起法锚《三命通会·命宫》（批次55已修）；
 * 三宫详批论断文本与评分权重为自研 developer_note 口径（古籍无逐项
 * 明文，不声称实锚）。
 */

import { type BaziChart, getTenGod } from './bazi_engine.ts';
import { calculateTaiGong, type TaiGongResult, type GongData } from './bazi_taigong.ts';
import { TIANGAN, BRANCHES as DIZHI, CLASH_MAP } from '../constants.ts';
import { NAYIN_MAP, FIVE_ELEMENTS } from './ganzhi.ts';

// ═══════════════════════════════════════════
// 类型声明
// ═══════════════════════════════════════════

export interface PalaceDetail {
  ganzhi: string;
  nayin: string;
  tenGod: string;           // 对日主十神
  relation: string;         // 五行关系描述
  reading: string;          // 论断文本
  score: number;            // 单宫评分 0-100
}

export interface TaigongDetailResult {
  taiyuan: PalaceDetail;    // 胎元详批
  minggong: PalaceDetail;   // 命宫详批
  shengong: PalaceDetail;   // 身宫详批
  /** 三宫互动分析 */
  interaction: {
    flow: string;           // 五行流通描述
    clashDetected: boolean; // 是否检测到冲
    samePalace: boolean;    // 命身同宫
    summary: string;        // 互动分析摘要
  };
  /** 综合评分 */
  overallScore: number;     // 0-100
  /** 综合论断 */
  summary: string;
}

// ═══════════════════════════════════════════
// 五行生克工具
// ═══════════════════════════════════════════

const SHENG_MAP: Record<string, string> = {
  '木': '火', '火': '土', '土': '金', '金': '水', '水': '木',
};

const KE_MAP: Record<string, string> = {
  '木': '土', '土': '水', '水': '火', '火': '金', '金': '木',
};

function getElementOf(gan: string): string {
  return FIVE_ELEMENTS[gan as keyof typeof FIVE_ELEMENTS] || '';
}

function getZhiElement(zhi: string): string {
  const map: Record<string, string> = {
    '子': '水', '丑': '土', '寅': '木', '卯': '木', '辰': '土',
    '巳': '火', '午': '火', '未': '土', '申': '金', '酉': '金',
    '戌': '土', '亥': '水',
  };
  return map[zhi] || '';
}

function getRelation(self: string, target: string): string {
  if (self === target) return '比和';
  if (SHENG_MAP[target] === self) return '生我（印星）';
  if (SHENG_MAP[self] === target) return '我生（食伤）';
  if (KE_MAP[target] === self) return '克我（官杀）';
  if (KE_MAP[self] === target) return '我克（财星）';
  return '无';
}

/** 地支六冲检测 */
function isClash(zhi1: string, zhi2: string): boolean {
  return CLASH_MAP[zhi1] === zhi2;
}

/** 地支六合检测 */
function isCombine(zhi1: string, zhi2: string): boolean {
  const LIUHE: Record<string, string> = {
    '子': '丑', '丑': '子', '寅': '亥', '亥': '寅',
    '卯': '戌', '戌': '卯', '辰': '酉', '酉': '辰',
    '巳': '申', '申': '巳', '午': '未', '未': '午',
  };
  return LIUHE[zhi1] === zhi2;
}

// ═══════════════════════════════════════════
// 胎元详批
// ═══════════════════════════════════════════

function detailTaiyuan(
  taiyuan: GongData,
  dayGan: string,
  yearGan: string,
  yearZhi: string,
): PalaceDetail {
  const dayEl = getElementOf(dayGan);
  const tyEl = getElementOf(taiyuan.tiangan);
  const tyZhiEl = getZhiElement(taiyuan.dizhi);
  const tenGod = getTenGod(dayGan, taiyuan.tiangan);
  const relation = getRelation(dayEl, tyEl);

  // 胎元与年柱关系
  const clashYear = isClash(taiyuan.dizhi, yearZhi);
  const combineYear = isCombine(taiyuan.dizhi, yearZhi);

  // 评分：基础50分
  let score = 50;
  // 十神有利加分
  if (['正印', '偏印', '比肩', '食神'].includes(tenGod)) score += 15;
  if (['正官', '正财'].includes(tenGod)) score += 8;
  if (['七杀', '伤官', '劫财'].includes(tenGod)) score -= 10;
  // 与年柱冲合
  if (clashYear) score -= 12;
  if (combineYear) score += 8;
  // 纳音五行与日主关系
  const nayinEl = getNayinElement(taiyuan.nayin);
  if (nayinEl === dayEl) score += 5;
  if (SHENG_MAP[nayinEl] === dayEl) score += 8; // 纳音生日主

  score = Math.max(0, Math.min(100, score));

  // 论断文本
  const readings: string[] = [];
  readings.push(`胎元${taiyuan.ganzhi}（${taiyuan.nayin}），天干${taiyuan.tiangan}对日主为${tenGod}，五行${relation}。`);

  if (['正印', '偏印'].includes(tenGod)) {
    readings.push('胎元为印星，先天禀赋深厚，母体环境优越，幼年得长辈庇佑，体质较好，聪明伶俐。');
  } else if (['比肩', '劫财'].includes(tenGod)) {
    readings.push('胎元为比劫，先天禀赋刚健，性格独立自主，幼年活泼好动，体质中等偏上。');
  } else if (['食神', '伤官'].includes(tenGod)) {
    readings.push('胎元为食伤，先天才华为秀气所聚，聪明好学，但幼年体质稍弱，需注意调养。');
  } else if (['正财', '偏财'].includes(tenGod)) {
    readings.push('胎元为财星，先天家境殷实，物质条件较好，但需注意幼年消化系统健康。');
  } else if (['正官', '七杀'].includes(tenGod)) {
    readings.push('胎元为官杀，先天管教严格，幼年压力大，体质需防外感风寒，宜细加呵护。');
  }

  if (clashYear) {
    readings.push('胎元与年支相冲，先天根基有动摇之象，幼年可能有搬迁、环境变动或健康波动。');
  }
  if (combineYear) {
    readings.push('胎元与年支相合，先天根基稳固，家族缘分深厚，幼年环境安泰。');
  }

  // 纳音论断
  const nayinReading = getNayinReading(taiyuan.nayin, '胎元');
  if (nayinReading) readings.push(nayinReading);

  return {
    ganzhi: taiyuan.ganzhi,
    nayin: taiyuan.nayin,
    tenGod,
    relation,
    reading: readings.join(''),
    score,
  };
}

// ═══════════════════════════════════════════
// 命宫详批
// ═══════════════════════════════════════════

function detailMinggong(
  minggong: GongData,
  dayGan: string,
  dayZhi: string,
): PalaceDetail {
  const dayEl = getElementOf(dayGan);
  const mgEl = getElementOf(minggong.tiangan);
  const tenGod = getTenGod(dayGan, minggong.tiangan);
  const relation = getRelation(dayEl, mgEl);

  // 命宫与日支关系
  const clashDay = isClash(minggong.dizhi, dayZhi);
  const combineDay = isCombine(minggong.dizhi, dayZhi);

  // 评分
  let score = 50;
  if (['正印', '偏印', '比肩', '食神'].includes(tenGod)) score += 18;
  if (['正官', '正财'].includes(tenGod)) score += 10;
  if (['七杀', '伤官', '劫财'].includes(tenGod)) score -= 12;
  if (clashDay) score -= 15;
  if (combineDay) score += 12;
  // 纳音五行
  const nayinEl = getNayinElement(minggong.nayin);
  if (nayinEl === dayEl) score += 6;
  if (SHENG_MAP[nayinEl] === dayEl) score += 10;

  score = Math.max(0, Math.min(100, score));

  // 论断
  const readings: string[] = [];
  readings.push(`命宫${minggong.ganzhi}（${minggong.nayin}），天干${minggong.tiangan}对日主为${tenGod}，五行${relation}。`);

  if (['正印', '偏印'].includes(tenGod)) {
    readings.push('命宫为印星，精神内核温文尔雅，性格沉稳内敛，一生趋向学术、教育、宗教等精神领域，注重内涵修养。');
  } else if (['比肩', '劫财'].includes(tenGod)) {
    readings.push('命宫为比劫，精神内核刚健自立，性格坚毅果敢，一生趋向竞争、创业、独立发展，不喜依赖他人。');
  } else if (['食神', '伤官'].includes(tenGod)) {
    readings.push('命宫为食伤，精神内核才华横溢，性格活泼外向，一生趋向文艺、创作、表达类事业，注重自我展现。');
  } else if (['正财', '偏财'].includes(tenGod)) {
    readings.push('命宫为财星，精神内核务实稳重，性格精明理财，一生趋向商业、金融、经营类事业，注重物质基础。');
  } else if (['正官', '七杀'].includes(tenGod)) {
    readings.push('命宫为官杀，精神内核端正严谨，性格有责任感，一生趋向管理、行政、法律类事业，注重规矩秩序。');
  }

  if (clashDay) {
    readings.push('命宫与日支相冲，内心世界与外在行为有矛盾，精神层面易有挣扎，宜调和内外。');
  }
  if (combineDay) {
    readings.push('命宫与日支相合，内心与外在和谐统一，精神状态稳定，行事如心所愿。');
  }

  const nayinReading = getNayinReading(minggong.nayin, '命宫');
  if (nayinReading) readings.push(nayinReading);

  return {
    ganzhi: minggong.ganzhi,
    nayin: minggong.nayin,
    tenGod,
    relation,
    reading: readings.join(''),
    score,
  };
}

// ═══════════════════════════════════════════
// 身宫详批
// ═══════════════════════════════════════════

function detailShengong(
  shengong: GongData,
  dayGan: string,
  dayZhi: string,
): PalaceDetail {
  const dayEl = getElementOf(dayGan);
  const sgEl = getElementOf(shengong.tiangan);
  const tenGod = getTenGod(dayGan, shengong.tiangan);
  const relation = getRelation(dayEl, sgEl);

  const clashDay = isClash(shengong.dizhi, dayZhi);
  const combineDay = isCombine(shengong.dizhi, dayZhi);

  // 评分
  let score = 50;
  if (['正印', '偏印', '比肩', '食神'].includes(tenGod)) score += 15;
  if (['正官', '正财'].includes(tenGod)) score += 8;
  if (['七杀', '伤官', '劫财'].includes(tenGod)) score -= 10;
  if (clashDay) score -= 12;
  if (combineDay) score += 10;
  const nayinEl = getNayinElement(shengong.nayin);
  if (nayinEl === dayEl) score += 5;
  if (SHENG_MAP[nayinEl] === dayEl) score += 8;

  score = Math.max(0, Math.min(100, score));

  // 论断
  const readings: string[] = [];
  readings.push(`身宫${shengong.ganzhi}（${shengong.nayin}），天干${shengong.tiangan}对日主为${tenGod}，五行${relation}。`);

  if (['正印', '偏印'].includes(tenGod)) {
    readings.push('身宫为印星，后天行为偏向学习修养，行事稳重有谋略，适合从事文化教育、策划咨询类工作。');
  } else if (['比肩', '劫财'].includes(tenGod)) {
    readings.push('身宫为比劫，后天行为偏向独立竞争，行事果敢有魄力，适合从事创业经营、体育竞技类工作。');
  } else if (['食神', '伤官'].includes(tenGod)) {
    readings.push('身宫为食伤，后天行为偏向创意表达，行事灵活有才艺，适合从事艺术创作、营销传播类工作。');
  } else if (['正财', '偏财'].includes(tenGod)) {
    readings.push('身宫为财星，后天行为偏向经营理财，行事精明有计算，适合从事商业贸易、投资理财类工作。');
  } else if (['正官', '七杀'].includes(tenGod)) {
    readings.push('身宫为官杀，后天行为偏向管理执行，行事严谨有担当，适合从事行政管理、法律安保类工作。');
  }

  if (clashDay) {
    readings.push('身宫与日支相冲，外在行为与内在意愿时有冲突，行事易反复，宜培养决断力。');
  }
  if (combineDay) {
    readings.push('身宫与日支相合，外在行为与内在意愿一致，行事顺遂，执行力强。');
  }

  const nayinReading = getNayinReading(shengong.nayin, '身宫');
  if (nayinReading) readings.push(nayinReading);

  return {
    ganzhi: shengong.ganzhi,
    nayin: shengong.nayin,
    tenGod,
    relation,
    reading: readings.join(''),
    score,
  };
}

// ═══════════════════════════════════════════
// 纳音五行辅助
// ═══════════════════════════════════════════

/** 从纳音名称提取五行 */
function getNayinElement(nayin: string): string {
  if (nyContains(nayin, '金')) return '金';
  if (nyContains(nayin, '木')) return '木';
  if (nyContains(nayin, '水')) return '水';
  if (nyContains(nayin, '火')) return '火';
  if (nyContains(nayin, '土')) return '土';
  return '';
}

function nyContains(nayin: string, el: string): boolean {
  return nayin.includes(el);
}

/** 纳音论命简断 */
function getNayinReading(nayin: string, label: string): string {
  const nayinReadings: Record<string, string> = {
    '海中金': `${label}纳音海中金，金藏海底，气质内敛，需待时而发，有包容含蓄之德。`,
    '炉中火': `${label}纳音炉中火，火性炎上，热情奔放，有温照之德，宜控而不宜纵。`, // B330 修复：旧「warmth」英文混入
    '大林木': `${label}纳音大林木，木盛成林，根基深厚，有栋梁之材，宜守正而成大器。`,
    '路旁土': `${label}纳音路旁土，土性承载，踏实务实，有包容之德，宜广结善缘。`,
    '剑锋金': `${label}纳音剑锋金，金性锐利，刚毅果决，有肃杀之气，宜用在正途。`,
    '山头火': `${label}纳音山头火，火势猛烈，光照四方，有炫耀之象，宜谦而不傲。`,
    '涧下水': `${label}纳音涧下水，水性清澈，细水长流，有温润之德，宜积渐而成。`,
    '城墙土': `${label}纳音城墙土，土性坚固，防卫严密，有守护之德，宜安守本分。`,
    '白蜡金': `${label}纳音白蜡金，金性温润，柔中带刚，有精炼之德，宜打磨成器。`,
    '杨柳木': `${label}纳音杨柳木，木性柔顺，随风而动，有灵活之德，宜顺势而为。`,
    '泉中水': `${label}纳音泉中水，水出泉眼，源源不绝，有滋养之德，宜施而不求。`,
    '屋上土': `${label}纳音屋上土，土居高处，遮蔽风雨，有庇护之德，宜稳重持家。`,
    '霹雳火': `${label}纳音霹雳火，火性骤烈，雷霆万钧，有变革之德，宜用在非常。`,
    '松柏木': `${label}纳音松柏木，木性坚贞，岁寒不凋，有节操之德，宜守正不移。`,
    '长流水': `${label}纳音长流水，水势绵延，奔流不息，有恒久之德，宜持续不断。`,
    '沙中金': `${label}纳音沙中金，金藏沙中，需淘洗方显，有含蓄之德，宜历练而成。`,
    '山下火': `${label}纳音山下火，火在山下，光照局部，有温和之德，宜用在近处。`,
    '平地木': `${label}纳音平地木，木生平地，根基广阔，有平凡之德，宜脚踏实地。`,
    '壁上土': `${label}纳音壁上土，土性粉饰，遮护内外，有修饰之德，宜表里如一。`,
    '金箔金': `${label}纳音金箔金，金薄如纸，华而不实，有装饰之德，宜注重内涵。`,
    '覆灯火': `${label}纳音覆灯火，火光柔和，照亮一隅，有指引之德，宜用在暗处。`,
    '天河水': `${label}纳音天河水，水自天降，普泽万物，有广施之德，宜行善积德。`,
    '大驿土': `${label}纳音大驿土，土性通达，四方连通，有传导之德，宜流通汇聚。`,
    '钗钏金': `${label}纳音钗钏金，金为首饰，华丽精致，有装点之德，宜用在仪饰。`,
    '桑柘木': `${label}纳音桑柘木，木性柔韧，可饲可织，有奉献之德，宜用在实用。`,
    '大溪水': `${label}纳音大溪水，水势开阔，奔流向东，有通达之德，宜顺势而行。`,
    '沙中土': `${label}纳音沙中土，土性松散，需固方成，有积累之德，宜聚沙成塔。`,
    '天上火': `${label}纳音天上火，火在高处，普照天下，有光明之德，宜用在远大。`,
    '石榴木': `${label}纳音石榴木，木性结果，丰收之象，有成就之德，宜用在收获。`,
    '大海水': `${label}纳音大海水，水势浩瀚，容纳百川，有博大之德，宜有容乃大。`,
  };
  return nayinReadings[nayin] || '';
}

// ═══════════════════════════════════════════
// 三宫互动分析
// ═══════════════════════════════════════════

function analyzeInteraction(
  taiyuan: GongData,
  minggong: GongData,
  shengong: GongData,
): {
  flow: string;
  clashDetected: boolean;
  samePalace: boolean;
  summary: string;
} {
  const tyEl = getNayinElement(taiyuan.nayin);
  const mgEl = getNayinElement(minggong.nayin);
  const sgEl = getNayinElement(shengong.nayin);

  // 五行流通：胎元→命宫→身宫
  const parts: string[] = [];
  let flow = '';

  // 检查相生链
  const tyToMg = SHENG_MAP[tyEl] === mgEl;  // 胎元生命宫
  const mgToSg = SHENG_MAP[mgEl] === sgEl;  // 命宫生身宫
  const sgToTy = SHENG_MAP[sgEl] === tyEl;  // 身宫生胎元

  if (tyToMg && mgToSg) {
    flow = `三宫纳音五行${tyEl}→${mgEl}→${sgEl}顺生，气脉流通顺畅，先天→精神→后天一脉相承，大吉之象。`;
  } else if (sgToTy) {
    flow = `三宫纳音五行${sgEl}→${tyEl}循环相生，后天反哺先天，命主有自我修复、逆境翻盘之能。`;
  } else if (tyToMg || mgToSg) {
    flow = `三宫纳音五行部分相生（${tyEl}→${mgEl}→${sgEl}），气脉流通尚可，但有阻滞之处。`;
  } else {
    // 检查相克
    const tyKeMg = KE_MAP[tyEl] === mgEl;
    const mgKeSg = KE_MAP[mgEl] === sgEl;
    if (tyKeMg || mgKeSg) {
      flow = `三宫纳音五行有相克之象（${tyEl}→${mgEl}→${sgEl}），气脉不通，内心与行为易有矛盾，需注意调和。`;
    } else {
      flow = `三宫纳音五行${tyEl}、${mgEl}、${sgEl}无明显生克，各宫独立，命主性格多元复杂。`;
    }
  }
  parts.push(flow);

  // 冲合检测
  const tyMgClash = isClash(taiyuan.dizhi, minggong.dizhi);
  const tySgClash = isClash(taiyuan.dizhi, shengong.dizhi);
  const mgSgClash = isClash(minggong.dizhi, shengong.dizhi);
  const clashDetected = tyMgClash || tySgClash || mgSgClash;

  if (tyMgClash) parts.push('胎元与命宫地支相冲，先天禀赋与精神趋向有矛盾，内心深处易有不安全感。');
  if (tySgClash) parts.push('胎元与身宫地支相冲，先天体质与后天行为有冲突，行事易伤元气。');
  if (mgSgClash) parts.push('命宫与身宫地支相冲，精神内核与外在行为矛盾，心口不一，宜调和表里。');

  // 命身同宫
  const samePalace = minggong.dizhi === shengong.dizhi;
  if (samePalace) {
    parts.push('命宫与身宫同地支（命身同宫），表里如一，心行合一，为人真诚坦率，行事如其所想。');
  }

  // 三宫地支相同
  if (taiyuan.dizhi === minggong.dizhi && minggong.dizhi === shengong.dizhi) {
    parts.push('三宫地支全同，先天、精神、后天高度一致，命格纯粹，趋向明确。');
  }

  return {
    flow,
    clashDetected,
    samePalace,
    summary: parts.join(''),
  };
}

// ═══════════════════════════════════════════
// 主函数
// ═══════════════════════════════════════════

/**
 * 胎元/命宫/身宫展开论断
 * @param chart BaziChart 八字排盘
 * @returns TaigongDetailResult 三宫详批结果
 */
export function evaluateTaigongDetail(chart: BaziChart): TaigongDetailResult {
  // 获取基础三宫数据
  const base: TaiGongResult = calculateTaiGong(chart);

  const dayGan = chart.day.gan;
  const dayZhi = chart.day.zhi;
  const yearGan = chart.year.gan;
  const yearZhi = chart.year.zhi;

  // 详批
  const taiyuan = detailTaiyuan(base.taiyuan, dayGan, yearGan, yearZhi);
  const minggong = detailMinggong(base.minggong, dayGan, dayZhi);
  const shengong = detailShengong(base.shengong, dayGan, dayZhi);

  // 互动
  const interaction = analyzeInteraction(base.taiyuan, base.minggong, base.shengong);

  // 综合评分：命宫权重最高(40%)，身宫次之(35%)，胎元再次(25%)
  const overallScore = Math.round(
    minggong.score * 0.40 + shengong.score * 0.35 + taiyuan.score * 0.25,
  );

  // 综合论断
  const summaryParts: string[] = [];
  summaryParts.push(taiyuan.reading);
  summaryParts.push(minggong.reading);
  summaryParts.push(shengong.reading);
  summaryParts.push(interaction.summary);

  if (overallScore >= 75) {
    summaryParts.push('三宫综合评分优异，先天根基、精神内核、后天行为三者协调有力，命主一生趋向明确、根基稳固。');
  } else if (overallScore >= 55) {
    summaryParts.push('三宫综合评分中等，先天、精神、后天基本协调，局部有不足，宜扬长避短。');
  } else {
    summaryParts.push('三宫综合评分偏低，先天、精神、后天有矛盾之处，宜注重调和内外、修身养性。');
  }

  return {
    taiyuan,
    minggong,
    shengong,
    interaction,
    overallScore: Math.max(0, Math.min(100, overallScore)),
    summary: summaryParts.join(''),
  };
}
