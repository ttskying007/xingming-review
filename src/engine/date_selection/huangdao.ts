/**
 * 黄道黑道法（huangdao）— 十二神值日
 *
 * 依据《协纪辨方书》义例·黄道黑道：
 *  青龙、明堂、金匮、天德、玉堂、司命 — 黄道六神（吉）
 *  天刑、朱雀、白虎、天牢、玄武、勾陈 — 黑道六神（凶）
 *
 * 起法（通书常用「月支起青龙」口诀）：
 *  子午月：青龙起申，卯酉月：青龙起寅，
 *  寅申月：青龙起子，巳亥月：青龙起午，
 *  辰戌月：青龙起辰，丑未月：青龙起戌。
 * 自青龙起依十二支顺布：青龙→明堂→天刑→朱雀→金匮→天德→白虎→玉堂→天牢→玄武→司命→勾陈。
 *
 * 时黄道：以日支起青龙（同月法，按日支六组对应），推十二时辰吉凶，
 * 通书口诀「子午申位，卯酉寅位，寅申子位，巳亥午位，辰戌辰位，丑未戌位」。
 */
import type { DateSelectionMethod, DateCandidate, DateSelectionContext } from './types';
import { createBaseCandidate, getHourPillar, isTianDeV2, isYueDeV2 } from './utils';
import { getGanzhiDayIndex } from '../bazi/ganzhi.ts' // B3004：B3003 已迁 ganzhi.ts;
import { solarMonthJianOf } from './jianchu';
import { recommendHoursForEvent } from './event_hours';

/** 黄道十二神（序：起青龙后顺布） */
export const HUANGDAO_12: { name: string; isYellow: boolean; nature: string; taboos: string[] }[] = [
  { name: '青龙', isYellow: true,  nature: '天乙星，贵人吉神，百事皆宜', taboos: [] },
  { name: '明堂', isYellow: true,  nature: '贵人星，宜见贵、上任、安床', taboos: ['不宜大兴土木'] },
  { name: '天刑', isYellow: false, nature: '刑伤星，忌兴讼、出行、动土', taboos: ['忌诉讼', '忌动土'] },
  { name: '朱雀', isYellow: false, nature: '口舌星，忌搬弄口舌、嫁娶', taboos: ['忌嫁娶', '忌词讼'] },
  { name: '金匮', isYellow: true,  nature: '财宝星，宜开市、纳财、交易', taboos: [] },
  { name: '天德', isYellow: true,  nature: '福德星，百事皆宜，最宜嫁娶、开市', taboos: [] },
  { name: '白虎', isYellow: false, nature: '凶暴星，忌动土、安葬、出行', taboos: ['忌安葬', '忌动土'] },
  { name: '玉堂', isYellow: true,  nature: '文曲星，宜入学、会友、求谋', taboos: [] },
  { name: '天牢', isYellow: false, nature: '监禁星，忌安葬、嫁娶、出行', taboos: ['忌安葬', '忌嫁娶'] },
  { name: '玄武', isYellow: false, nature: '盗贼星，忌搬迁、远行、安葬', taboos: ['忌搬迁', '忌远行'] },
  { name: '司命', isYellow: true,  nature: '凤辇星，宜作灶、祭祀、嫁娶', taboos: [] },
  { name: '勾陈', isYellow: false, nature: '纠缠星，忌婚嫁、诉讼、开市', taboos: ['忌婚嫁', '忌开市'] },
];

export const HUANGDAO_NAMES = HUANGDAO_12.map(h => h.name);

/** 月建支 → 青龙起位（十二支分组，通书口诀） */
const QING_LONG_START: Record<string, string> = {
  '子': '申', '午': '申',
  '卯': '寅', '酉': '寅',
  '寅': '子', '申': '子',
  '巳': '午', '亥': '午',
  '辰': '辰', '戌': '辰',
  '丑': '戌', '未': '戌',
};

/** 公历月份 → 月建支（校正：1月=丑、2月=寅…12月=子；月份整体后移一位，贴近立春分界） */
const MONTH_JIAN: Record<number, string> = {
  1: '丑', 2: '寅', 3: '卯', 4: '辰', 5: '巳', 6: '午',
  7: '未', 8: '申', 9: '酉', 10: '戌', 11: '亥', 12: '子',
};

const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

/**
 * 用 getGanzhiDayIndex（正确日干支基准）替代既有 getDayPillar（-14 mod 60 系统性偏移）
 * @returns 日干支 { stem, branch }
 */
function getDayPillarCorrect(year: number, month: number, day: number): { stem: '甲' | '乙' | '丙' | '丁' | '戊' | '己' | '庚' | '辛' | '壬' | '癸'; branch: '子' | '丑' | '寅' | '卯' | '辰' | '巳' | '午' | '未' | '申' | '酉' | '戌' | '亥' } {
  const seq = getGanzhiDayIndex(year, month, day, 12);
  const stems = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  const branches = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  return { stem: stems[seq % 10] as '甲' | '乙' | '丙' | '丁' | '戊' | '己' | '庚' | '辛' | '壬' | '癸', branch: branches[seq % 12] as '子' | '丑' | '寅' | '卯' | '辰' | '巳' | '午' | '未' | '申' | '酉' | '戌' | '亥' };
}

/**
 * 计算某月某日支的十二值日神序列
 * 黄道黑道日随月建变化：月支起青龙（子午月起申、卯酉起寅、寅申起子、巳亥起午、辰戌起辰、丑未起戌），
 * 自青龙顺布十二支。当日值神 = 十二神序列中「日支相对青龙起位偏移」位置。
 * @param month 公历月份 1-12
 * @param dayBranch 日支
 * @returns 十二神序列（从当日值神起顺布）
 */
