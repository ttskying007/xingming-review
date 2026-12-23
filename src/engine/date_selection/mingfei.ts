/**
 * 鸣吠法（mingfei）— 协纪辨方书·一行经双日表实装（B622）
 *
 * 权威锚（docs/gj/txt/xieji_bianfang.txt L704-706）：
 * - 一行云：鸣吠者，五性安葬之辰也。用之者得金鸡鸣玉犬吠，上下相呼，亡灵安稳，子孙富昌。
 *   「鸣吠日者：庚午壬申癸酉壬午甲申乙酉庚寅丙申丁酉壬寅丙午己酉庚申辛酉也」——大葬日。
 * - 一行经云：鸣吠对日者，用之破土斩草也。
 *   「鸣吠对日者：丙寅丁卯丙子辛卯甲午庚子癸卯壬子甲寅乙卯也」——小葬/破土日。
 * - 考原曰：鸣吠对者乃与鸣吠对冲之日（己丑日无对冲；庚寅与甲申、壬寅与丙申又互为对冲）。
 * - 神煞起例：大葬日曰金鸡鸣玉犬吠，小葬日曰鸣吠对。
 *
 * 既往问题（B620 台账）：宫位级神煞误把鸣吠对做月支位表（与天医自我复制），已废置；
 * 本模块按协纪明文以干支日表实装于择日体系。
 */
import { getDayPillar, createBaseCandidate } from './utils';
import { recommendHoursForEvent } from './event_hours';
import type { DateSelectionMethod } from './types';

/** 鸣吠日（大葬）十四日 —— 一行经逐字 */
export const MINGFEI_DAYS = [
  '庚午', '壬申', '癸酉', '壬午', '甲申', '乙酉', '庚寅',
  '丙申', '丁酉', '壬寅', '丙午', '己酉', '庚申', '辛酉',
] as const;

/** 鸣吠对日（破土斩草/小葬）十日 —— 一行经逐字 */
export const MINGFEIDUI_DAYS = [
  '丙寅', '丁卯', '丙子', '辛卯', '甲午', '庚子', '癸卯', '壬子', '甲寅', '乙卯',
] as const;

export type MingfeiKind = 'mingfei' | 'mingfeidui' | null;

/** 干支日柱判定：鸣吠（大葬）/鸣吠对（破土斩草）/否 */
export function getMingfeiKind(ganzhi: string): MingfeiKind {
  if ((MINGFEI_DAYS as readonly string[]).includes(ganzhi)) return 'mingfei';
  if ((MINGFEIDUI_DAYS as readonly string[]).includes(ganzhi)) return 'mingfeidui';
  return null;
}

/** 按公历日判定鸣吠/鸣吠对 */
export function getMingfeiKindByDate(year: number, month: number, day: number): MingfeiKind {
  const p = getDayPillar(year, month, day);
  return getMingfeiKind(`${p.stem}${p.branch}`);
}

/** 考原注：鸣吠对日与鸣吠日互为对冲（干同支冲）验证律 */
export function isMingfeiDuiChong(ganzhiA: string, ganzhiB: string): boolean {
  if (ganzhiA.length !== 2 || ganzhiB.length !== 2) return false;
  const ZHI = '子丑寅卯辰巳午未申酉戌亥';
  return ganzhiA[0] === ganzhiB[0] &&
    (ZHI.indexOf(ganzhiA[1]) + 6) % 12 === ZHI.indexOf(ganzhiB[1]);
}

// ============================================================================
// B654：鸣吠法接入综合择日（葬事专用面）——「鸣吠消费接线（择日评分面）」待办落地
//
// 协纪辨方书·一行经（本文件顶部锚）：鸣吠日=五性安葬之辰（大葬），鸣吠对日=
// 破土斩草之用（小葬）——两表均系葬事专用，非安葬/破土事由不消费（中性不计分，
// 不臆造他事宜忌）。安葬遇鸣吠日吉（金鸡鸣玉犬吠上下相呼）、动土遇鸣吠对日吉。
// 评分系数与建除/黄道同尺度（±15 档），守门 b654_mingfei_wiring_duipai.test.ts。
// ============================================================================

export const mingfeiMethod: DateSelectionMethod = {
  id: 'mingfei',
  name: '鸣吠法',
  description: '《协纪辨方书》一行经：鸣吠日安葬（大葬）、鸣吠对日破土斩草（小葬）——葬事专用',
  score(ctx, year, month, day) {
    const cand = createBaseCandidate(ctx, year, month, day);
    const kind = getMingfeiKindByDate(year, month, day);
    const event = ctx.eventType;
    if (event === '安葬') {
      if (kind === 'mingfei') {
        cand.score = 50 + 15;
        cand.auspiciousFactors.push('鸣吠日（大葬）：一行经「五性安葬之辰，得金鸡鸣玉犬吠，上下相呼」');
        cand.clauses.push('鸣吠日宜安葬（协纪·一行经）');
      } else if (kind === 'mingfeidui') {
        // 鸣吠对系破土斩草用，非安葬正辰——中性注记不计分（协纪分工明文）
        cand.auspiciousFactors.push('鸣吠对日（小葬/破土斩草用）：非安葬正辰，不计分');
      }
    } else if (event === '动土') {
      if (kind === 'mingfeidui') {
        cand.score = 50 + 15;
        cand.auspiciousFactors.push('鸣吠对日：一行经「用之破土斩草也」');
        cand.clauses.push('鸣吠对日宜破土斩草（协纪·一行经）');
      } else if (kind === 'mingfei') {
        cand.auspiciousFactors.push('鸣吠日（安葬用）：非破土正辰，不计分');
      }
    }
    // 他事（开业/嫁娶/搬迁/入宅/出行）：葬事专用不消费——中性 50 分原样返回
    // recommendedHours：通用吉时推荐（与其他法同源，B654 守门要求非空）
    cand.recommendedHours = recommendHoursForEvent(
      getDayPillar(year, month, day).stem, event,
    ).map(({ branch, hour, timeRange, score: hs, reason }) => ({
      branch, hour, timeRange, score: hs, reason,
    }));
    return cand;
  },
};
