/**
 * 阳宅多维详细分析引擎
 * 包含：宅运分析、各房间详析、楼层分析、命宅配合
 */

import { resolveMoveInYear } from './move_in';
import { calculateMingGua, mingGuaYear, NUM_GUA } from './bazhai';
import type { YangHouseInput, RoomInfo } from '../types.ts';
import { traceMountainFallback } from './mountain_fallback_trace'; // B5619：山名→卦名兜底统一留痕

// === 类型定义 ===

export interface ZhaiyunResult {
  currentYun: number;
  yunStart: number;
  yunEnd: number;
  wangShanWangXiang: boolean;
  remainingYears: number;
  trend: '当运旺盛' | '进运渐旺' | '退运渐衰' | '衰运待转';
  analysis: string;
  recommendations: string[];
}

export interface RoomAnalysisResult {
  roomName: string;
  roomType: string;
  direction: string;
  score: number;
  analysis: string;
  recommendations: string[];
  citations: string[];
  /** 八宅游年星名 (延年/天医/生气/伏位/六煞/祸害/五鬼/绝命) */
  younianStar?: string;
  /** 游年吉凶 ('ji'|'xiong') */
  jiXiong?: string;
}

export interface FloorAnalysisResult {
  floor: number;
  wuxing: string;
  compatibility: string;
  score: number;
  analysis: string;
  recommendation: string;
}

export interface ResidentBaziResult {
  mingGua: string;
  eastWestGroup: '东四命' | '西四命';
  houseCompatibility: number;
  yongShen: string;
  houseWuxing: string;
  relation: string;
  analysis: string;
  recommendations: string[];
}

// === 常量数据 ===

/** 二十四山对应八卦 */
const MOUNTAIN_TO_GUA: Record<string, string> = {
  壬: '坎', 子: '坎', 癸: '坎',
  丑: '艮', 艮: '艮', 寅: '艮',
  甲: '震', 卯: '震', 乙: '震',
  辰: '巽', 巽: '巽', 巳: '巽',
  丙: '离', 午: '离', 丁: '离',
  未: '坤', 坤: '坤', 申: '坤',
  庚: '兑', 酉: '兑', 辛: '兑',
  戌: '乾', 乾: '乾', 亥: '乾',
};

/** 八卦五行 */
const GUA_WUXING: Record<string, string> = {
  坎: '水', 坤: '土', 震: '木', 巽: '木',
  乾: '金', 兑: '金', 艮: '土', 离: '火',
};

/** 八宅游年表：宅卦 -> 方位卦 -> 游年星 */
const BAZHAI_YOUNIAN: Record<string, Record<string, string>> = {
  坎: { 坎: '伏位', 巽: '生气', 离: '天医', 坤: '延年', 乾: '绝命', 艮: '五鬼', 兑: '六煞', 震: '祸害' },
  坤: { 坤: '伏位', 艮: '生气', 兑: '天医', 乾: '延年', 坎: '绝命', 震: '五鬼', 离: '六煞', 巽: '祸害' },
  震: { 震: '伏位', 离: '生气', 坎: '天医', 巽: '延年', 兑: '绝命', 乾: '五鬼', 坤: '六煞', 艮: '祸害' },
  巽: { 巽: '伏位', 震: '生气', 艮: '天医', 离: '延年', 乾: '绝命', 坤: '五鬼', 坎: '六煞', 兑: '祸害' },
  乾: { 乾: '伏位', 兑: '生气', 艮: '天医', 坤: '延年', 离: '绝命', 震: '五鬼', 巽: '六煞', 坎: '祸害' },
  兑: { 兑: '伏位', 乾: '生气', 坤: '天医', 艮: '延年', 震: '绝命', 离: '五鬼', 坎: '六煞', 巽: '祸害' },
  艮: { 艮: '伏位', 坤: '生气', 乾: '天医', 兑: '延年', 巽: '绝命', 坎: '五鬼', 震: '六煞', 离: '祸害' },
  离: { 离: '伏位', 震: '生气', 巽: '天医', 坎: '延年', 艮: '绝命', 兑: '五鬼', 乾: '六煞', 坤: '祸害' },
};

