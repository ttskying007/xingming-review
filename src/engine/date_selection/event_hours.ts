/**
 * 择日时辰评分核心（共享）
 *
 * 供 11 流派（date_selection/*.ts）与黄历五业（date_selection_engine.ts）共用。
 * 输出保持 { hour, branch, timeRange, score } 兼容 DateCandidate.recommendedHours，
 * 额外带 reason 字段供 UI 展示推荐理由。
 *
 * 评分维度：
 * 1. 事件时段约束（如开业 8-18 时，忌子丑半夜）——时段外直接 0 分；
 * 2. 十二时辰神煞（黄黑道：青龙/明堂/天刑/朱雀/金匮/天德/白虎/玉堂/天牢/玄武/司命/勾陈）；
 * 3. 日干时干生克（时干扶日主为吉，克日主为凶）。
 */
import { GAN_WUXING, ZHI_WUXING, getHourPillar } from './utils';

/** 十二时辰 */
const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

/** 十二时辰神煞（黄黑道，吉 6 / 凶 6） */
const HOUR_GODS = [
  '青龙', '明堂', '天刑', '朱雀', '金匮', '天德',
  '白虎', '玉堂', '天牢', '玄武', '司命', '勾陈',
] as const;

/** 神煞吉凶分（黄道吉神正分，黑道凶神负分） */
const GOD_LUCK: Record<string, number> = {
  青龙: 25, 明堂: 20, 天刑: -20, 朱雀: -15, 金匮: 25, 天德: 30,
  白虎: -25, 玉堂: 20, 天牢: -20, 玄武: -15, 司命: 20, 勾陈: -15,
};

/** 事件时段规则（键为中文事件名；未登记事件走默认 6-18 时） */
export interface EventHourRule {
  /** 允许起始小时（含） */
  minHour: number;
  /** 允许结束小时（不含） */
  maxHour: number;
  /** 时段说明（展示用） */
  note: string;
}

export const EVENT_HOUR_RULES: Record<string, EventHourRule> = {
  开业: { minHour: 8, maxHour: 18, note: '开市营业宜辰时至酉时，忌子丑半夜' },
  嫁娶: { minHour: 6, maxHour: 18, note: '嫁娶迎亲宜白日吉时，忌夜晚' },
  安葬: { minHour: 9, maxHour: 15, note: '安葬宜辰时至未时' },
  动土: { minHour: 7, maxHour: 17, note: '动土兴工宜辰时至酉时' },
  搬迁: { minHour: 6, maxHour: 18, note: '搬迁宜白日吉时' },
  入宅: { minHour: 6, maxHour: 18, note: '入宅宜白日吉时' },
  出行: { minHour: 5, maxHour: 17, note: '出行宜卯时至酉时' },
};

/** 默认时段规则：未登记事件（如签约/祭祀等） */
const DEFAULT_HOUR_RULE: EventHourRule = { minHour: 6, maxHour: 18, note: '一般事宜宜白日吉时' };

/** 个人八字（可选，用于喜用神加分） */
export interface HourPersonalBazi {
  /** 喜用五行（如 ['水','木']） */
  yongShen?: string[];
}

/** 单个时辰评分结果 */
export interface HourScore {
  /** 时支（子-亥） */
  branch: string;
  /** 起始小时 'HH:00' */
  hour: string;
  /** 时段 'HH:00-HH:00' */
  timeRange: string;
  /** 分值 0-100（时段外为 0） */
  score: number;
  /** 推荐理由 */
  reason: string;
}

/** 时辰 → 起始小时（子=0 时 ... 亥=22 时） */
export function hourBranchToHour(branch: string): number {
  return BRANCHES.indexOf(branch) * 2;
}

/** 获取事件时段规则（未登记走默认） */
export function getEventHourRule(eventLabel: string): EventHourRule {
  return EVENT_HOUR_RULES[eventLabel] ?? DEFAULT_HOUR_RULE;
}

/** 五行相生相克关系：a 对 b 的关系 */
function wuxingRelation(a: string, b: string): 'sheng' | 'ke' | 'tong' | null {
  if (a === b) return 'tong';
  const sheng: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
  const ke: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
  if (sheng[a] === b) return 'sheng';
  if (ke[a] === b) return 'ke';
  return null;
}

/**
 * 单个时辰评分
 *
 * @param dayStem 日干
 * @param hourBranch 时支（子-亥）
 * @param eventLabel 中文事件名（如 '开业'）
 * @param personalBazi 个人八字（可选，喜用神加分）
 */
