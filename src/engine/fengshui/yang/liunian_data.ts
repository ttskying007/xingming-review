/**
 * 六十年神煞总表数据
 *
 * 覆盖当前元运（2024-2043 下元九运）前后各20年共60年。
 * 数据字段：干支、太岁方位、岁破方位、三煞方位、年飞星入中、十二神煞、
 *          都天杀（长生十二宫公式）、五黄方位、吉神方位、月暗建杀。
 *
 * 年飞星入中公式：(11 - (年数各位数字之和 % 9)) % 9，若为0则取9
 * 太岁方位 = 年支对应24山
 * 岁破方位 = 太岁对冲（24山中对面山）
 * 五黄方位 = 年飞星5黄所到宫位对应的24山
 * 都天杀公式 = 年干长生十二宫顺行十二辰（羊刃=帝旺、飞刃=临官、迭刃=沐浴…）
 */

import { TWENTY_FOUR_MOUNTAINS } from '../constants';
import { annualCenterStar } from '../sanyuan_jiuyun';

// ===== 辅助函数 =====

/** 天干 */
const TIAN_GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'] as const;
/** 地支 */
const DI_ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'] as const;

/** 60甲子序（甲子=0 → 癸亥=59） */
function ganZhi60(): string[] {
  const result: string[] = [];
  for (let i = 0; i < 60; i++) {
    result.push(TIAN_GAN[i % 10] + DI_ZHI[i % 12]);
  }
  return result;
}

/** 地支在24山中的索引 */
const DIZHI_MOUNTAIN_INDEX: Record<string, number> = {
  '子': 1, '丑': 3, '寅': 5, '卯': 7, '辰': 9, '巳': 11,
  '午': 13, '未': 15, '申': 17, '酉': 19, '戌': 21, '亥': 23,
};

/** 对冲方位（24山中相差12位） */
function opposite(idx: number): number {
  return (idx + 12) % 24;
}

/** 年飞星入中
 * B560：旧「11-年份各位数字和」公历速算系简化近似（B508 误判其 2024 三碧为错——
 * 实恰合《协纪辨方书》逐年逆行表）；现接入 G53 真算法 annualCenterStar
 * （三元甲子元内逆行，B560 已按《协纪》明文反正 B503 顺飞误判），
 * 与 B503 zibai_overlay / B506 cui_position_resolver 同源锚定。 */
function yearFlyingStarNum(year: number): number {
  return annualCenterStar(year);
}

/** 飞星飞布顺序（中→乾→兑→艮→离→坎→坤→震→巽）对应的24山代表 */
const FLY_PATH_MOUNTAINS = ['中', '戌', '酉', '丑', '午', '子', '未', '卯', '巽'] as const;

/** 从入中星推算五黄方位 */
function wuhuangFang(centerStar: number): { direction: string; palace: number } {
  // 五黄在飞星序列中=5，计算5飞到哪个宫
  const flyOrder = [5, 6, 7, 8, 9, 1, 2, 3, 4]; // 中→乾→兑→艮→离→坎→坤→震→巽
  const offset = (5 - centerStar + 9) % 9;
  const palaceIdx = offset;
  const palace = flyOrder[palaceIdx];
  const direction = FLY_PATH_MOUNTAINS[palaceIdx];
  return { direction, palace };
}

/** 三煞方位 */
function sanshaFang(dizhi: string): string[] {
  // 申子辰煞南(巳午未), 寅午戌煞北(亥子丑), 亥卯未煞西(申酉戌), 巳酉丑煞东(寅卯辰)
  const sanheMap: Record<string, string[]> = {
    '申': ['巳', '午', '未'], '子': ['巳', '午', '未'], '辰': ['巳', '午', '未'],
    '寅': ['亥', '子', '丑'], '午': ['亥', '子', '丑'], '戌': ['亥', '子', '丑'],
    '亥': ['申', '酉', '戌'], '卯': ['申', '酉', '戌'], '未': ['申', '酉', '戌'],
    '巳': ['寅', '卯', '辰'], '酉': ['寅', '卯', '辰'], '丑': ['寅', '卯', '辰'],
  };
  return sanheMap[dizhi] || [];
}