/** 游年星吉凶 */
const YOU_JI_XIONG: Record<string, 'ji' | 'xiong'> = {
  生气: 'ji', 天医: 'ji', 延年: 'ji', 伏位: 'ji',
  绝命: 'xiong', 五鬼: 'xiong', 六煞: 'xiong', 祸害: 'xiong',
};

/** 九运旺山旺向表（运数 -> 坐山卦列表） */
const WANG_SHAN_BY_YUN: Record<number, string[]> = {
  7: ['酉', '辛', '乾', '亥'],
  8: ['未', '丑', '坤', '艮'],
  9: ['午', '丙', '丁', '离'],
};

/** 三元九运起始：一运1864年起，每运20年 */
const YUN1_START = 1864;

/** 东四卦 */
const EAST4_GUA = ['坎', '震', '巽', '离'];
/** 西四卦 */
const WEST4_GUA = ['坤', '兑', '乾', '艮'];

/** 文昌位（根据宅卦查） */
const WENCHANG_POS: Record<string, string> = {
  坎: '巽', 坤: '艮', 震: '离', 巽: '震',
  乾: '兑', 兑: '乾', 艮: '坤', 离: '坎',
};

// === 辅助函数 ===

/** 根据年份计算所处运数 */
function getYearYun(year: number): number {
  const offset = year - YUN1_START;
  if (offset < 0) return 1;
  const yun = Math.floor(offset / 20) + 1;
  return Math.min(yun, 9);
}

/** 运数对应起止年 */
function getYunRange(yun: number): [number, number] {
  const start = YUN1_START + (yun - 1) * 20;
  return [start, start + 19];
}

/** 坐山转卦名（B5619：兜底留痕 —— 山名不认时整盘换卦） */
function sittingToGua(sitting: string): string {
  return MOUNTAIN_TO_GUA[sitting] ?? traceMountainFallback('gua', sitting, '坎');
}

/** 朝向转卦名（B5619：同上） */
function facingToGua(facing: string): string {
  return MOUNTAIN_TO_GUA[facing] ?? traceMountainFallback('gua', facing, '离');
}

/** 方位字符串转卦名（B3875 起导出，供锁直接验证"未知方向不落坎卦"） */
export function directionToGua(dir: string): string {
  if (MOUNTAIN_TO_GUA[dir]) return MOUNTAIN_TO_GUA[dir];
  // 直接就是卦名
  if (GUA_WUXING[dir]) return dir;
  // 常见方位别名
  const alias: Record<string, string> = {
    北: '坎', 南: '离', 东: '震', 西: '兑',
    东北: '艮', 西南: '坤', 西北: '乾', 东南: '巽',
    中: '中', 中央: '中',
  };
  /**
   * B3875：**方位名不认识时不许按坎卦**（B3863–B3874 同类）。
   * 这个函数的返回值会驱动八宅游年表与文昌位（`BAZHAI_YOUNIAN[zhaiGua]`），
   * 落成「坎」等于把未知房间方向当成正北判吉凶。返回空串，由调用方按「无法判定」处理。
   */
  return alias[dir] ?? '';
}

/** 计算命卦（八宅法）—— B4578 起对外导出（居家「家人命卦」复用，勿再写第二份） */
export function calcMingGua(
  birthYear: number,
  gender: 'male' | 'female',
  birthMonth?: number,
  birthDay?: number,
): { gua: string; num: number } {
  // B5574：与八宅同一公式；立春前出生按上一年（可传月/日）
  const num = calculateMingGua(mingGuaYear(birthYear, birthMonth, birthDay), gender);
  const resolved = NUM_GUA[num];
  if (!resolved) {
    // B3859 留痕：余数不在 1/2/3/4/6/7/8/9（5 已在上方寄坤/艮），属异常输入
    numToGuaFallbacks.push(num);
    return { gua: '坎', num };
  }
  return { gua: resolved, num };
}