export function scoreHour(
  dayStem: string,
  hourBranch: string,
  eventLabel: string,
  personalBazi?: HourPersonalBazi,
): HourScore {
  const rule = getEventHourRule(eventLabel);
  const startHour = hourBranchToHour(hourBranch);
  const timeRange = `${startHour}:00-${startHour + 2}:00`;
  const branchIdx = BRANCHES.indexOf(hourBranch);

  // 事件时段约束：时段外直接 0 分
  if (startHour < rule.minHour || startHour >= rule.maxHour) {
    return {
      branch: hourBranch,
      hour: `${startHour}:00`,
      timeRange,
      score: 0,
      reason: `${eventLabel}宜${rule.minHour}-${rule.maxHour}时，${timeRange}不在适宜时段`,
    };
  }

  // 十二时辰神煞：青龙按日干序位移起时（简化黄黑道排法）
  const dayGanIdx = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'].indexOf(dayStem);
  const godIdx = ((dayGanIdx % 12) + branchIdx) % 12;
  const god = HOUR_GODS[godIdx];
  const godDelta = GOD_LUCK[god];

  // 日干时干生克（时干由日干推得）
  const hourPillar = getHourPillar(dayStem, startHour);
  const hourGan = hourPillar.stem;
  // B3955: 五行缺表 => 空串；未解析时不判生克（旧写法按土判 生扶+15 / 比和+10）
  const dayGanWx = GAN_WUXING[dayStem] ?? '';
  const hourGanWx = GAN_WUXING[hourGan] ?? '';
  const ganWxResolved = !!dayGanWx && !!hourGanWx;
  const rel = ganWxResolved ? wuxingRelation(hourGanWx, dayGanWx) : 'unknown';
  let ganDelta = 0;
  let ganReason = '';
  if (rel === 'unknown') {
    ganReason = '日干/时干五行未解析，生克不加分';
  } else if (rel === 'sheng') {
    ganDelta = 15;
    ganReason = `时干${hourGan}生扶日主${dayStem}`;
  } else if (rel === 'tong') {
    ganDelta = 10;
    ganReason = `时干${hourGan}与日主${dayStem}比和`;
  } else if (rel === 'ke') {
    ganDelta = -10;
    ganReason = `时干${hourGan}克日主${dayStem}`;
  } else {
    ganDelta = 5;
    ganReason = `日主${dayStem}生时干${hourGan}`;
  }

  // 喜用神加分（时支/时干五行合喜用）
  let yongShenDelta = 0;
  const yongShen = personalBazi?.yongShen ?? [];
  if (yongShen.length > 0) {
    if (yongShen.includes(ZHI_WUXING[hourBranch] ?? '')) yongShenDelta = 10;
    else if (yongShen.includes(hourGanWx)) yongShenDelta = 8;
  }

  // 总分 = 40 基础 + 10 时段适宜 + 神煞 + 生克 + 喜用
  let score = 40 + 10 + godDelta + ganDelta + yongShenDelta;
  score = Math.max(0, Math.min(100, Math.round(score)));

  const reasonParts: string[] = [`${god}时${godDelta >= 0 ? '，黄道吉神' : '，黑道凶神'}`];
  if (ganReason) reasonParts.push(ganReason);
  if (yongShenDelta > 0) reasonParts.push('合喜用神');

  return {
    branch: hourBranch,
    hour: `${startHour}:00`,
    timeRange,
    score,
    reason: reasonParts.join('；'),
  };
}

/** 推荐选项 */
export interface RecommendHourOptions {
  /** 个人八字（喜用神加分） */
  personalBazi?: HourPersonalBazi;
  /** 是否包含 0 分（时段外）时辰；默认 false（仅返回 ≥50 分） */
  includeZero?: boolean;
  /** 最多返回条数 */
  limit?: number;
}

/**
 * 为事件推荐时辰（按 12 时辰逐一评分）
 *
 * 默认返回评分 ≥50 且按分值降序的前 4 个；
 * includeZero=true 时按时间序返回全部 12 个（含时段外 0 分，UI 灰显用）。
 */
export function recommendHoursForEvent(
  dayStem: string,
  eventLabel: string,
  opts: RecommendHourOptions = {},
): HourScore[] {
  const all = BRANCHES.map((branch) => scoreHour(dayStem, branch, eventLabel, opts.personalBazi));

  if (opts.includeZero) {
    return opts.limit ? all.slice(0, opts.limit) : all;
  }

  const good = all
    .filter((h) => h.score >= 50)
    .sort((a, b) => b.score - a.score);
  return good.slice(0, opts.limit ?? 4);
}