/** 十二神煞方位（从太岁山开始顺布12山，间隔2山） */
const TWELVE_SHENSHA_NAMES = [
  '太岁', '太阳', '丧门', '太阴', '官符', '死符',
  '岁破', '龙德', '白虎', '福德', '吊客', '病符',
] as const;

function twelveShenshaFang(dizhi: string): Record<string, string> {
  const startIdx = DIZHI_MOUNTAIN_INDEX[dizhi];
  if (startIdx === undefined) return {};
  const result: Record<string, string> = {};
  for (let i = 0; i < 12; i++) {
    const mountainIdx = (startIdx + i * 2) % 24;
    result[TWELVE_SHENSHA_NAMES[i]] = TWENTY_FOUR_MOUNTAINS[mountainIdx];
  }
  return result;
}

// ===== 都天杀（长生十二宫公式）=====
//
// 公式：年干决定长生起点，十二都天杀对应长生十二宫：
//   羊刃杀=帝旺、飞刃杀=临官、迭刃杀=沐浴、血忌杀=病、
//   红罗杀=墓、天喜杀=养、重游杀=胎、暗箭杀=绝、
//   戊杀=死、己杀=旺、小刃杀=冠带、重刃杀=衰
//
// 阳干顺行十二辰，阴干逆行十二辰。
// 验证例：甲年（长生在亥）→ 子=迭刃杀(沐浴)、丑=小刃杀(冠带)、
//          寅=飞刃杀(临官)、卯=羊刃杀(帝旺)、辰=重刃杀(衰)…

/** 十二都天杀名称（固定） */
const DUTIAN_SHA_NAMES = [
  '羊刃杀', '飞刃杀', '迭刃杀', '血忌杀', '红罗杀', '天喜杀',
  '重游杀', '暗箭杀', '戊杀', '己杀', '小刃杀', '重刃杀',
] as const;

/** 都天杀对应长生十二宫阶段 */
const DUTIAN_SHA_STAGE: Record<string, string> = {
  '羊刃杀': '帝旺', '飞刃杀': '临官', '迭刃杀': '沐浴', '血忌杀': '病',
  '红罗杀': '墓', '天喜杀': '养', '重游杀': '胎', '暗箭杀': '绝',
  '戊杀': '死', '己杀': '旺', '小刃杀': '冠带', '重刃杀': '衰',
};

/** 长生十二宫阶段顺序 */
const CHANGSHENG_STAGES = [
  '长生', '沐浴', '冠带', '临官', '帝旺', '衰',
  '病', '死', '墓', '绝', '胎', '养',
] as const;

/** 各天干长生起始地支（标准命理表） */
const CHANGSHENG_START: Record<string, string> = {
  '甲': '亥', '乙': '午', '丙': '寅', '丁': '酉', '戊': '寅',
  '己': '酉', '庚': '巳', '辛': '子', '壬': '申', '癸': '卯',
};

/** 阳干（长生顺行） */
const YANG_TIANGAN = new Set(['甲', '丙', '戊', '庚', '壬']);

/**
 * 计算十二都天杀方位（年干长生十二宫公式）
 *
 * @param tiangan 年干
 * @returns 十二都天杀 → 地支方位映射
 */
