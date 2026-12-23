/**
 * 紫白飞星年月叠加计算引擎
 *
 * 计算内容：
 * 1. 宅命盘飞星（基于坐向+入宅年）
 * 2. 年飞星叠加
 * 3. 月飞星叠加
 * 4. 三星组合评估（山星+向星+流年星）
 */

// B503：紫白入中/运星接入 G53 真算法模块
import { annualCenterStar, monthCenterStar, currentYunStar } from '../sanyuan_jiuyun';

// ═══════════════════════════════════════
// 类型定义
// ═══════════════════════════════════════

export interface ZibaiPalace {
  palaceId: number;       // 宫位 1-9
  palaceName: string;     // 方位名
  mountainStar: number;   // 山星（坐星）
  facingStar: number;     // 向星
  yearStar: number;       // 流年飞星
  monthStar: number;      // 流月飞星
  combinedScore: number;  // 综合评分 0-100
  assessment: string;     // 评价
  isTimely: boolean;      // 是否当旺
  recommendations: string[];
}

export interface ZibaiResult {
  period: number;             // 运数（7/8/9运）
  periodStar: number;        // 当运星
  palaces: ZibaiPalace[];    // 九宫分析
  bestDirection: string;     // 最佳方向
  worstDirection: string;    // 最差方向
  overallScore: number;      // 整体评分
}

// ═══════════════════════════════════════
// 常量
// ═══════════════════════════════════════

/** 洛书九宫顺序（用于飞星排布） */
const LOSHU_ORDER = [5, 6, 7, 8, 9, 1, 2, 3, 4]; // 飞星顺飞序

/** 九宫方位名 */
const PALACE_NAMES: Record<number, string> = {
  1: '坎(北)', 2: '坤(西南)', 3: '震(东)', 4: '巽(东南)',
  5: '中宫', 6: '乾(西北)', 7: '兑(西)', 8: '艮(东北)', 9: '离(南)',
};

/** 九宫洛书排列(行列→宫位ID) */
const LOSHU_GRID = [[4, 9, 2], [3, 5, 7], [8, 1, 6]];

/** 飞星路线（中宫→各宫的飞泊顺序） */
const FLY_PATH = [5, 6, 7, 8, 9, 1, 2, 3, 4];

/** 坐向→入中宫星号映射（简化版，取坐山所属洛书数） */
const SITTING_STAR: Record<string, number> = {
  '子': 1, '癸': 1, '壬': 1,
  '丑': 8, '艮': 8, '寅': 8,
  '甲': 3, '卯': 3, '乙': 3,
  '辰': 4, '巽': 4, '巳': 4,
  '丙': 9, '午': 9, '丁': 9,
  '未': 2, '坤': 2, '申': 2,
  '庚': 7, '酉': 7, '辛': 7,
  '戌': 6, '乾': 6, '亥': 6,
};

/** 各运当旺/退气/衰死星 */
function getStarTimeliness(star: number, period: number): 'wang' | 'sheng' | 'tui' | 'sha' {
  if (star === period) return 'wang'; // 当旺
  if (star === (period % 9) + 1) return 'sheng'; // 生气（下一运）
  const diff = (period - star + 9) % 9;
  if (diff <= 2) return 'tui'; // 退气
  return 'sha'; // 衰死
}

// ═══════════════════════════════════════
// 核心计算
// ═══════════════════════════════════════

/** 飞星布局：将入中数飞布到九宫 */
function flyStars(centerStar: number, forward: boolean = true): number[] {
  const result = new Array(9).fill(0);
  for (let i = 0; i < 9; i++) {
    const palaceIdx = FLY_PATH[i] - 1; // 0-based
    if (forward) {
      result[palaceIdx] = ((centerStar - 1 + i) % 9) + 1;
    } else {
      result[palaceIdx] = ((centerStar - 1 - i + 18) % 9) + 1;
    }
  }
  return result;
}

/** 年紫白入中：B503 起接入 G53 真算法（sanyuan_jiuyun.annualCenterStar）。
 * 旧「简化公式」（元内递减）已删：对拍 1865 应二白给成九紫，1985 应八白给成六白，全盘年星错位。
 * 语证锚点：《入地眼》紫白起例/《沈氏玄空》流年紫白：上元甲子一白入中，元内逐年顺飞。 */
const getYearCenterStar = annualCenterStar;

