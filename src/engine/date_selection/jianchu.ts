/**
 * 建除十二神法（jianchu）— 十二直完整流派
 *
 * 依据《协纪辨方书》义例·建除（十二月建起建）：
 *  正月建寅、二月建卯、三月建辰… 月支起「建」，次日为「除」…顺布十二神：
 *  建、除、满、平、定、执、破、危、成、收、开、闭。
 *
 * 通书歌诀：「建满平收黑，除危定执黄；成开皆可用，闭破不相当。」
 * 建除为黄黑道的基础（与黄道十二神互为表里），此处按各神宜忌细则评分。
 */
import type { DateSelectionMethod, DateCandidate, DateSelectionContext } from './types';
import { createBaseCandidate, getHourPillar } from './utils';
import { getGanzhiDayIndex } from '../bazi/ganzhi.ts' // B3004：B3003 已迁 ganzhi.ts;
import { recommendHoursForEvent } from './event_hours';
import { getUtcFromLocal, getJulianDayFromUtc, sunApparentLongitudeDeg } from '../astro_ephemeris';

/** 建除十二神宜忌细则 */
export const JIAN_CHU_12: { name: string; grade: '黄' | '黑' | '平'; favorable: string[]; unfavorable: string[]; note: string }[] = [
  { name: '建', grade: '黑', favorable: ['出行', '上任', '祈福'], unfavorable: ['动土', '开仓', '嫁娶'], note: '旺相之日，宜出行上任，忌动土开仓' },
  { name: '除', grade: '黄', favorable: ['祛病', '扫舍', '解除', '服药'], unfavorable: ['嫁娶', '远行'], note: '除旧布新，宜祛病扫舍解除' },
  { name: '满', grade: '黑', favorable: ['祭祀', '祈福', '结亲', '开市'], unfavorable: ['服药', '求医'], note: '丰收圆满，宜祭祀祈福结亲开市' },
  { name: '平', grade: '平', favorable: ['修饰垣墙', '平治道涂'], unfavorable: ['大事'], note: '平常无奇，宜修饰垣墙平治道涂' },
  { name: '定', grade: '黄', favorable: ['冠带', '安床', '会亲', '订盟'], unfavorable: ['词讼', '出行'], note: '安定平稳，宜冠带安床会亲订盟' },
  { name: '执', grade: '黄', favorable: ['捕捉', '纳畜', '立券', '成交'], unfavorable: ['出行', '嫁娶'], note: '固执威仪，宜捕捉纳畜立券成交' },
  { name: '破', grade: '黑', favorable: ['破屋', '坏垣'], unfavorable: ['诸事不宜'], note: '刚旺破败，宜破屋坏垣，余事勿取' },
  { name: '危', grade: '黄', favorable: ['安床', '祭祀', '祈福'], unfavorable: ['登山', '乘船'], note: '危险之地，宜安床祭祀祈福' },
  { name: '成', grade: '黄', favorable: ['开市', '入学', '嫁娶', '上任'], unfavorable: ['诉讼'], note: '成就万物，宜开市入学嫁娶上任' },
  { name: '收', grade: '黑', favorable: ['纳财', '进人口', '收养'], unfavorable: ['安葬', '出行', '开市'], note: '收成结果，宜纳财进人口收养' },
  { name: '开', grade: '黄', favorable: ['开市', '安葬', '出行', '动土'], unfavorable: ['余事'], note: '开通顺利，宜开市安葬出行动土' },
  { name: '闭', grade: '黑', favorable: ['筑堤', '塞穴', '断蚁'], unfavorable: ['开市', '出行', '安葬'], note: '坚固闭塞，宜筑堤塞穴断蚁，余事勿取' },
];

/** 十二月建支（校正：公历 1 月=丑、2 月=寅…12 月=子；贴近立春分界） */
/**
 * B4177 — **事由别名**（UI 口语 → 传统术语）。
 * 键 = `EventType` 的取值；值 = 该事由在古籍里可能出现的写法。
 * 只用于「宜/忌」词表匹配，**不参与打分**。
 */