function dutianShaFang(tiangan: string): Record<string, string> {
  const startDizhi = CHANGSHENG_START[tiangan];
  if (!startDizhi) return {};
  const startIdx = (DI_ZHI as readonly string[]).indexOf(startDizhi);
  const isForward = YANG_TIANGAN.has(tiangan);

  // 阶段 → 地支：阳干顺行、阴干逆行
  const stageToDizhi: Record<string, string> = {};
  for (let i = 0; i < 12; i++) {
    const dzIdx = isForward
      ? (startIdx + i) % 12
      : (startIdx - i + 120) % 12;
    stageToDizhi[CHANGSHENG_STAGES[i]] = DI_ZHI[dzIdx];
  }

  // 都天杀名 → 地支
  const result: Record<string, string> = {};
  for (const name of DUTIAN_SHA_NAMES) {
    const stage = DUTIAN_SHA_STAGE[name];
    result[name] = stageToDizhi[stage] || '';
  }
  return result;
}

// ===== 吉神方位计算 =====

/**
 * 天德方位（以年支对应月建查天德）
 * 数据源：《钦定协纪辨方书·卷四·成书》
 */
const TIANDE_BY_BRANCH: Record<string, string> = {
  '寅': '丁', '卯': '申', '辰': '壬', '巳': '辛',
  '午': '亥', '未': '甲', '申': '癸', '酉': '寅',
  '戌': '丙', '亥': '乙', '子': '巳', '丑': '庚',
};

/**
 * 月德方位（以年支三合局定月德天干）
 * 寅午戌(火局)→丙、申子辰(水局)→壬、亥卯未(木局)→甲、巳酉丑(金局)→庚
 */
const YUEDE_BY_BRANCH: Record<string, string> = {
  '寅': '丙', '午': '丙', '戌': '丙',
  '申': '壬', '子': '壬', '辰': '壬',
  '亥': '甲', '卯': '甲', '未': '甲',
  '巳': '庚', '酉': '庚', '丑': '庚',
};

/**
 * 文昌方位（以年干推算）
 * 甲→巳、乙→午、丙→申、丁→酉、戊→申、己→酉、庚→亥、辛→子、壬→寅、癸→卯
 */
const WENCHANG_BY_STEM: Record<string, string> = {
  '甲': '巳', '乙': '午', '丙': '申', '丁': '酉', '戊': '申',
  '己': '酉', '庚': '亥', '辛': '子', '壬': '寅', '癸': '卯',
};

/** 吉神方位综合计算 */
function calcAuspiciousDirections(
  tiangan: string,
  dizhi: string,
  twelveShensha: Record<string, string>,
): AuspiciousDirections {
  return {
    tiande: TIANDE_BY_BRANCH[dizhi] || '',
    yuede: YUEDE_BY_BRANCH[dizhi] || '',
    longde: twelveShensha['龙德'] || '',
    fude: twelveShensha['福德'] || '',
    wenchang: WENCHANG_BY_STEM[tiangan] || '',
    taiyang: twelveShensha['太阳'] || '',
  };
}

// ===== 月暗建杀 =====
//
// 公式：年干 → 五虎遁月推月干 → 月干支纳音五行 → 方位
// 甲己年起丙寅月、乙庚年起戊寅月、丙辛年起庚寅月、
// 丁壬年起壬寅月、戊癸年起甲寅月
// 纳音五行方位：金→西、木→东、水→北、火→南、土→中宫

/** 纳音五行表（60甲子 → 五行） */
const NAYIN_ELEMENT: Record<string, string> = {
  '甲子': '金', '乙丑': '金', '丙寅': '火', '丁卯': '火', '戊辰': '木', '己巳': '木',
  '庚午': '土', '辛未': '土', '壬申': '金', '癸酉': '金', '甲戌': '火', '乙亥': '火',
  '丙子': '水', '丁丑': '水', '戊寅': '土', '己卯': '土', '庚辰': '金', '辛巳': '金',
  '壬午': '木', '癸未': '木', '甲申': '水', '乙酉': '水', '丙戌': '土', '丁亥': '土',
  '戊子': '火', '己丑': '火', '庚寅': '木', '辛卯': '木', '壬辰': '水', '癸巳': '水',
  '甲午': '金', '乙未': '金', '丙申': '火', '丁酉': '火', '戊戌': '木', '己亥': '木',
  '庚子': '土', '辛丑': '土', '壬寅': '金', '癸卯': '金', '甲辰': '火', '乙巳': '火',
  '丙午': '水', '丁未': '水', '戊申': '土', '己酉': '土', '庚戌': '金', '辛亥': '金',
  '壬子': '木', '癸丑': '木', '甲寅': '水', '乙卯': '水', '丙辰': '土', '丁巳': '土',
  '戊午': '火', '己未': '火', '庚申': '木', '辛酉': '木', '壬戌': '水', '癸亥': '水',
};