/** B3859 留痕：卦数（余数）不在 1/2/3/4/6/7/8/9 内时被兜底为「坎」的记录 */
export const numToGuaFallbacks: number[] = [];

/** 五行生克关系 */
function wuxingRelation(a: string, b: string): string {
  if (a === b) return '比和';
  const sheng: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
  const ke: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
  if (sheng[a] === b) return `${a}生${b}`;
  if (sheng[b] === a) return `${b}生${a}`;
  if (ke[a] === b) return `${a}克${b}`;
  if (ke[b] === a) return `${b}克${a}`;
  return '无关';
}

/** 楼层五行（取尾数） */
function floorWuxing(f: number): string {
  const tail = f % 10;
  if (tail === 1 || tail === 6) return '水';
  if (tail === 2 || tail === 7) return '火';
  if (tail === 3 || tail === 8) return '木';
  if (tail === 4 || tail === 9) return '金';
  return '土'; // 0, 5
}

// === 分析函数 ===

/**
 * 宅运分析：基于三元九运
 */
export function analyzeZhaiyun(input: YangHouseInput): ZhaiyunResult {
  // B5565：moveInDate 也要生效
  const moveInYear = resolveMoveInYear(input, new Date().getFullYear())!;
  const currentYear = new Date().getFullYear();
  const analysisYear = Math.max(moveInYear, currentYear);

  const currentYun = getYearYun(analysisYear);
  const [yunStart, yunEnd] = getYunRange(currentYun);
  const remainingYears = Math.max(0, yunEnd - analysisYear);

  // 旺山旺向判定
  const wangMountains = WANG_SHAN_BY_YUN[currentYun] || [];
  const wangShanWangXiang = wangMountains.includes(input.sitting);

  // 趋势判断
  let trend: ZhaiyunResult['trend'];
  const nextYun = Math.min(currentYun + 1, 9);
  const nextWangMountains = WANG_SHAN_BY_YUN[nextYun] || [];
  if (remainingYears > 5) {
    trend = '当运旺盛';
  } else if (remainingYears > 0 && nextWangMountains.includes(input.sitting)) {
    trend = '进运渐旺';
  } else if (remainingYears > 0) {
    trend = '当运旺盛';
  } else {
    // 已过当运
    if (nextWangMountains.includes(input.sitting)) {
      trend = '进运渐旺';
    } else {
      trend = '退运渐衰';
    }
  }

  // 宅卦
  const zhaiGua = sittingToGua(input.sitting);
  const xiangGua = facingToGua(input.facing);

  // 分析文字
  const wangStr = wangShanWangXiang ? '本宅坐山在当运旺山旺向之列，气场旺盛' : '本宅坐山未列入当运旺山旺向';
  const analysis = `当前为下元${currentYun === 7 ? '七' : currentYun === 8 ? '八' : '九'}运（${yunStart}-${yunEnd}年），` +
    `宅坐${input.sitting}（${zhaiGua}卦）朝${input.facing}（${xiangGua}卦）。${wangStr}。` +
    `宅运趋势为"${trend}"，剩余当运年限${remainingYears}年。` +
    `${currentYun >= 9 ? '九运属离火当令，利于文化、科技、美容等行业。' : ''}`;

  const recommendations: string[] = [];
  if (wangShanWangXiang) {
    recommendations.push('当运旺山旺向，宜充分利用坐山方位的力量，保持该方位通透整洁');
    recommendations.push('可在向首方位（朝向）设置明堂或水景以纳旺气');
  } else {
    recommendations.push(`本宅坐山非当运旺山，建议在坐山方位放置${GUA_WUXING[zhaiGua] || '土'}属性物品以增强坐山力量`);
    recommendations.push(`可在朝向方位（${input.facing}）布置催旺物品`);
  }
  if (remainingYears <= 5 && remainingYears > 0) {
    recommendations.push(`当运仅剩${remainingYears}年，建议提前规划换运布局调整`);
  }
  if (trend === '退运渐衰') {
    recommendations.push('宅运已退，建议进行风水布局调整以迎接新运');
    recommendations.push(`下一运旺山方向为：${(WANG_SHAN_BY_YUN[nextYun] || []).join('、') || '待查'}`);
  }

  return { currentYun, yunStart, yunEnd, wangShanWangXiang, remainingYears, trend, analysis, recommendations };
}

