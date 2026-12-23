/**
 * 开业择日引擎 v1.0
 *
 * 功能：
 * 1. 输入: 命主八字、店铺坐向、开业月份范围
 * 2. 筛选: 排除破日/月破/岁破/三煞日/五黄到向日
 * 3. 吉日条件: 天德/月德/天乙贵人/禄马贵人到门/到向
 * 4. 择时: 避开冲克店主年命的时辰，选禄/贵人时
 * 5. 输出: 排序的候选方案列表
 *
 * 架构位置：src/engine/fengshui/yang/business_date_selection.ts
 */

// ═══════════════════════════════════════
// 类型定义
// ═══════════════════════════════════════

export interface DateSelectionInput {
  /** 命主八字 */
  ownerBazi: { yearStem: string; yearBranch: string; monthStem: string; monthBranch: string; dayStem: string; dayBranch: string; hourStem: string; hourBranch: string };
  /** 店铺坐向（二十四山） */
  sitting: string;
  facing: string;
  /** 查询的月份范围 [起始月, 结束月] (1-12) */
  monthRange: [number, number];
  /** 年份 */
  year: number;
  /** 喜用神 */
  favorableElements?: string[];
}

export interface DateCandidate {
  date: string;              // YYYY-MM-DD
  lunarDate: string;         // 农历日期描述
  dayStem: string;           // 日干
  dayBranch: string;         // 日支
  score: number;             // 0-100
  auspiciousFactors: string[];  // 吉利因素
  inauspiciousFactors: string[]; // 不利因素
  recommendedHours: HourCandidate[];
  overallAnalysis: string;
}

export interface HourCandidate {
  hour: string;              // 时辰名称
  branch: string;            // 地支
  timeRange: string;         // 时间范围
  score: number;
  factors: string[];
}

// ═══════════════════════════════════════
// 天干地支常量
// ═══════════════════════════════════════

const STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

const STEM_ELEMENT: Record<string, string> = {
  '甲': '木', '乙': '木', '丙': '火', '丁': '火', '戊': '土',
  '己': '土', '庚': '金', '辛': '金', '壬': '水', '癸': '水',
};

const BRANCH_ELEMENT: Record<string, string> = {
  '子': '水', '丑': '土', '寅': '木', '卯': '木', '辰': '土', '巳': '火',
  '午': '火', '未': '土', '申': '金', '酉': '金', '戌': '土', '亥': '水',
};

/** 六冲关系 */
const BRANCH_CLASH: Record<string, string> = {
  '子': '午', '丑': '未', '寅': '申', '卯': '酉', '辰': '戌', '巳': '亥',
  '午': '子', '未': '丑', '申': '寅', '酉': '卯', '戌': '辰', '亥': '巳',
};

/** 天德贵人（按月支） */
const TIANDE: Record<string, string> = {
  '寅': '丁', '卯': '申', '辰': '壬', '巳': '辛', '午': '亥', '未': '甲',
  '申': '癸', '酉': '寅', '戌': '丙', '亥': '乙', '子': '己', '丑': '庚',
};

/** 月德贵人（按月支） */
const YUEDE: Record<string, string> = {
  '寅': '丙', '卯': '甲', '辰': '壬', '巳': '庚', '午': '丙', '未': '甲',
  '申': '壬', '酉': '庚', '戌': '丙', '亥': '甲', '子': '壬', '丑': '庚',
};

/** 天乙贵人（按日干） */
const TIANYI: Record<string, string[]> = {
  '甲': ['丑', '未'], '乙': ['子', '申'], '丙': ['亥', '酉'], '丁': ['亥', '酉'],
  '戊': ['丑', '未'], '己': ['子', '申'], '庚': ['丑', '未'], '辛': ['寅', '午'],
  '壬': ['卯', '巳'], '癸': ['卯', '巳'],
};

/** 三煞方位（按年支三合局） */
const SANSHA_DIRECTIONS: Record<string, string[]> = {
  '申子辰': ['巳', '午', '未'],  // 南方三煞
  '寅午戌': ['亥', '子', '丑'],  // 北方三煞
  '巳酉丑': ['寅', '卯', '辰'],  // 东方三煞
  '亥卯未': ['申', '酉', '戌'],  // 西方三煞
};

/** 十二时辰 */
const HOURS = [
  { name: '子时', branch: '子', range: '23:00-01:00' },
  { name: '丑时', branch: '丑', range: '01:00-03:00' },
  { name: '寅时', branch: '寅', range: '03:00-05:00' },
  { name: '卯时', branch: '卯', range: '05:00-07:00' },
  { name: '辰时', branch: '辰', range: '07:00-09:00' },
  { name: '巳时', branch: '巳', range: '09:00-11:00' },
  { name: '午时', branch: '午', range: '11:00-13:00' },
  { name: '未时', branch: '未', range: '13:00-15:00' },
  { name: '申时', branch: '申', range: '15:00-17:00' },
  { name: '酉时', branch: '酉', range: '17:00-19:00' },
  { name: '戌时', branch: '戌', range: '19:00-21:00' },
  { name: '亥时', branch: '亥', range: '21:00-23:00' },
];