/** 五行 → 方位 */
const ELEMENT_DIRECTION: Record<string, string> = {
  '金': '西', '木': '东', '水': '北', '火': '南', '土': '中宫',
};

/** 五虎遁月：从年干推算正月天干起始索引 */
const MONTH_STEM_START: Record<string, number> = {
  '甲': 2, '己': 2,  // 甲己年起丙寅月（丙=2）
  '乙': 4, '庚': 4,  // 乙庚年起戊寅月（戊=4）
  '丙': 6, '辛': 6,  // 丙辛年起庚寅月（庚=6）
  '丁': 8, '壬': 8,  // 丁壬年起壬寅月（壬=8）
  '戊': 0, '癸': 0,  // 戊癸年起甲寅月（甲=0）
};

/**
 * 计算12个月的暗建杀方位
 *
 * 公式：年干 → 五虎遁月得月干 → 月干支纳音五行 → 五行方位
 * 正月建寅、二月建卯…十二月建丑（月支固定）
 * severity 综合五黄方与三煞方加成
 */
function calcMonthlyAnjianSha(
  tiangan: string,
  dizhi: string,
  wuhuangMountain: string,
  sansha: string[],
): MonthlyAnjianShaEntry[] {
  // 月支固定：正月=寅、二月=卯、…十一月=子、十二月=丑
  const monthBranches = [
    '寅', '卯', '辰', '巳', '午', '未',
    '申', '酉', '戌', '亥', '子', '丑',
  ];

  const stemStart = MONTH_STEM_START[tiangan];
  if (stemStart === undefined) return [];

  const sanshaSet = new Set(sansha);
  const result: MonthlyAnjianShaEntry[] = [];

  for (let i = 0; i < 12; i++) {
    const month = i + 1;
    const branch = monthBranches[i];
    // 五虎遁月：月干 = (起始天干 + 月份偏移) % 10
    const monthStemIdx = (stemStart + i) % 10;
    const monthStem = TIAN_GAN[monthStemIdx];
    const monthGZ = monthStem + branch;
    const nayin = NAYIN_ELEMENT[monthGZ] || '';
    const direction = ELEMENT_DIRECTION[nayin] || '';

    // 严重度：基础2，五黄同方+2，三煞同方+1
    let severity = 2;
    if (direction === wuhuangMountain) severity += 2;
    if (sanshaSet.has(branch)) severity += 1;

    result.push({
      month,
      direction,
      nayin,
      monthGanzhi: monthGZ,
      severity,
    });
  }

  return result;
}

// ===== 接口定义 =====

/** 吉神方位 */
export interface AuspiciousDirections {
  tiande: string;    // 天德方位
  yuede: string;     // 月德方位
  longde: string;    // 龙德方位
  fude: string;      // 福德方位
  wenchang: string;  // 文昌方位
  taiyang: string;   // 太阳方位
}

/** 月暗建杀条目 */
export interface MonthlyAnjianShaEntry {
  month: number;       // 农历月份 1-12
  direction: string;   // 方位（东南西北/中宫）
  nayin: string;       // 月干支纳音五行
  monthGanzhi: string; // 月干支（如丙寅）
  severity: number;    // 凶性等级 1-5
}

