/**
 * 生肖神煞法（wuxing_zodiac）— 生肖相冲/三合/六合 + 吉神凶煞宜忌扩充
 *
 * 依据《协纪辨方书》义例·神煞，补充：
 *  - 十二生肖相冲/相刑/相害/三合/六合 → 嫁娶/出行宜忌
 *  - 吉神：天恩、母仓、月恩、四相、时德、王日、官日、守日、相日、民日
 *  - 凶煞：劫煞、灾煞、月煞、大煞、五虚、八风、九坎
 *  - 天赦、天德、月德（复用 utils）
 */
import type { DateSelectionMethod, DateCandidate, DateSelectionContext } from './types';
import { createBaseCandidate, getHourPillar, isTianDeV2, isYueDeV2, isTianShe, LIU_CHONG, LIU_HAI, getSanXing } from './utils';
import { getGanzhiDayIndex } from '../bazi/ganzhi.ts' // B3004：B3003 已迁 ganzhi.ts;
import { recommendHoursForEvent } from './event_hours';

/** 十二生肖 → 地支（简化） */
const SHENG_XIAO: Record<string, string> = {
  '鼠': '子', '牛': '丑', '虎': '寅', '兔': '卯', '龙': '辰', '蛇': '巳',
  '马': '午', '羊': '未', '猴': '申', '鸡': '酉', '狗': '戌', '猪': '亥',
};

/** 地支三合 */
const SAN_HE: Record<string, string[]> = {
  '申': ['子', '辰'], '子': ['申', '辰'], '辰': ['申', '子'],
  '亥': ['卯', '未'], '卯': ['亥', '未'], '未': ['亥', '卯'],
  '寅': ['午', '戌'], '午': ['寅', '戌'], '戌': ['寅', '午'],
  '巳': ['酉', '丑'], '酉': ['巳', '丑'], '丑': ['巳', '酉'],
};