export const EVENT_ALIASES: Record<string, string[]> = {
  开业: ['开市', '交易', '立券'],
  嫁娶: ['嫁娶', '结亲', '纳采'],
  安葬: ['安葬', '破土', '启攒'],
  动土: ['动土', '修造', '起基'],
  搬迁: ['移徙', '入宅', '移居'],
  入宅: ['入宅', '移徙'],
  出行: ['出行', '远行', '赴任'],
};

export const MONTH_JIAN: Record<number, string> = {
  1: '丑', 2: '寅', 3: '卯', 4: '辰', 5: '巳', 6: '午',
  7: '未', 8: '申', 9: '酉', 10: '戌', 11: '亥', 12: '子',
};

const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

/**
 * B2545 精确节气月建：太阳黄经 30° 分界（与 bazi_engine.calculateBazi L166 同口径）。
 * 大雪 255°=子月起、小寒 285°=丑月、立春 315°=寅月…。
 * 修正 MONTH_JIAN 公历月近似的节气换月误差（每年每月节前 1-6 天：如 2025-02-03 立春前建丑非寅、
 * 01-03 小寒前建子非丑——探针实证 sunLong 314.57°/283.02°）。
 */
export function solarMonthJianOf(year: number, month: number, day: number): string {
  const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')} 12:00`;
  const jd = getJulianDayFromUtc(getUtcFromLocal(iso, 'Asia/Shanghai'));
  const sunLong = sunApparentLongitudeDeg(jd);
  const monthZhiIdx = Math.floor(((sunLong + 105 + 360) % 360) / 30);
  return BRANCHES[monthZhiIdx];
}

/** 用 getGanzhiDayIndex（正确日干支基准）替代既有 getDayPillar（-14 mod 60 系统性偏移） */
function getDayPillarCorrect(year: number, month: number, day: number): { stem: '甲' | '乙' | '丙' | '丁' | '戊' | '己' | '庚' | '辛' | '壬' | '癸'; branch: '子' | '丑' | '寅' | '卯' | '辰' | '巳' | '午' | '未' | '申' | '酉' | '戌' | '亥' } {
  const seq = getGanzhiDayIndex(year, month, day, 12);
  const stems = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  const branches = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  return { stem: stems[seq % 10] as '甲' | '乙' | '丙' | '丁' | '戊' | '己' | '庚' | '辛' | '壬' | '癸', branch: branches[seq % 12] as '子' | '丑' | '寅' | '卯' | '辰' | '巳' | '午' | '未' | '申' | '酉' | '戌' | '亥' };
}

/**
 * 计算某月某日的建除十二神
 * @param month 公历月份 1-12
 * @param dayBranch 日支
 */
export function getJianChuGod(month: number, dayBranch: string, jianBranch?: string): { name: string; grade: '黄' | '黑' | '平'; favorable: string[]; unfavorable: string[]; note: string } {
  // B2545：月建可传精确节气月支（太阳黄经 30° 分界）；缺省回落公历月近似表（向后兼容）
  // B3956：月建查不到 ⇒ **未判定**（旧写法 `?? '寅'` 把越界月当成"正月建寅"⇒ 直接判「建」日、黄道吉）
  const jianBranchResolved = jianBranch ?? MONTH_JIAN[month] ?? '';
  if (!jianBranchResolved) {
    return { name: '未判定', grade: '平', favorable: [], unfavorable: [], note: '公历月越界、月建未解析，建除十二神不作判定' };
  }
  const jianIdx = BRANCHES.indexOf(jianBranchResolved);
  const dayIdx = BRANCHES.indexOf(dayBranch);
  /**
   * B5086 —— **支名无法解析时不许判「建」日**。
   *
   * 旧写 `return JIAN_CHU_12[0]`，而 `JIAN_CHU_12[0]` 是 `{ name:'建', grade:'黑' }` ——
   * 即“查不到”被落成**一个具体的黄黑结论**（建日·黑道凶日，−15 分）。
   * 与 B3956（`MONTH_JIAN[month] ?? '寅'` ⇒ 判「建」日）是同一条弧线，只是入口不同。
   */
  if (jianIdx === -1 || dayIdx === -1) {
    return {
      name: '未判定', grade: '平', favorable: [], unfavorable: [],
      note: `月建/日支无法解析（月建=${jianBranchResolved || '(空)'}，日支=${dayBranch || '(空)'}），建除十二神不作判定`,
    };
  }
  const offset = (dayIdx - jianIdx + 12) % 12;
  return JIAN_CHU_12[offset];
}