/** 流年年度数据 */
export interface LiunianYearData {
  year: number;
  ganzhi: string;
  tiangan: string;
  dizhi: string;
  taisuiFang: string;
  suipoFang: string;
  sanshaFang: string[];
  yearFlyingStar: number;
  wuhuangFang: string;
  wuhuangPalace: number;
  twelveShensha: Record<string, string>;
  dutianSha: Record<string, string>;
  auspiciousDirections: AuspiciousDirections;       // 吉神方位
  monthlyAnjianSha: MonthlyAnjianShaEntry[];         // 月暗建杀
}

// ===== 生成60年数据 =====

/** 起始年份 = 2024 - 20 = 2004，结束 = 2004 + 59 = 2063 */
const START_YEAR = 2004;

function generate60Years(): LiunianYearData[] {
  const gz60 = ganZhi60();
  // 2004年 = 甲子年（验证：天干 (2004-4)%10=0 → 甲，地支 (2004-4)%12=0 → 子）
  const result: LiunianYearData[] = [];

  for (let i = 0; i < 60; i++) {
    const year = START_YEAR + i;
    const gzIdx = (year - 4) % 60;
    const gz = gz60[gzIdx < 0 ? gzIdx + 60 : gzIdx];
    const tiangan = gz[0];
    const dizhi = gz[1];

    const taisuiIdx = DIZHI_MOUNTAIN_INDEX[dizhi];
    const taisuiFang = TWENTY_FOUR_MOUNTAINS[taisuiIdx] || dizhi;
    const suipoFang = TWENTY_FOUR_MOUNTAINS[opposite(taisuiIdx)];
    const sansha = sanshaFang(dizhi);
    const centerStar = yearFlyingStarNum(year);
    const wh = wuhuangFang(centerStar);
    const ts = twelveShenshaFang(dizhi);
    const dt = dutianShaFang(tiangan);
    const auspicious = calcAuspiciousDirections(tiangan, dizhi, ts);
    const monthlyAnjian = calcMonthlyAnjianSha(tiangan, dizhi, wh.direction, sansha);

    result.push({
      year,
      ganzhi: gz,
      tiangan,
      dizhi,
      taisuiFang,
      suipoFang,
      sanshaFang: sansha,
      yearFlyingStar: centerStar,
      wuhuangFang: wh.direction,
      wuhuangPalace: wh.palace,
      twelveShensha: ts,
      dutianSha: dt,
      auspiciousDirections: auspicious,
      monthlyAnjianSha: monthlyAnjian,
    });
  }

  return result;
}

/** 六十年神煞总表 */
export const LIUNIAN_60YEAR_TABLE: ReadonlyArray<LiunianYearData> = generate60Years();

/** 按年份快速查找 */
const YEAR_MAP = new Map<number, LiunianYearData>();
for (const data of LIUNIAN_60YEAR_TABLE) {
  YEAR_MAP.set(data.year, data);
}

/** 查询某年的流年神煞数据 */
export function getLiunianData(year: number): LiunianYearData | undefined {
  return YEAR_MAP.get(year);
}

/** 批量获取流年数据（如获取10年范围） */
export function getLiunianDataRange(startYear: number, endYear: number): LiunianYearData[] {
  const result: LiunianYearData[] = [];
  for (let y = startYear; y <= endYear; y++) {
    const data = getLiunianData(y);
    if (data) result.push(data);
  }
  return result;
}

/** 查询某年干支（支持超出范围的年份通过算法计算） */
export function getGanZhiForYear(year: number): { tiangan: string; dizhi: string; ganzhi: string } {
  const tgIdx = ((year - 4) % 10 + 10) % 10;
  const dzIdx = ((year - 4) % 12 + 12) % 12;
  return {
    tiangan: TIAN_GAN[tgIdx],
    dizhi: DI_ZHI[dzIdx],
    ganzhi: TIAN_GAN[tgIdx] + DI_ZHI[dzIdx],
  };
}

/** 计算任意年份的年飞星入中 */
export function calcYearFlyingStar(year: number): number {
  return yearFlyingStarNum(year);
}