export function getHuangDaoByDayBranch(month: number, dayBranch: string, jianBranchOverride?: string): { name: string; isYellow: boolean; nature: string; taboos: string[] }[] {
  // B2547：可传精确节气月建支（黄经 30° 分界，复用 B2545 solarMonthJianOf）；缺省回落公历月近似表
  // B3956：月建/青龙起始查不到 ⇒ **未判定**（旧写法落「寅/申」⇒ 十二神退回默认序列，首神青龙=黄道吉）
  const jianBranch = jianBranchOverride ?? MONTH_JIAN[month] ?? '';
  const start = jianBranch ? QING_LONG_START[jianBranch] ?? '' : '';
  const startIdx = start ? BRANCHES.indexOf(start) : -1;
  const dayIdx = BRANCHES.indexOf(dayBranch);
  if (startIdx === -1 || dayIdx === -1) {
    return BRANCHES.map(() => ({ name: '未判定', isYellow: false, nature: '月建或日支未解析，黄道黑道不作判定', taboos: [] }));
  }
  const offset = (dayIdx - startIdx + 12) % 12;
  return HUANGDAO_12.map((_, i) => HUANGDAO_12[(offset + i) % 12]);
}

/**
 * 取某日值神（当日黄道/黑道判定）
 */
export function getDayHuangDao(month: number, dayBranch: string, jianBranchOverride?: string): { name: string; isYellow: boolean; nature: string; taboos: string[] } {
  return getHuangDaoByDayBranch(month, dayBranch, jianBranchOverride)[0];
}

/**
 * 十二时辰黄道判定：以日支起青龙（日上起青龙），推各时辰值神
 * 口诀同月法：按日支六组对应起位（子午起申、卯酉起寅、寅申起子、巳亥起午、辰戌起辰、丑未起戌）
 * @returns 12 时辰（子~亥）各值神
 */
export function getHourHuangDao(dayBranch: string): { hour: string; name: string; isYellow: boolean }[] {
  // B3956：日支不在表内 ⇒ 未判定（旧写法落「申」⇒ 从青龙起，十二时辰全判黄道）
  const start = QING_LONG_START[dayBranch] ?? '';
  const startIdx = start ? BRANCHES.indexOf(start) : -1;
  const dayIdx = BRANCHES.indexOf(dayBranch);
  if (startIdx === -1 || dayIdx === -1) {
    // B3956：未判定时**不能退回 HUANGDAO_12[0]（青龙=黄道吉）** —— 那等于"不知道也判吉"
    return BRANCHES.map((b) => ({ hour: b, name: '未判定', isYellow: false }));
  }
  // 时黄道：青龙起于 start 所值时支，自该时支顺布十二神。
  // 某时支的值神 = 十二神序列中「时支相对青龙起位偏移」位置（与日黄道同构）。
  return BRANCHES.map((b, i) => {
    const godIdx = (i - startIdx + 12) % 12;
    const god = HUANGDAO_12[godIdx];
    return { hour: b, name: god.name, isYellow: god.isYellow };
  });
}

export const huangdaoMethod: DateSelectionMethod = {
  id: 'huangdao',
  name: '黄道黑道',
  description: '《协纪辨方书》黄道黑道十二神值日：青龙明堂金匮天德玉堂司命为黄道吉日，天刑朱雀白虎天牢玄武勾陈为黑道凶日',

  score(ctx: DateSelectionContext, year: number, month: number, day: number): DateCandidate {
    const cand = createBaseCandidate(ctx, year, month, day);
    const dayPillar = getDayPillarCorrect(year, month, day);
    let score = 50;
    const auspicious: string[] = [];
    const inauspicious: string[] = [];

    const god = getDayHuangDao(month, dayPillar.branch, solarMonthJianOf(year, month, day));
    if (god.isYellow) {
      score += 18;
      auspicious.push(`黄道吉日·${god.name}（${god.nature}）`);
    } else {
      score -= 16;
      inauspicious.push(`黑道凶日·${god.name}（${god.nature}）`);
    }

    // 天德/月德并见加分（黄道+天德双重吉）
    if (isTianDeV2(dayPillar.stem, dayPillar.branch, month)) { score += 8; auspicious.push('天德日'); }
    if (isYueDeV2(dayPillar.stem, dayPillar.branch, month)) { score += 8; auspicious.push('月德日'); }

    // 十二时辰黄道：统计吉时辰占比（推荐时辰用）
    const hourGods = getHourHuangDao(dayPillar.branch);
    const goodHours = hourGods.filter(h => h.isYellow).map(h => h.hour);

    cand.score = Math.max(0, Math.min(100, score));
    cand.auspiciousFactors = auspicious;
    cand.inauspiciousFactors = inauspicious;
    cand.dayPillar = dayPillar;
    cand.hourPillar = getHourPillar(dayPillar.stem, 12);
    cand.overallAnalysis = `黄道黑道法：当日值神${god.name}，${god.isYellow ? '属黄道吉日' : '属黑道凶日'}。${god.nature}。今日${goodHours.length}个时辰为黄道（${goodHours.join('、')}时）。${score >= 60 ? '可选用。' : '避用为宜。'}`;
    // 推荐时辰：事件时段约束 + 黄道吉时辰优先
    cand.recommendedHours = recommendHoursForEvent(dayPillar.stem, ctx.eventType)
      .map(({ branch, hour, timeRange, score: hs, reason }) => {
        const isGood = goodHours.includes(branch);
        return {
          branch, hour, timeRange,
          score: isGood ? Math.min(100, hs + 10) : Math.max(0, hs - 10),
          reason: `${reason}${isGood ? '；该时辰属黄道（吉）' : '；该时辰属黑道（凶）'}`,
        };
      });
    return cand;
  },
};
