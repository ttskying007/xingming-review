/**
 * 玄空飞星风水引擎
 *
 * 核心算法：
 * 1. 元运判定：根据入住年份确定当运星（PERIOD_YEARS）
 * 2. 运盘：当运星入中宫，按洛书轨迹飞布九宫
 * 3. 山盘：坐山对应宫位的运星入中宫，按坐山三元龙阴阳顺/逆飞
 * 4. 向盘：朝向对应宫位的运星入中宫，按朝向三元龙阴阳顺/逆飞
 * 5. 替卦：兼向时使用 FACING_SUBSTITUTION_RULES 替换飞星
 * 6. 星曜组合吉凶判定
 */

import type {
  FengshuiSchoolPlugin, YangHouseInput, YinHouseInput,
  SchoolResult, FlyingStarChart, FlyingStarPalace,
} from '../types';
import {
  PERIOD_YEARS, MOUNTAIN_YINYANG, MOUNTAIN_SAN_YUAN,
  NINE_STARS, FACING_SUBSTITUTION_RULES, LUOSHU_BASE, MOUNTAIN_DEGREES,
} from '../constants';
import { analyzeExtendedPatterns, collectXuankongFeatures } from './xuankong_patterns';
import { resolveMoveInYear } from './move_in';

// ===== 常量 =====

/** 洛书九宫飞布顺序（从中宫开始）：中→乾→兑→艮→离→坎→坤→震→巽
 *  P0 修复（2026-08-31 阴宅阶段五复用时发现）：原数组第 3-9 项顺序错乱
 *  （艮坤兑震巽离坎 ← 错；应为兑艮离坎坤震巽），导致整盘飞泊偏离洛书路径。
 *  依据：沈氏玄空学下卦飞泊路径（与注释一致），阳宅/阴宅玄空排盘共用此口径。 */
const FLY_ORDER: ReadonlyArray<readonly [number, number]> = [
  [1, 1], [0, 0], [0, 1], [0, 2], [1, 0], [1, 2], [2, 0], [2, 1], [2, 2],
];

/** 宫位名称映射（row, col）→ 宫名 */
const PALACE_NAMES: Record<string, { name: string; direction: string }> = {
  '1,1': { name: '中宫', direction: '中' },
  '0,0': { name: '乾宫', direction: '西北' },
  '0,1': { name: '兑宫', direction: '西' },
  '0,2': { name: '艮宫', direction: '东北' },
  '1,0': { name: '离宫', direction: '南' },
  '1,2': { name: '坎宫', direction: '北' },
  '2,0': { name: '坤宫', direction: '西南' },
  '2,1': { name: '震宫', direction: '东' },
  '2,2': { name: '巽宫', direction: '东南' },
};

/** 二十四山 → 后天八卦（用于查找山所在宫位） */
const MOUNTAIN_TO_GUA: Record<string, string> = {
  '壬': '坎', '子': '坎', '癸': '坎',
  '丑': '艮', '艮': '艮', '寅': '艮',
  '甲': '震', '卯': '震', '乙': '震',
  '辰': '巽', '巽': '巽', '巳': '巽',
  '丙': '离', '午': '离', '丁': '离',
  '未': '坤', '坤': '坤', '申': '坤',
  '庚': '兑', '酉': '兑', '辛': '兑',
  '戌': '乾', '乾': '乾', '亥': '乾',
};

/** 后天八卦 → 宫位坐标 [row, col]
 *  P0 修复（同 FLY_ORDER）：原表兑艮巽离四宫坐标与 PALACE_NAMES 错位，
 *  导致山盘/向盘入中星取错宫（旺山旺向等格局判定全错）。坐标以下方 PALACE_NAMES 为准。 */
const GUA_POS: Record<string, [number, number]> = {
  '坎': [1, 2], '坤': [2, 0], '震': [2, 1], '巽': [2, 2],
  '乾': [0, 0], '兑': [0, 1], '艮': [0, 2], '离': [1, 0],
};

// ===== 核心算法 =====

/** 确定元运
 * B507：2044+ 回卷修正 —— 旧公式 `((year-2024)/20)%9+1` 在 2044 给二运（应为回卷后一运，
 * off-by-one）。正确：从 2044（新周期甲辰九运终）起每 20 年一运：p = ((year-2044)/20 %9)+1。
 * 与 sanyuan_jiuyun.currentYunStar 同口径（180 年周期）。 */