/**
 * 各房间分析
 */
export function analyzeRooms(input: YangHouseInput, rooms: RoomInfo[]): RoomAnalysisResult[] {
  const zhaiGua = sittingToGua(input.sitting);
  const younianTable = BAZHAI_YOUNIAN[zhaiGua] || BAZHAI_YOUNIAN['坎'];
  // B3875：宅卦缺省时不再按「巽」定文昌位（空串 ⇒ 下文按无法判定处理）
  const wenchangGua = WENCHANG_POS[zhaiGua] ?? '';

  return rooms.map(room => {
    const dirGua = directionToGua(room.direction);
    // B3875：方向解析不出来 ⇒ 游年写「无法判定」，不再默认「伏位」（伏位是吉，等于缺数据给吉）
    const younian = dirGua === '' ? '无法判定' : dirGua === '中' ? '伏位' : (younianTable[dirGua] ?? '无法判定');
    /**
     * B3888：**游年查不到时不许默认「吉」**（B3875 同类"缺数据给吉"，但这是另一处站点）。
     * `YOU_JI_XIONG[younian] || 'ji'` ⇒ 游年名不认识时直接判吉，且 `score = 75`（吉档）。
     * 现：查不到 ⇒ `jiXiong = '未知'`、`score = 50`（中性），文案走"无法判定"。
     */
    const jiXiong = (YOU_JI_XIONG as Record<string, string>)[younian] ?? '未知';
    const purpose = room.purpose || room.name || '';

    // B706 修复（B521/B658 范式）：移除无锚随机抖动——伪量化分数每次刷新不同且无真值
    // 标定；改为游年吉凶固定档（吉 75/凶 30），后续规则性调制保留。游年分类有
    // 《阳宅三要》锚（B502 锁）。
    let score = jiXiong === 'ji' ? 75 : jiXiong === '未知' ? 50 : 30; // B3888：未知档给中性 50
    /**
     * B3888：游年查不到 ⇒ **提前返回中性结论**，不让下面的"门/厨/卧/客/书/卫"模板
     * 把"未知"当成吉或凶去渲染（那些模板只分 `ji` / 其它）。
     */
    if (jiXiong === '未知') {
      return {
        roomName: room.name,
        roomType: purpose,
        direction: room.direction ?? '',
        score: 50,
        analysis: `房间「${room.name}」的八宅游年为「${younian}」（未能归入四吉四凶），本条不做吉凶裁断。`,
        recommendations: ['确认房间方位后可重算游年吉凶'],
        citations: ['《八宅明镜》：游年以四吉四凶为准，不入者不判'],
        younianStar: younian,
        jiXiong: undefined,
      };
    }

    let analysis = '';
    const recommendations: string[] = [];
    const citations: string[] = [];

    /**
     * B3875b：**"无法判定"必须是一条独立的输出**（B3791 同口径），不能套用吉/凶模板。
     * 实机（B3875 上线后）发现：面板里房间常常**没有 direction 字段**，
     * 于是所有房间都走 `younian='无法判定'`，但下面的模板仍写「吉星照临/吉位」⇒ **自相矛盾**。
     * 现在提前返回一条诚实结论（不给分、不给吉凶建议）。
     */
    if (younian === '无法判定') {
      return {
        roomName: room.name,
        roomType: purpose,
        direction: room.direction ?? '',
        score: 50,
        analysis: `房间「${room.name}」未提供方位（或方位名无法识别），八宅游年无法判定 —— 本条不做吉凶裁断。`,
        recommendations: ['补充房间方位（东/南/西/北/东南…）后可重算八宅游年'],
        citations: ['《八宅明镜》：游年以坐向与方位相配，方位不明则不判吉凶'],
        younianStar: '无法判定',
        jiXiong: undefined,
      };
    }

    const purposeLower = purpose.toLowerCase();
    const isDoor = purposeLower.includes('门') || room.name.includes('门') || purposeLower === 'entrance';
    const isKitchen = purposeLower.includes('厨') || purposeLower.includes('灶') || room.name.includes('厨') || purposeLower === 'kitchen';
    const isBedroom = purposeLower.includes('卧') || purposeLower.includes('bedroom') || purposeLower.includes('master') || room.name.includes('卧') || room.name.includes('bed');
    const isLiving = purposeLower.includes('客') || purposeLower.includes('living') || room.name.includes('客') || room.name.includes('living');
    const isStudy = purposeLower.includes('书') || purposeLower.includes('study') || room.name.includes('书') || room.name.includes('study');
    const isBathroom = purposeLower.includes('卫') || purposeLower.includes('bathroom') || purposeLower.includes('toilet') || room.name.includes('卫') || room.name.includes('浴');

    if (isDoor) {
      // 门：八宅吉凶
      citations.push('《阳宅三要》：门为气口，吉凶之枢');
      if (jiXiong === 'ji') {
        analysis = `大门位于${room.direction}方（${dirGua}卦），八宅游年为"${younian}"吉星照临。门纳吉气，主家运昌隆。`;
        score = Math.max(score, 80);
        recommendations.push('门位吉星照临，宜保持门口整洁明亮');
        recommendations.push('可放置绿色植物或风水摆件以增强吉气');
      } else {
        analysis = `大门位于${room.direction}方（${dirGua}卦），八宅游年为"${younian}"凶星照临。门纳凶气，需化解。`;
        score = Math.min(score, 40);
        recommendations.push('门位凶星照临，建议在门口放置化煞物品（如铜葫芦、五帝钱）');
        recommendations.push('门槛下可安放泰山石敢当以镇宅化煞');
      }
    } else if (isKitchen) {
      // 灶：宜坐凶向吉
      citations.push('《阳宅三要》：灶为养命之源，宜坐凶向吉');
      if (jiXiong === 'xiong') {
        // 灶在凶方——反而好（坐凶）
        analysis = `厨房位于${room.direction}方（${dirGua}卦），八宅游年"${younian}"。灶宜坐凶方，此处凶位安灶反为吉利，火气可化解凶星煞气。`;
        score = 70;
        recommendations.push('灶位坐凶向吉，格局得当');
        recommendations.push('灶口朝向宜对吉方（生气或天医方位）');
      } else {
        analysis = `厨房位于${room.direction}方（${dirGua}卦），八宅游年"${younian}"吉位。灶压吉方不太理想，火气会损耗吉星力量。`;
        score = Math.min(score, 45);
        recommendations.push('灶压吉方，建议在灶台旁放置黄色陶瓷以土泄火气');
        recommendations.push('可考虑将主要烹饪区调整至凶方位');
      }
    } else if (isBedroom) {
      // 卧室
      citations.push('《八宅明镜》：卧室宜在吉方，床头朝吉');
      if (jiXiong === 'ji') {
        analysis = `卧室位于${room.direction}方（${dirGua}卦），八宅游年"${younian}"吉星照临。卧于吉方，利于休养生息、增进健康。`;
        score = Math.max(score, 80);
        recommendations.push(`床头宜朝向${younian === '生气' ? '生气方位' : '天医或延年方位'}以吸纳吉气`);
        recommendations.push('卧室色调宜温馨柔和，避免过于鲜艳');
      } else {
        analysis = `卧室位于${room.direction}方（${dirGua}卦），八宅游年"${younian}"凶星照临。长期卧于凶方影响健康和运势。`;
        score = Math.min(score, 35);
        recommendations.push('建议在床头放置铜葫芦或天然水晶以化解凶气');
        recommendations.push('如条件允许，建议将主卧调换至吉方位');
      }
    } else if (isLiving) {
      // 客厅
      citations.push('《阳宅集成》：客厅为明堂，宜宽敞明亮');
      if (jiXiong === 'ji') {
        analysis = `客厅位于${room.direction}方（${dirGua}卦），八宅游年"${younian}"吉方。客厅在吉位为明堂聚气之所，利于家庭和睦、财运亨通。`;
        score = Math.max(score, 82);
        recommendations.push('客厅在吉方，宜保持宽敞明亮、通风良好');
        recommendations.push(`${dirGua === '巽' || dirGua === '震' ? '财位在东南方，可放置招财植物' : '可在对角线财位放置聚宝盆或绿植'}`);
      } else {
        analysis = `客厅位于${room.direction}方（${dirGua}卦），八宅游年"${younian}"凶方。客厅在凶位会影响家庭和谐与财运。`;
        score = Math.min(score, 40);
        recommendations.push('客厅在凶方，建议放置大型绿植或鱼缸以化煞转吉');
        recommendations.push('沙发背后宜靠实墙，增强稳定感');
      }
    } else if (isStudy) {
      // 书房
      citations.push('《阳宅十书》：书房宜在文昌位');
      if (dirGua === wenchangGua) {
        analysis = `书房位于${room.direction}方（${dirGua}卦），正处文昌位！文昌主学业功名，此位读书事半功倍。`;
        score = 90;
        recommendations.push('文昌位书房，宜摆放文昌塔或四支富贵竹');
        recommendations.push('书桌宜面向文昌方位，增强思维敏捷度');
      } else if (jiXiong === 'ji') {
        analysis = `书房位于${room.direction}方（${dirGua}卦），八宅游年"${younian}"吉方。虽非文昌正位，但吉星照临亦利学业。`;
        score = Math.max(score, 72);
        recommendations.push(`文昌位在${wenchangGua}方，如条件允许可将书房移至该方位`);
        recommendations.push('可在书桌上摆放文昌笔架以催旺学业运');
      } else {
        analysis = `书房位于${room.direction}方（${dirGua}卦），八宅游年"${younian}"凶方。不利学业和思维。`;
        score = Math.min(score, 35);
        recommendations.push(`建议将书房移至文昌位（${wenchangGua}方）或吉星方位`);
        recommendations.push('如无法调整，可在书桌放置文昌塔化解');
      }
    } else if (isBathroom) {
      // 卫生间
      citations.push('《阳宅撮要》：厕宜压凶方，不宜在吉位');
      if (jiXiong === 'xiong') {
        analysis = `卫生间位于${room.direction}方（${dirGua}卦），八宅游年"${younian}"凶方。厕压凶方为宜，污秽之气可压制凶星。`;
        score = 70;
        recommendations.push('厕压凶方格局得当，保持清洁通风即可');
        recommendations.push('可放置天然葫芦以收化残余煞气');
      } else {
        analysis = `卫生间位于${room.direction}方（${dirGua}卦），八宅游年"${younian}"吉方。厕压吉方不吉，污秽玷污吉星。`;
        score = Math.min(score, 30);
        recommendations.push('厕压吉方大忌，建议加强排风、保持干燥洁净');
        recommendations.push('可在卫生间内放置绿色植物吸纳秽气');
        recommendations.push('门宜常关，减少对吉位的污染');
      }
    } else {
      // 通用分析
      if (jiXiong === 'ji') {
        analysis = `${room.name || '房间'}位于${room.direction}方（${dirGua}卦），八宅游年"${younian}"吉星照临，方位吉利。`;
        score = Math.max(score, 70);
        recommendations.push('此方位吉利，宜充分利用');
      } else {
        analysis = `${room.name || '房间'}位于${room.direction}方（${dirGua}卦），八宅游年"${younian}"凶星照临，需注意化解。`;
        score = Math.min(score, 40);
        recommendations.push('此方位凶星照临，建议放置化煞物品');
      }
    }

    return {
      roomName: room.name,
      roomType: purpose || '通用',
      direction: room.direction,
      score: Math.min(100, Math.max(0, score)),
      analysis,
      recommendations,
      citations,
      younianStar: younian,
      jiXiong,
    };
  });
}