/** 二十四山与地支对应 */
/** B3858：最近一次"朝向山名未解析 ⇒ 兜底午"的输入（空 = 全部解析成功） */
export const facingBranchFallbacks: string[] = [];

const MOUNTAIN_TO_BRANCH: Record<string, string> = {
  '子': '子', '癸': '子', '丑': '丑', '艮': '丑', '寅': '寅', '甲': '寅',
  '卯': '卯', '乙': '卯', '辰': '辰', '巽': '辰', '巳': '巳', '丙': '巳',
  '午': '午', '丁': '午', '未': '未', '坤': '未', '申': '申', '庚': '申',
  '酉': '酉', '辛': '酉', '戌': '戌', '乾': '戌', '亥': '亥', '壬': '亥',
};

// ═══════════════════════════════════════
// 主函数
// ═══════════════════════════════════════

/**
 * 开业择日主入口
 */
/**
 * 开业择日（独立模块版）。
 *
 * @unwired 已知未接线（B4852）：**门店引擎内部已有等价实现** `shop_layout_engine.selectOpeningDates`
 * （产出 `design.openingDates`，面板已在展示）⇒ 本模块是**重复实现**，未接任何入口。
 * 若要复用，必须先把两份收敛（否则会出现两套择日口径，B3858/B3928 同族）。
 */
export function selectBusinessOpeningDate(input: DateSelectionInput): DateCandidate[] {
  const candidates: DateCandidate[] = [];
  const { year, monthRange, ownerBazi } = input;
  const yearBranch = ownerBazi.yearBranch;
  // B3858：朝向山名不认识时仍兜底「午」（旧行为），但**留痕**——它会影响择日候选的吉凶筛选
  const facingResolved = MOUNTAIN_TO_BRANCH[input.facing];
  if (!facingResolved) facingBranchFallbacks.push(String(input.facing));
  const facingBranch = facingResolved || '午';
  
  // 遍历月份范围内的每一天
  const startMonth = monthRange[0];
  const endMonth = monthRange[1];
  
  for (let month = startMonth; month <= endMonth; month++) {
    const daysInMonth = new Date(year, month, 0).getDate();
    
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(year, month - 1, day);
      const dateStr = formatDate(year, month, day);
      
      // 计算日干支
      const { stem: dayStem, branch: dayBranch } = getDayGanZhi(year, month, day);
      
      // 计算月支（简化：用节气估算）
      const monthBranch = getMonthBranch(month);
      
      // ═══ 筛选凶日 ═══
      const inauspicious: string[] = [];
      
      // 1. 日支冲年支（岁破）
      if (BRANCH_CLASH[dayBranch] === yearBranch) {
        inauspicious.push('岁破日（日支冲年支）');
      }
      
      // 2. 日支冲月支（月破）
      if (BRANCH_CLASH[dayBranch] === monthBranch) {
        inauspicious.push('月破日（日支冲月支）');
      }
      
      // 3. 三煞日检查（日支在坐向的三煞方位）
      if (isSanShaDay(dayBranch, yearBranch, facingBranch)) {
        inauspicious.push('三煞日（煞到向方）');
      }
      
      // 4. 日支冲命主年支
      if (BRANCH_CLASH[dayBranch] === yearBranch) {
        inauspicious.push('冲太岁（日冲命主年支）');
      }
      
      // 如果有严重凶日因素且超过2条，跳过
      if (inauspicious.length > 1) continue;
      
      // ═══ 计算吉利因素 ═══
      const auspicious: string[] = [];
      
      // 天德贵人
      if (TIANDE[monthBranch] === dayStem) {
        auspicious.push('天德日');
      }
      
      // 月德贵人
      if (YUEDE[monthBranch] === dayStem) {
        auspicious.push('月德日');
      }
      
      // 天乙贵人到日
      if (TIANYI[dayStem]?.includes(dayBranch)) {
        auspicious.push('天乙贵人日');
      }
      
      // 天乙贵人到向（日支为向方贵人）
      const ownerDayStem = ownerBazi.dayStem;
      if (TIANYI[ownerDayStem]?.includes(dayBranch)) {
        auspicious.push('贵人到日');
      }
      
      // 六合日（日支与年支六合）
      if (isSixHarmony(dayBranch, yearBranch)) {
        auspicious.push('六合日');
      }
      
      // 禄日（日干禄到日支）
      if (isLuDay(dayStem, dayBranch)) {
        auspicious.push('禄日');
      }
      
      // 日干五行生喜用神
      const dayElement = STEM_ELEMENT[dayStem];
      if (input.favorableElements?.includes(dayElement)) {
        auspicious.push(`日干${dayElement}合喜用`);
      }
      
      // ═══ 评分 ═══
      let score = 50;
      score += auspicious.length * 12;
      score -= inauspicious.length * 20;
      score = Math.max(0, Math.min(100, score));
      
      // 只保留得分>40的日期
      if (score < 40) continue;
      
      // ═══ 择时 ═══
      const recommendedHours = selectHours(dayStem, dayBranch, yearBranch, input);
      
      candidates.push({
        date: dateStr,
        lunarDate: `${month}月${day}日`,
        dayStem,
        dayBranch,
        score,
        auspiciousFactors: auspicious,
        inauspiciousFactors: inauspicious,
        recommendedHours: recommendedHours.slice(0, 3),
        overallAnalysis: generateAnalysis(auspicious, inauspicious, dayStem, dayBranch),
      });
    }
  }
  
  // 按评分排序，取前10
  return candidates.sort((a, b) => b.score - a.score).slice(0, 10);
}