export function getPeriod(year: number): number {
  for (let p = 9; p >= 1; p--) {
    const range = PERIOD_YEARS[p];
    if (range && year >= range[0] && year <= range[1]) return p;
  }
  // 2044年以后，循环推算（2044→一运，2064→二运…）
  const base = Math.floor((year - 2044) / 20);
  return ((base % 9) + 9) % 9 + 1;
}

/**
 * 飞星飞布九宫
 * @param centerStar 入中宫的星（1-9）
 * @param forward true=顺飞（递增），false=逆飞（递减）
 */
function flyStars(centerStar: number, forward: boolean): number[][] {
  const grid: number[][] = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];

  for (let i = 0; i < 9; i++) {
    const [r, c] = FLY_ORDER[i];
    const offset = forward ? i : -i;
    grid[r][c] = ((centerStar - 1 + offset) % 9 + 9) % 9 + 1;
  }

  return grid;
}

/** 获取山所在宫位的运星 */
function getStarAtPalace(periodStars: number[][], mountain: string): number {
  const gua = MOUNTAIN_TO_GUA[mountain];
  if (!gua) return periodStars[1][1]; // 默认中宫
  const [r, c] = GUA_POS[gua];
  return periodStars[r][c];
}

/** 获取山的三元龙阴阳（用于决定顺逆飞） */
/** 获取山的顺逆飞判定：以「入中星在运盘原图的同元龙」阴阳为准（沈氏口径：寄宫论阴阳）
 *  P0 修复（2026-08-31 阴宅阶段五复用发现）：原实现取坐/向山自身阴阳，但沈氏玄空
 *  下卦排盘法则是山/向星入中后按其【原图同元龙】定顺逆（天元龙入中顺飞同理——
 *  实质：阳则顺、阴则逆，但阴阳归属查的是星之原图山，不是坐向山）。
 *  例：八运乾山巽向（旺山旺向），山星 8 入中，8 原图在离，取午（天元龙，阴）→ 逆飞。 */
function getMountainYinYang(mountain: string): boolean {
  return MOUNTAIN_YINYANG[mountain] === '阳';
}

/** 入中星元旦盘原宫的同元龙阴阳（沈氏口径：星之原图同元龙定顺逆）
 *  例：八运乾山巽向，山星 9 入中 → 9 原图离宫 → 离宫天元龙 = 午（阴）→ 逆飞。 */
function getStarYinYang(star: number, sanYuan: '地元龙' | '天元龙' | '人元龙', refMountain: string): boolean {
  const STAR_PALACE: Record<number, string> = {
    1: '坎', 2: '坤', 3: '震', 4: '巽', 5: '中', 6: '乾', 7: '兑', 8: '艮', 9: '离',
  };
  const gua = STAR_PALACE[star];
  if (!gua || gua === '中') {
    // 五黄入中无原宫：下卦口径寄坐/向山自身阴阳定顺逆
    // （验证例：七运酉山卯向，向星 5 入中，卯天元阴 → 逆飞 → 向星 7 到卯 = 旺向）
    return MOUNTAIN_YINYANG[refMountain] === '阳';
  }
  const mountains = Object.entries(MOUNTAIN_TO_GUA).filter(([, g]) => g === gua).map(([m]) => m);
  const target = mountains.find(m => MOUNTAIN_SAN_YUAN[m] === sanYuan);
  if (target) return MOUNTAIN_YINYANG[target] === '阳';
  return MOUNTAIN_YINYANG[refMountain] === '阳';
}

/** 查找替卦规则（沈氏玄空标准）
 * 仅当 replace=true 时返回替星，replace=false（地元龙/天元龙）不替
 */
function findSubstitution(mountain: string): number | null {
  const rule = FACING_SUBSTITUTION_RULES.find(r => r.original === mountain);
  if (!rule) return null;
  // replace=false 表示该山不替（地元龙子午卯酉、天元龙乾坤艮巽）
  if (rule.replace === false) return null;
  return rule.star;
}