export const jianchuMethod: DateSelectionMethod = {
  id: 'jianchu',
  name: '建除十二神',
  description: '《协纪辨方书》建除十二直：正月建寅起建，顺布除满平定执破危成收开闭，各神宜忌细分评分',

  score(ctx: DateSelectionContext, year: number, month: number, day: number): DateCandidate {
    const cand = createBaseCandidate(ctx, year, month, day);
    const dayPillar = getDayPillarCorrect(year, month, day);
    let score = 50;
    const auspicious: string[] = [];
    const inauspicious: string[] = [];

    const god = getJianChuGod(month, dayPillar.branch, solarMonthJianOf(year, month, day));
    if (god.grade === '黄') {
      score += 16;
      auspicious.push(`建除${god.name}日（黄道吉日）：${god.note}`);
    } else if (god.grade === '黑') {
      score -= 15;
      inauspicious.push(`建除${god.name}日（黑道凶日）：${god.note}`);
    } else if (god.name === '未判定') {
      // B5086：未判定不产出“平日”这种结论（它连十二神之一都不是）
      inauspicious.push(`建除：${god.note}`);
    } else {
      auspicious.push(`建除${god.name}日（平日）：${god.note}`);
    }

    // 事件与宜忌匹配：所选事由是否在该神宜/忌范围
    const event = ctx.eventType;
    /**
     * B4177 — **事由别名**（本批实测的真缺陷）。
     *
     * `JIAN_CHU_12` 的 `favorable/unfavorable` 用的是**传统择日术语**（开市 / 移徙 / 结亲…），
     * 而 UI 的 `EVENTS` 是口语（**开业** / **搬迁** …）。
     * 原判据 `event.includes(f) || f.includes(event)` 对这两组词**恒 false**：
     *   "开业".includes("开市") = false， "开市".includes("开业") = false
     * ⇒ 用户选「开业」时，**"忌开市"这类提示一条都不会出现**（实测：开业 58.40 与"非法事由" 58.40 完全相同）。
     *
     * 别名依据是传统术语的通行对应（开市=开业/开张、移徙=搬迁、结亲=嫁娶），不是自造判据：
     * 只是把"用户说的话"翻成"书上写的词"，**分数与吉凶判据一个字没动**。
     */
    const aliases = EVENT_ALIASES[event] ?? [event];
    const hits = (words: string[]) =>
      words.some((f) => aliases.some((a) => a === f || a.includes(f) || f.includes(a)));
    const isFavored = hits(god.favorable);
    const isForbidden = hits(god.unfavorable);
    if (isFavored) { score += 10; auspicious.push(`此日宜${event}`); }
    if (isForbidden) { score -= 20; inauspicious.push(`此日忌${event}`); }

    cand.score = Math.max(0, Math.min(100, score));
    cand.auspiciousFactors = auspicious;
    cand.inauspiciousFactors = inauspicious;
    cand.dayPillar = dayPillar;
    cand.hourPillar = getHourPillar(dayPillar.stem, 12);
    cand.overallAnalysis = `建除法：当日为建除「${god.name}」，属${god.grade === '黄' ? '黄道吉日' : god.grade === '黑' ? '黑道凶日' : '平日'}。${god.note}。${isFavored ? `事由「${event}」正合此日所宜。` : ''}${isForbidden ? `事由「${event}」犯此日之忌。` : ''}`;
    cand.recommendedHours = recommendHoursForEvent(dayPillar.stem, ctx.eventType)
      .map(({ branch, hour, timeRange, score: hs, reason }) => ({ branch, hour, timeRange, score: hs, reason }));
    return cand;
  },
};