/**
 * 翻层分析
 */
export function analyzeFloors(input: YangHouseInput): FloorAnalysisResult[] {
  /**
   * B4076 — **缺出生年/性别时不许算命卦，更不许出"不宜久居"**。
   *
   * 原实现：`ownerBirthYear || 1990` / `gender || 'male'` ⇒ 缺数据时按「1990 男」算命卦，
   * 然后对每一层输出「层生/克命卦 → 吉/凶/不宜久居」的正式断语。
   * 这是"缺数据给结论"里最危险的一类：**断语是可执行的生活决策（换楼层/搬家）**。
   *
   * 处置：缺任一必需输入 ⇒ 返回**空数组**（不是"中性 50 分"），由面板提示补齐；
   * 楼层数缺失时也返回空（原实现默认 1 层，会凭"1 层"出一套断语）。
   */
  const floorCount = input.floorCount ?? input.floors;
  const ownerYear = input.ownerBirthYear;
  const gender = input.gender;
  if (!floorCount || floorCount < 1 || !ownerYear || !gender) return [];
  const { gua: mingGua } = calcMingGua(ownerYear, gender, input.ownerBirthMonth, input.ownerBirthDay);
  const mingWuxing = GUA_WUXING[mingGua] || '土';

  const results: FloorAnalysisResult[] = [];
  for (let f = 1; f <= floorCount; f++) {
    const fw = floorWuxing(f);
    const rel = wuxingRelation(fw, mingWuxing);

    let score: number;
    let compatibility: string;
    let recommendation: string;

    if (fw === mingWuxing) {
      // 同五行 = 比和
      score = 60;
      compatibility = '比和';
      recommendation = `第${f}层五行属${fw}，与命卦五行${mingWuxing}比和，平稳中性。`;
    } else if (rel === `${fw}生${mingWuxing}`) {
      // 层生命卦 = 吉
      score = 80;
      compatibility = '生入';
      recommendation = `第${f}层五行属${fw}，${fw}生${mingWuxing}（命卦），层生命卦为吉，居住有利。`;
    } else if (rel === `${mingWuxing}生${fw}`) {
      // 命卦生层 = 泄
      score = 40;
      compatibility = '泄出';
      recommendation = `第${f}层五行属${fw}，${mingWuxing}（命卦）生${fw}，命卦生层为泄气，精力易耗散。`;
    } else if (rel === `${mingWuxing}克${fw}`) {
      // 命卦克层 = 小吉
      score = 70;
      compatibility = '克出';
      recommendation = `第${f}层五行属${fw}，${mingWuxing}（命卦）克${fw}，命卦克层可制，略有吉利。`;
    } else if (rel === `${fw}克${mingWuxing}`) {
      // 层克命卦 = 凶
      score = 30;
      compatibility = '克入';
      recommendation = `第${f}层五行属${fw}，${fw}克${mingWuxing}（命卦），层克命卦为凶，不宜久居。`;
    } else {
      score = 50;
      compatibility = '中性';
      recommendation = `第${f}层五行属${fw}，与命卦五行${mingWuxing}关系中性。`;
    }

    const analysis = `第${f}层（尾数${f % 10}），五行属${fw}。命卦${mingGua}（${mingWuxing}），层命关系：${compatibility}。`;

    results.push({ floor: f, wuxing: fw, compatibility, score, analysis, recommendation });
  }

  return results;
}