/** 排完整飞星盘 */
export function buildFlyingStarChart(
  sitting: string,
  facing: string,
  moveInYear: number,
  isJian: boolean,
): FlyingStarChart {
  const period = getPeriod(moveInYear);

  // 1. 排运盘
  const periodStars = flyStars(period, true);

  // 2. 排山盘
  let mountainCenterStar = getStarAtPalace(periodStars, sitting);
  let isReplacement = false;
  let mountainOriginal = mountainCenterStar;
  let mountainSubstitute = mountainCenterStar;

  if (isJian) {
    const sub = findSubstitution(sitting);
    if (sub !== null && sub !== mountainCenterStar) {
      mountainOriginal = mountainCenterStar;
      mountainSubstitute = sub;
      mountainCenterStar = sub;
      isReplacement = true;
    }
  }

  const mountainForward = getStarYinYang(mountainCenterStar, MOUNTAIN_SAN_YUAN[sitting] ?? '天元龙', sitting);
  const mountainStars = flyStars(mountainCenterStar, mountainForward);

  // 3. 排向盘
  let facingCenterStar = getStarAtPalace(periodStars, facing);
  let facingOriginal = facingCenterStar;
  let facingSubstitute = facingCenterStar;

  if (isJian) {
    const sub = findSubstitution(facing);
    if (sub !== null && sub !== facingCenterStar) {
      facingOriginal = facingCenterStar;
      facingSubstitute = sub;
      facingCenterStar = sub;
      isReplacement = true;
    }
  }

  const facingForward = getStarYinYang(facingCenterStar, MOUNTAIN_SAN_YUAN[facing] ?? '天元龙', facing);
  const facingStars = flyStars(facingCenterStar, facingForward);

  // 4. 构建宫位详情
  const palaces: FlyingStarPalace[] = [];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const key = `${r},${c}`;
      const info = PALACE_NAMES[key];
      if (info) {
        palaces.push({
          position: info.name,
          direction: info.direction,
          periodStar: periodStars[r][c],
          mountainStar: mountainStars[r][c],
          facingStar: facingStars[r][c],
          baseStar: LUOSHU_BASE[r][c],
        });
      }
    }
  }

  const chart: FlyingStarChart = {
    period,
    sitting,
    facing,
    periodStars,
    mountainStars,
    facingStars,
    isReplacement,
    palaces,
  };

  if (isReplacement) {
    chart.replacementDetails = {
      mountainOriginal,
      mountainSubstitute,
      facingOriginal,
      facingSubstitute,
    };
  }

  return chart;
}

// ===== 吉凶评分 =====

/** 评估单宫星曜组合 */
function evaluatePalace(palace: FlyingStarPalace, period: number): {
  score: number; notes: string;
} {
  let score = 50;
  const notes: string[] = [];
  const { mountainStar: ms, facingStar: fs, periodStar: ps } = palace;

  // 山星当运旺星
  if (ms === period) { score += 15; notes.push(`山星${NINE_STARS[ms]?.name || ms}当运旺，利人丁`); }
  // 向星当运旺星
  if (fs === period) { score += 15; notes.push(`向星${NINE_STARS[fs]?.name || fs}当运旺，利财运`); }

  // 三吉星（一白、六白、八白）
  const sanji = [1, 6, 8];
  if (sanji.includes(ms)) score += 5;
  if (sanji.includes(fs)) score += 5;

  // 五黄煞
  if (ms === 5 || fs === 5 || ps === 5) {
    score -= 10;
    notes.push(`${palace.position}有五黄煞，宜化解`);
  }

  // 二五交加
  if ((ms === 2 && fs === 5) || (ms === 5 && fs === 2)) {
    score -= 15;
    notes.push(`${palace.position}二五交加，主病灾`);
  }

  // 山下水（山星在向方）/ 上山龙（向星在坐方）— 简化判定
  if (ms === fs) {
    score += 3;
    notes.push(`${palace.position}山向同星，气场专一`);
  }

  return { score: Math.max(0, Math.min(100, score)), notes: notes.join('；') };
}

function scoreXuankong(chart: FlyingStarChart): {
  score: number; recommendations: string[]; auspicious: string[]; inauspicious: string[];
} {
  const recs: string[] = [];
  const auspicious: string[] = [];
  const inauspicious: string[] = [];
  let totalScore = 0;
  let count = 0;

  if (chart.isReplacement) {
    recs.push('本局使用替卦，格局有变化，需结合实际地形判断');
  }

  for (const palace of chart.palaces || []) {
    const { score, notes } = evaluatePalace(palace, chart.period);
    totalScore += score;
    count++;
    if (notes) recs.push(notes);

    if (score >= 65) auspicious.push(palace.direction);
    if (score <= 35) inauspicious.push(palace.direction);
  }

  const avgScore = count > 0 ? Math.round(totalScore / count) : 50;
  return { score: avgScore, recommendations: recs, auspicious, inauspicious };
}