/** 月紫白入中：B503 起接入真算法（年支定正月起星：子午卯酉八白/寅申巳亥二黑/辰戌丑未五黄，逐月逆数）。
 * 旧 yearStar*3 魔数伪算法已删。 */
const getMonthCenterStar = monthCenterStar;

/** 计算完整紫白飞星叠加结果 */
export function calculateZibaiOverlay(
  sitting: string,
  year: number,
  month: number = 1,
): ZibaiResult {
  // 1. 确定当前运数：B503 改用 currentYunStar 真算法（1864 起每 20 年一运，180 年回卷；
  //    旧硬编码 2024/2004/1984/6 仅覆盖 1984-2043 且 2044 后错误停在九运）
  const period = currentYunStar(year).yun;

  // 2. 山星盘（坐山入中顺飞）
  const sittingStar = SITTING_STAR[sitting] || 5;
  const mountainStars = flyStars(sittingStar, true);

  // 3. 向星盘（向星入中：向=坐的对宫，简化取 10-坐）
  const facingStarCenter = ((10 - sittingStar - 1 + 9) % 9) + 1;
  const facingStars = flyStars(facingStarCenter, true);

  // 4. 年飞星
  const yearCenter = getYearCenterStar(year);
  const yearStars = flyStars(yearCenter, true);

  // 5. 月飞星
  const monthCenter = getMonthCenterStar(year, month);
  const monthStars = flyStars(monthCenter, true);

  // 6. 组合评估
  const palaces: ZibaiPalace[] = [];
  let bestScore = -Infinity, worstScore = Infinity;
  let bestDir = '', worstDir = '';

  for (let pid = 1; pid <= 9; pid++) {
    const idx = pid - 1;
    const mStar = mountainStars[idx];
    const fStar = facingStars[idx];
    const yStar = yearStars[idx];
    const moStar = monthStars[idx];

    // 评分逻辑
    let score = 50;
    const timely = getStarTimeliness(fStar, period);
    const isTimely = timely === 'wang' || timely === 'sheng';

    // 向星当旺加分
    if (fStar === period) score += 25;
    else if (fStar === (period % 9) + 1) score += 15;
    else if (timely === 'sha') score -= 20;

    // 山星当旺加分
    if (mStar === period) score += 15;
    else if (mStar === (period % 9) + 1) score += 10;

    // 年星影响
    if (yStar === period || yStar === (period % 9) + 1) score += 10;
    if (yStar === 5 || yStar === 2) score -= 15; // 二黑五黄

    // 双星组合
    if (fStar === 8 && mStar === 8) score += 20; // 双八到向
    if (fStar === 9 && mStar === 9) score += 18; // 双九
    if (fStar === 5 && mStar === 5) score -= 30; // 双五黄

    score = Math.max(5, Math.min(100, score));

    // 评价
    let assessment: string;
    if (score >= 80) assessment = '大吉，旺气汇聚';
    else if (score >= 65) assessment = '吉，气场和顺';
    else if (score >= 50) assessment = '平，中规中矩';
    else if (score >= 35) assessment = '偏凶，需化解';
    else assessment = '大凶，慎用此位';

    // 建议
    const recommendations: string[] = [];
    if (fStar === 5 || yStar === 5) recommendations.push('宜放铜器化解五黄煞');
    if (fStar === 2 || yStar === 2) recommendations.push('宜放金属物品化解二黑病符');
    if (isTimely && fStar === period) recommendations.push('旺位宜多活动，催旺财运');
    if (mStar === period) recommendations.push('此位利人丁健康，宜设卧室');

    const palaceName = PALACE_NAMES[pid] || `${pid}宫`;
    palaces.push({
      palaceId: pid,
      palaceName,
      mountainStar: mStar,
      facingStar: fStar,
      yearStar: yStar,
      monthStar: moStar,
      combinedScore: score,
      assessment,
      isTimely,
      recommendations,
    });

    if (score > bestScore) { bestScore = score; bestDir = palaceName; }
    if (score < worstScore) { worstScore = score; worstDir = palaceName; }
  }

  const overallScore = Math.round(palaces.reduce((s, p) => s + p.combinedScore, 0) / 9);

  return {
    period,
    periodStar: period,
    palaces,
    bestDirection: bestDir,
    worstDirection: worstDir,
    overallScore,
  };
}