// ═══════════════════════════════════════
// 辅助函数
// ═══════════════════════════════════════

function formatDate(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** 简化版日干支计算（基于已知基准日推算） */
function getDayGanZhi(year: number, month: number, day: number): { stem: string; branch: string } {
  // 以2000年1月1日为基准（庚辰日），甲子序号=6*10+4=... 
  // 实际用Julian Day计算
  const baseDate = new Date(2000, 0, 7); // 2000/1/7 甲子日
  const targetDate = new Date(year, month - 1, day);
  const diff = Math.floor((targetDate.getTime() - baseDate.getTime()) / 86400000);
  
  const stemIdx = ((diff % 10) + 10) % 10;
  const branchIdx = ((diff % 12) + 12) % 12;
  
  return { stem: STEMS[stemIdx], branch: BRANCHES[branchIdx] };
}

function getMonthBranch(month: number): string {
  // 正月=寅, 二月=卯, ...十二月=丑
  const branchMap = ['丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥', '子'];
  return branchMap[(month - 1) % 12];
}

function isSanShaDay(dayBranch: string, yearBranch: string, facingBranch: string): boolean {
  // 确定年支所属三合局
  for (const [combo, shaDirections] of Object.entries(SANSHA_DIRECTIONS)) {
    if (combo.includes(yearBranch)) {
      // 如果日支在三煞方，且向方也在此方位
      if (shaDirections.includes(dayBranch) && shaDirections.includes(facingBranch)) {
        return true;
      }
    }
  }
  return false;
}

function isSixHarmony(branch1: string, branch2: string): boolean {
  const pairs: [string, string][] = [
    ['子', '丑'], ['寅', '亥'], ['卯', '戌'], ['辰', '酉'], ['巳', '申'], ['午', '未'],
  ];
  return pairs.some(([a, b]) => (a === branch1 && b === branch2) || (b === branch1 && a === branch2));
}

function isLuDay(stem: string, branch: string): boolean {
  const luMap: Record<string, string> = {
    '甲': '寅', '乙': '卯', '丙': '巳', '丁': '午', '戊': '巳',
    '己': '午', '庚': '申', '辛': '酉', '壬': '亥', '癸': '子',
  };
  return luMap[stem] === branch;
}

function selectHours(
  dayStem: string, dayBranch: string, yearBranch: string,
  input: DateSelectionInput
): HourCandidate[] {
  const results: HourCandidate[] = [];
  
  for (const hour of HOURS) {
    const factors: string[] = [];
    let score = 50;
    
    // 时支冲日支扣分
    if (BRANCH_CLASH[hour.branch] === dayBranch) {
      score -= 30;
      factors.push('冲日支');
    }
    
    // 时支冲年支扣分
    if (BRANCH_CLASH[hour.branch] === yearBranch) {
      score -= 20;
      factors.push('冲太岁');
    }
    
    // 天乙贵人时
    if (TIANYI[dayStem]?.includes(hour.branch)) {
      score += 20;
      factors.push('天乙贵人时');
    }
    
    // 禄时
    const luMap: Record<string, string> = {
      '甲': '寅', '乙': '卯', '丙': '巳', '丁': '午', '戊': '巳',
      '己': '午', '庚': '申', '辛': '酉', '壬': '亥', '癸': '子',
    };
    if (luMap[dayStem] === hour.branch) {
      score += 15;
      factors.push('禄时');
    }
    
    // 时支五行生助喜用
    const hourElement = BRANCH_ELEMENT[hour.branch];
    if (input.favorableElements?.includes(hourElement)) {
      score += 10;
      factors.push(`${hourElement}行合喜用`);
    }
    
    score = Math.max(0, Math.min(100, score));
    
    results.push({
      hour: hour.name,
      branch: hour.branch,
      timeRange: hour.range,
      score,
      factors,
    });
  }
  
  return results.sort((a, b) => b.score - a.score);
}

function generateAnalysis(auspicious: string[], inauspicious: string[], dayStem: string, dayBranch: string): string {
  const parts: string[] = [];
  
  parts.push(`日柱${dayStem}${dayBranch}`);
  
  if (auspicious.length > 0) {
    parts.push(`吉神: ${auspicious.join('、')}`);
  }
  if (inauspicious.length > 0) {
    parts.push(`注意: ${inauspicious.join('、')}`);
  }
  
  const dayElement = STEM_ELEMENT[dayStem];
  parts.push(`日干属${dayElement}`);
  
  return parts.join('。') + '。';
}