// ===== 四大格局判定 =====

/** 玄空飞星四大格局 */
function checkFourPatterns(chart: FlyingStarChart): {
  wangShanWangXiang: boolean;   // 旺山旺向
  shangShanXiaShui: boolean;    // 上山下水
  shuangXingDaoZuo: boolean;    // 双星到坐
  shuangXingDaoXiang: boolean;  // 双星到向
} {
  const period = chart.period;
  // B5619 guarded：`chart` 由插件入口构造（B5616 已把坐向归一为 24 山并留痕），此处查表恒命中
  const sitGua = MOUNTAIN_TO_GUA[chart.sitting] || '坎';
  const facGua = MOUNTAIN_TO_GUA[chart.facing] || '离';
  const [sr, sc] = GUA_POS[sitGua] ?? [1, 2];
  const [fr, fc] = GUA_POS[facGua] ?? [2, 2];

  const mountainStarAtSitting = chart.mountainStars[sr][sc];
  const facingStarAtFacing = chart.facingStars[fr][fc];
  const mountainStarAtFacing = chart.mountainStars[fr][fc];
  const facingStarAtSitting = chart.facingStars[sr][sc];

  // 旺山旺向：山星旺气到坐山，向星旺气到朝向
  const wangShanWangXiang = mountainStarAtSitting === period && facingStarAtFacing === period;

  // 上山下水：山星旺气在向方（上山），向星旺气在坐方（下水）
  const shangShanXiaShui = mountainStarAtFacing === period && facingStarAtSitting === period;

  // 双星到坐：山星和向星的当运旺星都飞到坐山宫
  const shuangXingDaoZuo = mountainStarAtSitting === period && facingStarAtSitting === period;

  // 双星到向：山星和向星的当运旺星都飞到朝向宫
  const shuangXingDaoXiang = mountainStarAtFacing === period && facingStarAtFacing === period;

  return { wangShanWangXiang, shangShanXiaShui, shuangXingDaoZuo, shuangXingDaoXiang };
}

// ===== 城门诀 =====

/** 八卦宫位按顺时针排列（用于城门诀计算相邻宫位） */
const BAGUA_CLOCKWISE = ['坎', '艮', '震', '巽', '离', '坤', '兑', '乾'];

/**
 * 城门诀判定
 * 规则：坐山两侧隔一宫的方位，如果该方位向星为当运旺星或生气星，则为可用城门
 */
function checkChengMenJue(chart: FlyingStarChart, sitting: string): {
  hasChengMen: boolean;
  chengMenDirections: string[];
  notes: string;
} {
  // B5619 guarded：`sitting` 由插件入口归一（B5616 留痕），此处查表恒命中
  const sitGua = MOUNTAIN_TO_GUA[sitting] || '坎';
  const period = chart.period;
  const chengMenDirections: string[] = [];

  // 找到坐山卦在八卦顺序中的位置
  const sitIdx = BAGUA_CLOCKWISE.indexOf(sitGua);
  if (sitIdx < 0) {
    return { hasChengMen: false, chengMenDirections: [], notes: '无法确定坐山卦位' };
  }

  // 坐山两侧隔一宫的方位（左隔一宫、右隔一宫）
  const leftIdx = (sitIdx - 2 + 8) % 8;
  const rightIdx = (sitIdx + 2) % 8;
  const candidates = [BAGUA_CLOCKWISE[leftIdx], BAGUA_CLOCKWISE[rightIdx]];

  for (const gua of candidates) {
    const [r, c] = GUA_POS[gua] ?? [0, 0];
    const facingStar = chart.facingStars[r][c];
    const info = Object.values(PALACE_NAMES).find(p => p.name === `${gua}宫`);
    const dirName = info?.direction || gua;

    // 向星为当运旺星或生气星（当运星前后一星为生气星）
    const isWangStar = facingStar === period;
    const shengQiStar1 = ((period - 1 + 9) % 9) + 1; // 前一星
    const shengQiStar2 = (period % 9) + 1;           // 后一星（生气）
    const isShengQi = facingStar === shengQiStar1 || facingStar === shengQiStar2;

    if (isWangStar || isShengQi) {
      chengMenDirections.push(`${dirName}（${gua}宫，向星${facingStar}）`);
    }
  }

  const hasChengMen = chengMenDirections.length > 0;
  const notes = hasChengMen
    ? `城门方位可用：${chengMenDirections.join('、')}，宜开门或见水`
    : '当前元运无可用城门方位';

  return { hasChengMen, chengMenDirections, notes };
}