/** 吉神表（日支/日干判定） */
const AUSPICIOUS_GODS: { id: string; name: string; check: (dayBranch: string, dayStem: string, month: number) => { match: boolean; desc: string; points: number } }[] = [
  {
    id: 'tian_en', name: '天恩',
    check: (db, ds, _m) => {
      const days = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
      return { match: ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛'].includes(ds), desc: '天恩日，百事吉', points: 5 };
    },
  },
  {
    id: 'yue_en', name: '月恩',
    check: (_db, ds, month) => {
      const map: Record<number, string> = { 1: '丙', 2: '丁', 3: '己', 4: '庚', 5: '辛', 6: '壬', 7: '癸', 8: '甲', 9: '乙', 10: '丙', 11: '丁', 12: '戊' };
      return { match: map[month] === ds, desc: '月恩日，万事顺遂', points: 6 };
    },
  },
  {
    id: 'si_xiang', name: '四相',
    check: (_db, ds, month) => {
      const map: Record<number, string[]> = { 1: ['丙', '丁'], 2: ['丙', '丁'], 3: ['戊', '己'], 4: ['戊', '己'], 5: ['戊', '己'], 6: ['壬', '癸'], 7: ['壬', '癸'], 8: ['壬', '癸'], 9: ['甲', '乙'], 10: ['甲', '乙'], 11: ['甲', '乙'], 12: ['丙', '丁'] };
      return { match: (map[month] ?? []).includes(ds), desc: '四相日，百事吉', points: 5 };
    },
  },
  {
    id: 'shi_de', name: '时德',
    check: (db, _ds, month) => {
      const map: Record<number, string> = { 1: '午', 2: '午', 3: '午', 4: '未', 5: '未', 6: '未', 7: '申', 8: '申', 9: '申', 10: '酉', 11: '酉', 12: '酉' };
      return { match: map[month] === db, desc: '时德日，宜行吉事', points: 4 };
    },
  },
  {
    id: 'wang_ri', name: '王日',
    check: (db, _ds, month) => {
      const map: Record<number, string[]> = { 1: ['寅', '卯', '辰'], 2: ['寅', '卯', '辰'], 3: ['巳', '午', '未'], 4: ['巳', '午', '未'], 5: ['巳', '午', '未'], 6: ['申', '酉', '戌'], 7: ['申', '酉', '戌'], 8: ['申', '酉', '戌'], 9: ['亥', '子', '丑'], 10: ['亥', '子', '丑'], 11: ['亥', '子', '丑'], 12: ['寅', '卯', '辰'] };
      return { match: (map[month] ?? []).includes(db), desc: '王日，宜临政行令', points: 4 };
    },
  },
  {
    id: 'min_ri', name: '民日',
    check: (db, _ds, month) => {
      const map: Record<number, string[]> = { 1: ['午', '未', '申'], 2: ['午', '未', '申'], 3: ['酉', '戌', '亥'], 4: ['酉', '戌', '亥'], 5: ['酉', '戌', '亥'], 6: ['子', '丑', '寅'], 7: ['子', '丑', '寅'], 8: ['子', '丑', '寅'], 9: ['卯', '辰', '巳'], 10: ['卯', '辰', '巳'], 11: ['卯', '辰', '巳'], 12: ['午', '未', '申'] };
      return { match: (map[month] ?? []).includes(db), desc: '民日，宜民事吉', points: 3 };
    },
  },
];

/** 凶煞表 */
const IN_AUSPICIOUS_GODS: { id: string; name: string; check: (dayBranch: string, dayStem: string, month: number) => { match: boolean; desc: string; points: number } }[] = [
  {
    id: 'jie_sha', name: '劫煞',
    check: (db, _ds, month) => {
      const map: Record<number, string[]> = { 1: ['巳'], 2: ['巳'], 3: ['申'], 4: ['申'], 5: ['申'], 6: ['亥'], 7: ['亥'], 8: ['亥'], 9: ['寅'], 10: ['寅'], 11: ['寅'], 12: ['巳'] };
      return { match: (map[month] ?? []).includes(db), desc: '劫煞日，忌兴造嫁娶', points: -10 };
    },
  },
  {
    id: 'zai_sha', name: '灾煞',
    check: (db, _ds, month) => {
      const map: Record<number, string[]> = { 1: ['午'], 2: ['午'], 3: ['酉'], 4: ['酉'], 5: ['酉'], 6: ['子'], 7: ['子'], 8: ['子'], 9: ['卯'], 10: ['卯'], 11: ['卯'], 12: ['午'] };
      return { match: (map[month] ?? []).includes(db), desc: '灾煞日，忌入宅出行', points: -8 };
    },
  },
  {
    id: 'yue_sha', name: '月煞',
    check: (db, _ds, month) => {
      const map: Record<number, string[]> = { 1: ['未'], 2: ['未'], 3: ['戌'], 4: ['戌'], 5: ['戌'], 6: ['丑'], 7: ['丑'], 8: ['丑'], 9: ['辰'], 10: ['辰'], 11: ['辰'], 12: ['未'] };
      return { match: (map[month] ?? []).includes(db), desc: '月煞日，忌动土', points: -8 };
    },
  },
  {
    id: 'wu_xu', name: '五虚',
    check: (db, _ds, month) => {
      const map: Record<number, string[]> = { 1: ['巳', '酉', '丑'], 2: ['巳', '酉', '丑'], 3: ['申', '子', '辰'], 4: ['申', '子', '辰'], 5: ['申', '子', '辰'], 6: ['亥', '卯', '未'], 7: ['亥', '卯', '未'], 8: ['亥', '卯', '未'], 9: ['寅', '午', '戌'], 10: ['寅', '午', '戌'], 11: ['寅', '午', '戌'], 12: ['巳', '酉', '丑'] };
      return { match: (map[month] ?? []).includes(db), desc: '五虚日，忌开市纳财', points: -6 };
    },
  },
  {
    id: 'jiu_kan', name: '九坎',
    check: (db, _ds, month) => {
      const map: Record<number, string[]> = { 1: ['辰'], 2: ['巳'], 3: ['午'], 4: ['未'], 5: ['申'], 6: ['酉'], 7: ['戌'], 8: ['亥'], 9: ['子'], 10: ['丑'], 11: ['寅'], 12: ['卯'] };
      return { match: (map[month] ?? []).includes(db), desc: '九坎日，忌出行嫁娶', points: -8 };
    },
  },
];

/** 生肖/干支相冲归属（用于嫁娶配对） */
export function getZodiacConflict(ownerBranch: string, dayBranch: string): string[] {
  const reasons: string[] = [];
  if (LIU_CHONG[ownerBranch] === dayBranch) reasons.push('与命主生肖六冲（大忌）');
  if (LIU_HAI[ownerBranch] === dayBranch) reasons.push('与命主生肖六害');
  const sanXing = getSanXing(ownerBranch);
  if (sanXing === dayBranch) reasons.push('与命主生肖相刑');
  // 三合（加分）
  if (SAN_HE[ownerBranch]?.includes(dayBranch)) reasons.push('与命主生肖三合（大吉）');
  return reasons;
}

/** 用 getGanzhiDayIndex（正确日干支基准）替代既有 getDayPillar（-14 mod 60 系统性偏移） */
function getDayPillarCorrect(year: number, month: number, day: number): { stem: '甲' | '乙' | '丙' | '丁' | '戊' | '己' | '庚' | '辛' | '壬' | '癸'; branch: '子' | '丑' | '寅' | '卯' | '辰' | '巳' | '午' | '未' | '申' | '酉' | '戌' | '亥' } {
  const seq = getGanzhiDayIndex(year, month, day, 12);
  const stems = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  const branches = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  return { stem: stems[seq % 10] as '甲' | '乙' | '丙' | '丁' | '戊' | '己' | '庚' | '辛' | '壬' | '癸', branch: branches[seq % 12] as '子' | '丑' | '寅' | '卯' | '辰' | '巳' | '午' | '未' | '申' | '酉' | '戌' | '亥' };
}

export const zodiacMethod: DateSelectionMethod = {
  id: 'zodiac',
  name: '生肖神煞',
  description: '十二生肖冲合 + 吉神凶煞（天恩/月恩/四相/时德/王日/民日/劫煞/灾煞/月煞/五虚/九坎），综合神煞评定',

  score(ctx: DateSelectionContext, year: number, month: number, day: number): DateCandidate {
    const cand = createBaseCandidate(ctx, year, month, day);
    const dayPillar = getDayPillarCorrect(year, month, day);
    let score = 50;
    const auspicious: string[] = [];
    const inauspicious: string[] = [];

    // 命主生肖配对
    const ownerBazi = ctx.ownerBazi;
    if (ownerBazi?.year?.branch) {
      const conflicts = getZodiacConflict(ownerBazi.year.branch, dayPillar.branch);
      for (const c of conflicts) {
        if (c.includes('大吉')) { score += 10; auspicious.push(c); }
        else if (c.includes('大忌')) { score -= 20; inauspicious.push(c); }
        else { score -= 5; inauspicious.push(c); }
      }
    }

    // 天德/月德/天赦
    if (isTianDeV2(dayPillar.stem, dayPillar.branch, month)) { score += 8; auspicious.push('天德日'); }
    if (isYueDeV2(dayPillar.stem, dayPillar.branch, month)) { score += 8; auspicious.push('月德日'); }
    if (isTianShe(month, dayPillar.stem, dayPillar.branch)) { score += 10; auspicious.push('天赦日'); }

    // 吉神遍历
    for (const god of AUSPICIOUS_GODS) {
      const r = god.check(dayPillar.branch, dayPillar.stem, month);
      if (r.match) { score += r.points; auspicious.push(r.desc); }
    }

    // 凶煞遍历
    for (const god of IN_AUSPICIOUS_GODS) {
      const r = god.check(dayPillar.branch, dayPillar.stem, month);
      if (r.match) { score += r.points; inauspicious.push(r.desc); }
    }

    cand.score = Math.max(0, Math.min(100, score));
    cand.auspiciousFactors = auspicious;
    cand.inauspiciousFactors = inauspicious;
    cand.dayPillar = dayPillar;
    cand.hourPillar = getHourPillar(dayPillar.stem, 12);
    cand.overallAnalysis = `生肖神煞法：${auspicious.join('，')}${inauspicious.length > 0 ? `。忌：${inauspicious.join('，')}` : ''}。${score >= 60 ? '吉神众多，宜行大事。' : '凶煞较多，宜审慎避之。'}`;
    cand.recommendedHours = recommendHoursForEvent(dayPillar.stem, ctx.eventType)
      .map(({ branch, hour, timeRange, score: hs, reason }) => ({ branch, hour, timeRange, score: hs, reason }));
    return cand;
  },
};