/**
 * 入住人员八字分析
 */
export function analyzeResidentBazi(input: YangHouseInput): ResidentBaziResult | null {
  /**
   * B4077 — **缺性别同样不许按男命推算**（B4076 的同族清扫）。
   *
   * 原实现只守了出生年（`if (!input.ownerBirthYear) return null`），性别仍 `|| 'male'` ⇒
   * 用户没填性别时按**男命**算命卦、东西四命、配合度与化解建议。
   * 同一份报告里"楼层分析"已因缺性别返回空（B4076），此处口径必须一致。
   *
   * （对照：`analyzeZhaiyun` 的 `moveInYear || 当前年` 被 `Math.max(moveInYear, currentYear)` 吸收，
   *   对结果无影响；`analyzeRooms` 的缺方向/缺游年已由 B3875/B3888 处理为「无法判定」。）
   */
  if (!input.ownerBirthYear || !input.gender) return null;

  const gender = input.gender;
  const { gua: mingGua, num: mingNum } = calcMingGua(input.ownerBirthYear, gender, input.ownerBirthMonth, input.ownerBirthDay);
  const mingWuxing = GUA_WUXING[mingGua] || '土';

  // 东西四命
  const isEast4 = EAST4_GUA.includes(mingGua);
  const eastWestGroup: '东四命' | '西四命' = isEast4 ? '东四命' : '西四命';

  // 宅向五行（根据朝向卦）
  const xiangGua = facingToGua(input.facing);
  const houseWuxing = GUA_WUXING[xiangGua] || '火';

  // 宅卦（坐山卦）
  const zhaiGua = sittingToGua(input.sitting);
  const isHouseEast4 = EAST4_GUA.includes(zhaiGua);

  // 命宅配合度
  let houseCompatibility: number;
  if ((isEast4 && isHouseEast4) || (!isEast4 && !isHouseEast4)) {
    // 东四命住东四宅 或 西四命住西四宅
    houseCompatibility = 85; // B706 移除随机抖动：东四/西四相配固定档
  } else {
    houseCompatibility = 30; // B706 同上
  }

  // 生克关系
  const relation = wuxingRelation(mingWuxing, houseWuxing);

  // 用神五行（简化：根据命卦五行取生我者或同类）
  const shengWo: Record<string, string> = { 木: '水', 火: '木', 土: '火', 金: '土', 水: '金' };
  const yongShen = shengWo[mingWuxing] || mingWuxing;

  const analysis = `宅主${input.ownerBirthYear}年生，${gender === 'male' ? '男' : '女'}命，命卦${mingGua}卦，` +
    `五行属${mingWuxing}，为${eastWestGroup}。宅坐${input.sitting}（${zhaiGua}卦），` +
    `朝${input.facing}（${xiangGua}卦，五行${houseWuxing}）。` +
    `命卦五行与宅向五行关系：${relation}。` +
    `${(isEast4 && isHouseEast4) || (!isEast4 && !isHouseEast4) ? '命宅同组，配合良好。' : '命宅不同组，配合欠佳，需化解。'}` +
    `命宅配合度${houseCompatibility}%。`;

  const recommendations: string[] = [];
  if (houseCompatibility >= 80) {
    recommendations.push('命宅配合良好，保持现有布局即可');
    recommendations.push(`用神五行为${yongShen}，可在家居布置中多用${yongShen}属性颜色和物品`);
  } else {
    recommendations.push(`命宅不同组（${eastWestGroup}住${isHouseEast4 ? '东四宅' : '西四宅'}），建议在卧室选择与命卦同组的方位`);
    recommendations.push(`用神五行为${yongShen}，多用${yongShen}属性色调化解命宅不配之气`);
    recommendations.push('可在命卦吉方（生气/天医/延年方位）多活动以增强运势');
  }
  if (relation.includes('克') && relation.endsWith(mingWuxing)) {
    recommendations.push(`宅向五行${houseWuxing}克命卦五行${mingWuxing}，建议在大门处放置${mingWuxing}属性物品以通关化解`);
  }

  return {
    mingGua,
    eastWestGroup,
    houseCompatibility: Math.min(100, houseCompatibility),
    yongShen,
    houseWuxing,
    relation,
    analysis,
    recommendations,
  };
}