// ===== 零正神 =====

/**
 * 零正神判定
 * 正神位：当运旺星飞到的方位，宜见山（高大）
 * 零神位：与正神对冲的方位（合十），宜见水（低洼）
 */
function checkLingZhengShen(chart: FlyingStarChart): {
  zhengShenPositions: string[];   // 正神位（宜见山）
  lingShenPositions: string[];    // 零神位（宜见水）
  notes: string;
} {
  const period = chart.period;
  const zhengShenPositions: string[] = [];
  const lingShenPositions: string[] = [];

  for (const palace of chart.palaces || []) {
    // 向星为当运旺星的方位 → 正神位（宜见山）
    if (palace.facingStar === period) {
      zhengShenPositions.push(`${palace.direction}（${palace.position}，向星${period}）`);
    }
    // 零神位：向星与当运星合十（相加=10）
    const complement = 10 - period;
    if (palace.facingStar === complement) {
      lingShenPositions.push(`${palace.direction}（${palace.position}，向星${complement}）`);
    }
  }

  const parts: string[] = [];
  if (zhengShenPositions.length > 0) {
    parts.push(`正神位（宜见山）：${zhengShenPositions.join('、')}`);
  }
  if (lingShenPositions.length > 0) {
    parts.push(`零神位（宜见水）：${lingShenPositions.join('、')}`);
  }

  return {
    zhengShenPositions,
    lingShenPositions,
    notes: parts.join('；') || '当前元运零正神分布特殊',
  };
}

// ===== 插件导出 =====

/**
 * B5616 —— **坐向未提供 ⇒ 按「子山午向」推演**必须留痕（B3859/B5615 同族）。
 *
 * 旧写法 `yangInput.sitting || '子'` / `yangInput.facing || '午'` 是**静默兜底**：
 * 玄空是**计分派**，坐向决定 12 宫飞星、四大格局（旺山旺向/上山下水/双星到坐/双星到向）、
 * 城门诀、零正神——全盘结论都建立在虚构的「子山午向」上，而报告上只写「玄空飞星 62 分」。
 * 入住年（B4080）已有 `moveInYearProvenance` + `provenanceNote`，坐向这一半此前**没有**。
 */
export const xuankongFallbacks: string[] = [];
const tracedSitting = (kind: string, key: unknown, fallback: string): string => {
  xuankongFallbacks.push(`${kind}:${String(key)}→${fallback}`);
  return fallback;
};

export const xuankongPlugin: FengshuiSchoolPlugin = {
  school: 'xuankong',
  name: '玄空飞星',

  analyze(input: YangHouseInput | YinHouseInput): SchoolResult {
    const yangInput = input as YangHouseInput;
    /**
     * B4080 — 入住年缺失时按**当前元运起始年**（2024 甲辰起九运）推算是**有依据的**：
     * 不知入住年时，"按当运论"正是玄空飞星的常规做法。但同样要留痕，
     * 否则用户分不清"我填的 2024"与"系统默认的 2024"。
     */
    // B5564/B5566：入住年统一走解析器（moveInYear 优先，其次 moveInDate）
    const resolvedYear = resolveMoveInYear(yangInput);
    const moveInYearAssumed = resolvedYear == null;
    const moveInYear = resolvedYear ?? 2024;
    // B5616：坐向是玄空盘的根，缺了必须留痕（不再静默 子/午）
    const sittingInput = String(yangInput.sitting ?? '');
    const facingInput = String(yangInput.facing ?? '');
    const sittingResolved = Boolean(MOUNTAIN_TO_GUA[sittingInput]);
    const facingResolved = Boolean(MOUNTAIN_TO_GUA[facingInput]);
    const sitting = sittingResolved ? sittingInput : tracedSitting('sitting', sittingInput, '子');
    const facing = facingResolved ? facingInput : tracedSitting('facing', facingInput, '午');

    // 判断是否兼向（坐向偏离中线超4.5度即为兼向，每山15°取其1/3）
    // 子山中线=0°，需环形取差（如 sittingDeg=357 与 0° 的偏差是 3° 而非 357°）
    const mountainCenter = MOUNTAIN_DEGREES[sitting] ?? 0;
    const sittingDeg = yangInput.sittingDegree ?? mountainCenter;
    const rawDev = Math.abs(sittingDeg - mountainCenter) % 360;
    const deviation = Math.min(rawDev, 360 - rawDev);
    const isJian = deviation > 4.5;

    const chart = buildFlyingStarChart(sitting, facing, moveInYear, isJian);
    const { score, recommendations, auspicious, inauspicious } = scoreXuankong(chart);

    // 四大格局判定
    const patterns = checkFourPatterns(chart);
    const patternNotes: string[] = [];
    if (patterns.wangShanWangXiang) patternNotes.push('旺山旺向：山星旺气到坐、向星旺气到向，丁财两旺');
    if (patterns.shangShanXiaShui) patternNotes.push('上山下水：山星旺气在向方、向星旺气在坐方，丁财两败');
    if (patterns.shuangXingDaoZuo) patternNotes.push('双星到坐：山向两星旺气聚于坐方，利丁不利财');
    if (patterns.shuangXingDaoXiang) patternNotes.push('双星到向：山向两星旺气聚于向方，利财不利丁');

    // 城门诀
    const chengMen = checkChengMenJue(chart, sitting);

    // 零正神
    const lingZheng = checkLingZhengShen(chart);

    // E2.1 扩展格局（全盘合十/伏吟反吟/三般卦）+ 特征标记汇集
    const extendedPatterns = analyzeExtendedPatterns(chart);
    const xuankongFeatures = collectXuankongFeatures(chart, patterns, extendedPatterns);

    return {
      school: 'xuankong',
      schoolName: '玄空飞星',
      score,
      details: {
        chart, moveInYear, isJian,
        /** B4080：入住年是用户给的还是按当运推定（有依据，但必须可分辨） */
        moveInYearProvenance: moveInYearAssumed ? 'assumed-period-start' : 'input',
        /**
         * B5616：坐向来源（`input` = 24 山之一；`assumed` = 未提供/未解析，按子山午向推演）。
         * 与 `moveInYearProvenance`、`houseGuaProvenance`（B5615）同构。
         */
        sittingProvenance: {
          source: sittingResolved && facingResolved ? 'input' : 'assumed',
          assumed: !(sittingResolved && facingResolved),
          assumedSitting: !sittingResolved,
          assumedFacing: !facingResolved,
        },
        /**
         * B4082：**人类可读备注**。结构化 provenance 只有专门代码读得到，
         * 而「流派详情」是通用展开（`Object.entries(details)`）—— 备注能被直接看到。
         * B5616：坐向与入住年**两条推定都要写**（旧版只有入住年一条）。
         */
        ...((moveInYearAssumed || !(sittingResolved && facingResolved))
          ? {
              provenanceNote: [
                !(sittingResolved && facingResolved)
                  ? `未提供坐向（坐山「${sittingInput || '空'}」/向「${facingInput || '空'}」），玄空盘按子山午向推演——四大格局/城门诀/零正神结论仅供参考`
                  : null,
                moveInYearAssumed
                  ? `未提供入住年，按当运起点 ${moveInYear} 年推算（非用户输入）`
                  : null,
              ].filter(Boolean).join('；'),
            }
          : {}),
        patterns,
        chengMen,
        lingZheng,
        extendedPatterns,
        xuankongFeatures,
      },
      auspicious,
      inauspicious,
      recommendations: [
        // B5616：坐向推定放在建议首位（分数与格局照算，但必须先说清盘是按什么推的）
        ...(!(sittingResolved && facingResolved)
          ? [`坐向未提供，本盘按子山午向推演，四大格局与城门诀结论仅供参照（补填坐向后重算）`]
          : []),
        ...recommendations,
        ...patternNotes,
        ...extendedPatterns.notes,
        chengMen.notes,
        lingZheng.notes,
      ],
      passages: [
        '沈氏玄空学·卷一·论元运',
        '沈氏玄空学·卷二·论飞星',
        '地理辨正·天玉经',
      ],
      sourceVerification: 'paraphrased',
    };
  },
};
